import test from 'node:test';
import assert from 'node:assert/strict';
import {buildGaragePlan,garageAccess,setGarageDoors} from '../src/world/garage.js';
import {buildCommercialPlan,commercialSize} from '../src/world/commercial-plans.js';
import {buildingBlocked,buildingFloor} from '../src/world/plan-geometry.js';
import {vehicleBuildingBlocked,vehiclePoint} from '../src/world/driving.js';
import {interiorLightSources} from '../src/world/interior-lighting.js';
import {validObjectRecords} from '../src/world/objects.js';
import {splitObjectChunks,mergeObjectChunks,validObjectChunk} from '../src/world/object-chunks.js';

const r={kind:'garage',id:'garage',x:9,z:-8,yaw:.7,seed:3};
test('garage seed cycles through both widths and roofs in each finish',()=>{
 const variants=new Set();
 for(let seed=0;seed<20;seed++){
  const plan=buildGaragePlan(seed),{bays,apex,wallColour,w,d}=plan;
  assert.deepEqual(buildCommercialPlan('garage',seed),plan);
  assert.deepEqual(commercialSize('garage',seed),{w,d});
  assert.equal(plan.connections.length,bays+1);
  assert.equal(interiorLightSources(plan).lamps.length,bays*2);
  variants.add([bays,apex,wallColour].join());
 }
 assert.equal(variants.size,20);
});

test('each opening independently admits pedestrians and only the bays admit cars',()=>{
 for(const seed of [0,3]){
  const plan=buildGaragePlan(seed),walls=plan.walls;
  const blocked=(x,z)=>vehicleBuildingBlocked({...vehiclePoint(r,x,z),yaw:r.yaw},{w:2.1,d:4.45},{plan,r});
  for(const mask of [0,1,2,3,4,5,6,7,0]){
   setGarageDoors(plan,mask);
   assert.equal(plan.walls,walls);
   assert.equal(buildingFloor(plan,0,0,0),0);
   assert.equal(buildingBlocked(plan,0,0,0),false);
   assert.ok(buildingBlocked(plan,plan.w/2,0,0));
   for(const {x,z,bit} of plan.connections){
    assert.equal(buildingBlocked(plan,x,z,0),!(mask&bit));
    assert.equal(blocked(x,z),z<0||!(mask&bit));
    if(z>0){
     assert.ok(!blocked(x,0));
     if(mask&bit)for(let v=6;v>=0;v-=.1)assert.ok(!blocked(x,v));
    }
   }
  }
 }
});

test('rotated garage slab and both thresholds follow the ground',()=>{
 const {ground}=garageAccess(r,7.2,6.4,1,()=>0);
 const at=(x,z)=>{const p=vehiclePoint(r,x,z);return ground(p.x,p.z);};
 assert.equal(at(0,0),1);
 assert.ok(Math.abs(at(1.8,3.825)-.5)<1e-8);
 assert.ok(Math.abs(at(0,-3.525)-.5)<1e-8);
 assert.equal(at(1,-3.5),-Infinity);
});

test('garage doors persist through chunk saves',()=>{
 for(let garageDoors=0;garageDoors<8;garageDoors++){
  const records=[{...r,garageDoors}],{manifest,chunks}=splitObjectChunks({records,features:[]});
  for(const [key,chunk] of chunks)assert.ok(validObjectChunk(key,chunk));
  assert.deepEqual(mergeObjectChunks(manifest,chunks).records,records);
 }
 for(const garageDoors of [null,'1',-1,1.5,8])assert.ok(!validObjectRecords([{...r,garageDoors}]));
 assert.ok(!validObjectRecords([{...r,kind:'house',garageDoors:1}]));
});
