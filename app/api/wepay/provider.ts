import {db} from '../database';
import {env} from 'cloudflare:workers';
import {extraDescriptions,service,ref,isGameCard,cardTitle,type Order} from '../../catalog';
import raw from './descriptions.json';
const descriptions:Record<string,Record<string,string>>={...raw,...extraDescriptions};
const endpoint='https://www.wepay.in.th/client_api.json.php';
const callback='https://beka-shop.nakamuralove24.workers.dev/api/wepay/callback';
type Job={order_id:string,state:string,dest_ref:string,transaction_id:string|null};
import {ProviderError,readLink,relay,relayIssue,probe,saveLink,type Link} from './relay';
export {ProviderError};
export async function status(link?:Link){
 const routing=link||await readLink();
 const ready=routing.ip?routing.connected&&(routing.host==='fixie'||!!env.BEKA_RELAY_SIGNING_KEY):configured();
 return {link:routing,configured:ready,enabled:ready&&env.WEPAY_LIVE==='enabled'}
}
export async function setRoute(ip:unknown,host:unknown){
 const saved=await saveLink(ip,host);
 return {provider:await status(saved),notice:'บันทึกการตั้งค่าแล้ว'};
}
export async function testRoute(){
 await limit();
 const {link,notice,code}=await probe();
 return {provider:await status(link),notice:notice||(link.connected?'ตรวจ IP และเช็กยอด wePAY ผ่านแล้ว':code+' · '+result(code))}
}
export const configured=()=>!!(env.WEPAY_USERNAME?.trim()&&/^[a-f0-9]{32}$/i.test(env.WEPAY_PASSWORD_HASH||''));

