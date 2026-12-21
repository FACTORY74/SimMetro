// The scope identifies a world on this origin. Keep just one revision per
// world, so returning to an older publication cannot revive a stale position.
export function createPlayerPosition(scope,revision,getStorage=()=>localStorage){
 const key='simmetro-player-position:'+scope;
 let last=null;

 function valid(p){
  return p?.revision===revision&&[p.x,p.y,p.z,p.yaw,p.pitch].every(Number.isFinite)&&
   Math.abs(p.x)<1e12&&Math.abs(p.z)<1e12&&Math.abs(p.y)<1e12&&Math.abs(p.pitch)<=1.5;
 }

 function clear(){
  last=null;
  try{getStorage().removeItem(key);}catch{} // Storage may be disabled.
 }

 function load(){
  try{
   const raw=getStorage().getItem(key);
   if(raw===null)return null;
   const p=JSON.parse(raw);
   if(valid(p)){
    last=raw;
    return p;
   }
  }catch{}
  clear();
  return null;
 }

 function save({x,y,z},yaw,pitch){
  const position={revision,x,y,z,yaw,pitch};
  if(!valid(position))return;
  const raw=JSON.stringify(position);
  if(raw===last)return;
  try{
   const storage=getStorage();
   // A still-open tab may be running an older world than another tab.
   const current=storage.getItem(key);
   if(current!==null&&current!==last&&JSON.parse(current).revision!==revision)return;
   storage.setItem(key,raw);
   last=raw;
  }catch{} // A full or unavailable store must never interrupt walking.
 }

 function changeRevision(next){
  if(next===revision)return;
  clear();
  revision=next;
 }

 return {load,save,clear,changeRevision};
}
