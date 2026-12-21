import * as T from 'three';
import {treeMesh} from '../world/tree-mesh.js';
import {meshHeight,treeForm,treesForTile} from '../world/trees.js';
import {onAirfield} from '../world/airfield.js';
import {pointInFeatureArea} from '../world/features.js';
import {TREE_EFFECT_RADIUS,effectWeight,treeSwayAngle} from '../world/object-effects.js';

const geometries=new Map(),leavesAndBark=new T.MeshLambertMaterial({vertexColors:true});
function geometry(form,distant){
 const key=form.species+':'+(distant?'far':form.variant);
 if(!geometries.has(key)){
  const data=treeMesh(form.species,distant?0:form.variant,distant);
  const geo=new T.BufferGeometry(),colors=[],c=new T.Color();
  for(const hex of data.colors){
   c.setHex(hex);
   for(let i=0;i<3;i++)colors.push(c.r,c.g,c.b);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(data.positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  geometries.set(key,geo);
 }
 return geometries.get(key);
}

export function tree(seed,species,style){
 const natural=style==='landscape',form=treeForm(seed,species,!natural),group=new T.Group();
 const paint=natural?leavesAndBark.clone():leavesAndBark;
 if(natural){paint.color.setScalar(form.tint);group.userData.owned=[paint];}
 const mesh=new T.Mesh(geometry(form,false),paint);
 mesh.scale.set(form.width,form.height,form.width);
 mesh.rotation.y=natural?0:form.yaw;
 const rest=mesh.quaternion.clone(),tilt=new T.Quaternion(),axis=new T.Vector3();
 let active=false;
 group.userData.updateTreeWind=(wind,seconds,weight,yaw)=>{
  const speed=Math.hypot(wind.windX,wind.windZ);
  if(!weight||!speed){
   if(active){mesh.quaternion.copy(rest);active=false;}
   return;
  }
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const x=(c*wind.windX-s*wind.windZ)/speed,z=(s*wind.windX+c*wind.windZ)/speed;
  tilt.setFromAxisAngle(axis.set(z,0,-x),treeSwayAngle(speed,seconds,seed)*weight);
  mesh.quaternion.copy(tilt).multiply(rest);active=true;
 };
 group.add(mesh);
 return group;
}

export function addTrees(group,tile,roads,landscape,vertices,n,airfield,removedTrees,preparedTrees,patches=[]){
 const candidates=preparedTrees??treesForTile(tile,roads,landscape,removedTrees);
 const distant=tile.size>64,batches=new Map(),trees=candidates.filter(tree=>!removedTrees?.has(tree.id)&&!onAirfield(airfield,tree.x,tree.z,(tree.radius??5)+2)&&!patches.some(patch=>pointInFeatureArea(tree.x,tree.z,patch.points,landscape?.id==='starter-town'&&patch.kind==='patch-parking'?(tree.radius??5):0)));
 group.userData.minimapTrees=trees;
 group.userData.treeMeshes=[];
 for(const form of trees){
  const geo=geometry(form,distant);
  if(!batches.has(geo))batches.set(geo,[]);
  batches.get(geo).push(form);
 }
 const dummy=new T.Object3D(),tint=new T.Color(),tilt=new T.Quaternion(),yaw=new T.Quaternion(),axis=new T.Vector3(),up=new T.Vector3(0,1,0),batchesToAnimate=[];
 for(const [geo,forms] of batches){
  const mesh=new T.InstancedMesh(geo,leavesAndBark,forms.length);
  mesh.userData.defaultTrees=forms;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const heights=[];
  forms.forEach((form,i)=>{
   const x=form.x-tile.x,z=form.z-tile.z;
   const y=meshHeight(vertices,n,tile.size/n,x,z);heights.push(y);
   dummy.position.set(x,y,z);
   dummy.scale.set(form.width,form.height,form.width);
   dummy.rotation.y=form.yaw;
   dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
   mesh.setColorAt(i,tint.setScalar(form.tint));
  });
  mesh.computeBoundingSphere();mesh.boundingSphere.radius+=3;
  batchesToAnimate.push({mesh,forms,heights,active:new Uint8Array(forms.length),activeCount:0});
  mesh.castShadow=!distant;mesh.receiveShadow=true;
  group.add(mesh);group.userData.treeMeshes.push(mesh);
 }
 group.userData.updateTreeWind=(wind,seconds,eye)=>{
  const dx=Math.max(tile.x-eye.x,0,eye.x-tile.x-tile.size),dz=Math.max(tile.z-eye.z,0,eye.z-tile.z-tile.size);
  const inRange=dx*dx+dz*dz<TREE_EFFECT_RADIUS*TREE_EFFECT_RADIUS;
  const speed=Math.hypot(wind.windX,wind.windZ);
  if(speed)axis.set(wind.windZ/speed,0,-wind.windX/speed);
  for(const batch of batchesToAnimate){
   if(!inRange&&!batch.activeCount)continue;
   let changed=false;
   for(let i=0;i<batch.forms.length;i++){
    const form=batch.forms[i],y=batch.heights[i];
    const weight=inRange&&speed?effectWeight(eye,{x:form.x,y,z:form.z},TREE_EFFECT_RADIUS):0;
    if(!weight&&!batch.active[i])continue;
    if(weight&&!batch.active[i]){batch.active[i]=1;batch.activeCount++;}
    else if(!weight&&batch.active[i]){batch.active[i]=0;batch.activeCount--;}
    dummy.position.set(form.x-tile.x,y,form.z-tile.z);
    dummy.scale.set(form.width,form.height,form.width);
    yaw.setFromAxisAngle(up,form.yaw);
    if(weight)dummy.quaternion.copy(tilt.setFromAxisAngle(axis,treeSwayAngle(speed,seconds,form.seed)*weight)).multiply(yaw);
    else dummy.quaternion.copy(yaw);
    dummy.updateMatrix();batch.mesh.setMatrixAt(i,dummy.matrix);changed=true;
   }
   if(changed)batch.mesh.instanceMatrix.needsUpdate=true;
  }
 };
}
