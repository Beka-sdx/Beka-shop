"use client";
import {IdGuide} from './id-guide';
import {arrange,LayoutEditor,type ShopLayout} from './shop-layout';
import {GameIcon,IconVersions} from './game-icon';
import {useState,useEffect,useRef,type ReactNode} from 'react';
import {Dashboard,type Result,type Me,type Player} from './dashboard';
import {Home,Settings,QrCode,Wallet,Layers,Coins,CreditCard,Eye,EyeOff,UserRound,LayoutDashboard,Gamepad2,Heart,Flame,BookOpen,SlidersHorizontal,Search,Check,ReceiptText,MessageCircle,X,ChevronDown,ChevronRight,ChevronLeft,Copy,Store,RefreshCw,CircleCheck,Headphones,Trash2,Plus,Menu,HelpCircle,Info} from 'lucide-react';
import {robloxUsernameId,orderLabel,isGameCard,secondField,games,steps,packs,validReference,idHint,extra,available,service,type Offer,initial,live,type Options,type Order,type Game} from './catalog';
type Connection={link:{ip:string,host:string,observed:string,tested:number,connected:boolean},configured:boolean,enabled:boolean};
type Panel='catalog'|'relay'|'pay'|'guide'|'select'|'review'|'history'|'receipt'|'setup'|'manage'|'help'|'menu'|'cancel'|'confirm';
const money=(n:number)=>'฿'+n.toLocaleString('en-US');
const byId=(i:number)=>games.find(g=>g.id===i)!;
const robloxCode='ROBLOX-USERNAME';
const groups=['MOBA','FPS','RPG','ผจญภัย','กลยุทธ์','แคชชวล'];
const slides=[
 ['เติมเกมออนไลน์','BEKA SHOP','เติมง่าย ราคาน่ารัก บริการด้วยใจ','เลือกเกมเลย'],
 ['มือใหม่เติมเกม','เริ่มตรงนี้เลย','เลือกเกม กรอกไอดี ชำระเงินและแนบสลิปบนเว็บ','ดูวิธีเติมเกม'],
 ['เช็กสถานะได้','ทุกออเดอร์','ดูรายการที่บันทึกไว้และสถานะล่าสุดจากร้าน','รายการของฉัน']
];
const questions=[
 ['ต้องใช้รหัสผ่านเกมไหม','ไม่ต้องใช้ กรอกเฉพาะไอดีผู้เล่นและเซิร์ฟเวอร์ที่ระบุในแต่ละเกม อย่าส่งรหัสผ่านหรือรหัส OTP ให้ใคร'],
 ['ชำระเงินอย่างไร','ยืนยันรายการแล้วโอนตามยอดที่แสดงด้วยเลขบัญชีหรือสแกน QR หากมี ตรวจชื่อผู้รับก่อนโอนและแนบสลิปในรายการภายใน 30 นาทีหลังสร้างออเดอร์ เมื่อตรวจผ่าน ระบบจะส่งเติมอัตโนมัติ'],
 ['ใส่ไอดีผิดต้องทำอย่างไร','เปิดรายการของฉัน เลือกรายการที่ยังไม่ได้โอนเงิน แล้วยกเลิกเพื่อทำรายการใหม่ ถ้าเริ่มดำเนินการแล้ว ให้ติดต่อร้านทาง LINE ทันทีพร้อมเลขรายการ'],
 ['ดูสถานะการเติมเกมได้ที่ไหน','เข้าสู่ระบบด้วยบัญชีเดิม เปิดบัญชีของฉัน แล้วเลือกประวัติการเติม กดรีเฟรชเพื่อดูสถานะล่าสุด หากพบปัญหาให้ส่งเลขรายการทาง LINE']
];
function message(o:Order){return [o.demo?'รายการตัวอย่าง':isGameCard(o.game)?'รายการบัตรเงินสด':'รายการเติมเกม',o.id,byId(o.game).name,isGameCard(o.game)?o.item:packLabel(o.item),!isGameCard(o.game)&&byId(o.game).label+' '+o.uid,o.region&&(extra(o.game)+' ')+o.region,!o.demo&&'ราคา '+money(o.price)].filter(Boolean).join('\n')}
const link=(s:string)=>s===initial.line?'https://lin.ee/q1OoHBB':'https://line.me/R/ti/p/'+encodeURIComponent(s);

