import {accessStepProfile,height} from './world.js';

export const storey = 2.9;
export const entrance = {porchWidth:2.28,porchDepth:1.3,stepWidth:1.84,run:1.92};
export const maxTreads = 12;
export const stride = .12; // Shorter than the narrowest outside tread (1.92 / 12).

// Local metres, with the street at +Z.
export function planGeometry(){
 const rooms=[], walls=[], connections=[], windows=[];
 function room(type,level,x1,x2,z1,z2,name=type[0].toUpperCase()+type.slice(1)){
  const r={id:rooms.length,type,name,level,x1,x2,z1,z2,x:(x1+x2)/2,z:(z1+z2)/2,w:x2-x1,d:z2-z1};
  rooms.push(r);
  return r;
 }
 // Each shared boundary is emitted once. A portal splits the wall, leaving
 // exactly the same clear span for the mesh, floor plan and collision tests.
 function wall(level,axis,at,lo,hi,outer=false,portal=null){
  function span(a,b){
   if(b<=a)return;
   const mid=(a+b)/2,t=outer?.18:.12;
   walls.push({level,outer,x:axis==='x'?mid:at,z:axis==='x'?at:mid,
    w:axis==='x'?b-a:t,d:axis==='x'?t:b-a});
  }
  if(!portal){span(lo,hi);return;}
  const [a,b,centre,width]=portal;
  connections.push({from:a?.id??null,to:b.id,level,kind:a?'door':'entrance',
   x:axis==='x'?centre:at,z:axis==='x'?at:centre,axis,width});
  span(lo,centre-width/2);span(centre+width/2,hi);
 }
 return {rooms,walls,connections,windows,room,wall};
}

export const garageApron=1.25,rearLanding=.65;
const shedEntrance={porchWidth:1.28,stepWidth:1.16,porchDepth:.35,run:.6};
const commercialEntrance={...entrance,porchDepth:1.05};
const accessSize=r=>r.kind==='garden-shed'?shedEntrance:r.kind&&r.kind!=='house'?commercialEntrance:entrance;

export function buildingFootprint(record,w,d){
 const {x,z,yaw}=record,c=Math.cos(yaw),s=Math.sin(yaw);
 const {porchWidth,stepWidth,porchDepth,run}=accessSize(record);
 const a=w/2+.09,b=d/2+.09,p=porchWidth/2,t=stepWidth/2;
 if(record.kind==='garage'){
  const rear=-d/2-rearLanding,front=d/2+garageApron;
  return [[-a,-b],[-.625,-b],[-.625,rear],[.625,rear],[.625,-b],[a,-b],[a,front],[-a,front]]
   .map(([u,v])=>({x:x+c*u+s*v,z:z-s*u+c*v}));
 }
 const front=d/2+porchDepth,end=front+run;
 return [[-a,-b],[a,-b],[a,b],[p,b],[p,front],[t,front],[t,end],
  [-t,end],[-t,front],[-p,front],[-p,b],[-a,b]]
  .map(([u,v])=>({x:x+c*u+s*v,z:z-s*u+c*v}));
}

export function stairHeight(stairs,z,rise=storey){
 const t=(stairs.start-z)/(stairs.start-stairs.end);
 return rise*Math.min(stairs.count,Math.max(0,Math.ceil(t*stairs.count)))/stairs.count;
}

// Called with local foot height, so walking beneath an upper floor never
// selects it. The side rail and the closed ends prevent entering mid-flight.
function floorIndex(plan,feet){
 return Math.max(0,Math.min(plan.levels-1,Math.floor((feet+.65)/plan.rise)));
}

export function buildingFloor(plan,x,z,feet){
 const level=floorIndex(plan,feet);
 const bounds=plan.floorBounds?.[level];
 if(bounds&&(x<bounds.x1||x>bounds.x2||z<bounds.z1||z>bounds.z2))return -Infinity;
 for(const s of plan.flights){
  if(level!==s.level&&level!==s.level+1)continue;
  if(Math.abs(x-s.x)<s.w/2&&z>=s.end&&z<=s.start)
   return s.level*plan.rise+stairHeight(s,z,plan.rise);
 }
 return level*plan.rise;
}

