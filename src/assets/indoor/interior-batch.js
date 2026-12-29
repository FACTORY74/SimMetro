import * as T from 'three';
import {rugMesh} from './rug.js';
import {parts} from '../buildings/building-parts.js';
import {interiorItemKey} from '../../world/interior-items.js';
import {furnitureCollider} from '../../world/obstacles.js';
import {furnitureSeats} from '../../world/seating.js';

export const lightFixtureMaterial=new T.MeshLambertMaterial({emissive:0xffdfa8,emissiveIntensity:.35});

export function addInteriorItems(group,items,removed=[]){
 const descriptors=new Map(),batches=[false,true].map(light=>{
  const group=new T.Group();
  return {group,light,indices:[],...parts(group)};
 });
 const hidden=new Set(removed);
 const colliders=group.userData.furnitureColliders=[];
 const seats=group.userData.furnitureSeats=[];
 for(const item of items){
  const id=interiorItemKey(item);
  if(descriptors.has(id))throw Error('Duplicate generated interior item: '+id);
  descriptors.set(id,item);
  if(hidden.has(id))continue;
  if(item.type==='rug'){
   const mesh=rugMesh(item.seed,item.boxes[0]);
   mesh.userData.interiorItems=[id];
   mesh.userData.interiorDescriptors=descriptors;
   group.add(mesh);
   continue;
  }
  const batch=batches[item.light?1:0];
  const collider=furnitureCollider(item.boxes);
  if(collider)colliders.push(collider);
  for(const seat of furnitureSeats(item.type,item.boxes))seats.push({...seat,collider});
  for(const box of item.boxes){
   batch.add(...box);
   batch.indices.push(id);
  }
 }
 for(const batch of batches){
  if(!batch.indices.length)continue;
  batch.finish();
  const mesh=batch.group.children[0];
  if(batch.light)mesh.material=lightFixtureMaterial;
  mesh.userData.interiorItems=batch.indices;
  mesh.userData.interiorDescriptors=descriptors;
  group.add(batch.group);
 }
}