const now=()=>Date.now();
export function result(code:string){
 return ({'10003':'ส่งคำขอถี่เกินไป','20001':'ข้อมูลเข้าสู่ระบบไม่ถูกต้อง','20003':'ข้อมูลเข้าสู่ระบบไม่ถูกต้อง','20004':'บัญชีนี้ยังไม่มีสิทธิ์เรียก API','20005':'IP เซิร์ฟเวอร์ยังไม่ได้รับอนุญาต','30001':'ไม่พบเกม','30004':'กำลังประมวลผล','30005':'ตรวจสอบ URL รับผล','30007':'ยอดไม่ถูกต้อง','30009':'ตรวจสอบไอดีผู้เล่น','30016':'พบรายการซ้ำ กรุณาตรวจประวัติ','30019':'เครดิตไม่เพียงพอ','30020':'บัญชีไม่มีสิทธิ์ใช้บริการนี้'} as Record<string,string>)[code]||'ตรวจสอบกับ wePAY';
}
async function limit(){
 // One atomic gate shared by all isolates. No queue or automatic retries of purchases.
 const res=await db.prepare("INSERT INTO beka.shop_settings(id,value) VALUES('wepay-gate',?) ON CONFLICT(id) DO UPDATE SET value=excluded.value WHERE CAST(shop_settings.value AS BIGINT)<=?").bind(String(now()+350),now()).run();
 if(!res.meta.changes)throw new ProviderError('มีคำขออื่นกำลังทำงาน กรุณารอสักครู่');
}
async function post(fields:Record<string,string>){
 const route=await readLink();
 if(route.ip){
  if(!route.connected)throw new ProviderError('โปรดทดสอบ IP และเช็กยอดให้ผ่านก่อนใช้งาน');
  const v=await relay(route,fields);
  if(v.error||!v.data)throw new ProviderError(relayIssue(v));
  return v.data
 }
 if(!configured())throw new ProviderError('ยังไม่ได้ตั้งค่าบัญชี wePAY บนเซิร์ฟเวอร์');
 const res=await fetch(endpoint,{method:'POST',redirect:'manual',headers:{'Content-Type':'application/json'},body:JSON.stringify({...fields,username:env.WEPAY_USERNAME!.trim(),password_hash:env.WEPAY_PASSWORD_HASH!.toLowerCase()}),signal:AbortSignal.timeout(12000)});
 if(!res.ok)throw new ProviderError('ไม่ได้รับผลยืนยันจาก wePAY');
 const a=await res.json() as Record<string,unknown>;
 if(!a||!/^\d{5}$/.test(String(a.code)))throw new ProviderError('รูปแบบผลตอบกลับไม่ถูกต้อง');
 return a;
}
export async function balance(){
 await limit();
 const v=await post({type:'balance_inquiry'});
 if(v.code!=='00000'||!Number.isFinite(Number(v.available_balance)))throw new ProviderError(String(v.code)+' · '+result(String(v.code)));
 return {balance:Number(v.available_balance)};
}
function cleanText(raw:string){
 return raw.replace(/<s\b[^>]*>[\s\S]*?<\/s>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/\s+/g,' ').trim().slice(0,540);
}
export function liveTitle(game:number,amount:number,rawText:string){
 const s=service(game);if(!s||typeof rawText!=='string'||!Number.isFinite(amount)||amount<=0||amount>999999||Number(amount.toFixed(2))!==amount)return '';
 const known=s.products.find(p=>p.amount===amount);
 if(known&&descriptions[s.code]?.[String(amount)]===rawText)return known.title;
 return cleanText(rawText);
}
export async function checkSource(game:number){
 const s=service(game);if(!s)throw new ProviderError('เกมนี้ไม่มีรหัสบริการ');
 if(isGameCard(game)){
  const raw=await db.prepare("SELECT value FROM beka.shop_settings WHERE id='gtopup-source-v1'").first<string>('value');
  const feed=raw?JSON.parse(raw):null;
  if(!feed||!(Math.abs(Date.now()-feed.time)<300000))throw new ProviderError('กำลังอัปเดตสต็อกบัตร กรุณาลองใหม่');
  const matches=feed.data.cashcard.filter((c:{company_id:string})=>'PIN_'+c.company_id===s.code);
  if(matches.length!==1)throw new ProviderError('บัตรนี้ไม่พร้อมจำหน่าย');
  const rows:{price:number,product_availability:boolean}[]=matches[0].denomination;
  const offers=rows.filter(x=>x.product_availability===true&&Number.isInteger(x.price)&&x.price>0&&rows.filter(y=>y.price===x.price).length===1).map(x=>({amount:x.price,title:cardTitle(x.price)}));
  return {offers,amounts:offers.map(x=>x.amount)};
 }
 await limit();
 const res=await fetch('https://www.wepay.in.th/comp_export.php?json',{redirect:'manual',signal:AbortSignal.timeout(9000),cache:'no-store'});
 if(!res.ok)throw new ProviderError('ตรวจสอบแค็ตตาล็อก wePAY ไม่สำเร็จ');
 type Product={price:number,description:string,product_availability:boolean};
 type Company={company_id:string,refs_format:{ref1:string},gameservers:{name:string,value:string}[],denomination:Product[]};
 const entries=(await res.json() as {data:{gtopup:Company[]}}).data.gtopup;
 const matched=entries.filter(c=>c.company_id===s.code);const company=matched.length===1?matched[0]:undefined;
 if(!company||company.refs_format.ref1!==s.format||s.servers.some(a=>!company.gameservers.some(b=>a.name===b.name&&a.value===b.value)))throw new ProviderError('ข้อมูลบริการเปลี่ยนไป กรุณาตรวจสอบรหัสและเซิร์ฟเวอร์กับ wePAY');
 const offers=company.denomination.filter(p=>p.product_availability===true&&company.denomination.filter(q=>q.price===p.price).length===1).map(p=>({amount:p.price,title:liveTitle(game,p.price,p.description)})).filter(p=>!!p.title);
 return {amounts:offers.map(x=>x.amount),offers};
}
export async function submit(id:string,actor:string){
 if(!(await status()).enabled)throw new ProviderError('ปิดการใช้เครดิตจริงอยู่');
 const o=await db.prepare('SELECT * FROM beka.orders WHERE id=?').bind(id).first<Order>();
 if(!o||o.demo!==0||o.status!==0||!o.provider_amount||!o.provider_company)throw new ProviderError('รายการนี้ไม่พร้อมส่ง');
 const s=service(o.game),amount=Number(o.provider_amount),reference=ref(o.game,o.uid,o.region);
 if(!s||!reference||s.code!==o.provider_company)throw new ProviderError('รหัสสินค้าไม่ตรงกับรายการ');
 if(!(await checkSource(o.game)).offers.some(x=>x.amount===amount&&x.title===o.item))throw new ProviderError('แพ็กเกจเปลี่ยนแปลงหรือหยุดให้บริการ ยังไม่ส่งคำสั่ง');
 await new Promise(resolve=>setTimeout(resolve,400));await limit();
 const dest='BK'+crypto.randomUUID().replaceAll('-','').slice(0,18);
 // Persist the one-shot claim before contacting the partner. Never resubmit on an ambiguous error.
 const claim=await db.locked(id,db.prepare(`
  WITH claimed AS (
    INSERT INTO beka.wepay_jobs(order_id,dest_ref,state,created,modified,code,confirmed_by)
    SELECT id,?,'sending',?,?,'',? FROM beka.orders
    WHERE id=? AND status=0 AND demo=0
      AND EXISTS (SELECT 1 FROM beka.beka_receipts WHERE order_id=orders.id AND price=orders.price)
    ON CONFLICT DO NOTHING RETURNING order_id
  )
  UPDATE beka.orders SET status=1 FROM claimed WHERE orders.id=claimed.order_id
 `).bind(dest,now(),now(),actor,id));
 if(!claim.meta.changes)throw new ProviderError('รายการถูกดำเนินการแล้วหรือยังไม่ได้ตรวจสลิป');
 let tx:string|null=null,code='UNKNOWN';
 try{
  const reply=await post({type:isGameCard(o.game)?'cashcard':'gtopup',pay_to_company:isGameCard(o.game)?s.code.slice(4):s.code,pay_to_amount:amount.toFixed(2),pay_to_ref1:reference,dest_ref:dest,resp_url:callback});
  code=String(reply.code);
  if(code==='00000'&&/^[1-9]\d{0,24}$/.test(String(reply.transaction_id))&&(typeof reply.transaction_id==='string'||Number.isSafeInteger(reply.transaction_id)))tx=String(reply.transaction_id);
 }catch{ /* No safe automatic retry. */ }
 await db.batch([
  db.prepare("UPDATE beka.wepay_jobs SET state=?,transaction_id=?,code=?,modified=? WHERE order_id=? AND state='sending'").bind(tx?'pending':'review',tx,code,now(),id),
  db.prepare("UPDATE beka.orders SET status=? WHERE id=? AND status=1").bind(tx?1:5,id)
 ]);
 return {ok:true};
}
export async function lookup(id:string,tx?:string){
 const job=await db.prepare("SELECT * FROM beka.wepay_jobs WHERE order_id=?").bind(id).first<Job>();
 if(!job)throw new ProviderError('ไม่พบรายการ');
 if(['success','failed'].includes(job.state))return {ok:true};
 const transaction=job.transaction_id||tx;
 if(!transaction||!/^[1-9]\d{0,24}$/.test(transaction))throw new ProviderError('ตรวจเลขธุรกรรมในประวัติ wePAY ก่อน ห้ามส่งเติมซ้ำ');
 await limit();
 const answer=await post({type:'get_output',transaction_id:transaction});
 if(answer.code!=='00000'||typeof answer.output!=='string')throw new ProviderError(result(String(answer.code)));
 const p=new URLSearchParams(answer.output);
 if(['transaction_id','dest_ref','status'].some(k=>p.getAll(k).length!==1)||p.get('transaction_id')!==transaction||p.get('dest_ref')!==job.dest_ref||!['2','4'].includes(p.get('status')||''))throw new ProviderError('ผลไม่ตรงกับเลขอ้างอิง หรือยังไม่ยืนยันผล');
 const ok=p.get('status')==='2';
 const order=await db.prepare('SELECT game FROM beka.orders WHERE id=?').bind(id).first<{game:number}>();
 const card=ok&&order&&isGameCard(order.game);
 const refs=['cashcard_ref1','cashcard_ref2'].map(k=>{const items=p.getAll(k);if(items.length>1)throw new ProviderError('ผลบัตรซ้ำ');const v=(items[0]||'').trim();return /^(null|undefined|-)$/i.test(v)?'':v});
 if(card&&(!refs.join('')||refs.join('').length>2000))throw new ProviderError('รอรหัสบัตรจากผู้ให้บริการ กรุณาตรวจผลอีกครั้ง ห้ามซื้อซ้ำ');
 await db.batch([
  db.prepare("UPDATE beka.wepay_jobs SET transaction_id=?,state=?,modified=?,code=? WHERE order_id=? AND state IN ('pending','review','sending') AND (transaction_id IS NULL OR transaction_id=?)").bind(transaction,ok?'success':'failed',now(),p.get('status'),id,transaction),
  ...(card?[db.prepare("INSERT INTO beka.game_card_delivery(order_id,transaction_id,ref1,ref2) SELECT order_id,transaction_id,?,? FROM beka.wepay_jobs WHERE order_id=? AND transaction_id=? AND state='success' ON CONFLICT(order_id) DO NOTHING").bind(refs[0],refs[1],id,transaction)]:[]),
  db.prepare("UPDATE beka.orders SET status=? WHERE id=? AND EXISTS (SELECT 1 FROM beka.wepay_jobs WHERE order_id=? AND state=? AND transaction_id=?)").bind(ok?2:4,id,id,ok?'success':'failed',transaction)
 ]);
 return {ok:true};
}
// The callback is only a notification. Verify its result independently with the authenticated API.
export async function callbackNotice(p:URLSearchParams){
 const dest=p.get('dest_ref'),transaction=p.get('transaction_id');
 if(!dest||!transaction||!/^BK[a-f0-9]{18}$/.test(dest)||!['2','4'].includes(p.get('status')||''))return false;
 const job=await db.prepare("SELECT * FROM beka.wepay_jobs WHERE dest_ref=? AND transaction_id=?").bind(dest,transaction).first<Job>();
 if(!job)return false;
 await lookup(job.order_id);
 return true;
}
