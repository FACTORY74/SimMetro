import {planGeometry,buildingFootprint,storey} from './plan-geometry.js';
import {rng} from './world.js';
export {storey,entrance,maxTreads,stride,stairHeight,buildingAccess as houseAccess,accessHeight,
 buildingBlocked as houseBlocked,buildingFloor as houseFloor} from './plan-geometry.js';

// Local metres, with the street at +Z. Each wing runs from garden to street.
// A third room occupies the middle of a wing, with its own hall door unless
// a private connection is specified. The stair is part of the circulation space.
export const housePlans = [
 {id:'bungalow',name:'Bungalow',beds:2,w:8,d:9,roof:'hip',
  floors:[[['kitchen','living'],['bedroom','bathroom','bedroom']]]},
 {id:'terrace',name:'Terrace',beds:2,w:7.2,d:8,roof:'cross',
  floors:[[['kitchen','dining'],['living']], [['bathroom','study'],['bedroom','bedroom']]]},
 {id:'family',name:'Family',beds:3,w:7.8,d:9,roof:'gable',
  floors:[[['kitchen','dining'],['study','living']], [['bathroom','bedroom'],['bedroom','dressing','bedroom']]]},
 {id:'garden',name:'Garden',beds:3,w:8,d:8.6,roof:'hip',
  floors:[[['living'],['kitchen','dining']], [['bedroom','bedroom'],['bedroom','bathroom','study']]]},
 {id:'detached',name:'Detached',beds:4,w:8,d:9,roof:'cross',
  floors:[[['kitchen','dining'],['utility','living']], [['bedroom','bedroom'],['bedroom','bathroom','bedroom']]]},
 {id:'villa',name:'Villa',beds:4,w:8,d:9,roof:'gable',mirror:true,
  floors:[[['kitchen','dining'],['bedroom','bathroom','living']], [['bedroom','bedroom'],['bedroom','bathroom','study']]]}
];

export function houseColours(seed){
 const random=rng(seed);
 const wall=[0xe5d5b3,0xc9b5a0,0xd1d9c4,0xe3c5a0][Math.floor(random()*4)];
 const tile=[0x824b3d,0x52616a,0x75665a][Math.floor(random()*3)];
 return {wall,tile,shutter:random()>.45?tile:null};
}

export function housePlanFor(seed,id){
 const plan = id === undefined ? housePlans[(seed >>> 0) % housePlans.length] : housePlans.find(p=>p.id===id);
 if(!plan) throw Error('Unknown house plan');
 return plan;
}

// Follow the outside of the walls, porch and narrower stair run, including
// the two recesses beside the porch. World coordinates survive origin rebases.
export function houseFootprint(record){
 const {w,d}=housePlanFor(record.seed,record.housePlan);
 return buildingFootprint(record,w,d);
}

export function buildHousePlan(seed,id){
 const spec=housePlanFor(seed,id), {w,d,mirror, floors}=spec;
 const X=w/2, Z=d/2, hall=floors.length===1 ? .75 : 1.2;
 const stairs=floors.length===2 ? {x:mirror ? .65 : -.65,w:1.1,start:1.95,end:-1.95,count:16} : null;
 const {rooms,walls,connections,windows,room,wall}=planGeometry();
 let bedrooms=0;
 for(const [level,wings] of floors.entries()){
  const core=room(level?'landing':'hall',level,-hall,hall,-Z,Z);
  if(level)connections.push({from:0,to:core.id,kind:'stairs'});
  wall(level,'x',Z,-X,X,true,level?null:[null,core,0,1.24]);
  wall(level,'x',-Z,-X,X,true);
  windows.push({level,side:'back',centre:0,width:.78});
  if(level)windows.push({level,side:'front',centre:0,width:1.02});
  for(const [i,types] of wings.entries()){
   const side=(i===0?-1:1)*(mirror?-1:1);
   const left=side<0?-X:hall,right=side<0?-hall:X;
   wall(level,'z',side*X,-Z,Z,true);
   const split=types[0]==='bathroom'?-1:types[0]==='utility'?-1.5:0;
   const cuts=types.length===1?[-Z,Z]:types.length===2?[-Z,split,Z]:[-Z,-1.03,1.03,Z];
   let prev;
   for(const [j,type] of types.entries()){
    const a=cuts[j],b=cuts[j+1],r=room(type,level,left,right,a,b,type==='bedroom'?'Bed '+(++bedrooms):undefined);
    const middle=types.length===3&&j===1;
    const opening=middle?0:b===Z?Z-1.17:-Z+1.17;
    const viaBedroom=prev?.type==='dressing';
    wall(level,'z',side*hall,a,b,false,type==='dressing'?null:[core,r,opening,1.05]);
    if(prev){
     const open=prev.type==='kitchen'&&['living','dining'].includes(type);
     const hub=side*(hall+.8);
     wall(level,'x',a,left,right,false,viaBedroom?[prev,r,hub,.98]:open?[prev,r,r.x,r.w-1]:null);
    }
    const wet=type==='bathroom';
    const width=wet?.86:Math.min(r.w-.94,type==='living'?2.15:1.56);
    if(a===-Z)windows.push({level,side:'back',centre:r.x,width,wet});
    if(b===Z)windows.push({level,side:'front',centre:r.x,width,wet});
    windows.push({level,side:side<0?'left':'right',centre:r.z,width:wet?.85:1.22,wet});
    prev=r;
   }
  }
 }
 return {...spec,rooms,walls,connections,windows,stairs,levels:floors.length,rise:storey,flights:stairs?[{...stairs,level:0}]:[]};
}