const normal=(s:string)=>s.toLowerCase().replace(/[\s:.-]/g,'');
async function request(path='',data?:unknown){
 let key=crypto.randomUUID() as string;
 try{const prior=localStorage.getItem('beka-device');if(prior)key=prior;else localStorage.setItem('beka-device',key)}catch{}
 const res=await fetch('/api/shop'+path,{method:data?'POST':'GET',body:data?JSON.stringify(data):undefined,headers:{'content-type':'application/json','x-beka-client':key},cache:'no-store'});
 if(!res.headers.get("content-type")?.includes('json'))throw Error('เชื่อมต่อร้านไม่สำเร็จ กรุณาลองอีกครั้ง');
 const value=await res.json() as Result & {ticker:TickerConfig,guide:{text:string,image:string,revision:string},layout:ShopLayout,roblox:RobloxPack[],icons:Record<string,string>,iconVersion:string,cardRefs?:string[],payment:BankInfo,signed:boolean,orders:Order[],order:Order,options:Options,admin:boolean,error?:string,provider?:Connection,notice?:string,balance:number,amounts:number[]};if(!res.ok)throw Error(value.error||'ทำรายการไม่ได้ กรุณาลองอีกครั้ง');return value;
}
const shopMenu=[['ภาพรวม',Home],['บัญชีรับเงินและ QR',QrCode],['Slip2Go',ReceiptText],['wePAY',Wallet],['เกมและบัตรเงินสด',Gamepad2],['LINE OA',MessageCircle],['Roblox',Coins],['จัดหน้าร้าน',LayoutDashboard],['แถบรายการล่าสุด',ReceiptText]] as const;
function Dialog({close,title,children,wide}:{wide?:boolean,close:()=>void,title:string,children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const el=ref.current!;el.showModal();document.body.style.overflow='hidden';return()=>{el.close();document.body.style.overflow=''}},[]);
 return <dialog className={wide?'shop-settings':undefined} ref={ref} aria-label={title} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===ref.current)close()}}><section className="paper">
 <div className="dialogHead"><h2>{wide&&<Settings/>}{title}</h2><button className="icon" aria-label="ปิด" onClick={close}><X/></button></div>{children}</section></dialog>
}
export default function Shop({area:pageArea='shop'}:{area?:'shop'|'admin'|'account'}){
 const [layout,setLayout]=useState<ShopLayout|null>(null);
 const [roomChoice,setRoomChoice]=useState<RoomChoice>();
 const [roblox,setRoblox]=useState<RobloxPack[]|null>(null);
 const [icons,setIcons]=useState<Record<string,string>>({});
 const iconRevision=useRef(0);
 useEffect(()=>{
  let active=true;
  async function refresh(){
   const mark=++iconRevision.current;
   try{const data=await request('?gameIcons=1');if(active&&mark===iconRevision.current&&data.icons){setIcons(data.icons);setLayout(data.layout);setRoblox(data.roblox||[])}}catch{}
  }
  function wake(){if(!document.hidden)void refresh()}
  void refresh();document.addEventListener('visibilitychange',wake);
  const timer=setInterval(wake,60000);
  return()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',wake)};
 },[]);
 const [me,MeState]=useState<Me|null>(null),[revision,Revision]=useState(0);
 const refreshHub=()=>Revision(r=>r+1);

 const [slide,S]=useState(0),[tab,T]=useState(0),[cat,C]=useState(''),[q,Q]=useState(''),[fav,F]=useState<number[]>([]);
 const [view,V]=useState<Panel|null>(null),[game,G]=useState(games[0]),[index,I]=useState(-1),[uid,U]=useState(''),[region,R]=useState('');
 const [pane,setPane]=useState(0);
 const bodyRef=useRef<HTMLDivElement>(null);
 const [slipNotice,setSlipNotice]=useState('');
 const [opt,O]=useState(initial),[admin,A]=useState(false),[ready,Ready]=useState(false),[busy,B]=useState(false),[error,E]=useState(''),[copied,CopyDone]=useState(false);
 const [history,H]=useState<Order[]>([]),[current,D]=useState<Order|null>(null),[staff,Staff]=useState(false),[status,Status]=useState(0),[query,Query]=useState('');
 const [newLine,L]=useState(''),[saved,Saved]=useState(false),[quote,setQuote]=useState('');
 const token=(x?:Offer)=>x?JSON.stringify([x.title,x.amount,x.price]):'';
 const [ip,IP]=useState(''),[host,Host]=useState(''),[notice,Notice]=useState('');
 const [provider,Provider]=useState<Connection>({configured:false,enabled:false,link:{ip:'',host:'',connected:false,tested:0,observed:''}}),[balance,Balance]=useState<number|null>(null),[tx,Tx]=useState(''),[paid,Paid]=useState(false);
 const [salesOpen,setSalesOpen]=useState(false);
 const [member,setMember]=useState<MemberStep|null>(null);
 const area=pageArea==='account'&&ready&&!me?'shop':pageArea;
 const opened=useRef(false);
 function openMember(mode:MemberStep='login'){
  if(view==='menu')go(null);
  setMember(mode);
 }
 function dismiss(){
  setMember(null);
  if(pageArea==='account'&&!me){location.replace('/');return}
  const url=new URL(location.href);
  if(url.searchParams.has('auth')){url.searchParams.delete('auth');window.history.replaceState(window.history.state,'',url)}
 }
 async function complete(){
  const v=await request();
  if(!v.signed)throw Error('session');
  const profile=v.me||(await request('',{action:'join'})).me;
  if(!profile)throw Error('member');
  MeState(profile);A(v.admin);if(v.provider)Provider(v.provider);O(v.options);setSalesOpen(v.salesOpen===true);Ready(true);setMember(null);E('');
  const url=new URL(location.href);if(url.searchParams.has('auth')){url.searchParams.delete('auth');window.history.replaceState(window.history.state,'',url)}
  if(pageArea==='account')location.replace('/');
 }
 useEffect(()=>{
  if(!ready||opened.current)return;
  opened.current=true;
  const action=new URLSearchParams(location.search).get('auth');
  if(!me&&(pageArea==='account'||action==='login'||action==='signup'||action==='verify'))setMember(pageArea==='admin'?'login':action==='signup'||action==='verify'?action:'login');
 },[ready,me,pageArea]);
 const start=useRef(0);const isLive=live(opt),list=games.filter(g=>!isGameCard(g.id)&&!!opt.offers[g.id]),items=packs(game,opt),selected=quote&&quote===token(items[index])?items[index]:undefined;
 const [catalog,setCatalog]=useState<FeedData|null>(null),[feedError,setFeedError]=useState(false),[browseCode,chooseCode]=useState('');
 const [adminCode,setAdminCode]=useState(''),[gameQuery,setGameQuery]=useState(''),[refreshFeed,refreshCatalog]=useState(0);
 useEffect(()=>{
  if(area!=='shop'&&!(area==='admin'&&admin))return;
  let loading=false,stop=false,timer:number;
  async function load(){ if(loading||stop)return;loading=true;
   let delay=300000;
   try{
    const response=await fetch('/api/shop?catalog=wepay',{cache:'no-store',signal:AbortSignal.timeout(14500)});
    if(!response.ok)throw Error();
    const data=await response.json() as FeedData;
    if(!data.entries?.length)throw Error();
    if(stop)return;
    setCatalog(data);if(data.options)O(data.options);setFeedError(!!data.stale);delay=data.stale?30000:60000;
   }catch{if(!stop)setFeedError(true);delay=20000}
   loading=false;   if(!stop)timer=window.setTimeout(load,delay);
  }
  const wake=()=>{if(!document.hidden){window.clearTimeout(timer);load()}};document.addEventListener('visibilitychange',wake);
  load();return()=>{stop=true;window.clearTimeout(timer);document.removeEventListener('visibilitychange',wake)};
 },[area,admin,refreshFeed]);
 const entries:FeedRow[]=[...(catalog?.entries||[])];
 if(catalog){
  for(const card of games.filter(g=>isGameCard(g.id))){
   const code=service(card.id)!.code;
   if(!entries.some(e=>e.code===code))entries.push({code,name:card.name,items:[],servers:[]});
  }
  if(!entries.some(e=>e.code===robloxCode))entries.push({code:robloxCode,name:'Roblox · Username',items:[],servers:[]});
 }
 const defaultGames=entries.map(c=>productCard(c,opt)).sort((a,b)=>(a.original?.id??100)-(b.original?.id??100));
 const allGames=arrange(defaultGames,layout);
 type Product=ShopProduct;
 const canEdit=(entry:Product)=>!!entry.original&&entry.items.some(x=>x.reviewed);const isPaused=(code:string)=>(opt as Options & {pausedCodes?:string[]}).pausedCodes?.includes(code)===true;
 const accepts=(entry:Product)=>canEdit(entry)&&entry.items.some(x=>x.index>=0);
 const directGames=allGames.filter(g=>!isGameCard(g.id)),giftCards=allGames.filter(g=>isGameCard(g.id));
 const readyGames=directGames.filter(accepts).length;
 const matchesQuery=allGames.filter(g=>normal(g.name+' '+g.alias).includes(normal(gameQuery)));
 const selectedEntry=matchesQuery.find(g=>g.code===adminCode)??matchesQuery[0];
 function changeProduct(entry:Product|undefined){
  setAdminCode(entry?.code??'');Saved(false);E('');

 }

 function queryGames(value:string){
  setGameQuery(value);
  const result=allGames.filter(g=>normal(g.name+' '+g.alias).includes(normal(value)));
  if(!result.some(g=>g.code===adminCode))changeProduct(result[0]);
 }
 const roomGame=allGames.find(c=>c.code===robloxCode);
 const chosen=allGames.find(c=>c.code===browseCode);
 const orderable=allGames.find(c=>c.id===game.id);
 const showPrice=(k:number)=>!feedError&&orderable?.items.some(x=>x.index===k&&x.active);
 const visiblePacks=items.map((it,k)=>({it,k,group:isGameCard(game.id)?packageTypes[0]:packageGroup(it.title)})).filter(({k})=>showPrice(k));
 const packGroups=packageTypes.map(name=>({name,rows:visiblePacks.filter(row=>row.group===name)})).filter(group=>group.rows.length);
 const cardTab=tab===3;
 const pool=allGames.filter(g=>tab===2?fav.includes(g.id):cardTab?isGameCard(g.id):!isGameCard(g.id)&&(!tab||g.popular));
 const categories=Array.from(new Set([...groups,...pool.map(g=>g.category)])).filter(t=>pool.some(g=>g.category===t));
 const activeCategory=categories.includes(cat)?cat:'';
 const visible=pool.filter(g=>(!activeCategory||g.category===activeCategory)&&normal(g.name+' '+g.alias).includes(normal(q)));
 const go=(v:Panel|null)=>{V(v);E('');CopyDone(false);Saved(false)};
 function setup(){request().then(async v=>{const profile=v.me||(v.signed?(await request('',{action:'join'})).me:null);MeState(profile);O(v.options);setSalesOpen(v.salesOpen===true);A(v.admin);if(v.provider){Provider(v.provider);if(new URLSearchParams(location.search).has('wepay'))openLink(v.provider)}Ready(true);E('')}).catch(()=>E('โหลดข้อมูลร้านไม่ได้ กรุณาลองใหม่'))}
 useEffect(()=>{try{F(JSON.parse(localStorage.getItem('beka-fav')||'[]'))}catch{}setup()},[]);
 function star(id:number){const s=fav.includes(id)?fav.filter(i=>i!==id):[...fav,id];F(s);try{localStorage.setItem('beka-fav',JSON.stringify(s))}catch{}}
 function browse(){if(area!=='shop'){location.href='/#games';return}T(0);C('');Q('');go(null);document.getElementById('games')?.scrollIntoView({behavior:'smooth'})}
 function pick(g:Game,player?:Player){setQuote('');G(g);I(-1);R(player?.region||'');U(isGameCard(g.id)?'0000000000':player?.uid||'');go('select')}
 function openGameForm(entry:Product,choice?:RoomChoice){
  setRoomChoice(choice);
  const first=entry.items.find(x=>x.active&&x.index>=0);
  if(entry.original&&first&&!feedError){
   pick(entry.original);I(first.index);setQuote(token(opt.offers[entry.id]?.[first.index]));return;
  }
  chooseCode(entry.code);I(-1);setQuote('');go('catalog');
 }
 const known=me?.players.find(a=>a.game===game.id);
 async function run(fn:()=>Promise<void>){if(busy)return;B(true);E('');try{await fn()}catch(e){E(e instanceof Error?e.message:'กรุณาลองอีกครั้ง')}finally{B(false)}}
 function orders(staffMode=false){Staff(staffMode);H([]);Query('');go(staffMode?'manage':'history');run(async()=>{H((await request(staffMode?'?history&manage':'?history')).orders)})}
 function save(){if(!selected||!showPrice(index))return;run(async()=>{const result=await request('',{action:'order',game:game.id,uid,region,index,item:selected.title,providerAmount:selected.amount,price:selected.price,demo:!isLive});refreshHub();D(result.order);Staff(false);go('receipt')})}
 function update(){if(!current)return;run(async()=>{await request('',{action:staff?'update':'cancel',id:current.id,status});refreshHub();D({...current,status});go('receipt')})}
 function manage(){setPane(0);const first=list[0]||games[0];setGameQuery('');setAdminCode(service(first.id)?.code||'');L(opt.line);go('setup')}
 function saveSettings(code?:string){run(async()=>{const v=await request('',{action:'settings',options:{line:newLine.trim()||initial.line,code,paused:code?!isPaused(code):undefined}});O(v.options);Saved(true);refreshCatalog(n=>n+1)})}



 async function copy(o:Order){try{await navigator.clipboard.writeText(message(o));CopyDone(true)}catch{E('แตะค้างที่รายละเอียดเพื่อคัดลอก')}}
 const contact=<a className="line btn" aria-label="LINE ช่วยเหลือ / ข่าวสาร" target="_blank" rel="noopener" href={link(opt.line)}><MessageCircle fill="currentColor" size={19}/><span>LINE<span className="lineDetail"> ช่วยเหลือ / ข่าวสาร</span></span></a>;
 const histButton=<button className="history" onClick={()=>orders()}><ReceiptText size={20}/>รายการของฉัน</button>;
 async function processJob(o:Order,action:'lookup'|'submit'){
  await run(async()=>{await request('',{action,id:o.id,tx,paid,confirm:o.id});
   const list=(await request('?area=admin&q='+encodeURIComponent(o.id))).orders;
   const found=list.find(t=>t.id===o.id);
   if(!found)throw Error('กรุณาเปิดประวัติรายการอีกครั้ง');
   refreshHub();H(list);D(found);go('receipt')
  })
 }
 const route=provider.link;
 const dirty=ip.trim()!==route.ip||host.trim()!==route.host;
 function openLink(p:Connection=provider){IP(p.link.ip);Host(p.link.host);Notice('');go('relay')}
 function routeAction(test:boolean){
  Notice('');Balance(null);
  run(async()=>{const v=await request('',test?{action:'route_test'}:{action:'route_save',ip,host});
   if(!v.provider)throw Error('ไม่พบการตั้งค่า');
   Provider(v.provider);IP(v.provider.link.ip);Host(v.provider.link.host);Notice(v.notice||'')
  })
 }
 const titles={catalog:chosen?.code===robloxCode?'Roblox · Username':chosen&&isGameCard(chosen.id)?'สถานะบัตรเงินสด':'สถานะเกม',relay:'เชื่อมต่อ wePAY',pay:'ยืนยันการใช้เครดิต wePAY',guide:'วิธีเติมเกม',help:'คำถามที่พบบ่อย',select:isGameCard(game.id)?'ซื้อบัตรเงินสด':'เติมเกม',review:'ตรวจสอบรายการ',history:'รายการของฉัน',receipt:'รายละเอียดรายการ',menu:'เมนู',setup:'ตั้งค่าร้าน',manage:'จัดการออเดอร์',cancel:'ยืนยันการยกเลิก',confirm:'ยืนยันสถานะ'};
 const details=(g:Game,id:string,zone:string,item:string,price:number,demo:boolean)=><div className="details"><div className="selectedGame"><GameIcon id={g.id}/><div><b>{g.name}</b><p>{isGameCard(g.id)?item:packLabel(item)}</p></div></div>{!isGameCard(g.id)&&<div>{g.label}<b>{id}</b></div>}{zone&&<div>{extra(g.id)}<b>{zone}</b></div>}<div>{demo?'ราคาตัวอย่าง':'ยอดรวม'}<strong>{money(price)}</strong></div></div>;
 const reset=()=>{T(0);Q('');C('')};
 return <IconVersions.Provider value={icons}>
 <style>{navigationStyles}</style>
 {area==='shop'&&<RecentSales products={allGames}/>}
 <header className="shopNav"><div className="wrap top">
 <a href={area==='shop'?'#':'/'} className="brand" onClick={()=>{reset();S(0)}}><img src="/pup.webp" alt=""/><span>BEKA <em>SHOP</em></span></a>
 {area==='shop'&&<nav><a href="#" onClick={()=>{reset();S(0)}}>หน้าแรก</a><button onClick={()=>go('guide')}>วิธีเติมเกม</button><button onClick={()=>go('help')}>คำถามที่พบบ่อย</button></nav>}
 <div className="actions">
 {area==='shop'?histButton:<a className="shoplink" href="/"><Store size={19}/>หน้าร้าน</a>}
 {admin&&area!=='admin'&&<a className="adminlink" href="/admin" aria-label="เข้าหลังบ้าน" title="เข้าหลังบ้าน"><LayoutDashboard size={19}/><span>เข้าหลังบ้าน</span></a>}
 {area!=='account'&&<a className="accountlink" aria-label={me?me.nickname+' · บัญชีของฉัน · '+(admin?'Admin':'User'):'เข้าสู่ระบบ'} href="/account" aria-haspopup={!me?'dialog':undefined} onClick={e=>{if(!me){e.preventDefault();openMember()}}}>{me?<><img src={me.avatar||'/pup.webp'} alt="" style={{width:30,height:30,borderRadius:'50%',objectFit:'cover',background:'#fff',flexShrink:0}}/><span className="profileName" title={me.nickname}>{me.nickname}</span></>:<><UserRound size={19}/><span>เข้าสู่ระบบ / สมัคร</span></>}{me&&<small className="roleLabel">{admin?'Admin':'User'}</small>}</a>}
 {!admin&&area==='shop'&&contact}<button aria-label="เมนู" className="icon hamburger" onClick={()=>go('menu')}><Menu/></button></div></div></header>
 {area!=='shop'?(!ready?<main className="wrap gate">{error?<><p role="alert">{error}</p><button className="btn soft" onClick={setup}>ลองใหม่</button></>:<p>กำลังโหลดบัญชี…</p>}</main>:!me||area==='admin'&&!admin?
 <main className="wrap gate"><img src="/pup.webp" alt=""/><h1>{me?'เฉพาะเจ้าของร้าน':area==='admin'?'หลังร้าน BEKA SHOP':'สมาชิก BEKA SHOP'}</h1>
 <p>{me?'บัญชีนี้ไม่มีสิทธิ์จัดการร้าน':area==='admin'?'เข้าสู่ระบบด้วยบัญชีเจ้าของร้านเพื่อดูยอดขาย จัดการสมาชิก ออเดอร์ และราคาขาย':'บันทึกไอดีเกม ติดตามสถานะการเติม และดูประวัติการซื้อของคุณได้ทุกเครื่อง'}</p>
 {me?<a className="btn primary" href="/account">บัญชีของฉัน</a>:<div style={{display:'grid',gap:12,width:'min(100%,340px)',margin:'20px auto'}}><a className="btn primary" href="/login" onClick={e=>{e.preventDefault();openMember()}}>{area==='admin'?'เข้าสู่ระบบแอดมิน':'เข้าสู่ระบบด้วยอีเมล'}</a>{area==='account'&&<a className="btn soft" href="/signup" onClick={e=>{e.preventDefault();openMember('signup')}}>สมัครสมาชิกใหม่</a>}<a href="/">กลับหน้าร้าน</a></div>}</main>:
 <Dashboard area={area} me={me} onChange={MeState} request={request} active={list} catalogTotal={catalog?directGames.length:undefined} orderableCount={catalog?readyGames:undefined} catalogStale={feedError} revision={revision} live={isLive&&salesOpen} connected={provider.configured} openShop={manage} select={pick}
 showOrder={o=>{D(o);Tx('');Staff(area==='admin');go('receipt')}}/>):
 <main className="wrap">
 {!salesOpen&&<p className="note" role="status">ร้านยังไม่เปิดรับออเดอร์ กรุณาอย่าโอนเงิน · ดูเกมและราคาอ้างอิงได้ก่อน</p>}
 {roomGame&&roblox?.length&&!isPaused(robloxCode)?<BekaRoom packs={roblox} browse={browse} review={choice=>openGameForm(roomGame,choice)}/>:<section className={'hero tone'+slide} aria-label="แนะนำร้าน" onTouchStart={e=>start.current=e.touches[0].clientX} onTouchEnd={e=>{const d=e.changedTouches[0].clientX-start.current;if(Math.abs(d)>60)S((slide+(d<0?1:2))%3)}}>
 {slide===0?<img className="sky" src="/sky.webp" alt="น้องหมาเบก้าใส่หูฟังถือจอยเกม"/>:<img className="other" src={slide===1?'/slide6.webp':'/slide4.webp'} alt=""/>}
 <div className="intro" key={slide}><h1>{slides[slide][0]}<br/><span>{slides[slide][1]}</span></h1>
 <p>{slides[slide][2]}</p><button className="btn primary" onClick={()=>slide===0?browse():slide===1?go('guide'):orders()}>{slide===0?<Gamepad2/>:slide===1?<BookOpen/>:<ReceiptText/>}{slides[slide][3]}</button></div>
 <button className="prev" onClick={()=>S((slide+2)%3)} aria-label="ภาพก่อนหน้า"><ChevronLeft/></button><button className="next" onClick={()=>S((slide+1)%3)} aria-label="ภาพถัดไป"><ChevronRight/></button>
 <div className="dots">{slides.map((_,i)=><button key={i} className={i===slide?'chosen':''} onClick={()=>S(i)} aria-label={'ภาพที่ '+(i+1)} aria-pressed={slide===i}/>)}</div>
 </section>}
 <div className="bar" id="games"><div className="tabs" style={{flexWrap:"wrap"}}>{['เกมทั้งหมด','ยอดนิยม','รายการโปรด','บัตรเงินสด'].map((v,i)=><button key={v} aria-pressed={tab===i} onClick={()=>{reset();T(i)}}>{[<Gamepad2 key="game"/>,<Flame key="hot"/>,<Heart key="fav"/>,<CreditCard key="pin"/>][i]}{v}</button>)}</div>
 <div className="filters"><label className="search"><Search/><input type="search" value={q} placeholder={cardTab?'ค้นหาบัตร...':'ค้นหาเกม...'} aria-label={cardTab?'ค้นหาบัตร':'ค้นหาเกม'} onChange={e=>Q(e.target.value)}/></label>
 {(!cardTab||categories.length>1)&&<label className={'filter '+(activeCategory?'filterOn':'')}><SlidersHorizontal/><span>{activeCategory||(cardTab?'ประเภทบัตร':'ประเภทเกม')}</span><ChevronDown size={16}/><select aria-label={cardTab?'ประเภทบัตร':'ประเภทเกม'} value={activeCategory} onChange={e=>C(e.target.value)}><option value="">ทุกประเภท</option>{categories.map(t=><option key={t}>{t}</option>)}</select></label>}</div></div>
 {!ready&&error&&<p className="error">{error} <button onClick={setup}>ลองใหม่</button></p>}
 <div className="wp-info" role="status"><strong>{catalog?(cardTab?'บัตรเงินสด ':tab?'พบ ':'ทั้งหมด ')+visible.length+(cardTab?' แบรนด์':tab?' รายการ':' เกม'):feedError?'โหลดเกมไม่สำเร็จ กำลังลองใหม่':'กำลังโหลดเกม…'}</strong>{catalog&&<span>{feedError?'ข้อมูลสำรอง · ':'อัปเดต '}{new Date(catalog.time).toLocaleString('th-TH',{timeZone:'Asia/Bangkok',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})} น.</span>}</div>
 <div className="grid">{visible.map((g,i)=><article key={g.id}>
 <button className="card" onClick={()=>openGameForm(g)}><div className="cover"><GameIcon id={g.id} code={g.code} loading={i<6?'eager':'lazy'}/></div>
 <div className="caption"><b>{g.name}</b><div>{g.code===robloxCode?(roblox?.length?'เริ่มต้น '+money(Math.min(...roblox.map(r=>r.price))):'รอเปิดขาย'):isGameCard(g.id)&&!g.items.length?'ยังไม่เปิดขาย':g.lowest!=null?<>เริ่มต้น <strong>{money(g.lowest)}</strong></>:isGameCard(g.id)&&!g.items.some(x=>x.active)?'บัตรหมด':g.items.some(x=>x.amount>0)?'ปิดชั่วคราว':'รออัปเดตราคา'}</div></div></button>
 <button className="star" aria-label={'โปรด '+g.name} aria-pressed={fav.includes(g.id)} onClick={()=>star(g.id)}><Heart/></button>
 </article>)}</div>
 {catalog&&!visible.length&&<div className="empty"><img src="/slide4.webp" alt=""/><h3>{tab===2&&!q&&!cat?'ยังไม่มีเกมโปรด':cardTab?'ไม่พบบัตรที่ค้นหา':'ไม่พบเกมที่ค้นหา'}</h3><p>{tab===2&&!q&&!cat?'แตะหัวใจที่รูปเกมเพื่อเก็บไว้ที่นี่':'ลองค้นหาด้วยชื่ออื่น หรือเลือกดูเกมทั้งหมด'}</p><button className="btn soft" onClick={reset}>ดูเกมทั้งหมด</button></div>}
 <section className="support"><img src="/mascot.webp" alt=""/><div><h2>พบปัญหาหรือต้องการติดตามข่าวสาร?</h2><p>แจ้งปัญหาพร้อมเลขรายการ หรือติดตามข่าวสารร้านผ่าน LINE</p></div>{contact}</section>
 </main>}
 <footer><div className="wrap bottom"><b>© BEKA SHOP</b><a href="/account" onClick={e=>{if(!me){e.preventDefault();openMember()}}}>บัญชีของฉัน</a>{admin&&<a href="/admin">หลังบ้าน</a>}<button onClick={()=>go('guide')}>วิธีเติมเกม</button><button onClick={()=>go('help')}>คำถามที่พบบ่อย</button>{admin&&<><button onClick={()=>openLink()}>ตั้งค่า IP wePAY</button><button onClick={manage}><Store size={18}/>จัดการร้าน</button><button onClick={()=>orders(true)}>จัดการออเดอร์</button></>}</div></footer>
 {view&&<Dialog wide={view==='setup'} key={view} title={titles[view]} close={()=>!busy&&go(null)}>
 {view==='menu'&&<div className="menu"><a className="menuitem" href="/account" onClick={e=>{if(!me){e.preventDefault();openMember()}}}>{me?<><img src={me.avatar||'/pup.webp'} alt="" style={{width:30,height:30,borderRadius:'50%',objectFit:'cover',background:'#fff',flexShrink:0}}/><b style={{overflowWrap:'anywhere'}}>{me.nickname}</b></>:<><UserRound/>เข้าสู่ระบบ</>}</a>{admin&&<a className="menuitem" href="/admin"><LayoutDashboard/>เข้าหลังบ้าน</a>}{histButton}<button onClick={()=>go('guide')}><BookOpen/>วิธีเติมเกม</button><button onClick={()=>go('help')}><HelpCircle/>คำถามที่พบบ่อย</button>{admin&&<><button onClick={()=>openLink()}><SlidersHorizontal/>ตั้งค่า IP wePAY</button><button onClick={manage}><Store/>จัดการร้าน</button></>}{contact}</div>}
 {view==='guide'&&<><ol>{['เลือกเกมที่ต้องการเติม','กรอกไอดีผู้เล่นและเลือกเซิร์ฟเวอร์ให้ถูกต้อง','เลือกแพ็กเกจ ตรวจสอบข้อมูล แล้วบันทึกรายการ','โอนตามยอดในหน้าชำระเงิน ตรวจชื่อผู้รับก่อนยืนยัน','แนบสลิปในรายการเดิมภายใน 30 นาที เมื่อตรวจผ่าน ระบบจะส่งเติมอัตโนมัติ','เช็กสถานะได้ที่ “รายการของฉัน”'].map(x=><li key={x}>{x}</li>)}</ol><button className="btn primary wide" onClick={browse}>เลือกเกมเลย</button></>}
 {view==='help'&&<>{questions.map(([a,b])=><details key={a}><summary>{a}</summary><p>{b}</p></details>)}<div className="row"><Headphones/>แจ้งปัญหา{contact}</div></>}
 {view==='catalog'&&(chosen?<>
 <div className="wp-head"><GameIcon id={chosen.id} code={chosen.code}/><div><h3>{chosen.name}</h3><small>{chosen.code===robloxCode?'Robux':isGameCard(chosen.id)?'บัตรดิจิทัล':chosen.code}</small></div></div>

 {!isGameCard(chosen.id)&&<IdGuide key={chosen.code} id={chosen.id} code={chosen.code}/>}
 {chosen.code===robloxCode?<RobloxQuote choice={roomChoice} key={JSON.stringify(roblox)} packs={roblox||[]} signed={!!me} pending={busy||!ready} enabled={salesOpen} checkout={(uid,pack)=>{
  if(!me){openMember();return}
  if(me.paused){E('บัญชีนี้ถูกพักการสั่งซื้อ');return}
  run(async()=>{const result=await request('',{action:'roblox_checkout',uid,amount:pack.amount,price:pack.price});D(result.order);Staff(false);refreshHub();go('receipt')})
 }}/>:isGameCard(chosen.id)&&!chosen.items.length?<p className="note">ยังไม่เปิดขายบัตรนี้</p>: <p className="note" role="status">{feedError?'กำลังอัปเดตราคา กรุณาลองใหม่อีกครั้ง':isGameCard(chosen.id)?(chosen.items.some(x=>x.active)?'ร้านปิดขายบัตรนี้ชั่วคราว':'บัตรหมดทุกมูลค่า กรุณาลองใหม่ภายหลัง'):chosen.code==='KUROKOBSR'?'รอยืนยันรูปแบบ UID':chosen.items.every(x=>!x.amount)?'รออัปเดตราคาแพ็กเกจ':'เกมนี้ปิดให้บริการชั่วคราว'}</p>}
 <button type="button" className="btn soft wide" onClick={()=>go(null)}>{isGameCard(chosen.id)?'เลือกบัตรอื่น':'เลือกเกมอื่น'}</button>






 </>:<p>รายการเปลี่ยนแปลงแล้ว กรุณาเลือกเกมใหม่</p>)}
 {view==='select'&&<form onSubmit={e=>{e.preventDefault();if(!validReference(game,uid,region))return E('ตรวจสอบ '+game.label+(region?' และ'+extra(game.id):'')+' ให้ตรงกับข้อมูลในเกม');if(!selected||!showPrice(index))return E('กรุณาเลือกแพ็กเกจ');go('review')}}>
 <div className="selectedGame"><GameIcon id={game.id}/><div><h3>{game.name}</h3><p>{game.category}</p></div></div>
 {isGameCard(game.id)?<p className="note">บัตรดิจิทัลสำหรับนำรหัสไปใช้งานเอง เมื่อสำเร็จ เปิดดูรหัสได้ใน “รายการของฉัน”</p>:<>
 <IdGuide key={game.id} id={game.id}/>
 {known&&<button className="btn soft savedplayer" type="button" onClick={()=>{U(known.uid);R(known.region);E('')}}>ใช้ไอดีที่บันทึก · {known.uid} {known.region}</button>}
 <div className="fields"><label>{game.label}<input required value={uid} inputMode={game.id>=100||game.label==='Player Tag'?'text':'numeric'} maxLength={40} onChange={e=>U(e.target.value.trimStart())} placeholder={'กรอก '+game.label}/></label>
 {secondField(game.id)?<label>{extra(game.id)}<input required inputMode={game.id===4?"numeric":"text"} maxLength={20} value={region} onChange={e=>R(e.target.value.trim())} placeholder={"กรอก "+extra(game.id)}/></label>:game.regions.length>0&&<label>เซิร์ฟเวอร์<select required value={region} onChange={e=>R(e.target.value)}><option value="">เลือกเซิร์ฟเวอร์</option>{game.regions.map(z=><option key={z}>{z}</option>)}</select></label>}</div>
 <p className="idhelp">{idHint(game.id)}</p></>}<h3>{isGameCard(game.id)?'เลือกมูลค่าบัตร':'เลือกแพ็กเกจ'}</h3>
 {packGroups.map(({name,rows})=><div key={name}>
  {(packGroups.length>1||name!==packageTypes[0])&&<h4 style={{margin:'16px 0 10px',fontSize:15,color:'#00694f',borderLeft:'4px solid #00b886',paddingLeft:9}}>{name}</h4>}
  <div className="packs">{rows.map(({it,k})=><button key={k} style={rows.length===1?{gridColumn:'1 / -1'}:undefined} type="button" aria-pressed={!!selected&&index===k} onClick={()=>{setQuote(token(it));I(k);E('')}}><span style={{display:'flex',alignItems:'center',gap:6,overflowWrap:'anywhere',lineHeight:1.35}}>{isGameCard(game.id)?<CreditCard style={{position:'static',flexShrink:0,color:'#008561'}}/>:<CurrencyIcon title={it.title} game={game.name}/>}<span>{isGameCard(game.id)?it.title:packLabel(it.title)}</span></span><strong>{money(it.price)}</strong>{!!selected&&index===k&&<Check size={16}/>}</button>)}</div>
 </div>)}
 {(!orderable||!items.some((_,k)=>showPrice(k)))&&<p className="note"><Info/>ยังไม่มีแพ็กเกจที่เปิดขาย กรุณาเลือกเกมอื่นหรือลองใหม่อีกครั้ง</p>}
 {!salesOpen||!isLive?<p className="note">ยังไม่เปิดรับชำระเงิน</p>:ready&&!me?<button type="button" onClick={()=>openMember()} className="btn primary wide">เข้าสู่ระบบเพื่อสั่งซื้อ</button>:me?.paused?<p className="error">บัญชีนี้ถูกพักการสั่งซื้อ กรุณาติดต่อร้านทาง LINE</p>:<button disabled={!ready||!selected||!showPrice(index)} className="btn primary wide">ตรวจสอบรายการ {selected&&money(selected.price)}</button>}</form>}
 {view==='review'&&(!selected||!showPrice(index))&&<><p className="note">ราคาเปลี่ยนหรือแพ็กเกจปิดให้บริการ กรุณาเลือกใหม่ก่อนยืนยัน</p><button className="btn soft wide" onClick={()=>go('select')}>เลือกแพ็กเกจใหม่</button></>}
 {view==='review'&&selected&&showPrice(index)&&<>{details(game,uid,region,selected.title,selected.price,!isLive)}<p className="note">{isGameCard(game.id)?'ตรวจชื่อบัตร มูลค่า และภูมิภาคที่ใช้งานก่อนยืนยัน เมื่อสลิปผ่านระบบจะสั่งซื้อบัตร เปิดดูรหัสได้ในรายการของฉันเมื่อสำเร็จ':'ตรวจสอบไอดีให้ถูกต้อง หลังยืนยัน ให้โอนตามข้อมูลในหน้าชำระเงินแล้วแนบสลิป เมื่อ Slip2Go ตรวจผ่าน ระบบจะส่งเติมเกมอัตโนมัติ'}</p><div className="row"><button className="btn soft" disabled={busy} onClick={()=>go('select')}>แก้ไข</button><button className="btn primary grow" disabled={busy||!showPrice(index)} onClick={save}>{busy?'กำลังบันทึก…':isLive?'ยืนยันและไปชำระเงิน':'บันทึกรายการตัวอย่าง'}</button></div></>}
 {(view==='manage'||view==='history')&&<>
 <div className="row"><label className="search"><Search/><input value={query} placeholder="ค้นหาเลขรายการหรือเกม" onChange={e=>Query(e.target.value)}/></label><button className="icon" aria-label="รีเฟรช" disabled={busy} onClick={()=>orders(staff)}><RefreshCw/></button></div>
 {busy?<p>กำลังโหลด…</p>:!history.length?<div className="empty"><img src="/slide4.webp" alt=""/><h3>ยังไม่มีรายการ</h3><button onClick={browse} className="btn soft">เลือกเกม</button></div>:<>
 {history.filter(o=>normal(o.id+byId(o.game).name+o.uid).includes(normal(query))).map(o=><button key={o.id} className="order" onClick={()=>{D(o);Tx('');go('receipt')}}><GameIcon id={o.game}/><div><b>{byId(o.game).name}</b><small>{o.id}</small>{o.demo&&<small>ตัวอย่าง</small>}</div><div><b>{money(o.price)}</b><small>{orderLabel(o)}</small></div></button>)}
 {history.every(o=>!normal(o.id+byId(o.game).name+o.uid).includes(normal(query)))&&<p>ไม่พบรายการ</p>}</>}
 {admin&&<button className="btn soft wide" onClick={()=>staff?manage():orders(true)}>{staff?'ตั้งค่าร้าน':'จัดการออเดอร์ทั้งหมด'}</button>}</>}
 {view==='receipt'&&current&&<>
 <div className="row"><b>{current.id}</b><span className="badge">{orderLabel(current)}</span></div>
 {staff&&current.member&&<p className="meta">{current.nickname} · {current.member}</p>}
 <p className="meta">{new Date(current.created).toLocaleString('th-TH')}{current.demo?' · รายการตัวอย่าง':''}</p>
 {details(byId(current.game),current.uid,current.region,current.item,current.price,!!current.demo)}
 {!staff&&isGameCard(current.game)&&!current.demo&&(current.status===2?<CardDelivery key={current.id} id={current.id}/>:current.status===1?<p className="note">กำลังรอรหัสบัตร กรุณาเปิดรายการนี้อีกครั้งภายหลัง อย่าโอนซ้ำ</p>:null)}
 {current.game===robloxUsernameId&&current.status===1&&<p className="note" role="status">{staff?'ตรวจสลิปผ่านแล้ว กรุณาเติม '+current.item+' ให้ @'+current.uid+' แล้วกดยืนยันเมื่อเติมเสร็จ':'ชำระเงินแล้ว ส่งออเดอร์ให้แอดมินแล้ว ติดตามผลในรายการของฉัน กรุณาอย่าโอนซ้ำ'}</p>}
 {!current.demo&&current.status===0&&<SlipReceipt key={current.id} amount={current.price} id={current.id} staff={!!staff} manual={current.game===robloxUsernameId} paid={()=>{D(prev=>prev?.id===current.id&&prev.status===0?{...prev,status:1}:prev);refreshHub()}}/>}
 {staff&&current.provider_company&&<section className="partner">
 <b>wePAY · {current.provider_company}</b><p>ยอดแพ็กเกจ {current.provider_amount} บาท</p>
 {current.state?<><p>เลขอ้างอิง {current.dest_ref}</p><p>เลขธุรกรรม {current.transaction_id||'รอตรวจสอบ'} {current.code&&' · รหัส '+current.code}</p>
 {['sending','pending','review'].includes(current.state)&&<>
 {!current.transaction_id&&<><p>ตรวจประวัติใน wePAY ด้วยเลขอ้างอิงนี้ ห้ามส่งคำสั่งซ้ำ</p><input placeholder="เลขธุรกรรมจาก wePAY" value={tx} inputMode="numeric" onChange={e=>Tx(e.target.value.trim())}/></>}
 <button className="btn soft wide" disabled={busy||!provider.configured} onClick={()=>processJob(current,'lookup')}><RefreshCw size={18}/>ตรวจผลกับ wePAY</button></>}
 {current.status===4&&<p>ตรวจยอดเครดิตที่คืนเข้าบัญชีร้านและติดต่อผู้ซื้อเพื่อจัดการการคืนเงิน</p>}</>:current.demo?<p>รายการตัวอย่างจะไม่ใช้เครดิต</p>:current.status===0&&(provider.enabled?<button className="btn primary wide" onClick={()=>{Paid(false);go('pay')}}>ตรวจยอดก่อนเติมผ่าน wePAY</button>:<p>ยังไม่เปิดการใช้เครดิตจริง</p>)}</section>}
 {staff&&current.status<2&&!current.state?<div className="row">{(current.game===robloxUsernameId?(current.status===1?[2]:[]):[1,2,3]).filter(s=>s!==current.status).map(s=><button key={s} className="btn soft" onClick={()=>{Status(s);go('confirm')}}>{current.game===robloxUsernameId?'ยืนยันว่าเติม Robux สำเร็จ':steps[s]}</button>)}</div>:!staff&&current.status<2&&<>


 <button className="btn soft wide" onClick={()=>copy(current)}>{copied?<Check/>:<Copy/>}{copied?'คัดลอกแล้ว':'คัดลอกรายการ'}</button></>}
 {!staff&&<a href={link(opt.line)} target="_blank" rel="noopener noreferrer" style={{display:'block',textAlign:'center',color:'#007554',padding:8}}>พบปัญหา? ติดต่อร้านทาง LINE</a>}
 <div className="row"><button onClick={()=>area==='shop'||(staff&&area!=='admin')||(!staff&&area==='admin')?orders(staff):go(null)}>{area!=='shop'&&staff===(area==='admin')?'กลับ':staff?'จัดการออเดอร์':'รายการของฉัน'}</button>{!staff&&current.status===0&&<button className="danger" onClick={()=>{Status(3);go('cancel')}}>ยกเลิกรายการ</button>}</div></>}
 {(view==='cancel'||view==='confirm')&&<><p>เปลี่ยนรายการ {current?.id} เป็น “{steps[status]}” ใช่ไหม?</p><div className="row"><button className="btn soft" disabled={busy} onClick={()=>go('receipt')}>กลับ</button><button className="btn primary" disabled={busy} onClick={update}>ยืนยัน</button></div></>}
 {view==='pay'&&current&&staff&&provider.enabled&&<>
 {details(byId(current.game),current.uid,current.region,current.item,current.price,false)}
 <p className="note">ส่งคำสั่ง {current.provider_company} ยอดแพ็กเกจ {current.provider_amount} บาท ระบบจะใช้เครดิตร้านจริง ตรวจสอบยอดเงินเข้า ไอดี และเซิร์ฟเวอร์ก่อนดำเนินการ</p>
 <label className="paid"><input type="checkbox" checked={paid} onChange={e=>Paid(e.target.checked)}/>ตรวจสอบแล้วว่าได้รับเงินครบ {money(current.price)}</label>
 <button className="btn primary wide" disabled={!paid||busy} onClick={()=>processJob(current,'submit')}>{busy?'กำลังตรวจสอบ…':'ยืนยันใช้เครดิตและเติมเกม'}</button>
 <button disabled={busy} className="btn soft wide" onClick={()=>go('receipt')}>กลับ</button></>}
 {view==='relay'&&admin&&<div className="relay">
 <div className="linkhead"><img src="/pup.webp" alt=""/><div><b>การเชื่อมต่อ wePAY</b><p>{route.connected&&provider.configured?'ตรวจ IP และยอดผ่านแล้ว':route.ip?(!route.host?'บันทึก IP แล้ว · รอโดเมนตัวกลาง':route.host==='fixie'?'Fixie · รอทดสอบ IP และเครดิต':'ยังไม่พร้อม · ตรวจการเชื่อมต่อ'):provider.configured?'ตั้งค่าบัญชีเชื่อมตรงแล้ว':'ยังไม่ได้ตั้งค่า'}</p></div></div>
 <form onSubmit={e=>{e.preventDefault();routeAction(false)}}>
 <label>IP ขาออกสำหรับแจ้ง wePAY (สูงสุด 2 หมายเลข คั่นด้วย ,)<input dir="ltr" name="ip" value={ip} placeholder="IPv4, IPv4" autoComplete="off" spellCheck={false} maxLength={40} required disabled={busy} onChange={e=>{IP(e.target.value);Notice('');E('')}}/></label>
 <label>วิธีเชื่อมต่อ<select disabled={busy} value={host==='fixie'?'fixie':'php'} onChange={e=>{Host(e.target.value==='fixie'?'fixie':'');Notice('');E('')}}><option value="fixie">Fixie · Supabase</option><option value="php">เซิร์ฟเวอร์ PHP</option></select></label>
 {host==='fixie'?<p>ตั้งค่า FIXIE_URL, WEPAY_USERNAME และ WEPAY_PASSWORD_HASH ใน <a href="https://supabase.com/dashboard/project/nubnurdknklcanhuqtqn/functions/secrets" target="_blank" rel="noopener noreferrer">Supabase Secrets</a> เท่านั้น ระบบจะตรวจ IP ก่อนเช็กเครดิตผ่าน Fixie</p>:<><label>โดเมน HTTPS ของเซิร์ฟเวอร์ตัวกลาง<input value={host} dir="ltr" placeholder="pay.yourshop.com" autoCapitalize="none" spellCheck={false} maxLength={280} autoComplete="off" disabled={busy} onChange={e=>{Host(e.target.value);Notice('');E('')}}/></label>
 <p>การบันทึก IP ไม่เปลี่ยน IP ขาออกของเว็บ ต้องใช้โฮสต์ HTTPS ที่ออกผ่าน IP ที่อนุมัติ ติดตั้ง <b>beka-wepay.php</b> ที่รากโดเมน และตั้งค่ากุญแจลงนามกับบัญชี wePAY บนเซิร์ฟเวอร์</p></>}
 <div className="routebuttons"><button className="btn primary" disabled={busy||!dirty||!ip.trim()} type="submit">บันทึกการตั้งค่า</button><button type="button" className="btn soft" disabled={busy||dirty||!route.host||!route.ip} onClick={()=>routeAction(true)}><RefreshCw size={17}/>ทดสอบการเชื่อมต่อ</button></div>
 </form>
 {!route.ip&&!dirty&&provider.configured&&<button type="button" className="btn soft wide" disabled={busy} onClick={()=>{Notice('');run(async()=>{const v=await request('',{action:'balance'});Notice('เชื่อมตรงสำเร็จ · เครดิต '+money(v.balance))})}}>เช็กเครดิตแบบเชื่อมตรง</button>}
 {busy&&<p role="status">กำลังตรวจสอบ…</p>}
 {notice&&<p className="note" role="status">{notice}</p>}
 {route.tested>0&&!dirty&&<div className="linkcheck"><div>IP ที่ตรวจพบ <b>{route.observed||'ตรวจไม่พบ'}</b></div><div>การเช็กยอด wePAY <b>{route.connected?'ผ่าน':'ยังไม่ผ่าน'}</b></div><p>ทดสอบเมื่อ {new Date(route.tested).toLocaleString('th-TH')}</p></div>}
 <p className="note"><Info size={17}/>ปุ่มทดสอบเช็ก IP และสอบถามยอดคงเหลือเท่านั้น ไม่มีการเติมเกมหรือหักเครดิต</p>
 <button className="btn soft wide" disabled={busy} onClick={manage}>กลับไปจัดการร้าน</button>
 </div>}
 {view==='setup'&&admin&&<>
 <div className="shop-layout">
 <div className="shop-menu" role="group" aria-label="หมวดตั้งค่าร้าน">
 {shopMenu.map(([name,Icon],i)=><button key={name} aria-pressed={pane===i} onClick={()=>{setPane(i);Saved(false);E('');bodyRef.current?.scrollTo(0,0)}}><Icon size={21}/>{name}</button>)}
 </div>
 <div className="shop-body" ref={bodyRef}>
 <div className="shop-title"><h3>{pane===0?'ภาพรวมร้านค้า':shopMenu[pane][0]}</h3>
 <button className="btn" onClick={()=>orders(true)}><Layers size={18}/>จัดการออเดอร์</button></div>
 <div hidden={pane!==1}><PaymentSetup/></div>
 {[0,2,3].includes(pane)&&<div className={pane===0?'shop-services':'shop-single'}>
 {pane!==3&&<section className="shop-service"><div className="shop-brand"><i><ReceiptText/></i><div><h4>Slip2Go</h4><span className={(salesOpen)?'online':''}>{(salesOpen)&&<CircleCheck size={16}/>}{salesOpen?'เปิดรับชำระเงิน':'ยังไม่เปิดรับชำระเงิน'}</span></div>
 {pane===0&&<button aria-label="ตั้งค่า Slip2Go" onClick={()=>setPane(2)}><Settings size={20}/></button>}</div>
 <p role="status">{slipNotice||'ตรวจบัญชี API เท่านั้น ไม่มีการส่งรูปสลิปหรือเติมเกม'}</p>
  <button type="button" className="btn primary wide" disabled={busy} onClick={()=>{setSlipNotice('');run(async()=>{const result=await request('',{action:'slip_info'});setSlipNotice(result.notice||'ยังไม่ได้รับข้อมูลบัญชี')})}}><RefreshCw size={17}/>ตรวจสอบโควตา</button></section>}
 {pane!==2&&<section className="shop-service"><div className="shop-brand"><i><Wallet/></i><div><h4>wePAY</h4><span className={(provider.enabled)?'online':''}>{(provider.enabled)&&<CircleCheck size={16}/>}{provider.enabled?'เปิดใช้เครดิตจริง':provider.configured?'ตรวจสอบบัญชีเท่านั้น':'ยังไม่ได้ตั้งค่าบัญชี'}</span></div>
 {pane===0&&<button aria-label="ตั้งค่า wePAY" onClick={()=>setPane(3)}><Settings size={20}/></button>}</div>
  <button className="shop-ip" onClick={()=>openLink()}><SlidersHorizontal size={18}/>ตั้งค่า IP wePAY{route.ip?' · '+route.ip:''}</button>
  {provider.configured?<button className="btn primary wide" disabled={busy} onClick={()=>run(async()=>Balance((await request('',{action:'balance'})).balance))}><Coins size={18}/>เช็กเครดิต{balance!==null&&' · '+money(balance)}</button>:<p>ดูรายการสินค้าได้ การเติมจริงต้องตั้งค่าบัญชีที่เซิร์ฟเวอร์และเปิดรับผลจาก wePAY ก่อน</p>}</section>}
 </div>}
 {pane===0&&<section className="shop-summary">
 <div className="row"><h4><Gamepad2/>เกมและบัตรเงินสด</h4><button type="button" className="btn soft" onClick={()=>refreshCatalog(n=>n+1)}><RefreshCw size={16}/>โหลดใหม่</button></div>
 <div className="shop-stats">{[[directGames.length,'เกมทั้งหมด'],[salesOpen&&isLive&&!feedError?readyGames:0,'เกมพร้อมขาย'],[giftCards.length,'แบรนด์บัตร']].map(([value,label])=><div key={label}><strong>{catalog?value:'–'}</strong>{label}</div>)}</div>
 <p role="status">{feedError?'โหลดข้อมูลไม่ได้ · หยุดรับออเดอร์ชั่วคราว':catalog?'อัปเดตทุก 5 นาที':'กำลังโหลดข้อมูล…'}</p>
 </section>}
 {pane===4&&<>
  <section className="partner" style={{minWidth:0}}>
 <div className="row"><b>{feedError?'ข้อมูลสำรอง':catalog?'อัปเดต '+new Date(catalog.time).toLocaleTimeString('th-TH',{timeZone:'Asia/Bangkok'})+' น.':'wePAY'}</b><button type="button" className="btn soft" onClick={()=>refreshCatalog(n=>n+1)}><RefreshCw size={16}/>โหลดใหม่</button></div>
 {catalog&&<p>ตั้งราคาแล้ว {isLive?list.length:0} เกม · พร้อมรับออเดอร์ {salesOpen&&isLive&&!feedError?readyGames:0} เกม · บัตร {salesOpen&&isLive&&!feedError?giftCards.filter(accepts).length:0} แบรนด์</p>}
 <p>{feedError?'ใช้ข้อมูลสำรอง · หยุดรับออเดอร์จนกว่าจะเชื่อมต่อได้':'ซิงก์ราคาและสถานะขายตาม wePAY อัตโนมัติทุกประมาณ 5 นาที · ตรวจซ้ำก่อนรับออเดอร์และส่งเติม'}</p></section>
 <label>ค้นหาเกมหรือบัตร<input type="search" placeholder="ชื่อเกมหรือรหัส wePAY" value={gameQuery} disabled={busy} onChange={e=>queryGames(e.target.value)}/></label>
 {catalog&&<ProductPicker items={matchesQuery} current={selectedEntry} disabled={busy} choose={changeProduct}
 status={g=>g.code===robloxCode?(roblox?.length?'แอดมินเติมหลังชำระ':'รอตั้งราคา'):isGameCard(g.id)&&!g.items.length?'ยังไม่เปิดขาย':feedError?'ข้อมูลสำรอง':isPaused(g.code)?'ร้านพักขาย':accepts(g)&&isLive&&salesOpen?'พร้อมขาย':!g.items.some(x=>x.active)?'wePAY ปิดขาย':'ดูราคา'}/>}
 {catalog&&!selectedEntry&&<p role="status">ไม่พบเกมที่ค้นหา</p>}
 {selectedEntry&&<IconEditor key={selectedEntry.code} entry={selectedEntry} custom={!!icons[selectedEntry.code]} update={version=>{
  iconRevision.current++;
  setIcons(previous=>({...previous,[selectedEntry.code]:version}));
 }}/>}
 {selectedEntry&&!isGameCard(selectedEntry.id)&&<IdGuide key={'guide-'+selectedEntry.code} code={selectedEntry.code} id={selectedEntry.id} save={async draft=>(await request('',{action:'save_guide',code:selectedEntry.code,...draft})).guide}/>}
 {selectedEntry?.code===robloxCode?<button className="btn soft wide" onClick={()=>setPane(6)}>ตั้งราคา Roblox</button>:selectedEntry&&isGameCard(selectedEntry.id)&&!selectedEntry.items.length?<p className="note">ยังไม่มีแพ็กเกจจากระบบร้าน · ยังไม่เปิดขาย</p>:selectedEntry&&<section className="partner"  style={{minWidth:0,overflowWrap:'anywhere'}}>
 <b>{selectedEntry.name} · {selectedEntry.code}</b>
 <p>แพ็กเกจ wePAY {selectedEntry.items.length} รายการ · ให้บริการ {selectedEntry.items.filter(x=>x.active).length} รายการ</p>
 {selectedEntry.servers.length>0&&<details><summary>เซิร์ฟเวอร์ ({selectedEntry.servers.length})</summary><p>{selectedEntry.servers.join(' · ')}</p></details>}
 <p>{isPaused(selectedEntry.code)?'ร้านพักขายเกมนี้':!selectedEntry.items.some(x=>x.active)?'รอ wePAY เปิดแพ็กเกจที่มีราคา':!canEdit(selectedEntry)?'รอตรวจสอบรูปแบบไอดีและเซิร์ฟเวอร์':feedError?'กำลังเชื่อมต่อ wePAY ใหม่':'ราคาและสถานะตาม wePAY'}</p>
 {selectedEntry.original&&<button type="button" className="btn soft wide" disabled={busy} onClick={()=>saveSettings(selectedEntry.code)}>{isPaused(selectedEntry.code)?'กลับไปขายตาม wePAY':'พักขายเกมนี้'}</button>}
 <details key={selectedEntry.code} open><summary>ราคาและสถานะจาก wePAY</summary><div style={{maxHeight:300,overflowY:'auto'}}>
 {selectedEntry.items.map((x,i)=><div className="row" key={i} style={{borderBottom:'1px solid #dbeae6',padding:'9px 0',gap:12}}><div style={{minWidth:0}}>{packLabel(x.title||selectedEntry.name)}<br/><small>{!x.active?'งดให้บริการ':!x.reviewed?'รอตรวจสอบแพ็กเกจ':x.index>=0?'ราคาขาย '+money(x.price):'ยังไม่เปิดขาย'}</small></div><b style={{whiteSpace:'nowrap'}}>{money(x.index>=0?x.price:x.amount)}</b></div>)}
 {!selectedEntry.items.length&&<p>ไม่มีแพ็กเกจจาก wePAY</p>}</div></details></section>}
 </>}
 {pane===8&&<TickerEditor/>}
 {pane===7&&(layout&&defaultGames.length?<LayoutEditor items={defaultGames} layout={layout} save={async draft=>{
  const {layout:next}=await request('',{action:'shop_layout',...draft});
  iconRevision.current++;setLayout(next);return next;
 }}/>:<p>กำลังโหลดข้อมูลหน้าร้าน…</p>)}
 {pane===6&&<IdGuide key="roblox-guide" code={robloxCode} id={feedId(robloxCode)} save={async draft=>(await request('',{action:'save_guide',code:robloxCode,...draft})).guide}/>}
 {pane===6&&(roblox?<RobloxPrices initialRows={roblox} onSave={packs=>{iconRevision.current++;setRoblox(packs)}}/>:<p>กำลังโหลดราคา Roblox…</p>)}
 {pane===5&&<section className="partner"> <label>LINE OA ID<input value={newLine} onChange={e=>L(e.target.value)} placeholder="@999zgyar"/></label><button type="button" className="btn soft wide" disabled={busy} onClick={()=>saveSettings()}>บันทึก LINE OA</button></section>}
 {saved&&<p className="note"><CircleCheck/>บันทึกการตั้งค่าแล้ว</p>}
 </div></div></>}











 {error&&<p className="error" role="alert">{error}</p>}
 </Dialog>}
 {member&&<MemberModal initialStep={member} staff={pageArea==='admin'} onDismiss={dismiss} onSuccess={complete}/>} 
 </IconVersions.Provider>
}
type BankInfo={accountNumber:string,accountNameTH:string,qr:string};
function BankCard({data}:{data:BankInfo}){
 const [copy,setCopy]=useState('คัดลอกเลขบัญชี');
 return <div style={{background:'white',border:'1px solid #cce7de',borderRadius:16,padding:16,display:'grid',gap:8,textAlign:'center',overflowWrap:'anywhere'}}>
 <b style={{color:'#007854'}}>ธนาคารกสิกรไทย (KBank)</b>
 <strong style={{fontSize:24,letterSpacing:1,userSelect:'all'}}>{data.accountNumber}</strong>
 <div>ชื่อบัญชี {data.accountNameTH}</div>
 <button type="button" className="btn soft wide" onClick={async()=>{try{await navigator.clipboard.writeText(data.accountNumber);setCopy('คัดลอกแล้ว')}catch{setCopy('แตะค้างที่เลขบัญชีเพื่อคัดลอก')}}}><Copy size={16}/>{copy}</button>
 {data.qr&&<><b>หรือสแกน QR เพื่อชำระเงิน</b><img alt="QR รับเงินของร้าน" src={data.qr} style={{width:'100%',maxWidth:320,height:'auto',margin:'auto',objectFit:'contain'}}/><a className="btn soft wide" href={data.qr} download="BEKA-Payment.jpg">บันทึกรูป QR</a></>}
 </div>
}
async function resizeQR(f:File){
 if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>8388608)throw Error('ใช้รูป JPG, PNG หรือ WebP ไม่เกิน 8 MB');
 const img=await createImageBitmap(f);
 try{
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw Error('อ่านรูปไม่ได้');
 for(const edge of [1080,900,720,560]){
 const ratio=Math.min(1,edge/Math.max(img.width,img.height));canvas.width=Math.round(img.width*ratio);canvas.height=Math.round(img.height*ratio);
 ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
 const qr=canvas.toDataURL('image/jpeg',.92);if(qr.length<=170000)return qr;
 }
 throw Error('กรุณาตัดรูปให้เหลือเฉพาะ QR และขอบสีขาว');
 }finally{img.close()}
}
function PaymentSetup(){
 const [data,setData]=useState<BankInfo|null>(null),[note,setNote]=useState('กำลังโหลดข้อมูล…'),[busy,setBusy]=useState(false),[confirming,confirm]=useState(false);
 useEffect(()=>{request('',{action:'payment_read'}).then(r=>{setData(r.payment);setNote('')}).catch(e=>setNote(e.message))},[]);
 function change(d:BankInfo){setData(d);confirm(false);setNote('')}
 return <section className="partner">
 {data&&<div style={{display:'grid',gap:12,paddingTop:12}}>
 <b>ธนาคารกสิกรไทย</b><label>เลขบัญชี 10 หลัก<input disabled={busy} inputMode="numeric" maxLength={10} value={data.accountNumber} onChange={e=>change({...data,accountNumber:e.target.value.replace(/\D/g,''),qr:''})}/></label>
 <label>ชื่อบัญชีภาษาไทย<input disabled={busy} maxLength={100} value={data.accountNameTH} onChange={e=>change({...data,accountNameTH:e.target.value})}/></label>
 <label>QR รับเงินแบบไม่ระบุยอด<input disabled={busy} type="file" accept="image/png,image/jpeg,image/webp" onChange={async e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';if(!f)return;setBusy(true);confirm(false);try{change({...data,qr:await resizeQR(f)})}catch{setNote('อ่านรูปไม่ได้ กรุณาเลือกรูป QR ที่ชัดเจน ไม่เกิน 8 MB')}finally{setBusy(false)}}}/></label>
 {data.qr?<button type="button" disabled={busy} className="danger" onClick={()=>change({...data,qr:''})}>ลบรูป QR</button>:<p>ยังไม่มี QR ลูกค้าสามารถโอนด้วยเลขบัญชีได้</p>}
 <b>ตัวอย่างหน้าชำระเงิน</b><BankCard key={data.accountNumber} data={data}/>
 <p>ข้อมูลนี้ใช้กับออเดอร์ใหม่และการตรวจสลิปเท่านั้น หากมี QR ให้ลองสแกนดูชื่อผู้รับและตรวจว่าตรงกับบัญชีนี้ก่อนบันทึก</p>
 {confirming&&<p role="alert">ยืนยันให้ลูกค้าโอนเข้าบัญชี {data.accountNumber} ชื่อ {data.accountNameTH} ใช่ไหม?</p>}
 <button type="button" disabled={busy||data.accountNumber.length!==10||data.accountNameTH.trim().length<3} className="btn primary wide" onClick={async()=>{if(!confirming){confirm(true);setNote('');return}setBusy(true);try{const r=await request('',{action:'payment_save',...data});setData(r.payment);setNote('บันทึกแล้ว · ใช้กับออเดอร์ใหม่')}catch(e){setNote((e as Error).message)}finally{setBusy(false);confirm(false)}}}>{confirming?'ยืนยันบัญชีรับเงิน':'บันทึกข้อมูลชำระเงิน'}</button>
 {confirming&&<button type="button" disabled={busy} onClick={()=>confirm(false)}>กลับไปแก้ไข</button>}
 </div>}
 <p role="status">{note}</p></section>
}
function CardDelivery({id}:{id:string}){
 const [refs,setRefs]=useState<string[]>([]),[loading,setLoading]=useState(false),[error,setError]=useState('');
 useEffect(()=>{if(!refs.length)return;const hide=()=>setRefs([]);const timer=setTimeout(hide,60000);document.addEventListener('visibilitychange',hide);return()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',hide)}},[refs]);
 async function reveal(){setLoading(true);setError('');try{const data=await request('',{action:'card_reveal',id});if(!data.cardRefs?.some(Boolean))throw Error();setRefs(data.cardRefs)}catch{setError('ยังเปิดรหัสไม่ได้ กรุณาตรวจบัญชีผู้ซื้อและลองใหม่ หากยังไม่ได้ให้แจ้งเลขออเดอร์กับร้าน')}finally{setLoading(false)}}
 return <section className="note"><h3>รหัสบัตรของฉัน</h3><p>เก็บรหัสไว้เป็นความลับ ระบบจะซ่อนรหัสหลังเปิด 1 นาที</p>
 {refs.map((value,i)=>value&&<p key={i} style={{overflowWrap:'anywhere'}}>Ref. {i+1} · <b>{value}</b></p>)}
 {error&&<p role="alert">{error}</p>}<button type="button" className="btn primary wide" disabled={loading} onClick={()=>refs.length?setRefs([]):void reveal()}>{loading?'กำลังตรวจสอบ…':refs.length?'ซ่อนรหัส':'เปิดดูรหัสบัตร'}</button></section>
}
function SlipReceipt({id,staff,amount,manual,paid}:{id:string,staff:boolean,amount:number,manual:boolean,paid:()=>void}){
 const [bank,setBank]=useState<BankInfo|null>(null),[until,setUntil]=useState(0);

 const [text,setText]=useState("กำลังตรวจสถานะ…");
 const [open,setOpen]=useState(false);
 const [busy,setBusy]=useState(false);
 useEffect(()=>{if(!until||!open)return;const timer=setTimeout(()=>{setOpen(false);setText('หมดเวลาชำระเงิน กรุณาอย่าโอน หากโอนแล้วให้แจ้งร้าน')},Math.max(0,until-Date.now()));return()=>clearTimeout(timer)},[until,open]);
 const url="/api/shop?slip="+encodeURIComponent(id);
 useEffect(()=>{let active=true;fetch(url,{cache:"no-store"}).then(r=>r.json()).then(x=>{if(active){if(x.verified&&x.manual)paid();setText(x.verified?"ตรวจสลิปผ่านแล้ว · ติดตามผลในรายการของฉัน":x.error||(x.expired?"หมดเวลาแนบสลิป กรุณาติดต่อร้าน":"ยังไม่ยืนยันการชำระเงิน"));setBank(x.payment||null);setUntil(x.expiresAt||0);setOpen(!staff&&!!x.payment&&!x.error&&!x.expired&&!x.verified)}}).catch(()=>{if(active)setText("ตรวจสถานะไม่ได้ กรุณาติดต่อร้าน")});return()=>{active=false}},[url,staff]);
 return <section className="partner"><b>ชำระเงิน</b><p role="status">{text}</p>
 {open&&bank&&<><div className="row"><b>ยอดที่ต้องโอน</b><strong style={{fontSize:22,color:'#007554'}}>{money(amount)}</strong></div><p>โอนและแนบสลิปก่อน {new Date(until).toLocaleTimeString('th-TH',{timeZone:'Asia/Bangkok'})} น. (เวลาไทย) ภายใน 30 นาทีหลังสร้างรายการ</p><BankCard data={bank}/><p>ตรวจชื่อผู้รับและยอดก่อนโอน หากโอนแล้วอย่าโอนซ้ำ</p><b>แนบสลิปเพื่อตรวจด้วย Slip2Go</b><p>JPG หรือ PNG ไม่เกิน 4 MB · {manual?'เมื่อตรวจผ่าน ระบบจะส่งให้แอดมินเติม Robux':'เมื่อตรวจผ่าน ระบบจะดำเนินรายการอัตโนมัติ'}</p>
 <input aria-label="แนบสลิป JPG หรือ PNG" type="file" accept="image/png,image/jpeg" disabled={busy} onChange={async e=>{
 const f=e.currentTarget.files?.[0];e.currentTarget.value="";if(!f)return;
 if(f.size>4194304){setText("รูปต้องไม่เกิน 4 MB");return}
 const data=new FormData();data.append("file",f);setBusy(true);setText("กำลังตรวจสลิป…");
 try{const res=await fetch(url,{method:"POST",body:data});const x=await res.json();setText(x.verified?(x.review?"ตรวจสลิปผ่านแล้ว กรุณาติดต่อร้านเพื่อตรวจสถานะ ห้ามโอนซ้ำ":"ตรวจสลิปผ่านแล้ว ติดตามผลได้ในรายการของฉัน"):x.error||"กรุณาติดต่อร้าน ห้ามโอนซ้ำ");if(x.verified){setOpen(false);if(x.manual)paid()}}
 catch{setText("กรุณาติดต่อร้าน ห้ามโอนซ้ำ")}finally{setBusy(false)}
 }}/></>}</section>
}

type MemberStep='login'|'signup'|'verify';
function MemberModal({initialStep,staff,onDismiss,onSuccess}:{initialStep:MemberStep,staff:boolean,onDismiss:()=>void,onSuccess:()=>Promise<void>}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [step,setStep]=useState(initialStep),[email,setEmail]=useState('');
 const [message,setMessage]=useState(''),[bad,setBad]=useState(false),[busy,setBusy]=useState(false),[visible,reveal]=useState(false),[confirmVisible,showConfirm]=useState(false);
 const signing=step==='signup',verify=step==='verify';
 const title=staff?'เข้าสู่ระบบหลังร้าน':verify?'ยืนยันอีเมล':'สมาชิก BEKA SHOP';
 const path=verify?'/verify-email':signing?'/signup':staff?'/login?return_to=/admin':'/login';
 useEffect(()=>{
  const el=dialog.current!,old=document.body.style.overflow;
  const previous=document.activeElement as HTMLElement|null;
  el.showModal();document.body.style.overflow='hidden';
  return()=>{el.close();document.body.style.overflow=old;previous?.focus({preventScroll:true})};
 },[]);
 useEffect(()=>{const el=dialog.current!;el.scrollTop=0;el.querySelector<HTMLElement>(verify&&email?'input[name=otp]':'h2')?.focus({preventScroll:true})},[step]);
 function change(s:MemberStep){setStep(s);setMessage('');setBad(false);reveal(false);showConfirm(false)}
 function alertUser(s:string){setBad(true);setMessage(s)}
 async function send(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy)return;
  const form=e.currentTarget;
  const mode=(e.nativeEvent as SubmitEvent).submitter?.getAttribute('value')||step;
  const fields=new URLSearchParams();
  for(const [k,v] of new FormData(form))fields.set(k,String(v));
  fields.set('mode',mode);fields.set('email',email.trim());
  if(signing&&fields.get('password')!==fields.get('confirm'))return alertUser('รหัสผ่านทั้งสองช่องไม่ตรงกัน');
  if(mode==='resend'&&!(form.elements.namedItem('email') as HTMLInputElement).reportValidity())return;
  setBusy(true);setMessage('');setBad(false);
  try{
   const res=await fetch(path,{method:'POST',credentials:'same-origin',mode:'same-origin',headers:{Accept:'application/json','X-Beka-Modal':'1'},body:fields,cache:'no-store',signal:AbortSignal.timeout(20000)});
   if(res.redirected&&res.ok&&['/account','/admin'].includes(new URL(res.url).pathname)){await onSuccess();return}
   if(!res.headers.get('content-type')?.includes('application/json')){
    const doc=new DOMParser().parseFromString(await res.text(),'text/html');
    const status=doc.querySelector('[role=status]')?.textContent;
    if(!status)throw Error();
    if(doc.querySelector('form[action="/verify-email"]')&&!verify)change('verify');
    else if(doc.querySelector('form[action^="/login"]')&&step!=='login')change('login');
    setMessage(status);setBad(!res.ok);return;
   }
   const result=await res.json();
   if(result.signed&&res.ok){await onSuccess();return}
   if(result.step&&result.step!==step&&['login','signup','verify'].includes(result.step))change(result.step);
   if(verify)(form.elements.namedItem('otp') as HTMLInputElement).value='';
   setMessage((res.status===503&&signing&&result.message==='ระบบยืนยันตัวตนไม่พร้อม กรุณาติดต่อร้าน'?'ระบบส่งรหัสยืนยันไม่พร้อม กรุณาติดต่อร้านทาง LINE หากมีบัญชีแล้ว ให้เลือกเข้าสู่ระบบ':result.message)||'กรุณาตรวจสอบข้อมูลแล้วลองใหม่');setBad(!res.ok);
  }catch{alertUser('ยังยืนยันผลไม่ได้ กรุณาตรวจอีเมลหรือเข้าสู่ระบบอีกครั้ง')}
  finally{setBusy(false)}
 }
 return <dialog ref={dialog} className="beka-auth" aria-labelledby="beka-title" onCancel={e=>{e.preventDefault();if(!busy)onDismiss()}} onClick={e=>{if(!busy&&e.target===e.currentTarget)onDismiss()}}>
  <style>{authCSS}</style>
  <section className="ba-card">
   <button type="button" className="ba-close" aria-label="ปิดหน้าต่างสมาชิก" onClick={onDismiss} disabled={busy}><X size={21}/></button>
   <img className="ba-pup" src="/pup.webp" alt=""/>
   <h2 id="beka-title" tabIndex={-1}>{title}</h2>
   {verify?<p className="ba-hint">กรอกรหัส 6 หลักที่ส่งไปยังอีเมลของคุณ</p>:!staff&&<div className="ba-toggle" role="group" aria-label="บัญชีสมาชิก">
   <button type="button" disabled={busy} aria-pressed={!signing} onClick={()=>change('login')}>เข้าสู่ระบบ</button>
   <button type="button" disabled={busy} aria-pressed={signing} onClick={()=>change('signup')}>สมัครสมาชิก</button></div>}
   <form key={step} onSubmit={send} action={path} method="post" aria-busy={busy}>
    <label htmlFor="ba-email">อีเมล</label><input id="ba-email" name="email" type="email" placeholder="name@example.com" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} readOnly={busy} required maxLength={254}/>
    {verify?<><label htmlFor="ba-code">รหัสยืนยัน 6 หลัก</label><input id="ba-code" name="otp" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} placeholder="000000" readOnly={busy} required/></>:<>
     <label htmlFor="ba-pass">รหัสผ่าน</label><div className="ba-password"><input id="ba-pass" name="password" type={visible?'text':'password'} autoComplete={signing?'new-password':'current-password'} placeholder={signing?'อย่างน้อย 10 ตัวอักษร':'กรอกรหัสผ่าน'} minLength={signing?10:1} maxLength={128} readOnly={busy} required/>
     <button type="button" aria-controls="ba-pass" aria-label={visible?'ซ่อนรหัสผ่าน':'แสดงรหัสผ่าน'} aria-pressed={visible} onClick={()=>reveal(!visible)}>{visible?<EyeOff size={19}/>:<Eye size={19}/>}</button></div>
     {signing&&<><label htmlFor="ba-confirm">ยืนยันรหัสผ่าน</label><div className="ba-password"><input id="ba-confirm" name="confirm" type={confirmVisible?'text':'password'} autoComplete="new-password" placeholder="กรอกรหัสผ่านอีกครั้ง" minLength={10} maxLength={128} readOnly={busy} required/><button type="button" aria-controls="ba-confirm" aria-label={confirmVisible?'ซ่อนรหัสผ่านยืนยัน':'แสดงรหัสผ่านยืนยัน'} aria-pressed={confirmVisible} onClick={()=>showConfirm(!confirmVisible)}>{confirmVisible?<EyeOff size={19}/>:<Eye size={19}/>}</button></div></>}
    </>}
    {message&&<p className={bad?'ba-error':'ba-notice'} role={bad?'alert':'status'}>{message}</p>}
    <button className="ba-submit" disabled={busy} name="mode" value={step} type="submit">{busy?'กำลังดำเนินการ…':verify?'ยืนยันการสมัคร':signing?'สมัครและรับรหัสทางอีเมล':staff?'เข้าสู่ระบบแอดมิน':'เข้าสู่ระบบ'}</button>
    {verify&&<button type="submit" name="mode" value="resend" formNoValidate disabled={busy} className="ba-link">ส่งรหัสใหม่</button>}
   </form>
   {!staff&&<button className="ba-link" disabled={busy} onClick={()=>change(verify?'login':'verify')}>{verify?'กลับไปเข้าสู่ระบบ':'มีรหัสยืนยันแล้ว หรือขอรหัสใหม่'}</button>}
  </section>
 </dialog>
}

