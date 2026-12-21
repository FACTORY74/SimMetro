import test from 'node:test';
import assert from 'node:assert/strict';
import {objectLevel,distanceLevel,objectShapes,advanceObjectLod} from '../src/world/object-lod.js';
import {industrialItems,industrialSpec} from '../src/world/industrial.js';
import {buildHousePlan,housePlans} from '../src/world/house-plans.js';
import {buildCommercialPlan,commercialPlans} from '../src/world/commercial-plans.js';
import {hallPlans} from '../src/world/hall-plans.js';

test('projected size transitions have separate approach and retreat thresholds',()=>{
 let level=0;
 const levels=[60,44,50,11,14,1,1.5,2,16,50,55].map(pixels=>level=objectLevel(pixels,level));
 assert.deepEqual(levels,[0,1,1,2,2,3,3,2,1,1,0]);
 assert.equal(objectLevel(200,3),0);
 assert.equal(objectLevel(.5,0),3);
});

test('objects simplify before unloading even at high resolution and zoom restores detail',()=>{
 const focal=1080/(2*Math.tan(65*Math.PI/360));
 for(const diameter of [.9,3.55,12,30,96]){
  assert.equal(distanceLevel(diameter,5,focal,1,0),0);
  assert.equal(distanceLevel(diameter,350,focal*4,1,0),2);
 }
 assert.equal(distanceLevel(3.55,85,focal,1,0),1);
 assert.equal(distanceLevel(3.55,85,focal*2,2,1),0);
 assert.equal(distanceLevel(3.55,210,focal,1,1),2);
 assert.equal(distanceLevel(.55,370,450,1,2),3);
});

test('LOD mixtures fade over time and remain continuous when direction or target changes',()=>{
 const state={weights:[1,0,0,0],start:[1,0,0,0],target:0,elapsed:.6};
 assert.deepEqual(advanceObjectLod(state,1,0),[1,0,0,0]);
 assert.deepEqual(advanceObjectLod(state,1,.3),[.5,.5,0,0]);
 assert.deepEqual(advanceObjectLod(state,2,0),[.5,.5,0,0]);
 assert.deepEqual(advanceObjectLod(state,2,.3),[.25,.25,.5,0]);
 assert.deepEqual(advanceObjectLod(state,0,0),[.25,.25,.5,0]);
 assert.deepEqual(advanceObjectLod(state,0,.6),[1,0,0,0]);
 assert.deepEqual(advanceObjectLod(state,3,.6),[0,0,0,1]);
});

function check(r,size){
 const original=structuredClone(r);
 const mid=objectShapes(r,size,1),far=objectShapes(r,size,2);
 assert.ok(mid.length>=far.length&&far.length>0,r.kind);
 assert.deepEqual(r,original);
 for(const part of [...mid,...far]){
  const {x,y,z,w,h,d,colour,rz,rx,ry}=part;
  assert.ok([x,y,z,w,h,d,colour,rz,rx,ry].every(Number.isFinite),r.kind);
  assert.ok(w>0&&h>0&&d>0,r.kind);
 }
 return {mid,far};
}

test('outdoor props preserve their footprint and seeded finishes without changing saved records',()=>{
 for(const kind of Object.keys(industrialItems)){
  const r={kind,seed:4,containerColour:kind==='iso-container'?'yellow':undefined};
  const spec=industrialSpec(r);
  const {mid,far}=check(r,{w:spec.w,d:spec.d,h:spec.h??1});
  if(kind==='iso-container'||kind==='barrel')assert.equal(far[0].colour,spec.paint);
  if(kind==='skip')assert.deepEqual([mid.length,far.length,far[0].w],[2,1,3.5]);
 }
 for(const kind of ['tree','shrub','person','bench','lamppost','litter-bin','postbox','road-sign','planter','picnic-table','bicycle','pallet']){
  check({kind},{w:1,h:1,d:1});
 }
});

test('distant buildings keep the generated floor and roof layout',()=>{
 for(const spec of [...housePlans,...commercialPlans,...hallPlans]){
  const kind=spec.kind??'house',plan=kind==='house'?buildHousePlan(4,spec.id):
   buildCommercialPlan(kind,4,spec.id,{width:47,length:32,floors:2});
  const {far}=check({kind},{plan,w:plan.w,d:plan.d,h:plan.levels*plan.rise,paint:0xcccccc,roof:0x777777});
  if(kind==='industrial-hall')assert.equal(far.filter(p=>p.shape==='gable').length,plan.architecture.flat?0:plan.architecture.runs);
  if(plan.floorBounds)assert.equal(far.length,plan.levels*2);
 }
});

test('traffic proxies retain head and tail lights and large vehicles retain their silhouettes',()=>{
 for(const kind of ['car','saloon','hatchback','sports-car','f40','4x4-truck','van','lorry']){
  const {far}=check({kind},{vehicle:true,lamps:true,w:2,h:1.6,d:4.5,paint:0x334455});
  const lights=far.filter(p=>p.shape==='light');
  assert.equal(lights.filter(p=>p.z>0).length,2);
  assert.equal(lights.filter(p=>p.z<0).length,2);
 }
 for(const kind of ['cessna','a320','harbour12','harbour18','harbour24']){
  const boat=kind.startsWith('harbour');
  check({kind},{boat,aircraft:!boat,w:5,h:4,d:12});
 }
});
