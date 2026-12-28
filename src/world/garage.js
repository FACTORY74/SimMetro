import {planGeometry,garageApron,rearLanding} from './plan-geometry.js';

const finishes=[
 ['Ivory',0xe3d6bc,0xf4f0e6],['Brick red',0xad6148,0x38464b],
 ['Stone grey',0xb4b3ac,0x526474],['Sand',0xd2ae80,0x42594b],
 ['White',0xeeeae0,0x344151]
];
export function garageSize(seed){
 return {w:seed&2?7.2:3.6,d:6.4};
}

export function buildGaragePlan(seed){
 const {w,d}=garageSize(seed),X=w/2,Z=d/2,bays=seed&2?2:1,apex=!!(seed&1);
 const [colour,wallColour,doorColour]=finishes[(seed>>>2)%finishes.length];
 const g=planGeometry(),room=g.room('garage',0,-X,X,-Z,Z,'Garage');
 for(const side of [-1,1])g.wall(0,'z',side*X,-Z,Z,true);
 // Each bit identifies a separate opening. The rear stays bit 4 for both sizes.
 for(let i=0;i<bays;i++){
  const lo=-X+i*3.6;
  g.wall(0,'x',Z,lo,lo+3.6,true,[null,room,lo+1.8,2.9]);
  Object.assign(g.connections.at(-1),{bit:1<<i,label:bays===1?'garage door':i?'right garage door':'left garage door'});
 }
 g.wall(0,'x',-Z,-X,X,true,[null,room,0,.94]);
 Object.assign(g.connections.at(-1),{bit:4,label:'rear garage door'});
 const eaves=2.72;
 return {kind:'garage',name:bays+'-car, '+(apex?'apex':'flat')+' roof, '+colour,w,d,bays,apex,wallColour,doorColour,
  eaves,rise:eaves+(apex?X*.4:.15),levels:1,rooms:g.rooms,walls:g.walls,connections:g.connections,
  flights:[],windows:[],furniture:[]};
}

export function setGarageDoors(plan,mask){
 const {walls}=plan;
 while(walls.at(-1)?.garageDoor)walls.pop();
 for(const {bit,x,z,width} of plan.connections)if(!(mask&bit))
  walls.push({garageDoor:bit,level:0,x,z,w:width,d:.09});
}

// Both the apron mesh and ground sampling use the same local slope.
export function garageAccess(record,w,d,base,surface){
 const {x,z,yaw}=record,c=Math.cos(yaw),s=Math.sin(yaw),Z=d/2;
 const ramps=[{side:1,length:garageApron,width:w},{side:-1,length:rearLanding,width:1.25}];
 for(const ramp of ramps){
  const v=ramp.side*(Z+ramp.length);
  ramp.drop=base-surface(x+s*v,z+c*v);
 }
 function ground(px,pz){
  const u=Math.abs((px-x)*c-(pz-z)*s),v=(px-x)*s+(pz-z)*c,t=Math.abs(v)-Z;
  if(t<=0)return u<=w/2?base:-Infinity;
  const ramp=ramps[v>0?0:1];
  return u<=ramp.width/2&&t<=ramp.length?base-ramp.drop*t/ramp.length:-Infinity;
 }
 return {ramps,ground};
}