const authCSS=`
dialog.beka-auth{position:fixed;inset:0;margin:auto;padding:0;width:min(428px,calc(100vw - 28px));max-width:none;max-height:calc(100dvh - 28px);overflow:auto;overscroll-behavior:contain;background:white;color:#103e37;border:0;border-radius:26px;box-shadow:0 24px 85px #062e304d;scrollbar-width:thin}
dialog.beka-auth::backdrop{background:rgba(7,35,34,.52);backdrop-filter:blur(5px)}
.beka-auth .ba-card{padding:22px 30px 19px;position:relative;background:linear-gradient(180deg,#eafaf3,white 155px);text-align:center;line-height:1.45}
.beka-auth .ba-pup{display:block;object-fit:contain;width:78px;height:78px;margin:0 auto 5px}
.beka-auth h2{font-size:24px;font-weight:750;color:#103e37;margin:0 0 16px;outline:0}
.beka-auth button{font:inherit;cursor:pointer;background:transparent;color:inherit;border:0;border-radius:12px;padding:0;display:flex;align-items:center;justify-content:center}
.beka-auth button:disabled{opacity:.62;cursor:wait}
.beka-auth .ba-close{position:absolute;right:14px;top:14px;background:#ffffffde;width:38px;height:38px;box-shadow:0 2px 10px #15473d12}
.beka-auth .ba-close:hover{background:#d9f3e8}
.beka-auth .ba-toggle{display:grid;grid-template-columns:1fr 1fr;padding:4px;border-radius:15px;background:#edf6f3;margin-bottom:16px}
.beka-auth .ba-toggle button{font-weight:600;color:#44655e;font-size:15px;min-height:40px}
.beka-auth .ba-toggle [aria-pressed=true]{background:white;color:#007655;box-shadow:0 2px 7px #15473d1a}
.beka-auth form{display:block;text-align:left;margin:0;padding:0}
.beka-auth label{display:block;font-size:14px;font-weight:600;color:#174037;margin:13px 0 5px}
.beka-auth input{box-sizing:border-box;display:block;width:100%;height:47px;margin:0;border:1px solid #cbded7;border-radius:12px;background:white;padding:0 13px;color:#113c35;font:inherit;font-size:16px;outline:none}
.beka-auth input::placeholder{color:#758d85;font-size:14px}
.beka-auth input:focus,.beka-auth button:focus-visible{border-color:#00835e;box-shadow:0 0 0 3px #00835e25;outline:1px solid #00835e}
.beka-auth .ba-password{position:relative}.beka-auth .ba-password input{padding-right:48px}.beka-auth .ba-password button{position:absolute;right:2px;top:2px;width:43px;height:43px;color:#40665c}
.beka-auth #ba-code{text-align:center;letter-spacing:.42em;font-size:22px;font-weight:600}
.beka-auth .ba-submit{width:100%;min-height:49px;margin:20px 0 5px;background:#00855f;color:white;font-size:16px;font-weight:650}
.beka-auth .ba-submit:hover{background:#006f50}.beka-auth .ba-link{display:flex;width:100%;min-height:40px;color:#067457;font-weight:500;font-size:14px;margin:0}.beka-auth .ba-link:hover{text-decoration:underline}
.beka-auth p{margin:12px 0 0;font-size:14px}.beka-auth .ba-error,.beka-auth .ba-notice{padding:10px 12px;background:#e4f7ef;color:#006048;border-radius:10px}.beka-auth .ba-error{background:#fff1ee;color:#9b2b16}
@media(max-width:480px),(max-height:700px){.beka-auth .ba-card{padding:16px 20px 12px}.beka-auth .ba-pup{width:58px;height:58px}.beka-auth h2{font-size:22px;margin-bottom:12px}.beka-auth .ba-toggle{margin-bottom:12px}.beka-auth label{margin-top:10px}.beka-auth .ba-submit{margin-top:16px}}
`;

