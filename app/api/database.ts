import { AsyncLocalStorage } from 'node:async_hooks';
import { env } from 'cloudflare:workers';
import postgres from 'postgres';

// Worker sockets belong to a single incoming request. Never retry writes via another pool.
type ShopEnv = Cloudflare.Env & { HYPERDRIVE?: { readonly connectionString: string } };
const context = new AsyncLocalStorage<postgres.Sql | postgres.TransactionSql>();
// Only fixed labels and known driver codes may reach Workers Logs.
const knownCodes = new Set([
  'CONNECT_TIMEOUT', 'CONNECTION_CLOSED', 'CONNECTION_ENDED', 'CONNECTION_DESTROYED',
  'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN',
  'ERR_TLS_CERT_ALTNAME_INVALID', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'SELF_SIGNED_CERT_IN_CHAIN', 'CERT_HAS_EXPIRED', 'ERR_INVALID_URL'
]);
function failureCode(error:unknown) {
  const code = (error as {code?:unknown} | null)?.code;
  if (typeof code === 'string' && (knownCodes.has(code) ||
    (error instanceof postgres.PostgresError && /^[A-Z0-9]{5}$/.test(code)))) return code;
  return 'unavailable';
}
function configHint(url:string) {
  try {
    const target = new URL(url);
    if (!['postgresql:', 'postgres:'].includes(target.protocol)) return 'invalid_protocol';
    if (!target.password || /YOUR-PASSWORD|YOUR-DATABASE-PASSWORD|^PASSWORD$/i.test(target.password))
      return 'check_password';
    if (!target.hostname.endsWith('.pooler.supabase.com')) return 'check_pooler_host';
    const project = env.SUPABASE_URL?.trim();
    if (project && target.username !== 'beka_runtime.' + new URL(project).hostname.split('.')[0])
      return 'check_pooler_user';
    if (target.port !== '6543') return 'check_pooler_port';
    if (target.pathname !== '/postgres') return 'check_database_name';
    return 'pooler_format';
  } catch { return 'invalid_url'; }
}

export function database(handler: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    const binding = (env as ShopEnv).HYPERDRIVE;
    const url = binding ? binding.connectionString : env.SUPABASE_DB_URL?.trim();
    if (!url) {
      console.error('shop.request', {stage:'config',code:'missing_db_url'});
      return unavailable();
    }
    let sql:postgres.Sql | undefined;
    try {
      sql = postgres(url, {
        max: 1, fetch_types: false, connect_timeout: 8,
        // Hyperdrive manages TLS to the origin. Supavisor transaction mode needs unnamed queries.
        ...(binding ? { prepare: true } : { prepare: false, ssl: 'verify-full' as const }),
      });
      return await context.run(sql, () => handler(req));
    } catch (error) {
      console.error('shop.request', {
        stage:sql ? 'request' : 'config', code:failureCode(error), hint:binding ? 'hyperdrive' : configHint(url)
      });
      return unavailable();
    } finally {
      if (sql) await sql.end({timeout:2}).catch(() => console.warn('shop.close','failed'));
    }
  };
}
function unavailable() {
  return Response.json({error:'ระบบร้านค้าไม่พร้อม กรุณาลองอีกครั้ง'}, {
    status:503, headers:{'Cache-Control':'no-store'}
  });
}

type Value = string | number | null;
type Row = Record<string, unknown>;
// SQL templates are internal constants. All request values travel as protocol parameters.
class Statement {
  constructor(readonly query:string, readonly args:Value[] = []) {}
  bind(...args:Value[]) { return new Statement(this.query, args); }
  async execute() {
    const sql = context.getStore();
    if (!sql) throw Error('Missing request database');
    let n = 0;
    const text = this.query.replace(/\?/g, () => '$' + ++n);
    if (n !== this.args.length) throw Error('Parameter count mismatch');
    // unsafe() defaults to prepare:false even on a prepared client.
    const rows = await sql.unsafe(text, this.args, {prepare:!!(env as ShopEnv).HYPERDRIVE});
    // int8 and numeric are strings by default. Preserve text IDs including leading zeroes.
    for (const column of rows.columns ?? []) {
      if (column.type !== 20 && column.type !== 1700) continue;
      for (const row of rows) {
        if (row[column.name] !== null) row[column.name] = Number(row[column.name]);
      }
    }
    return rows;
  }
  async first<T = Row>(field?:string):Promise<T | undefined> {
    const [row] = await this.execute();
    return (field ? row?.[field] : row) as T | undefined;
  }
  async all() { return {results:await this.execute()}; }
  async run() { return {meta:{changes:(await this.execute()).count}}; }
}

export const db = {
  prepare: (query:string) => new Statement(query),
  async batch(statements:Statement[]) {
    const sql = context.getStore();
    if (!sql || !('begin' in sql)) throw Error('Missing transaction context');
    return sql.begin(tx => context.run(tx, async () => {
      for (const statement of statements) await statement.run();
    }));
  },
  // Serialize writes to one order (or one customer's rate limit) across Workers.
  async locked(key:string, statement:Statement) {
    const sql = context.getStore();
    if (!sql || !('begin' in sql)) throw Error('Missing transaction context');
    return sql.begin(tx => context.run(tx, async () => {
      await tx`SELECT pg_advisory_xact_lock(hashtextextended(${key},0))`;
      return statement.run();
    }));
  }
};
