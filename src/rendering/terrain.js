import * as T from 'three';
import {addLandscapeRoads} from './landscape-roads.js';
import {addTrees} from '../assets/trees.js';
import {addWater,paintGround} from './landscape.js';
import {height as defaultHeight,hash,localPosition} from '../world/world.js';
import {addGrass} from './grass.js';
export {GRASS_RADIUS} from './grass.js';
import {createRoadMesh} from './road-mesh.js';
import {subdivisions,kinds} from '../streaming/terrain-grid.js';
import {smoothTileEdgeNormals} from './terrain-normals.js';
import {addAirfield} from './airfield.js';
import {airfieldHeight,boundsTouch} from '../world/airfield.js';
import {addTerrainBlocks} from './terrain-block.js';
import {polygonLayers,compiledQuays,quayBounds,splitQuayPolygon,quayTerrainSample,quayAt} from '../world/quays.js';
import {addQuays} from './quays.js';
import {addTerrainPatches} from './terrain-patches.js';


export function createTerrainTile(t,origin,terrainMat,roads,grassAreas=[],landscape,showTileLines=true,airfield,removedTrees,structures=[],grid,patches=[]){
 const {quays,blocks}=polygonLayers(structures),surface=landscape?.terrainSurface??landscape;
 const height=surface?.height??((x,z)=>airfieldHeight(airfield,x,z,defaultHeight(x,z))),samples=[];
 let g=new T.Group(),n=subdivisions,step=t.size/n,verts=grid?Array.from(grid.positions):[],cover=[],sand=[],colors=[],idx=[],c=new T.Color();
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
  const x=t.x+i*step,z=t.z+j*step;
  if(landscape){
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
 const cut=landscape&&compiledQuays(quays).some(({quay})=>boundsTouch(tileBounds,quayBounds(quay)));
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
 let edges=grid?.edges;
 let normal=geo.getAttribute('normal'),lined,smooth;
 g.userData.setTileLines=visible=>{
  if(visible&&!smooth)return;
  if(!smooth){
   lined=normal.array.slice();
   let surface=new T.BufferGeometry();surface.setAttribute('position',geo.getAttribute('position'));surface.setIndex(surfaceIndices);surface.computeVertexNormals();
   smooth=surface.getAttribute('normal').array;smoothTileEdgeNormals(smooth,t,n,height,edges);edges=null;
   let surfaceValues=surfaceVertices*3;smooth.set(lined.subarray(surfaceValues),surfaceValues);
   surface.dispose();
  }
  normal.array.set(visible?lined:smooth);normal.needsUpdate=true;
 };
 g.userData.setTileLines(showTileLines);
 let ground=new T.Mesh(geo,terrainMat);ground.receiveShadow=true;ground.userData.surfaceFaces=surfaceIndices.length/3;
 // During a stroke only deform the ground mesh. Rebuild the complete
 // affected tiles (water, roads, grass and trees) once on release.
 g.userData.previewTerrain=bounds=>{
  const p=geo.attributes.position;
  for(let i=0;i<p.count;i++){
   const x=t.x+p.getX(i),z=t.z+p.getZ(i);
   if(x<bounds.minX||x>bounds.maxX||z<bounds.minZ||z>bounds.maxZ)continue;
   if(quayAt(quays,x,z))continue;
   p.setY(i,height(x,z)-(skirtDrops.get(i)??(i>=surfaceVertices?Math.max(3,step):0)));
  }
  p.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();
 };
 g.add(ground);g.userData.owned=[geo];
 const overlayPositions=verts.slice(0,surfaceVertices*3);
 let patchMesh;
 g.userData.updatePatches=next=>{
  if(patchMesh){g.remove(patchMesh);for(const resource of patchMesh.userData.owned)resource.dispose();}
  patchMesh=addTerrainPatches(g,t,next,overlayPositions,surfaceIndices);
  g.userData.updatePatchTrees?.(next);
 };
 g.userData.updatePatches(patches);
 if(landscape)addWater(g,t,n,samples,surfaceIndices,cut?verts:undefined);
 if(landscape?.roadNetwork)addLandscapeRoads(g,t,n,samples,surfaceIndices,landscape.roadNetwork,cut?verts:undefined);
 if(t.size===64)addGrass(g,t,landscape,roads,airfield,height,grassAreas);
 if(t.size<=128){
  g.userData.updatePatchTrees=next=>{
   for(const mesh of g.userData.treeMeshes??[]){g.remove(mesh);mesh.dispose();}
   addTrees(g,t,roads,landscape,verts,n,airfield,removedTrees,grid?.trees,next);
  };
  g.userData.updatePatchTrees(patches);
 }
 let region={minX:t.x,minZ:t.z,maxX:t.x+t.size,maxZ:t.z+t.size};
 if(!landscape)g.add(createRoadMesh(roads,height,region,Math.max(1,t.size/64)));
 addAirfield(g,t,airfield,overlayPositions,surfaceIndices);
 addQuays(g,t,quays,surface,verts,topFaces);
 addTerrainBlocks(g,t,blocks,verts);
 g.position.set(...localPosition(t.x,0,t.z,origin));return g;
}
