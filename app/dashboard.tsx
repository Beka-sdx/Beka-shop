"use client";
import {IdGuide,preparePicture} from './id-guide';
import {GameIcon} from './game-icon';
import {useEffect,useState,useRef} from 'react';
import {Users,ReceiptText,LayoutDashboard,Settings2,Gamepad2,UserRound,Search,RefreshCw,LogOut,Wallet,Clock3,CheckCircle2,Trash2,Plus,Save,ShieldCheck,PauseCircle,PlayCircle,ChevronLeft,ChevronRight} from 'lucide-react';
import {robloxUsernameId,orderLabel,secondField,games,steps,extra,idHint,validReference,type Order,type Game} from './catalog';
export type Player={game:number,uid:string,region:string};
type Member={avatar?:string|null,username?:string|null,code:string,nickname:string,joined:number,paused:number,orders:number,spent:number,last_order:number|null};
export type Me=Omit<Member,'orders'|'spent'>&{avatar?:string|null,players:Player[],mail:string,admin:boolean};
type Summary={todaySales:number,todayCount:number,review:number,total:number,sales:number,users:number,pending:number,done:number};
export type Result={memberEmail:string,summary:Summary,orders:(Order&{nickname?:string,member?:string})[],members:Member[],more:boolean,me:Me};
type Props={
 me:Me,area:'admin'|'account',request:(path?:string,body?:unknown)=>Promise<Result>,onChange:(me:Me)=>void,
 showOrder:(o:Order)=>void,openShop:()=>void,select:(g:Game,p:Player)=>void,
 catalogTotal?:number,orderableCount?:number,catalogStale?:boolean,active:Game[],revision:number,live:boolean,connected:boolean
};
const amount=(n:number)=>'฿'+n.toLocaleString('en-US');
const date=(t:number,clock=false)=>new Date(t).toLocaleString('th-TH',{dateStyle:'medium',timeStyle:clock?'short':undefined,timeZone:'Asia/Bangkok'});
const gameById=(id:number)=>games.find(g=>g.id===id)!;
const signout=<a target="_top" href="/logout?return_to=%2F"><LogOut size={19}/>ออกจากระบบ</a>;
const err=(e:unknown)=>e instanceof Error?e.message:'ลองใหม่อีกครั้ง';
export function Dashboard(p:Props){
 const {me,area,request}=p,staff=area==='admin';
 const [editing,setEditing]=useState<Member|null>(null);
 const [sort,Sort]=useState('newest');
 const [tab,Tab]=useState('home'),[q,Q]=useState(''),[filter,Filter]=useState(''),[page,Page]=useState(0);
 const [refresh,Refresh]=useState(0),[data,Data]=useState<Result|null>(null),[loading,Loading]=useState(true);
 const [error,ErrorText]=useState(''),[ok,Ok]=useState(''),[saving,Saving]=useState(false);
 const [nick,Nick]=useState(me.nickname),[pending,Pending]=useState<Member|null>(null);
 const [photo,Photo]=useState<string|null|undefined>(undefined),[reading,Reading]=useState(false);
 const picker=useRef<HTMLInputElement>(null),sequence=useRef(0);
 const preview=photo===undefined?me.avatar:photo;
 async function chooseAvatar(file:File){
  const seq=++sequence.current;
  ErrorText('');Ok('');Reading(true);
  try{
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)throw new Error();
   const bitmap=await createImageBitmap(file);
   try{
    if(seq!==sequence.current)return;
    const s=Math.min(bitmap.width,bitmap.height),canvas=document.createElement('canvas');
    canvas.width=canvas.height=240;
    const ctx=canvas.getContext('2d');if(!ctx||!s)throw new Error();
    ctx.fillStyle='#e9faf5';ctx.fillRect(0,0,240,240);
    ctx.drawImage(bitmap,(bitmap.width-s)/2,(bitmap.height-s)/2,s,s,0,0,240,240);
    const data=canvas.toDataURL('image/jpeg',0.86);
    if(data.length>100000)throw new Error();
    Photo(data);
   }finally{bitmap.close()}
  }catch{if(seq===sequence.current)ErrorText('เปิดรูปไม่ได้ กรุณาเลือก JPG, PNG หรือ WebP ไม่เกิน 8 MB')}
  finally{if(seq===sequence.current)Reading(false)}
 }
 const [game,GameChoice]=useState(p.active[0]||games[0]),[uid,Uid]=useState(''),[region,Region]=useState('');
 const people=tab==='members',home=tab==='home',orders=tab==='orders',players=tab==='players';
 const titles:Record<string,string>={home:staff?'ภาพรวมร้าน':'บัญชีของฉัน',members:'จัดการสมาชิก',players:'ไอดีเกมของฉัน',profile:'แก้ไขโปรไฟล์',orders:staff?'จัดการออเดอร์':'ประวัติการเติมเกม'};
 const reload=()=>Refresh(v=>v+1);
 function move(t:string,query=''){
  if(t!==tab){Data(null);Loading(true)}
  sequence.current++;Photo(undefined);Reading(false);Tab(t);Q(query);Page(0);Filter('');Pending(null);ErrorText('');Ok('');Nick(me.nickname);
  window.scrollTo({top:0});
 }
 useEffect(()=>{
  if(!home&&!orders&&!people)return;
  let active=true;Loading(true);Data(null);ErrorText('');
  const timer=setTimeout(()=>{
   request('?'+new URLSearchParams({area,tab,sort,page:String(page),q,status:filter})).then(r=>{if(active)Data(r)})
    .catch(e=>{if(active)ErrorText(err(e))}).finally(()=>{if(active)Loading(false)})
  },q?230:0);
  const poll=staff&&(home||orders)?window.setInterval(()=>{
   if(document.visibilityState==='visible')request('?'+new URLSearchParams({area,tab,sort,page:String(page),q,status:filter})).then(r=>{if(active)Data(r)}).catch(()=>{})
  },30000):undefined;
  return ()=>{active=false;clearTimeout(timer);window.clearInterval(poll)}
 },[area,tab,page,q,filter,refresh,p.revision,sort]);
 async function change(body:object,message:string){
  if(saving)return;
  Saving(true);ErrorText('');Ok('');
  try{
   const r=await request('',body);if(r.me){p.onChange(r.me);Nick(r.me.nickname);Photo(undefined)}
   else{Pending(null);reload()}
   Ok(message);
  }catch(e){ErrorText(err(e))}finally{Saving(false)}
 }
 const stats=data?.summary;
 const choice=(t:string,icon:React.ReactNode,label:string)=><button aria-current={tab===t?'page':undefined} onClick={()=>move(t)}>{icon}{label}</button>;
 const card=(label:string,v:string|number,icon:React.ReactNode)=><div><span>{icon}{label}</span><b>{v}</b></div>;
 const saved=me.players.find(a=>a.game===game.id);
 function choose(g:Game,player?:Player){GameChoice(g);Uid(player?.uid||'');Region(player?.region||'');Ok('');ErrorText('')}
 const list=home?data?.orders?.slice(0,5):data?.orders;
 return <main className="wrap hub">
 {staff&&people&&editing&&<MemberEditor key={editing.code} member={editing} self={editing.code===me.code} request={request} close={()=>setEditing(null)} updated={(nickname,username,avatar)=>{
  setEditing({...editing,nickname,username,avatar});
  if(editing.code===me.code){p.onChange({...me,nickname,username,avatar});Nick(nickname)}
  reload();
 }}/>}
 <aside className="sidenav">
 <div className="identity"><img src={me.avatar||"/pup.webp"} style={{borderRadius:"50%",objectFit:"cover"}} alt=""/><div><b>{me.nickname}</b><small>{me.admin?'เจ้าของร้าน':'สมาชิก'} · {me.code}</small></div></div>
 <div className="sections">
 {choice('home',<LayoutDashboard/>,staff?'ภาพรวม':'บัญชีของฉัน')}
 {choice('orders',<ReceiptText/>,staff?'ออเดอร์':'ประวัติการเติม')}
 {staff?choice('members',<Users/>,'สมาชิก'):choice('players',<Gamepad2/>,'ไอดีเกม')}
 {staff?<button onClick={p.openShop}><Settings2/>ตั้งค่าร้าน</button>:choice('profile',<UserRound/>,'โปรไฟล์')}
 </div><div className="sidefoot">{signout}</div>
 </aside>
 <section className="workspace">
 <div className="hubheading"><div><p>{staff?'หลังบ้าน BEKA SHOP':'สมาชิก BEKA SHOP'}</p><h1>{titles[tab]}</h1></div>
 {(orders||people||home)?<button className="icon" onClick={reload} disabled={loading} aria-label="รีเฟรชข้อมูล"><RefreshCw size={19}/></button>:<a className="btn soft" href="/">เลือกรายการเติม</a>}</div>
 {!staff&&!!me.paused&&<p className="error">บัญชีนี้ถูกพักการสั่งซื้อชั่วคราว ติดต่อร้านทาง LINE หากต้องการความช่วยเหลือ</p>}
 {home&&<><div className="welcome">
 <div><b>{staff?(p.catalogTotal!=null?'wePAY ทั้งหมด '+p.catalogTotal+' เกม':p.catalogStale?'โหลดเกม wePAY ไม่สำเร็จ':'กำลังโหลดเกม wePAY…'):'สวัสดี '+me.nickname}</b>
 <p>{staff?(!p.connected?'ยังไม่ได้เชื่อมบัญชี wePAY':!p.live?'ร้านยังไม่เปิดรับออเดอร์':p.catalogStale?'ข้อมูลสำรอง · กำลังเชื่อมต่อใหม่':p.orderableCount!=null?'พร้อมรับออเดอร์ '+p.orderableCount+' เกม · ตั้งราคาแล้ว '+p.active.length+' เกม':'กำลังตรวจสอบแพ็กเกจ'):'รหัสสมาชิก '+me.code}</p>
 <div className="shortcuts">{staff?<a className="btn soft" href="/account">บัญชีของฉัน</a>:me.admin&&<a className="btn soft" href="/admin">เข้าหลังร้าน</a>}{staff?<button onClick={p.openShop}><Settings2/>ตั้งค่าร้าน</button>:<><button onClick={()=>move('players')}><Gamepad2/>ไอดีเกม ({me.players.length})</button><button onClick={()=>move('profile')}><UserRound/>โปรไฟล์</button></>}</div></div>
 <img src={staff?'/slide6.webp':'/slide4.webp'} alt=""/></div>
 <div className="metrics">
 {card(staff?'ยอดขายรวม':'ยอดเติมสำเร็จ',stats?amount(stats.sales):'–',<Wallet/>)}
 {card('รายการทั้งหมด',stats?.total??'–',<ReceiptText/>)}
 {card('รอดำเนินการ',stats?.pending??'–',<Clock3/>)}
 {staff?card('สมาชิกทั้งหมด',stats?.users??'–',<Users/>):card('เติมสำเร็จ',stats?.done??'–',<CheckCircle2/>)}
 </div><p className="captionnote">นับยอดเงินเฉพาะออเดอร์จริงที่เติมสำเร็จ</p>
 <section className="box records" aria-label="สรุปวันนี้"><div className="boxhead"><h2>วันนี้ · เวลาไทย</h2><button onClick={()=>move('orders')}>ดูออเดอร์</button></div>
 <p style={{padding:'12px 18px'}}>{stats?<><strong>{amount(stats.todaySales??0)}</strong> จากออเดอร์ที่สร้างวันนี้ · ทั้งหมด {stats.todayCount??0} รายการ</>:'กำลังโหลด…'}</p>
 {!!stats?.review&&<button className="btn soft" onClick={()=>{move('orders');Filter('5')}}>รอตรวจสอบผลทุกวันรวม {stats.review} รายการ</button>}</section></>}
 {(orders||people)&&<div className="tools">
 <label className="search"><Search/><input type="search" maxLength={80} aria-label="ค้นหา" placeholder={people?'ชื่อ Username หรือรหัสสมาชิก':staff?'เลขรายการ เกม ไอดี หรือสมาชิก':'เลขรายการ เกม หรือไอดี'} value={q} onChange={e=>{Q(e.target.value);Page(0);Pending(null)}}/></label>
 <select aria-label="กรองสถานะ" value={filter} onChange={e=>{Filter(e.target.value);Page(0);Pending(null)}}><option value="">ทุกสถานะ</option>{(people?['ปกติ','พักการสั่งซื้อ']:steps).map((s,i)=><option key={i} value={i}>{!people&&i===1?'กำลังดำเนินการ / รอแอดมิน':s}</option>)}</select></div>}
 {people&&<label style={{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}}>เรียงสมาชิก<select aria-label="เรียงสมาชิก" value={sort} onChange={e=>{Sort(e.target.value);Page(0);Pending(null)}}><option value="newest">สมัครล่าสุด</option><option value="recent">สั่งซื้อล่าสุด</option><option value="spent">ยอดซื้อสูงสุด</option></select></label>}
 {pending&&people&&<div className="box pausing"><b>{pending.paused?'เปิดให้สั่งซื้ออีกครั้ง':'พักการสั่งซื้อ'} · {pending.nickname} ({pending.code})</b><p>{pending.paused?'สมาชิกจะสร้างออเดอร์ใหม่ได้อีกครั้ง':'สมาชิกจะยังดูรายการเดิมได้ แต่จะสั่งซื้อเพิ่มไม่ได้'}</p>
 <div className="shortcuts"><button disabled={saving} onClick={()=>Pending(null)}>ยกเลิก</button><button disabled={saving} className="btn primary" onClick={()=>change({action:'access',code:pending.code,paused:!pending.paused},'อัปเดตสิทธิ์สั่งซื้อแล้ว')}>ยืนยัน</button></div></div>}
 {error&&<p role="alert" className="error">{error}</p>}
 {ok&&<p className="okline" role="status"><CheckCircle2 size={19}/>{ok}</p>}
 {(home||orders||people)&&<div className="box records">
 <div className="boxhead"><h2>{home?'ออเดอร์ล่าสุด':people?'รายชื่อสมาชิก':'รายการเติมเกม'}</h2>{home?<button onClick={()=>move('orders')}>ดูทั้งหมด</button>:<small>หน้า {page+1}</small>}</div>
 {loading?<p className="nocontent" role="status">กำลังโหลด…</p>:!data?<button className="btn soft" onClick={reload}>ลองอีกครั้ง</button>:people?<>
 {!data.members?.length&&<p className="nocontent">ไม่พบสมาชิก</p>}
 {data.members?.map(m=><div className="person" key={m.code}><div className="person-id"><img src={m.avatar||"/pup.webp"} alt=""/><div><b>{m.nickname}</b>{m.username&&<small>@{m.username}</small>}<small>{m.code} · {date(m.joined)}</small></div></div>
 <div><b>{amount(m.spent)}</b><small>{m.orders} รายการ</small><small>{m.last_order?'ล่าสุด '+date(m.last_order):'ยังไม่มีออเดอร์จริง'}</small></div>
 <div className="member-actions"><button className="btn soft" disabled={saving} onClick={()=>{Pending(null);setEditing(m)}}>แก้ไข</button><button onClick={()=>move('orders',m.code)}>ดูออเดอร์</button></div>
 {m.code===me.code?<span className="pill s2">เจ้าของร้าน</span>:<button className={m.paused?'resume':'stop'} disabled={saving} onClick={()=>{Pending(m);Ok('');window.scrollTo({top:0})}}>{m.paused?<PlayCircle size={17}/>:<PauseCircle size={17}/>}{m.paused?'เปิดสั่งซื้อ':'พักการสั่งซื้อ'}</button>}
 {!!m.paused&&<span className="pill s3">พักการสั่งซื้อ</span>}</div>)}</>:<>
 {!list?.length&&<div className="nocontent"><ReceiptText size={30}/><b>{q||filter?'ไม่พบรายการที่ค้นหา':'ยังไม่มีออเดอร์'}</b>{!q&&!filter&&<a className="btn soft" href="/">ไปหน้าร้าน</a>}</div>}
 {list?.map(o=><button className="record" key={o.id} onClick={()=>p.showOrder(o)}>
 <GameIcon id={o.game}/><div><b>{gameById(o.game).name}</b><small>{o.id}</small>{o.game===robloxUsernameId&&<small>@{o.uid} · {o.item}</small>}{staff&&o.member&&<small>{o.nickname} · {o.member}</small>}</div>
 <div className="packinfo"><span>{o.item}</span><small>{date(o.created,true)}</small></div>
 <div className="sum"><b>{amount(o.price)}</b>{!!o.demo&&<small>ตัวอย่าง</small>}</div>
 <span className={'pill s'+o.status}>{orderLabel(o)}</span></button>)}</>}
 {!home&&(data?.more||page>0)&&<div className="pager"><button disabled={!page||loading} onClick={()=>{Page(page-1);Pending(null)}}><ChevronLeft/>ก่อนหน้า</button><button disabled={!data?.more||loading} onClick={()=>{Page(page+1);Pending(null)}}>ถัดไป<ChevronRight/></button></div>}
 </div>}
 {tab==='profile'&&<form className="box editprofile" onSubmit={e=>{e.preventDefault();if(reading)return;change({action:'profile',nickname:nick,avatar:photo},'บันทึกโปรไฟล์แล้ว')}}>
 <h2>ข้อมูลสมาชิก</h2><div className="profilelines"><p><ShieldCheck size={19}/>ยืนยันอีเมลสมาชิกแล้ว</p><b>{me.mail}</b>{me.username&&<p>Username · @{me.username}</p>}<p>{me.code} · สมัครเมื่อ {date(me.joined)}</p></div>
 <div style={{display:'flex',alignItems:'center',gap:16,flexWrap:'wrap',margin:'18px 0'}}>
  <img alt="ตัวอย่างรูปโปรไฟล์" src={preview||'/pup.webp'} style={{width:88,height:88,borderRadius:'50%',objectFit:'cover',border:'3px solid #cef5e8'}}/>
  <div><b>รูปโปรไฟล์</b><div style={{display:'flex',flexWrap:'wrap',gap:8,margin:'8px 0'}}>
   <input type="file" hidden ref={picker} style={{display:'none'}} accept="image/jpeg,image/png,image/webp" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void chooseAvatar(file)}}/>
   <button type="button" className="btn soft" disabled={saving||reading} onClick={()=>picker.current?.click()}>{reading?'กำลังย่อรูป…':preview?'เปลี่ยนรูป':'เลือกรูป'}</button>
   {preview&&<button type="button" className="btn" style={{color:'#ab352b'}} disabled={saving||reading} onClick={()=>{Photo(null);Ok('');ErrorText('')}}>ลบรูป</button>}
  </div><small>JPG, PNG หรือ WebP ไม่เกิน 8 MB · ตัดรูปจากกึ่งกลาง</small></div>
 </div>
  <label>ชื่อผู้ใช้ที่แสดง<input disabled={saving} value={nick} maxLength={32} required onChange={e=>{Nick(e.target.value);Ok('')}}/></label>
 <button className="btn primary" disabled={saving||reading||!nick.trim()||(nick.trim()===me.nickname&&photo===undefined)}><Save size={18}/>บันทึกโปรไฟล์</button>
 </form>}
 {players&&<><form className="box editprofile" onSubmit={e=>{e.preventDefault();if(!validReference(game,uid,region)){ErrorText('ตรวจสอบไอดีและเซิร์ฟเวอร์ในเกม');return}change({action:'remember',game:game.id,uid,region},'บันทึกไอดี '+game.name+' แล้ว')}}>
 <h2>บันทึกไอดีสำหรับเติมครั้งถัดไป</h2><label>เกม<select value={game.id} onChange={e=>choose(gameById(+e.target.value),me.players.find(a=>a.game===+e.target.value))}>{p.active.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
 <div className="fields"><label>{game.label}<input inputMode={game.id>=100||game.label==='Player Tag'?'text':'numeric'} maxLength={40} required value={uid} onChange={e=>{Uid(e.target.value.trimStart());Ok('')}}/></label>
 {secondField(game.id)?<label>{extra(game.id)}<input required maxLength={20} value={region} onChange={e=>Region(e.target.value.trim())}/></label>:game.regions.length>0&&<label>เซิร์ฟเวอร์<select required value={region} onChange={e=>Region(e.target.value)}><option value="">เลือกเซิร์ฟเวอร์</option>{game.regions.map(r=><option key={r}>{r}</option>)}</select></label>}</div>
 <IdGuide id={game.id} key={game.id}/><p>{idHint(game.id)}</p>{saved&&<p>บันทึกใหม่จะแทนที่ไอดี {saved.uid} {saved.region}</p>}
 <button className="btn primary" disabled={saving||!uid||!!(saved&&uid===saved.uid&&region===saved.region)}><Plus size={19}/>บันทึกไอดี</button></form>
 <div className="box records"><h2>ไอดีที่บันทึก ({me.players.length})</h2>
 {!me.players.length&&<p className="nocontent">เก็บได้เกมละ 1 ไอดี</p>}
 {me.players.map(a=>{const g=gameById(a.game);return <div className="playerline" key={a.game}><GameIcon id={a.game}/><div><b>{g.name}</b><small>{a.uid} {a.region}</small></div>
 <button onClick={()=>{choose(g,a);window.scrollTo({top:0})}}>แก้ไข</button>
 {p.active.some(x=>x.id===g.id)&&<button className="btn soft" onClick={()=>p.select(g,a)}>เติมเกม</button>}
 <button className="icon" aria-label={'ลบไอดี '+g.name} disabled={saving} onClick={()=>{if(confirm('ลบไอดี '+a.uid+' ของ '+g.name+' ออกจากบัญชีนี้?')){if(g.id===game.id)choose(g);change({action:'forget',game:g.id},'ลบไอดีแล้ว')}}}><Trash2 size={18}/></button></div>})}</div></>}
 <div className="mobileout">{signout}</div>
 </section></main>
}

