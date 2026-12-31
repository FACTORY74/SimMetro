import * as T from 'three';
import {objectProxy} from '../world/object-proxies.js';

const capacity=4096,rebuildMs=100;
const hiddenMatrix=new T.Matrix4().makeScale(0,0,0);

// Unit shapes standing on y=0, so instance scale is the size in metres.
function gable(){
 const a=[-.5,0,-.5],b=[.5,0,-.5],c=[0,1,-.5],d=[-.5,0,.5],e=[.5,0,.5],f=[0,1,.5];
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute([a,c,b, d,e,f, a,d,f, a,f,c, b,c,f, b,f,e].flat(),3));
 geometry.computeVertexNormals();
 return geometry;
}

// One instanced draw per shape, whatever the number of objects. Proxies cast
// no shadows, ignore picking and stay on the ordinary draw path.
export function createProxyView(scene){
 const group=new T.Group(),material=new T.MeshLambertMaterial(),colour=new T.Color();
 const geometries={
  box:new T.BoxGeometry(1,1,1).translate(0,.5,0),
  gable:gable(),
  crown:new T.IcosahedronGeometry(.5,0).translate(0,.5,0)
 };
 const meshes={};
 for(const [shape,geometry] of Object.entries(geometries)){
  const mesh=new T.InstancedMesh(geometry,material,capacity);
  // A hidden instance lets startup compile the pipeline before travel.
  mesh.setMatrixAt(0,hiddenMatrix);mesh.setColorAt(0,colour);
  mesh.count=1;mesh.frustumCulled=false;mesh.onBeforeRender=()=>{};mesh.raycast=()=>{};
  meshes[shape]=mesh;group.add(mesh);
 }
 scene.add(group);
 const cells=new Map(),position=new T.Vector3(),scale=new T.Vector3(),rotation=new T.Quaternion(),up=new T.Vector3(0,1,0);
 let slots=[],dirty=false,built=-Infinity;
 function entry(part){
  position.set(part.x,part.y,part.z);scale.set(part.w,part.h,part.d);rotation.setFromAxisAngle(up,part.yaw);
  return {shape:part.shape,colour:part.colour,matrix:new T.Matrix4().compose(position,rotation,scale)};
 }
 function write(slot,track=true){
  for(const {mesh,index,matrix} of slot.instances){
   mesh.setMatrixAt(index,slot.hidden?hiddenMatrix:matrix);
   if(track){
    mesh.instanceMatrix.addUpdateRange(index*16,16);
    mesh.instanceMatrix.needsUpdate=true;
   }
  }
 }
 function rebuild(detailed){
  const used={box:0,gable:0,crown:0};
  slots=[];
  for(const items of cells.values())for(const {id,parts} of items){
   const slot={id,hidden:detailed(id),instances:[]};
   for(const {shape,matrix,colour:value} of parts){
    if(used[shape]===capacity)continue;
    const mesh=meshes[shape],index=used[shape]++;
    mesh.setColorAt(index,colour.set(value));
    slot.instances.push({mesh,index,matrix});
   }
   write(slot,false);slots.push(slot);
  }
  for(const [shape,mesh] of Object.entries(meshes)){
   if(!used[shape])mesh.setMatrixAt(0,hiddenMatrix);
   mesh.count=Math.max(1,used[shape]);
   mesh.instanceMatrix.clearUpdateRanges();
   mesh.instanceMatrix.addUpdateRange(0,mesh.count*16);
   mesh.instanceMatrix.needsUpdate=true;
   if(used[shape]){
    mesh.instanceColor.clearUpdateRanges();
    mesh.instanceColor.addUpdateRange(0,used[shape]*3);
    mesh.instanceColor.needsUpdate=true;
   }
  }
 }
 return {
  setCell(key,records,surface){
   const items=[];
   for(const record of records){
    const parts=objectProxy(record,surface);
    if(parts)items.push({id:record.id,parts:parts.map(entry)});
   }
   cells.set(key,items);dirty=true;
  },
  removeCell(key){if(cells.delete(key))dirty=true;},
  clear(){cells.clear();dirty=true;},
  // detailed(id) reports that the full model is mounted and replaces the proxy.
  update(detailed,origin,now){
   group.position.set(-origin.x,-origin.y,-origin.z);
   if(dirty&&now-built>=rebuildMs){rebuild(detailed);dirty=false;built=now;return;}
   for(const slot of slots){
    const hidden=detailed(slot.id);
    if(hidden!==slot.hidden){slot.hidden=hidden;write(slot);}
   }
  }
 };
}
