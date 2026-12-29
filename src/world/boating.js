import {vehiclePoint,vehicleDistance,wrappedAngle} from './driving.js';

import {harbourPlans,cruiserFloor,halfBeam} from './harbour-plans.js';
import {hash} from './world.js';

export const boatBoardingReach=4.8,boatDisembarkReach=5.5,boatTransferHeight=1.2;
export function canBoardBoat(point,pose,bounds,waterLevel){
 return Math.abs(point.y-waterLevel)<=boatTransferHeight&&vehicleDistance(point,pose,bounds)<=boatBoardingReach;
}
export function boatBobbing(record,seconds){
 let seed=record.seed??0;
 for(const char of record.id)seed=Math.imul(seed,31)+char.charCodeAt(0);
 const phase=hash(seed,17,74)*Math.PI*2;
 return .045*Math.sin(seconds*1.35+phase)+.02*Math.sin(seconds*.78+phase*1.7);
}

// Harbour deck plans, metres from the waterline. u is starboard, v forward.
export function deckPosition(e,{x,y,z}){
 const c=Math.cos(e.r.yaw),s=Math.sin(e.r.yaw),dx=x-e.r.x,dz=z-e.r.z;
 return {u:s*dz-c*dx,v:s*dx+c*dz,h:y-e.y-(e.bob??0)};
}
export function onBoat(e,{u,v,h}){
 return {...vehiclePoint(e.r,-u,v),y:e.y+(e.bob??0)+h};
}
export const stern={u:0,v:-5.5,h:1.15},bridge={u:0,v:.75,h:3.32};
export const atHelm=({u,v,h},plan)=>plan?.sections?h>3.2&&Math.abs(u-.52)<1.24&&Math.abs(v-plan.helm)<1.48:h>3.2&&v>.2&&v<2.2&&Math.abs(u-.55)<1.05;
export const atStern=({v,h},plan)=>h<1.4&&v<(plan?.aft??-2.95)-.2;

function smallDeckWidth(v){
 return Math.min(1.87,1.56+(v+5.8)*.58,1.7-(v-3)*.4,.53+(5.55-v)*.85);
}

export function beginBoardingJump(point,entities){
 const boats=[];
 for(const e of entities){
  if(e.boat&&vehicleDistance(point,e.r,e.colliders[0])<=boatBoardingReach)boats.push(e);
 }
 if(!boats.length)return null;
 const water=Math.max(...boats.map(e=>e.y));
 // Allow for deck bob and the 50 ms physics step when jumping from low pontoons.
 const rise=Math.min(1.95,water+1.43-point.y);
 const lift=Math.sqrt(2*9.8*Math.max(0,rise))+9.8*.05/2;
 return {boats,start:{...point},water,lift:Math.max(4.5,lift)};
}

// A jump can cross the water inside the rectangular vehicle collider.
// Once over the hull, only the exposed lower deck is a boarding surface.
export function jumpDeck(e,point){
 const {u,v,h}=deckPosition(e,point),plan=e.boat;
 if(plan.sections){
  if(v<.21-plan.length/2||Math.abs(u)>halfBeam(plan,v)-.19)return null;
 }else if(v< -5.79||v>5.48||Math.abs(u)>smallDeckWidth(v))return null;
 const floor=deckHeight({u,v,h:1.15},plan);
 if(floor!==1.15||h<floor-.01)return {blocked:true};
 return {e,p:{u,v,h:floor},y:e.y+(e.bob??0)+floor};
}

export function deckHeight({u,v,h},plan){
 if(plan?.sections)return cruiserFloor({u,v,h},plan);
 const a=Math.abs(u);
 if(v< -5.79||v>5.48)return null;
 const stairs=u>=1.25&&u<=1.8;
 if(stairs&&v>=-5.31&&v< -2.9)return 1.15+2.17*(v+5.31)/2.41;
 if(h>2.9){
  if(v<(stairs?-2.9:-2.78)||v>2.88||a>1.55&&!(stairs&&v< -2.1))return null;
  if(v<-.36&&(u<-.53||u>.53&&v> -2.1))return null; // lounges
  if(v> -1.93&&v<-.87&&u>-.57&&u<.2)return null; // table
  if(v>1&&v<1.91&&(u>.17&&u<1.06||u<-.36&&u> -1.26))return null;
  if(v>2.1&&u>-.24&&u<1.28)return null;
  return 3.32;
 }
 if(a>smallDeckWidth(v))return null;
 if(v< -3.1){
  if(u<-.79&&v< -3.28)return null;
  if(u>1.1&&v> -5.31)return null;
  return 1.15;
 }
 // Narrow side decks lead around the cabin to the sunpad.
 if(a>1.63-Math.max(0,v-2.3)*.38||v>3.8){
  if(v>3.85&&v<5.1&&a<.84)return null;
  return 1.15;
 }
 if(v< -2.78)return a<.36?1.19:null;
 if(a>1.32-Math.max(0,v-2.3)*.38||v>3.46)return null;
 if(v<-.31&&a>.56||v> -2.1&&v<-.9&&u<-.01)return null;
 if(v>=-.4&&v<1.57&&u<-.29||v>-.41&&v<1&&u>.68)return null;
 if(v>=1.36&&u<.62)return null;
 return 1.19;
}

