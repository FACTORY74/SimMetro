import test from 'node:test';
import assert from 'node:assert/strict';
import {alignToWall,generateObjectGroup,groupConflict,groupFootprint,groupLabels} from '../src/world/object-groups.js';
import {generateParking,parkingBays,createParkingRegistry} from '../src/world/parking.js';
import {pointInFeatureArea,validFeatures} from '../src/world/features.js';
import {validObjectRecords} from '../src/world/objects.js';
import {splitObjectChunks,mergeObjectChunks} from '../src/world/object-chunks.js';
import {initialIslandWorld,islandFile,validIslandWorld,worldForChunkSave} from '../src/world/alderney-world.js';

const lot=(w,d)=>({kind:'patch-parking',id:'lot',points:[{x:0,z:0},{x:w,z:0},{x:w,z:d},{x:0,z:d}]});

test('parking fits full bays, rotates narrow rows and faces entries into the aisle',()=>{
 for(const [w,d,n] of [[2.49,5,0],[5,2.5,1],[10,5,4],[12.49,5,4],[10,10,8],[20,16,16],[30,26,48]]){
  const bays=generateParking(lot(w,d));
  assert.equal(bays.length,n);
  assert.equal(new Set(bays.map(b=>b.id)).size,n);
  for(const b of bays){
   assert.equal(b.width,2.5);assert.equal(b.depth,5);
   assert.ok(Math.abs(b.x-b.entry.x-2.5*Math.sin(b.yaw))<1e-8);
   assert.ok(Math.abs(b.z-b.entry.z-2.5*Math.cos(b.yaw))<1e-8);
   if(d===16)assert.ok(b.entry.z===5||b.entry.z===11);
  }
 }
});

test('a rotated four-bay parking group keeps its capacity after millimetre rounding',()=>{
 for(const angle of [0,15,30,45,60,90,150,210,315]){
  const group=generateObjectGroup('parking',{id:'lot',x:-583.67,z:-985.15,yaw:angle*Math.PI/180});
  const [saved]=worldForChunkSave(group).features;
  assert.equal(generateParking(saved).length,4,'angle '+angle);
 }
});

test('bays avoid a notch and follow a rotated cross-tile polygon',()=>{
 const lot={id:'irregular',points:[[0,0],[12,0],[12,5],[6.1,5],[6.1,2],[5.9,2],[5.9,5],[0,5]]
  .map(([u,v])=>({x:63+.8*u-.6*v,z:-65+.6*u+.8*v}))};
 const bays=generateParking(lot);
 assert.equal(bays.length,4);
 for(const b of bays)for(let u=-1.25;u<=1.25;u+=.125)for(let v=-2.5;v<=2.5;v+=.25){
  const c=Math.cos(b.yaw),s=Math.sin(b.yaw);
  assert.ok(pointInFeatureArea(b.x+c*u+s*v,b.z-s*u+c*v,lot.points,1e-7));
 }
});

test('NPC registry follows edited, reloaded, converted and removed patches',()=>{
 const index=createParkingRegistry(),f=lot(10,5),near=()=>index.nearby({x:0,z:0},30);
 index.reset([f]);assert.equal(near().length,4);
 assert.deepEqual(near(),parkingBays(f));
 f.points=lot(5,5).points;index.reset([f]);
 assert.equal(near().length,2);
 const saved=JSON.parse(JSON.stringify(f));
 index.reset([saved]);assert.deepEqual(near(),generateParking(f));
 index.reset([{...f,kind:'patch-tarmac'}]);assert.deepEqual(near(),[]);
 index.reset([f]);index.reset([]);assert.deepEqual(near(),[]);
});

test('all eight groups have editable, reproducible members and valid surface patches',()=>{
 assert.equal(Object.keys(groupLabels).length,8);
 for(const kind of Object.keys(groupLabels))for(let i=0;i<=20;i++){
  const options={id:kind,seed:i+1,x:-64,z:64,yaw:i*.61,density:1-i/20,condition:i/20,spacing:1+i/40};
  const plan=generateObjectGroup(kind,options);
  assert.deepEqual(plan,generateObjectGroup(kind,options));
  assert.ok(validObjectRecords(plan.records)&&validFeatures(plan.features));
  assert.ok(plan.records.length);
  assert.equal(groupConflict(plan.records,[]),undefined,kind);
  assert.ok(groupConflict(plan.records,[groupFootprint(plan.records[0])]));
 }
});

test('generated groups survive chunk splits as independent world objects and features',()=>{
 const world=initialIslandWorld();
 for(const [i,kind] of Object.keys(groupLabels).entries()){
  const plan=generateObjectGroup(kind,{id:kind,x:64*i,z:63,yaw:.7});
  world.records.push(...plan.records);world.features.push(...plan.features);
 }
 const saved=islandFile(world);
 assert.ok(validIslandWorld(saved));
 const {manifest,chunks}=splitObjectChunks(saved),loaded=mergeObjectChunks(manifest,chunks);
 assert.ok(validIslandWorld(loaded));
 assert.equal(loaded.records.length,saved.records.length);
 const patch=loaded.features.find(f=>f.kind==='patch-parking');
 assert.equal(generateParking(patch).length,4);
});

test('wall alignment moves the parking patch and cars together without changing neighbours',()=>{
 const building={r:{x:10,z:20,yaw:Math.PI/2},w:12,d:10,plan:{}};
 const neighbour=generateObjectGroup('waste',{x:20,z:0}),original=structuredClone(neighbour);
 const group=generateObjectGroup('parking');
 assert.equal(alignToWall(group,{x:50,z:0},[building]),null);
 assert.ok(alignToWall(group,{x:15,z:20},[building]));
 const bays=generateParking(group.features[0]);
 assert.equal(bays.length,4);
 for(const r of group.records.filter(r=>r.kind==='hatchback')){
  assert.ok(bays.some(b=>Math.hypot(b.x-r.x,b.z-r.z)<.2&&Math.sin(b.yaw)>.99));
 }
 assert.deepEqual(neighbour,original);
});
