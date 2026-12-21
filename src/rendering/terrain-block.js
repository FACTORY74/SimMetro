import * as T from 'three';
import {periodicNoise} from './ground-detail.js';
import {hash} from '../world/world.js';
import {compiledQuays} from '../world/quays.js';

const materials=new Map();
// A four-metre repeat. Staggered courses share joint positions across the
// wrap. Relief and colour are generated from the same mortar and form ties.
function blockMaterial(finish){
 if(materials.has(finish))return materials.get(finish);
 const stone=finish==='stonework',size=512;
 const color=new Uint8ClampedArray(size*size*4),height=new Uint8ClampedArray(color.length);
 const mod=(x,n)=>(x%n+n)%n;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4,grain=hash(x,y,7)-.5;
  const fleck=hash(x>>2,y>>2,9)-.5;
  const u=x/size,v=y/size;
  const mottling=periodicNoise(u,v,12,53)-.5;
  const chips=periodicNoise(u,v,54,38)-.5;
  let shade,warmth,relief;
  if(stone){
   const t=mod(y+6*mottling+3*chips,size),row=Math.floor(t/64),course=t%64;
   const joint=k=>k*128+row%2*64+44*(hash(mod(k,4),row,80)-.5);
   let k=Math.floor((x-row%2*64)/128);
   if(x<joint(k))k--;else if(x>=joint(k+1))k++;
   const edge=Math.min(x-joint(k),joint(k+1)-x);
   const gap=Math.min(edge,course,64-course,(edge+Math.min(course,64-course)-6)*.7)+grain*2+fleck*3+chips*4;
   const face=T.MathUtils.smoothstep(gap,1.4,6);
   const stoneTone=hash(mod(k,4),row,19);
   shade=68+face*(41+42*stoneTone+36*mottling+28*chips)+grain*34+fleck*19;
   warmth=face*(hash(mod(k,4),row,21)*12-2);
   relief=48+face*149+grain*29+fleck*12+chips*45+mottling*36;
  }else{
   const seam=Math.min(x%256,256-x%256,y%128,128-y%128);
   const tie=Math.hypot(x%128-64,y%128-64);
   const recess=(seam<2?26:0)+(tie<3?57:tie<5?18:0);
   shade=154+16*mottling+8*chips+hash(x>>8,y>>7,12)*16+grain*26+fleck*10+hash(x,0,4)*6-recess;
   warmth=6;relief=166+grain*13-recess*2;
  }
  color.set([shade+warmth,shade,shade-warmth*1.5,255],i);
  height.set([relief,relief,relief,255],i);
 }
 function texture(data){
  const map=new T.DataTexture(new Uint8Array(data.buffer),size,size);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.anisotropy=4;map.needsUpdate=true;return map;
 }
 const map=texture(color);map.colorSpace=T.SRGBColorSpace;
 const mat=new T.MeshStandardMaterial({map,bumpMap:texture(height),bumpScale:stone?.52:.28,
  roughness:.94,side:T.DoubleSide});
 mat.userData.parallaxDepth=stone?.035:.009;
 materials.set(finish,mat);
 return mat;
}

// Clip the solid only to streaming tile boundaries. The terrain remains
// intact and the depth buffer resolves where it overtakes the block.
function clip(points,key,bound,sign){
 const out=[];
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length];
  const da=(a[key]-bound)*sign,db=(b[key]-bound)*sign;
  if(da>=0)out.push(a);
  if(da*db<0){
   const t=da/(da-db);
   out.push({x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z)});
  }
 }
 return out;
}

const caps=new WeakMap();
export function addTerrainBlocks(group,tile,blocks,verts){
 const {x,z,size}=tile;
 const planes=[['x',x,1],['x',x+size,-1],['z',z,1],['z',z+size,-1]];
 let floor=Infinity;
 for(const {quay:block,bounds} of compiledQuays(blocks)){
  if(bounds.maxX<x||bounds.minX>=x+size||bounds.maxZ<z||bounds.minZ>=z+size)continue;
  const {points,elevation:h}=block,xyz=[],uv=[];
  if(!caps.has(block))caps.set(block,T.ShapeUtils.triangulateShape(points.map(p=>new T.Vector2(p.x,p.z)),[]));
  function vertex(p,y,u,v){
   xyz.push(p.x-x,y,p.z-z);uv.push(u/4,v/4);
  }
  for(const triangle of caps.get(block)){
   let polygon=triangle.map(i=>points[i]);
   for(const plane of planes)polygon=clip(polygon,...plane);
   for(let i=1;i+1<polygon.length;i++){
    for(const p of [polygon[0],polygon[i+1],polygon[i]])vertex(p,h,p.x,p.z);
   }
  }
  if(floor===Infinity)for(let i=1;i<verts.length;i+=3)floor=Math.min(floor,verts[i]);
  const bottom=Math.min(floor,h)-1;
  // Extrude only original perimeter edges. Never add walls along tile cuts.
  for(let i=0;i<points.length;i++){
   const a=points[i],b=points[(i+1)%points.length];
   let lo=0,hi=1;
   for(const [key,bound,sign] of planes){
    const da=(a[key]-bound)*sign,db=(b[key]-bound)*sign;
    if((da<0&&db<0)||(da===0&&db===0&&sign<0)){hi=0;break;}
    if(da<0)lo=Math.max(lo,da/(da-db));
    if(db<0)hi=Math.min(hi,da/(da-db));
   }
   if(hi<=lo)continue;
   const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
   const p={x:a.x+lo*dx,z:a.z+lo*dz},q={x:a.x+hi*dx,z:a.z+hi*dz};
   vertex(p,h,lo*length,h);vertex(p,bottom,lo*length,bottom);vertex(q,h,hi*length,h);
   vertex(q,h,hi*length,h);vertex(p,bottom,lo*length,bottom);vertex(q,bottom,hi*length,bottom);
  }
  if(!xyz.length)continue;
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,blockMaterial(block.material));
  mesh.castShadow=mesh.receiveShadow=true;mesh.userData.terrainBlock=block.id;
  group.add(mesh);group.userData.owned.push(geometry);
 }
}
