import {lowObstacle} from './obstacles.js';

export const climbLimit=1.8;
const jumpHeight=4.5**2/(2*9.8);
const inset=.22,reach=1.05;
const smooth=t=>t*t*(3-2*t);

// Find a place for both feet inside a rectangular top, in the direction of travel.
export function climbLanding(point,direction,box){
 const length=Math.hypot(direction.x,direction.z);
 if(length<1e-6)return null;
 const c=Math.cos(box.yaw),s=Math.sin(box.yaw);
 const dx=point.x-box.x,dz=point.z-box.z;
 const p=[c*dx-s*dz,s*dx+c*dz];
 const d=[(c*direction.x-s*direction.z)/length,(s*direction.x+c*direction.z)/length];
 const bounds=[[box.minX+inset,box.maxX-inset],[box.minZ+inset,box.maxZ-inset]];
 let enter=0,leave=reach;
 for(let axis=0;axis<2;axis++){
  const [min,max]=bounds[axis];
  if(min>max)return null;
  if(Math.abs(d[axis])<1e-9){
   if(p[axis]<min||p[axis]>max)return null;
  }else{
   const a=(min-p[axis])/d[axis],b=(max-p[axis])/d[axis];
   enter=Math.max(enter,Math.min(a,b));leave=Math.min(leave,Math.max(a,b));
  }
 }
 if(enter>leave||enter<=0)return null;
 return {x:point.x+direction.x/length*enter,y:box.top,z:point.z+direction.z/length*enter};
}

export function findClimb(point,direction,startY,boxes,blocked,supported){
 for(const box of boxes){
  const height=box.top-startY;
  if(lowObstacle(height)||height<=jumpHeight||height>climbLimit||box.top-point.y>1.35)continue;
  const target=climbLanding(point,direction,box);
  if(!target||!blocked(box,target)||!supported(box,target))continue;
  return {start:{...point},target,box,progress:0};
 }
 return null;
}

export function hitsHighEdge(point,direction,startY,boxes,blocked){
 return boxes.some(box=>{
  if(box.top-startY<=climbLimit)return false;
  const target=climbLanding(point,direction,box);
  return target&&blocked(box,target);
 });
}

export function stepClimb(climb,dt){
 climb.progress=Math.min(1,climb.progress+dt/.8);
 const up=smooth(Math.min(1,climb.progress/.65));
 const across=smooth(Math.max(0,(climb.progress-.45)/.55));
 const {start,target}=climb;
 return {x:start.x+(target.x-start.x)*across,y:start.y+(target.y-start.y)*up,
  z:start.z+(target.z-start.z)*across};
}
