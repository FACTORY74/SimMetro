import {onFoundation} from './world.js';

export const serviceSites={
 'sewage-treatment':['Sewage treatment works',26,20],
 'waste-disposal':['Waste transfer station',22,18],
 'recycling-centre':['Recycling centre',20,14],
 'water-pumping-station':['Water pumping station',14,11],
 'bus-stop':['Bus stop',5,2],
 'car-workshop':['Car workshop / garage',16,15],
 'petrol-station':['Petrol station',22,18],
 'charging-station':['EV charging station',16,9]
};
export const isServiceSite=kind=>typeof kind==='string'&&Object.hasOwn(serviceSites,kind);
export const isFuelStop=kind=>kind==='petrol-station'||kind==='charging-station';
const bevelledSites=new Set(['car-workshop','charging-station','petrol-station','waste-disposal','recycling-centre']);
export const siteBevel=kind=>bevelledSites.has(kind) ? .8 : 0;
export const padClearance=.06;

// The street is on local +Z. Cars face the chargers or stop between pump islands.
export function stationLayout(kind,w){
 const ev=kind==='charging-station',count=ev?(w-4)/3:3;
 const units=Array.from({length:count},(_,i)=>(i-(count-1)/2)*(ev?3:6));
 return {units,z:ev?-3.3:2.1,lanes:ev?units:[-3,3]};
}

// Each side is a strip of triangles. Its outer corners meet the neighbouring
// strips on the diagonal, even when the pad sits on sloping terrain.
export function fitSiteBevel(r,w,d,top,surface){
 const run=siteBevel(r.kind),c=Math.cos(r.yaw),s=Math.sin(r.yaw);
 const positions=[],indices=[];
 function side(nx,nz,width,depth){
  const count=Math.ceil(width*2),start=positions.length/3,drops=[];
  for(let i=0;i<=count;i++){
   const u=i/count-.5;
   const x=nx*(depth/2+run)-nz*u*(width+2*run);
   const z=nz*(depth/2+run)+nx*u*(width+2*run);
   const y=surface(r.x+c*x+s*z,r.z-s*x+c*z)-top;
   drops.push(y);
   positions.push(nx*depth/2-nz*u*width,0,nz*depth/2+nx*u*width,x,y,z);
   const k=start+2*i;
   if(i<count)indices.push(k,k+2,k+1,k+1,k+2,k+3);
  }
  return (along,t)=>{
   // Interpolate the same diagonal as the mesh. On the first triangle
   // only the left outer vertex contributes to the drop.
   const span=width+2*run*t;
   const u=(along/span+.5)*count,i=Math.max(0,Math.min(count-1,Math.floor(u)));
   const right=Math.max(0,Math.min(t,(u-i-1)*span/(width+2*run)+t));
   return top+(t-right)*drops[i]+right*drops[i+1];
  };
 }
 const front=side(0,1,w,d),back=side(0,-1,w,d),left=side(-1,0,d,w),right=side(1,0,d,w);
 function height(x,z){
  const dx=x-r.x,dz=z-r.z,u=c*dx-s*dz,v=s*dx+c*dz;
  const a=Math.abs(u)-w/2,b=Math.abs(v)-d/2,t=Math.max(a,b)/run;
  if(t<=0)return top;
  if(t>=1)return -Infinity;
  if(a>b)return u>0?right(v,t):left(-v,t);
  return v>0?front(-u,t):back(u,t);
 }
 return {positions,indices,height};
}

export function siteGround(e,x,z,ground){
 if(e.access)return Math.max(ground,e.access(x,z));
 return onFoundation(x,z,e.r,e.w,e.d)?Math.max(ground,e.y):ground;
}
export function siteSize(kind,seed){
 const [,width,d]=serviceSites[kind];
 const extra=(seed>>>0)%2;
 const w=kind==='car-workshop'?width+extra*4:kind==='charging-station'?width+extra*6:width;
 return {w,d};
}

export function underSiteRoof(roofs,r,eye,base){
 const c=Math.cos(r.yaw),s=Math.sin(r.yaw),dx=eye.x-r.x,dz=eye.z-r.z;
 const x=c*dx-s*dz,z=s*dx+c*dz;
 return eye.y>=base&&roofs.some(b=>eye.y<base+b.h&&Math.abs(x-b.x)<b.w/2&&Math.abs(z-b.z)<b.d/2);
}
