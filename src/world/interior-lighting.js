import {windowOpening} from './building-windows.js';
import {interiorItemKey} from './interior-items.js';

export function roomCeiling(plan,room){
 if(plan.kind==='garage')return plan.eaves-.07;
 if(plan.kind==='garden-shed')return plan.eaves;
 if(!plan.kind)return plan.rise-(!room.level&&plan.flights.length?.15:.13);
 return plan.industrial&&['office','lobby','wc','lockers','break'].includes(room.type)?3:plan.rise-.16;
}

export function roomLights(plan,room){
 if(plan.kind==='greenhouse')return [];
 const rows=plan.kind?Math.ceil(room.d/4):1,cols=plan.kind==='garage'?plan.bays:plan.industrial||plan.kind==='retail'?Math.ceil(room.w/5):1,positions=[];
 for(let i=0;i<rows;i++)for(let j=0;j<cols;j++)
  positions.push({x:room.x1+(j+.5)*room.w/cols,y:room.level*plan.rise+roomCeiling(plan,room)-.16,z:room.z1+(i+.5)*room.d/rows});
 return positions;
}

export function ceilingLightItem(plan,room,p){
 const width=plan.kind?Math.min(plan.industrial?1.5:1.25,room.w*.4):.38;
 const height=plan.kind ? .075 : .07;
 return {type:'ceiling light',level:room.level,
  light:{ceiling:roomCeiling(plan,room),warm:!plan.kind||plan.kind==='cafe',offsetY:height/2-.12},
  boxes:[[p.x,p.y+.12,p.z,width,height,plan.kind ? .32 : .38,plan.kind?0xffefc3:0xffecbe]]};
}

export function interiorLightSources(plan){
 const lamps=plan.rooms.flatMap(room=>roomLights(plan,room).map(p=>({...p,ceiling:roomCeiling(plan,room),
  itemKey:interiorItemKey(ceilingLightItem(plan,room,p))})));
 const windows=plan.windows.map(p=>{
  const o=windowOpening(plan,p);
  return {x:o.x-(o.side?o.sign*.3:0),y:o.y,z:o.z-(o.side?0:o.sign*.3)};
 });
 return {lamps,windows};
}

export function selectInteriorLights(sources,active,limit){
 const score=p=>p.distance-(active.has(p)?2:0);
 return sources.filter(p=>p.visibility>0&&p.distance<60).sort((a,b)=>score(a)-score(b)).slice(0,limit);
}

export function interiorLightLayout(plan,point){
 const level=Math.floor(point.y/plan.rise);
 const room=plan.rooms.find(r=>r.level===level&&point.x>=r.x1&&point.x<=r.x2&&point.z>=r.z1&&point.z<=r.z2);
 if(!room)return {lamps:[],window:null};
 const distance=p=>(p.x-point.x)**2+(p.y-point.y)**2+(p.z-point.z)**2;
 const lamps=roomLights(plan,room).sort((a,b)=>distance(a)-distance(b)).slice(0,2);
 const windows=plan.windows.filter(p=>p.level===level).map(p=>{
  const o=windowOpening(plan,p);
  return {x:o.x-(o.side?o.sign*.3:0),y:o.y,z:o.z-(o.side?0:o.sign*.3)};
 }).filter(p=>distance(p)<100).sort((a,b)=>distance(a)-distance(b));
 return {lamps,window:windows[0]??null,ceiling:roomCeiling(plan,room)};
}
