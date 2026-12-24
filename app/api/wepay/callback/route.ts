import {database} from '../../database';
import {callbackNotice} from '../provider';
export const dynamic='force-dynamic';
export const POST = database(handlePOST);
async function handlePOST(req:Request){
 const bad=()=>new Response('ERROR|UNVERIFIED',{status:400});
 if(!/^(application\/)?x-www-form-urlencoded(?:;|$)/i.test(req.headers.get('content-type')||''))return bad();
 try{
 const data=await req.text();if(data.length>16000)return bad();
 const p=new URLSearchParams(data);if(!await callbackNotice(p))return bad();
 return new Response('SUCCEED|ORDER_ID='+p.get('dest_ref'));
 }catch{return new Response('ERROR|RECHECK',{status:503})}
}
