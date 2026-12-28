import {CHUNK} from '../world/world.js';
import {objectChunksNear} from '../world/object-chunks.js';

// Read-only prefetch of object chunks for proxies, well beyond the radius of
// the full detail stream. Cells are delivered one at a time, nearest first.
export function createProxyCells(manifest,load,{onLoad,onUnload,range=900,concurrency=4,retryMs=5000,now=()=>performance.now()}){
 const active=new Set(),loading=new Set(),failed=new Map();
 let wanted=[],wantedSet=new Set(),centre=null,disposed=false;
 function pump(){
  for(const key of wanted){
   if(disposed||loading.size>=concurrency)return;
   if(active.has(key)||loading.has(key)||failed.get(key)>now())continue;
   loading.add(key);
   load(key).then(chunk=>{
    if(disposed||!wantedSet.has(key))return;
    active.add(key);onLoad(key,chunk);
   }).catch(error=>{
    failed.set(key,now()+retryMs);
    console.warn(`Proxy cell ${key} failed, retrying shortly`,error);
   }).finally(()=>{loading.delete(key);pump();});
  }
 }
 return {
  update({x,z}){
   if(!centre||Math.hypot(x-centre.x,z-centre.z)>CHUNK/2){
    centre={x,z};
    const distance=key=>{
     const [i,j]=key.split(',').map(Number);
     return Math.hypot((i+.5)*CHUNK-x,(j+.5)*CHUNK-z);
    };
    wanted=objectChunksNear(manifest,centre,range).sort((a,b)=>distance(a)-distance(b));
    wantedSet=new Set(wanted);
    for(const key of active)if(!wantedSet.has(key)){active.delete(key);onUnload(key);}
   }
   pump();
  },
  dispose(){disposed=true;}
 };
}
