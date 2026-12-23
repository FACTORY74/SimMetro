import * as T from 'three';
import {isTerrainBlock,compiledQuays,quayBounds,quayEdgeEffects} from '../world/quays.js';
import {boundsTouch} from '../world/airfield.js';

let concrete,wall;
function concreteMaterial(vertical){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle=vertical?'#8a8980':'#b4b3a7';ctx.fillRect(0,0,128,128);
 for(let i=0;i<1500;i++){
  const x=(i*73)%128,y=(i*37+Math.floor(i/128)*11)%128;
  ctx.fillStyle=i%2?'#ffffff0a':'#0000000a';ctx.fillRect(x,y,1,1);
 }
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
 return new T.MeshLambertMaterial({map,side:vertical?T.DoubleSide:T.FrontSide});
}
export function quayMaterials(){
 return [concrete??=concreteMaterial(false),wall??=concreteMaterial(true)];
}
function mesh(group,positions,uv,indices,material){
 if(!indices.length)return;
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geometry.setIndex(indices);geometry.computeVertexNormals();
 const result=new T.Mesh(geometry,material);result.receiveShadow=true;result.castShadow=true;
 result.userData.quay=true;group.add(result);group.userData.owned.push(geometry);
}
export function addQuays(group,tile,quays,landscape,verts,topFaces){
 if(!quays?.length)return;
 if(topFaces.length){
  concrete??=concreteMaterial(false);
  const positions=[],uv=[],remap=new Map();
  const indices=topFaces.map(i=>{
   if(!remap.has(i)){
    remap.set(i,positions.length/3);
    positions.push(verts[i*3],verts[i*3+1]+.04,verts[i*3+2]);
    uv.push((tile.x+verts[i*3])/4,(tile.z+verts[i*3+2])/4);
   }
   return remap.get(i);
  });
  mesh(group,positions,uv,indices,concrete);
 }
 const positions=[],uv=[],indices=[],bounds={minX:tile.x,maxX:tile.x+tile.size,minZ:tile.z,maxZ:tile.z+tile.size};
 for(const {quay} of compiledQuays(quays)){
  if(isTerrainBlock(quay)||!boundsTouch(bounds,quayBounds(quay)))continue;
  const effects=quayEdgeEffects(quay);
  quay.points.forEach((a,i)=>{
   if(effects[i]!=='dredge')return;
   const b=quay.points[(i+1)%quay.points.length],dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
   let start=0,end=1;
   for(const [p,d,min,max] of [[a.x,dx,bounds.minX,bounds.maxX],[a.z,dz,bounds.minZ,bounds.maxZ]]){
    if(Math.abs(d)<1e-10){if(p<min||p>max)return;}
    else {start=Math.max(start,Math.min((min-p)/d,(max-p)/d));end=Math.min(end,Math.max((min-p)/d,(max-p)/d));}
   }
   if(end-start<1e-8)return;
   const p={x:a.x+dx*start,z:a.z+dz*start},q={x:a.x+dx*end,z:a.z+dz*end};
   const winding=Math.sign(quay.points.reduce((sum,p,j)=>{
    const q=quay.points[(j+1)%quay.points.length];return sum+p.x*q.z-q.x*p.z;
   },0)),nx=winding*dz/length*.02,nz=-winding*dx/length*.02;
   let bottom=-quay.dredgeDepth;
   const steps=Math.max(1,Math.ceil((end-start)*length/4));
   for(let j=0;j<=steps;j++)bottom=Math.min(bottom,landscape.height(p.x+(q.x-p.x)*j/steps+nx,p.z+(q.z-p.z)*j/steps+nz));
   bottom-=2;
   const base=positions.length/3;
   positions.push(p.x-tile.x,bottom,p.z-tile.z,q.x-tile.x,bottom,q.z-tile.z,
    p.x-tile.x,quay.elevation,p.z-tile.z,q.x-tile.x,quay.elevation,q.z-tile.z);
   uv.push(start*length/4,bottom/2,end*length/4,bottom/2,start*length/4,quay.elevation/2,end*length/4,quay.elevation/2);
   indices.push(base,base+1,base+2,base+2,base+1,base+3);
  });
 }
 if(indices.length){wall??=concreteMaterial(true);mesh(group,positions,uv,indices,wall);}
}
