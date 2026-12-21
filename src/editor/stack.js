import * as T from 'three';
import {stackable} from '../world/stacks.js';

const decks=new Set(['pallet','iso-container','crate']);
const vertical=new T.Vector3(0,1,0);

export function supportPoint(base,x,z){
 if(!base?.bounds)return;
 const {min,max}=base.bounds;
 const local=new T.Vector3(x-base.r.x,0,z-base.r.z).applyAxisAngle(vertical,-base.r.yaw);
 if(local.x<min.x-.001||local.x>max.x+.001||local.z<min.z-.001||local.z>max.z+.001)return;
 local.y=max.y;
 if(decks.has(base.r.kind))return local;
 local.y+=1;
 base.group.updateWorldMatrix(true,false);
 const start=base.group.localToWorld(local);
 const down=new T.Vector3(0,-1,0).applyQuaternion(base.group.quaternion);
 const hit=new T.Raycaster(start,down).intersectObject(base.group,true)[0];
 if(hit)return base.group.worldToLocal(hit.point);
}
export function restOn(e,base){
 const point=supportPoint(base,e.r.x,e.r.z);
 if(!point||!e.bounds)return false;
 point.y-=e.bounds.min.y;
 point.applyQuaternion(base.group.quaternion);
 const p=base.renderPosition??base.r;
 e.renderPosition={x:p.x+point.x,z:p.z+point.z};
 e.y=base.y+point.y;
 e.group.quaternion.copy(base.group.quaternion);
 e.group.rotateY(e.r.yaw-base.r.yaw);
 return true;
}
export function dropTarget(ray,ground,entities,kind,exclude){
 if(!stackable(kind))return;
 let nearest=ground.distance,base,point;
 for(const e of entities.values()){
  if(!e.bounds||exclude?.has(e.r.id))continue;
  const group=e.group;
  group.updateWorldMatrix(true,false);
  const localRay=ray.ray.clone().applyMatrix4(group.matrixWorld.clone().invert());
  const local=localRay.intersectBox(e.bounds,new T.Vector3());
  if(!local||local.distanceTo(localRay.origin)>nearest)continue;
  if(!decks.has(e.r.kind)){
   const hit=ray.intersectObject(group,true)[0];
   if(!hit||hit.distance>nearest)continue;
   local.copy(group.worldToLocal(hit.point));
  }
  nearest=local.distanceTo(localRay.origin);base=e;point=local;
 }
 if(!base)return;
 const r=base.r,aligned=kind===r.kind&&decks.has(kind);
 if(aligned||Math.hypot(point.x,point.z)<.18||decks.has(r.kind)&&point.y<base.bounds.max.y-.001)point.set(0,0,0);
 point.applyAxisAngle(vertical,r.yaw);
 const x=r.x+point.x,z=r.z+point.z;
 if(!supportPoint(base,x,z))return;
 return {x,z,supportId:r.id,...(aligned?{yaw:r.yaw}:{})};
}