type TickerConfig={count:number,speed:number,gap:number,mode:'auto'|'mixed'|'featured'|'off',names:string[]};
const defaultTicker:TickerConfig={count:5,speed:55,gap:8,mode:'auto',names:[]};
function TickerEditor(){
 const [config,setConfig]=useState<TickerConfig|null>(null),[text,setText]=useState(''),[saving,setSaving]=useState(false),[message,setMessage]=useState(''),[retry,setRetry]=useState(0);
 useEffect(()=>{let alive=true;
  request('',{action:'read_sales_ticker'}).then(({ticker})=>{if(alive&&ticker){setConfig(ticker);setText(ticker.names.join('\n'));setMessage('')}}).catch(()=>{if(alive)setMessage('โหลดการตั้งค่าไม่สำเร็จ')});
  return ()=>{alive=false};
 },[retry]);
 if(!config)return <p>{message||'กำลังโหลดการตั้งค่า…'} {message&&<button className="btn soft" onClick={()=>{setMessage('');setRetry(n=>n+1)}}>ลองอีกครั้ง</button>}</p>;
 const names=Array.from(new Set(text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)));
 const manual=config.mode==='mixed'||config.mode==='featured';
 const issue=names.length>20||names.some(n=>n.length>80||/[<>]/.test(n))?'ใส่ได้ 20 รายการ ชื่อละไม่เกิน 80 ตัวอักษร ห้ามใช้เครื่องหมาย < >':manual&&!names.length?'กรอกชื่อสินค้าอย่างน้อย 1 รายการ':'';
 function change(value:Partial<TickerConfig>){setMessage('');setConfig(old=>old?{...old,...value}:old)}
 async function save(){
  if(!config||saving||issue)return;
  setSaving(true);setMessage('');
  try{const {ticker}=await request('',{action:'save_sales_ticker',ticker:{...config,names}});
   if(!ticker)throw Error('ยังไม่ได้บันทึก');setConfig(ticker);setText(ticker.names.join('\n'));setMessage('บันทึกแล้ว · หน้าร้านจะอัปเดตภายใน 1 นาที');
  }catch(e){setMessage(e instanceof Error?e.message:'บันทึกไม่สำเร็จ')}finally{setSaving(false)}
 }
 return <fieldset disabled={saving} className="saleEditor">
  <label>การแสดงผล<select value={config.mode} onChange={e=>change({mode:e.target.value as TickerConfig['mode']})}>
   <option value="auto">ยอดขายจริงอัตโนมัติ</option><option value="mixed">ยอดขายจริง + สินค้าที่กรอกเอง</option><option value="featured">สินค้าที่กรอกเองเท่านั้น</option><option value="off">ซ่อนแถบ</option>
  </select></label>
  <label>สินค้าที่กรอกเอง · {names.length}/20 รายการ<textarea rows={5} placeholder={'ตัวอย่าง Roblox 80 Robux\nบัตรเงินสด 100 บาท'} value={text} onChange={e=>{setText(e.target.value);change(!e.target.value.trim()&&config.mode==='mixed'?{mode:'auto'}:config.mode==='auto'&&e.target.value.trim()?{mode:'mixed'}:{})}}/></label>
  <small>กรอกชื่อสินค้าบรรทัดละรายการ โดยไม่ใส่ข้อมูลลูกค้า ข้อความนี้แสดงต่อสาธารณะพร้อมป้าย “แนะนำ” ส่วน “สำเร็จ” มาจากยอดขายจริงเท่านั้น</small>
  {([['count','ยอดขายจริงล่าสุด',1,20,'รายการ'],['speed','ความเร็ว',20,120,'พิกเซล/วินาที'],['gap','ระยะห่าง',2,24,'พิกเซล']] as const).map(([key,label,min,max,unit])=><label key={key}>{label} · {config[key]} {unit}<input type="range" min={min} max={max} value={config[key]} onChange={e=>change({[key]:Number(e.target.value)})}/></label>)}
  <button type="button" className="btn primary wide" disabled={!!issue||saving} onClick={save}>{saving?'กำลังบันทึก…':'บันทึกการตั้งค่า'}</button>
  <div role="status">{issue||message}</div>
 </fieldset>
}
type RecentPurchase={game:number,pack:string,buyer:string};
function RecentSales({products}:{products:ShopProduct[]}){
 const [sales,setSales]=useState<RecentPurchase[]>([]),[config,setConfig]=useState(defaultTicker);
 useEffect(()=>{
  let stopped=false, pending:AbortController|undefined;
  async function refresh(){
   if(stopped||document.hidden||pending)return;
   const controller=new AbortController();
   pending=controller;
   const timeout=setTimeout(()=>controller.abort(),10000);
   try{
    const response=await fetch('/api/shop?recentSales=1',{credentials:'omit',signal:controller.signal});
    if(!response.ok)throw Error();
    const data=await response.json() as {saleDetails?:RecentPurchase[],ticker?:TickerConfig};
    if(!stopped)setConfig(data.ticker||defaultTicker);
    if(!stopped)setSales(Array.isArray(data.saleDetails)?data.saleDetails.filter(s=>Number.isSafeInteger(s.game)&&typeof s.pack==='string'&&typeof s.buyer==='string'&&/^@[a-zA-Z0-9_ก-ฮ]{0,2}\*{3}$/.test(s.buyer)).slice(0,20):[]);
   }catch{if(!stopped){setSales([]);setConfig(defaultTicker)}}
   finally{clearTimeout(timeout);pending=undefined}
  }
  void refresh();
  const interval=setInterval(refresh,60000);
  document.addEventListener('visibilitychange',refresh);
  return ()=>{stopped=true;clearInterval(interval);pending?.abort();document.removeEventListener('visibilitychange',refresh)};
 },[]);
 const items=sales.flatMap(({game:id,pack,buyer})=>{
  const roblox=id===robloxUsernameId;
  const match=products.find(p=>roblox?p.code===robloxCode:p.id===id);
  const base=games.find(g=>g.id===id);
  const title=roblox?'Roblox':(match?.name||base?.name);
  if(!title)return [];
  const label=pack.trim().replace(/\s+/g,' ');
  const name=!label?title:label.toLowerCase().startsWith(title.toLowerCase()+' ')?label:title+' '+label;
  return [{id:match?.id??(roblox?feedId(robloxCode):id),name,code:match?.code||(roblox?robloxCode:service(id)?.code||''),buyer}];
 });
 const featured=config.names.map(name=>{const p=products.find(p=>normal(p.name)===normal(name));return {name,id:p?.id,code:p?.code,buyer:'',featured:true}});
 const cards=Array.from({length:Math.max(items.length,featured.length)},(_,i)=>[
  ...(items[i]?[{...items[i],featured:false}]:[]),...(featured[i]?[featured[i]]:[])
 ]).flat();
 const first=useRef<HTMLOListElement>(null);
 const [distance,setDistance]=useState(0);
 const visible=!!cards.length;
 useEffect(()=>{
  const group=first.current,box=group?.parentElement;
  if(!group||!box)return;
  const measure=()=>{const width=group.getBoundingClientRect().width;setDistance(width)};
  const observer=new ResizeObserver(measure);observer.observe(group);observer.observe(box);measure();return ()=>observer.disconnect();
 },[visible]);
 if(!visible)return null;
 const label=config.mode==='featured'?'สินค้าแนะนำ':config.mode==='mixed'?'ยอดขายและสินค้าแนะนำ':'รายการสั่งซื้อล่าสุด';
 return <section className="bekaRecent" aria-label={label}>
  <div className="wrap saleBar">
   <h2><ReceiptText size={17} aria-hidden/><span>{label}</span></h2>
   <div className="saleWindow">
    <ol ref={first} className="saleTrack" style={{gap:config.gap,animationDuration:distance/config.speed+'s',animationDelay:-distance/(2*config.speed)+'s'}}>
     {cards.map((item,i)=><li key={i+'-'+item.name}>
      {item.id!==undefined?<GameIcon id={item.id} code={item.code||''}/>:<Gamepad2 size={20} aria-hidden/>}<div className="saleText"><b>{item.name}</b>{item.buyer&&<small dir="ltr">{item.buyer}</small>}</div>
      {item.featured?<span style={{color:'#ffe59b'}}>แนะนำ</span>:<span><CircleCheck size={14} aria-hidden/>สำเร็จ</span>}
     </li>)}
    </ol>
   </div>
  </div>
 </section>
}

