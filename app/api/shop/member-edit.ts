import {env} from 'cloudflare:workers';
import {db} from '../database';

const reply=(value:object,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
const fail=(error:string,status=400)=>reply({error},status);
export async function editMember(req:Request,identity:{owner:string,admin:boolean,signed:boolean},p:Record<string,unknown>){
 if(!identity.signed||!identity.admin||!env.SHOP_OWNER_ID||identity.owner!=='user-'+env.SHOP_OWNER_ID||
    req.headers.get('origin')!==new URL(req.url).origin)return fail('เฉพาะเจ้าของร้าน',403);
 if(typeof p.code!=='string'||!/^BK[A-Z0-9]{12}$/.test(p.code))return fail('รหัสสมาชิกไม่ถูกต้อง');
 const member=await db.prepare('SELECT owner,nickname FROM beka.members WHERE code=?').bind(p.code).first<{owner:string,nickname:string}>();
 if(!member)return fail('ไม่พบสมาชิก',404);
 if(p.action==='member_profile'){
  const avatar=p.avatar;
  if(avatar!==undefined&&avatar!==null){
   if(typeof avatar!=='string'||avatar.length<100||avatar.length>100000||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(avatar))return fail('กรุณาเลือกรูปโปรไฟล์ใหม่');
   try{if(!atob(avatar.slice(23)).endsWith('\xff\xd9'))return fail('รูปไม่ถูกต้อง')}catch{return fail('รูปไม่ถูกต้อง')}
  }
  const nickname=typeof p.nickname==='string'?p.nickname.trim():'';
  if(!nickname||nickname.length>32||/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(nickname))return fail('กรอกชื่อที่แสดง 1–32 ตัวอักษร');
  if(typeof p.username!=='string'||(p.username&&!/^[a-zA-Z0-9_]{3,32}$/.test(p.username)))return fail('Username ต้องเป็นภาษาอังกฤษ ตัวเลข หรือ _ ยาว 3–32 ตัว');
  const raw=await db.prepare("SELECT value FROM beka.shop_settings WHERE id='member-handles-v1'").first<string>('value');
  const names:Record<string,string>=raw?JSON.parse(raw):{};
  if(p.previousName!==member.nickname||p.previousUsername!==(names[p.code]||''))return fail('ข้อมูลเปลี่ยนแปลงแล้ว กรุณาโหลดใหม่',409);
  const name=p.username.toLowerCase();
  if(name&&Object.entries(names).some(([code,n])=>code!==p.code&&n.toLowerCase()===name))return fail('Username นี้มีผู้ใช้แล้ว',409);
  if(name)names[p.code]=p.username;else delete names[p.code];
  const result=await db.prepare(`WITH target AS (
    SELECT owner FROM beka.members WHERE code=? AND nickname=? FOR UPDATE
   ), handles AS (
    INSERT INTO beka.shop_settings AS s(id,value) SELECT 'member-handles-v1',? FROM target WHERE true
    ON CONFLICT(id) DO UPDATE SET value=excluded.value WHERE s.value=? RETURNING id
   ) UPDATE beka.members SET nickname=?,avatar=CASE WHEN ?::int=1 THEN ?::text ELSE avatar END WHERE owner IN (SELECT owner FROM target) AND EXISTS(SELECT 1 FROM handles) RETURNING code`)
   .bind(p.code,member.nickname,JSON.stringify(names),raw??null,nickname,Number(avatar!==undefined),typeof avatar==="string"?avatar:null).first();
  return result?reply({ok:true}):fail('ข้อมูลเปลี่ยนแปลงแล้ว กรุณาโหลดใหม่',409);
 }
 if(member.owner===identity.owner)return fail('บัญชีเจ้าของร้านผูกกับการตั้งค่าสิทธิ์ จึงเปลี่ยนข้อมูลเข้าสู่ระบบที่นี่ไม่ได้',403);
 const id=member.owner.slice(5);
 if(!member.owner.startsWith('user-')||!/^[-a-f0-9]{36}$/i.test(id))return fail('สมาชิกนี้ไม่มีบัญชี Supabase ที่รองรับ');
 const host=env.SUPABASE_URL?.trim().replace(/\/$/,'');
 const secret=env.SUPABASE_SECRET_KEY?.trim();
 if(!host||!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(host)||!secret?.startsWith('sb_secret_'))return fail('ต้องตั้งค่า SUPABASE_SECRET_KEY ใน Cloudflare Worker ก่อนแก้อีเมลหรือรหัสผ่าน',503);
 const changes:Record<string,string>={};
 if(p.action==='member_email'){
  if(typeof p.email!=='string'||p.email.length>254||!/^\S+@[^@\s]+\.[^@\s]+$/.test(p.email)||p.email.includes('@',p.email.indexOf('@')+1)||p.email.toLowerCase()===env.SHOP_OWNER?.toLowerCase())return fail('กรุณาตรวจสอบอีเมลใหม่');
  changes.email=p.email.toLowerCase();
 }else if(p.action==='member_password'){
  if(typeof p.password!=='string'||p.password.trim().length<10||p.password.length>128)return fail('รหัสผ่านต้องยาว 10–128 ตัวอักษร');
  changes.password=p.password;
 }else if(p.action!=='member_auth')return fail('คำขอไม่ถูกต้อง');
 const call=(method:'GET'|'PUT')=>fetch(host+'/auth/v1/admin/users/'+id,{
  method,headers:{apikey:secret,'Content-Type':'application/json'},redirect:'manual',
  signal:AbortSignal.timeout(12000),body:method==='PUT'?JSON.stringify(changes):undefined
 });
 try{
  const res=await call('GET');
  if(!res.ok)return fail('อ่านบัญชีไม่ได้ กรุณาตรวจสอบสิทธิ์ Supabase Auth',503);
  const user=await res.json() as {id:string,email?:string};
  if(user.id!==id||!user.email||user.email.toLowerCase()===env.SHOP_OWNER?.toLowerCase())return fail('ไม่สามารถแก้ไขบัญชีนี้ได้',403);
  if(p.action==='member_auth')return reply({memberEmail:user.email});
  if(user.email!==p.previousEmail)return fail('อีเมลเปลี่ยนแล้ว กรุณาเปิดหน้าต่างใหม่',409);
  const updated=await call('PUT');
  if(!updated.ok)return fail(updated.status===429?'ส่งคำขอบ่อยเกินไป กรุณารอสักครู่':changes.email?'เปลี่ยนอีเมลไม่ได้ ตรวจสอบว่าอีเมลถูกต้องและไม่ซ้ำ':'ตั้งรหัสผ่านไม่ได้ กรุณาตรวจสอบเงื่อนไขรหัสผ่านของ Supabase');
  const saved=await updated.json() as {id:string,email?:string};
  if(saved.id!==id||(changes.email&&saved.email?.toLowerCase()!==changes.email))return fail('ยังยืนยันผลไม่ได้ กรุณาเปิดหน้าต่างใหม่',502);
  return reply({memberEmail:saved.email});
 }catch(error){
  if(p.action!=='member_auth')return fail('ยังยืนยันผลการเปลี่ยนแปลงไม่ได้ กรุณาเปิดหน้าต่างใหม่',503);
  const reason=error instanceof Error?error.name:'';
  if(reason==='TimeoutError')return fail('Supabase ตอบกลับช้า กรุณาลองอีกครั้ง',504);
  if(reason==='SyntaxError')return fail('ข้อมูลตอบกลับจาก Supabase ไม่ใช่ JSON',502);
  return fail('เชื่อมต่อ Supabase Auth ไม่สำเร็จ กรุณาตรวจสอบการตั้งค่า Worker',503);
 }
}

