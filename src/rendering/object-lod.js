import * as T from 'three';
import {advanceObjectLod,distanceLevel,objectShapes} from '../world/object-lod.js';
import {roadVehiclePaint} from '../assets/assets.js';
import {f40Paint} from '../world/f40-paint.js';
import {prepareSurfaceDetails,clonePreparedMaterial} from './surface-detail.js';

// Capture dimensions before terrain alignment. In particular, a tilted
// vehicle's world bounding box must never change its model proportions.
export function prepareObjectLod(e,vehicle=false){
 const {r,group,plan,boat,aircraft,character}=e;
 let w,h,d;
 if(plan){w=e.w;d=e.d;h=e.shelterHeight;}
 else if(boat){w=e.w;d=e.d;h=4;}
 else if(character){w=.5;d=.4;h=character.dimensions.height;}
 else if(r.kind==='wind-turbine'){w=20;d=5;h=30;}
 else{
  const bounds=e.bounds??new T.Box3().setFromObject(group);
  const v=bounds.getSize(new T.Vector3());
  w=v.x;h=v.y;d=v.z;
 }
 const size={w,h,d,plan,vehicle,lamps:!!group.userData.lamps,boat:!!boat,aircraft:!!aircraft,...e.lodColours};
 if(vehicle)size.paint=r.kind==='f40'?f40Paint(r.seed).paint:roadVehiclePaint(r.seed);
 const diameter=Math.max(w,h,d);
 e.lod={size,diameter,level:0,variants:[],weights:[1,0,0,0],start:[1,0,0,0],target:0,elapsed:.6,materials:new Map()};
}

const maskCode=`
 float lodNoise=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(0.06711056,0.00583715))));
 if(lodNoise<lodRange.x||lodNoise>=lodRange.y)discard;
`;

function fadeMaterial(source,range,instanced=false){
 const material=clonePreparedMaterial(source);
 const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.onBeforeCompile=function(shader,renderer){
  compile.call(this,shader,renderer);
  if(instanced){
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 instanceLodRange;\nvarying vec2 lodRange;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\nlodRange=instanceLodRange;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 lodRange;');
  }else{
   shader.uniforms.lodRange=range;
   if(shader.fragmentShader.includes('#include <common>'))shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform vec2 lodRange;');
   else shader.fragmentShader='uniform vec2 lodRange;\n'+shader.fragmentShader;
  }
  if(shader.fragmentShader.includes('#include <clipping_planes_fragment>'))shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n'+maskCode);
  else shader.fragmentShader=shader.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/,'$&\n'+maskCode);
 };
 material.customProgramCacheKey=()=>key+(instanced?'|lod-instance-1':'|lod-object-1');
 material.needsUpdate=true;
 return material;
}

function shapes(){
 const outline=new T.Shape();
 outline.moveTo(-.5,-.5);outline.lineTo(.5,-.5);outline.lineTo(0,.5);outline.closePath();
 const gable=new T.ExtrudeGeometry(outline,{depth:1,bevelEnabled:false}).translate(0,0,-.5);
 const skip=new T.BoxGeometry(),vertices=skip.attributes.position;
 for(let i=0;i<vertices.count;i++)if(vertices.getY(i)<0)vertices.setX(i,vertices.getX(i)*.64);
 skip.computeVertexNormals();
 const cab=new T.BoxGeometry(),v=cab.attributes.position;
 for(let i=0;i<v.count;i++)if(v.getY(i)>0)v.setXYZ(i,v.getX(i)*.86,.5,v.getZ(i)*.59);
 cab.computeVertexNormals();
 return {box:new T.BoxGeometry(),gable,skip,cab,round:new T.CylinderGeometry(.5,.5,1,8),crown:new T.IcosahedronGeometry(.5)};
}

// Each page is shared by every object using the same primitive. Reuse its
// buffers across frames, and upload only the prefix occupied this frame.
function page(scene,geometry,material,shadow){
 const instanceGeometry=geometry.clone();
 instanceGeometry.setAttribute('instanceLodRange',new T.InstancedBufferAttribute(new Float32Array(512*2),2).setUsage(T.DynamicDrawUsage));
 const mesh=new T.InstancedMesh(instanceGeometry,material,512);
 mesh.userData.lodInstanced=true;
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
 mesh.setColorAt(0,new T.Color());
 mesh.instanceColor.setUsage(T.DynamicDrawUsage);
 mesh.castShadow=shadow;mesh.receiveShadow=true;
 mesh.frustumCulled=false;mesh.count=0;mesh.visible=false;
 mesh.raycast=()=>{};
 scene.add(mesh);
 return mesh;
}

