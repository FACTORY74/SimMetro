import * as T from 'three';
import {addLandscapeRoads} from './landscape-roads.js';
import {addTrees} from '../assets/outdoor/trees.js';
import {waterBuffers} from './water-buffers.js';
import {addWater} from './landscape.js';
import {height as defaultHeight,localPosition} from '../world/world.js';
import {addGrass} from './grass.js';
export {GRASS_RADIUS} from './grass.js';
import {createRoadMesh} from './road-mesh.js';
import {subdivisions} from '../streaming/terrain-grid.js';
import {terrainBuffers} from './terrain-buffers.js';
import {addAirfield} from './airfield.js';
import {airfieldHeight} from '../world/airfield.js';
import {addTerrainBlocks} from './terrain-block.js';
import {polygonLayers,quayAt} from '../world/quays.js';
import {addQuays} from './quays.js';
import {addTerrainPatches} from './terrain-patches.js';


export function createTerrainTile(t,origin,terrainMat,roads,grassAreas=[],landscape,showTileLines=true,airfield,removedTrees,structures=[],grid,patches=[]){
 const {quays,blocks}=polygonLayers(structures),surface=landscape?.terrainSurface??landscape;
 const height=surface?.height??((x,z)=>airfieldHeight(airfield,x,z,defaultHeight(x,z)));
 const g=new T.Group(),n=subdivisions,step=t.size/n;
 const data=grid?.buffers??terrainBuffers(t,surface,height,grid,quays);
 const {verts,index,surfaceCount,surfaceVertices,smooth,lined,topFaces,skirtDrops}=data;
 const surfaceIndices=Array.from(index.subarray(0,surfaceCount));
 const geo=new T.BufferGeometry();
 for(const [name,size] of [['position',3],['landMask',1],['sandMask',1],['baseTint',3]])geo.setAttribute(name,new T.BufferAttribute(data[name],size));
 geo.setIndex(new T.BufferAttribute(index,1));
 const normal=new T.BufferAttribute((showTileLines?lined:smooth).slice(),3);
 geo.setAttribute('normal',normal);
 let lines=showTileLines;
 g.userData.setTileLines=visible=>{
  if(visible===lines)return;
  lines=visible;
  normal.array.set(visible?lined:smooth);normal.needsUpdate=true;
 };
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
 if(landscape)addWater(g,grid?.water===undefined?waterBuffers(t,data):grid.water);
 if(landscape?.roadNetwork)addLandscapeRoads(g,t,n,data,landscape.roadNetwork,grid?.roads);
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
