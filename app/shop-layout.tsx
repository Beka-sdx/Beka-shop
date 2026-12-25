"use client";
import {useState} from 'react';
import {ArrowUp,ArrowDown,GripVertical,Flame} from 'lucide-react';
import {GameIcon} from './game-icon';
import {isGameCard} from './catalog';

type Item={code:string,name:string,id:number,category:string};
type Placement={code:string,category:string,popular:boolean};
export type ShopLayout={revision:string,rows:Placement[]};

export function arrange<T extends Item>(items:T[],layout:ShopLayout|null){
 const order=new Map(layout?.rows.map((r,i)=>[r.code,{...r,i}]));
 return items.map(g=>{
  const saved=order.get(g.code);
  return {...g,category:saved?.category||g.category,popular:saved?.popular??(g.id<6),rank:saved?.i??Infinity};
 }).sort((a,b)=>a.rank-b.rank);
}
function defaults(items:Item[],layout:ShopLayout|null){
 return arrange(items,layout).map(({code,category,popular})=>({code,category,popular}));
}
export function LayoutEditor({items,layout,save}:{items:Item[],layout:ShopLayout,save:(draft:ShopLayout)=>Promise<ShopLayout>}){
 const [revision,setRevision]=useState(layout.revision);
 const [rows,setRows]=useState(()=>defaults(items,layout));
 const [cards,setCards]=useState(false),[search,setSearch]=useState('');
 const [notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[dirty,setDirty]=useState(false);
 const byCode=new Map(items.map(item=>[item.code,item]));
 const pool=rows.filter(r=>byCode.has(r.code)&&isGameCard(byCode.get(r.code)!.id)===cards);
 const categories=Array.from(new Set(pool.map(r=>r.category)));
 function change(next:Placement[]){setRows(next);setNotice('');setDirty(true)}
 function move(from:number,to:number){
  if(from===to||!pool[from]||!pool[to]||busy)return;
  const ordered=pool.slice();
  ordered.splice(to,0,ordered.splice(from,1)[0]);
  let index=0;
  const active=new Set(pool);
  change(rows.map(row=>active.has(row)?ordered[index++]:row));
 }
 function edit(row:Placement,values:Partial<Placement>){change(rows.map(r=>r===row?{...r,...values}:r))}
 function category(row:Placement,value:string){
  const name=(value||window.prompt('ชื่อหมวดหมู่ใหม่ (ไม่เกิน 40 ตัวอักษร)'))?.trim();
  if(!name)return;
  if(name.length>40||name==='ทุกประเภท'){setNotice('กรุณาใช้ชื่ออื่นที่ยาวไม่เกิน 40 ตัวอักษร');return}
  edit(row,{category:name});
 }
 async function commit(){
  setBusy(true);setNotice('');
  try{
   const known=new Set(rows.map(r=>r.code));
   const result=await save({revision,rows:[...rows,...layout.rows.filter(r=>!known.has(r.code))]});
   setRevision(result.revision);setDirty(false);setNotice('บันทึกการจัดหน้าร้านแล้ว');
  }catch(e){setNotice((e as Error).message)}finally{setBusy(false)}
 }
 const visible=pool.filter(r=>(byCode.get(r.code)!.name+' '+r.code+' '+r.category).toLowerCase().includes(search.trim().toLowerCase()));
 return <div className="layout-editor">
  <div className="layout-tools">
   <div>{[false,true].map(value=><button key={String(value)} aria-pressed={cards===value} onClick={()=>{setCards(value);setSearch('')}}>{value?'บัตรเงินสด':'เกม'}</button>)}
   <button disabled={busy} onClick={()=>{if(window.confirm('คืนลำดับ หมวดหมู่ และยอดนิยมเริ่มต้นทั้งเกมและบัตร? กดบันทึกเพื่อใช้งาน')){change(defaults(items,null));setSearch('')}}}>คืนค่าเริ่มต้น</button>
   <button className="btn primary" disabled={!dirty||busy} onClick={commit}>{busy?'กำลังบันทึก…':'บันทึกหน้าร้าน'}</button></div>
   <input type="search" aria-label="ค้นหาสินค้าที่จัดเรียง" placeholder="ค้นหาชื่อ รหัส หรือหมวดหมู่" value={search} onChange={e=>setSearch(e.target.value)}/>
   <p role="status">{notice||(dirty?'ยังไม่ได้บันทึกการเปลี่ยนแปลง':'ลากเพื่อเรียง หรือเลือกเลขตำแหน่งใหม่ · เลือก + เพิ่มหมวดหมู่ เพื่อสร้างหมวด')}</p>
  </div>
  {visible.map(row=>{
   const g=byCode.get(row.code)!,i=pool.indexOf(row);
   return <div className="layout-item" key={row.code} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();move(pool.findIndex(r=>r.code===e.dataTransfer.getData('text/plain')),i)}}>
    <span className="layout-handle" draggable={!busy} onDragStart={e=>e.dataTransfer.setData('text/plain',row.code)}><GripVertical size={18}/><GameIcon id={g.id} code={g.code} loading="lazy"/>{g.name}</span>
    <select disabled={busy} aria-label={'หมวดหมู่ '+g.name} value={row.category} onChange={e=>category(row,e.target.value)}>
     {categories.map(c=><option key={c}>{c}</option>)}<option value="">+ เพิ่มหมวดหมู่</option>
    </select>
    <div className="layout-move">
     {!cards&&<button disabled={busy} title="ยอดนิยม" aria-label={'ยอดนิยม '+g.name} aria-pressed={row.popular} onClick={()=>edit(row,{popular:!row.popular})}><Flame size={18}/></button>}
     <select disabled={busy} aria-label={'ตำแหน่ง '+g.name} value={i} onChange={e=>move(i,Number(e.target.value))}>{pool.map((r,j)=><option key={r.code} value={j}>{j+1}</option>)}</select>
     <button disabled={busy||!i} aria-label={'เลื่อนขึ้น '+g.name} onClick={()=>move(i,i-1)}><ArrowUp size={18}/></button>
     <button disabled={busy||i===pool.length-1} aria-label={'เลื่อนลง '+g.name} onClick={()=>move(i,i+1)}><ArrowDown size={18}/></button>
    </div>
   </div>
  })}
  {!visible.length&&<p>ไม่พบรายการ</p>}
 </div>
}
