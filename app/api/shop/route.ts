import {editMember} from './member-edit';
import {database,db} from '../database';
import {ensure,personal,memberAction,dashboard} from './members';
import {env} from "cloudflare:workers";
import {status,setRoute,testRoute,balance,submit,lookup,checkSource,liveTitle,ProviderError} from '../wepay/provider';
import {robloxUsernameId,isGameCard,cardTitle,games,initial,live,packs,validReference,service,type Options} from "../../catalog";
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
async function settings(feed?:{entries:ReturnType<typeof normalizeFeed>,stale?:boolean}):Promise<Options & {pausedCodes:string[]}>{
 const raw=await db.prepare("SELECT value FROM beka.shop_settings WHERE id='config'").first<string>('value');
 const saved=raw?JSON.parse(raw):{};
 const pausedCodes:string[]=Array.isArray(saved.pausedCodes)?saved.pausedCodes:[];
 const offers:Options['offers']={};
 const data=feed||await (await partnerCatalog()).json() as {entries?:ReturnType<typeof normalizeFeed>,stale?:boolean};
 if(!data.stale)for(const entry of data.entries||[]){
  const g=games.find(x=>service(x.id)?.code===entry.code);if(!g||pausedCodes.includes(entry.code))continue;
  const rows=entry.items.filter(x=>x.reviewed&&x.active&&x.label).map(x=>({title:x.label,price:Math.round(x.amount),amount:x.amount}));
  if(rows.length)offers[g.id]=rows;
 }
 return {line:saved.line||initial.line,offers,pausedCodes};
}











