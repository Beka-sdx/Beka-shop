"use client";
import {useEffect,useState} from 'react';
import {BookOpen} from 'lucide-react';
import {idHint,service} from './catalog';

type Guide={text:string,image:string,revision:string};
const empty:Guide={text:'',image:'',revision:''};
export async function preparePicture(file:File,avatar=false){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8388608)throw Error('เลือกรูป JPG, PNG หรือ WebP ไม่เกิน 8 MB');
 const img=await createImageBitmap(file);
 try{
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  if(!ctx||!img.width||!img.height)throw Error('อ่านรูปไม่ได้');
  const size=Math.min(img.width,img.height);
  const w=avatar?size:img.width,h=avatar?size:img.height;
  for(const limit of avatar?[240,200]:[1600,1280,1080,900,720,540]){
   const scale=Math.min(1,limit/Math.max(w,h));
   canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
   ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(img,(img.width-w)/2,(img.height-h)/2,w,h,0,0,canvas.width,canvas.height);
   const data=canvas.toDataURL('image/jpeg',.85);
   if(data.length<=(avatar?100000:160000))return data;
  }
  throw Error('ไฟล์ใหญ่เกินไป กรุณาลดขนาดรูป');
 }finally{img.close()}
}
function basic(code:string,id:number){
 if(code==='ROBLOX-USERNAME')return 'เปิด Roblox แล้วไปที่โปรไฟล์ของคุณ ดูชื่อที่ขึ้นต้นด้วย @ ใต้ชื่อที่แสดง กรอกเฉพาะ Username หลัง @ แล้วตรวจสอบชื่อก่อนสั่งซื้อ';
 return 'เปิดเกมแล้วตรวจสอบข้อมูลผู้เล่นในหน้าโปรไฟล์หรือการตั้งค่าบัญชี คัดลอกรหัสให้ตรงกับช่องที่ร้านระบุ\n'+idHint(id);
}
export function IdGuide({id,code=service(id)?.code||'',save}:{id:number,code?:string,save?:(draft:Guide)=>Promise<Guide>}){
 const [open,setOpen]=useState(false),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false);
 const [draft,setDraft]=useState(empty),[notice,setNotice]=useState('');
 const title=code==='ROBLOX-USERNAME'?'วิธีดู Username':'วิธีดู UID / ไอดีผู้เล่น';
 useEffect(()=>{
  if(!open||loaded||!code)return;
  const controller=new AbortController();
  setNotice('');
  fetch('/api/shop?gameGuide='+encodeURIComponent(code),{signal:controller.signal,cache:'no-store'})
   .then(async r=>{if(!r.ok)throw Error();const data=await r.json() as Guide;
    if(!controller.signal.aborted){setDraft(data);setLoaded(true)}})
   .catch(()=>{if(!controller.signal.aborted)setNotice('โหลดคู่มือไม่ได้ ปิดแล้วเปิดอีกครั้งเพื่อลองใหม่')});
  return()=>controller.abort();
 },[open,loaded,code]);
 async function upload(f:File){
  setBusy(true);setNotice('');
  try{const image=await preparePicture(f);setDraft(d=>({...d,image}))}
  catch{setNotice('อ่านรูปไม่ได้ กรุณาเลือก JPG, PNG หรือ WebP ไม่เกิน 8 MB')}
  finally{setBusy(false)}
 }
 async function commit(reset=false){
  if(!save||busy||!loaded)return;
  if(reset&&!window.confirm('ลบรูปและข้อความคู่มือที่บันทึกไว้ แล้วใช้คำแนะนำเริ่มต้น?'))return;
  setBusy(true);setNotice('');
  try{
   const result=await save(reset?{...empty,revision:draft.revision}:draft);
   setDraft(result);setNotice('บันทึกคู่มือแล้ว');
  }catch(e){setNotice((e as Error).message)}
  finally{setBusy(false)}
 }
 if(!code||code.startsWith('PIN_'))return null;
 return <div className="id-guide">
  <button type="button" className="guide-toggle" aria-expanded={open} onClick={()=>setOpen(!open)}><BookOpen size={18}/>{save?'แก้ไขคู่มือ · ':''}{title}<span>{open?'−':'+'}</span></button>
  {open&&<div className="guide-content">
   {!loaded&&!notice&&<p>กำลังโหลดคู่มือ…</p>}
   {save&&loaded&&<>
    <label>ข้อความแนะนำ<textarea rows={4} maxLength={2000} value={draft.text} disabled={busy} placeholder={basic(code,id)} onChange={e=>{setNotice('');setDraft({...draft,text:e.target.value})}}/></label>
    <label>ภาพประกอบ<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void upload(file)}}/></label>
    <small>ไม่เกิน 8 MB · ปิดบังข้อมูลส่วนตัวในภาพก่อนเผยแพร่</small>
    <h4>ตัวอย่างที่ลูกค้าเห็น</h4>
   </>}
   {(loaded||!save)&&<p className="guide-copy">{draft.text.trim()||(!draft.image?basic(code,id):'')}</p>}
   {draft.image&&<img src={draft.image} alt={title}/>}
   {save&&loaded&&<div className="guide-actions">
    <button type="button" className="btn primary" disabled={busy} onClick={()=>commit()}>บันทึกคู่มือ</button>
    {draft.image&&<button type="button" disabled={busy} onClick={()=>{setDraft({...draft,image:''});setNotice('กดบันทึกคู่มือเพื่อลบรูป')}}>ลบรูป</button>}
    <button type="button" disabled={busy} onClick={()=>commit(true)}>คืนค่าเริ่มต้น</button>
   </div>}
   <p role="status">{busy?'กำลังดำเนินการ…':notice}</p>
  </div>}
 </div>
}
