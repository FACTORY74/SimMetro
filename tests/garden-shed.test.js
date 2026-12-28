import test from 'node:test';
import assert from 'node:assert/strict';
import {buildShedPlan,defaultShed,shedMaterials,shedPlans,shedDoorsOpen,setShedDoorCollision} from '../src/world/garden-shed.js';
import {accessHeight,buildingAccess,buildingBlocked,buildingFloor} from '../src/world/plan-geometry.js';
import {commercialSize,buildCommercialPlan} from '../src/world/commercial-plans.js';
import {validObjectRecords} from '../src/world/objects.js';
import {splitObjectChunks,mergeObjectChunks,validObjectChunk} from '../src/world/object-chunks.js';
import {floorRoom,validStacks} from '../src/world/stacks.js';
import {grassExclusionArea} from '../src/world/features.js';
import {interiorLightSources} from '../src/world/interior-lighting.js';

const record={kind:'garden-shed',id:'shed',x:5,z:-4,yaw:Math.PI/2,seed:7};
test('shed doors block just the entrance and keep the original wall list',()=>{
 assert.equal(shedDoorsOpen(record),true);
 for(const width of [1.5,2.44,6]){
  const plan=buildShedPlan(1,undefined,{...defaultShed,width}),walls=plan.walls,count=walls.length;
  for(const open of [false,false,true,true,false,true]){
   setShedDoorCollision(plan,open);
   assert.equal(plan.walls,walls);
   assert.equal(walls.length,count+(open?0:1));
   assert.equal(buildingBlocked(plan,0,plan.d/2,0),!open);
   assert.equal(buildingBlocked(plan,0,0,0),false);
   assert.equal(buildingBlocked(plan,0,-plan.d/2,0),true);
  }
 }
});

test('saved shed doors accept both boolean states and reject malformed values',()=>{
 for(const doorsOpen of [false,true]){
  const records=[{...record,doorsOpen}];
  const {manifest,chunks}=splitObjectChunks({records,features:[]});
  for(const [key,chunk] of chunks)assert.ok(validObjectChunk(key,chunk));
  assert.equal(shedDoorsOpen(mergeObjectChunks(manifest,chunks).records[0]),doorsOpen);
 }
 for(const doorsOpen of [null,0,'false'])assert.ok(!validObjectRecords([{...record,doorsOpen}]));
});
test('shed styles repeat by seed and can be overridden independently of the finish',()=>{
 for(const [seed,style] of shedPlans.entries()){
  const plan=buildShedPlan(seed);
  assert.equal(plan.id,style.id);
  assert.deepEqual(plan,buildCommercialPlan(record.kind,seed));
  for(const material of Object.keys(shedMaterials)){
   const variant=buildShedPlan(9,style.id,{...defaultShed,material});
   assert.equal(variant.material,material);
   assert.equal(variant.id,style.id);
   assert.ok(variant.roof.every(([,y])=>y>=2));
  }
 }
});

test('shed entrance and steps lead to a usable floor at every size',()=>{
 for(const [width,length] of [[1.5,1.2],[2.44,1.83],[6,10]])for(const style of shedPlans){
  const shed={width,length,material:'grey-metal'},r={...record,shed};
  const plan=buildShedPlan(r.seed,style.id,shed);
  assert.deepEqual(commercialSize(r.kind,r.seed,style.id,shed),{w:width,d:length});
  for(let z=length/2+.5;z>=0;z-=.05)assert.ok(!buildingBlocked(plan,0,z,0));
  assert.equal(buildingFloor(plan,0,0,0),0);
  assert.ok(floorRoom(plan,0,0,0));
  assert.ok(buildingBlocked(plan,width/2,0,0));
  assert.ok(buildingBlocked(plan,0,-length/2,0));
  assert.ok(interiorLightSources(plan).lamps.length);
  const access=buildingAccess(r,length,.14,()=>0);
  assert.ok(Math.abs(accessHeight(access,0,length/2+.6)+.07)<1e-8);
  assert.equal(accessHeight(access,0,length/2+.1),0);
  assert.ok(Math.abs(grassExclusionArea(r).maxX-r.x-length/2-.95)<1e-8);
 }
});

test('shed settings and stored items survive chunk reload and respect the rotated floor',()=>{
 const r={...record,shed:{width:4,length:2,material:'dark-wood'},commercialPlan:'pent'};
 const item={id:'bike',kind:'bicycle',x:5,z:-2.4,yaw:0,seed:3,supportId:r.id,floorLevel:0};
 const records=[r,item],{manifest,chunks}=splitObjectChunks({records,features:[]});
 for(const [key,chunk] of chunks)assert.ok(validObjectChunk(key,chunk));
 assert.deepEqual(mergeObjectChunks(manifest,chunks).records,records);
 assert.ok(validStacks(records));
 assert.ok(!validStacks([r,{...item,x:6.5}]));
 for(const bad of [{width:1},{length:11},{material:'blue'}])
  assert.ok(!validObjectRecords([{...r,shed:{...r.shed,...bad}}]));
 assert.ok(!validObjectRecords([{...r,commercialPlan:'glass'}]));
 assert.ok(!validObjectRecords([{...record,kind:'house',shed:defaultShed}]));
});
