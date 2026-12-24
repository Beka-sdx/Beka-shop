import { AsyncLocalStorage } from 'node:async_hooks';
import { env } from 'cloudflare:workers';
import postgres from 'postgres';

// Worker sockets belong to a single incoming request. Supavisor pools server connections.
const context = new AsyncLocalStorage<postgres.Sql | postgres.TransactionSql>();
export function database(handler: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    const url = env.SUPABASE_DB_URL?.trim();
    if (!url) return unavailable();
    const sql = postgres(url, {
      max: 1, prepare: false, fetch_types: false, connect_timeout: 8,
      ssl: 'verify-full',
    });
    try {
      return await context.run(sql, () => handler(req));
    } catch (error) {
      console.error('shop.request', error instanceof postgres.PostgresError ? error.code : 'unavailable');
      return unavailable();
    } finally {
      await sql.end({ timeout: 2 });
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
    const rows = await sql.unsafe(text, this.args);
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
