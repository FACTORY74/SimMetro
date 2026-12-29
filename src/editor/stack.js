import * as T from 'three';
import {isHouseplant} from '../world/interior-items.js';
import {containerFloorContains,containerFloorHeight} from '../world/industrial.js';
import {roomCeiling} from '../world/interior-lighting.js';
import {stackable,floorPlaceable,floorRoom} from '../world/stacks.js';

const decks=new Set(['pallet','iso-container','crate']);
const vertical=new T.Vector3(0,1,0);

// Ground-floor finish is 4 mm above the foundation in both building meshes.
const floorY=(plan,level)=>level?level*plan.rise:.004;
export function supportPoint(base,x,z,level,surface){
 if(!base)return;
 const local=new T.Vector3(x-base.r.x,0,z-base.r.z).applyAxisAngle(vertical,-base.r.yaw);
 if(surface==='container-floor'){
  if(base.r.kind!=='iso-container'||!containerFloorContains(base.r,x,z))return;
  local.y=containerFloorHeight;
  return local;
 }
 if(level!==undefined){
  if(!floorRoom(base.plan,level,local.x,local.z))return;
  local.y=floorY(base.plan,level);
  return local;
 }
 if(!base.bounds)return;
 const {min,max}=base.bounds;
 if(local.x<min.x-.001||local.x>max.x+.001||local.z<min.z-.001||local.z>max.z+.001)return;
 local.y=max.y;
 if(decks.has(base.r.kind))return local;
 local.y+=1;
 // Streaming builds the whole stack before the first render. Raycasting
 // reads the child meshes' matrixWorld, which still points at the origin
 // unless we propagate the support's transform through its descendants.
 base.group.updateWorldMatrix(true,true);
 const start=base.group.localToWorld(local);
 const down=new T.Vector3(0,-1,0).applyQuaternion(base.group.quaternion);
 const hit=new T.Raycaster(start,down).intersectObject(base.group,true)[0];
 if(hit)return base.group.worldToLocal(hit.point);
}
export function restOn(e,base){
 const point=supportPoint(base,e.r.x,e.r.z,e.r.floorLevel,e.r.supportSurface);
 if(!point||!e.bounds)return false;
 point.y+=(e.r.floorLevel===undefined?0:e.r.interiorElevation??0)-e.bounds.min.y;
 point.applyQuaternion(base.group.quaternion);
 const p=base.renderPosition??base.r;
 e.renderPosition={x:p.x+point.x,z:p.z+point.z};
 e.y=base.y+point.y;
 e.group.quaternion.copy(base.group.quaternion);
 e.group.rotateY(e.r.yaw-base.r.yaw);
 return true;
}
export function dropTarget(ray,ground,entities,kind,exclude){
 if(!stackable(kind)&&kind!=='forklift')return;
 const tabletop=isHouseplant(kind)&&kind!=='interior-plant-floor'||kind==='interior-monitor'||kind==='interior-table-lamp';
 const ceiling=kind==='interior-ceiling-light';
 let nearest=ground?.distance??Infinity,base,point,floor;
 for(const e of entities.values()){
  if(exclude?.has(e.r.id))continue;
  const group=e.group;
  // Intersect finite room slabs directly, independent of streamed furnishings.
  // The ray and group use the floating origin, saved coordinates use world metres.
  if(e.plan?.rooms&&floorPlaceable(kind,e.plan)&&ray.ray.direction.y<0){
   const {origin,direction}=ray.ray,{plan,r}=e;
   // Built-in tables and sills are part of the building, so save the
   // surface height relative to its storey instead of a mesh instance ID.
   if(tabletop&&group.visible&&
    ray.ray.distanceToPoint(group.position)<Math.hypot(e.w,e.d,plan.rise*plan.levels)){
    group.updateWorldMatrix(true,true);
    for(const hit of ray.intersectObject(group,true)){
     if(hit.distance>=nearest)break;
     if(hit.face?.normal.y<.99||!hit.object.visible)continue;
     const height=hit.point.y-group.position.y,level=Math.floor(height/plan.rise);
     const elevation=height-floorY(plan,level);
     if(elevation<.1||elevation>2.1)continue;
     const x=r.x+hit.point.x-group.position.x,z=r.z+hit.point.z-group.position.z;
     if(!supportPoint(e,x,z,level))continue;
     nearest=hit.distance;base=null;
     floor={x,z,supportId:r.id,floorLevel:level,interiorElevation:elevation};
     break;
    }
   }
   for(let level=plan.levels-1;level>=0;level--){
    const t=(group.position.y+floorY(plan,level)-origin.y)/direction.y;
    if(t<0||t>=nearest)continue;
    const dx=origin.x+direction.x*t-group.position.x,dz=origin.z+direction.z*t-group.position.z;
    if(Math.abs(dx)>e.w+e.d||Math.abs(dz)>e.w+e.d)continue;
    const x=r.x+dx,z=r.z+dz;
    const local=supportPoint(e,x,z,level);
    if(!local)continue;
    nearest=t;floor={x,z,supportId:r.id,floorLevel:level};base=null;
    if(ceiling){
     const room=floorRoom(plan,level,local.x,local.z);
     floor.interiorElevation=roomCeiling(plan,room)-.08-(level?0:.004);
    }else if(tabletop||isHouseplant(kind))floor.interiorElevation=0;
    break;
   }
  }
  if(ceiling||!stackable(kind)||!e.bounds||!group.visible)continue;
  group.updateWorldMatrix(true,false);
  const localRay=ray.ray.clone().applyMatrix4(group.matrixWorld.clone().invert());
  const local=localRay.intersectBox(e.bounds,new T.Vector3());
  if(!local||local.distanceTo(localRay.origin)>nearest)continue;
  if(e.r.kind==='iso-container'&&localRay.direction.y<0){
   const inside=localRay.intersectPlane(new T.Plane(vertical,-containerFloorHeight),new T.Vector3());
   if(inside){
    const position=inside.clone().applyAxisAngle(vertical,e.r.yaw);
    const x=e.r.x+position.x,z=e.r.z+position.z,distance=inside.distanceTo(localRay.origin);
    if(distance<nearest&&containerFloorContains(e.r,x,z)){
     group.updateWorldMatrix(false,true);
     const hit=ray.intersectObject(group,true)[0];
     if(!hit||hit.distance>=distance-.005){
      nearest=distance;floor={x,z,supportId:e.r.id,supportSurface:'container-floor'};base=null;
      continue;
     }
    }
   }
  }
  if(!decks.has(e.r.kind)){
   // Only update descendants after the cheap bounding box test succeeds.
   group.updateWorldMatrix(false,true);
   const hit=ray.intersectObject(group,true)[0];
   if(!hit||hit.distance>nearest)continue;
   local.copy(group.worldToLocal(hit.point));
  }
  nearest=local.distanceTo(localRay.origin);base=e;point=local;
 }
 if(!base)return floor;
 const r=base.r,aligned=kind===r.kind&&decks.has(kind);
 if(aligned||Math.hypot(point.x,point.z)<.18||decks.has(r.kind)&&point.y<base.bounds.max.y-.001)point.set(0,0,0);
 point.applyAxisAngle(vertical,r.yaw);
 const x=r.x+point.x,z=r.z+point.z;
 if(!supportPoint(base,x,z))return floor;
 return {x,z,supportId:r.id,...(aligned?{yaw:r.yaw}:{})};
}
