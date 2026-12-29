import * as T from 'three';
import {drawTerrainPatches} from '../rendering/terrain-patches.js';

// Temporary models never join the editor's entity map. This keeps them out
// of picking, collision checks, saved chunks, traffic and stacked supports.
export function createPlacementPreview({scene,build,position,dispose,height,origin}){
 let models=[],signature='',surface=null;
 function clear(){
  for(const e of models)dispose(e.group);
  models=[];signature='';
  if(surface){dispose(surface);surface=null;}
 }
 function hide(){
  for(const e of models)e.group.visible=false;
  if(surface)surface.visible=false;
 }
 function show({records,features}){
  // Moving or rotating only changes transforms. Rebuild meshes when an
  // option affecting the actual asset changes, such as a seed or door state.
  const key=JSON.stringify(records.map(({id,x,z,yaw,supportId,floorLevel,supportSurface,...asset})=>asset));
  if(key!==signature){
   clear();signature=key;
   for(const record of records){
    const e=build(record);
    if(record.kind==='greenhouse'){
     e.group.add(e.interior());
     e.setInteriorVisible(1);
    }
    const copies=new Map();
    function ghost(original){
     if(copies.has(original))return copies.get(original);
     // Asset materials may be shared with real objects or picker thumbnails.
     const mat=original.clone();
     mat.transparent=true;mat.opacity*=.78;
     mat.emissive?.add(new T.Color(0x123134));
     copies.set(original,mat);
     return mat;
    }
    e.group.traverse(node=>{
     node.castShadow=false;
     if(node.isMesh)node.material=Array.isArray(node.material)?node.material.map(ghost):ghost(node.material);
    });
    (e.group.userData.owned??=[]).push(...copies.values());
    models.push(e);scene.add(e.group);
   }
  }
  for(const [i,e] of models.entries()){
   e.r=records[i];e.group.visible=true;position(e);
  }
  if(features.length){
   if(!surface){surface=patchSurface();scene.add(surface);}
   surface.visible=true;
   positionSurface(surface,features,height,origin);
  }else if(surface)surface.visible=false;
 }
 return {show,hide,clear};
}

// Use the actual patch painter for bay lines, hatching, slabs and stains.
// A small draped grid avoids rebuilding terrain tiles on every mouse move.
function patchSurface(){
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=256;
 const map=new T.CanvasTexture(canvas);
 map.colorSpace=T.SRGBColorSpace;
 const geometry=new T.PlaneGeometry(1,1,12,12).rotateX(-Math.PI/2);
 const material=new T.MeshBasicMaterial({map,transparent:true,opacity:.82,depthWrite:false,
  polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
 const mesh=new T.Mesh(geometry,material);
 mesh.userData.owned=[map,geometry,material];
 mesh.frustumCulled=false;mesh.renderOrder=-1;
 return mesh;
}

function positionSurface(mesh,features,height,origin){
 const points=features.flatMap(f=>f.points);
 const xs=points.map(p=>p.x),zs=points.map(p=>p.z);
 const x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2;
 const size=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs))+.2;
 const map=mesh.material.map,canvas=map.image;
 const shape=features.map(f=>[f.kind,...f.points.map(p=>[(p.x-x).toFixed(5),(p.z-z).toFixed(5)])]);
 const key=JSON.stringify(shape);
 if(key!==mesh.userData.shape){
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height);
  drawTerrainPatches(ctx,features,{x:x-size/2,z:z-size/2,size},canvas.width/size);
  map.needsUpdate=true;mesh.userData.shape=key;
 }
 mesh.position.set(x-origin.x,-origin.y,z-origin.z);
 mesh.scale.set(size,1,size);
 const vertices=mesh.geometry.attributes.position;
 for(let i=0;i<vertices.count;i++){
  vertices.setY(i,height(x+vertices.getX(i)*size,z+vertices.getZ(i)*size)+.035);
 }
 vertices.needsUpdate=true;
}
