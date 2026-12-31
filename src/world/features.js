import {validBoundaryDesign} from './boundary-design.js';
import {isServiceSite,siteSize,siteBevel} from './service-sites.js';
import {sampleRoadCurve} from './roads.js';
import {commercialSize,isCommercialPlan} from './commercial-plans.js';
import {houseFootprint} from './house-plans.js';
import {buildingFootprint} from './plan-geometry.js';
import {isIndustrial,industrialSpec} from './industrial.js';

import {golfSurfaces} from './golf.js';

const patches=[...Object.keys(golfSurfaces),'patch-sand','patch-gravel','patch-tarmac','patch-parking','patch-concrete','patch-loading','patch-oil'];
const linearKinds=['picket-fence','tall-fence','short-hedge','tall-hedge','low-wall','high-wall'],areaKinds=['tarmac-drive','flower-bed',...patches];
export const isLinearFeature=kind=>linearKinds.includes(kind);
export const isTerrainPatch=kind=>patches.includes(kind);
const pointValid=(p,limit)=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.abs(p.x)<=limit&&Math.abs(p.z)<=limit;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const cross=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
export function pointInFeatureArea(x,z,points,padding=0){
 let inside=false;
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  let a=points[j],b=points[i],dx=b.x-a.x,dz=b.z-a.z,length2=dx*dx+dz*dz;
  let t=length2?Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/length2)):0;
  if((x-a.x-t*dx)**2+(z-a.z-t*dz)**2<=padding*padding+1e-12)return true;
  if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)inside=!inside;
 }
 return inside;
}
// Match the draw order when a green or sand trap overlaps a fairway.
export function terrainPatchAt(features,x,z){
 let top=null;
 for(const f of features)if(isTerrainPatch(f.kind)&&(!top||f.id.localeCompare(top.id)>0)&&pointInFeatureArea(x,z,f.points))top=f;
 return top;
}
export function grassExclusionArea(feature){
 let points;
 if(feature.kind==='house')points=houseFootprint(feature);
 else if(isCommercialPlan(feature.kind)){
  const {w,d}=commercialSize(feature.kind,feature.seed,feature.commercialPlan,feature.shed??feature.greenhouse??feature.hall);
  points=buildingFootprint(feature,w,d);
 }else if(isServiceSite(feature.kind)||isIndustrial(feature.kind)||feature.kind==='pallet'){
  const {w,d}=isServiceSite(feature.kind)?siteSize(feature.kind,feature.seed):feature.kind==='pallet'?{w:1.2,d:1}:industrialSpec(feature);
  const c=Math.cos(feature.yaw),s=Math.sin(feature.yaw),edge=siteBevel(feature.kind),X=w/2+edge,Z=d/2+edge;
  points=[[-X,-Z],[X,-Z],[X,Z],[-X,Z]].map(([x,z])=>({x:feature.x+c*x+s*z,z:feature.z-s*x+c*z}));
 }else if(areaKinds.includes(feature.kind))points=feature.points;
 else return null;
 let xs=points.map(p=>p.x),zs=points.map(p=>p.z);
 return {points,minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)};
}
function intersects(a,b,c,d){
 const on=(p,q,r)=>Math.abs(cross(p,q,r))<1e-8&&r.x>=Math.min(p.x,q.x)-1e-8&&r.x<=Math.max(p.x,q.x)+1e-8&&r.z>=Math.min(p.z,q.z)-1e-8&&r.z<=Math.max(p.z,q.z)+1e-8;
 let ab=cross(a,b,c),ac=cross(a,b,d),cd=cross(c,d,a),ce=cross(c,d,b);
 return ab*ac<0&&cd*ce<0||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);
}
export function validFeature(feature,limit=500){
 if(!feature||typeof feature.id!=='string'||
  !Array.isArray(feature.points)||feature.points.length>128)return false;
 if(feature.buildingId!==undefined&&(feature.kind!=='patch-parking'||typeof feature.buildingId!=='string'||!feature.buildingId))return false;
 let points=feature.points;
 if(!points.every(p=>pointValid(p,limit)))return false;
 if((isLinearFeature(feature.kind)||feature.kind==='flower-bed')&&!validBoundaryDesign(feature))return false;
 if(isLinearFeature(feature.kind)){
  if(points.length<2||!Array.isArray(feature.segments)||feature.segments.length!==points.length-1)return false;
  let length=0;
  for(let i=0;i<feature.segments.length;i++){
   let a=points[i],b=points[i+1],segment=feature.segments[i];
   if(distance(a,b)<.1||!segment||!['line','quadratic'].includes(segment.kind))return false;
   if(segment.kind==='quadratic'){
    if(!pointValid(segment.control,limit))return false;
    length+=distance(a,segment.control)+distance(segment.control,b);
   }else length+=distance(a,b);
  }
  return length<=1000;
 }
 if(!areaKinds.includes(feature.kind)||points.length<3)return false;
 let xs=points.map(p=>p.x),zs=points.map(p=>p.z),area=0;
 if(Math.max(...xs)-Math.min(...xs)>200||Math.max(...zs)-Math.min(...zs)>200)return false;
 for(let i=0;i<points.length;i++){
  let a=points[i],b=points[(i+1)%points.length];
  if(distance(a,b)<.1)return false;
  let c=points[(i+2)%points.length];
  if(Math.abs(cross(a,b,c))<1e-8&&(a.x-b.x)*(c.x-b.x)+(a.z-b.z)*(c.z-b.z)>0)return false;
  area+=a.x*b.z-b.x*a.z;
  for(let j=i+1;j<points.length;j++){
   if(j===i+1||i===0&&j===points.length-1)continue;
   if(intersects(a,b,points[j],points[(j+1)%points.length]))return false;
  }
 }
 return Math.abs(area)>1;
}
export function validFeatures(features,limit=500){
 if(features===undefined)return true;
 if(!Array.isArray(features)||features.length>1000)return false;
 let ids=new Set();
 for(let feature of features){
  if(!validFeature(feature,limit)||ids.has(feature.id))return false;
  ids.add(feature.id);
 }
 return true;
}
export function featurePath(feature){
 let out=[feature.points[0]];
 for(let i=0;i<feature.segments.length;i++){
  let a=feature.points[i],b=feature.points[i+1],s=feature.segments[i];
  out.push(...(s.kind==='quadratic'?sampleRoadCurve(a,s.control,b).slice(1):[b]));
 }
 return out;
}
