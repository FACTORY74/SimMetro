import test from 'node:test';
import assert from 'node:assert/strict';
import {stackAbove,carryStack,validStacks,stackable} from '../src/world/stacks.js';
import {validObjectRecords,addWorldObject} from '../src/world/objects.js';
import {initialIslandWorld,islandFile,validIslandWorld} from '../src/world/alderney-world.js';
import {splitObjectChunks,objectChunksNear,objectChunkKey} from '../src/world/object-chunks.js';
import {buildHallPlan} from '../src/world/hall-plans.js';
import {captureInteriorItem,interiorItems} from '../src/world/interior-items.js';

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
