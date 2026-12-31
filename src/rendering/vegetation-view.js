import {foliage} from './climate.js';
import * as T from 'three';
import {treeGeometry,leavesAndBark} from '../assets/outdoor/trees.js';
import {treeSpecies,treeCrown,treeTrunk} from '../world/trees.js';
import {trunkBlocked} from '../world/obstacles.js';
import {TREE_EFFECT_RADIUS,effectWeight,treeSwayAngle} from '../world/object-effects.js';
import {cellsWithin,VEGETATION_RANGE,VEGETATION_CELL} from '../streaming/vegetation-cells.js';

// Full models sway, so they reach as far as the wind effect does.
export const TREE_LEVELS={full:TREE_EFFECT_RADIUS,middle:400,far:VEGETATION_RANGE};
const capacity={full:1024,middle:4096,far:32768},variants=[0,1],rebuildMs=100,rebuildStep=6;
const up=new T.Vector3(0,1,0);

function crownGeometry(){
 const geometry=new T.IcosahedronGeometry(.5,0).translate(0,.5,0);
 geometry.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count*3).fill(1),3));
 return geometry;
}

// Every scattered tree in view, drawn from a few instanced meshes. The level is
// chosen tree by tree, so nothing changes a block at a time.
export function createVegetationView(scene,{keep=()=>()=>true}={}){
 const group=new T.Group(),cells=new Map(),pools=[];
 function pool(geometry,level){
  const mesh=new T.InstancedMesh(geometry,leavesAndBark,capacity[level]);
  mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity[level]*3),3);
  // WebGPU re-uploads dynamic buffers on every pass; explicit versions keep uploads bounded.
  mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;
  mesh.castShadow=level!=='far';mesh.receiveShadow=level!=='far';
  mesh.userData.defaultTrees=[];
  group.add(mesh);
  const entry={mesh,level,used:0};pools.push(entry);return entry;
 }
 const full=new Map(),middle=new Map();
 for(const species of treeSpecies)for(const variant of variants){
  const form={species,variant},key=species+':'+variant;
  full.set(key,pool(treeGeometry(form),'full'));
  middle.set(key,pool(treeGeometry(form,true),'middle'));
 }
 const far=pool(crownGeometry(),'far');
 scene.add(group);
 const position=new T.Vector3(),scale=new T.Vector3(),yaw=new T.Quaternion(),tilt=new T.Quaternion(),axis=new T.Vector3();
 const matrix=new T.Matrix4(),colour=new T.Color();
 let dirty=false,built=-Infinity,viewer=null,swayed=false;

 function prepare(tree){
  const key=tree.species+':'+tree.variant,crown=treeCrown(tree);
  yaw.setFromAxisAngle(up,tree.yaw);
  const body=matrix.compose(position.set(tree.x,tree.y,tree.z),yaw,scale.set(tree.width,tree.height,tree.width)).toArray();
  const top=matrix.compose(position.set(tree.x,tree.y+crown.bottom,tree.z),yaw,scale.set(crown.width,crown.height,crown.width)).toArray();
  colour.set(crown.colour).multiply(foliage).multiplyScalar(tree.tint);
  return {tree,trunk:treeTrunk(tree),key,body,top,shade:[tree.tint,tree.tint,tree.tint],leaf:[colour.r,colour.g,colour.b]};
 }
 function filter(key,cell){
  const allowed=keep(key);
  cell.shown=cell.all.filter(item=>allowed(item.tree));
  dirty=true;
 }
 function add(entry,tree,matrixArray,color){
  if(entry.used===capacity[entry.level])return;
  const {mesh}=entry,i=entry.used++;
  mesh.instanceMatrix.array.set(matrixArray,i*16);
  mesh.instanceColor.array.set(color,i*3);
  mesh.userData.defaultTrees[i]=tree;
 }
 function upload(attribute,length){
  attribute.clearUpdateRanges();attribute.addUpdateRange(0,length);attribute.needsUpdate=true;
 }
 function rebuild(eye){
  for(const entry of pools)entry.used=0;
  const fullRange=TREE_LEVELS.full**2,middleRange=TREE_LEVELS.middle**2,farRange=TREE_LEVELS.far**2;
  for(const {shown} of cells.values())for(const item of shown){
   const {tree}=item,dx=tree.x-eye.x,dy=tree.y-eye.y,dz=tree.z-eye.z,squared=dx*dx+dy*dy+dz*dz;
   if(squared<fullRange)add(full.get(item.key),tree,item.body,item.shade);
   else if(squared<middleRange)add(middle.get(item.key),tree,item.body,item.shade);
   else if(squared<farRange)add(far,tree,item.top,item.leaf);
  }
  for(const {mesh,used} of pools){
   mesh.count=used;mesh.visible=used>0;mesh.userData.defaultTrees.length=used;
   // Picking recomputes this from the new instances.
   mesh.boundingSphere=null;
   if(used){upload(mesh.instanceMatrix,used*16);upload(mesh.instanceColor,used*3);}
  }
  swayed=false;
 }
 function sway(wind,seconds,eye){
  const speed=Math.hypot(wind.windX,wind.windZ);
  if(!speed){if(swayed)dirty=true;return;}
  axis.set(wind.windZ/speed,0,-wind.windX/speed);
  for(const {mesh,used} of full.values()){
   if(!used)continue;
   for(let i=0;i<used;i++){
    const tree=mesh.userData.defaultTrees[i],weight=effectWeight(eye,tree,TREE_EFFECT_RADIUS);
    yaw.setFromAxisAngle(up,tree.yaw);
    if(weight)yaw.premultiply(tilt.setFromAxisAngle(axis,treeSwayAngle(speed,seconds,tree.seed)*weight));
    mesh.setMatrixAt(i,matrix.compose(position.set(tree.x,tree.y,tree.z),yaw,scale.set(tree.width,tree.height,tree.width)));
   }
   upload(mesh.instanceMatrix,used*16);swayed=true;
  }
 }
 return {
  meshes:pools.map(entry=>entry.mesh),
  setCell(key,trees){
   const cell={all:trees.map(prepare),shown:[]};
   cells.set(key,cell);filter(key,cell);
  },
  removeCell(key){if(cells.delete(key))dirty=true;},
  // Re-applies exclusions after trees are cleared or ground features change.
  refresh(){for(const [key,cell] of cells)filter(key,cell);built=-Infinity;},
  update(eye,origin,wind,seconds,now){
   group.position.set(-origin.x,-origin.y,-origin.z);
   const moved=!viewer||Math.hypot(eye.x-viewer.x,eye.y-viewer.y,eye.z-viewer.z)>rebuildStep;
   if((dirty||moved)&&now-built>=rebuildMs){
    viewer={x:eye.x,y:eye.y,z:eye.z};rebuild(viewer);dirty=false;built=now;
   }
   if(wind)sway(wind,seconds,eye);
  },
  blocked(p,feet,ensureCell){
   // Include adjacent cells within one trunk radius of the mover's footprint.
   const reach=(p.w?Math.hypot(p.w,p.d)/2:.29)+1,size=VEGETATION_CELL;
   for(let i=Math.floor((p.x-reach)/size);i<=Math.floor((p.x+reach)/size);i++)
    for(let j=Math.floor((p.z-reach)/size);j<=Math.floor((p.z+reach)/size);j++){
     const key=`${i},${j}`;
     if(!cells.has(key))ensureCell?.(key);
     for(const {tree,trunk} of cells.get(key)?.shown??[])
      if(trunkBlocked(p,feet,tree,tree.y,trunk))return true;
    }
   return false;
  },
  treesNear(centre,range){
   const found=[];
   for(const key of cellsWithin(centre,range+46))for(const item of cells.get(key)?.shown??[])found.push(item.tree);
   return found;
  }
 };
}
