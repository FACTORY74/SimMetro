import {validPolygon} from './polygon.js';
import {pointInFeatureArea} from './features.js';

export const airfieldShoulder=24;
const cache=new WeakMap(),shoulder=airfieldShoulder,bank=32;
export const airfieldSurfaceHeight=.25;
const span=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
function segmentDistance(x,z,a,b){
 const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));
 return Math.hypot(x-a.x-t*dx,z-a.z-t*dz);
}
export function runwayFrame(surface){
 const [a,b]=surface.points,length=span(a,b);
 return {a,b,length,dx:(b.x-a.x)/length,dz:(b.z-a.z)/length};
}
export function runwayOutline(surface){
 const {a,b,dx,dz}=runwayFrame(surface),x=-dz*surface.width/2,z=dx*surface.width/2;
 return [{x:a.x+x,z:a.z+z},{x:b.x+x,z:b.z+z},{x:b.x-x,z:b.z-z},{x:a.x-x,z:a.z-z}];
}
export function surfaceBounds(surface){
 const points=surface.kind==='runway'?runwayOutline(surface):surface.points,pad=surface.kind==='taxiway'?surface.width/2:0;
 return {minX:Math.min(...points.map(p=>p.x))-pad,maxX:Math.max(...points.map(p=>p.x))+pad,
  minZ:Math.min(...points.map(p=>p.z))-pad,maxZ:Math.max(...points.map(p=>p.z))+pad};
}
export function boundsTouch(a,b,padding=0){
 return a.maxX+padding>=b.minX&&a.minX-padding<=b.maxX&&a.maxZ+padding>=b.minZ&&a.minZ-padding<=b.maxZ;
}
export function surfaceDistance(surface,x,z){
 if(surface.kind==='runway'){
  const {a,length,dx,dz}=runwayFrame(surface),u=(x-a.x)*dx+(z-a.z)*dz,v=Math.abs((z-a.z)*dx-(x-a.x)*dz);
  return Math.hypot(Math.max(0,-u,u-length),Math.max(0,v-surface.width/2));
 }
 if(surface.kind==='apron'&&pointInFeatureArea(x,z,surface.points))return 0;
 let distance=Infinity,points=surface.points,count=surface.kind==='apron'?points.length:points.length-1;
 for(let i=0;i<count;i++)distance=Math.min(distance,segmentDistance(x,z,points[i],points[(i+1)%points.length]));
 return Math.max(0,distance-(surface.kind==='taxiway'?surface.width/2:0));
}
export function compiledAirfield(airfield){
 if(!airfield)return [];
 if(!cache.has(airfield))cache.set(airfield,airfield.surfaces.map(surface=>({surface,bounds:surfaceBounds(surface)})));
 return cache.get(airfield);
}
export function airfieldDistance(airfield,x,z,max=Infinity){
 let best=max;
 for(const {surface,bounds} of compiledAirfield(airfield)){
  if(x<bounds.minX-best||x>bounds.maxX+best||z<bounds.minZ-best||z>bounds.maxZ+best)continue;
  best=Math.min(best,surfaceDistance(surface,x,z));if(best===0)break;
 }
 return best;
}
export function onAirfield(airfield,x,z,padding=0){
 return airfieldDistance(airfield,x,z,padding+1e-6)<=padding;
}
export function airfieldHeight(airfield,x,z,natural){
 const distance=airfieldDistance(airfield,x,z,shoulder+bank);
 if(distance>=shoulder+bank)return natural;
 const t=Math.max(0,(distance-shoulder)/bank),blend=t*t*(3-2*t);
 return airfield.elevation+(natural-airfield.elevation)*blend;
}
export function airfieldSample(airfield,x,z,p){
 const height=airfieldHeight(airfield,x,z,p.height);
 if(height===p.height&&!onAirfield(airfield,x,z,shoulder))return p;
 const flat=onAirfield(airfield,x,z,shoulder),water=flat?Math.min(p.water,height-.2):p.water;
 return {...p,height,water,depth:water-height,...(flat?{slope:0,kind:'grass'}:{})};
}
export function changedAirfieldBounds(...airfields){
 return airfields.flatMap(airfield=>compiledAirfield(airfield).map(({bounds})=>({
  minX:bounds.minX-shoulder-bank,minZ:bounds.minZ-shoulder-bank,maxX:bounds.maxX+shoulder+bank,maxZ:bounds.maxZ+shoulder+bank
 })));
}
export function runwayDesignation(surface,variation=0){
 const {dx,dz}=runwayFrame(surface),heading=(Math.atan2(dx,-dz)*180/Math.PI-variation+720)%360;
 const first=Math.round(heading/10)%36||36,second=(first+17)%36+1;
 return [first,second].map(n=>String(n).padStart(2,'0'));
}
export function validAirfield(airfield,limit=500){
 if(airfield===undefined)return true;
 if(!airfield||!Number.isFinite(airfield.elevation)||airfield.elevation< -100||airfield.elevation>2000||
  !Number.isFinite(airfield.magneticVariation)||Math.abs(airfield.magneticVariation)>180||
  !Array.isArray(airfield.surfaces)||airfield.surfaces.length>200)return false;
 const ids=new Set();
 for(const surface of airfield.surfaces){
  if(!surface||typeof surface.id!=='string'||!surface.id||surface.id.length>100||ids.has(surface.id)||
   typeof surface.name!=='string'||surface.name.length>80||!['runway','taxiway','apron'].includes(surface.kind)||
   !['asphalt','concrete','grass'].includes(surface.surface)||!Array.isArray(surface.points)||surface.points.length>128||
   !surface.points.every(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.abs(p.x)<=limit&&Math.abs(p.z)<=limit))return false;
  ids.add(surface.id);
  if(surface.kind==='apron'){
  if(!validPolygon(surface.points,limit))return false;
  }else{
   if(!Number.isFinite(surface.width)||surface.width<6||surface.width>150||surface.points.length<2)return false;
   if(surface.kind==='runway'&&(surface.points.length!==2||span(...surface.points)<120||
    !Number.isInteger(surface.priority)||surface.priority<0||surface.priority>99))return false;
   for(let i=1;i<surface.points.length;i++)if(span(surface.points[i-1],surface.points[i])<1)return false;
  }
  const b=surfaceBounds(surface);
  if(b.minX< -limit||b.maxX>limit||b.minZ< -limit||b.maxZ>limit)return false;
 }
 return true;
}
export function requireAirfield(airfield,limit=500){
 if(!validAirfield(airfield,limit))throw Error('Invalid airfield: keep surfaces inside the editing bounds, use simple aprons, widths 6-150 m and runways at least 120 m long.');
 return airfield;
}
