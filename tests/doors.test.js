import test from 'node:test';
import assert from 'node:assert/strict';
import {hooks} from './three-loader.js';
import {buildingBlocked} from '../src/world/plan-geometry.js';
import {canReachDoor} from '../src/world/doors.js';
import {containerSizes,nearestContainerDoor} from '../src/world/industrial.js';
import {walkDeck} from '../src/world/boating.js';
import {vehicleBuildingBlocked} from '../src/world/driving.js';
import {validObjectRecords} from '../src/world/objects.js';
import {splitObjectChunks,mergeObjectChunks} from '../src/world/object-chunks.js';

const T=await import('three');
// Texture painting and signs only need a canvas stub for geometry tests.
const ctx=new Proxy({},{get:(t,k)=>t[k]??(()=>ctx)});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const {generate}=await import('../src/assets/assets.js');
hooks.deregister();

function covered(group,{axis,x,z,y=0}){
 const side=axis==='z',dir=new T.Vector3(side?1:0,0,side?0:1);
 const origin=new T.Vector3(x+(side?0:.11),y+1.2,z+(side?.11:0)).addScaledVector(dir,-.35);
 const ray=new T.Raycaster(origin,dir,0,.7),hits=[];
 group.updateMatrixWorld();
 group.traverseVisible(mesh=>{if(mesh.isMesh)ray.intersectObject(mesh,false,hits);});
 return hits.length>0;
}

for(const kind of ['house','office','cafe','retail','greenhouse','factory','industrial-hall','warehouse',
 'car-workshop','petrol-station','water-pumping-station','sewage-treatment','waste-disposal',
 'harbour12','harbour18','harbour24']){
 test(kind+' leaves move independently and clear their actual wall openings',()=>{
  const variants=kind==='house'?6:kind==='greenhouse'?4:kind.startsWith('harbour')?1:3;
  for(let seed=0;seed<variants;seed++){
   const model=generate(kind,seed),{group,plan,doors}=model;
   if(plan)group.add(model.interior());
   assert.ok(doors.length);
   for(const door of doors){
    const {x,z,y,index,label}=door;
    model.setDoorsOpen(index,false);model.updateDoors(3);
    assert.ok(covered(group,door),label);
    if(plan)assert.ok(buildingBlocked(plan,x,z,y),label);
    if(!model.boat)assert.ok(canReachDoor(x+(door.axis==='z'?.5:0),z+(door.axis==='z'?0:.5),door,plan,model.colliders),label);
    model.setDoorsOpen(index,true);model.updateDoors(.3);
    assert.ok(door.fraction>0&&door.fraction<1&&!door.clear);
    const before=door.fraction;
    model.setDoorsOpen(index,false);model.updateDoors(.1);
    assert.ok(door.fraction<before);
    model.setDoorsOpen(index,true);model.updateDoors(3);
    assert.ok(door.clear&&!covered(group,door),label);
    if(plan)assert.ok(!buildingBlocked(plan,x,z,y),label);
    if(door.kind==='shutter'){
     const building={plan,r:{x:0,z:0,yaw:0}};
     const blocked=()=>vehicleBuildingBlocked({x,z,yaw:0},{w:1.2,d:2.4},building);
     assert.ok(!blocked());
     model.setDoorsOpen(index,false);
     assert.ok(blocked());
    }
   }
  }
 });
}

test('shop entrance frames and sliding doors have no overlapping coplanar faces',()=>{
 const axes=['x','y','z'],epsilon=1e-5;
 for(const id of ['market','boutique','homewares']){
  const shop=generate('retail',1,id),door=shop.doors.find(d=>!d.inside);
  shop.group.add(shop.interior());
  shop.setDoorsOpen(door.index,true);
  for(const dt of [0,.5,2]){
   shop.updateDoors(dt);
   shop.group.updateMatrixWorld(true);
   // The storefront boxes stay axis-aligned throughout the slide.
   const boxes=[],matrix=new T.Matrix4();
   shop.group.traverse(mesh=>{
    if(!mesh.isMesh||mesh.geometry.type!=='BoxGeometry')return;
    const bounds=new T.Box3().setFromBufferAttribute(mesh.geometry.attributes.position);
    for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++){
     matrix.identity();
     if(mesh.isInstancedMesh)mesh.getMatrixAt(i,matrix);
     const box=bounds.clone().applyMatrix4(matrix.premultiply(mesh.matrixWorld));
     if(box.max.z<shop.d/2-.15||box.min.y>2.6||box.max.y<.001||box.min.x>2.5||box.max.x< -2.5)continue;
     for(const other of boxes)for(const axis of axes)for(const side of ['min','max']){
      if(Math.abs(box[side][axis]-other[side][axis])>epsilon)continue;
      const overlap=axes.every(k=>k===axis||Math.min(box.max[k],other.max[k])-Math.max(box.min[k],other.min[k])>epsilon);
      assert.ok(!overlap,`${id} door fraction ${door.fraction} at ${axis}=${box[side][axis]}`);
     }
     boxes.push(box);
    }
   });
   assert.ok(boxes.length>0);
  }
 }
});