const navigationStyles=`
.bekaRecent{background:linear-gradient(105deg,#004739,#006653);color:white}
.bekaRecent .saleBar,.bekaRecent h2,.bekaRecent ol,.bekaRecent li,.bekaRecent li span{display:flex;align-items:center}
.bekaRecent .saleBar{height:50px;gap:12px}
.bekaRecent h2{color:white;font-size:14px;line-height:1.2;gap:7px;flex:none;margin:0;white-space:nowrap}
.bekaRecent h2 svg{color:#92ffd6}
.bekaRecent .saleWindow{min-width:0;flex:1;display:flex;overflow:hidden;mask-image:linear-gradient(90deg,transparent,#000 15px,#000 calc(100% - 15px),transparent)}
.bekaRecent ol{flex:none;width:max-content;padding:0;margin:0;list-style:none}
.bekaRecent li{flex:none;gap:8px;margin:0 18px;padding:4px 11px 4px 4px;background:#ffffff16;border:1px solid #ffffff33;border-radius:24px;font-size:14px;white-space:nowrap}
.bekaRecent li img{width:26px;height:26px;border-radius:50%;object-fit:cover}
.bekaRecent li b{max-width:240px;overflow:hidden;text-overflow:ellipsis;color:white}
.bekaRecent li span{color:#a4ffda;gap:4px;font-size:12px}
@keyframes bekaSlide{from{transform:translateX(0)}to{transform:translateX(-100%)}}
@media(max-width:650px){.bekaRecent .saleBar{gap:5px;height:46px;width:96%;padding:0}.bekaRecent h2{font-size:12px}.bekaRecent h2 svg{display:none}.bekaRecent li{font-size:12px;margin:0 10px;gap:5px}.bekaRecent li b{max-width:36vw}.bekaRecent li img{width:22px;height:22px}}
@media(max-width:430px){.bekaRecent h2{white-space:normal;width:62px;text-align:center;text-wrap:balance}.bekaRecent li b{max-width:calc(96vw - 230px)}}
@media(prefers-reduced-motion:reduce){.bekaRecent ol{animation:none}.bekaRecent .saleWindow{overflow-x:auto}}

.bekaRecent .saleWindow ol.saleTrack{padding-left:100%;animation:bekaSlide linear infinite}
@media(prefers-reduced-motion:reduce){.bekaRecent .saleWindow ol.saleTrack{animation:none;padding-left:14px;padding-right:14px}}
.saleEditor{border:1px solid #d4e8df;border-radius:16px;background:white;color:#144f42;display:grid;gap:14px;padding:16px;min-width:0;margin:0}
.saleEditor label{display:grid;gap:6px;font-weight:700;font-size:15px}
.saleEditor textarea,.saleEditor select{box-sizing:border-box;max-width:100%;min-width:0;width:100%;background:white;color:#163c35;border:1px solid #abcfc1;border-radius:10px;padding:10px;font:inherit;font-weight:400}
.saleEditor input[type=range]{width:100%;accent-color:#008663;height:22px;padding:0}
.saleEditor small{color:#466660;line-height:1.6}
.bekaRecent .saleWindow ol{box-sizing:content-box;min-width:0;justify-content:flex-start;flex:0 0 auto}
.bekaRecent .saleWindow li{margin:0;flex:none}
.bekaRecent .saleText{display:flex;align-items:center;gap:9px}
.bekaRecent .saleText b{max-width:none;white-space:nowrap;overflow:visible}
.bekaRecent .saleText small{color:#cff6ea;font-size:13px;font-weight:500}
@media(max-width:650px){.bekaRecent .saleText{align-items:flex-start;flex-direction:column;gap:1px;line-height:1.12}.bekaRecent .saleText small{font-size:11px}.bekaRecent .saleWindow li{padding-block:3px}}

.wp-art{width:100%;aspect-ratio:1;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:6px;color:white;text-align:center;padding:14px;background-image:radial-gradient(circle at 18% 0%,#ffffff40,transparent 64%),linear-gradient(125deg,transparent 55%,#fff1 55% 68%,transparent 68%);position:relative;overflow:hidden}
.wp-art svg{opacity:.22;position:absolute;width:90%;height:90%;transform:rotate(-24deg);right:-22%;bottom:-22%}.wp-art b{font:900 clamp(26px,3.25vw,53px)/1 system-ui;letter-spacing:-1.5px}.wp-art small{font-size:clamp(12px,1vw,16px);line-height:1.2;max-width:96%;text-wrap:balance}.wp-art b,.wp-art small{position:relative;z-index:1;text-shadow:0 2px 8px #0004}
.wp-info{display:flex;gap:10px;justify-content:space-between;align-items:center;flex-wrap:wrap;font-size:14px;color:#466660;margin:0 0 14px}.wp-info strong{color:#006a51}.wp-list{display:grid;gap:9px;margin:14px 0}.wp-pack{border:1px solid #dce9e5;border-radius:13px;display:flex;align-items:center;gap:12px;justify-content:space-between;padding:12px 14px;background:white;text-align:left;color:inherit;line-height:1.45;overflow-wrap:anywhere}.wp-pack strong{white-space:nowrap;color:#007253}.wp-pack small{display:block;color:#7e4827}.wp-pack[disabled]{background:#f6f8f7;color:#566c68;cursor:default;opacity:1}.wp-pack[aria-pressed=true]{border-color:#008562;background:#effbf6}.wp-pack[disabled] strong{color:#61726f}.wp-pack:not([disabled]):hover{border-color:#008562}.wp-head{display:flex;align-items:center;gap:14px}.wp-head .wp-art,.wp-head img{width:78px;flex:none;border-radius:16px}.wp-head .wp-art small{display:none}.wp-head .wp-art b{font-size:22px}.wp-head h3{margin:0}.wp-head small{color:#47665c}.grid .caption>b{white-space:normal;overflow-wrap:anywhere;line-height:1.3;display:block}

html{scroll-padding-top:90px}

/* Keep Thai labels on one line and reserve space for the signed-out actions. */
header.shopNav .top :is(nav a,nav button,.actions>a,.actions>button){white-space:nowrap;flex-shrink:0}
header.shopNav .top :is(nav,.actions,.brand){flex-shrink:0}
header.shopNav .top .actions svg{flex-shrink:0}
@media(min-width:1051px){
 header.shopNav .top{gap:clamp(16px,calc(15vw - 149px),44px)}
 header.shopNav .top nav{gap:clamp(16px,calc(8vw - 68px),32px)}
 header.shopNav .top .actions{gap:clamp(10px,calc(5vw - 43px),20px);margin-left:auto}
 header.shopNav .top .actions .line{padding-inline:14px}
}
@media(max-width:1200px){header.shopNav .actions .line .lineDetail{display:none}}
@media(max-width:1050px){header.shopNav .top nav{display:none}header.shopNav .actions .hamburger{display:inline-flex}header.shopNav .actions{margin-left:auto}}
@media(max-width:850px){header.shopNav .actions .line{display:none}}
@media(max-width:700px){header.shopNav .actions .history{display:none}header.shopNav .actions .accountlink span{display:none}header.shopNav .actions .accountlink{padding:0;width:38px;min-height:38px;justify-content:center}header.shopNav .actions .roleLabel{display:none}}
@media(max-width:380px){header.shopNav .top .brand span{display:none}}
@media(min-width:501px) and (max-width:700px){header.shopNav .actions .accountlink[aria-haspopup] span{display:inline}header.shopNav .actions .accountlink[aria-haspopup]{width:auto;padding-inline:10px}}
header.shopNav{position:sticky;top:0;z-index:30;background:#fff}
.shopNav .roleLabel{font:700 11px/18px system-ui;border-radius:6px;background:#006d54;color:white;padding:1px 6px}
.shopNav .actions .adminlink{display:inline-flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;background:#00785d;color:white;border-radius:12px;min-height:42px;padding:0 13px}
.shopNav .adminlink:hover{background:#005c47}
.beka-auth input::-ms-reveal{display:none!important}
.beka-auth input::-ms-clear{display:none!important}
@media(max-width:1230px){.shopNav .top{gap:16px}.shopNav .actions{gap:10px}.shopNav .actions .accountlink:has(.roleLabel) span{display:none}}
@media(max-width:1100px){.shopNav .actions .adminlink span{display:none}.shopNav .actions .adminlink{width:40px;padding:0}}
@media(max-width:650px){.shopNav .actions .roleLabel{display:none}.shopNav .actions:has(.adminlink) .history{display:none}.shopNav .actions{gap:6px}.shopNav .top{gap:5px}.shopNav .actions .adminlink{width:35px;min-height:36px}}
@media(max-width:420px){.shopNav .top:has(.adminlink) .brand span{display:none}}
header.shopNav .top .actions .accountlink:has(.profileName){width:auto;gap:6px;padding:6px 10px}
header.shopNav .top .actions .accountlink .profileName{display:block;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;max-width:clamp(70px,9vw,145px)}
@media(min-width:1051px) and (max-width:1280px){header.shopNav .top:has(.profileName) nav{display:none}header.shopNav .top:has(.profileName) .hamburger{display:inline-flex}}
@media(max-width:700px){header.shopNav .top .actions .accountlink:has(.profileName){padding:4px 7px}header.shopNav .top .actions .accountlink .profileName{max-width:19vw}}
@media(max-width:500px){header.shopNav .top:has(.profileName) .brand span{display:none}}
`;

