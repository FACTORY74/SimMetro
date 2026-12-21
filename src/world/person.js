export const personDefaults=Object.freeze({height:1.75,gender:'neutral',pose:'walk',walkDistance:6,walkSpeed:1.05});
export function personSettings(options={}){
 const settings={...personDefaults,...options};
 return {...settings,seatHeight:options.seatHeight??settings.height*.25};
}
export function validPerson(options){
 if(options===undefined)return true;
 if(!options||typeof options!=='object'||Array.isArray(options))return false;
 const p=personSettings(options);
 return [p.height,p.walkDistance,p.walkSpeed,p.seatHeight].every(Number.isFinite)&&
  p.height>=.8&&p.height<=2.4&&['neutral','female','male'].includes(p.gender)&&
  ['stand','walk','sit'].includes(p.pose)&&p.walkDistance>=2&&p.walkDistance<=20&&
  p.walkSpeed>=.2&&p.walkSpeed<=1.8&&p.seatHeight>=.1&&p.seatHeight<=p.height*.35;
}
export function personDimensions(options){
 if(!validPerson(options))throw Error('Invalid mannequin parameters.');
 const p=personSettings(options),h=p.height;
 const widths={neutral:[.23,.18],female:[.215,.195],male:[.245,.175]}[p.gender];
 return {...p,shoulders:h*widths[0],hips:h*widths[1],thigh:h*.235,shin:h*.245,
  upperArm:h*.18,forearm:h*.16,ankle:h*.035,footWidth:h*.07,footLength:h*.16,stride:h*.26};
}
const add=(a,b)=>({x:a.x+b.x,y:a.y+b.y,z:a.z+b.z});
const subtract=(a,b)=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z});
const scale=(a,s)=>({x:a.x*s,y:a.y*s,z:a.z*s});
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
const length=a=>Math.hypot(a.x,a.y,a.z);
const unit=a=>scale(a,1/length(a));
const cross=(a,b)=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x});
const mix=(a,b,t)=>add(scale(a,1-t),scale(b,t));
const smooth=t=>t*t*(3-2*t);

