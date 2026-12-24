// Use a disposable, empty local PostgreSQL cluster only. All provider calls are mocked.
const fs=require('fs'),path=require('path'),ts=require('typescript'),postgres=require('postgres'),a=require('node:assert/strict');
const url=new URL(process.env.TEST_DATABASE_URL);
a.equal(url.hostname,'127.0.0.1');
const db=postgres(url.href,{max:1,prepare:false});
url.username='beka_runtime';
const useHyperdrive=process.env.TEST_HYPERDRIVE==='1';
const env={SHOP_OWNER:'owner@example.invalid',SHOP_OWNER_ID:'owner',SUPABASE_DB_URL:url.href};
let requests=[],outcome='2',decline=false,unknown=false,paused=false;
const catalog=require('../app/wepay-products.json'),details=require('../app/api/wepay/descriptions.json');
const feed={data:{gtopup:catalog.filter(Boolean).map(p=>({company_id:p.code,refs_format:{ref1:p.format},gameservers:p.servers,denomination:p.products.map(x=>({price:x.amount,description:details[p.code][x.amount],product_availability:x.available}))}))}};
const signing=require('node:crypto'),testKeys=signing.generateKeyPairSync('ed25519');
let gatewayMode='mismatch',signed=0;
async function mock(url,opt){
 if(url==='https://pay.example.org/beka-wepay.php'){
  const req=JSON.parse(opt.body);
  a.equal(signing.verify(null,Buffer.from(opt.body),testKeys.publicKey,Buffer.from(opt.headers['X-Beka-Signature'],'base64')),true);
  a.equal(opt.redirect,'manual');a.equal(req.host,'pay.example.org');a.equal(req.ip,'8.8.8.8');
  a.deepEqual(req.fields,{type:'balance_inquiry'});a.doesNotMatch(opt.body,/username|password/);
  signed++;
  if(gatewayMode==='mismatch')return Response.json({nonce:req.nonce,ip:'1.1.1.1',error:'IP_MISMATCH'});
  return Response.json({nonce:req.nonce,ip:req.ip,data:gatewayMode==='denied'?{code:'20005'}:{code:'00000',available_balance:345}});
 }
 if(url==='https://www.wepay.in.th/comp_export.php?json')return Response.json(paused?{data:{gtopup:[]}}:feed);
 a.equal(url,'https://www.wepay.in.th/client_api.json.php');
 const data=JSON.parse(opt.body);
 if(data.type==='balance_inquiry')return Response.json({code:'00000',available_balance:100});
 if(data.type==='gtopup'){
  requests.push(data);if(unknown)throw Error('timeout');
  if(decline)return Response.json({code:'30019'});
  return Response.json({code:'00000',transaction_id:requests.length});
 }
 a.equal(data.type,'get_output');
 const reply=requests[Number(data.transaction_id)-1];
 if(!reply)return Response.json({code:'30003'});
 return Response.json({code:'00000',output:new URLSearchParams({transaction_id:data.transaction_id,dest_ref:reply.dest_ref,status:outcome}).toString()})
}
const cache={};
function load(file){
 if(file.endsWith('.json'))return JSON.parse(fs.readFileSync(file));
 if(cache[file])return cache[file];
 const src=fs.readFileSync(file+'.ts','utf8'),exp={};cache[file]=exp;
 const js=ts.transpile(src,{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true});
 new Function('exports','require','fetch',js)(exp,key=>key==='postgres'?Object.assign((connection,opts)=>{
  a.equal(connection,url.href);
  a.equal(opts.prepare,useHyperdrive);
  a.equal(opts.ssl,useHyperdrive?undefined:'verify-full');
  return postgres(connection,{...opts,ssl:false});
 },postgres):
 key.startsWith('node:')?require(key):key==='cloudflare:workers'?{env}:load(path.resolve(path.dirname(file),key)),mock);return exp
}
const api=load(path.resolve('app/api/shop/route')),callback=load(path.resolve('app/api/wepay/callback/route')),c=load(path.resolve('app/catalog'));
const gate=()=>db.unsafe("DELETE FROM beka.shop_settings WHERE id='wepay-gate'");
async function call(user,body,code=200,query=''){
 const headers={'content-type':'application/json','x-beka-client':crypto.randomUUID(),'oai-authenticated-user-id':user,'oai-authenticated-user-email':user+'@example.invalid'};
 const req=new Request('https://shop.invalid/api/shop'+query,{method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,headers});
 const res=await api[req.method](req),r=await res.json();a.equal(res.status,code,JSON.stringify(r));return r
}
async function notice(n,ref,status='2'){
 await gate();const res=await callback.POST(new Request('https://shop.invalid/api/wepay/callback',{method:'POST',body:new URLSearchParams({transaction_id:String(n),dest_ref:ref,status})}));return res.text()
}
const state=async id=>(await db`SELECT status FROM beka.orders WHERE id=${id}`)[0].status;
async function paidOrder(item){
 await gate();
 const {order}=await call('buyer',item);
 await call('owner',{action:'submit',paid:true,confirm:order.id,id:order.id},409);
 await db`INSERT INTO beka.beka_receipts VALUES (${order.id},${crypto.randomUUID()},${order.price},1,1)`;
 return order.id;
}
(async()=>{
 const results=await db.unsafe(fs.readFileSync('supabase/schema.sql','utf8'));
 url.password=results.find(rows=>rows[0]?.save_once_for_worker)[0].save_once_for_worker;
 if(useHyperdrive){
  env.HYPERDRIVE={connectionString:url.href};
  env.SUPABASE_DB_URL='unused';
 }else env.SUPABASE_DB_URL=url.href;
 a.equal(c.ref(4,'12345678','1234'),'12345678 1234');a.equal(c.ref(2,'123456789','Asia'),'123456789 AS');
 a.equal(c.ref(2,'123456789','AS'),'');a.equal(c.ref(0,'abcdef',''),'');a.equal(c.ref(1,'000000123',''),'000000123');
 a.equal(c.available(2).some(x=>x.amount===35),false);
 const pack=c.available(4).find(x=>x.amount===58.02);
 const data={action:'order',uid:'12345678',region:'1234',game:4,item:pack.title,price:pack.price,index:c.available(4).findIndex(x=>x.amount===pack.amount),demo:true};
 const buy=id=>({action:'submit',paid:true,confirm:id,id});
 const sample={id:'BK-000000000000'};
 await db`INSERT INTO beka.orders VALUES (${sample.id},'user-buyer',1,4,'12345678','1234','sample',1,0,1,null,null)`;
 await call("owner",buy(sample.id),409);
 const config={action:'settings',options:{line:'@example',offers:{4:[{...pack,price:65}]}}};
 await call('buyer',config,400);await call('owner',config);
 const item={...data,index:0,price:65,demo:false};
 await call('buyer',{...item,price:20},400);
 await call('buyer',item,409);
 Object.assign(env,{SUPABASE_URL:'https://example.supabase.co',SUPABASE_PUBLISHABLE_KEY:'test',BEKA_SALES:'enabled',
 SLIP2GO_ORIGIN:'https://test.slip2go.com',SLIP2GO_SECRET:'test',SLIP2GO_ACCOUNT_NAME_TH:'ทดสอบ',
 SLIP2GO_ACCOUNT_TYPE:'00000',SLIP2GO_ACCOUNT_NUMBER:'0000000000',
 WEPAY_USERNAME:'fake',WEPAY_PASSWORD_HASH:'0'.repeat(32),WEPAY_LIVE:'enabled'});
 await gate();const unpaid=(await call('buyer',item)).order.id;
 await call('owner',buy(unpaid),409);
 const id=await paidOrder(item);
 await gate();
 env.WEPAY_USERNAME='fake';env.WEPAY_PASSWORD_HASH='0'.repeat(32);env.WEPAY_LIVE='enabled';
 await call('owner',buy(sample.id),409);await call('buyer',buy(id),400);await call('owner',{...buy(id),paid:false},400);
 a.equal((await call('owner',{action:'balance'})).balance,100);await call('owner',{action:'balance'},409);
 a.equal(requests.length,0);
 paused=true;await gate();await call('owner',buy(id),409);a.equal(await state(id),0);paused=false;
 await gate();await call('owner',buy(id));a.equal(await state(id),1);
 a.equal(requests[0].pay_to_ref1,'12345678 1234');a.equal(requests[0].pay_to_amount,'58.02');a.equal(requests[0].pay_to_company,'MLBB');a.equal(requests[0].dest_ref.length,20);
 await call('owner',buy(id),409);await call('owner',{action:'update',id,status:2},400);a.equal(requests.length,1);
 a.equal((await call('other',null,200,'?history&manage')).orders.length,0);
 a.equal((await call('owner',null,200,'?history&manage')).orders[0].state,'pending');
 a.match(await notice(999,requests[0].dest_ref),/^ERROR/);a.equal(await state(id),1);
 a.match(await notice(1,requests[0].dest_ref),/^SUCCEED/);a.equal(await state(id),2);
 a.match(await notice(1,requests[0].dest_ref),/^SUCCEED/);
 const fail=await paidOrder(item);await gate();await call('owner',buy(fail));outcome='4';
 await notice(2,requests[1].dest_ref,'2');a.equal(await state(fail),4);
 const timed=await paidOrder(item);await gate();unknown=true;await call('owner',buy(timed));a.equal(await state(timed),5);
 await call('owner',buy(timed),409);a.equal(requests.length,3);await gate();await call('owner',{action:'lookup',id:timed,tx:'1'},409);a.equal(await state(timed),5);
 await gate();outcome='2';await call('owner',{action:'lookup',id:timed,tx:'3'});a.equal(await state(timed),2);
 const adminView='?area=admin',personal='?area=account';
 const read=(user,path)=>call(user,null,200,path);
 const customer=(await call('buyer',{action:'join'})).me;
 const ownerAccount=(await call('owner',{action:'join'})).me;
 a.equal(customer.admin,false);a.equal(ownerAccount.admin,true);
 await call('',null,403,personal);await call('',{action:'join'},401);await call('',item,401);
 await call('buyer',null,403,adminView);await call('buyer',null,403,personal+'&tab=members');
 await call('buyer',{action:'profile',nickname:'   '},400);
 const updated=await call('buyer',{action:'profile',nickname:'คนเล่นเกม',owner:'user-owner',admin:true,paused:false});
 a.equal(updated.me.nickname,'คนเล่นเกม');a.equal(updated.me.admin,false);a.equal(updated.me.code,customer.code);
 a.equal((await call('owner',null)).me.nickname,ownerAccount.nickname);
 const remember={action:'remember',game:4,uid:'12345678',region:'1234'};
 await call('buyer',{...remember,uid:'abc'},400);
 await call('buyer',remember);
 await call('owner',{action:'forget',game:4,owner:'user-buyer'});
 a.equal((await call('owner',null)).me.players.length,0);
 a.equal((await call('buyer',null)).me.players[0].uid,remember.uid);
 const replace=await call('buyer',{...remember,uid:'12345679'});
 a.equal(replace.me.players.length,1);a.equal(replace.me.players[0].uid,'12345679');
 a.equal((await call('buyer',{action:'forget',game:4})).me.players.length,0);
 const mine=await read('buyer',personal);
 a.equal(mine.summary.sales,130);a.equal(mine.summary.total,4);
 a.equal(mine.orders[0].dest_ref,undefined);a.equal(mine.orders[0].member,undefined);
 const other=await read('other',personal+'&q='+id+'&manage&owner=user-buyer');
 a.equal(other.orders.length,0);a.equal(other.summary.sales,0);
 const list=await read('owner',adminView+'&tab=members&q='+encodeURIComponent('คนเล่นเกม'));
 a.equal(list.members.length,1);a.equal(list.members[0].spent,130);a.equal(list.members[0].owner,undefined);
 a.equal((await read('owner',adminView+'&status=2&q='+customer.code)).orders.length,2);
 a.equal((await read('owner',adminView+'&q=mlbb')).orders.length,5);
 const pause={action:'access',paused:true,code:customer.code};
 await call('buyer',pause,403);await call('owner',{...pause,code:ownerAccount.code},409);
 await call('owner',pause);await gate();await call('buyer',item,403);
 await call('buyer',{action:'join'});await gate();await call('buyer',item,403);
 a.equal((await read('buyer',personal)).orders.length,5);
 a.equal((await read('owner',adminView+'&tab=members&status=1')).members.length,1);
 await call('owner',{...pause,paused:false});
 await gate();const resume=(await call('buyer',item)).order;
 await call('other',{action:'cancel',id:resume.id},400);
 await call('buyer',{action:'cancel',id:resume.id});
 await call('owner',{action:'update',id:sample.id,status:2},409);
 a.equal((await read('owner',adminView)).summary.sales,130);
 for(let i=0;i<17;i++)await call('qa'+i,{action:'join'});
 a.equal((await read('owner',adminView+'&tab=members')).more,true);
 a.equal((await read('owner',adminView+'&tab=members&page=1')).members.length,4);
 console.log('PASS: member isolation, profile, saved IDs, admin access, suspension, reinstatement, search, pagination, actual sales only');
 const route={action:'route_save',ip:'8.8.8.8',host:'https://pay.example.org/beka-wepay.php'},test={action:'route_test'};
 await call('buyer',route,400);await call('buyer',test,400);
 for(const ip of ['192.168.1.1','127.0.0.1','098.3.3.2','9.999.1.1','::1'])await call('owner',{...route,ip},409);
 for(const host of ['localhost','127.0.0.1','http://pay.example.org','pay.example.org/api','a@pay.example.org'])await call('owner',{...route,host},409);
 env.WEPAY_LIVE=undefined;
 a.equal((await call('owner',{...route,host:''})).provider.configured,false);
 await gate();await call('owner',test,409);await gate();await call('owner',{action:'balance'},409);
 a.equal((await call('owner',route)).provider.link.host,'pay.example.org');
 a.equal((await call('buyer',null)).provider,undefined);
 await gate();a.equal((await call('owner',test)).provider.configured,false);a.equal(signed,0);
 env.BEKA_RELAY_SIGNING_KEY=testKeys.privateKey.export({type:'pkcs8',format:'der'}).toString('base64');
 await gate();const mismatch=await call('owner',test);a.equal(mismatch.provider.link.observed,'1.1.1.1');a.equal(mismatch.provider.configured,false);
 gatewayMode='denied';await gate();a.match((await call('owner',test)).notice,/20005/);
 gatewayMode='ok';await gate();const good=(await call('owner',test)).provider;
 a.equal(good.configured,true);a.equal(good.enabled,false);a.equal((await call('owner',null)).provider.link.connected,true);
 await gate();a.equal((await call('owner',{action:'balance'})).balance,345);
 a.equal(signed,4);a.equal(requests.length,3);
 a.equal((await call('owner',{...route,ip:'1.1.1.1'})).provider.link.connected,false);
 console.log('PASS: admin-only relay, validation, signing, IP mismatch, upstream denial, balance, routing reset');
 console.log('PASS: references, admin, sample/paid guards, availability, denomination, throttling, idempotency, callback reconciliation, timeouts');
})().finally(()=>db.end()).catch(e=>{console.error(e);process.exitCode=1});
