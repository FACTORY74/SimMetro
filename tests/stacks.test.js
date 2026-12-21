import test from 'node:test';
import assert from 'node:assert/strict';
import {stackAbove,carryStack,validStacks,stackable} from '../src/world/stacks.js';
import {validObjectRecords,addWorldObject} from '../src/world/objects.js';
import {initialIslandWorld,islandFile,validIslandWorld} from '../src/world/alderney-world.js';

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
