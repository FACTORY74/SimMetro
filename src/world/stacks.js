import {containerFloorContains,industrialItems,isIndustrial} from './industrial.js';
import {buildCommercialPlan,isCommercialPlan} from './commercial-plans.js';
import {buildHousePlan} from './house-plans.js';
import {isInteriorItem} from './interior-items.js';

// A floor is the root of a stack. Only the direct child needs the storey.
// Derive the room from local coordinates so edits never leave a stale room ID.
export function floorRoom(plan,level,x,z){
 if(!plan||!Number.isInteger(level)||level<0||level>=plan.levels)return;
 const flight=plan.flights[level-1];
 if(flight&&Math.abs(x-flight.x)<flight.w/2&&z>flight.end&&z<flight.start)return;
 return plan.rooms.find(r=>r.level===level&&x>=r.x1&&x<=r.x2&&z>=r.z1&&z<=r.z2);
}
export function clearSupport(r){
 delete r.supportId;delete r.floorLevel;delete r.supportSurface;
}

const props=new Set(['pallet','bench','litter-bin','postbox','planter','picnic-table','bicycle','road-sign','lamppost']);
export function stackable(kind){
 return props.has(kind)||kind==='interior-custom'||isInteriorItem(kind)||isIndustrial(kind)&&!industrialItems[kind][3];
}
export function floorPlaceable(kind,plan){
 return stackable(kind)||kind==='forklift'&&!!plan?.industrial;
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
 const byId=new Map(records.map(r=>[r.id,r])),done=new Set(),plans=new Map();
 for(let r of records){
  if(r.floorLevel!==undefined&&r.supportId===undefined)return false;
  if(r.supportSurface!==undefined&&(r.supportSurface!=='container-floor'||r.supportId===undefined||r.floorLevel!==undefined))return false;
  if(r.supportId===undefined)continue;
  const path=new Set();
  while(r.supportId!==undefined&&!done.has(r.id)){
   if(path.has(r.id)||!stackable(r.kind)&&!(r.kind==='forklift'&&r.floorLevel!==undefined))return false;
   path.add(r.id);
   const child=r;
   r=byId.get(child.supportId);
   if(child.supportSurface==='container-floor'&&
    (!r||r.kind!=='iso-container'||!containerFloorContains(r,child.x,child.z)))return false;
   if(child.floorLevel!==undefined){
    if(!r||r.supportId!==undefined||!(r.kind==='house'||isCommercialPlan(r.kind)))return false;
    if(!plans.has(r.id))plans.set(r.id,r.kind==='house'?buildHousePlan(r.seed,r.housePlan):buildCommercialPlan(r.kind,r.seed,r.commercialPlan,r.shed??r.greenhouse??r.hall));
    if(!floorPlaceable(child.kind,plans.get(r.id)))return false;
    const dx=child.x-r.x,dz=child.z-r.z,c=Math.cos(r.yaw),s=Math.sin(r.yaw);
    if(!floorRoom(plans.get(r.id),child.floorLevel,c*dx-s*dz,s*dx+c*dz))return false;
    break;
   }
   if(!r||!stackable(r.kind))return false;
  }
  for(const id of path)done.add(id);
 }
 return true;
}
