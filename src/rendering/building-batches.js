import * as T from 'three';

const cellSize=256;
const hidden=new T.Matrix4().makeScale(0,0,0);

// Batch compatible opaque building details without replacing their pickable
// source meshes. Animated doors retain their own transforms.
export function createBuildingBatches(scene){
 const group=new T.Group(),tracked=new Map(),pending=new Set(),buckets=new Map();
 const absolute=new T.Matrix4(),instance=new T.Matrix4(),combined=new T.Matrix4(),sphere=new T.Sphere();
 const origin=new T.Vector3();
 let active=false;
 group.name='Building detail batches';
 scene.add(group);

 function makeMesh(bucket,capacity,previous){
  const mesh=new T.InstancedMesh(bucket.geometry,bucket.material,capacity);
  mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3);
  mesh.castShadow=bucket.castShadow;mesh.receiveShadow=bucket.receiveShadow;
  mesh.raycast=()=>{};mesh.count=bucket.end;
  if(previous){
   mesh.instanceMatrix.array.set(previous.instanceMatrix.array);
   mesh.instanceColor.array.set(previous.instanceColor.array);
   mesh.boundingSphere=previous.boundingSphere?.clone()??null;
   group.remove(previous);previous.dispose();
  }
  group.add(mesh);bucket.mesh=mesh;bucket.capacity=capacity;
 }
 function bucketFor(source){
  source.updateWorldMatrix(true,false);
  const x=source.matrixWorld.elements[12]+origin.x,z=source.matrixWorld.elements[14]+origin.z;
  const key=[Math.floor(x/cellSize),Math.floor(z/cellSize),source.geometry.id,source.material.id,
   Number(source.castShadow),Number(source.receiveShadow)].join(':');
  let bucket=buckets.get(key);
  if(!bucket){
   bucket={key,geometry:source.geometry,material:source.material,castShadow:source.castShadow,
    receiveShadow:source.receiveShadow,capacity:0,end:0,free:[],entries:new Set()};
   buckets.set(key,bucket);
  }
  return bucket;
 }
 function allocate(bucket,count){
  const i=bucket.free.findIndex(block=>block.count>=count);
  if(i>=0){
   const block=bucket.free[i],start=block.start;
   block.start+=count;block.count-=count;
   if(!block.count)bucket.free.splice(i,1);
   return start;
  }
  const start=bucket.end;bucket.end+=count;
  if(bucket.end>bucket.capacity){
   const capacity=2**Math.ceil(Math.log2(Math.max(32,bucket.end)));
   makeMesh(bucket,capacity,bucket.mesh);
  }
  bucket.mesh.count=bucket.end;
  return start;
 }
 function worldMatrix(source){
  source.updateWorldMatrix(true,false);
  absolute.copy(source.matrixWorld);
  absolute.elements[12]+=origin.x;absolute.elements[13]+=origin.y;absolute.elements[14]+=origin.z;
  return absolute;
 }
 function shown(source){
  for(let parent=source.parent;parent;parent=parent.parent)if(!parent.visible)return false;
  return true;
 }
 function write(entry,colors){
  const {source,bucket,start,count}=entry,mesh=bucket.mesh,world=worldMatrix(source),visible=shown(source);
  for(let i=0;i<count;i++){
   if(visible){
    if(source.isInstancedMesh)instance.fromArray(source.instanceMatrix.array,i*16);
    else instance.identity();
    combined.multiplyMatrices(world,instance).toArray(mesh.instanceMatrix.array,(start+i)*16);
   }else hidden.toArray(mesh.instanceMatrix.array,(start+i)*16);
  }
  mesh.instanceMatrix.addUpdateRange(start*16,count*16);mesh.instanceMatrix.needsUpdate=true;
  if(colors){
   if(source.isInstancedMesh)mesh.instanceColor.array.set(source.instanceColor.array.subarray(0,count*3),start*3);
   else mesh.instanceColor.array.fill(1,start*3,(start+count)*3);
   mesh.instanceColor.addUpdateRange(start*3,count*3);mesh.instanceColor.needsUpdate=true;
  }
  if(source.isInstancedMesh){
   if(!source.boundingSphere||entry.matrixVersion!==source.instanceMatrix.version)source.computeBoundingSphere();
   sphere.copy(source.boundingSphere);
  }else{
   if(!source.geometry.boundingSphere)source.geometry.computeBoundingSphere();
   sphere.copy(source.geometry.boundingSphere);
  }
  sphere.applyMatrix4(world);
  if(mesh.boundingSphere)mesh.boundingSphere.union(sphere);
  else mesh.boundingSphere=sphere.clone();
  entry.world.copy(world);
  entry.shown=visible;
  entry.matrixVersion=source.instanceMatrix?.version;
  entry.colorVersion=source.instanceColor?.version;
 }
 function add(source){
  const bucket=bucketFor(source),count=source.isInstancedMesh?source.count:1,start=allocate(bucket,count);
  const entry={source,bucket,start,count,world:new T.Matrix4(),visible:source.visible};
  bucket.entries.add(entry);write(entry,true);
  source.visible=false;source.userData.batchedBuildingDetail=true;
  return entry;
 }
 function remove(entry){
  const {source,bucket,start,count}=entry,mesh=bucket.mesh;
  source.visible=entry.visible;delete source.userData.batchedBuildingDetail;
  bucket.entries.delete(entry);
  if(!bucket.entries.size){
   group.remove(mesh);mesh.dispose();buckets.delete(bucket.key);return;
  }
  for(let i=0;i<count;i++)hidden.toArray(mesh.instanceMatrix.array,(start+i)*16);
  mesh.instanceMatrix.addUpdateRange(start*16,count*16);mesh.instanceMatrix.needsUpdate=true;
  bucket.free.push({start,count});bucket.free.sort((a,b)=>a.start-b.start);
  for(let i=bucket.free.length-1;i>0;i--){
   const a=bucket.free[i-1],b=bucket.free[i];
   if(a.start+a.count===b.start){a.count+=b.count;bucket.free.splice(i,1);}
  }
  const last=bucket.free.at(-1);
  if(last&&last.start+last.count===bucket.end){
   bucket.end=last.start;bucket.free.pop();mesh.count=bucket.end;
  }
 }
 return {
  track(root,foundation){
   const sources=[];
   root.traverse(source=>{
    const material=source.material;
    const compatible=(source.userData.buildingParts&&source.count&&source.instanceColor)||
     (source===foundation&&source.isMesh&&!source.isInstancedMesh&&source.geometry.type==='BoxGeometry');
    if(compatible&&source.visible&&
       material?.isMeshLambertMaterial&&!material.isNodeMaterial&&!material.transparent&&!material.map)sources.push(source);
   });
   if(sources.length){tracked.set(root,{sources,entries:[]});if(active)pending.add(root);}
  },
  untrack(root){
   pending.delete(root);
   const record=tracked.get(root);
   if(!record)return;
   for(const entry of record.entries)remove(entry);
   tracked.delete(root);
  },
  setActive(value){
   if(active===value)return;
   active=value;
   if(active){for(const root of tracked.keys())pending.add(root);}
   else{
    pending.clear();
    for(const record of tracked.values()){
     for(const entry of record.entries){
      entry.source.visible=entry.visible;delete entry.source.userData.batchedBuildingDetail;
     }
     record.entries=[];
    }
    for(const {mesh} of buckets.values()){group.remove(mesh);mesh.dispose();}
    buckets.clear();
   }
  },
  step(){
   const root=pending.values().next().value;
   if(!root)return false;
   pending.delete(root);
   const record=tracked.get(root);
   record.entries=record.sources.map(add);
   return true;
  },
  update(nextOrigin){
   origin.copy(nextOrigin);group.position.copy(origin).negate();
   for(const bucket of buckets.values())for(const entry of bucket.entries){
    const world=worldMatrix(entry.source);
    if(!entry.world.equals(world)||entry.shown!==shown(entry.source)||entry.matrixVersion!==entry.source.instanceMatrix?.version||
       entry.colorVersion!==entry.source.instanceColor?.version)
     write(entry,entry.colorVersion!==entry.source.instanceColor?.version);
   }
  },
  get pending(){return pending.size;}
 };
}
