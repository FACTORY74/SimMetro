import test from 'node:test';
import assert from 'node:assert/strict';
import {stackAbove,carryStack,validStacks,stackable} from '../src/world/stacks.js';
import {validObjectRecords,addWorldObject} from '../src/world/objects.js';
import {initialIslandWorld,islandFile,validIslandWorld,worldForChunkSave} from '../src/world/alderney-world.js';
import {splitObjectChunks,objectChunksNear,objectChunkKey} from '../src/world/object-chunks.js';
import {buildHallPlan} from '../src/world/hall-plans.js';
import {captureInteriorItem,interiorItems} from '../src/world/interior-items.js';
import {containerFloorHeight,industrialSpec} from '../src/world/industrial.js';
import {hooks} from './three-loader.js';

const T=await import('three');
const ctx=new Proxy({},{get:(target,key)=>target[key]??(()=>ctx)});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const {generate}=await import('../src/assets/assets.js');
const {dropTarget,restOn}=await import('../src/editor/stack.js');
hooks.deregister();

test('open container floor accepts cargo through the doorway without changing roof stacking',()=>{
 for(const yaw of [0,Math.PI/2]){
  const record={id:'container',kind:'iso-container',x:10,z:20,yaw,seed:1,doorsOpen:true};
  const e={r:record,...generate(record.kind,record.seed,undefined,undefined,undefined,record),y:3};
  const {h}=industrialSpec(record);
  e.bounds=new T.Box3(new T.Vector3(-e.w/2,0,-e.d/2),new T.Vector3(e.w/2,h,e.d/2));
  e.group.position.set(record.x,e.y,record.z);e.group.rotation.y=yaw;
  e.group.add(e.interior());e.group.updateWorldMatrix(true,true);
  const ray=(from,to)=>{
   const a=e.group.localToWorld(new T.Vector3(...from)),b=e.group.localToWorld(new T.Vector3(...to));
   return new T.Raycaster(a,b.sub(a).normalize());
  };
  const target=dropTarget(ray([.02,1.5,6],[.02,containerFloorHeight,1.5]),null,[e],'pipe-stack');
  assert.equal(target.supportId,record.id);
  assert.equal(target.supportSurface,'container-floor');
  const cargo={id:'pipes',kind:'pipe-stack',...target,yaw,seed:1};
  const pipe={r:cargo,...generate(cargo.kind,cargo.seed)};
  pipe.bounds=new T.Box3().setFromObject(pipe.group);
  assert.ok(restOn(pipe,e));
  assert.ok(Math.abs(pipe.y-(e.y+containerFloorHeight-pipe.bounds.min.y))<1e-8);
  const roof=dropTarget(ray([0,5,0],[0,0,0]),null,[e],'pipe-stack');
  assert.equal(roof.supportId,record.id);
  assert.equal(roof.supportSurface,undefined);
  const blocked=dropTarget(ray([3,1.5,0],[0,containerFloorHeight,0]),null,[e],'pipe-stack');
  assert.notEqual(blocked?.supportSurface,'container-floor');
  const palletRecord={...cargo,id:'pallet',kind:'pallet'};
  const pallet={r:palletRecord,...generate('pallet',1)};
  pallet.bounds=new T.Box3().setFromObject(pallet.group);
  assert.ok(restOn(pallet,e));
  pallet.group.position.set(pallet.renderPosition.x,pallet.y,pallet.renderPosition.z);
  const stacked=dropTarget(ray([.02,1.5,6],[.02,containerFloorHeight,1.5]),null,[e,pallet],'crate');
  assert.equal(stacked.supportId,'pallet');
  e.setDoorsOpen(false);e.updateDoors(2);
  const closed=dropTarget(ray([.02,1.5,6],[.02,containerFloorHeight,1.5]),null,[e],'pipe-stack');
  assert.notEqual(closed?.supportSurface,'container-floor');
 }
});