export const GET = database(handleGET);
function saleSettings(value:any){
 const {count,speed,gap,mode,names}=value||{};
 if(!Number.isInteger(count)||count<1||count>20||!Number.isInteger(speed)||speed<20||speed>120||!Number.isInteger(gap)||gap<2||gap>24)return null;
 if(!['auto','mixed','featured','off'].includes(mode)||!Array.isArray(names)||names.length>20||names.some((c:unknown)=>typeof c!=='string'||!c.trim()||c.length>80||/[\x00-\x1f<>]/.test(c)))return null;
 if((mode==='featured'||mode==='mixed')&&!names.length)return null;
 return {count,speed,gap,mode,names:[...new Set<string>(names.map((c:string)=>c.trim()))]};
}
async function readSaleSettings(){
 const raw=await db.prepare("SELECT value FROM beka.shop_settings WHERE id='sales-ticker-v1'").first<string>('value');
 return (raw&&saleSettings(JSON.parse(raw)))||{count:5,speed:55,gap:8,mode:'auto',names:[]};
}
async function handleGET(req:Request){
 if(new URL(req.url).searchParams.has('recentSales')){
  try{
   const ticker=await readSaleSettings();
   const showSales=ticker.mode==='auto'||ticker.mode==='mixed';
   if(!showSales)return json({recentSales:[],ticker:{...ticker,names:ticker.mode==='featured'?ticker.names:[]}});
   const {results}=await db.prepare(`SELECT game,item,
     CASE WHEN char_length(handle)>=5 THEN left(handle,2)
          WHEN char_length(handle)>=3 THEN left(handle,1) ELSE '' END AS prefix
     FROM (SELECT o.game,o.item,o.created,o.id,
       btrim(CASE WHEN o.game=8901 THEN o.uid ELSE coalesce(nullif(h.value::jsonb->>m.code,''),m.nickname,'') END) AS handle
       FROM beka.orders o LEFT JOIN beka.members m ON m.owner=o.owner
       LEFT JOIN beka.shop_settings h ON h.id='member-handles-v1'
       WHERE o.status=2 AND o.demo=0 AND o.game>0
       ORDER BY o.created DESC NULLS LAST,o.id DESC LIMIT 20) sales
     ORDER BY created DESC NULLS LAST,id DESC`).all();
   const saleDetails=results.slice(0,ticker.count).map(row=>{
    const prefix=String(row.prefix||'');
    const buyer='@'+(/^[a-zA-Z0-9_ก-ฮ]{1,2}$/.test(prefix)?prefix:'')+'***';
    return {game:Number(row.game),pack:String(row.item||'').trim().slice(0,100),buyer};
   }).filter(s=>Number.isSafeInteger(s.game)&&s.game>0);
   const recentSales=saleDetails.map(s=>s.game);
   return json({recentSales,saleDetails,ticker:{...ticker,names:ticker.mode==='mixed'||ticker.mode==='featured'?ticker.names:[]}});
  }catch{return json({recentSales:[]},503)}
 }
 const identity=ident(req),{owner,admin}=identity;const query=new URL(req.url).searchParams;
 if(query.has('gameGuide')){
  const code=query.get('gameGuide')!;
  if(!/^[A-Za-z0-9_-]{1,48}$/.test(code)||code.startsWith('PIN_'))return fail();
  const raw=await db.prepare('SELECT value FROM beka.shop_settings WHERE id=?').bind('guide-v1-'+code).first<string>('value');
  return json(raw?JSON.parse(raw):{text:'',image:'',revision:''});
 }
 if(query.has('gameIcons')){
  const {results}=await db.prepare("SELECT id,left(value,36) AS version FROM beka.shop_settings WHERE id LIKE 'icon-v1-%'").all();
  const prices=await db.prepare("SELECT value FROM beka.shop_settings WHERE id='roblox-prices-v1'").first<string>('value');
  const layout=await db.prepare("SELECT value FROM beka.shop_settings WHERE id='store-layout-v1'").first<string>('value');
  return json({layout:layout?JSON.parse(layout):{revision:'',rows:[]},roblox:prices?JSON.parse(prices):[],icons:Object.fromEntries(results.map(row=>[String(row.id).slice(8),row.version]))});
 }
 if(query.has('gameIcon')){
  const code=query.get('gameIcon')!;
  if(!/^[A-Za-z0-9_-]{1,48}$/.test(code))return fail();
  const raw=await db.prepare('SELECT value FROM beka.shop_settings WHERE id=?').bind('icon-v1-'+code).first<string>('value');
  if(!raw||raw.slice(0,36)!==query.get('v'))return fail('ไม่พบรูป',404);
  return new Response(Uint8Array.from(atob(raw.slice(36)),c=>c.charCodeAt(0)),{headers:{
   'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff','Cache-Control':'public, max-age=86400'
  }});
 }
 if(query.get('catalog')==='wepay'){
  const r=await partnerCatalog();if(!r.ok)return r;
  const data=await r.json() as {entries:ReturnType<typeof normalizeFeed>,time:number,stale?:boolean};
  return json({...data,options:await settings(data)});
 }
 if(query.has('slip'))return slipHandler(req,query.get('slip')||'',identity);
 if(query.has('area'))return dashboard(identity,query);
 if(query.has('history')){
  if(!owner)return fail();
  const staff=admin&&query.has("manage");
  const sql="SELECT o.id,o.created,o.game,o.uid,o.region,o.item,o.price,o.status,o.demo"+(staff?",o.provider_amount,o.provider_company,w.state,w.transaction_id,w.code,w.dest_ref":"")+" FROM beka.orders o LEFT JOIN beka.wepay_jobs w ON w.order_id=o.id "+(staff?'WHERE (o.game<>8901 OR o.status IN (1,2)) ':'WHERE owner=? ')+"ORDER BY CASE WHEN o.game=8901 AND o.status=1 THEN 0 ELSE 1 END,o.created DESC LIMIT 200";
  const q=db.prepare(sql);
  return json({orders:(await (staff?q:q.bind(owner)).all()).results})
 }
 return json({options:await settings(),salesOpen:!!slipConfig().ready&&(await status()).enabled,admin,signed:identity.signed,me:await personal(identity),...(admin?{provider:await status()}:{})})
}
export const POST = database(handlePOST);
async function handlePOST(req:Request){
 const identity=ident(req),{admin,owner,signed}=identity;
 const slipId=new URL(req.url).searchParams.get('slip');
 if(slipId!==null)return slipHandler(req,slipId,identity);
 if(!owner||!req.headers.get('content-type')?.startsWith('application/json')||!req.headers.has('x-beka-client')||req.headers.get('sec-fetch-site')==='cross-site')return fail('ไม่สามารถส่งคำขอได้',403);
 const raw=await req.text();if(raw.length>180000)return fail();
 let p;try{p=JSON.parse(raw)}catch{return fail()}
 if(!p||typeof p!=='object')return fail();
 if(['member_profile','member_auth','member_email','member_password'].includes(p.action))return editMember(req,identity,p);
 if(p.action==='save_guide'){
  if(!admin||identity.owner!=='user-'+env.SHOP_OWNER_ID||req.headers.get('origin')!==new URL(req.url).origin)return fail('เฉพาะเจ้าของร้าน',403);
  const {code,text,image,revision}=p;
  if(typeof code!=='string'||!/^[A-Za-z0-9_-]{1,48}$/.test(code)||code.startsWith('PIN_')||
     typeof text!=='string'||text.length>2000||typeof revision!=='string'||typeof image!=='string'||image.length>160000)return fail();
  if(code!=='ROBLOX-USERNAME'&&!games.some(g=>service(g.id)?.code===code)){
   const feed=await (await partnerCatalog()).json() as {entries?:{code:string}[]};
   if(!feed.entries?.some(e=>e.code===code))return fail('ไม่พบเกม');
  }
  if(image){
   if(!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(image))return fail('รูปไม่ถูกต้อง');
   try{if(!atob(image.slice(23)).endsWith('\xff\xd9'))return fail()}catch{return fail()}
  }
  const key='guide-v1-'+code,guide={text:text.trim(),image,revision:crypto.randomUUID()};
  const result=revision
   ?await db.prepare("UPDATE beka.shop_settings SET value=? WHERE id=? AND value::jsonb->>'revision'=?").bind(JSON.stringify(guide),key,revision).run()
   :await db.prepare("INSERT INTO beka.shop_settings(id,value) VALUES (?,?) ON CONFLICT(id) DO NOTHING").bind(key,JSON.stringify(guide)).run();
  return result.meta.changes?json({guide}):fail('คู่มือถูกแก้ไขจากหน้าต่างอื่น กรุณาเปิดเกมใหม่',409);
 }
 if(p.action==='save_sales_ticker'||p.action==='read_sales_ticker'){
  if(!admin||req.headers.get('origin')!==new URL(req.url).origin)return fail('เฉพาะแอดมิน',403);
  if(p.action==='read_sales_ticker')return json({ticker:await readSaleSettings()});
  const ticker=saleSettings(p.ticker);
  if(!ticker)return fail('ตรวจสอบการตั้งค่าแถบรายการ');
  await db.prepare("INSERT INTO beka.shop_settings(id,value) VALUES ('sales-ticker-v1',?) ON CONFLICT(id) DO UPDATE SET value=excluded.value").bind(JSON.stringify(ticker)).run();
  return json({ticker});
 }
 if(p.action==='shop_layout'){
  if(!admin||req.headers.get('origin')!==new URL(req.url).origin)return fail('เฉพาะแอดมิน',403);
  if(!Array.isArray(p.rows)||p.rows.length>500||typeof p.revision!=='string')return fail();
  const seen=new Set<string>(),rows=[];
  for(const row of p.rows){
   if(!row||typeof row.code!=='string'||!/^[A-Za-z0-9_-]{1,48}$/.test(row.code)||seen.has(row.code)||
      typeof row.category!=='string'||!row.category.trim()||row.category.length>40||typeof row.popular!=='boolean')return fail();
   seen.add(row.code);
   rows.push({code:row.code,category:row.category.trim(),popular:row.popular});
  }
  const layout={revision:crypto.randomUUID(),rows};
  const value=JSON.stringify(layout);
  const changed=p.revision
   ?await db.prepare("UPDATE beka.shop_settings SET value=? WHERE id='store-layout-v1' AND value::jsonb->>'revision'=?").bind(value,p.revision).run()
   :await db.prepare("INSERT INTO beka.shop_settings(id,value) VALUES ('store-layout-v1',?) ON CONFLICT(id) DO NOTHING").bind(value).run();
  if(!changed.meta.changes)return fail('มีการเปลี่ยนแปลงจากอีกหน้าต่าง กรุณาเปิดเมนูใหม่แล้วลองอีกครั้ง',409);
  return json({layout});
 }
 if(p.action==='roblox_prices'){
  if(!admin||req.headers.get('origin')!==new URL(req.url).origin)return fail('เฉพาะแอดมิน',403);
  if(!Array.isArray(p.packages)||p.packages.length>100)return fail('บันทึกได้ไม่เกิน 100 แพ็กเกจ');
  const packages:{amount:number,price:number}[]=[];
  for(const row of p.packages){
   if(!row||!Number.isSafeInteger(row.amount)||row.amount<1||row.amount>99999999||!validBaht(row.price))return fail('ตรวจจำนวน Robux และราคา');
   if(packages.some(x=>x.amount===row.amount))return fail('จำนวน Robux ซ้ำกัน');
   packages.push({amount:row.amount,price:row.price});
  }
  packages.sort((a,b)=>a.amount-b.amount);
  await db.prepare("INSERT INTO beka.shop_settings(id,value) VALUES ('roblox-prices-v1',?) ON CONFLICT(id) DO UPDATE SET value=excluded.value").bind(JSON.stringify(packages)).run();
  return json({roblox:packages});
 }
 if(p.action==='game_icon'){
  if(!admin||req.headers.get('origin')!==new URL(req.url).origin)return fail('เฉพาะแอดมิน',403);
  const {code,image}=p;
  if(typeof code!=='string'||!/^[A-Za-z0-9_-]{1,48}$/.test(code))return fail();
  if(code!=='ROBLOX-USERNAME'&&!games.some(g=>service(g.id)?.code===code)){
   const feed=await (await partnerCatalog()).json() as {entries?:{code:string}[]};
   if(!feed.entries?.some(e=>e.code===code))return fail('ไม่พบเกม');
  }
  const key='icon-v1-'+code;
  if(image===null){
   await db.prepare('DELETE FROM beka.shop_settings WHERE id=?').bind(key).run();
   return json({iconVersion:''});
  }
  if(typeof image!=='string'||image.length>170000||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(image))return fail('รูปไม่ถูกต้อง');
  const bytes=image.slice(23);
  try{if(!atob(bytes).endsWith('\xff\xd9'))return fail()}catch{return fail()}
  const iconVersion=crypto.randomUUID();
  await db.prepare('INSERT INTO beka.shop_settings(id,value) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value').bind(key,iconVersion+bytes).run();
  return json({iconVersion});
 }
 if(p.action==='card_reveal'){
  if(!signed||req.headers.get('origin')!==new URL(req.url).origin||typeof p.id!=='string'||!/^BK-[A-F0-9]{12}$/.test(p.id))return fail('กรุณาเข้าสู่ระบบด้วยบัญชีผู้ซื้อ',403);
  const row=await db.prepare(`SELECT d.ref1,d.ref2 FROM beka.game_card_delivery d
   JOIN beka.orders o ON o.id=d.order_id JOIN beka.wepay_jobs j ON j.order_id=o.id AND j.transaction_id=d.transaction_id
   JOIN beka.beka_receipts r ON r.order_id=o.id AND r.price=o.price
   WHERE o.id=? AND o.owner=? AND o.demo=0 AND o.status=2 AND j.state='success'`).bind(p.id,owner).first<{ref1:string,ref2:string}>();
  return row?json({cardRefs:[row.ref1,row.ref2]}):fail('ไม่พบรหัสบัตรสำหรับบัญชีนี้',404);
 }
 if(p.action==='payment_read'||p.action==='payment_save'){
  if(!admin||req.headers.get('origin')!==new URL(req.url).origin)return fail('เฉพาะแอดมิน',403);
  return p.action==='payment_read'?json({payment:await paymentAt()}):savePayment(p);
 }
 if(p.action==='slip_info')return admin?slipInfo():fail('เฉพาะแอดมิน',403);
 if((p.action==='submit'||p.action==='update')&&admin||p.action==='cancel'){
  if(typeof p.id!=='string')return fail();
  if(p.action==='submit'&&await db.prepare('SELECT 1 FROM beka.orders WHERE id=? AND game=8901').bind(p.id).first())return fail('รายการนี้ให้แอดมินดำเนินการเอง',409);
  if(p.action==='submit'||(p.action==='update'&&p.status!==3)){
   const paid=await db.prepare('SELECT 1 FROM beka.orders o JOIN beka.beka_receipts r ON o.id=r.order_id AND o.price=r.price WHERE o.id=? AND o.demo=0 AND o.status IN (0,1)').bind(p.id).first();
   if(!paid||!slipConfig().ready)return fail('ต้องตรวจสลิปผ่านก่อนดำเนินการ',409);
  }
 }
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
  const {line,code,paused}=p.options||{};
  if(typeof line!=='string'||!/^@[a-zA-Z0-9._-]{2,32}$/.test(line))return fail('ตรวจสอบ LINE ID');
  const options=await settings();const blocked=new Set(options.pausedCodes);
  if(code!==undefined){if(typeof paused!=='boolean'||!games.some(g=>service(g.id)?.code===code))return fail();if(paused)blocked.add(code);else blocked.delete(code)}
  const safe={line,pausedCodes:Array.from(blocked),pricing:'wepay'};
  await db.prepare("INSERT INTO beka.shop_settings(id,value) VALUES ('config',?) ON CONFLICT(id) DO UPDATE SET value=excluded.value").bind(JSON.stringify(safe)).run();
  return json({options:await settings()});











 }
 if(p.action==='update'&&admin&&[1,2,3].includes(p.status)){
  if(p.status!==3&&await db.prepare("SELECT 1 FROM beka.orders WHERE id=? AND left(provider_company,4)='PIN_'").bind(p.id).first())return fail('กรุณาตรวจผลบัตรจากผู้ให้บริการ',409);
  const res=await db.locked(p.id,db.prepare("UPDATE beka.orders SET status=? WHERE id=? AND status IN (0,1) AND NOT EXISTS (SELECT 1 FROM beka.beka_receipts WHERE order_id=orders.id AND ?=3) AND NOT EXISTS (SELECT 1 FROM beka.wepay_jobs WHERE order_id=orders.id)").bind(p.status,p.id,p.status))
  return res.meta.changes?json({ok:true}):fail('สถานะเปลี่ยนไปแล้ว กรุณาโหลดใหม่')
 }
 if(p.action==='cancel'){
  const res=await db.locked(p.id,db.prepare('UPDATE beka.orders SET status=3 WHERE id=? AND owner=? AND status=0 AND NOT EXISTS (SELECT 1 FROM beka.beka_receipts WHERE order_id=orders.id) AND NOT EXISTS (SELECT 1 FROM beka.wepay_jobs WHERE order_id=orders.id)').bind(p.id,owner))
  return res.meta.changes?json({ok:true}):fail('ไม่สามารถยกเลิกรายการนี้ได้ กรุณาโหลดใหม่')
 }
 if(p.action==='roblox_checkout'){
  if(!signed||req.headers.get('origin')!==new URL(req.url).origin)return fail('กรุณาเข้าสู่ระบบก่อนสั่งซื้อ',401);
  const uid=p.uid;
  if(typeof uid!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9_]{1,18}[a-zA-Z0-9]$/.test(uid)||uid.split('_').length>2||!Number.isSafeInteger(p.amount)||!validBaht(p.price))return fail('ตรวจสอบ Username และแพ็กเกจอีกครั้ง');
  if(!slipConfig().ready||!(await status()).enabled)return fail('ร้านยังไม่เปิดรับชำระเงิน',409);
  const created=Date.now(),bank=await paymentAt(created);
  if(!bank.accountNumber||!bank.accountNameTH)return fail('ยังไม่ได้ตั้งค่าบัญชีรับเงิน',409);
  const rawPrices=await db.prepare("SELECT value FROM beka.shop_settings WHERE id='roblox-prices-v1'").first<string>('value');
  const rows:{amount:number,price:number}[]=rawPrices?JSON.parse(rawPrices):[];
  const pack=rows.find(x=>x.amount===p.amount&&x.price===p.price);
  if(!rawPrices||!pack)return fail('แพ็กเกจหรือราคาเปลี่ยนแล้ว กรุณาโหลดหน้าใหม่',409);
  await ensure(owner);
  const id='BK-'+crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase();
  const order={id,created,game:robloxUsernameId,uid,region:'',item:pack.amount.toLocaleString('en-US')+' Robux',price:pack.price,status:0,demo:0};
  const saved=await db.locked(owner,db.prepare(`INSERT INTO beka.orders(id,owner,created,game,uid,region,item,price,status,demo)
   SELECT ?,?,?,?,?,?,?,?,0,0 WHERE EXISTS (SELECT 1 FROM beka.members WHERE owner=? AND paused=0)
   AND (SELECT count(*) FROM beka.orders WHERE owner=? AND created>?)<10
   AND EXISTS (SELECT 1 FROM beka.shop_settings WHERE id='roblox-prices-v1' AND value=?)`).bind(id,owner,created,order.game,uid,'',order.item,pack.price,owner,owner,created-60000,rawPrices));
  return saved.meta.changes?json({order}):fail('ยังสร้างรายการไม่ได้ กรุณาตรวจบัญชีและโหลดราคาใหม่',409);
 }
 if(p.action!=='order')return fail();
 if(!signed)return fail('กรุณาเข้าสู่ระบบก่อนสั่งซื้อ',401);
 const c=await settings(),g=games.find(x=>x.id===p.game);
 if(!g||!Number.isInteger(p.index)||!validBaht(p.price)||typeof p.uid!=='string'||typeof p.region!=='string'||!validReference(g,p.uid,p.region))return fail();

 const pack=packs(g,c)[p.index];
 if((live(c)&&!c.offers[g.id])||p.demo!==!live(c)||!pack||pack.price!==p.price||pack.title!==p.item||pack.amount!==p.providerAmount)return fail("แพ็กเกจมีการเปลี่ยนแปลง กรุณาโหลดหน้าเว็บใหม่");
 if(!live(c)||!slipConfig().ready||!pack.amount||!service(g.id)?.code||pack.price<=0)return fail('ร้านยังไม่เปิดรับรายการนี้',409);
 if(!(await status()).enabled)return fail('ระบบเติมเกมยังไม่เปิดใช้งาน',503);
 try{if(!(await checkSource(g.id)).offers.some(row=>row.amount===pack.amount&&row.title===pack.title))return fail('แพ็กเกจนี้ยังไม่พร้อมจำหน่าย',409)}catch{return fail('ตรวจสอบแพ็กเกจไม่ได้ กรุณาลองใหม่ภายหลัง',503)}
 const member=await db.prepare('SELECT paused FROM beka.members WHERE owner=?').bind(owner).first<{paused:number}>();
 if(!member)await ensure(owner);
 if(member?.paused)return fail('บัญชีนี้ถูกพักการสั่งซื้อ กรุณาติดต่อร้านทาง LINE',403);
 const created=Date.now();
 const id='BK-'+crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase();
 const order={id,created,game:g.id,uid:p.uid,region:p.region,item:pack.title,price:pack.price,status:0,demo:Number(!live(c))};
 const res=await db.locked(owner,db.prepare('INSERT INTO beka.orders(id,owner,created,game,uid,region,item,price,status,demo,provider_amount,provider_company) SELECT ?,?,?,?,?,?,?,?,0,?,?,? WHERE (SELECT count(*) FROM beka.orders WHERE owner=? AND created>?)<10 AND EXISTS (SELECT 1 FROM beka.members WHERE owner=? AND paused=0)').bind(id,owner,created,g.id,p.uid,p.region,pack.title,pack.price,order.demo,pack.amount?pack.amount.toFixed(2):null,pack.amount?service(g.id)?.code||null:null,owner,created-60000,owner));
 return res.meta.changes?json({order}):fail("กรุณารอสักครู่ก่อนทำรายการใหม่",429)
}

