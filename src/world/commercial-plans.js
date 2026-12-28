import {retailFloor,warehouseFloor} from './shop-warehouse-plans.js';
import {factoryFloor} from './factory-plans.js';
import {commercialFurniture} from './commercial-furniture.js';
import {rng} from './world.js';
import {garageSize,buildGaragePlan} from './garage.js';
import {buildShedPlan,defaultShed} from './garden-shed.js';
import {buildGreenhousePlan,defaultGreenhouse} from './greenhouse.js';
import {buildHallPlan,defaultHall} from './hall-plans.js';
import {planGeometry} from './plan-geometry.js';
import {officeSpecs,officeArchitecture,officeFloor,officeRoofs} from './office-plans.js';

export const commercialPlans=[
 {kind:'office',id:'studio',name:'Open studio'},
 {kind:'office',id:'suites',name:'Private suites'},
 {kind:'office',id:'hub',name:'Team hub'},
 {kind:'cafe',id:'coffee',name:'Coffee bar'},
 {kind:'cafe',id:'bistro',name:'Bistro'},
 {kind:'cafe',id:'social',name:'Social café'},
 {kind:'factory',id:'assembly',name:'Assembly line'},
 {kind:'factory',id:'machining',name:'Machine shop'},
 {kind:'factory',id:'packing',name:'Packing works'},
 {kind:'retail',id:'market',name:'Corner shop'},
 {kind:'retail',id:'boutique',name:'Clothing boutique'},
 {kind:'retail',id:'homewares',name:'Homewares'},
 {kind:'warehouse',id:'pallet-store',name:'Pallet store'},
 {kind:'warehouse',id:'fulfilment',name:'Order fulfilment'},
 {kind:'warehouse',id:'cross-dock',name:'Cross-dock'}
];
const buildings=new Map([
 ['office',officeSpecs.studio],
 ['cafe',{w:9,d:8,rise:3.4,floor:cafeFloor}],
 ['factory',{w:22,d:20,rise:7,floor:factoryFloor,industrial:true}],
 ['retail',{w:12,d:10,rise:4.2,floor:retailFloor}],
 ['warehouse',{w:24,d:18,rise:6,floor:warehouseFloor,industrial:true}]
]);
export const isCommercialPlan=kind=>kind==='garage'||kind==='garden-shed'||kind==='greenhouse'||kind==='industrial-hall'||buildings.has(kind);
function commercialSpec(kind,seed,id){
 const choices=commercialPlans.filter(p=>p.kind===kind);
 const spec=id===undefined?choices[(seed>>>0)%choices.length]:choices.find(p=>p.id===id);
 if(!spec)throw Error('Unknown commercial layout');
 return spec;
}
export function commercialSize(kind,seed=0,id,dimensions){
 if(kind==='garage')return garageSize(seed);
 if(kind==='garden-shed'){
  const {width:w,length:d}=dimensions??defaultShed;
  return {w,d};
 }
 if(kind==='greenhouse'||kind==='industrial-hall'){
  const {width:w,length:d}=dimensions??(kind==='greenhouse'?defaultGreenhouse:defaultHall);
  return {w,d};
 }
 const {w,d}=kind==='office'?officeArchitecture(commercialSpec(kind,seed,id).id,seed):buildings.get(kind);
 return {w,d};
}

