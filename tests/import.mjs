import postgres from 'postgres';
import { DatabaseSync } from 'node:sqlite';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';

const url = new URL(process.env.TEST_DATABASE_URL);
assert.equal(url.hostname,'127.0.0.1');
const sql=postgres(url.href,{max:1});
const dir=mkdtempSync(tmpdir()+'/beka-');
const path=dir+'/snapshot.db';
try {
  await sql.unsafe(readFileSync('supabase/schema.sql','utf8'));
  const source=new DatabaseSync(path);
  const columns=await sql`SELECT table_name, string_agg(column_name,',' ORDER BY ordinal_position) AS names
    FROM information_schema.columns WHERE table_schema='beka' GROUP BY table_name`;
  for (const {table_name,names} of columns) source.exec('CREATE TABLE '+table_name+' ('+names+')');
  source.exec("INSERT INTO members VALUES('user-1','BK1','ตัวอย่าง',1700000000000,0)");
  source.exec("INSERT INTO orders VALUES('BK1','user-1',1700000000000,4,'000123','zone','item',58.02,0,0,NULL,NULL)");
  source.close();
  const run=(...flags)=>execFileSync(process.execPath,['scripts/import-d1.mjs',path,...flags],{
    env:{...process.env,MIGRATION_DATABASE_URL:url.href},encoding:'utf8',stdio:'pipe'
  });
  assert.match(run(),/Rolled back/);
  assert.equal((await sql`SELECT * FROM beka.members`).length,0);
  assert.match(run('--commit'),/Import committed/);
  assert.throws(()=>run('--commit'));
  const [order]=await sql`SELECT uid,price FROM beka.orders`;
  assert.equal(order.uid,'000123');
  assert.equal(order.price,'58.02');
  console.log('PASS: D1 dry run, import, duplicate protection, IDs and prices');
} finally {
  await sql.end();
  rmSync(dir,{recursive:true,force:true});
}
