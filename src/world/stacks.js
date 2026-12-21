import {industrialItems,isIndustrial} from './industrial.js';

const props=new Set(['pallet','bench','litter-bin','postbox','planter','picnic-table','bicycle','road-sign','lamppost']);
export function stackable(kind){
 return props.has(kind)||isIndustrial(kind)&&!industrialItems[kind][3];
}
export function stackAbove(records,id){
 const children=new Map();
 for(const r of records)if(r.supportId!==undefined){
  if(!children.has(r.supportId))children.set(r.supportId,[]);
  children.get(r.supportId).push(r);
 }
 const seen=new Set([id]),result=[];
 for(const key of seen)for(const child of children.get(key)??[]){
  if(seen.has(child.id))continue;
  seen.add(child.id);result.push(child);
 }
 return result;
}
export function carryStack(items,from,to){
 const turn=to.yaw-from.yaw,c=Math.cos(turn),s=Math.sin(turn);
 for(const item of items){
  const x=item.x-from.x,z=item.z-from.z;
  item.x=to.x+c*x+s*z;
  item.z=to.z-s*x+c*z;
  item.yaw+=turn;
 }
}
export function validStacks(records){
 const byId=new Map(records.map(r=>[r.id,r])),done=new Set();
 for(let r of records){
  if(r.supportId===undefined)continue;
  const path=new Set();
  while(r.supportId!==undefined&&!done.has(r.id)){
   if(path.has(r.id)||!stackable(r.kind))return false;
   path.add(r.id);
   r=byId.get(r.supportId);
   if(!r||!stackable(r.kind))return false;
  }
  for(const id of path)done.add(id);
 }
 return true;
}
