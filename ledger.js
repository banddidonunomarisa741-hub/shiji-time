/* Times are epoch milliseconds. Dates exposed to the UI always use UTC+8.
   A switch paints [start, infinity). Corrections paint finite ranges. On
   merge, the ordering (operation time, random id) resolves overlapping edits
   identically on both devices. An undo cancels an operation, not a timeline. */
(function(){
'use strict';
const DAY=86400000,offset=28800000,lower=Date.UTC(2000,0,1),upper=Date.UTC(2100,0,1);
const day=t=>new Date(t+offset).toISOString().slice(0,10);
const start=d=>Date.parse(d+'T00:00:00+08:00');
const stamp=t=>new Date(t+offset).toISOString().slice(0,19);
const fmt=(t,sec=false)=>stamp(t).slice(11,sec?19:16);
const jump=(d,n)=>day(start(d)+DAY*n);
const parse=s=>Date.parse(s+'+08:00');
const kinds={meal:'meal',rest:'rest',blank:'rest',stroll:'rest',walk:'rest',sleep:'rest',work:'work',video:'fun',game:'fun',off:'off'};
const names={meal:'吃饭',rest:'休息',blank:'放空',stroll:'散步',walk:'走路',sleep:'睡觉',work:'工作',video:'短视频',game:'玩游戏',off:'未记录'};
function id(){return Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('')}
const isId=k=>typeof k==='string'&&/^[a-f0-9]{24}$/.test(k);
function validTime(t){return Number.isSafeInteger(t)&&t>=lower&&t<upper}
function normal(o){
 if(!o||!isId(o.id)||!validTime(o.at)||o.at>Date.now()+DAY)return null;
 if(isId(o.undo)&&!o.parts)return {id:o.id,at:o.at,undo:o.undo};
 if(!Array.isArray(o.parts)||!o.parts.length||o.parts.length>4)return null;
 let parts=[];
 for(let a of o.parts){
   if(!a||typeof a.k!=='string'||!Object.hasOwn(kinds,a.k)||!validTime(a.s)||a.s>o.at+60000||
      (a.e!==0&&(!validTime(a.e)||a.e<=a.s||a.e>o.at+60000)))return null;
   parts.push({s:a.s,e:a.e,k:a.k});
 }
 return {id:o.id,at:o.at,parts}
}
function op(parts,at=Date.now()){return {id:id(),at,parts}}
function undo(o){return {id:id(),at:Date.now(),undo:o.id}}
function paint(arr,{s,e,k}){
 e=e||Infinity;
 let l=0,r=arr.length;
 while(l<r){let m=(l+r)>>>1;if(arr[m].e<=s)l=m+1;else r=m}
 let j=l,replace=[];
 if(arr[l]&&arr[l].s<s)replace.push({...arr[l],e:s});
 if(k!=='off')replace.push({s,e,k});
 while(j<arr.length&&arr[j].s<e)j++;
 if(j>l&&arr[j-1].e>e)replace.push({...arr[j-1],s:e});
 arr.splice(l,j-l,...replace)
}
function project(items){
 const muted=new Set(items.filter(o=>o.undo).map(o=>o.undo)),arr=[],out=[];
 for(let o of [...items].sort((a,b)=>a.at-b.at||(a.id<b.id?-1:a.id>b.id?1:0))){
    if(o.undo||muted.has(o.id))continue;
    for(let part of o.parts)paint(arr,part)
 }
 for(let row of arr){
   let p=out.at(-1);
   if(p&&p.e===row.s&&p.k===row.k)p.e=row.e;else out.push(row)
 }
 return out
}
function range(rows,from,to,now=Date.now()){
 let clips=[],sum=0,totals={meal:0,rest:0,work:0,fun:0},by={};
 to=Math.min(to,now);
 for(let row of rows){
    if(row.e<=from)continue;
    if(row.s>to)break;
    const s=Math.max(row.s,from),e=Math.min(row.e,to),ms=e-s;
    if(ms<=0)continue;
    clips.push({s,e,k:row.k,original:row});
    sum+=ms;totals[kinds[row.k]]+=ms;by[row.k]=(by[row.k]||0)+ms;
 }
 return {clips,sum,totals,by,missing:Math.max(0,to-from-sum)}
}
// Point events have their own store. A still-open 1.0 tab can keep projecting
// durations, and an older backup never receives a fake time interval.
function normalYawn(o){
 if(!o||o.kind!=='yawn'||!isId(o.id)||!isId(o.target)||!validTime(o.at)||
    o.at>Date.now()+DAY||!validTime(o.when)||o.when>o.at+60000||typeof o.deleted!=='boolean')return null;
 return {id:o.id,kind:'yawn',target:o.target,at:o.at,when:o.when,deleted:o.deleted}
}
function yawn(when=Date.now(),prev=null,deleted=false){
 const key=id();
 return {id:key,kind:'yawn',target:prev?.target||key,
   at:prev?Math.max(Date.now(),prev.at+1):when,when,deleted}
}
function yawnList(items){
 const last=new Map();
 for(const item of items){
   const p=last.get(item.target);
   if(!p||item.at>p.at||(p.at===item.at&&item.id>p.id))last.set(item.target,item)
 }
 return [...last.values()].filter(x=>!x.deleted).sort((a,b)=>b.when-a.when||b.id.localeCompare(a.id))
}
function openStore(onchange,point=false){
 let entries=new Map(),db;
 const ch=typeof BroadcastChannel==='function'?new BroadcastChannel(point?'shiji-yawns-v1':'shiji-events-v1'):null;
 const load=()=>new Promise((resolve,reject)=>{
    const read=db.transaction('events').objectStore('events').getAll();
    read.onsuccess=()=>{let changed=false;for(let item of read.result)if(!entries.has(item.id)){entries.set(item.id,item);changed=true}resolve(changed)};
    read.onerror=()=>reject(read.error)
 });
 async function init(){
   db=await new Promise((resolve,reject)=>{
    const request=indexedDB.open(point?'shiji-yawn-points-v1':'shiji-time-v1',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('events',{keyPath:'id'});
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error)
   });
   db.onversionchange=()=>db.close();
   if(ch)ch.onmessage=async()=>{if(await load())onchange('tab')};
   await load();
 }
 async function merge(items,source='peer'){
   if(!Array.isArray(items)||items.length>120000)throw Error('数据格式不匹配');
   const next=new Map();
   for(let v of items){
     if(v&&entries.has(v.id))continue;
     let o=point?normalYawn(v):normal(v);if(!o)throw Error('存在无效记录，请检查格式或设备时间');
     next.set(o.id,o);
   }
   if(!next.size)return false;
   await new Promise((resolve,reject)=>{
     const tx=db.transaction('events','readwrite'),bucket=tx.objectStore('events');
     tx.oncomplete=()=>resolve();
     tx.onabort=()=>reject(tx.error||Error('本机存储失败'));
     for(let row of next.values())bucket.put(row)
   });
   for(let o of next.values())entries.set(o.id,o);
   ch?.postMessage('changed');onchange(source);return true
 }
 return {init,merge,read:()=>Array.from(entries.values()),has:id=>entries.has(id),reload:async()=>{if(await load())onchange('tab')}}
}
globalThis.Ledger={DAY,day,start,stamp,fmt,jump,parse,kinds,names,normal,op,undo,project,range,openStore,yawn,yawnList,normalYawn}
})();