type PriceRow={title:string,amount:number,active:boolean,reviewed:boolean};
type FeedRow={code:string,name:string,servers:string[],items:PriceRow[]};
type FeedData={time:number,entries:FeedRow[],options?:Options,stale?:boolean};
const types:Record<string,string>={MOBA:'LOL WILDRIFT HOKINGS','FPS':'RAINBOW6 DELTAFORCE GRN-DTF VALORANT-D BLOODSTRK UNDAWN OVERWATCH2 MARVEL-RV SAUSAGE','กลยุทธ์':'TFTACTICS MAGICCHESS WHITEOUTSV LOR','แคชชวล':'ZEPETO BIGOLIVE LDSPACE SUPERSUS HAIKYUFH KUROKOBSR FIFA-M RCMASTER','ผจญภัย':'MONSTERHO WWM GANGSTARMC METALSLUG ANIIMO PTPLANET'};
function feedId(code:string){let id=1;for(const c of code)id=(Math.imul(id,31)+c.charCodeAt(0))>>>0;return 1000+id}
const packageTypes=['เติมปกติ','รายสัปดาห์','รายเดือน','พาสและบัตรสมาชิก','แพ็กเกจพิเศษ'];
function packageGroup(title:string){
 if(/weekly|รายสัปดาห์|\b7\s*วัน/i.test(title))return packageTypes[1];
 if(/monthly|รายเดือน|\b30\s*วัน|lunite subscription|พรแห่งดวงจันทร์|express supply pass|inter-knot membership/i.test(title))return packageTypes[2];
 if(/pass|พาส|บัตร|membership|subscription|สมาชิก|\bcard\b/i.test(title))return packageTypes[3];
 if(/bundle|แพ็ก|แพ็ค|\bpack|พิเศษ/i.test(title))return packageTypes[4];
 return packageTypes[0];
}
// Decorative artwork only. The original package title remains the accessible label.
function CurrencyIcon({title,game}:{title:string,game:string}){
 const group=packageGroup(title);
 const pass=group!==packageTypes[0]&&group!==packageTypes[4];
 const ticket=pass||/coupon|คูปอง|bonds|monochrome/i.test(title);
 const heart=/heart diamond/i.test(title);
 const berry=/berr(y|ies)/i.test(title);
 const orb=/orbs?|echoes|beads/i.test(title);
 const crystal=/shard|crystal|lunite|lattice|core/i.test(title);
 const coin=/coins?|เหรียญ|golds?|points?|platinum|tokens?|zeny|\b(uc|cp|rp|rc)\b/i.test(title);
 const mark=title.match(/\b(UC|CP|RP|RC|FC|TFT)\b/i)?.[0].toUpperCase()||(/valorant/i.test(game)?'VP':/zeny/i.test(title)?'Z':/delta/i.test(title)?'Δ':'');
 const color=pass?(group===packageTypes[1]?'#087cb5':group===packageTypes[2]?'#8443cd':'#d4840a'):
  heart||berry||/pink|oneiric/i.test(title)?'#e83781':/ruby|แดง|crimson|echoes|valorant/i.test(title+' '+game)?'#d73348':
  /lunite|lattice|orbs?|ศักดิ์สิทธิ์|zem/i.test(title)?'#7951dc':/monochrome|platinum|\bUC\b/i.test(title)?'#536780':
  /delta|FC POINTS|core/i.test(title)?'#009b80':ticket?'#da4653':coin?'#d88a09':/mobile legends|star gems|dragon crystal/i.test(title+' '+game)?'#326be1':'#009cd5';
 const star=<path fill="white" d="M16 7l2.6 5.9 6.4.6-4.8 4.3 1.5 6.2-5.7-3.3-5.7 3.3 1.5-6.2L7 13.5l6.4-.6Z"/>;
 return <svg aria-hidden="true" focusable="false" viewBox="0 0 32 32" fill={color} style={{position:'static',width:25,height:25,flex:'0 0 25px',transform:'none',display:'block',filter:'drop-shadow(0 1px 1px #14364a24)'}}>
 {ticket?<g transform="rotate(-13 16 16)"><path d="M2 6h28v7a3 3 0 0 0 0 6v7H2v-7a3 3 0 0 0 0-6Z"/><path d="M3 7h26L3 21Z" fill="#fff" opacity=".26"/><path d="M24 7v18" stroke="white" strokeDasharray="3 2"/><g transform="translate(1 3) scale(.81)">{star}</g></g>:
 heart?<><path d="M2 10l5-6h6l3 4 3-4h6l5 6-1 6-13 13L3 16Z"/><path d="M2 10l5-6h6l3 4 3-4h6l5 6-14 4Z" fill="#ff9bc7"/><path d="M7 11l9 3 9-3-9 18Z" fill="#ff659d"/><path d="M7 11l2-5h4Z" fill="white"/></>:
 berry?<><path d="M4 13Q5 5 16 8Q27 5 28 13Q26 25 16 30Q6 25 4 13"/><path d="M16 9L6 3l8 1 4-4 1 5 8-2-8 7Z" fill="#00aa74"/>{star}</>:
 coin||orb?<><circle cx="16" cy="16" r="14"/><circle cx="16" cy="16" r="11.5" stroke="#fff" strokeOpacity=".6" strokeWidth="1.7"/><path d="M4 19A13 13 0 0 1 26 8Z" fill="#fff" opacity=".32"/>{mark?<text x="16" y="20" textAnchor="middle" fill="white" fontSize={mark.length>2?9:12} fontWeight="900">{mark}</text>:star}</>:
 crystal?<><path d="M16 1L28 13 16 31 4 18Z"/><path d="M16 1L12 16 4 18Z" fill="#fff" opacity=".7"/><path d="M16 1L28 13 12 16 16 31 21 14Z" fill="#fff" opacity=".4"/><path d="M12 16L28 13 16 31Z" fill="#251780" opacity=".2"/></>:
 /candies/i.test(title)?<g transform="rotate(-30 16 16)"><path d="M1 9L16 16 1 23ZM31 9L16 16 31 23Z"/><circle cx="16" cy="16" r="9" fill="#ff608b"/><path d="M11 10L17 24M16 8L22 21" stroke="white" strokeWidth="3"/></g>:
 <><path d="M1 12L8 4H24L31 12 16 29Z"/><path d="M1 12L8 4H24L31 12Z" fill="white" opacity=".5"/><path d="M9 12L16 4 23 12 16 29Z" fill="white" opacity=".35"/><path d="M8 4L9 12 16 4Z" fill="white" opacity=".85"/><path d="M23 12H31L16 29Z" fill="#263681" opacity=".25"/></>}
 </svg>
}
function packLabel(title:string){
 return title.replace(/(?:฿\s*[\d,]+(?:\.\d+)?|[\d,]+(?:\.\d+)?\s*บาท)/g,' ').replace(/^\s*ได้รับ\s*/,'').replace(/\s+/g,' ').trim()||title;
}
function productCard(entry:FeedRow,options:Options){
 const original=games.find(g=>service(g.id)?.code===entry.code);
 const id=original?.id??feedId(entry.code);
 const category=entry.code===robloxCode?'แคชชวล':original?.category||Object.keys(types).find(t=>types[t].split(' ').includes(entry.code))||'RPG';
 const items=entry.items.map(item=>{
  const index=original&&item.reviewed&&item.active?options.offers[id]?.findIndex(row=>row.amount===item.amount)??-1:-1;
  const price=index<0?Math.round(item.amount):options.offers[id][index].price;
  return {...item,index,price};
 }).sort((a,b)=>Number(b.active)-Number(a.active)||a.price-b.price);
 return {...entry,id,category,alias:[entry.code===robloxCode?'Robux โรบล็อกซ์':'',entry.code,original?.alias,original?.name].join(' '),original,items,lowest:items.find(x=>x.active&&x.index>=0)?.price};
}
type ShopProduct=ReturnType<typeof productCard>;
function ProductPicker({items,current,disabled,status,choose}:{
 items:ShopProduct[],current?:ShopProduct,disabled:boolean,status:(g:ShopProduct)=>string,choose:(g:ShopProduct)=>void
}){
 const [open,setOpen]=useState(false);
 const trigger=useRef<HTMLButtonElement>(null);
 const list=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  if(open){
   const selected=list.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]');
   selected?.focus({preventScroll:true});
   selected?.scrollIntoView({block:'nearest'});
  }
 },[open]);
 function close(){setOpen(false);trigger.current?.focus({preventScroll:true})}
 function row(g:ShopProduct){
  const state=status(g);
  return <>
   <GameIcon id={g.id} code={g.code} loading="lazy"/>
   <span className="pick-name">{g.name}<small>{g.code}</small></span>
   <span className={'pick-status'+(state==='พร้อมขาย'?' selling':'')}>{state}</span>
  </>
 }
 return <div className="product-picker" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}
  onKeyDown={e=>{
   if(open&&e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return}
   if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
   e.preventDefault();
   if(!open){setOpen(true);return}
   const buttons=Array.from(list.current!.querySelectorAll('button'));
   const i=buttons.findIndex(b=>b===document.activeElement);
   buttons[e.key==='Home'?0:e.key==='End'?buttons.length-1:Math.max(0,Math.min(buttons.length-1,i+(e.key==='ArrowDown'?1:-1)))]?.focus();
  }}>
  เลือกเกมหรือบัตร ({items.length} รายการ)
  <button type="button" ref={trigger} className="pick-trigger" aria-haspopup="listbox" aria-expanded={open} aria-label={'เลือกเกมหรือบัตร '+(current?.name||'')} disabled={disabled||!current} onClick={()=>setOpen(!open)}>
   {current?row(current):'ไม่พบรายการ'}<ChevronDown size={18}/>
  </button>
  {open&&<div className="pick-list" ref={list} role="listbox" aria-label="เกมและบัตรเงินสด">
   {items.map(g=><button type="button" role="option" tabIndex={-1} key={g.code} disabled={disabled} aria-selected={current?.code===g.code} onClick={()=>{choose(g);close()}}>{row(g)}</button>)}
  </div>}
 </div>
}

