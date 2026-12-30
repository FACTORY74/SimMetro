export const containerSizes={
 '10ft':[2.991,2.591],'20ft':[6.058,2.591],'40ft':[12.192,2.591],'40ft-high':[12.192,2.896]
};
export const containerFloorHeight=.1475;
export function containerFloorContains(record,x,z){
 const {w,d}=industrialSpec(record),dx=x-record.x,dz=z-record.z;
 const c=Math.cos(record.yaw),s=Math.sin(record.yaw),u=c*dx-s*dz,v=s*dx+c*dz;
 return Math.abs(u)<=w/2-.22+.005&&v>=-d/2+.18-.005&&v<=d/2-.09+.005;
}
export const containerColours={
 blue:0x24558b,red:0xa33527,green:0x27705a,orange:0xe57324,white:0xe1e2dc,grey:0x687580,yellow:0xe5b231
};
export const barrelPaints=[
 {name:'Blue / white',paint:0x23567c,band:0xd7ddda,label:0xc43d26},
 {name:'Red / cream',paint:0xb7291b,band:0xf6e8bd,label:0x283138},
 {name:'Yellow / black',paint:0xf3b51b,band:0x16191c,label:0xf3b51b},
 {name:'Green / white',paint:0x216047,band:0xe6e7de,label:0xcd3924},
 {name:'Black / orange',paint:0x1d2227,band:0xf57420,label:0x171b20},
 {name:'White / blue',paint:0xe9e7dc,band:0x195a9c,label:0xf7d14e},
 {name:'Rust / sand',paint:0x87412a,band:0xc19a68,label:0x402b23},
 {name:'Steel / red',paint:0x89979c,band:0xa82119,label:0xf1eee3}
];
export function barrelPaint(seed=1){
 const n=barrelPaints.length;
 return barrelPaints[((Math.trunc(seed)-1)%n+n)%n];
}
export const skipColours=[0xda831b,0x24558b,0xa33527,0x27705a,0xe1e2dc,0x687580,0xe5b231];
export function skipFilled(seed=0){return Math.abs(Math.trunc(seed))%2===1;}
export function skipPaint(seed=0){
 return skipColours[(Math.trunc(seed)%skipColours.length+skipColours.length)%skipColours.length];
}
export function validSkipOptions(record){
 return record.skipColourSeed===undefined||record.kind==='skip'&&Number.isSafeInteger(record.skipColourSeed);
}
export const industrialItems={
 'iso-container':['ISO container',2.438,6.058],
 'k-rail':['Concrete K-rail',3.66,.61],
 'cell-tower':['Cellphone tower',3.8,3.8,true],
 'fuel-tank':['Oil / fuel tank',4.4,4.4,true],
 barrel:['Oil barrel',.59,.59],
 skip:['Open skip',3.5,1.75],
 dumpster:['Dumpster',1.7,.95],
 'wheelie-bin':['Wheelie bin',.59,.74],
 crate:['Wooden crate',.8,.8],
 'traffic-cone':['Traffic cone',.44,.44],
 bollard:['Striped bollard',.28,.28],
 'wheel-stop':['Wheel stop',1.65,.18],
 'bike-rack':['Cycle rack',2.4,.85],
 'tool-chest':['Tool trolley',1.1,.58],
 'utility-cabinet':['Utility cabinet',1.25,.65],
 transformer:['Transformer',2.2,1.65],
 'warning-sign':['Electrical warning sign',.58,.22],
 'security-panel':['Security fence panel',2.5,.12],
 'entry-steps':['Steps and handrails',1.9,1.5],
 'entry-sign':['Staff entrance sign',1.35,.2],
 'storage-rack':['Storage racking',3,1.2],
 'timber-stack':['Strapped timber',3.6,1.1],
 'pipe-stack':['Stacked pipes',3.4,1.2],
 'covered-load':['Tarpaulin load',1.6,1.2],
 'solar-array':['Solar panel installation',4.8,3.8,true],
 'wind-turbine':['Wind turbine (30 m)',3,3,true]
};
export function isIndustrial(kind){return typeof kind==='string'&&Object.hasOwn(industrialItems,kind);}
export function industrialSpec({kind,seed=1,containerSize='20ft',containerColour,skipColourSeed=0}){
 const [,w,d,pad=false]=industrialItems[kind];
 if(kind==='barrel')return {w,d,pad,...barrelPaint(seed)};
 if(kind==='skip')return {w,d,pad,paint:skipPaint(skipColourSeed),filled:skipFilled(seed),seed};
 if(kind!=='iso-container')return {w,d,pad};
 const [length,h]=containerSizes[containerSize];
 const colours=Object.values(containerColours);
 const paint=containerColour?containerColours[containerColour]:colours[Math.abs(Math.floor(seed))%colours.length];
 return {w,d:length,h,paint,pad};
}
export function containerColliders(doorsOpen,w,d){
 return doorsOpen?[
  {x:-w/2+.07,z:0,w:.14,d},
  {x:w/2-.07,z:0,w:.14,d},
  {x:0,z:-d/2+.07,w,d:.14}
 ]:[{x:0,z:0,w,d}];
}
export function nearestContainerDoor(candidates,point,reach=3.2,yaw){
 let nearest=null,best=Infinity;
 for(const {record,door} of candidates){
  const dx=point.x-door.x,dz=point.z-door.z,distance=Math.hypot(dx,point.y-door.y,dz);
  if(distance>reach)continue;
  // In a narrow hall, favour the door the player is facing.
  const facing=yaw===undefined?0:(dx*Math.sin(yaw)+dz*Math.cos(yaw))/Math.max(.01,Math.hypot(dx,dz));
  const score=distance-.85*facing;
  if(score<=best){nearest=record;best=score;}
 }
 return nearest;
}
export function validContainerOptions(r){
 return (r.containerSize===undefined||r.kind==='iso-container'&&typeof r.containerSize==='string'&&Object.hasOwn(containerSizes,r.containerSize))&&
  (r.containerColour===undefined||r.kind==='iso-container'&&typeof r.containerColour==='string'&&Object.hasOwn(containerColours,r.containerColour))&&
  (r.doorsOpen===undefined||(r.kind==='iso-container'||r.kind==='garden-shed')&&typeof r.doorsOpen==='boolean');
}
