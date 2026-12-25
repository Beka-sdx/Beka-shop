import {db} from '../database';
import {games,validReference,steps} from '../../catalog';
type Identity={owner:string,admin:boolean,mail:string,signed:boolean};
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const fail=(error:string,status=400)=>json({error},status);
const denied=()=>fail('ไม่มีสิทธิ์เข้าถึงส่วนนี้',403);
export async function ensure(owner:string){
 const id=crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase();
 await db.prepare('INSERT INTO beka.members(owner,code,nickname,joined) VALUES(?,?,?,?) ON CONFLICT(owner) DO NOTHING')
  .bind(owner,'BK'+id,'สมาชิก '+id.slice(-4),Date.now()).run()
}
export async function personal({owner,admin,mail,signed}:Identity){
 if(!signed)return null;
 const member=await db.prepare("SELECT code,nickname,joined,paused,avatar,(SELECT value::jsonb->>m.code FROM beka.shop_settings WHERE id='member-handles-v1') AS username FROM beka.members m WHERE owner=?").bind(owner).first();
 if(!member)return null;
 const players=(await db.prepare('SELECT game,uid,region FROM beka.player_ids WHERE owner=? ORDER BY updated DESC').bind(owner).all()).results;
 return {...member,admin,mail,players}
}
export async function memberAction(identity:Identity,p:Record<string,unknown>){
 const {signed,admin,owner}=identity;
 if(!signed)return denied();
 if(p.action==='access'){
  if(!admin)return denied();
  if(typeof p.code!=='string'||typeof p.paused!=='boolean')return fail('ข้อมูลไม่ครบ');
  const result=await db.prepare('UPDATE beka.members SET paused=? WHERE code=? AND owner<>? AND paused<>?')
   .bind(Number(p.paused),p.code,owner,Number(p.paused)).run();
  return result.meta.changes?json({ok:true}):fail('แก้ไขไม่ได้ กรุณาโหลดรายชื่อใหม่',409)
 }
 await ensure(owner);
 if(p.action==='profile'){
  if(typeof p.nickname!=='string'||!p.nickname.trim()||p.nickname.trim().length>32||/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(p.nickname))return fail('กรอกชื่อที่แสดง 1–32 ตัวอักษร');
  if(p.avatar===undefined){
   await db.prepare('UPDATE beka.members SET nickname=? WHERE owner=?').bind(p.nickname.trim(),owner).run()
  }else{
   if(p.avatar!==null&&(typeof p.avatar!=='string'||p.avatar.length>100000||p.avatar.length<100||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(p.avatar)))return fail('กรุณาเลือกรูปโปรไฟล์ใหม่');
   await db.prepare('UPDATE beka.members SET nickname=?,avatar=? WHERE owner=?').bind(p.nickname.trim(),p.avatar,owner).run()
  }
 }else{
  const game=games.find(g=>g.id===p.game);
  if(!game)return fail('ไม่พบเกม');
  if(p.action==='forget'){
   await db.prepare('DELETE FROM beka.player_ids WHERE owner=? AND game=?').bind(owner,game.id).run()
  }else{
   if(typeof p.uid!=='string'||typeof p.region!=='string'||p.region.length>25||!validReference(game,p.uid,p.region))return fail('ตรวจสอบไอดีและเซิร์ฟเวอร์');
   await db.prepare('INSERT INTO beka.player_ids(owner,game,uid,region,updated) VALUES(?,?,?,?,?) ON CONFLICT(owner,game) DO UPDATE SET uid=excluded.uid,region=excluded.region,updated=excluded.updated').bind(owner,game.id,p.uid,p.region,Date.now()).run();
  }
 }
 return json({me:await personal(identity)})
}
const needle=(s:string)=>'%'+s.replace(/[!_%]/g,m=>'!'+m)+'%';
export async function dashboard({owner,admin,signed}:Identity,q:URLSearchParams){
 const mode=q.get('area'), staff=mode==='admin';
 if(!signed||(!staff&&mode!=='account')||(staff&&!admin))return denied();
 const page=Number(q.get('page')||0),search=(q.get('q')||'').trim(),filter=q.get('status')||'',people=q.get('tab')==='members';
 if(!Number.isSafeInteger(page)||page<0||page>1000000||search.length>80)return fail('กรุณาตรวจสอบการค้นหา');
 const offset=page*15;
 const midnight=Math.floor((Date.now()+25200000)/86400000)*86400000-25200000;
 if(people&&!staff)return denied();
 const where:string[]=[],args:(string|number)[]=[];
 if(people){
  if(search){where.push("(m.nickname ILIKE ? ESCAPE '!' OR m.code ILIKE ? ESCAPE '!' OR (h.value::jsonb->>m.code) ILIKE ? ESCAPE '!')");args.push(needle(search),needle(search),needle(search.replace(/^@/,'')))}
  if(filter!==''){
   if(!['0','1'].includes(filter))return fail('ไม่พบสถานะสมาชิก');
   where.push('m.paused=?');args.push(Number(filter))
  }
  const query=`SELECT m.code,m.nickname,m.avatar,m.joined,m.paused,h.value::jsonb->>m.code AS username,
   (SELECT count(*) FROM beka.orders WHERE owner=m.owner AND demo=0) AS orders,
   (SELECT max(created) FROM beka.orders WHERE owner=m.owner AND demo=0) AS last_order,
   (SELECT round(coalesce(sum(price),0),2) FROM beka.orders WHERE owner=m.owner AND status=2 AND demo=0) AS spent
   FROM beka.members m LEFT JOIN beka.shop_settings h ON h.id='member-handles-v1' ${where.length?'WHERE '+where.join(' AND '):''} ORDER BY ${q.get('sort')==='spent'?'spent DESC,':q.get('sort')==='recent'?'last_order DESC NULLS LAST,':''}m.joined DESC,m.code LIMIT 16 OFFSET ?`;
  const members=(await db.prepare(query).bind(...args,offset).all()).results;
  return json({members:members.slice(0,15),more:members.length>15})
 }
 if(!staff){where.push('o.owner=?');args.push(owner)}
 if(staff)where.push('(o.game<>8901 OR (o.status IN (1,2) AND EXISTS (SELECT 1 FROM beka.beka_receipts br WHERE br.order_id=o.id AND br.price=o.price)))');
 if(filter!==''){
  if(!steps.some((_,i)=>String(i)===filter))return fail('ไม่พบสถานะรายการ');
  where.push('o.status=?');args.push(Number(filter))
 }
 if(staff&&/^BK[0-9A-F]{12}$/i.test(search)){
  where.push('m.code=?');args.push(search.toUpperCase())
 }else if(search){
  const names=games.filter(g=>(g.name+' '+g.alias).toLowerCase().includes(search.toLowerCase())).map(g=>g.id);
  const parts=['o.id','o.uid','o.item',...(staff?['m.code','m.nickname']:[])].map(c=>c+" ILIKE ? ESCAPE '!'");
  args.push(...parts.map(()=>needle(search)));
  if(names.length){parts.push('o.game IN ('+names.map(()=>'?').join(',')+')');args.push(...names)}
  where.push('('+parts.join(' OR ')+')')
 }
 const fields=staff?',m.nickname,m.code AS member,o.provider_amount,o.provider_company,w.state,w.transaction_id,w.code,w.dest_ref':'';
 const joins=staff?' LEFT JOIN beka.members m ON m.owner=o.owner LEFT JOIN beka.wepay_jobs w ON w.order_id=o.id ':'';
 const sql='SELECT o.id,o.created,o.game,o.uid,o.region,o.item,o.price,o.status,o.demo'+fields+' FROM beka.orders o '+joins+(where.length?' WHERE '+where.join(' AND '):'')+' ORDER BY '+(staff?'CASE WHEN o.game=8901 AND o.status=1 THEN 0 ELSE 1 END, ':'')+'o.created DESC,o.id LIMIT 16 OFFSET ?';
 const stats=`SELECT count(CASE WHEN demo=0 THEN 1 END) AS total, count(CASE WHEN demo=0 AND status IN (0,1,5) THEN 1 END) AS pending,
  count(CASE WHEN demo=0 AND created>=${midnight} THEN 1 END) AS "todayCount",
  round(coalesce(sum(CASE WHEN demo=0 AND status=2 AND created>=${midnight} THEN price ELSE 0 END),0),2) AS "todaySales",
  count(CASE WHEN demo=0 AND status=5 THEN 1 END) AS review,
  count(CASE WHEN status=2 AND demo=0 THEN 1 END) AS done,round(coalesce(sum(CASE WHEN status=2 AND demo=0 THEN price ELSE 0 END),0),2) AS sales
  ${staff?',(SELECT count(*) FROM beka.members) AS users':''} FROM beka.orders ${staff?'WHERE game<>8901 OR status IN (1,2)':'WHERE owner=?'}`;
 const [rows,summary]=await Promise.all([db.prepare(sql).bind(...args,offset).all(),(staff?db.prepare(stats):db.prepare(stats).bind(owner)).first()]);
 return json({summary,orders:rows.results.slice(0,15),more:rows.results.length>15})
}