function IconEditor({entry,custom,update}:{entry:ShopProduct,custom:boolean,update:(version:string)=>void}){
 const label=isGameCard(entry.id)?'รูปบัตร':'รูปเกม';
 const [preview,setPreview]=useState(''),[note,setNote]=useState(''),[pending,setPending]=useState(false);
 async function select(file:File){
  setPending(true);setNote('');setPreview('');
  try{
   if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>8388608)throw Error('เลือกรูป JPG, PNG หรือ WebP ไม่เกิน 8 MB');
   const bitmap=await createImageBitmap(file);
   try{
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=384;
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('อ่านรูปไม่ได้');
    const edge=Math.min(bitmap.width,bitmap.height);
    ctx.fillStyle='#fff';ctx.fillRect(0,0,384,384);
    ctx.drawImage(bitmap,(bitmap.width-edge)/2,(bitmap.height-edge)/2,edge,edge,0,0,384,384);
    for(const quality of [.92,.8,.65]){
     const data=canvas.toDataURL('image/jpeg',quality);
     if(data.length<=170000){setPreview(data);return}
    }
    throw Error('รูปใหญ่เกินไป');
   }finally{bitmap.close()}
  }catch(e){setNote(e instanceof Error?e.message:'อ่านรูปไม่ได้')}finally{setPending(false)}
 }
 async function save(image:string|null){
  if(image===null&&!window.confirm('คืนค่ารูปเริ่มต้นของ '+entry.name+'?'))return;
  setPending(true);setNote('');
  try{
   const result=await request('',{action:'game_icon',code:entry.code,image});
   update(result.iconVersion);setPreview('');setNote(image?'บันทึก'+label+'แล้ว':'คืนค่ารูปเริ่มต้นแล้ว');
  }catch(e){setNote((e as Error).message)}finally{setPending(false)}
 }
 return <section className="game-editor">
  {preview?<img alt="ตัวอย่างรูปใหม่" src={preview}/>:<GameIcon id={entry.id} code={entry.code}/>}
  <div><label>แก้ไข{label} · {entry.name}
  <input type="file" disabled={pending} accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void select(f)}}/></label>
  <small>JPG, PNG หรือ WebP ไม่เกิน 8 MB · ตัดกลางภาพเป็นสี่เหลี่ยมจัตุรัส</small>
  <div className="row">
  {preview&&<><button disabled={pending} className="btn primary" onClick={()=>save(preview)}>บันทึก{label}</button>
  <button disabled={pending} className="btn soft" onClick={()=>setPreview('')}>ยกเลิก</button></>}
  {custom&&!preview&&<button disabled={pending} className="btn soft" onClick={()=>save(null)}>คืนค่ารูปเริ่มต้น</button>}
  </div><p role="status">{pending?'กำลังดำเนินการ…':note}</p></div>
 </section>
}

