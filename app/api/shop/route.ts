import {ensure,personal,memberAction,dashboard} from './members';
import {env} from "cloudflare:workers";
import {status,setRoute,testRoute,balance,submit,lookup,checkSource,ProviderError} from '../wepay/provider';
import {games,initial,live,packs,validReference,available,service,type Options} from "../../catalog";
export const dynamic="force-dynamic";
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
const fail=(error="ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง",status=400)=>json({error},status);
function ident(req:Request){
 const user=req.headers.get('oai-authenticated-user-id')||"";
 const mail=req.headers.get('oai-authenticated-user-email')||"";
 const admin=!!user&&!!env.SHOP_OWNER&&mail.toLowerCase()===env.SHOP_OWNER.toLowerCase();
 const key=req.headers.get("x-beka-client")||"";
 return {admin,mail,signed:!!user,owner:user?'user-'+user:/^[a-f0-9-]{36}$/.test(key)?'device-'+key:""}
}
async function settings():Promise<Options>{
 const value=await env.DB.prepare("SELECT value FROM shop_settings WHERE id='config'").first<string>("value");
 return value?JSON.parse(value):initial;
}
export async function GET(req:Request){
 const identity=ident(req),{owner,admin}=identity;const query=new URL(req.url).searchParams;
 if(query.has('area'))return dashboard(identity,query);
 if(query.has('history')){
  if(!owner)return fail();
  const staff=admin&&query.has("manage");
  const sql="SELECT o.id,o.created,o.game,o.uid,o.region,o.item,o.price,o.status,o.demo"+(staff?",o.provider_amount,o.provider_company,w.state,w.transaction_id,w.code,w.dest_ref":"")+" FROM orders o LEFT JOIN wepay_jobs w ON w.order_id=o.id "+(staff?'':'WHERE owner=? ')+"ORDER BY o.created DESC LIMIT 200";
  const q=env.DB.prepare(sql);
  return json({orders:(await (staff?q:q.bind(owner)).all()).results})
 }
 return json({options:await settings(),admin,signed:identity.signed,me:await personal(identity),...(admin?{provider:await status()}:{})})
}
export async function POST(req:Request){
 const identity=ident(req),{admin,owner,signed}=identity;
 if(!owner||!req.headers.get('content-type')?.startsWith('application/json')||!req.headers.has('x-beka-client')||req.headers.get('sec-fetch-site')==='cross-site')return fail('ไม่สามารถส่งคำขอได้',403);
 const raw=await req.text();if(raw.length>40000)return fail();
 let p;try{p=JSON.parse(raw)}catch{return fail()}
 if(!p||typeof p!=='object')return fail();
 if(p.action==='join'){
  if(!signed)return fail('กรุณาเข้าสู่ระบบ',401);
  await ensure(owner);
  return json({me:await personal(identity)})
 }
 if(['profile','remember','forget','access'].includes(p.action))return memberAction(identity,p);
 if(admin&&['submit','lookup','balance','availability','route_save','route_test'].includes(p.action)){
  try{
   if(p.action==='route_save')return json(await setRoute(p.ip,p.host));
   if(p.action==='route_test')return json(await testRoute());
   if(p.action==='balance')return json(await balance());
   if(p.action==='availability'&&Number.isInteger(p.game))return json(await checkSource(p.game));
   if(typeof p.id!=='string')return fail();
   if(p.action==='lookup')return json(await lookup(p.id,p.tx));
   if(p.action==='submit'&&p.paid===true&&p.confirm===p.id)return json(await submit(p.id,owner));
   return fail();
  }catch(e){return fail(e instanceof ProviderError?e.message:'ตรวจสอบสถานะในรายการก่อนทำต่อ ห้ามส่งซ้ำ',409)}
 }
 if(p.action==='settings'&&admin){
  const {line,offers}=p.options||{};
  if(typeof line!=='string'||(line&&!/^@[a-zA-Z0-9._-]{2,32}$/.test(line))||!offers||typeof offers!=='object'||Array.isArray(offers))return fail("ตรวจสอบ LINE ID และแพ็กเกจ");
  const safe:Options={line,offers:{}};
  for(const k of Object.keys(offers)){
   const list=offers[k];if(!games.some(g=>String(g.id)===k)||!Array.isArray(list)||list.length<1||list.length>30)return fail();
   if(!list.every(i=>i&&typeof i.title==='string'&&i.title.trim()&&i.title.length<=64&&Number.isInteger(i.price)&&i.price>0&&i.price<=999999))return fail('ระบุชื่อและราคาบาทเต็มให้ครบทุกแพ็กเกจ');
   const verified=available(Number(k));
   if(list.some(i=>i.amount!==undefined&&!verified.some(a=>a.amount===i.amount&&a.title===i.title)))return fail('รายการไม่ตรงกับรหัสบริการ');
   safe.offers[k]=list.map(i=>({title:i.title.trim(),price:i.price,...(i.amount?{amount:i.amount}:{})}));
  }
  await env.DB.prepare("INSERT OR REPLACE INTO shop_settings(id,value) VALUES ('config',?)").bind(JSON.stringify(safe)).run();
  return json({options:safe})
 }
 if(p.action==='update'&&admin&&[1,2,3].includes(p.status)){
  const res=await env.DB.prepare("UPDATE orders SET status=? WHERE id=? AND status IN (0,1) AND NOT EXISTS (SELECT 1 FROM wepay_jobs WHERE order_id=orders.id)").bind(p.status,p.id).run()
  return res.meta.changes?json({ok:true}):fail('สถานะเปลี่ยนไปแล้ว กรุณาโหลดใหม่')
 }
 if(p.action==='cancel'){
  const res=await env.DB.prepare('UPDATE orders SET status=3 WHERE id=? AND owner=? AND status=0 AND NOT EXISTS (SELECT 1 FROM wepay_jobs WHERE order_id=orders.id)').bind(p.id,owner).run()
  return res.meta.changes?json({ok:true}):fail('ไม่สามารถยกเลิกรายการนี้ได้ กรุณาโหลดใหม่')
 }
 if(p.action!=='order')return fail();
 if(!signed)return fail('กรุณาเข้าสู่ระบบก่อนสั่งซื้อ',401);
 const c=await settings(),g=games.find(x=>x.id===p.game);
 if(!g||!Number.isInteger(p.index)||!Number.isInteger(p.price)||typeof p.uid!=='string'||typeof p.region!=='string'||!validReference(g,p.uid,p.region))return fail();

 const pack=packs(g,c)[p.index];
 if((live(c)&&!c.offers[g.id])||p.demo!==!live(c)||!pack||pack.price!==p.price||pack.title!==p.item)return fail("แพ็กเกจมีการเปลี่ยนแปลง กรุณาโหลดหน้าเว็บใหม่");
 const member=await env.DB.prepare('SELECT paused FROM members WHERE owner=?').bind(owner).first<{paused:number}>();
 if(!member)await ensure(owner);
 if(member?.paused)return fail('บัญชีนี้ถูกพักการสั่งซื้อ กรุณาติดต่อร้านทาง LINE',403);
 const created=Date.now();
 const id='BK-'+crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase();
 const order={id,created,game:g.id,uid:p.uid,region:p.region,item:pack.title,price:pack.price,status:0,demo:Number(!live(c))};
 const res=await env.DB.prepare('INSERT INTO orders(id,owner,created,game,uid,region,item,price,status,demo,provider_amount,provider_company) SELECT ?,?,?,?,?,?,?,?,0,?,?,? WHERE (SELECT count(*) FROM orders WHERE owner=? AND created>?)<10 AND EXISTS (SELECT 1 FROM members WHERE owner=? AND paused=0)').bind(id,owner,created,g.id,p.uid,p.region,pack.title,pack.price,order.demo,pack.amount?pack.amount.toFixed(2):null,pack.amount?service(g.id)?.code||null:null,owner,created-60000,owner).run();
 return res.meta.changes?json({order}):fail("กรุณารอสักครู่ก่อนทำรายการใหม่",429)
}
