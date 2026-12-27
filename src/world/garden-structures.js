import {rng} from './world.js';

export function gardenPlan(kind,seed=0){
 const random=rng(seed),variant=(Math.trunc(seed)%6+6)%6;
 const gazebo=kind==='gazebo',sides=gazebo?[4,8,6][variant%3]:0;
 const w=gazebo?3+random()*1.4:3.2+random()*1.6;
 const d=gazebo?w:variant%3===2?6+random()*1.6:2.7+random()*1.7;
 const posts=[];
 if(gazebo){
  const radius=w/2/Math.cos(Math.PI/sides);
  for(let i=0;i<sides;i++){
   const a=(i+.5)*2*Math.PI/sides;
   posts.push({x:radius*Math.sin(a),z:radius*Math.cos(a)});
  }
 }else{
  for(const sign of [-1,1])for(const z of d>5?[-d/2,0,d/2]:[-d/2,d/2])
   posts.push({x:sign*w/2,z});
 }
 const timber=[0xa26a40,0xf0e7d2,0x775039,0x4c6559,0xbc8650,0x42474a][variant];
 const roof=[0x49585e,0x427064,0xac573f,0x6b4937][Math.floor(random()*4)];
 return {w,d,posts,sides,timber,roof,vines:!gazebo&&variant%2===1};
}

// Local post positions share the building yaw convention. The frame stays
// horizontal while each foot reaches its own patch of ground.
export function postLevels(plan,record,height){
 const {x,z,yaw}=record,c=Math.cos(yaw),s=Math.sin(yaw);
 const feet=plan.posts.map(p=>height(x+c*p.x+s*p.z,z-s*p.x+c*p.z));
 const top=Math.max(height(x,z),...feet);
 return {top,offsets:feet.map(y=>y-top)};
}

export function underGazebo(plan,record,eye,base){
 if(!plan.sides||eye.y>base+2.52)return false;
 const dx=eye.x-record.x,dz=eye.z-record.z,r=plan.w/2+.3;
 if(Math.abs(dx)>r*1.5||Math.abs(dz)>r*1.5)return false;
 for(let i=0;i<plan.sides;i++){
  const a=record.yaw+i*2*Math.PI/plan.sides;
  if(dx*Math.sin(a)+dz*Math.cos(a)>r)return false;
 }
 return true;
}
