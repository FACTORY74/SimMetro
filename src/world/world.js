// All authoritative positions are JS Numbers (binary64). Render coordinates are relative.
export const CHUNK=64;
export function hash(x,z,s=0){let n=Math.imul(x|0,374761393)^Math.imul(z|0,668265263)^Math.imul(s|0,1442695041);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;}
export function rng(seed){let n=seed|0;return()=>{n=(n+0x6D2B79F5)|0;let t=Math.imul(n^(n>>>15),1|n);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
const smooth=t=>t*t*(3-2*t);
export function noise(x,z,scale,s){let a=Math.floor(x/scale),b=Math.floor(z/scale),u=smooth(x/scale-a),v=smooth(z/scale-b);let h=(i,j)=>hash(i,j,s);return (h(a,b)*(1-u)+h(a+1,b)*u)*(1-v)+(h(a,b+1)*(1-u)+h(a+1,b+1)*u)*v;}
export function height(x,z){let h=(noise(x,z,256,2)-.5)*42+(noise(x,z,72,3)-.5)*12+(noise(x,z,19,4)-.5)*2.5;let d=Math.hypot(x,z);return d<=85?0:h*smooth(Math.max(0,Math.min(1,(d-85)/90)));}
export function surfaceFrame(x,z,yaw,w,d,surface=height){
 let c=Math.cos(yaw),s=Math.sin(yaw),halfW=Math.max(.35,w*.32),halfD=Math.max(.65,d*.32);
 let sample=(lx,lz)=>surface(x+c*lx+s*lz,z-s*lx+c*lz);
 let left=sample(-halfW,0),right=sample(halfW,0),rear=sample(0,-halfD),front=sample(0,halfD);
 return terrainFrame(yaw,(left+right+rear+front)/4,(right-left)/(halfW*2),(front-rear)/(halfD*2));
}
export function terrainFrame(yaw,y,across,along){
 const c=Math.cos(yaw),s=Math.sin(yaw);
 let normalize=v=>{let n=Math.hypot(...v);return v.map(a=>a/n);};
 let cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 let zAxis=normalize([s,along,c]);
 let approximateX=normalize([c,across,-s]);
 let yAxis=normalize(cross(zAxis,approximateX)),xAxis=normalize(cross(yAxis,zAxis));
 return {y,xAxis,yAxis,zAxis};
}
export function accessStepProfile(drop,count){let d=Math.max(.12,drop),n=Math.max(1,count|0);return Array.from({length:n},(_,i)=>{let top=-d*(i+1)/n,bottom=-d-.12;return {top,bottom,height:Math.max(.12,top-bottom),y:(top+bottom)/2};});}
export function foundation(x,z,yaw,w,d,surface=height,clearance=.25){let c=Math.cos(yaw),s=Math.sin(yaw),min=Infinity,max=-Infinity,nx=Math.ceil(w),nz=Math.ceil(d);for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){let lx=w*(i/nx-.5),lz=d*(j/nz-.5),y=surface(x+c*lx+s*lz,z-s*lx+c*lz);min=Math.min(min,y);max=Math.max(max,y);}let top=max+clearance;return {top,depth:top-min+clearance};}
export function onFoundation(x,z,r,w,d){let dx=x-r.x,dz=z-r.z,c=Math.cos(r.yaw),s=Math.sin(r.yaw);return Math.abs(c*dx-s*dz)<=w/2&&Math.abs(s*dx+c*dz)<=d/2;}
export function chunkKey(x,z){return `${Math.floor(x/CHUNK)},${Math.floor(z/CHUNK)}`;}
export function localPosition(x,y,z,origin){return [x-origin.x,y-origin.y,z-origin.z];}
export function desiredTiles(x,z,detail=1.65,radius=1){ // concentric, aligned quadtree leaves; no overlapping tiles
 const root=CHUNK*8,ix=Math.floor(x/root),iz=Math.floor(z/root),out=[];
 function visit(a,b,size){const d=Math.max(Math.abs(x-(a+size/2)),Math.abs(z-(b+size/2)));if(size>CHUNK&&d<size*detail){let s=size/2;for(let i=0;i<2;i++)for(let j=0;j<2;j++)visit(a+i*s,b+j*s,s);}else out.push({x:a,z:b,size,key:`${a}:${b}:${size}`});}
 for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++)visit((ix+i)*root,(iz+j)*root,root);return out;
}
