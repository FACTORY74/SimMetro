// Module workers have no import map. Use the same Three core as the renderer.
import * as T from '../vendor/three-0.188.0/build/three.core.js';
import {hash,noise} from '../world/world.js';
import {boundsTouch} from '../world/airfield.js';
import {compiledQuays,quayBounds,splitQuayPolygon,quayTerrainSample,quayAt} from '../world/quays.js';
import {subdivisions,kinds} from '../streaming/terrain-grid.js';
import {smoothTileEdgeNormals} from './terrain-normals.js';

const colors={
 grass:0x849854,sand:0xe8cc91,gravel:0xa39982,rock:0x857c70,
 sea:0x877e68,freshwater:0x766c4f,concrete:0xb4b3a7
};
const heath=new T.Color(0x96944e),meadow=new T.Color(0x58814c),wet=new T.Color(0x987f58);
function paintGround(color,p,x,z){
 color.set(colors[p.kind]);
 if(p.kind==='grass')color.lerp(meadow,noise(x,z,68,90)).lerp(heath,noise(x,z,27,71)*.48);
 if(p.kind==='sand')color.lerp(wet,Math.max(0,1-p.height/.95));
 const scale=p.kind==='rock' ? .62+.48*hash(Math.floor(x/3),Math.floor(z/3),56):.9+.16*noise(x,z,5,73);
 color.multiplyScalar(scale);
}

// Keep clipping coordinates in double precision. Only the final GPU attributes
// are rounded to floats. Both synchronous edits and streamed tiles use this path.
export function terrainBuffers(t,surface,height,grid,quays){
 const n=subdivisions;
 const samples=[];
 let step=t.size/n,verts=grid?Array.from(grid.positions):[],cover=[],sand=[],colors=[],idx=[],c=new T.Color();
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
  const x=t.x+i*step,z=t.z+j*step;
  if(surface){
   const k=samples.length;
   let p;
   if(grid){
    const y=verts[k*3+1],water=grid.water[k];
    p={height:y,water,depth:water-y,kind:kinds[grid.kind[k]]};
   }else{
    p=surface.sample(x,z);verts.push(i*step,p.height,j*step);
   }
   samples.push(p);paintGround(c,p,x,z);cover.push(p.kind==='grass'?1:0);sand.push(p.kind==='sand'?1:0);
  }else{
   cover.push(0);sand.push(0);verts.push(i*step,height(x,z),j*step);c.set(0x779253);c.multiplyScalar(.86+.25*hash(Math.floor(x/5),Math.floor(z/5),7));
  }
  colors.push(c.r,c.g,c.b);
 }
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){let a=j*(n+1)+i;idx.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2);}
 const topFaces=[],skirtDrops=new Map(),tileBounds={minX:t.x,maxX:t.x+t.size,minZ:t.z,maxZ:t.z+t.size};
 const cut=!!surface&&compiledQuays(quays).some(({quay})=>boundsTouch(tileBounds,quayBounds(quay)));
 if(cut){
  const gridIndices=idx;idx=[];
  for(let k=0;k<gridIndices.length;k+=3){
   const points=gridIndices.slice(k,k+3).map(i=>({x:t.x+verts[i*3],z:t.z+verts[i*3+2]}));
   const pieces=splitQuayPolygon(points,quays);
   if(pieces.length===1&&points.every(p=>!quayAt(quays,p.x,p.z))){
    idx.push(...gridIndices.slice(k,k+3));continue;
   }
   for(const piece of pieces){
    const centre={x:piece.reduce((s,p)=>s+p.x,0)/piece.length,z:piece.reduce((s,p)=>s+p.z,0)/piece.length};
    const base=verts.length/3,inside=quayAt(quays,centre.x,centre.z);
    for(const point of piece){
     const sample=quayTerrainSample(surface,point,centre,quays);
     samples.push(sample);verts.push(point.x-t.x,sample.height,point.z-t.z);
     paintGround(c,sample,point.x,point.z);cover.push(sample.kind==='grass'?1:0);sand.push(sample.kind==='sand'?1:0);colors.push(c.r,c.g,c.b);
    }
    for(let i=1;i<piece.length-1;i++){
     idx.push(base,base+i,base+i+1);
     if(inside)topFaces.push(base,base+i,base+i+1);
    }
   }
  }
 }
 const surfaceIndices=idx.slice(),surfaceVertices=verts.length/3;
 // Skirts conceal cracks between tiles with differing vertex spacing.
 for(let edge of [Array.from({length:n+1},(_,i)=>i),Array.from({length:n+1},(_,i)=>i*(n+1)+n),Array.from({length:n+1},(_,i)=>n*(n+1)+n-i),Array.from({length:n+1},(_,i)=>(n-i)*(n+1))]){
  if(cut){
   for(let i=0;i<n;i++){
    const a={x:t.x+verts[edge[i]*3],z:t.z+verts[edge[i]*3+2]},b={x:t.x+verts[edge[i+1]*3],z:t.z+verts[edge[i+1]*3+2]};
    for(const piece of splitQuayPolygon([a,b],quays)){
     const [p,q]=piece;if(!q||Math.hypot(q.x-p.x,q.z-p.z)<1e-8)continue;
     const centre={x:(p.x+q.x)/2,z:(p.z+q.z)/2},base=verts.length/3;
     for(const drop of [0,Math.max(3,step)])for(const point of [p,q]){
      const sample=quayTerrainSample(surface,point,centre,quays);
      skirtDrops.set(verts.length/3,drop);
      verts.push(point.x-t.x,sample.height-drop,point.z-t.z);paintGround(c,sample,point.x,point.z);cover.push(sample.kind==='grass'?1:0);sand.push(sample.kind==='sand'?1:0);colors.push(c.r,c.g,c.b);
     }
     idx.push(base,base+2,base+1,base+1,base+2,base+3);
    }
   }
  }else{
   let base=verts.length/3;for(let a of edge){verts.push(verts[a*3],verts[a*3+1]-Math.max(3,step),verts[a*3+2]);cover.push(cover[a]);sand.push(sand[a]);colors.push(...colors.slice(a*3,a*3+3));}
   for(let i=0;i<n;i++)idx.push(edge[i],base+i,edge[i+1],edge[i+1],base+i,base+i+1);
  }
 }
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('landMask',new T.Float32BufferAttribute(cover,1));geo.setAttribute('sandMask',new T.Float32BufferAttribute(sand,1));geo.setAttribute('baseTint',new T.Float32BufferAttribute(colors,3));geo.setIndex(idx);geo.computeVertexNormals();
 const lined=geo.attributes.normal.array;
 const top=new T.BufferGeometry();
 top.setAttribute('position',geo.attributes.position);
 top.setIndex(surfaceIndices);top.computeVertexNormals();
 const smooth=top.attributes.normal.array;
 smoothTileEdgeNormals(smooth,t,n,height,grid?.edges);
 smooth.set(lined.subarray(surfaceVertices*3),surfaceVertices*3);
 return {
  verts:new Float64Array(verts),water:Float64Array.from(samples,p=>p.water),
  position:geo.attributes.position.array,landMask:geo.attributes.landMask.array,
  sandMask:geo.attributes.sandMask.array,baseTint:geo.attributes.baseTint.array,
  index:geo.index.array,surfaceCount:surfaceIndices.length,surfaceVertices,
  smooth,lined,cut,topFaces,skirtDrops
 };
}
