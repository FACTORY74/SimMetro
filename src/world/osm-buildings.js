import {housePlans,houseFootprint} from './house-plans.js';
import {buildingFootprint} from './plan-geometry.js';
import {commercialSize,isCommercialPlan} from './commercial-plans.js';
import {foundation} from './world.js';
import {validPolygon as validOutline} from './polygon.js';
import {pointInFeatureArea} from './features.js';
import {isIndustrial,industrialSpec} from './industrial.js';

const cross=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
const bounds=polygon=>({minX:Math.min(...polygon.map(p=>p.x)),maxX:Math.max(...polygon.map(p=>p.x)),minZ:Math.min(...polygon.map(p=>p.z)),maxZ:Math.max(...polygon.map(p=>p.z))});
const near=(a,b,margin=0)=>a.minX<=b.maxX+margin&&a.maxX>=b.minX-margin&&a.minZ<=b.maxZ+margin&&a.maxZ>=b.minZ-margin;
function contains(outline,p){
 for(let i=0;i<outline.length;i++){
  const a=outline[i],b=outline[(i+1)%outline.length];
  if(Math.abs(cross(a,b,p))<1e-6&&p.x>=Math.min(a.x,b.x)-1e-6&&p.x<=Math.max(a.x,b.x)+1e-6&&p.z>=Math.min(a.z,b.z)-1e-6&&p.z<=Math.max(a.z,b.z)+1e-6)return true;
 }
 return pointInFeatureArea(p.x,p.z,outline);
}
export function extractBuildingFootprints(data,project){
 if(data?.remark||!Array.isArray(data?.elements))throw Error(data?.remark||'Invalid OSM building response.');
 const nodes=new Map(data.elements.filter(e=>e.type==='node').map(n=>[n.id,n]));
 const buildings=[],ids=new Set();let skipped=0;
 for(const way of data.elements.filter(e=>e.tags?.building&&e.tags.building!=='no')){
  if(way.type!=='way'){skipped++;continue;}
  if(!Number.isSafeInteger(way.id)||way.id<=0||ids.has(way.id))throw Error('Invalid or duplicate OSM building ID.');
  ids.add(way.id);
  if(!Array.isArray(way.nodes)||way.nodes.length<4||way.nodes[0]!==way.nodes.at(-1)){skipped++;continue;}
  const geometry=way.geometry??way.nodes.map(id=>nodes.get(id));
  if(geometry.length!==way.nodes.length||geometry.some(p=>!p||!Number.isFinite(p.lat)||!Number.isFinite(p.lon))){skipped++;continue;}
  const outline=geometry.slice(0,-1).map(p=>project(p.lat,p.lon));
  if(!validOutline(outline)){skipped++;continue;}
  const tags={};
  for(const key of ['building','building:levels','building:use','amenity','shop','office','industrial'])if(typeof way.tags[key]==='string')tags[key]=way.tags[key];
  buildings.push({id:way.id,tags,outline});
 }
 return {buildings:buildings.sort((a,b)=>a.id-b.id),skipped};
}
function hull(outline){
 const sorted=[...outline].sort((a,b)=>a.x-b.x||a.z-b.z),half=points=>{
  const result=[];
  for(const p of points){while(result.length>1&&cross(result.at(-2),result.at(-1),p)<=0)result.pop();result.push(p);}
  return result.slice(0,-1);
 };
 return [...half(sorted),...half([...sorted].reverse())];
}
function rectangle(x,z,w,d,yaw){
 const c=Math.cos(yaw),s=Math.sin(yaw);
 return [[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(([u,v])=>({x:x+c*u+s*v,z:z-s*u+c*v}));
}
function orientedBox(polygon){
 let best;
 for(let i=0;i<polygon.length;i++){
  const a=polygon[i],b=polygon[(i+1)%polygon.length],yaw=Math.atan2(-(b.z-a.z),b.x-a.x),c=Math.cos(yaw),s=Math.sin(yaw);
  const box=bounds(polygon.map(p=>({x:c*p.x-s*p.z,z:s*p.x+c*p.z}))),w=box.maxX-box.minX,d=box.maxZ-box.minZ;
  if(!best||w*d<best.w*best.d){
   const u=(box.minX+box.maxX)/2,v=(box.minZ+box.maxZ)/2;
   best={x:c*u+s*v,z:-s*u+c*v,w,d,yaw};
  }
 }
 return best;
}
// A separating axis between convex hulls keeps existing structures clear.
function separated(a,b){
 for(const polygon of [a,b])for(let i=0;i<polygon.length;i++){
  const p=polygon[i],q=polygon[(i+1)%polygon.length],length=Math.hypot(q.x-p.x,q.z-p.z);
  if(!length)continue;
  const x=(q.z-p.z)/length,z=(p.x-q.x)/length;
  const project=r=>r.x*x+r.z*z,first=a.map(project),second=b.map(project);
  if(Math.max(...first)<=Math.min(...second)+1e-6||Math.max(...second)<=Math.min(...first)+1e-6)return true;
 }
 return false;
}
function obstacleFor(record){
 if(record.kind==='house')return hull(houseFootprint(record));
 if(isCommercialPlan(record.kind)){const {w,d}=commercialSize(record.kind,record.seed,record.commercialPlan,record.greenhouse??record.hall);return hull(buildingFootprint(record,w,d));}
 if(isIndustrial(record.kind)){const {w,d}=industrialSpec(record);return rectangle(record.x,record.z,w,d,record.yaw);}
 return rectangle(record.x,record.z,7,7,record.yaw);
}
function residential(tags){
 return ['yes','house','detached','semidetached_house','terrace','residential','bungalow'].includes(tags.building)&&
  !tags.amenity&&!tags.shop&&!tags.office&&!tags.industrial&&(!tags['building:use']||['residential','house'].includes(tags['building:use']));
}
function encloses(outline,shape){
 if(!shape.every(p=>contains(outline,p)))return false;
 return !shape.some((a,i)=>outline.some((c,j)=>{
  const b=shape[(i+1)%shape.length],d=outline[(j+1)%outline.length];
  return cross(a,b,c)*cross(a,b,d)<-1e-8&&cross(c,d,a)*cross(c,d,b)<-1e-8;
 }));
}
function facing(box,roads){
 let best=null;
 const area={minX:box.x-80,maxX:box.x+80,minZ:box.z-80,maxZ:box.z+80};
 for(const road of roads)if(near(area,road.bounds))for(const {a,b} of road.segments){
  const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((box.x-a.x)*dx+(box.z-a.z)*dz)/(dx*dx+dz*dz||1)));
  const x=a.x+t*dx-box.x,z=a.z+t*dz-box.z,distance=Math.hypot(x,z);
  if(!best||distance<best.distance)best={distance,yaw:Math.atan2(x,z)};
 }
 return best?.yaw??box.yaw;
}
function dry(record,plan,terrain){
 const c=Math.cos(record.yaw),s=Math.sin(record.yaw),nx=Math.ceil(plan.w),nz=Math.ceil(plan.d);
 for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
  const u=plan.w*(i/nx-.5),v=plan.d*(j/nz-.5);
  if(terrain.sample(record.x+c*u+s*v,record.z-s*u+c*v).depth>0)return false;
 }
 return houseFootprint(record).every(p=>terrain.sample(p.x,p.z).depth<=0);
}
// Returns a new world: generation is explicit, repeatable and never replaces
// authored content. Unknown OSM building=yes types are procedural house proxies.
export function populateMappedBuildings(world,buildings,roads,terrain){
 const records=[...world.records];
 const sources=buildings.map(b=>{
  const polygon=hull(b.outline),box=orientedBox(polygon),envelope=rectangle(box.x,box.z,box.w+8,box.d+8,box.yaw);
  return {...b,hull:polygon,box,envelopeBox:bounds(envelope)};
 });
 const existing=[
  ...world.records.map(obstacleFor),
  ...(world.features||[]).map(f=>hull([...f.points,...(f.segments||[]).filter(s=>s.kind==='quadratic').map(s=>s.control)]))
 ].map(p=>({polygon:p,box:bounds(p)}));
 const usedRecords=new Set(records.map(r=>r.id));
 const skipped={nonResidential:0,existing:0,conflict:0,unsuitable:0,tooSmall:0,limit:0};let placed=0;
 for(const source of sources){
  if(!residential(source.tags)){skipped.nonResidential++;continue;}
  const id='osm-building-'+source.id;
  if(usedRecords.has(id)){skipped.existing++;continue;}
  if(records.length>=1_000_000){skipped.limit++;continue;}
  const box=source.box;
  const obstacles=[];
  const searchBox=source.envelopeBox;
  for(const other of sources)if(other!==source&&near(searchBox,other.envelopeBox))obstacles.push(other.hull);
  for(const other of existing)if(near(searchBox,other.box))obstacles.push(other.polygon);
  for(const road of roads)if(near(searchBox,road.bounds))for(const segment of road.segments){
   const a=segment.a,b=segment.b,length=Math.hypot(b.x-a.x,b.z-a.z);
   const width=road.width+2*(road.pavement?.width??0)+1;
   if(length>.01)obstacles.push(rectangle((a.x+b.x)/2,(a.z+b.z)/2,length+width,width,Math.atan2(-(b.z-a.z),b.x-a.x)));
  }
  if(obstacles.some(obstacle=>!separated(source.hull,obstacle))){skipped.conflict++;continue;}
  let building=null,hadFit=false;
  const preferred=source.tags.building==='bungalow'||source.tags['building:levels']==='1'?housePlans[0]:housePlans[source.id%housePlans.length];
  const plans=[preferred,...housePlans.filter(p=>p!==preferred)],target=facing(box,roads);
  const turns=[0,Math.PI,Math.PI/2,-Math.PI/2].sort((a,b)=>Math.cos(box.yaw+b-target)-Math.cos(box.yaw+a-target));
  search:for(const turn of turns)for(const plan of plans)for(const [dx,dz] of [[0,0],[-1,0],[1,0],[0,-1],[0,1]]){
   const record={id,kind:'house',x:box.x+dx,z:box.z+dz,yaw:box.yaw+turn,seed:source.id>>>0,housePlan:plan.id};
   if(!encloses(source.outline,rectangle(record.x,record.z,plan.w+.2,plan.d+.2,record.yaw)))continue;
   const footprint=hull(houseFootprint(record));
   if(obstacles.some(obstacle=>!separated(footprint,obstacle)))continue;
   hadFit=true;
   if(!dry(record,plan,terrain)||foundation(record.x,record.z,record.yaw,plan.w,plan.d,terrain.height).depth>3)continue;
   building=record;break search;
  }
  if(!building){skipped[hadFit?'unsuitable':'tooSmall']++;continue;}
  records.push(building);usedRecords.add(id);placed++;
 }
 return {world:{...world,records},placed,skipped};
}