export function buildCommercialPlan(kind,seed,id,dimensions){
 if(kind==='garage')return buildGaragePlan(seed);
 if(kind==='garden-shed')return buildShedPlan(seed,id,dimensions);
 if(kind==='greenhouse')return buildGreenhousePlan(seed,id,dimensions);
 if(kind==='industrial-hall')return buildHallPlan(seed,id,dimensions);
 const spec=commercialSpec(kind,seed,id);
 const random=rng(seed),variant=Math.floor(random()*3),office=kind==='office';
 const architecture=office?officeArchitecture(spec.id,seed):null;
 const {w,d,rise,floor,industrial=false,levels=1}=architecture??buildings.get(kind);
 const X=w/2,Z=d/2,floorBounds=architecture?.floorBounds;
 const g=planGeometry(),{rooms,walls,windows,connections,wall}=g,flights=[];
 let previous;
 for(let level=0;level<levels;level++){
  const bounds=floorBounds?.[level]??{x1:-X,x2:X,z1:-Z,z2:Z};
  const entry=office?officeFloor(g,spec.id,level,architecture):floor(g,spec.id,level);
  for(const [axis,at,lo,hi,side] of [
   ['x',bounds.z2,bounds.x1,bounds.x2,'front'],['x',bounds.z1,bounds.x1,bounds.x2,'back'],
   ['z',bounds.x1,bounds.z1,bounds.z2,'left'],['z',bounds.x2,bounds.z1,bounds.z2,'right']
  ]){
   const start=walls.length;
   wall(level,axis,at,lo,hi,true,side==='front'&&!level?[null,entry,0,industrial?2.4:2]:null);
   if(office)for(const b of walls.slice(start))Object.assign(b,{axis,side});
  }
  if(previous){
   const flight={level:level-1,x:(level%2?-1.4:1.4)*(architecture?.mirror?-1:1),w:1.2,start:1.65,end:-1.65,count:16};
   flights.push(flight);
   connections.push({kind:'stairs',level:level-1,from:previous.id,to:entry.id});
  }
  previous=entry;
 }
 return {...spec,industrial,furniture:commercialFurniture(rooms,spec.id,kind),w,d,rise,levels,variant,rooms,walls,windows,connections,flights,
  ...(office?{architecture,floorBounds,roofs:officeRoofs(floorBounds)}:{})};
}

function cafeFloor({room,wall,windows},id){
 // The staff door opens behind the bar. Guests reach the WC from seating.
 const rear=id==='bistro',side=id==='coffee'?1:-1;
 let seating;
 if(rear){
  seating=room('seating',0,-4.5,4.5,-1.4,4);
  const store=room('store',0,-4.5,-2.5,-4,-1.4);
  const kitchen=room('kitchen',0,-2.5,2.2,-4,-1.4);
  const wc=room('wc',0,2.2,4.5,-4,-1.4,'WC');
  wall(0,'z',-2.5,-4,-1.4,false,[kitchen,store,-2.35,1.05]);
  wall(0,'z',2.2,-4,-1.4);
  wall(0,'x',-1.4,-4.5,2.2,false,[seating,kitchen,-1.5,1.15]);
  wall(0,'x',-1.4,2.2,4.5,false,[seating,wc,3.35,1.1]);
  windows.push({level:0,side:'back',centre:0,width:2.1});
 }else{
  const lo=side>0?1.9:-4.5,hi=side>0?4.5:-1.9;
  seating=room('seating',0,side>0?-4.5:-1.9,side>0?1.9:4.5,-4,4);
  const store=room('store',0,lo,hi,-4,-2.25);
  const kitchen=room('kitchen',0,lo,hi,-2.25,1.6);
  const wc=room('wc',0,lo,hi,1.6,4,'WC');
  wall(0,'x',-2.25,lo,hi,false,[kitchen,store,side*2.8,1.05]);
  wall(0,'x',1.6,lo,hi);
  wall(0,'z',side*1.9,-4,1.6,false,[seating,kitchen,-1.3,1.12]);
  wall(0,'z',side*1.9,1.6,4,false,[seating,wc,2.7,1.1]);
  windows.push({level:0,side:side>0?'left':'right',centre:0,width:3.6},
   {level:0,side:'back',centre:-side*1.6,width:2.6});
 }
 for(const sign of [-1,1]){
  const wet=!rear&&side===sign;
  windows.push({level:0,side:'front',centre:sign*2.9,width:wet?1.05:2.65,wet});
 }
 return seating;
}
