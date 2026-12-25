"use client";
import {createContext,useContext,useState} from 'react';
import {service,robloxUsernameId} from './catalog';

// Use the currency icon for Username order summaries, not gift cards or game covers.
const robuxIcon='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
 <defs>
  <linearGradient id="edge" x2="0.65" y2="1"><stop stop-color="#d8ffbc"/><stop offset=".46" stop-color="#78e880"/><stop offset="1" stop-color="#139550"/></linearGradient>
  <linearGradient id="face" x2=".35" y2="1"><stop stop-color="#69e788"/><stop offset="1" stop-color="#00a857"/></linearGradient>
 </defs>
 <rect width="64" height="64" rx="14" fill="#e5fbef"/>
 <path fill="#046538" d="M32 4L57 18v29L32 61 7 47V18Z"/>
 <path fill="url(#edge)" stroke="#087344" stroke-width="1.6" d="M32 3L57 17v28L32 59 7 45V17Z"/>
 <path fill="url(#face)" stroke="#047441" stroke-width="2.4" d="M32 10L50 20.5v21L32 52 14 41.5v-21Z"/>
 <path d="M16 22L32 13l16 9" fill="none" stroke="#afffb4" stroke-width="2"/>
 <rect x="23" y="22" width="18" height="18" rx="1.5" fill="#036737"/>
 <rect x="25" y="25" width="14" height="14" rx=".5" fill="#edfff5"/>
</svg>`);

export const IconVersions=createContext<Record<string,string>>({});
export function GameIcon({id,code,loading}:{id:number,code?:string,loading?:'lazy'|'eager'}){
 const key=code||service(id)?.code||'';
 const version=useContext(IconVersions)[key];
 const custom=version?'/api/shop?gameIcon='+encodeURIComponent(key)+'&v='+version:'';
 const original='/games/'+(id>=1000&&!key.startsWith('PIN_')?encodeURIComponent(key):id)+'.webp';
 const [failed,setFailed]=useState('');
 const src=id===robloxUsernameId&&!code?robuxIcon:custom&&failed!==custom?custom:original;
 return <img loading={loading} alt="" src={src} onError={e=>{
  if(src===custom)setFailed(src);
  else if(!e.currentTarget.src.endsWith('/mascot.webp'))e.currentTarget.src='/mascot.webp';
 }}/>;
}