function MemberEditor({member,self,request,close,updated}:{member:Member,self:boolean,request:Props['request'],close:()=>void,updated:(name:string,username:string,avatar?:string|null)=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 const [name,setName]=useState(member.nickname),[username,setUsername]=useState(member.username||'');
 const [picture,setPicture]=useState<string|null|undefined>(undefined);
 const preview=picture===undefined?member.avatar:picture;
 async function choosePicture(file:File){
  setBusy(true);setNotice('');
  try{setPicture(await preparePicture(file,true));setNotice('กดบันทึกข้อมูลสมาชิกเพื่อใช้รูปใหม่')}
  catch{setNotice('อ่านรูปไม่ได้ กรุณาเลือก JPG, PNG หรือ WebP ไม่เกิน 8 MB')}
  finally{setBusy(false)}
 }
 const [original,setOriginal]=useState({name:member.nickname,username:member.username||''});
 const [email,setEmail]=useState(''),[previous,setPrevious]=useState(''),[password,setPassword]=useState(''),[repeat,setRepeat]=useState('');
 const [notice,setNotice]=useState(''),[authError,setAuthError]=useState(''),[busy,setBusy]=useState(false);
 const [account,setAccount]=useState(false);
 useEffect(()=>{
  const dialog=ref.current!;dialog.showModal();
  return()=>dialog.close();
 },[]);
 useEffect(()=>{
  if(!account||self)return;
  let active=true;
  setAuthError('');setPrevious('');setEmail('');
  request('',{action:'member_auth',code:member.code}).then(result=>{
   if(active){setEmail(result.memberEmail);setPrevious(result.memberEmail)}
  }).catch(e=>{if(active)setAuthError(err(e))});
  return()=>{active=false};
 },[account,self,member.code,request]);
 function switchMode(next:boolean){
  setPassword('');setRepeat('');setNotice('');setAccount(next);
 }
 async function save(kind:'profile'|'email'|'password'){
  if(busy)return;
  if(kind==='password'&&password!==repeat){setNotice('รหัสผ่านทั้งสองช่องไม่ตรงกัน');return}
  if(kind!=='profile'&&!window.confirm('ยืนยันการเปลี่ยน'+(kind==='email'?'อีเมลเป็น '+email:'รหัสผ่าน')+' สำหรับ '+original.name+' ('+member.code+')?'))return;
  setBusy(true);setNotice('');
  try{
   const payload=kind==='profile'?{avatar:picture,nickname:name.trim(),username:username.trim(),previousName:original.name,previousUsername:original.username}:kind==='email'?{email:email.trim(),previousEmail:previous}:{password,previousEmail:previous};
   const r=await request('',{action:'member_'+kind,code:member.code,...payload});
   if(kind==='profile'){
    setOriginal({name:name.trim(),username:username.trim()});updated(name.trim(),username.trim(),preview);setPicture(undefined);setNotice('บันทึกข้อมูลสมาชิกแล้ว');
   }else if(kind==='email'){
    setPrevious(r.memberEmail);setEmail(r.memberEmail);setNotice('เปลี่ยนอีเมลแล้ว');
   }else setNotice('ตั้งรหัสผ่านใหม่แล้ว');
  }catch(e){setNotice(err(e))}
  finally{setBusy(false);setPassword('');setRepeat('')}
 }
 return <dialog className="member-editor" aria-labelledby="member-title" ref={ref} onCancel={e=>{e.preventDefault();if(!busy)close()}}>
 <div className="paper">
 <div className="dialogHead"><h2 id="member-title">แก้ไขสมาชิก</h2><button disabled={busy} onClick={close} aria-label="ปิด">✕</button></div>
 <b>{original.name}</b> · {member.code}
 <div className="member-tabs">
 <button disabled={busy} aria-pressed={!account} onClick={()=>switchMode(false)}>ข้อมูลสมาชิก</button>
 {!self&&<button disabled={busy} aria-pressed={account} onClick={()=>switchMode(true)}>อีเมลและรหัสผ่าน</button>}
 </div>
 {!account?<form onSubmit={e=>{e.preventDefault();void save('profile')}}>
 <div className="member-picture">
 <img src={preview||'/pup.webp'} alt="ตัวอย่างรูปโปรไฟล์"/>
 <div><label>รูปโปรไฟล์<input type="file" disabled={busy} accept="image/jpeg,image/png,image/webp" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void choosePicture(f)}}/></label>
 <small>JPG, PNG หรือ WebP ไม่เกิน 8 MB</small>
 {preview&&<button type="button" disabled={busy} onClick={()=>{setPicture(null);setNotice('กดบันทึกข้อมูลสมาชิกเพื่อลบรูป')}}>ลบรูป</button>}
 {picture!==undefined&&<button type="button" disabled={busy} onClick={()=>{setPicture(undefined);setNotice('')}}>ยกเลิกการเปลี่ยนรูป</button>}</div>
 </div>
 <label>ชื่อที่แสดง<input required maxLength={32} value={name} onChange={e=>setName(e.target.value)}/></label>
 <label>Username<input autoCapitalize="none" autoComplete="off" maxLength={32} pattern="[A-Za-z0-9_]{3,32}" placeholder="ยังไม่ได้ตั้ง Username" value={username} onChange={e=>setUsername(e.target.value)}/></label>
 <small>ใช้ตัวอักษรอังกฤษ ตัวเลข หรือ _ จำนวน 3–32 ตัว เว้นว่างเพื่อลบ Username การเข้าสู่ระบบยังใช้อีเมล</small>
 {self&&<p className="note">บัญชีเจ้าของร้านเปลี่ยนได้เฉพาะข้อมูลโปรไฟล์</p>}
 <button className="btn primary wide" disabled={busy||!name.trim()}>บันทึกข้อมูลสมาชิก</button>
 </form>:authError?<p className="note" role="alert">{authError}</p>:!previous?<p>กำลังโหลดอีเมล…</p>:<>
 <form onSubmit={e=>{e.preventDefault();void save('email')}}>
 <label>อีเมลเข้าสู่ระบบ<input type="email" autoComplete="off" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/></label>
 <button className="btn soft wide" disabled={busy||email.trim()===previous}>เปลี่ยนอีเมล</button>
 </form>
 <form onSubmit={e=>{e.preventDefault();void save('password')}}>
 <label>รหัสผ่านใหม่<input type="password" autoComplete="new-password" required minLength={10} maxLength={128} placeholder="อย่างน้อย 10 ตัวอักษร" value={password} onChange={e=>setPassword(e.target.value)}/></label>
 <label>ยืนยันรหัสผ่านใหม่<input type="password" autoComplete="new-password" required maxLength={128} value={repeat} onChange={e=>setRepeat(e.target.value)}/></label>
 <button className="btn primary wide" disabled={busy||!password||!repeat}>ตั้งรหัสผ่านใหม่</button>
 </form></>}
 <p role="status">{busy?'กำลังบันทึก…':notice}</p>
 </div></dialog>
}