export function solveTwoBone(origin,target,upper,lower,pole={x:0,y:0,z:1}){
 if(![...Object.values(origin),...Object.values(target),...Object.values(pole),upper,lower].every(Number.isFinite)||upper<=0||lower<=0)
  throw Error('Two-bone IK needs finite positions and positive limb lengths.');
 const delta=subtract(target,origin),distance=length(delta),direction=distance>1e-9?scale(delta,1/distance):{x:0,y:-1,z:0};
 const reach=Math.max(Math.abs(upper-lower)+1e-9,Math.min(upper+lower-1e-9,distance));
 let bend=subtract(pole,scale(direction,dot(pole,direction)));
 if(length(bend)<1e-8){
  const fallback=Math.abs(direction.x)<.9?{x:1,y:0,z:0}:{x:0,y:1,z:0};
  bend=subtract(fallback,scale(direction,dot(fallback,direction)));
 }
 const along=(upper*upper-lower*lower+reach*reach)/(2*reach);
 const joint=add(origin,add(scale(direction,along),scale(unit(bend),Math.sqrt(Math.max(0,upper*upper-along*along)))));
 return {joint,end:add(origin,scale(direction,reach)),reachable:Math.abs(reach-distance)<1e-7};
}
function offset(root,x,z,yaw=root.yaw){
 const c=Math.cos(yaw),s=Math.sin(yaw);
 return {x:root.x+c*x+s*z,z:root.z-s*x+c*z,yaw};
}
function local(point,root){
 const c=Math.cos(root.yaw),s=Math.sin(root.yaw),x=point.x-root.x,z=point.z-root.z;
 return {x:c*x-s*z,y:point.y-root.y,z:s*x+c*z};
}
export function footBasis(normal,yaw){
 const forward={x:Math.sin(yaw),y:0,z:Math.cos(yaw)};
 const tangent=unit(subtract(forward,scale(normal,dot(forward,normal))));
 return {right:unit(cross(normal,tangent)),up:normal,forward:tangent};
}
function footContact(point,dimensions,ground,lift=0,planted=true){
 const rx=dimensions.footWidth/2,rz=dimensions.footLength/2,centre=ground(point.x,point.z);
 const probe={x:point.x+Math.sin(point.yaw)*rz,z:point.z+Math.cos(point.yaw)*rz};
 const gx=(ground(probe.x+rx,probe.z).height-ground(probe.x-rx,probe.z).height)/(2*rx);
 const gz=(ground(probe.x,probe.z+rz).height-ground(probe.x,probe.z-rz).height)/(2*rz);
 const normal=unit({x:-gx,y:1,z:-gz}),basis=footBasis(normal,point.yaw);
 let rise=0,safe=centre.walkable;
 for(const x of [-rx,rx])for(const z of [0,dimensions.footLength]){
  const corner=add(scale(basis.right,x),scale(basis.forward,z)),sample=ground(point.x+corner.x,point.z+corner.z);
  rise=Math.max(rise,sample.height-centre.height-corner.y);safe&&=sample.walkable;
 }
 const contact={x:point.x,y:centre.height+rise+lift,z:point.z};
 return {contact,position:add(contact,scale(normal,dimensions.ankle)),normal,yaw:point.yaw,planted,safe};
}
export function createPersonState(record){
 const d=personDimensions(record.person),root={x:record.x,z:record.z,yaw:record.yaw};
 const fore=d.pose==='walk'?d.stride/2:0;
 return {root,dimensions:d,distance:0,direction:1,turn:0,index:0,step:null,status:'',
  feet:{left:offset(root,-d.hips/2,-fore),right:offset(root,d.hips/2,fore)}};
}
function startStep(state,record,ground){
 const d=state.dimensions,root=state.root;
 const remaining=state.direction>0?d.walkDistance-state.distance:state.distance;
 if(remaining<1e-8&&!state.turn)state.turn=2;
 const turning=state.turn>0,distance=turning?0:Math.min(d.stride,remaining);
 const nextDistance=state.distance+distance*state.direction;
 const end=turning?{...root,yaw:root.yaw+Math.PI/2}:{
  ...offset({x:record.x,z:record.z,yaw:record.yaw},0,nextDistance),yaw:root.yaw};
 const side=state.index%2===0?'left':'right',sign=side==='left'?-1:1;
 const from=state.feet[side],to=offset(end,sign*d.hips/2,turning?0:d.stride/2);
 const startFoot=footContact(from,d,ground),endFoot=footContact(to,d,ground);
 let previous=ground(root.x,root.z).height,highest=Math.max(startFoot.contact.y,endFoot.contact.y);
 const count=Math.max(2,Math.ceil(Math.max(distance,Math.hypot(to.x-from.x,to.z-from.z))/.12));
 for(let i=0;i<=count;i++){
  const t=i/count,r=mix({...root,y:0},{...end,y:0},t),f=mix({...from,y:0},{...to,y:0},t);
  const support=ground(r.x,r.z),foot=ground(f.x,f.z);
  if(!support.walkable||!foot.walkable||Math.abs(support.height-previous)>d.height*.2||!startFoot.safe||!endFoot.safe){
   state.status='Walking route blocked: choose dry, clear ground without a steep step.';return false;
  }
  previous=support.height;highest=Math.max(highest,foot.height);
 }
 state.status='';
 state.step={start:{...root},end,from:{...from},to,side,distance,turning,elapsed:0,
  duration:turning?.4:distance/d.walkSpeed,
  lift:d.height*.06+Math.max(0,highest-Math.min(startFoot.contact.y,endFoot.contact.y))*.5,
  fromY:startFoot.contact.y,toY:endFoot.contact.y};
 return true;
}
function personPose(state,ground){
 const d=state.dimensions,h=d.height,root={...state.root,y:ground(state.root.x,state.root.z).height},feet={};
 for(const [side,sign] of [['left',-1],['right',1]]){
  let point=state.feet[side],lift=0,planted=true;
  if(d.pose==='sit')point=offset(root,sign*d.hips/2,d.thigh*.94);
  else if(state.step?.side===side){
   const t=Math.min(1,state.step.elapsed/state.step.duration/.85),u=smooth(t);
   point={...mix({...state.step.from,y:0},{...state.step.to,y:0},u),yaw:state.step.from.yaw+(state.step.to.yaw-state.step.from.yaw)*u};
   const desired=state.step.fromY*(1-u)+state.step.toY*u+state.step.lift*Math.sin(Math.PI*t);
   lift=t<1?Math.max(0,desired-footContact(point,d,ground).contact.y):0;planted=t>=1;
  }
  feet[side]=footContact(point,d,ground,lift,planted);
 }
 const left=local(feet.left.position,root),right=local(feet.right.position,root);
 let pelvis=d.pose==='sit'?d.seatHeight+d.ankle:h*.5;
 // Lower the pelvis when needed; never stretch a leg to reach a planted foot.
 for(const [foot,sign] of [[left,-1],[right,1]]){
  const horizontal=(foot.x-sign*d.hips/2)**2+foot.z**2,reach=d.thigh+d.shin-1e-6;
  pelvis=Math.min(pelvis,foot.y+Math.sqrt(Math.max(0,reach*reach-horizontal)));
 }
 const joints={hips:{x:0,y:pelvis,z:0},spine:{x:0,y:pelvis+h*.13,z:0},
  chest:{x:0,y:pelvis+h*.28,z:0},neck:{x:0,y:pelvis+h*.35,z:0},head:{x:0,y:pelvis+h*.43,z:0}};
 let reachable=true;
 for(const [side,sign,foot] of [['left',-1,left],['right',1,right]]){
  const hip={x:sign*d.hips/2,y:pelvis,z:0},leg=solveTwoBone(hip,foot,d.thigh,d.shin);
  joints[`${side}UpperLeg`]=hip;joints[`${side}LowerLeg`]=leg.joint;joints[`${side}Foot`]=leg.end;
  const shoulder={x:sign*d.shoulders/2,y:joints.chest.y,z:0};
  const hand=d.pose==='sit'?{x:leg.joint.x,y:leg.joint.y+h*.03,z:leg.joint.z-h*.025}:
   {x:shoulder.x+sign*h*.015,y:shoulder.y-h*.31,z:d.pose==='walk'?-foot.z*.65:0};
  const arm=solveTwoBone(shoulder,hand,d.upperArm,d.forearm,{x:sign*.2,y:0,z:-1});
  joints[`${side}UpperArm`]=shoulder;joints[`${side}LowerArm`]=arm.joint;joints[`${side}Hand`]=arm.end;
  reachable&&=leg.reachable;
 }
 const status=!reachable?'Terrain exceeds the mannequin leg reach.':Object.values(feet).some(f=>!f.safe)?'Feet need dry, unobstructed support.':state.status;
 return {position:{x:root.x,y:root.y,z:root.z},yaw:root.yaw,joints,feet,status};
}
export function stepPerson(state,record,dt,ground,withPose=true){
 if(!Number.isFinite(dt)||dt<0)throw Error('Mannequin animation needs a non-negative time step.');
 if(state.dimensions.pose==='walk'){
  let remaining=dt;
  while(true){
   if(!state.step&&!startStep(state,record,ground))break;
   const step=state.step,advance=Math.min(remaining,step.duration-step.elapsed);
   step.elapsed+=advance;remaining-=advance;
   const t=Math.min(1,step.elapsed/step.duration);
   state.root={...mix({...step.start,y:0},{...step.end,y:0},t),yaw:step.start.yaw+(step.end.yaw-step.start.yaw)*smooth(t)};
   if(t<1)break;
   state.feet[step.side]={...step.to};state.index++;state.distance+=step.distance*state.direction;
   if(step.turning&&!--state.turn)state.direction*=-1;
   state.step=null;
   if(remaining<=1e-9)break;
  }
 }
 if(withPose)return personPose(state,ground);
 return {position:{x:state.root.x,y:ground(state.root.x,state.root.z).height,z:state.root.z},yaw:state.root.yaw,status:state.status};
}
