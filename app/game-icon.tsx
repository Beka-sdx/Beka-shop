"use client";
import {createContext,useContext,useState} from 'react';
import {service} from './catalog';

export const IconVersions=createContext<Record<string,string>>({});
export function GameIcon({id,code,loading}:{id:number,code?:string,loading?:'lazy'|'eager'}){
 const key=code||service(id)?.code||'';
 const version=useContext(IconVersions)[key];
 const custom=version?'/api/shop?gameIcon='+encodeURIComponent(key)+'&v='+version:'';
 const original=id>=9000&&id<10000?'/mascot.webp':'/games/'+(id>=1000?encodeURIComponent(key):id)+'.webp';
 const [failed,setFailed]=useState('');
 const src=custom&&failed!==custom?custom:original;
 return <img loading={loading} alt="" src={src} onError={e=>{
  if(src===custom)setFailed(src);
  else if(!e.currentTarget.src.endsWith('/mascot.webp'))e.currentTarget.src='/mascot.webp';
 }}/>;
}