export function buildingBlocked(plan,x,z,feet){
 const level=floorIndex(plan,feet);
 if((plan.kind==='industrial-hall'||plan.kind==='greenhouse')&&(plan.activeBenches??plan.furniture).some(b=>b.level===level&&
   Math.abs(x-b.x)<b.w/2+.26&&Math.abs(z-b.z)<b.d/2+.26))return true;
 for(const s of plan.flights){
  if(level!==s.level&&level!==s.level+1)continue;
  const rail=s.x-Math.sign(s.x)*s.w/2;
  if(Math.abs(x-rail)<.33&&z>s.end-.29&&z<s.start+.29)return true;
  const closed=level===s.level?s.end:s.start;
  if(Math.abs(x-s.x)<s.w/2+.29&&Math.abs(z-closed)<.34)return true;
 }
 const blocks=b=>b.level===level&&Math.abs(x-b.x)<b.w/2+.29&&Math.abs(z-b.z)<b.d/2+.29;
 return plan.walls.some(blocks)||!!plan.doorWalls?.some(blocks);
}

// Keep the same outside footprint as the porch and steps change height.
export function buildingAccess(r,d,base,surface=height){
 const {porchWidth,stepWidth,porchDepth,run}=accessSize(r);
 const front=d/2+porchDepth,c=Math.cos(r.yaw),s=Math.sin(r.yaw);
 const at=(x,z)=>surface(r.x+c*x+s*z,r.z-s*x+c*z)-base;
 const drop=-at(0,front+run);
 const count=Math.min(maxTreads,Math.max(1,Math.ceil(drop/.24)));
 // Leave a final riser on the low shed step so it clears the ground.
 const depth=run/count,steps=r.kind==='garden-shed'?accessStepProfile(drop,count+1).slice(0,count):accessStepProfile(drop,count);
 const bottom=(a,b)=>Math.min(...[-1,0,1].flatMap(x=>[at(x,a),at(x,b)]))-.14;
 const porchBottom=Math.min(-.2,bottom(d/2,front));
 for(const [i,step] of steps.entries()){
  const z=front+i*depth;
  step.bottom=Math.min(step.bottom,bottom(z,z+depth));
  step.height=step.top-step.bottom;
  step.y=(step.top+step.bottom)/2;
 }
 return {front,depth,steps,porchBottom,porchDepth,porchWidth,stepWidth};
}

export function accessHeight(access,x,z){
 if(z<=access.front&&Math.abs(x)<=access.porchWidth/2)return 0;
 if(Math.abs(x)>access.stepWidth/2)return -Infinity;
 const i=Math.floor((z-access.front)/access.depth);
 return access.steps[i]?.top??-Infinity;
}

// Single-storey plans describe rooms and doors first, then emit each shared
// edge once so preview, meshes and collision agree at T-junctions.
export function partitionFloor({rooms,room,wall}){
 const links=[];
 function bay(type,x1,x2,z1,z2,name){
  return room(type,0,x1,x2,z1,z2,name);
 }
 function door(a,b,width=1.3,centre){
  links.push({a,b,width,centre});
 }
 function finish(){
  for(const a of rooms){
   for(const b of rooms){
    const axis=a.x2===b.x1?'z':a.z2===b.z1?'x':null;
    if(!axis)continue;
    const lo=Math.max(a[axis+'1'],b[axis+'1']),hi=Math.min(a[axis+'2'],b[axis+'2']);
    if(hi<=lo)continue;
    const at=axis==='z'?a.x2:a.z2;
    const link=links.find(l=>(l.a===a&&l.b===b)||(l.a===b&&l.b===a));
    wall(0,axis,at,lo,hi,false,link?[a,b,link.centre??(lo+hi)/2,link.width]:null);
   }
  }
 }
 return {bay,door,finish};
}
