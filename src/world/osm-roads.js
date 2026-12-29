import {roadPriority,throughArms} from './traffic-rules.js';
// Approximate full widths in metres for ways without a mapped width.
const widths={distributor:8,unclassified:5.6,residential:4.8,service:3.6,track:3.1,pedestrian:3.2,footway:1.65,path:1.28,steps:1.5};
const trails=['footway','path','steps'];
function pavementFor(tags,type,surface){
 const fallback=surface!=='earth'&&['residential','distributor'].includes(type);
 const value=tags['sidewalk:both']??tags.sidewalk;
 let left=value===undefined?fallback:['yes','both','left'].includes(value);
 let right=value===undefined?fallback:['yes','both','right'].includes(value);
 for(const side of ['left','right']){
  const mapped=tags[`sidewalk:${side}`];
  if(mapped===undefined)continue;
  const present=['yes','designated'].includes(mapped);
  if(side==='left')left=present;else right=present;
 }
 return left||right?{width:1.5,sides:left&&right?'both':left?'left':'right'}:undefined;
}
export function mappedStyle(tags){
 const type=tags.highway;
 if(type==='racetrack'||type==='race-pit')
  return {width:type==='racetrack'?12:6,rank:3,surface:'asphalt',traffic:false};
 const measured=Number.parseFloat(tags.width);
 const width=measured>0&&measured<=40?measured:
  tags.service==='driveway'?2.8:widths[type]??4;
 const trail=trails.includes(type);
 const rank=trail?0:type==='track'?1:type==='service'||type==='pedestrian'?2:3;
 const paved=['asphalt','paved','paving_stones'].includes(tags.surface);
 const loose=['ground','grass','unpaved','gravel','dirt','mud'].includes(tags.surface);
 const surface=loose?'earth':paved||type==='footway'||type==='steps'||type==='pedestrian'?'paved':rank<=1?'earth':'asphalt';
 const traffic=(rank===3||type==='service'&&!['driveway','parking_aisle'].includes(tags.service))&&
  !['private','no'].includes(tags.access);
 const pavement=pavementFor(tags,type,surface);
 return {width,rank,surface,traffic,...(pavement?{pavement}:{}),
  ...(type==='distributor'?{markings:{center:'dashed',edges:true}}:{})};
}