export function createObjectLod(scene){
 const geometry=shapes(),material=fadeMaterial(new T.MeshLambertMaterial(),null,true),light=fadeMaterial(new T.MeshBasicMaterial({toneMapped:false}),null,true),batches=new Map();
 const frustum=new T.Frustum(),sphere=new T.Sphere(),pose=new T.Object3D(),matrix=new T.Matrix4();
 const hidden=[],restored=[],counts=[0,0,0,0];
 let focal,budget,dt;
 function fadeOriginal(e,end){
  prepareSurfaceDetails(e.group);
  e.group.traverseVisible(object=>{
   if(!object.isMesh)return;
   const original=object.material,materials=Array.isArray(original)?original:[original];
   const faded=materials.map(source=>{
    let entry=e.lod.materials.get(source);
    if(!entry){
     const range={value:new T.Vector2(0,end)};
     entry={range,material:fadeMaterial(source,range)};
     entry.material.userData.lodRange=range.value;
     e.lod.materials.set(source,entry);
     (e.group.userData.owned??=[]).push(entry.material);
    }
    entry.range.value.set(0,end);
    entry.material.opacity=source.opacity;
    if(source.color)entry.material.color.copy(source.color);
    if(source.emissive){entry.material.emissive.copy(source.emissive);entry.material.emissiveIntensity=source.emissiveIntensity;}
    if(source.uniforms)for(const key in source.uniforms)entry.material.uniforms[key]=source.uniforms[key];
    return entry.material;
   });
   restored.push({object,original});
   object.material=Array.isArray(original)?faded:faded[0];
  });
 }
 function variant(e,level){
  const {size,variants}=e.lod;
  if(!variants[level]){
   size.base=e.foundation?e.foundation.scale.y+(e.foundationInset??0):0;
   variants[level]=objectShapes(e.r,size,level).map(p=>{
    const moving=p.shape==='blade'||p.shape==='head';
    const glow=p.shape==='light',shape=moving?'box':p.shape;
    const shadow=!glow&&level===1&&e.lod.diameter>=4;
    const key=shape+(shadow?'+':'-');
    if(!batches.has(key))batches.set(key,{geometry:glow?geometry.box:geometry[shape],glow,shadow,pages:[],count:0});
    pose.position.set(p.x,p.y,p.z);pose.scale.set(p.w,p.h,p.d);
    pose.rotation.set(p.rx,p.ry,p.rz);pose.updateMatrix();
    const root=moving?(p.shape==='blade'?e.rotor.blades:e.rotor.head):e.group;
    return {root,batch:batches.get(key),local:pose.matrix.clone(),colour:new T.Color(p.colour)};
   });
  }
  return variants[level];
 }
 function draw(e,camera,pinned){
  const {group,lod}=e;
  if(!group.visible||!lod)return;
  sphere.center.copy(group.position);sphere.center.y+=lod.size.h*.5;
  sphere.radius=lod.diameter;
  const distance=sphere.center.distanceTo(camera.position);
  // Keep interiors and interactive models intact, but still blend back to them.
  let level=pinned||e.interiorOpacity>0||e.propOpacity<1||e.inside&&!e.setInteriorVisible?0:
   distanceLevel(lod.diameter,distance,focal,camera.zoom,lod.level);
  if(level>0&&level<3&&!lod.variants[level]){
   if(budget>0){variant(e,level);budget--;}
   else level=lod.level;
  }
  lod.level=level;counts[level]++;
  const weights=advanceObjectLod(lod,level,dt);
  if(weights[0]===0){hidden.push(group);group.visible=false;}
  else if(weights[0]<1)fadeOriginal(e,weights[0]);
  if(weights[1]===0&&weights[2]===0)return;
  const inView=frustum.intersectsSphere(sphere);
  group.updateWorldMatrix(true,false);
  if(e.rotor)e.rotor.blades.updateWorldMatrix(true,false);
  let start=weights[0];
  for(let i=1;i<=2;i++){
   const end=start+weights[i];
   if(weights[i]>0&&(inView||i===1&&lod.diameter>=4))for(const {root,batch,local,colour} of variant(e,i)){
    if(batch.glow&&!group.userData.lamps?.lit&&!group.userData.beam?.visible)continue;
    const n=batch.count++,index=Math.floor(n/512);
    const mesh=batch.pages[index]??=page(scene,batch.geometry,batch.glow?light:material,batch.shadow);
    matrix.multiplyMatrices(root.matrixWorld,local);
    mesh.setMatrixAt(n%512,matrix);mesh.setColorAt(n%512,colour);
    mesh.geometry.attributes.instanceLodRange.setXY(n%512,start,end);
   }
   start=end;
  }
 }
 return {
  counts,
  render(view,camera,height,entities,traffic,selected,driven,aboard,delta){
   dt=delta;
   focal=height*.5*camera.projectionMatrix.elements[5];
   camera.updateMatrixWorld();
   frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
   counts.fill(0);budget=24;
   for(const batch of batches.values())batch.count=0;
   // Only substitute visuals during rendering. Every simulation and editor
   // operation sees the original hierarchy, even after a rendering error.
   try{
    for(const e of entities)draw(e,camera,e.r.id===selected||e===driven||e===aboard);
    for(const e of traffic)draw(e,camera,false);
    for(const {pages,count} of batches.values())for(let i=0;i<pages.length;i++){
     const mesh=pages[i];
     mesh.count=Math.max(0,Math.min(512,count-512*i));mesh.visible=mesh.count>0;
     if(!mesh.visible)continue;
     for(const attr of [mesh.instanceMatrix,mesh.instanceColor,mesh.geometry.attributes.instanceLodRange]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,mesh.count*attr.itemSize);attr.needsUpdate=true;
     }
    }
    view.render();
   }finally{
    for(const {object,original} of restored)object.material=original;
    restored.length=0;
    for(const group of hidden)group.visible=true;
    hidden.length=0;
    for(const batch of batches.values())for(const mesh of batch.pages)mesh.visible=false;
   }
  }
 };
}