function RobloxQuote({choice,packs,signed,pending,enabled,checkout}:{choice?:RoomChoice,packs:RobloxPack[],signed:boolean,pending:boolean,enabled:boolean,checkout:(uid:string,pack:RobloxPack)=>void}){
 const [username,setName]=useState(choice?.username??''),[amount,setAmount]=useState(choice?String(choice.amount):''),[confirm,setConfirm]=useState(false);
 const valid=/^[a-zA-Z0-9][a-zA-Z0-9_]{1,18}[a-zA-Z0-9]$/.test(username)&&username.split('_').length<=2;
 const pack=packs.find(r=>r.amount===Number(amount));
 const ready=valid&&!!pack&&confirm;

 return <section className="roblox-quote">
 <p className="note">{packs.length?'เลือกแพ็กเกจแล้วกดชำระเงินเพื่อดูบัญชีโอน แนบสลิปที่นี่ เมื่อตรวจผ่าน แอดมินจะเติม Robux ให้ตาม Username':'ร้านยังไม่ได้เปิดขายแพ็กเกจ Roblox'}</p>
 <label>Roblox Username<input value={username} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="ชื่อผู้ใช้ ไม่ใช่ชื่อที่แสดง" onChange={e=>{setName(e.target.value.trim().replace(/^@/,''));setConfirm(false)}}/></label>
 {username&&!valid&&<p role="alert">กรอกชื่อผู้ใช้ 3–20 ตัว ใช้อักษรอังกฤษ ตัวเลข และขีดล่างได้ 1 ตัวภายในชื่อ</p>}
 <label>แพ็กเกจ Robux<select value={amount} disabled={!packs.length} onChange={e=>{setAmount(e.target.value);setConfirm(false)}}><option value="">เลือกแพ็กเกจ</option>{packs.map(r=><option key={r.amount} value={r.amount}>{r.amount.toLocaleString('en-US')} Robux · {money(r.price)}</option>)}</select></label>
 {valid&&<a className="btn soft wide" href={'https://www.roblox.com/search/users?keyword='+encodeURIComponent(username)} target="_blank" rel="noopener noreferrer">ค้นหา @{username} บน Roblox</a>}
 <label className="quote-check"><input type="checkbox" checked={confirm} disabled={!valid||!Number(amount)} onChange={e=>setConfirm(e.target.checked)}/> ตรวจสอบชื่อผู้ใช้และจำนวนแล้ว</label>
 <button type="button" className="btn primary wide" disabled={!ready||pending||!enabled} onClick={()=>{if(ready&&pack)checkout(username,pack)}}>{pending?'กำลังโหลด…':!enabled?'ยังไม่เปิดรับชำระเงิน':(signed?'ชำระเงิน':'เข้าสู่ระบบเพื่อชำระเงิน')+(pack?' '+money(pack.price):'')}</button>
 <small>ติดตามสถานะได้ที่รายการของฉัน ร้านไม่ขอรหัสผ่านหรือ OTP</small>
 </section>
}

type RobloxPack={amount:number,price:number};
function RobloxPrices({initialRows,onSave}:{initialRows:RobloxPack[],onSave:(packs:RobloxPack[])=>void}){
 const [rows,setRows]=useState(()=>initialRows.map(p=>({amount:String(p.amount),price:String(p.price)})));
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 function change(next:typeof rows){setRows(next);setNotice('')}
 async function save(){
  if(!rows.length&&!window.confirm('ลบทุกแพ็กเกจและหยุดรับคำขอ Roblox?'))return;
  setBusy(true);setNotice('');
  try{
   const result=await request('',{action:'roblox_prices',packages:rows.map(r=>({amount:Number(r.amount),price:Number(r.price)}))});
   onSave(result.roblox);setRows(result.roblox.map(p=>({amount:String(p.amount),price:String(p.price)})));setNotice('บันทึกราคา Roblox แล้ว');
  }catch(e){setNotice((e as Error).message)}finally{setBusy(false)}
 }
 return <section className="partner">
 <h4>แพ็กเกจ Roblox · Username</h4>
 <p>กำหนดจำนวน Robux และราคาขายเป็นบาท ลูกค้าชำระผ่านเว็บ เมื่อตรวจสลิปผ่าน ออเดอร์จะเข้าคิวให้แอดมินเติมเอง ไม่มีการตัดเครดิต wePAY</p>
 {rows.map((r,i)=><div className="roblox-row" key={i}>
 <label>จำนวน Robux<input type="number" min="1" max="99999999" disabled={busy} value={r.amount} onChange={e=>change(rows.map((x,j)=>i===j?{...x,amount:e.target.value}:x))}/></label>
 <label>ราคาขาย (บาท)<input type="number" min="0.01" max="999999" step="0.01" disabled={busy} value={r.price} onChange={e=>change(rows.map((x,j)=>i===j?{...x,price:e.target.value}:x))}/></label>
 <button disabled={busy} aria-label={'ลบแพ็กเกจที่ '+(i+1)} onClick={()=>change(rows.filter((_,j)=>i!==j))}><Trash2 size={18}/></button>
 </div>)}
 {!rows.length&&<p>ไม่มีแพ็กเกจ · ยังไม่เปิดรับคำขอ</p>}
 <button className="btn soft wide" disabled={busy||rows.length>=100} onClick={()=>change([...rows,{amount:'',price:''}])}><Plus size={18}/>เพิ่มแพ็กเกจ</button>
 <button className="btn primary wide" disabled={busy} onClick={save}>บันทึกราคา Roblox</button>
 <p role="status">{notice}</p>
 </section>
}

type RoomChoice={username:string,amount:number};
function BekaRoom({packs,review,browse}:{packs:RobloxPack[],review:(choice:RoomChoice)=>void,browse:()=>void}){
 const [amount,select]=useState(packs[0]?.amount);
 const [expanded,expand]=useState(false);
 const [name,setName]=useState('');
 const [warn,setWarn]=useState(false);
 const pack=packs.find(p=>p.amount===amount)??packs[0];
 const valid=/^[a-zA-Z0-9][a-zA-Z0-9_]{1,18}[a-zA-Z0-9]$/.test(name)&&name.split('_').length<=2;
 const fmt=(n:number)=>n.toLocaleString('en-US');
 if(!pack)return null;
 return <section id="bk-room" aria-label="เติม Robux">
 <style>{roomCss}</style>
 <svg className="bk-wire" viewBox="0 0 1200 75" preserveAspectRatio="none" aria-hidden="true">
 <path fill="none" stroke="#bc9bd9" strokeWidth="4" d="M0 6 C130 6 170 44 300 44 S470 6 600 6 S770 44 900 44 S1070 6 1200 6"/>
 {Array.from({length:16},(_,i)=>{
 const x=i*78+15,y=Math.round(6+19*(1-Math.cos(x*Math.PI/300))),c=['#ff94b7','#ffd467','#fffef6','#c3a0ff'][i%4];
 return <g key={i} transform={'translate('+x+' '+y+')'}><path stroke="#9376bd" strokeWidth="5" d="M0 0v10"/><circle cy="16" r="13" fill={c} opacity=".3"/><circle cy="16" r="8" fill={c}/><circle cx="-2" cy="14" r="3" fill="white"/></g>
 })}
 </svg>
 <div className="bk-scene"><div><h1>เลือก <b>Robux</b><br/>ให้น้องเบก้าจัดให้</h1>
 <p className="bk-caption">ใช้แค่ชื่อผู้ใช้ Roblox • ไม่ขอรหัสผ่านหรือ OTP</p>
 <button className="bk-games" onClick={browse}>ดูเกมทั้งหมด ↓</button></div>
 <div className="bk-window"/><img alt="น้องเบก้าถือจอยเกม" className="bk-dog" src="/mascot.webp"/></div>
 <div className="bk-board"><div><h2><span className="bk-num">1</span>เลือกแพ็กเกจ Robux</h2>
 <div className="bk-grid">{(expanded?packs:packs.slice(0,10)).map(p=>
 <button key={p.amount} className="bk-pack" aria-pressed={p.amount===pack.amount} onClick={()=>select(p.amount)}>
 <i className="bk-coin" aria-hidden="true"/><strong>{fmt(p.amount)}</strong><small>Robux</small><em>{fmt(p.price)} บาท</em></button>)}</div>
 {packs.length>10&&<button className="bk-more" aria-expanded={expanded} onClick={()=>expand(!expanded)}>{expanded?'แสดงน้อยลง ⌃':'ดูทั้งหมด '+packs.length+' แพ็กเกจ ﹀'}</button>}</div>
 <div><h2><span className="bk-num">2</span>เติมให้ใครดี?</h2>
 <label className="bk-field">ชื่อผู้ใช้ Roblox<input value={name} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="กรอก Username" onChange={e=>{setName(e.target.value.trim().replace(/^@/,''));setWarn(false)}}/></label>
 {warn&&!valid&&<p className="bk-warning" role="alert">กรอกชื่อผู้ใช้ 3–20 ตัว ใช้อักษรอังกฤษ ตัวเลข และขีดล่างได้ 1 ตัวภายในชื่อ</p>}
 <div className="bk-total" aria-live="polite"><div>แพ็กเกจ <b>{fmt(pack.amount)} Robux</b></div><div>ยอดรวม <strong>{money(pack.price)}</strong></div></div>
 <button className="bk-go" onClick={()=>valid?review({username:name,amount:pack.amount}):setWarn(true)}>ตรวจสอบรายการ →</button>
 <p className="bk-note">ตรวจสอบชื่อและราคาอีกครั้งก่อนชำระเงิน</p></div></div>
 </section>
}

const roomCss=`body:has(#bk-room){--bk-ink:#482d73;--bk-accent:#8456cf;--bk-wall:#f5eafa;--bk-stripe:#eddef9;--bk-pink:#cc387a;--bk-line:#e7d9f7;--bk-paper:#fffcff;background:repeating-linear-gradient(90deg,var(--bk-wall) 0 59px,var(--bk-stripe) 59px 118px);color:var(--bk-ink)}
body:has(#bk-room) .bekaRecent{background:#50307c;color:white}
body:has(#bk-room) .bekaRecent :is(h2 svg,li small,li span){color:#ffe6a8}
body:has(#bk-room) :is(.brand em,.caption strong,header.shopNav nav a,.tabs button:not([aria-pressed=true]),.grid+.empty a){color:#7241b3}
body:has(#bk-room) header.shopNav nav a:after{background:#975ed8}
body:has(#bk-room) .actions .accountlink{color:#61328f;background:#f1e5ff}
body:has(#bk-room) .tabs button[aria-pressed=true]{background:#7947bb;color:white}
body:has(#bk-room) header.shopNav{background:var(--bk-paper);color:var(--bk-ink)}

body:has(#bk-room) :is(.bar,.card,.paper){border-radius:24px;border:2px solid var(--bk-line);background:var(--bk-paper)}
#bk-room{font:400 16px Kanit,sans-serif;color:var(--bk-ink);position:relative;isolation:isolate;margin:0 auto 35px;max-width:1240px}
#bk-room *{box-sizing:border-box}
#bk-room :is(h1,h2,p){margin:0;color:inherit;letter-spacing:0}
#bk-room button{cursor:pointer;font:inherit;color:inherit;background:none;border:none;padding:0}
#bk-room button:focus-visible{outline:3px solid var(--bk-pink);outline-offset:3px}
#bk-room .bk-wire{position:absolute;inset:0 0 auto;width:100%;height:70px;z-index:-1}
.bk-scene{display:flex;align-items:center;position:relative;padding:58px 2% 23px;min-height:250px}
#bk-room h1{font-size:clamp(36px,4vw,58px);line-height:1.14;font-weight:800;text-shadow:0 4px white}
#bk-room h1 b{color:var(--bk-pink)}
#bk-room .bk-caption{margin-top:14px;font-size:17px}
.bk-window{position:absolute;right:8%;bottom:-10px;width:34%;height:80%;background:radial-gradient(circle at 17% 66%,white 0 13%,transparent 13.5%),radial-gradient(circle at 0 89%,#fff 0 25%,transparent 25.5%),radial-gradient(circle at 90% 75%,white 0 21%,transparent 21.5%),linear-gradient(#a8d7ff,#ffeff9);border:9px solid white;box-shadow:0 0 0 5px #c8ade9;border-radius:100px 100px 0 0;z-index:-1}
.bk-window:before{content:'';position:absolute;inset:0;background:linear-gradient(90deg,transparent 49%,white 49% 51%,transparent 51%),linear-gradient(transparent 48%,white 48% 52%,transparent 52%)}
.bk-dog{position:absolute;height:97%;bottom:-14px;right:16%;filter:drop-shadow(0 5px 0 white)}

.bk-board{position:relative;display:grid;grid-template-columns:1.95fr 1fr;gap:18px}
.bk-board>div{padding:23px;border-radius:31px;background:var(--bk-paper);border:3px solid white;box-shadow:0 6px 0 #50357520,0 12px 30px #6040830b;min-width:0}
#bk-room h2{font-size:23px;display:flex;align-items:center;gap:10px;line-height:1.4}
.bk-num{background:var(--bk-accent);color:white;border-radius:50%;width:35px;text-align:center;line-height:35px;font-size:20px}
.bk-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin:19px 0}
#bk-room .bk-pack{display:flex;flex-direction:column;align-items:center;justify-content:center;background:white;border:2px solid var(--bk-line);box-shadow:0 3px var(--bk-line);padding:16px 0 10px;border-radius:20px;position:relative;transition:transform .16s}
#bk-room .bk-pack:hover{transform:translateY(-3px)}
#bk-room .bk-pack[aria-pressed=true]{border-color:var(--bk-accent);box-shadow:0 3px var(--bk-accent);background:var(--bk-wall)}
.bk-pack[aria-pressed=true]:after{content:'✓';position:absolute;right:6px;top:5px;background:var(--bk-accent);color:white;border-radius:50%;font-size:13px;width:20px}
.bk-pack strong{font:800 25px/1.08 Kanit;margin-top:8px}
.bk-pack small{font-size:13px;font-weight:600}
.bk-pack em{font:600 15px Kanit;border-radius:22px;background:#ffebf4;color:#b02c69;padding:1px 12px;margin-top:6px}
.bk-coin{display:grid;place-items:center;position:relative;width:39px;height:39px;background:linear-gradient(135deg,#fff9ae,#ffbd39 64%,#ffe56d);border:3px solid #ec9727;box-shadow:inset 0 0 0 3px #fff09a,0 3px #cd6c29;border-radius:50%;transform:rotate(-14deg)}
.bk-coin:before{content:'';width:17px;height:17px;box-sizing:border-box;border:5px solid #fffcdb;box-shadow:1px 2px #d68c24;transform:rotate(28deg)}
.bk-coin:after{content:'✦';position:absolute;right:-14px;top:-11px;color:#ffac32;text-shadow:0 1px white;font-size:19px}
.bk-pack:nth-child(3n+2) i{filter:hue-rotate(292deg)}
.bk-pack:nth-child(3n) i{filter:hue-rotate(220deg)}
#bk-room .bk-more{width:100%;font-weight:600;color:var(--bk-accent);padding:5px}
#bk-room .bk-field{display:block;font-weight:600;margin-top:20px}
#bk-room input{display:block;width:100%;background:white;border:2px solid var(--bk-line);font:400 16px Kanit;color:var(--bk-ink);border-radius:17px;padding:13px;margin:6px 0 10px}
.bk-total{border-top:3px dotted var(--bk-line);margin:21px 0 15px;padding-top:15px}
.bk-total div{display:flex;align-items:center;justify-content:space-between;margin:5px 0}
.bk-total strong{color:var(--bk-pink);font-size:27px}
#bk-room .bk-go{width:100%;padding:13px;border-radius:18px;background:#ec519a;color:white;box-shadow:0 5px #bc3679;font:700 20px Kanit}
#bk-room .bk-note{font-size:14px;text-align:center;margin:18px 0 0}
#bk-room .bk-warning{color:#a02454;font-size:14px}
@media(max-width:960px){.bk-board{grid-template-columns:1.5fr 1fr;gap:12px}.bk-grid{grid-template-columns:repeat(3,1fr)}.bk-board>div{padding:16px}.bk-dog{right:12%;height:80%}.bk-scene{min-height:220px}}
@media(max-width:740px){.bk-board{display:block}.bk-board>div+div{margin-top:17px}.bk-scene{min-height:184px;padding:47px 0 15px}.bk-window{right:2%;width:35%;height:64%}.bk-dog{width:34%;height:auto;right:2%;bottom:-5px;max-height:165px;object-fit:contain}#bk-room h1{font-size:clamp(23px,6.4vw,36px)}#bk-room .bk-caption{font-size:13px;max-width:59%;margin-top:9px}#bk-room .bk-wire{height:42px}#bk-room h2{font-size:20px}.bk-grid{gap:8px;margin:14px 0}.bk-pack strong{font-size:21px}.bk-pack em{font-size:13px;padding:1px 7px}.bk-coin{width:32px;height:32px}.bk-coin:before{width:14px;height:14px;border-width:4px}#bk-room .bk-pack{padding:12px 0 7px}.bk-board>div{padding:14px;border-radius:24px}}
#bk-room .bk-games{background:white;border:2px solid var(--bk-line);border-radius:24px;font-weight:600;padding:5px 16px;margin-top:10px}#bk-room .bk-pack{min-width:0}#bk-room .bk-go{white-space:normal}#bk-room .bk-scene{padding-top:48px} @media(max-width:740px){#bk-room .bk-games{font-size:13px}#bk-room .bk-pack:nth-child(10):last-child{grid-column:2}}`;