test('container-floor cargo persists, follows its support, and rejects invalid floor attachments',()=>{
 const container={id:'c',kind:'iso-container',x:63.8,z:0,yaw:0,seed:1,doorsOpen:true};
 const cargo={id:'p',kind:'pipe-stack',x:64,z:1,yaw:Math.PI/2,seed:1,supportId:'c',supportSurface:'container-floor'};
 const crate={id:'box',kind:'crate',x:64,z:1,yaw:0,seed:1,supportId:'p'};
 const records=[container,cargo,crate];
 assert.ok(validStacks(records));
 const {manifest,chunks}=splitObjectChunks(islandFile({...initialIslandWorld(),records}));
 const restored=[...chunks.values()].flatMap(chunk=>chunk.records);
 assert.ok(validIslandWorld(JSON.parse(JSON.stringify({...initialIslandWorld(),records:restored}))));
 assert.ok(objectChunksNear(manifest,cargo,0).includes(objectChunkKey(container)));
 const moved={...container,x:20,z:30,yaw:Math.PI/2};
 carryStack(stackAbove(records,container.id),container,moved);
 assert.ok(validStacks([moved,cargo,crate]));
 for(const bad of [{supportSurface:'roof'},{supportSurface:null},{supportId:undefined},
  {floorLevel:0},{x:100},{z:100}]){
  const item={...cargo,...bad};
  assert.equal(validObjectRecords([item])&&validStacks([moved,item]),false);
 }
 assert.equal(validStacks([{...moved,kind:'crate'},cargo]),false);
});

test('container floor attachments remain valid after chunk save rounds coordinates and yaw',()=>{
 const yaw=.50049,c=Math.cos(yaw),s=Math.sin(yaw),u=2.438/2-.22,v=12.192/2-.09;
 const container={id:'c',kind:'iso-container',containerSize:'40ft',x:.00049,z:.00049,yaw,seed:1};
 const cargo={id:'p',kind:'pipe-stack',x:container.x+c*u+s*v,z:container.z-s*u+c*v,yaw,seed:1,
  supportId:'c',supportSurface:'container-floor'};
 const world=islandFile({...initialIslandWorld(),records:[container,cargo]});
 assert.ok(validIslandWorld(worldForChunkSave(world)));
});

test('a floor supports a full stack across chunk boundaries, reloads and rotations',()=>{
 const hall={id:'hall',kind:'industrial-hall',hall:{width:18,length:22,floors:3},x:-1,z:8,yaw:0,seed:5};
 const pallet={id:'p',kind:'pallet',x:2,z:8,yaw:0,seed:1,supportId:'hall',floorLevel:2};
 const crate={...pallet,id:'c',kind:'crate',supportId:'p',floorLevel:undefined};
 const records=[crate,pallet,hall];
 const world=JSON.parse(JSON.stringify(islandFile({...initialIslandWorld(),records})));
 assert.ok(validIslandWorld(world));
 const {manifest}=splitObjectChunks(world);
 assert.notEqual(objectChunkKey(hall),objectChunkKey(crate));
 assert.ok(objectChunksNear(manifest,crate,0).includes(objectChunkKey(hall)));
 const moved={...hall,x:12,z:24,yaw:Math.PI/2};
 carryStack(stackAbove(records,hall.id),hall,moved);
 assert.ok(validStacks([crate,moved,pallet]));
 assert.deepEqual([crate.x,crate.z,pallet.floorLevel],[12,21,2]);
});

test('floor attachments require an actual room slab at the selected level',()=>{
 const hall={id:'h',kind:'industrial-hall',hall:{width:18,length:22,floors:2},x:0,z:0,yaw:0,seed:5};
 const item={id:'p',kind:'pallet',x:0,z:0,yaw:0,seed:1,supportId:'h',floorLevel:1};
 const stair=buildHallPlan(hall.seed,undefined,hall.hall).flights[0];
 for(const change of [{x:stair.x},{x:10},{floorLevel:2},{floorLevel:-1},{floorLevel:1.5},{floorLevel:undefined},{supportId:undefined}]){
  assert.equal(validStacks([hall,{...item,...change}]),false);
 }
 assert.ok(validStacks([hall,item]));
 assert.ok(validStacks([{...hall,kind:'house',housePlan:'terrace',hall:undefined},{...item,x:2}]));
 assert.ok(validStacks([{...hall,kind:'warehouse',hall:undefined},{...item,floorLevel:0}]));
 assert.equal(validStacks([{...hall,kind:'crate',hall:undefined},item]),false);
});