export function indexRoads(roads){
 roads.sort((a,b)=>a.rank-b.rank||a.width-b.width);
 // Index individual segments so a long winding path doesn't affect every
 // grass, tree and walking test inside its bounding rectangle.
 const grid=new Map(),cell=v=>Math.floor(v/32),key=(i,j)=>i+65536*j;
 const nodes=new Map();
 for(const road of roads)for(const segment of road.segments){
  if(road.rank>=2)for(const p of [segment.a,segment.b]){
   if(p.id===undefined)continue;
   const node=nodes.get(p.id)??{x:p.x,z:p.z,arms:[]};
   const sign=p===segment.a?1:-1;
   const direction=road.tags?.oneway;
   const incoming=road.traffic!==false&&!['private','no'].includes(road.tags?.access)&&
    (direction==='-1'?sign===1:['yes','1','true'].includes(direction)?sign===-1:true);
   node.arms.push({id:road.id,width:road.width,rank:road.rank,priority:roadPriority(road.tags?.highway,road.rank),road,sign,incoming,
    along:segment.start+(sign<0?segment.span:0),
    dx:sign*segment.dx/segment.span,dz:sign*segment.dz/segment.span});
   nodes.set(p.id,node);
  }
  const item={segment,road};
  const {a,b}=segment,pad=road.width/2+Math.max(['racetrack','race-pit'].includes(road.tags?.highway)?9:6,(road.pavement?.width??0)+2);
  for(let i=cell(Math.min(a.x,b.x)-pad);i<=cell(Math.max(a.x,b.x)+pad);i++){
   for(let j=cell(Math.min(a.z,b.z)-pad);j<=cell(Math.max(a.z,b.z)+pad);j++){
    const k=key(i,j);
    if(!grid.has(k))grid.set(k,[]);
    grid.get(k).push(item);
   }
  }
 }
 // Pick the straightest through pair, including ways split at the node.
 // The other approaches yield their centre markings at the through road.
 for(const node of nodes.values()){
  if(node.arms.length<3)continue;
  node.through=new Set([...throughArms(node.arms)].map(arm=>arm.id));
 }
 // Signed distance to the nearest road edge within the indexed margin.
 function lookup(x,z,returnRoad,includePavement=false,onlyRace=false){
  const items=grid.get(key(cell(x),cell(z)));
  let best=Infinity,closest=null;
  if(items)for(const {segment:s,road} of items){
   if(onlyRace&&!['racetrack','race-pit'].includes(road.tags?.highway))continue;
   const u=x-s.a.x,v=z-s.a.z;
   const t=Math.min(1,Math.max(0,(u*s.dx+v*s.dz)/(s.span*s.span)));
   const a=u-t*s.dx,b=v-t*s.dz;
   let edge=Math.sqrt(a*a+b*b)-road.width*.5;
   const pavement=road.pavement;
   if(includePavement&&pavement){
    const along=s.start+t*s.span,side=(s.dx*v-s.dz*u)/s.span;
    if(along>=(pavement.from??0)&&along<=(pavement.to??road.length)&&
     (pavement.sides==='both'||pavement.sides==='left'&&side>0||pavement.sides==='right'&&side<0))
     edge-=pavement.width;
   }
   if(edge<best){best=edge;closest=road;}
  }
  return returnRoad?(best<=0?closest:null):best;
 }
 const order=new Map(roads.map((road,i)=>[road,i]));
 function candidates(x,z,w,h){
  const found=new Set();
  for(let i=cell(x);i<=cell(x+w);i++)for(let j=cell(z);j<=cell(z+h);j++){
   const items=grid.get(key(i,j));
   if(items)for(const {road} of items)found.add(road);
  }
  // Keep the same surface paint order as the full network.
  return [...found].sort((a,b)=>order.get(a)-order.get(b));
 }
 // Only materialise the runs needed by this tile. Keep distance from the
 // original way start so neighbouring tiles agree on the phase of the paint.
 function sections(x,z,w,h){
  const found=new Set(),junctions=new Set(),runs=[];
  for(let i=cell(x);i<=cell(x+w);i++)for(let j=cell(z);j<=cell(z+h);j++){
   const items=grid.get(key(i,j));
   if(items)for(const item of items)found.add(item);
  }
  let previous,run;
  for(const {road,segment:s} of [...found].sort((a,b)=>order.get(a.road)-order.get(b.road)||a.segment.start-b.segment.start)){
   const pad=road.width*.5+(road.pavement?.width??0)+2;
   let lo=0,hi=1;
   for(const [base,delta,min,max] of [[s.a.x,s.dx,x-pad,x+w+pad],[s.a.z,s.dz,z-pad,z+h+pad]]){
    if(!delta){if(base<min||base>max)hi=-1;continue;}
    const a=(min-base)/delta,b=(max-base)/delta;
    lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
   }
   if(hi<=lo)continue;
   const point=t=>({x:s.a.x+t*s.dx,z:s.a.z+t*s.dz});
   if(!run||run.id!==road.id||previous!==s.a||lo>0||run.end!==s.start){
    run={id:road.id,rank:road.rank,width:road.width,surface:road.surface,tags:road.tags,markings:road.markings,pavement:road.pavement,race:road.race,
     start:s.start+lo*s.span,points:[lo===0?s.a:point(lo)]};
    runs.push(run);
   }
   run.points.push(hi===1?s.b:point(hi));
   run.end=s.start+hi*s.span;
   previous=hi===1?s.b:null;
   for(const p of [s.a,s.b]){
    const node=nodes.get(p.id);
    if(node?.arms.length>2)junctions.add(node);
   }
  }
  return {runs,junctions};
 }
 return {roads,candidates,sections,distance:(x,z)=>lookup(x,z,false),
  surfaceDistance:(x,z)=>lookup(x,z,false,true),raceDistance:(x,z)=>lookup(x,z,false,false,true),roadAt:(x,z)=>lookup(x,z,true)};
}
