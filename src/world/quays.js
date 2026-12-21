import {validPolygon} from './polygon.js';
import {pointInFeatureArea} from './features.js';
import {boundsTouch,changedAirfieldBounds} from './airfield.js';

const cache=new WeakMap();
export const quayBlend=8;
const cross=(a,b,p)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
// Only legacy quays grade the terrain. TerrainBlocks have independent tops.
export const isTerrainBlock=q=>q?.kind==='terrainBlock';
export function terrainBlock({id,name,points,elevation,material='concrete'}){
 return {kind:'terrainBlock',id,name,points,elevation,material};
}
const margin=q=>isTerrainBlock(q)?0:q.dredgeWidth+quayBlend;
export function quayEdgeEffects(quay){
 if(isTerrainBlock(quay))return quay.points.map(()=>'none');
 return quay.edgeEffects??quay.waterfront.map(water=>water?'dredge':'blend');
}
export function quayBounds(quay,padding=0){
 return {minX:Math.min(...quay.points.map(p=>p.x))-padding,minZ:Math.min(...quay.points.map(p=>p.z))-padding,
  maxX:Math.max(...quay.points.map(p=>p.x))+padding,maxZ:Math.max(...quay.points.map(p=>p.z))+padding};
}
export function compiledQuays(quays=[]){
 if(!cache.has(quays))cache.set(quays,quays.map(quay=>({quay,bounds:quayBounds(quay,margin(quay)),effects:quayEdgeEffects(quay),
  winding:Math.sign(quay.points.reduce((sum,p,i)=>{
   const q=quay.points[(i+1)%quay.points.length];return sum+p.x*q.z-q.x*p.z;
  },0))})));
 return cache.get(quays);
}
export function quayAt(quays,x,z){
 return compiledQuays(quays).find(({quay,bounds})=>x>=bounds.minX-1e-6&&x<=bounds.maxX+1e-6&&z>=bounds.minZ-1e-6&&z<=bounds.maxZ+1e-6&&pointInFeatureArea(x,z,quay.points))?.quay;
}
export function quayDistance(quay,x,z){
 let distance=Infinity,edge=0;
 quay.points.forEach((a,i)=>{
  const b=quay.points[(i+1)%quay.points.length],dx=b.x-a.x,dz=b.z-a.z;
  const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));
  const d=Math.hypot(x-a.x-t*dx,z-a.z-t*dz);
  if(d<distance){distance=d;edge=i;}
 });
 return {distance,edge};
}
function polygonsOverlap(a,b){
 if(!boundsTouch(quayBounds({points:a}),quayBounds({points:b})))return false;
 if(a.some(p=>pointInFeatureArea(p.x,p.z,b))||b.some(p=>pointInFeatureArea(p.x,p.z,a)))return true;
 return a.some((p,i)=>b.some((r,j)=>{
   const q=a[(i+1)%a.length],s=b[(j+1)%b.length];
   return cross(p,q,r)*cross(p,q,s)<0&&cross(r,s,p)*cross(r,s,q)<0;
 }));
}
export function quayHullBlocked(quays,hull){
 return compiledQuays(quays).some(({quay})=>polygonsOverlap(quay.points,hull));
}
export function quaySample(quays,x,z,p){
 const inside=quayAt(quays,x,z);
 if(inside&&(!isTerrainBlock(inside)||inside.elevation>=p.height))return {...p,height:inside.elevation,depth:p.water-inside.elevation,slope:0,kind:'concrete'};
 let height=p.height,dredged=Infinity,landwardDistance=Infinity;
 for(const {quay,bounds,winding,effects} of compiledQuays(quays)){
  if(isTerrainBlock(quay))continue;
  if(x<bounds.minX||x>bounds.maxX||z<bounds.minZ||z>bounds.maxZ)continue;
  const {distance,edge}=quayDistance(quay,x,z),effect=effects[edge],waterfront=effect==='dredge';
  if(effect==='none')continue;
  if(waterfront){
   const a=quay.points[edge],b=quay.points[(edge+1)%quay.points.length],dx=b.x-a.x,dz=b.z-a.z;
   const along=((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz);
   if(along<0||along>1||cross(a,b,{x,z})*winding>0)continue;
  }
  const t=Math.max(0,Math.min(1,(distance-(waterfront?quay.dredgeWidth:0))/quayBlend)),blend=t*t*(3-2*t);
  if(t===1)continue;
  const target=waterfront?Math.min(p.height,-quay.dredgeDepth):quay.elevation;
  const graded=target+(p.height-target)*blend;
  if(waterfront)dredged=Math.min(dredged,graded);
  else if(distance<landwardDistance){height=graded;landwardDistance=distance;}
 }
 height=Math.min(height,dredged);
 if(height===p.height)return p;
 const depth=p.water-height;
 return {...p,height,depth,kind:depth>0?(p.water===0?'sea':'freshwater'):p.kind};
}
// TerrainBlocks are independent solids. Only legacy quays change the
// heightfield used to build terrain, including its water and road meshes.
const layers=new WeakMap();
export function polygonLayers(items){
 if(!layers.has(items))layers.set(items,{
  quays:items.filter(q=>!isTerrainBlock(q)),blocks:items.filter(isTerrainBlock)
 });
 return layers.get(items);
}
export function applyQuays(landscape,structures){
 const get=()=>polygonLayers(structures()).quays;
 const blocks=()=>polygonLayers(structures()).blocks;
 const {height,sample,field,groundAt=height,walkable}=landscape;
 const surface=landscape.terrainSurface={};
 const modified=(x,z)=>quaySample(get(),x,z,field(x,z));
 surface.field=modified;
 landscape.quayBlocked=hull=>quayHullBlocked(structures(),hull);
 surface.height=(x,z)=>modified(x,z).height;
 surface.sample=(x,z)=>{
  const p=quaySample(get(),x,z,sample(x,z));
  if(p.kind==='concrete'||p.height===height(x,z))return p;
  const slope=Math.hypot(surface.height(x+1,z)-surface.height(x-1,z),surface.height(x,z+1)-surface.height(x,z-1))/2;
  return {...p,slope};
 };
 // Support walkers, vehicles and objects on the higher of the two surfaces.
 landscape.field=(x,z)=>quaySample(blocks(),x,z,modified(x,z));
 landscape.height=(x,z)=>Math.max(surface.height(x,z),quayAt(blocks(),x,z)?.elevation??-Infinity);
 landscape.sample=(x,z)=>quaySample(blocks(),x,z,surface.sample(x,z));
 landscape.groundAt=(x,z)=>{
  const p=modified(x,z);
  const ground=quayAt(get(),x,z)||p.height!==height(x,z)?p.height:groundAt(x,z);
  return Math.max(ground,quayAt(blocks(),x,z)?.elevation??-Infinity);
 };
 landscape.walkable=(x,z)=>{
  const p=landscape.sample(x,z);
  if(p.kind==='concrete')return true;
  return p.height===height(x,z)?walkable(x,z):p.depth<=.52&&p.slope<=.92;
 };
}
export function changedQuayBounds(...quays){
 return quays.flatMap(list=>compiledQuays(list).map(({bounds})=>bounds));
}
export function validQuays(quays,limit=500,airfield){
 if(quays===undefined)return true;
 if(!Array.isArray(quays)||quays.length>100)return false;
 const ids=new Set();
 for(const q of quays){
  if(!q||typeof q.id!=='string'||!q.id||q.id.length>100||ids.has(q.id)||typeof q.name!=='string'||q.name.length>80||
   !Number.isFinite(q.elevation)||
   !Array.isArray(q.points)||q.points.length<3||q.points.length>64)return false;
  if(isTerrainBlock(q)){
   if(q.elevation<0||q.elevation>1000||!['stonework','concrete'].includes(q.material)||
    ['edgeEffects','waterfront','dredgeWidth','dredgeDepth'].some(key=>key in q))return false;
  }else{
   if(q.kind!==undefined||q.elevation<.2||q.elevation>100||
    !Number.isFinite(q.dredgeDepth)||q.dredgeDepth<.5||q.dredgeDepth>30||
    !Number.isFinite(q.dredgeWidth)||q.dredgeWidth<2||q.dredgeWidth>100)return false;
   if(q.edgeEffects!==undefined){
    if(q.waterfront!==undefined||!Array.isArray(q.edgeEffects)||q.edgeEffects.length!==q.points.length||
     !q.edgeEffects.every(effect=>['none','blend','dredge'].includes(effect)))return false;
   }else if(!Array.isArray(q.waterfront)||q.waterfront.length!==q.points.length||!q.waterfront.every(v=>typeof v==='boolean'))return false;
  }
  if(!validPolygon(q.points,limit))return false;
  ids.add(q.id);
  if(changedAirfieldBounds(airfield).some(b=>boundsTouch(b,quayBounds(q,margin(q)))))return false;
 }
 for(let i=0;i<quays.length;i++)for(let j=i+1;j<quays.length;j++){
  if(polygonsOverlap(quays[i].points,quays[j].points))return false;
 }
 return true;
}
export function requireQuays(quays,limit=500,airfield){
 if(!validQuays(quays,limit,airfield))throw Error('Invalid quays: use separate simple polygons (3-64 corners), elevation 0.2-100 m, dredged depth 0.5-30 m and width 2-100 m. Keep clear of airfield grading.');
 return quays;
}

// Split terrain triangles on the exact boundary, not on the nearest grid cell.
export function splitQuayPolygon(points,quays){
 if(points.length===2){
  const [a,b]=points,values=[0,1];
  for(const {quay} of compiledQuays(quays))quay.points.forEach((c,i)=>{
   const d=quay.points[(i+1)%quay.points.length],v=cross(c,d,a),w=cross(c,d,b);
   if(v*w<0){
    const t=v/(v-w),p={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};
    if(p.x>=Math.min(c.x,d.x)-1e-8&&p.x<=Math.max(c.x,d.x)+1e-8&&p.z>=Math.min(c.z,d.z)-1e-8&&p.z<=Math.max(c.z,d.z)+1e-8)values.push(t);
   }
  });
  const sorted=[...new Set(values)].sort((a,b)=>a-b),point=t=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
  return sorted.slice(1).map((t,i)=>[point(sorted[i]),point(t)]);
 }
 let pieces=[points];
 const bounds={minX:Math.min(...points.map(p=>p.x)),maxX:Math.max(...points.map(p=>p.x)),
  minZ:Math.min(...points.map(p=>p.z)),maxZ:Math.max(...points.map(p=>p.z))};
 for(const {quay} of compiledQuays(quays)){
  if(!boundsTouch(bounds,quayBounds(quay)))continue;
  for(let i=0;i<quay.points.length;i++){
   const a=quay.points[i],b=quay.points[(i+1)%quay.points.length];
   if(!boundsTouch(bounds,{minX:Math.min(a.x,b.x),maxX:Math.max(a.x,b.x),minZ:Math.min(a.z,b.z),maxZ:Math.max(a.z,b.z)}))continue;
   pieces=pieces.flatMap(polygon=>{
    const values=polygon.map(p=>cross(a,b,p));
    if(!values.some(v=>v>1e-8)||!values.some(v=>v< -1e-8))return [polygon];
    return [1,-1].map(sign=>{
     const out=[];
     polygon.forEach((p,k)=>{
      const next=polygon[(k+1)%polygon.length],v=values[k],w=values[(k+1)%polygon.length];
      if(sign*v>=0)out.push(p);
      if(v*w<0){const t=v/(v-w);out.push({x:p.x+(next.x-p.x)*t,z:p.z+(next.z-p.z)*t});}
     });
     return out;
    });
   });
  }
 }
 return pieces;
}
export function quayTerrainSample(landscape,point,centre,quays){
 const inside=quayAt(quays,centre.x,centre.z);
 if(inside){
  const sample=landscape.sample(point.x,point.z);
  return {...sample,height:inside.elevation-.04};
 }
 const boundary=quayAt(quays,point.x,point.z);
 if(!boundary)return landscape.sample(point.x,point.z);
 const {winding}=compiledQuays(quays).find(({quay})=>quay===boundary);
 let nx=0,nz=0;
 boundary.points.forEach((a,i)=>{
  const b=boundary.points[(i+1)%boundary.points.length],dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
  const t=Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.z-a.z)*dz)/(length*length)));
  if(Math.hypot(point.x-a.x-t*dx,point.z-a.z-t*dz)>1e-6)return;
  nx+=winding*dz/length;nz-=winding*dx/length;
 });
 // An outward normal (or corner bisector) is independent of triangle shape.
 const length=Math.hypot(nx,nz);
 if(!length)throw Error('Cannot sample an exterior quay vertex away from its boundary.');
 const offset=1e-4/length;
 return landscape.sample(point.x+nx*offset,point.z+nz*offset);
}
