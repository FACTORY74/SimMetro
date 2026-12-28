import test from 'node:test';
import assert from 'node:assert/strict';
import {hooks} from './three-loader.js';
import {buildingBlocked} from '../src/world/plan-geometry.js';
import {canReachDoor} from '../src/world/doors.js';
import {nearestContainerDoor} from '../src/world/industrial.js';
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