test('a forklift can be saved on an industrial floor but not stacked on objects or in houses',()=>{
 const hall={id:'h',kind:'industrial-hall',hall:{width:18,length:22,floors:2},x:0,z:0,yaw:0,seed:5};
 const forklift={id:'forklift',kind:'forklift',x:0,z:0,yaw:0,seed:1,supportId:'h',floorLevel:1};
 assert.ok(validStacks([hall,forklift]));
 assert.equal(validStacks([{...hall,kind:'house',hall:undefined},forklift]),false);
 assert.equal(validStacks([{...hall,kind:'pallet',hall:undefined},{...forklift,floorLevel:undefined}]),false);
 assert.equal(validStacks([hall,forklift,{id:'load',kind:'pallet',supportId:'forklift'}]),false);
 const world=islandFile({...initialIslandWorld(),records:[hall,forklift]});
 assert.ok(validIslandWorld(JSON.parse(JSON.stringify(world))));
});

test('captured interior furniture stays on its floor and follows its building through a save',()=>{
 const house={id:'h',kind:'house',housePlan:'family',x:10,z:20,yaw:0,seed:1};
 const captured=captureInteriorItem([[2,3.8,1,1,.8,2,0x123456],[2,4.35,1,1,.3,2,0xffffff]],1,3);
 const item={id:'bed',kind:'interior-custom',x:house.x+captured.x,z:house.z+captured.z,yaw:0,seed:0,
  supportId:house.id,floorLevel:captured.level,interiorPieces:captured.interiorPieces,interiorElevation:captured.interiorElevation};
 assert.ok(Math.abs(captured.interiorElevation-.4)<1e-9);
 assert.ok(validStacks([house,item]));
 assert.ok(validObjectRecords([house,item]));
 const moved={...house,x:20,z:30,yaw:Math.PI/2};
 carryStack([item],house,moved);
 const world=islandFile({...initialIslandWorld(),records:[moved,item]});
 const saved=JSON.parse(JSON.stringify(world));
 assert.ok(validIslandWorld(saved));
 assert.deepEqual([item.x,item.z,item.yaw],[21,28,Math.PI/2]);
 assert.deepEqual(saved.records[1].interiorPieces,item.interiorPieces);
 for(const kind of Object.keys(interiorItems))assert.ok(stackable(kind),kind);
});

test('moving and rotating a support carries every level in support order, independent of save order',()=>{
 const base={id:'a',kind:'iso-container',x:1,z:1,yaw:0,seed:1};
 const pallet={id:'b',kind:'pallet',x:1,z:2,yaw:0,seed:1,supportId:'a'};
 const barrel={id:'c',kind:'barrel',x:1.25,z:2,yaw:1,seed:1,supportId:'b'};
 const records=[barrel,base,pallet];
 assert.ok(validObjectRecords(records));
 assert.ok(validStacks(records));
 const items=stackAbove(records,'a');
 assert.deepEqual(items,[pallet,barrel]);
 carryStack(items,base,{x:3,z:5,yaw:Math.PI/2});
 assert.deepEqual([pallet.x,pallet.z,barrel.x,barrel.z,barrel.yaw],[4,5,4,4.75,1+Math.PI/2]);
 assert.deepEqual(stackAbove(records,'b'),[barrel]);
 const world=islandFile({...initialIslandWorld(),records});
 assert.ok(validIslandWorld(JSON.parse(JSON.stringify(world))));
 assert.deepEqual(world.records.map(r=>r.supportId),['b',undefined,'a']);
});

test('rejects missing, cyclic, fixed-installation and vehicle supports at the save boundary',()=>{
 const item={id:'a',kind:'barrel',supportId:'b'};
 for(const records of [
  [item],[item,{id:'b',kind:'crate',supportId:'a'}],
  [item,{id:'b',kind:'person'}],[item,{id:'b',kind:'wind-turbine'}],
  [item,{id:'b',kind:'van'}],[{...item,kind:'fuel-tank'},{id:'b',kind:'pallet'}]
 ])assert.equal(validStacks(records),false);
 assert.ok(stackable('pallet'));assert.ok(stackable('iso-container'));
 const world=initialIslandWorld(),record={...item,x:0,z:0,yaw:0,seed:1};
 assert.throws(()=>addWorldObject(world.records,record),/support/);
 assert.deepEqual(world.records,[]);
 world.records=[record];
 assert.equal(validIslandWorld(world),false);
 assert.equal(validObjectRecords([{...record,supportId:'a'}]),false);
 assert.equal(validObjectRecords([{...record,supportId:3}]),false);
});
