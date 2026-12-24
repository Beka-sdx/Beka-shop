import products from "./wepay-products.json";
export type Game={id:number,name:string,alias:string,category:string,unit:string,amounts:number[],prices:number[],regions:string[],label:string};
function game(id:number,name:string,alias:string,category:string,unit:string,amounts:number[],prices:number[],regions:string[]=[],label="UID"):Game{
 return {id,name,alias,category,unit,amounts,prices,regions,label}
}
const asia=["Asia","America","Europe","TW, HK, MO"];
const rpg=[60,300,980,1980,3280,6480], tier=[35,179,549,1100,1800,3700];
export const games=[
 game(0,"Garena RoV","rov aov อาร์โอวี การีนา","MOBA","คูปอง",[41,84,170,370,690,1400],[29,59,119,249,459,919],[],"Open ID"),
 game(1,"Free Fire","ฟีฟาย ฟรีไฟร์ ff garena","FPS","เพชร",[33,68,172,310,517,1052],[10,20,50,90,150,300],[],"Player ID"),
 game(2,"Genshin Impact","เกนชิน เก็นชิน genshin genshinimpact","RPG","Genesis Crystals",rpg,tier,asia),
 game(3,"PUBG MOBILE","ผับจี พับจี pubg pubgmobile","FPS","UC",[60,325,660,1800,3850,8100],[35,175,349,870,1750,3490],[],"Player ID"),
 game(4,"Mobile Legends","โมบายเลเจนด์ mlbb bang bang","MOBA","เพชร",[56,112,223,336,570,1163],[35,69,135,205,340,680],[],"User ID"),
 game(5,"Honkai: Star Rail","ฮงไก สตาร์เรล hsr honkai","RPG","Oneiric Shards",rpg,tier,asia),
 game(6,"Call of Duty Mobile","codm cod คอลออฟดิวตี้","FPS","CP",[80,420,880,2400,5000,10800],[35,175,349,870,1750,3490],[],"Player ID"),
 game(7,"Zenless Zone Zero","zzz เซนเลส","RPG","Monochrome",rpg,tier,asia),
 game(8,"Arena Breakout","อารีน่า เบรกเอาต์","FPS","Bonds",[60,310,630,1580,3200,6500],[35,169,339,849,1699,3399]),
 game(9,"Wuthering Waves","wuwa เวเธอริง","RPG","Lunites",rpg,tier,["SEA","Asia","America","Europe","HMT"]),
 game(10,"Identity V","ไอเดน ไอเดนติตี้ ไอเดนวี idv","ผจญภัย","Echoes",[60,185,305,690,2025,3330],[35,99,169,339,999,1650],["Asia","NA-EU"],"User ID"),
 game(11,"Brawl Stars","บรอว์ลสตาร์","แคชชวล","Gems",[30,80,170,360,950,2000],[69,169,339,679,1699,3399],[],"Player Tag"),
 game(15,"Heartopia","ฮาร์ตโทเปีย","แคชชวล","Heart Diamonds",[60,300,980,1980,3280,6480],tier,["SEA","Asia","America","Europe"]),
 game(13,"Clash of Clans","แคลชออฟแคลนส์ coc","กลยุทธ์","Gems",[80,500,1200,2500,6500,14000],[35,169,339,679,1699,3399],[],"Player Tag"),
 game(12,"Hay Day","เฮย์เดย์ เฮเดย์","แคชชวล","เพชร",[50,130,275,570,1500,4000],[69,169,339,679,1699,3399],[],"Player Tag"),
 game(14,"Dragon Raja","ดราก้อนราชา","RPG","คูปอง",[60,300,980,1980,3280,6480],tier,[],"Character ID")
];
export const steps=["รอร้านยืนยัน","กำลังดำเนินการ","เติมสำเร็จ","ยกเลิกแล้ว","เติมไม่สำเร็จ · ติดต่อร้าน","รอตรวจสอบผล"];
export type Offer={title:string,price:number,amount?:number};
export type Options={line:string,offers:Record<string,Offer[]>};
export type Order={member?:string,nickname?:string,id:string,created:number,game:number,uid:string,region:string,item:string,price:number,status:number,demo:number,provider_amount?:string,provider_company?:string,state?:string,transaction_id?:string,code?:string,dest_ref?:string};
export const initial:Options={line:"@999zgyar",offers:{}};
export const service=(id:number)=>products[id];
export function available(id:number):Offer[]{
 return (service(id)?.products||[]).filter(x=>x.available).map(x=>({title:x.title,price:Math.ceil(x.amount),amount:x.amount})).sort((a,b)=>a.price-b.price);
}
export function packs(g:Game,c:Options):Offer[]{
 return c.offers[g.id]||(service(g.id)?available(g.id):g.amounts.map((n,i)=>({title:n.toLocaleString("en-US")+" "+g.unit,price:g.prices[i]})))
}
export const live=(c:Options)=>Object.keys(c.offers).length>0;
export const extra=(id:number)=>id===4?'Zone ID':id===15?'รหัสเสริม':'เซิร์ฟเวอร์';
export function ref(id:number,uid:string,region:string){
 const s=service(id);if(!s)return '';
 const server=s.servers.find(a=>a.name===region);
 if(s.servers.length&&!server)return '';
 const value=uid+(region?' '+(server?.value||region):'');
 // Match only reviewed patterns bundled at build time.
 const rule=s.format.slice(1,s.format.lastIndexOf('/'));
 return new RegExp(rule,s.format.endsWith('i')?'i':'').test(value)?value:'';
}
for(const g of games){
 const s=service(g.id);
 if(s?.servers.length)g.regions=s.servers.map(x=>x.name);
 if(g.id===0)g.label='Player ID';
}
export function validId(g:Game,s:string){
 return g.label==="Player Tag"?/^#?[0-9A-Z]{4,18}$/i.test(s):/^\d{2,25}$/.test(s)
}
export function validReference(g:Game,uid:string,zone:string){
 return validId(g,uid)&&(!service(g.id)?!zone:!!ref(g.id,uid,zone));
}
export function idHint(id:number){
 return ({
  0:"กรอกไอดีผู้เล่นเป็นตัวเลข 5–20 หลัก",1:"กรอก Player ID เป็นตัวเลข 7–11 หลัก",
  4:"User ID 5–12 หลัก และ Zone ID 1–7 หลัก ไม่ต้องใส่วงเล็บ",
  6:"กรอก Player ID เป็นตัวเลข 5–25 หลัก",8:"กรอก UID 8–10 หลัก",
  15:"กรอก UID 15–20 หลัก และรหัสเสริม 5–10 ตัวอักษรภาษาอังกฤษหรือตัวเลข หากไม่แน่ใจให้สอบถามร้านก่อน",
 } as Record<number,string>)[id]||(service(id)?.servers.length?"กรอกไอดีเป็นตัวเลขและเลือกเซิร์ฟเวอร์เดียวกับตัวละครในเกม":"ตรวจสอบไอดีในหน้าโปรไฟล์เกมก่อนยืนยัน")
}