test('ISO container panels and frame have no overlapping coplanar faces',()=>{
 const axes=['x','y','z'],epsilon=1e-5;
 for(const containerSize of Object.keys(containerSizes))for(const doorsOpen of [false,true]){
  const model=generate('iso-container',1,undefined,undefined,undefined,{containerSize,doorsOpen});
  model.group.add(model.interior());
  model.group.updateMatrixWorld();
  const planes=new Map(),vertex=new T.Vector3();
  model.group.traverse(mesh=>{
   if(!mesh.isMesh)return;
   // The container batch emits two consecutive triangles per rectangular face.
   const positions=mesh.geometry.attributes.position;
   for(let i=0;i<positions.count;i+=6){
    const face=new T.Box3();
    for(let j=0;j<6;j++)face.expandByPoint(vertex.fromBufferAttribute(positions,i+j).applyMatrix4(mesh.matrixWorld));
    const axis=axes.find(k=>face.max[k]-face.min[k]<epsilon);
    const key=axis+Math.round(face.min[axis]/epsilon),others=planes.get(key)??[];
    for(const other of others){
     const overlap=axes.every(k=>k===axis||Math.min(face.max[k],other.max[k])-Math.max(face.min[k],other.min[k])>epsilon);
     assert.ok(!overlap,`${containerSize} doorsOpen=${doorsOpen} at ${axis}=${face.min[axis]}`);
    }
    others.push(face);planes.set(key,others);
   }
  });
 }
});

for(const kind of ['iso-container','garden-shed'])test(kind+' retains collision through a partial swing',()=>{
 const m=generate(kind,0,undefined,undefined,undefined,{doorsOpen:false});
 const blocked=()=>m.colliders.some(b=>Math.abs(b.x)<b.w/2&&Math.abs(b.z-m.d/2)<b.d/2+.12);
 const leaves=m.group.children.filter(g=>g.isGroup);
 assert.equal(leaves.length,2);
 m.setDoorsOpen(true);m.updateDoors(.35);
 assert.ok(blocked()&&leaves[0].rotation.y*leaves[1].rotation.y<0);
 const angle=Math.abs(leaves[0].rotation.y);
 m.setDoorsOpen(false);m.updateDoors(.1);
 assert.ok(Math.abs(leaves[0].rotation.y)<angle);
 m.setDoorsOpen(true);m.updateDoors(2);
 assert.ok(!blocked());
 m.setDoorsOpen(false);
 assert.ok(blocked());
});

test('boat cabin door prevents crossing until the panels have cleared',()=>{
 for(const kind of ['harbour12','harbour18','harbour24']){
  const m=generate(kind,1),door=m.doors[0];
  const cross=()=>walkDeck({u:0,v:door.z-.5,h:1.15},0,1,m.boat,door);
  assert.ok(cross().v<door.z);
  m.setDoorsOpen(0,true);m.updateDoors(1);
  assert.ok(cross().v>door.z);
 }
});

test('interaction favours facing doors and does not pass through closed walls',()=>{
 const targets=[-1,1].map(x=>({record:x,door:{x,y:1,z:0}}));
 assert.equal(nearestContainerDoor(targets,{x:0,y:1,z:0},3.2,Math.PI/2),-1);
 const door={x:0,z:1},wall={x:0,z:0,w:1,d:.1};
 assert.ok(!canReachDoor(0,-1,door,{walls:[wall]}));
 assert.ok(!canReachDoor(0,-1,door,{walls:[],doorWalls:[wall]}));
 assert.ok(canReachDoor(0,-1,door,{walls:[{...wall,level:1}]}));
});

test('saved door indices restore without replaying animations',()=>{
 const record={id:'home',kind:'house',x:2,z:4,yaw:1,seed:1,openDoors:[0,3]};
 const {manifest,chunks}=splitObjectChunks({records:[record],features:[]});
 const [saved]=mergeObjectChunks(manifest,chunks).records;
 assert.ok(validObjectRecords([saved]));
 const model=generate(saved.kind,saved.seed,undefined,undefined,undefined,saved);
 model.group.add(model.interior());
 for(const door of model.doors){
  assert.equal(door.clear,saved.openDoors.includes(door.index));
  assert.equal(covered(model.group,door),!door.clear);
 }
 for(const openDoors of [null,true,[1,1],[-1],[256],['1']])assert.ok(!validObjectRecords([{...record,openDoors}]));
 assert.ok(!validObjectRecords([{...record,kind:'tree'}]));
});
