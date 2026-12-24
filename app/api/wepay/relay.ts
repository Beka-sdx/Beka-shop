import {db} from '../database';
import {env} from 'cloudflare:workers';

export class ProviderError extends Error {}
export type Link={ip:string,host:string,tested:number,observed:string,connected:boolean};
const empty:Link={ip:'',host:'',tested:0,observed:'',connected:false};
const slot='wepay-relay-v1';

export function publicV4(ip:string) {
 if(!/^(?:0|[1-9]\d{0,2})(?:\.(?:0|[1-9]\d{0,2})){3}$/.test(ip))return false;
 const parts=ip.split('.').map(Number),[a,b,c]=parts;
 return !parts.some(n=>n>255)&&a>0&&a<224&&a!==10&&a!==127&&
 !(a===100&&b>=64&&b<=127)&&!(a===169&&b===254)&&!(a===172&&b>=16&&b<=31)&&
 !(a===192&&(b===168||(b===0&&(c===0||c===2))||(b===88&&c===99)))&&
 !(a===198&&(b===18||b===19||(b===51&&c===100)))&&!(a===203&&b===0&&c===113);
}
function approvedList(value:string){
 const ips=value.split(',');
 return ips.length<=2 && ips.every(publicV4) && new Set(ips).size===ips.length;
}
function normalizeIPs(value:string){return value.split(',').map(ip=>ip.trim()).join(',')}
function domain(value:string){
 if(!value)return '';
 if(value==='fixie')return value;
 const host=value.toLowerCase().replace(/^https:\/\//,'').replace(/\/(beka-wepay\.php)?$/,'');
 if(host.length>253||!/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)||/\.(internal|local|localhost|invalid|test|onion|home|arpa|example|localdomain|chatgpt\.site|workers\.dev)$/.test(host))
  throw new ProviderError('กรอกชื่อโดเมน HTTPS ของเซิร์ฟเวอร์ เช่น pay.yourshop.com โดยไม่ใส่พอร์ตหรือพาธอื่น');
 return host
}
export async function readLink():Promise<Link>{
 const raw=await db.prepare('SELECT value FROM beka.shop_settings WHERE id=?').bind(slot).first<string>('value');
 return raw?JSON.parse(raw):{...empty}
}
export async function saveLink(ip:unknown,host:unknown):Promise<Link>{
 if(typeof ip!=='string'||typeof host!=='string'||!approvedList(normalizeIPs(ip)))throw new ProviderError('กรอก IPv4 สาธารณะ 1 หรือ 2 หมายเลขที่ไม่ซ้ำกัน คั่นด้วยเครื่องหมายจุลภาค');
 const next={...empty,ip:normalizeIPs(ip),host:domain(host.trim())};
 const old=await readLink();
 if(old.ip===next.ip&&old.host===next.host)return old;
 const saved=await db.prepare("INSERT INTO beka.shop_settings(id,value) SELECT ?,? WHERE NOT EXISTS (SELECT 1 FROM beka.wepay_jobs WHERE state IN ('pending','sending','review')) ON CONFLICT(id) DO UPDATE SET value=excluded.value").bind(slot,JSON.stringify(next)).run();
 if(!saved.meta.changes)throw new ProviderError('มีรายการ wePAY ที่ยังไม่ทราบผล โปรดตรวจสอบก่อนเปลี่ยน IP');
 return next
}
async function sign(body:string){
 const key=env.BEKA_RELAY_SIGNING_KEY;
 if(!key)throw new ProviderError('ยังไม่ได้ตั้งค่ากุญแจสำหรับเชื่อมเซิร์ฟเวอร์');
 const k=await crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(key),c=>c.charCodeAt(0)),{name:'Ed25519'},false,['sign']);
 const signature=await crypto.subtle.sign('Ed25519',k,new TextEncoder().encode(body));
 return btoa(String.fromCharCode(...new Uint8Array(signature)))
}
type Reply={nonce:string,ip?:string,error?:string,data?:Record<string,unknown>};
const notices:Record<string,string>={
 IP_MISMATCH:'IP ขาออกของเซิร์ฟเวอร์ไม่ตรงกับ IP ที่บันทึกไว้',
 IP_CHECK:'ตรวจ IP ขาออกไม่ได้ ลองใหม่ภายหลัง',
 NO_ACCOUNT:'IP ตรงแล้ว กรุณาตั้งค่า WEPAY_USERNAME และ WEPAY_PASSWORD_HASH บนตัวกลาง',
 NO_FIXIE:'กรุณาเพิ่ม FIXIE_URL ใน Supabase Edge Functions → Secrets',
 BAD_FIXIE:'ตรวจ FIXIE_URL ใน Supabase และการรองรับพร็อกซี',
 DUPLICATE:'มีการส่งเลขอ้างอิงนี้แล้ว โปรดตรวจสถานะก่อนทำต่อ',
 CONFIG:'ตรวจไฟล์ตั้งค่าและโดเมนของตัวกลาง PHP',
 LIMITED:'กรุณารอสักครู่แล้วลองใหม่',CLOSED:'ตัวกลางปิดการใช้เครดิตจริงอยู่',
 STORAGE:'ตรวจสิทธิ์เขียนในโฟลเดอร์ส่วนตัวของตัวกลาง',
 UPSTREAM:'ตัวกลางไม่ได้รับคำตอบจาก wePAY'
};
export async function relay(link:Link,fields:Record<string,string>){
 if(!link.host||!approvedList(link.ip))throw new ProviderError('บันทึก IP และโดเมนของตัวกลางให้ครบก่อนทดสอบ');
 const fixie=link.host==='fixie';
 const url=fixie?'https://nubnurdknklcanhuqtqn.supabase.co/functions/v1/beka-fixie':'https://'+domain(link.host)+'/beka-wepay.php';
 const nonce=crypto.randomUUID();
 const body=JSON.stringify({at:Math.floor(Date.now()/1000),nonce,host:link.host,ip:link.ip,fields});
 const headers:Record<string,string>={'Content-Type':'application/json'};
 if(fixie){
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body));
  const ticket='fixie-ticket-'+Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
  await db.prepare("DELETE FROM beka.shop_settings WHERE id LIKE 'fixie-ticket-%' AND value < ?").bind(String(Math.floor(Date.now()/1000)-120)).run();
  await db.prepare('INSERT INTO beka.shop_settings(id,value) VALUES (?,?)').bind(ticket,String(JSON.parse(body).at)).run();
 }else headers['X-Beka-Signature']=await sign(body);
 try{
  const res=await fetch(url,{method:'POST',redirect:'manual',cache:'no-store',headers,body,signal:AbortSignal.timeout(fixie?23000:16500)});
  if(!res.ok||!res.headers.get('content-type')?.startsWith('application/json'))throw Error();
  const value=await res.json() as Reply;
  if(value.nonce!==nonce)throw Error();
  if(value.ip&&!publicV4(value.ip))throw Error();
  if(value.error)return value;
  if(!value.ip||!link.ip.split(',').includes(value.ip)||!value.data||!/^\d{5}$/.test(String(value.data.code)))throw Error();
  return value
 }catch{if(fixie)throw new ProviderError('ติดต่อ Supabase beka-fixie ไม่สำเร็จ ตรวจสถานะฟังก์ชันและประวัติคำขอ');throw new ProviderError('ติดต่อเซิร์ฟเวอร์ไม่ได้ ตรวจโดเมน HTTPS ไฟล์ beka-wepay.php และเวลาบนเซิร์ฟเวอร์')}
}
export function relayIssue(r:Reply){
 return notices[r.error||'']||'ตัวกลางยังไม่พร้อม โปรดตรวจการตั้งค่า'
}
export async function probe(){
 const saved=await readLink();
 if(!saved.ip||!saved.host)throw new ProviderError('บันทึก IP และโดเมนของเซิร์ฟเวอร์ก่อนทดสอบ');
 const next={...saved,observed:'',tested:Date.now(),connected:false};
 let notice='',code='';
 try{
  const v=await relay(saved,{type:'balance_inquiry'});
  next.observed=v.ip||'';
  if(v.error)notice=relayIssue(v);
  else{
   code=String(v.data?.code||'');
   next.connected=String(v.data?.available_balance??'').trim()!==''&&code==='00000'&&!!v.ip&&saved.ip.split(',').includes(v.ip)&&v.data?.available_balance!=null&&Number.isFinite(Number(v.data.available_balance));
   if(!next.connected&&code==='00000')notice='คำตอบยอดเงินไม่สมบูรณ์';
  }
 }catch(e){notice=e instanceof ProviderError?e.message:'ตรวจสอบการเชื่อมต่อไม่ได้'}
 const res=await db.prepare('UPDATE beka.shop_settings SET value=? WHERE id=? AND value=?').bind(JSON.stringify(next),slot,JSON.stringify(saved)).run();
 if(!res.meta.changes)throw new ProviderError('การตั้งค่าถูกเปลี่ยนในอีกหน้าต่าง กรุณาเปิดใหม่');
 return {link:next,notice,code};
}