export function walkDeck(p,du,dv,plan,door){
 const steps=Math.max(1,Math.ceil(Math.hypot(du,dv)/.055));
 function move(u,v){
  if(door&&!door.clear&&p.h<2&&Math.abs(v-door.z)<.2&&Math.abs(u)<door.width/2+.13)return;
  const h=deckHeight({u,v,h:p.h},plan);
  if(h!==null&&Math.abs(h-p.h)<.16)p={u,v,h};
 }
 for(let i=0;i<steps;i++){
  move(p.u+du/steps,p.v);
  move(p.u,p.v+dv/steps);
 }
 return p;
}

export function shorePoint(pose,safe){
 const plan=harbourPlans[pose.kind]??harbourPlans.harbour12,b=plan.beam/2,l=plan.length/2;
 function landing(x,z){
  const p=vehiclePoint(pose,x,z);
  return safe(p)?p:null;
 }
 for(let d=.5;d<=boatDisembarkReach;d+=.25){
  for(const offset of [0,-1,1]){
   for(const [x,z] of [[offset,-l-d],[-b-d,offset*l*.65],[b+d,offset*l*.65],[offset,l+d]]){
    const p=landing(x,z);if(p)return p;
   }
  }
  for(let i=0,count=Math.ceil(plan.length/.5);i<=count;i++){
   const z=-l+plan.length*i/count;
   for(const x of [-b-d,b+d]){const p=landing(x,z);if(p)return p;}
  }
  for(let i=0,count=Math.ceil(plan.beam/.5);i<=count;i++){
   const x=-b+plan.beam*i/count;
   for(const z of [-l-d,l+d]){const p=landing(x,z);if(p)return p;}
  }
  for(const sx of [-1,1])for(const sz of [-1,1])for(let i=1;i<6;i++){
   const angle=i*Math.PI/12,p=landing(sx*(b+d*Math.cos(angle)),sz*(l+d*Math.sin(angle)));
   if(p)return p;
  }
 }
 return null;
}

// Sample both chines and the keel. Include raised paths across water.
export function navigable(pose,landscape,plan=harbourPlans[pose.kind]??harbourPlans.harbour12){
 const level=landscape.field(pose.x,pose.z).water;
 const samples=plan.sections?Array.from({length:plan.length/2+1},(_,i)=>{
  const v=.1-plan.length/2+i*(plan.length-.2)/(plan.length/2);
  return [v,halfBeam(plan,v)];
 }):[[-5.9,1.45],[-4,2],[-2,2],[0,2],[2,1.94],[4,1.48],[5.85,.35]];
 const hull=[...samples.map(([v,w])=>vehiclePoint(pose,-w,v)),...samples.toReversed().map(([v,w])=>vehiclePoint(pose,w,v))];
 if(landscape.quayBlocked?.(hull))return false;
 for(const [v,width] of samples){
  for(const u of [-width,0,width]){
   const {x,z}=vehiclePoint(pose,u,v),field=landscape.field(x,z);
   const floor=landscape.groundAt?.(x,z)??field.height;
   if(Math.abs(field.water-level)>.25||level-floor<plan.draft)return false;
  }
 }
 return true;
}

export function stepBoat(state,{throttle,steer},dt,clear){
 const handling=Math.sqrt(12/(state.length??12));
 const target=throttle*(throttle>0?9:3);
 const change=dt*handling*(throttle?state.speed*throttle<0?3:1.45:.65);
 state.speed+=Math.max(-change,Math.min(change,target-state.speed));
 if(!state.speed)return;
 const yaw=wrappedAngle(state.yaw+steer*handling*.42*Math.tanh(state.speed/3)*dt);
 const next={yaw,x:state.x+Math.sin(yaw)*state.speed*dt,z:state.z+Math.cos(yaw)*state.speed*dt};
 if(clear(next))Object.assign(state,next);
 else state.speed=0;
}