// Payment verification runs on the server. Do not persist uploaded images.
type PaymentDetails={accountNumber:string,accountNameTH:string,qr:string};
async function paymentAt(at=Date.now()):Promise<PaymentDetails>{
 const v=await db.prepare("SELECT value FROM beka.shop_settings WHERE id LIKE 'payment-v1-%' AND id<=? ORDER BY id DESC LIMIT 1").bind('payment-v1-'+at).first<string>('value');
 if(v)return JSON.parse(v);
 const {accountNumber,accountNameTH}=slipConfig().receiver;
 return {accountNumber,accountNameTH,qr:''};
}
async function savePayment(p:any){
 const accountNumber=String(p.accountNumber||'').replace(/[\s-]/g,''),accountNameTH=String(p.accountNameTH||'').trim(),qr=p.qr;
 if(!/^\d{10}$/.test(accountNumber)||accountNameTH.length<3||accountNameTH.length>100||!/^([ก-๙A-Za-z .()-])+$/.test(accountNameTH))return fail('ตรวจเลขบัญชีกสิกรไทย 10 หลักและชื่อบัญชีภาษาไทย');
 if(typeof qr!=='string'||qr.length>170000||(qr&&!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(qr)))return fail('กรุณาเลือกรูป QR ใหม่');
 const prev=await paymentAt();
 if(prev.accountNumber!==accountNumber&&qr&&qr===prev.qr)return fail('กรุณาเปลี่ยน QR ให้ตรงกับบัญชีใหม่');
 const payment={accountNumber,accountNameTH,qr};
 await db.prepare('INSERT INTO beka.shop_settings(id,value) VALUES (?,?)').bind('payment-v1-'+Date.now(),JSON.stringify(payment)).run();
 return json({payment});
}
async function slipReceivers(at=Date.now()){
 const {accountNameTH,accountNumber,qr}=await paymentAt(at);
 const bank={...slipConfig().receiver,accountNameTH,accountNumber};
 if(!qr)return [bank];
 // Only an explicitly registered QR may add a wallet to the order's receiver list.
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(qr));
 const key='wallet-v1-'+Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
 const wallet=await db.prepare('SELECT value FROM beka.shop_settings WHERE id=?').bind(key).first<string>('value');
 return wallet&&/^\d{15}$/.test(wallet)?[bank,{accountType:'02004',accountNumber:wallet}]:[bank];
}
function slipConfig(){
 const e=env as any;
 const origin=String(e.SLIP2GO_ORIGIN||'').trim().replace(/\/+$/,'');
 const secret=String(e.SLIP2GO_SECRET||'').trim();
 const receiver={accountType:String(e.SLIP2GO_ACCOUNT_TYPE||'').trim(),accountNumber:String(e.SLIP2GO_ACCOUNT_NUMBER||'').replace(/[\s-]/g,''),accountNameTH:String(e.SLIP2GO_ACCOUNT_NAME_TH||'').trim()};
 const apiReady=!!secret&&/^https:\/\/[a-z0-9-]+\.slip2go\.com$/.test(origin);
 const recipientReady=/^\d{5}$/.test(receiver.accountType)&&/^\d{8,18}$/.test(receiver.accountNumber)&&receiver.accountNameTH.length>=3;
 const ready=!!(apiReady&&recipientReady&&e.BEKA_SALES==='enabled'&&e.SHOP_OWNER_ID&&e.SHOP_OWNER&&e.SUPABASE_URL&&e.SUPABASE_PUBLISHABLE_KEY&&e.WEPAY_LIVE==='enabled');
 return {ready,origin,receiver,secret,apiReady,recipientReady};
}
async function slipInfo(){
 const c=slipConfig();
 if(!c.apiReady)return fail('ตรวจสอบ SLIP2GO_ORIGIN และ SLIP2GO_SECRET ใน Cloudflare ใช้ URL หลัก https://…slip2go.com เท่านั้น',409);
 try{
  const response=await fetch(c.origin+'/api/account/info',{headers:{Authorization:'Bearer '+c.secret,Accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(10000)});
  if(response.status===401||response.status===403)return fail('Slip2Go ปฏิเสธการเชื่อมต่อ ตรวจคีย์และสิทธิ์ IP ของร้าน',409);
  if(!response.ok)return fail('Slip2Go ไม่พร้อมให้บริการ HTTP '+response.status,502);
  const info=await response.json() as {code:string,data?:{tokenRemaining?:number,estimatedQuotaSlip?:number}};
  if(String(info.code)!=='200001'||!info.data)return fail('ยังยืนยันบัญชี Slip2Go ไม่ได้ กรุณาตรวจคีย์ของร้าน',409);
  const quota=info.data.estimatedQuotaSlip,tokens=info.data.tokenRemaining;
  return json({notice:['เชื่อมต่อบัญชี Slip2Go สำเร็จ',Number.isFinite(quota)?'โควตาประมาณ '+quota+' สลิป':Number.isFinite(tokens)?'เหลือ '+tokens+' โทเคน':'',c.recipientReady?'กรอกข้อมูลผู้รับครบแล้ว (ยังไม่ได้ทดสอบสลิป)':'ข้อมูลผู้รับยังไม่ครบ'].filter(Boolean).join(' · ')});
 }catch{return fail('ติดต่อ Slip2Go ไม่สำเร็จ กรุณาตรวจ API URL หรือลองใหม่ภายหลัง',502)}
}
function validBaht(x:unknown){return typeof x==='number'&&Number.isFinite(x)&&x>0&&x<=999999&&Number(x.toFixed(2))===x}
// Slip2Go checkDate uses Thai wall time with Z. Accept a Z timestamp in either representation only inside the order window.
function slipTimestamp(value:unknown,created:number){
 if(typeof value!=='string')return NaN;
 const t=Date.parse(value);
 return value.endsWith('Z')&&t>Number(created)+1800000?t-7*3600000:t;
}
function verifiedSlip(data:any,price:number,created:number,now:number){
 const t=slipTimestamp(data?.dateTime,created);
 return typeof data?.transRef==="string"&&/^[a-zA-Z0-9._-]{1,128}$/.test(data.transRef)&&validBaht(price)&&price>0&&data.amount===price&&Number.isFinite(t)&&t>=created&&t<=now+60000&&t<=created+1800000;
}
async function testReceipt(req:Request){
 const c=slipConfig();
 if(!c.apiReady||!c.recipientReady)return fail('ข้อมูลผู้รับไม่ครบ',503);
 const page=(body:string)=>new Response('<!doctype html><html lang="th"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>BEKA SHOP · ตรวจสลิป</title><main><h1>BEKA SHOP · ทดสอบ Slip2Go</h1><p>เฉพาะแอดมิน · ตรวจผู้รับและยอดเงินโดยไม่สร้างออเดอร์หรือส่งเติมเกม</p>'+body+'<p><a href="/admin">กลับหลังร้าน</a></p></main></html>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private,no-store','Content-Security-Policy':"default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"}});
 if(req.method==='GET')return page('<form method="post" enctype="multipart/form-data"><label>ยอดเงิน (บาท) <input name="amount" type="number" min="0.01" step="0.01" required></label><p><label>สลิป JPG หรือ PNG <input name="file" type="file" accept="image/jpeg,image/png" required></label></p><button>ส่งตรวจ Slip2Go 1 ครั้ง</button></form>');
 if(req.headers.get('origin')!==new URL(req.url).origin||!req.headers.get('content-type')?.startsWith('multipart/form-data;'))return fail('ไม่อนุญาต',403);
 const n=Number(req.headers.get('content-length'));if(!n||n>4200000)return fail('ไฟล์ใหญ่เกินไป',413);
 const f=await req.formData(),file=f.get('file'),amount=Number(f.get('amount'));
 if(!validBaht(amount)||amount<=0||!(file instanceof File)||!file.size||!['image/png','image/jpeg'].includes(file.type))return fail();
 const form=new FormData();form.append('file',file,file.type==='image/png'?'slip.png':'slip.jpg');
 form.append('payload',JSON.stringify({checkDuplicate:true,checkReceiver:await slipReceivers(),checkAmount:{type:'eq',amount:amount.toFixed(2)}}));
 try{
  const res=await fetch(c.origin+'/api/verify-slip/qr-image/info',{method:'POST',headers:{Authorization:'Bearer '+c.secret},body:form,redirect:'manual',signal:AbortSignal.timeout(13000)});
  const result=await res.json() as any;
  const status=/^[0-9]{6}$/.test(String(result.code))?String(result.code):'unknown';
  const ok=res.ok&&status==='200200'&&result.data?.amount===amount&&/^[a-zA-Z0-9._-]{1,128}$/.test(result.data?.transRef||'')&&Number.isFinite(Date.parse(result.data?.dateTime));
  return page('<h2>'+(ok?'ผ่าน · บัญชีผู้รับตรง ยอด '+amount.toFixed(2)+' บาท':'ไม่ผ่าน')+'</h2><p>Slip2Go '+status+'</p>');
 }catch{return fail('ไม่ทราบผลการตรวจ กรุณาตรวจประวัติ Slip2Go ก่อนส่งอีกครั้ง',503)}
}
async function slipHandler(req:Request,id:string,identity:ReturnType<typeof ident>){
 if(id==='test'&&identity.admin)return testReceipt(req);
 const config=slipConfig();
 if(!identity.signed||!/^BK-[A-F0-9]{12}$/.test(id))return fail("กรุณาเข้าสู่ระบบ",401);
 if(!config.ready||!(await status()).enabled)return fail("ยังไม่เปิดรับชำระเงิน",503);
 const order=await db.prepare("SELECT game,owner,created,price,status FROM beka.orders WHERE id=? AND demo=0 AND ((game=8901 AND provider_company IS NULL) OR (game<>8901 AND provider_company IS NOT NULL AND provider_amount IS NOT NULL))").bind(id).first<any>();
 if(!order||(!identity.admin&&order.owner!==identity.owner))return fail("ไม่พบรายการ",404);
 const receipt=await db.prepare("SELECT verified FROM beka.beka_receipts WHERE order_id=? AND price=?").bind(id,order.price).first();
 if(receipt)return json({verified:true,manual:Number(order.game)===robloxUsernameId});
 const expired=Date.now()>Number(order.created)+1800000;
 if(req.method==="GET"){
  if(order.status!==0)return fail('รายการนี้ไม่อยู่ระหว่างรอชำระเงิน',409);
  return json({verified:false,expired,expiresAt:Number(order.created)+1800000,payment:expired?null:await paymentAt(Number(order.created))});
 }
 if(order.owner!==identity.owner||order.status!==0||expired)return fail("ไม่สามารถตรวจสลิปสำหรับรายการนี้ กรุณาติดต่อร้าน",409);
 if(req.headers.get("origin")!==new URL(req.url).origin||!req.headers.get("content-type")?.startsWith("multipart/form-data;"))return fail("คำขอไม่ถูกต้อง",403);
 const size=Number(req.headers.get("content-length"));
 if(!size||size>4200000)return fail("ใช้รูปขนาดไม่เกิน 4 MB",413);
 const file=(await req.formData()).get("file");
 if(!(file instanceof File)||!file.size||file.size>4194304||!["image/jpeg","image/png"].includes(file.type))return fail("กรุณาใช้ไฟล์ JPG หรือ PNG");
 const lock=await db.prepare("INSERT INTO beka.beka_checks(order_id,attempts,last_try) VALUES(?,1,?) ON CONFLICT(order_id) DO UPDATE SET attempts=beka_checks.attempts+1,last_try=excluded.last_try WHERE beka_checks.attempts<3 AND beka_checks.last_try<excluded.last_try-20000").bind(id,Date.now()).run();
 if(!lock.meta.changes)return fail("เว้น 20 วินาทีก่อนลองอีกครั้ง ตรวจได้ 3 ครั้งต่อออเดอร์ หากยังไม่ได้ให้ติดต่อร้าน",429);
 const form=new FormData();
 form.append("file",file,file.type==="image/png"?"slip.png":"slip.jpg");
 form.append("payload",JSON.stringify({checkDuplicate:true,checkReceiver:await slipReceivers(Number(order.created)),checkAmount:{type:"eq",amount:Number(order.price).toFixed(2)},checkDate:{type:"gte",date:new Date(Number(order.created)+7*3600000).toISOString()}}));
 try{
  const response=await fetch(config.origin+"/api/verify-slip/qr-image/info",{method:"POST",headers:{Authorization:"Bearer "+config.secret},body:form,redirect:"manual",signal:AbortSignal.timeout(13000)});
  const result=await response.json() as any;
  if(Date.now()>Number(order.created)+1800000||!response.ok||String(result.code)!=="200200"||!verifiedSlip(result.data,Number(order.price),Number(order.created),Date.now()))return fail("ยังยืนยันสลิปไม่ได้ กรุณาติดต่อร้านพร้อมเลขออเดอร์ ห้ามโอนซ้ำ",422);
  if(Number(order.game)===robloxUsernameId){
   const queued=await db.locked(id,db.prepare(`WITH paid AS (
    INSERT INTO beka.beka_receipts(order_id,trans_ref,price,transferred,verified)
    SELECT id,?,price,?,? FROM beka.orders WHERE id=? AND owner=? AND game=8901 AND price=? AND status=0 AND demo=0 AND provider_company IS NULL
    ON CONFLICT DO NOTHING RETURNING order_id)
    UPDATE beka.orders SET status=1 FROM paid WHERE orders.id=paid.order_id AND orders.status=0`)
    .bind(result.data.transRef,slipTimestamp(result.data.dateTime,Number(order.created)),Date.now(),id,identity.owner,order.price));
   return queued.meta.changes?json({verified:true,manual:true}):fail('สลิปซ้ำหรือสถานะเปลี่ยน กรุณาตรวจรายการเดิม ห้ามโอนซ้ำ',409);
  }
  const r=await db.locked(id,db.prepare("INSERT INTO beka.beka_receipts(order_id,trans_ref,price,transferred,verified) SELECT id,?,price,?,? FROM beka.orders WHERE id=? AND owner=? AND price=? AND status=0 AND demo=0 ON CONFLICT DO NOTHING").bind(result.data.transRef,slipTimestamp(result.data.dateTime,Number(order.created)),Date.now(),id,identity.owner,order.price));
  if(!r.meta.changes)return fail("สลิปซ้ำหรือสถานะเปลี่ยน กรุณาติดต่อร้าน ห้ามโอนซ้ำ",409);
  try{await submit(id,'auto-slip2go')}catch{return json({verified:true,review:true})}
  const job=await db.prepare("SELECT state FROM beka.wepay_jobs WHERE order_id=?").bind(id).first<{state:string}>();
  return json({verified:true,review:!job||job.state==='review'});
 }catch{return fail("ตรวจสอบไม่สำเร็จ กรุณาติดต่อร้าน ห้ามโอนซ้ำ",503)}
}


