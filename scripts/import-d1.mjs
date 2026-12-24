// Offline import from a trusted, restored D1 SQLite snapshot. Never ship this file's inputs.
import { DatabaseSync } from 'node:sqlite';
import postgres from 'postgres';
import assert from 'node:assert/strict';

const tables = ['members','player_ids','shop_settings','orders','wepay_jobs','beka_receipts','beka_checks'];
const source = new DatabaseSync(process.argv[2], {readOnly:true});
const destination = new URL(process.env.MIGRATION_DATABASE_URL);
const local = destination.hostname === '127.0.0.1';
const sql = postgres(destination.href, {
  max:1, prepare:false, ssl:local ? false : 'verify-full', fetch_types:false
});
const commit = process.argv[3] === '--commit';
try {
  const existing = source.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r=>r.name);
  const unknown = existing.filter(t=>!tables.includes(t) && !/^(sqlite_|_cf_|d1_migrations$|__drizzle_migrations$)/.test(t));
  assert.deepEqual(unknown, [], 'Review unexpected source tables before importing');
  for (const name of tables.slice(0,5)) assert(existing.includes(name), 'Missing source table '+name);
  await sql.begin(async tx=>{
    for (const name of tables) {
      const table = tx('beka.' + name);
      await tx`LOCK TABLE ${table} IN SHARE ROW EXCLUSIVE MODE`;
      const [before] = await tx`SELECT count(*) AS n FROM ${table}`;
      assert.equal(Number(before.n),0,'Target must be empty: '+name);
      if (!existing.includes(name)) { console.log(name,'absent in snapshot'); continue; }
      const columns = (await tx`SELECT column_name FROM information_schema.columns WHERE table_schema='beka' AND table_name=${name}`).map(c=>c.column_name);
      const fields = source.prepare('PRAGMA table_info('+name+')').all().map(c=>c.name);
      assert.deepEqual(fields.slice().sort(), columns.sort(), 'Schema mismatch: '+name);
      let batch=[], count=0;
      for (const row of source.prepare('SELECT * FROM '+name).iterate()) {
        batch.push({...row}); count++;
        if (batch.length===250) { await tx`INSERT INTO ${table} ${tx(batch,fields)}`; batch=[]; }
      }
      if (batch.length) await tx`INSERT INTO ${table} ${tx(batch,fields)}`;
      const [after] = await tx`SELECT count(*) AS n FROM ${table}`;
      assert.equal(Number(after.n),count);
      console.log(name,count);
    }
    if (!commit) throw Error('DRY_RUN_COMPLETE');
  });
  console.log('Import committed');
} catch (error) {
  if (error.message==='DRY_RUN_COMPLETE') console.log('Dry run passed. Rolled back.');
  else {
    console.error('Import failed. Check destination counts before retrying.',error.code || 'unknown',
      error.code==='ERR_ASSERTION' ? error.message.split('\n')[0] : '');
    process.exitCode=1;
  }
} finally {
  source.close();
  await sql.end();
}
