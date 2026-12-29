import {partSeeds} from './person-appearance.js';

export const personDefaults=Object.freeze({height:1.75,gender:'neutral',pose:'walk',walkDistance:6,walkSpeed:1.05});
export const maxPartSeed=0xffffffff;
export function personSettings(options={}){
 const settings={...personDefaults,...options};
 return {...settings,seatHeight:options.seatHeight??settings.height*.25};
}
// Appearance is optional: anything left out follows the object's own seed.
const validFootpath=id=>id===undefined||typeof id==='string'&&/^[\w-]{1,100}$/.test(id);
const validLook=p=>(p.skinColour===undefined||typeof p.skinColour==='string'&&/^#[0-9a-f]{6}$/i.test(p.skinColour))&&
 partSeeds.every(key=>p[key]===undefined||Number.isInteger(p[key])&&p[key]>=0&&p[key]<=maxPartSeed);
export function validPerson(options){
 if(options===undefined)return true;
 if(!options||typeof options!=='object'||Array.isArray(options))return false;
 const p=personSettings(options);
 return validLook(p)&&validFootpath(p.footpath)&&[p.height,p.walkDistance,p.walkSpeed,p.seatHeight].every(Number.isFinite)&&
  p.height>=.8&&p.height<=2.4&&['neutral','female','male'].includes(p.gender)&&
  ['stand','walk','sit'].includes(p.pose)&&p.walkDistance>=2&&p.walkDistance<=20&&
  p.walkSpeed>=.2&&p.walkSpeed<=1.8&&p.seatHeight>=.1&&p.seatHeight<=p.height*.35;
}
export function personDimensions(options){
 if(!validPerson(options))throw Error('Invalid mannequin parameters.');
 const p=personSettings(options),h=p.height;
 const widths={neutral:[.23,.118],female:[.215,.122],male:[.245,.116]}[p.gender];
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
export function offset(root,x,z,yaw=root.yaw){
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
export function footContact(point,dimensions,ground){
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
 const contact={x:point.x,y:centre.height+rise,z:point.z};
 return {contact,position:add(contact,scale(normal,dimensions.ankle)),normal,yaw:point.yaw,planted:true,safe};
}
export const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
const keepLeft=.4;
// Where a walker belongs after `distance` metres of their walk. On a footpath they
// keep left so people pass each other, drifting to the middle to turn at the ends.
function walkPoint(state,distance,direction){
 const {route,origin}=state;
 if(!route)return offset(origin,0,distance);
 const {x,z,heading}=route.at(distance),yaw=direction>0?heading:heading+Math.PI;
 const side=keepLeft*Math.max(0,Math.min(1,distance/2,(route.length-distance)/2));
 return offset({x,z,yaw},side,0);
}
// `route` is required for records naming a footpath; see person-route.js.
export function createPersonState(record,route=null){
 const d=personDimensions(record.person);
 const state={dimensions:d,route:d.pose==='walk'&&record.person?.footpath?route:null,
  origin:{x:record.x,z:record.z,yaw:record.yaw},length:d.walkDistance,distance:0,direction:1,
  turn:0,index:0,step:null,status:'',missing:d.pose==='walk'&&!!record.person?.footpath&&!route,
  // Ground support is sampled when something changes, never per animation frame.
  rootY:undefined,contacts:{},retry:0,age:0};
 let root={...state.origin};
 if(state.route){
  state.length=route.length;state.distance=route.nearest(record.x,record.z);
  state.direction=Math.cos(record.yaw-route.at(state.distance).heading)>=0?1:-1;
  root=walkPoint(state,state.distance,state.direction);
 }
 const fore=d.pose==='walk'?d.stride/2:0;
 return Object.assign(state,{root,feet:{left:offset(root,-d.hips/2,-fore),right:offset(root,d.hips/2,fore)}});
}
const sides=[['left',-1],['right',1]],supportRefresh=1,blockedRetry=1;
function sampleSupport(state,ground){
 const d=state.dimensions;
 state.rootY??=ground(state.root.x,state.root.z).height;
 for(const [side,sign] of sides)state.contacts[side]??=footContact(
  d.pose==='sit'?offset(state.root,sign*d.hips/2,d.thigh*.94):state.feet[side],d,ground);
}
function forgetSupport(state){state.rootY=undefined;state.contacts={};}
// Split the end of a walk into two steps rather than leaving a tiny final one.
const stepLength=(remaining,stride)=>remaining>=stride*2?stride:remaining>stride?remaining/2:remaining;
function startStep(state,ground){
 const d=state.dimensions,root=state.root;
 if(state.missing){state.status='Footpath not found: check its ID.';return false;}
 const remaining=state.direction>0?state.length-state.distance:state.distance;
 if(remaining<1e-8&&!state.turn)state.turn=2;
 const turning=state.turn>0,distance=turning?0:stepLength(remaining,d.stride);
 const nextDistance=state.distance+distance*state.direction;
 let end={...root,yaw:root.yaw+Math.PI/2};
 if(!turning){
  const next=walkPoint(state,nextDistance,state.direction);
  // Follow bends the short way round; straight walks keep their heading.
  end={...next,yaw:state.route?root.yaw+wrapAngle(next.yaw-root.yaw):root.yaw};
 }
 const side=state.index%2===0?'left':'right',sign=side==='left'?-1:1;
 const from=state.feet[side],to=offset(end,sign*d.hips/2,turning?0:d.stride/2);
 const startFoot=state.contacts[side],endFoot=footContact(to,d,ground);
 let previous=state.rootY,highest=Math.max(startFoot.contact.y,endFoot.contact.y);
 const count=Math.max(2,Math.ceil(Math.max(distance,Math.hypot(to.x-from.x,to.z-from.z))/.2));
 for(let i=1;i<=count;i++){
  const t=i/count,r=mix({...root,y:0},{...end,y:0},t),f=mix({...from,y:0},{...to,y:0},t);
  const support=ground(r.x,r.z),foot=ground(f.x,f.z);
  if(!support.walkable||!foot.walkable||Math.abs(support.height-previous)>d.height*.2||!startFoot.safe||!endFoot.safe){
   state.status='Walking route blocked: choose dry, clear ground without a steep step.';return false;
  }
  previous=support.height;highest=Math.max(highest,foot.height);
 }
 state.status='';
 state.step={start:{...root},end,to,side,distance,turning,elapsed:0,
  duration:turning?.4:Math.max(.25,distance/d.walkSpeed),
  lift:d.height*.045+Math.max(0,highest-Math.min(startFoot.contact.y,endFoot.contact.y))*.5,
  startY:state.rootY,endY:previous,startFoot,endFoot};
 return true;
}
function swingFoot(step,ankle){
 const {startFoot:a,endFoot:b}=step,t=Math.min(1,step.elapsed/step.duration),u=smooth(t);
 const contact=mix(a.contact,b.contact,u);
 // Lift off and touch down with no vertical speed.
 contact.y+=step.lift*Math.sin(Math.PI*t)**2;
 const normal=unit(mix(a.normal,b.normal,u));
 return {contact,position:add(contact,scale(normal,ankle)),normal,
  yaw:a.yaw+wrapAngle(b.yaw-a.yaw)*u,planted:false,safe:a.safe&&b.safe};
}
function rootPosition(state){
 const step=state.step,t=step?Math.min(1,step.elapsed/step.duration):0;
 return {x:state.root.x,y:step?step.startY+(step.endY-step.startY)*t:state.rootY,z:state.root.z};
}
// Solve the whole body above two placed feet; `pelvis` is the preferred hip height above the root.
export function bodyPose(d,root,feet,pelvis,{lean=0,arms}={}){
 const h=d.height,left=local(feet.left.position,root),right=local(feet.right.position,root);
 // Lower the pelvis when needed; never stretch a leg to reach a planted foot.
 for(const [foot,sign] of [[left,-1],[right,1]]){
  const horizontal=(foot.x-sign*d.hips/2)**2+foot.z**2,reach=d.thigh+d.shin-1e-6;
  pelvis=Math.min(pelvis,foot.y+Math.sqrt(Math.max(0,reach*reach-horizontal)));
 }
 const joints={hips:{x:0,y:pelvis,z:0},spine:{x:0,y:pelvis+h*.13,z:0},
  chest:{x:0,y:pelvis+h*.28,z:0},neck:{x:0,y:pelvis+h*.335,z:0},head:{x:0,y:pelvis+h*.41,z:0}};
 for(const name of ['spine','chest','neck','head']){
  const joint=joints[name],length=joint.y-pelvis;
  joint.z=length*Math.sin(lean);
  joint.y=pelvis+length*Math.cos(lean);
 }
 let reachable=true;
 for(const [side,sign,foot] of [['left',-1,left],['right',1,right]]){
  const hip={x:sign*d.hips/2,y:pelvis,z:0},leg=solveTwoBone(hip,foot,d.thigh,d.shin);
  joints[`${side}UpperLeg`]=hip;joints[`${side}LowerLeg`]=leg.joint;joints[`${side}Foot`]=leg.end;
  const shoulder={...joints.chest,x:sign*d.shoulders/2};
  const hand=d.pose==='sit'?{x:leg.joint.x,y:leg.joint.y+h*.03,z:leg.joint.z-h*.025}:
   {x:shoulder.x+sign*h*.067,y:shoulder.y-h*.318,z:d.pose==='walk'?-foot.z*.65:0};
  const pole={x:sign*.2,y:0,z:-1};
  arms?.(side,sign,shoulder,hand,pole);
  const arm=solveTwoBone(shoulder,hand,d.upperArm,d.forearm,pole);
  joints[`${side}UpperArm`]=shoulder;joints[`${side}LowerArm`]=arm.joint;joints[`${side}Hand`]=arm.end;
  reachable&&=leg.reachable;
 }
 return {position:{x:root.x,y:root.y,z:root.z},yaw:root.yaw,joints,feet,reachable};
}
function personPose(state){
 const d=state.dimensions,h=d.height,root={...rootPosition(state),yaw:state.root.yaw},feet={...state.contacts},step=state.step;
 if(step)feet[step.side]=swingFoot(step,d.ankle);
 // Walking hips rise over the planted leg and keep the knees soft, so they never snap straight.
 const rise=step&&!step.turning?Math.sin(Math.PI*Math.min(1,step.elapsed/step.duration))**2:0;
 const {reachable,...pose}=bodyPose(d,root,feet,
  d.pose==='sit'?d.seatHeight+d.ankle:d.pose==='walk'?h*(.494+.004*rise):h*.512);
 const status=!reachable?'Terrain exceeds the mannequin leg reach.':Object.values(feet).some(f=>!f.safe)?'Feet need dry, unobstructed support.':state.status;
 return {...pose,status};
}
export function stepPerson(state,record,dt,ground,withPose=true){
 if(!Number.isFinite(dt)||dt<0)throw Error('Mannequin animation needs a non-negative time step.');
 state.age+=dt;state.retry-=dt;
 // Between steps, occasionally look again in case the world changed underfoot.
 if(!state.step&&state.age>=supportRefresh){forgetSupport(state);state.age=0;}
 sampleSupport(state,ground);
 if(state.dimensions.pose==='walk'){
  let remaining=dt;
  while(true){
   if(!state.step){
    if(state.retry>0)break;
    if(!startStep(state,ground)){state.retry=blockedRetry;break;}
   }
   const step=state.step,advance=Math.min(remaining,step.duration-step.elapsed);
   step.elapsed+=advance;remaining-=advance;
   const t=Math.min(1,step.elapsed/step.duration);
   // Turn linearly while walking so bends do not pulse once per step.
   state.root={...mix({...step.start,y:0},{...step.end,y:0},t),yaw:step.start.yaw+(step.end.yaw-step.start.yaw)*(step.turning?smooth(t):t)};
   if(t<1)break;
   state.feet[step.side]={...step.to};state.index++;state.distance+=step.distance*state.direction;
   state.contacts[step.side]=step.endFoot;state.rootY=step.endY;
   if(step.turning&&!--state.turn)state.direction*=-1;
   state.step=null;
   if(remaining<=1e-9)break;
  }
 }
 if(withPose)return personPose(state);
 return {position:rootPosition(state),yaw:state.root.yaw,status:state.status};
}