type WCompany={company_id:string,company_name:string,denomination:{description:string|null,product_availability:boolean,price:number}[],gameservers?:{name:string,value:string}[],refs_format?:{ref1?:string}};
function cleanText(raw:string){
 return raw.replace(/<s\b[^>]*>[\s\S]*?<\/s>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/\s+/g,' ').trim().slice(0,540);
}
function normalizeFeed(input:WCompany[]){
 const seen=new Set<string>();

 if(!Array.isArray(input)||!input.length)throw Error('Missing gtopup');
 return input.map(c=>{
  const code=c.company_id;
  if(!/^[A-Za-z0-9_-]{1,48}$/.test(code)||seen.has(code)||!c.company_name||!Array.isArray(c.denomination))throw Error('Invalid company');
  seen.add(code);
  const g=games.find(g=>service(g.id)?.code===code),sku=g&&service(g.id);
  const servers=c.gameservers||[];
  const matches=sku&&sku.format===c.refs_format?.ref1&&sku.servers.every(x=>servers.some(y=>x.name===y.name&&x.value===y.value));
  const items=c.denomination.map(d=>{
   const amount=Number(d.price);
   if(!Number.isFinite(amount)||amount<0)throw Error('Invalid amount');
   const active=d.product_availability===true&&validBaht(d.price)&&c.denomination.filter(x=>x.price===d.price).length===1;
   const label=matches&&active&&g?liveTitle(g.id,amount,d.description||''):'';const reviewed=!!label;
   return {label,amount,title:cleanText(d.description||''),active,reviewed};
  }).sort((a,b)=>Number(b.active)-Number(a.active)||a.amount-b.amount);
  return {code,name:cleanText(c.company_name),items,servers:servers.map(x=>cleanText(x.name))};
 });
}
function combinedFeed(data:{gtopup:WCompany[],cashcard?:WCompany[]}){
 const entries=normalizeFeed(data.gtopup).filter(e=>!e.code.startsWith('PIN_'));
 const cards=Array.isArray(data.cashcard)?data.cashcard:[];
 for(const g of games.filter(g=>isGameCard(g.id))){
  const code=service(g.id)!.code;
  const matches=cards.filter(c=>c&&'PIN_'+c.company_id===code);
  if(matches.length!==1||!Array.isArray(matches[0].denomination))continue;
  const rows=matches[0].denomination;
  const items=rows.filter(d=>d&&validBaht(d.price)&&Number.isInteger(d.price)&&rows.filter(x=>x?.price===d.price).length===1).map(d=>{
   const active=d.product_availability===true,title=cardTitle(d.price);
   return {amount:d.price,title,label:title,active,reviewed:true};
  }).sort((a,b)=>Number(b.active)-Number(a.active)||a.amount-b.amount);
  if(items.length)entries.push({code,name:g.name,items,servers:[]});
 }
 return entries;
}
async function partnerCatalog(){
 const key='gtopup-feed-v4',now=Date.now();
 const read=async()=>{const raw=await db.prepare('SELECT value FROM beka.shop_settings WHERE id=?').bind(key).first<string>('value');return raw?JSON.parse(raw):null};
 const previous=await read();
 if(previous&&now-previous.time<300000)return json(previous);
 const source=await db.prepare("SELECT value FROM beka.shop_settings WHERE id='gtopup-source-v1'").first<string>('value');
 const stored=source?JSON.parse(source):null;
 const cached=stored&&(!previous||stored.time>previous.time)?{time:stored.time,entries:combinedFeed(stored.data)}:previous;
 if(cached&&now-cached.time<300000)return json(cached);
 const lock=await db.prepare("INSERT INTO beka.shop_settings AS s(id,value) VALUES ('gtopup-refresh-ms',?) ON CONFLICT(id) DO UPDATE SET value=excluded.value WHERE s.value::bigint < ?").bind(String(now),now-20000).run();
 if(lock.meta.changes){
  try{
   const res=await fetch('https://nubnurdknklcanhuqtqn.supabase.co/functions/v1/beka-game-catalog',{redirect:'manual',signal:AbortSignal.timeout(11000)});
   if(!res.ok)throw Error('Unavailable');
   const payload=await res.json() as {time:number,data:{gtopup:WCompany[],cashcard?:WCompany[]}};
   const fresh={time:payload.time,entries:combinedFeed(payload.data)};
   await db.prepare('INSERT INTO beka.shop_settings(id,value) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value').bind(key,JSON.stringify(fresh)).run();
   return json({...fresh,stale:now-fresh.time>300000});
  }catch(e){console.warn('wePAY feed refresh failed',e instanceof Error?e.name:'unknown')}
 }
 return cached?json({...cached,stale:true}):fail('กำลังโหลดข้อมูล wePAY',503);
}
