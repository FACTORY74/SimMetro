import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import './three-loader.js';
import {buildGreenhousePlan,greenhousePlans,greenhouseItems} from '../src/world/greenhouse.js';
import {buildingInteriorState} from '../src/world/interior-streaming.js';
import {commercialSize,buildCommercialPlan} from '../src/world/commercial-plans.js';
import {buildingBlocked,buildingFloor} from '../src/world/plan-geometry.js';
import {addWorldObject,validObjectRecords} from '../src/world/objects.js';
import {interiorItemKey,interiorRecords} from '../src/world/interior-items.js';
import {validStacks} from '../src/world/stacks.js';
import {grassExclusionArea} from '../src/world/features.js';
import {initialIslandWorld,islandFile,validIslandWorld} from '../src/world/alderney-world.js';
import {splitObjectChunks,mergeObjectChunks} from '../src/world/object-chunks.js';

const greenhouse={width:12.5,length:30,height:5};
const record={kind:'greenhouse',id:'g',seed:3,x:58,z:3,yaw:Math.PI/2,greenhouse};
const {greenhouse:makeGreenhouse}=await import('../src/assets/buildings/greenhouse.js');

test('greenhouse glass stays opaque until the interior fades in',()=>{
 const ctx=new Proxy({},{get:(target,key)=>target[key]??(()=>ctx)}),previous=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>ctx})};
 try{
  for(const {id} of greenhousePlans){
   const model=makeGreenhouse(3,id),skin=model.group.children.find(child=>child.userData.owned?.includes(child.material));
   const material=skin.material,radius=Math.hypot(model.w,model.d)/2;
   assert.equal(material.transparent,false,id);
   assert.equal(material.opacity,1,id);
   assert.equal(material.depthWrite,true,id);
   const preload=buildingInteriorState(radius+40,model.w,model.d,0,1);
   assert.equal(preload.load,true,id);
   assert.equal(preload.visibility,0,id);
   model.setInteriorVisible(preload.visibility);
   assert.equal(material.transparent,false,id);
   const reveal=buildingInteriorState(radius+30,model.w,model.d,preload.visibility,.3);
   model.setInteriorVisible(reveal.visibility);
   assert.equal(material.transparent,true,id);
   assert.ok(material.opacity>0&&material.opacity<1,id);
   model.setInteriorVisible(1);
   assert.ok(Math.abs(material.opacity-(id==='tunnel'?.36:.13))<1e-8,id);
   model.setInteriorVisible(0);
   assert.equal(material.opacity,1,id);
   assert.equal(material.transparent,false,id);
   assert.equal(material.depthWrite,true,id);
   for(const resource of skin.userData.owned)resource.dispose();
  }
 }finally{
  if(previous===undefined)delete globalThis.document;else globalThis.document=previous;
 }
});

test('all greenhouse styles scale to the footprint with a clear entrance and growing aisles',()=>{
 for(const [seed,{id}] of greenhousePlans.entries()){
  for(const [width,length,height] of [[2,2,2.3],[3,5,2.8],[12.5,30,5],[48,96,12]]){
   const size={width,length,height},plan=buildCommercialPlan('greenhouse',seed,undefined,size);
   assert.equal(plan.id,id);
   assert.deepEqual(commercialSize('greenhouse',seed,id,size),{w:width,d:length});
   assert.equal(Math.max(...plan.roof.map(p=>p[1])),height);
   assert.equal(buildingFloor(plan,0,0,0),0);
   for(let z=length/2;z>=-length/2+.4;z-=.2)assert.equal(buildingBlocked(plan,0,z,0),false);
   assert.ok(buildingBlocked(plan,width/2,0,0));
   assert.ok(buildingBlocked(plan,0,-length/2,0));
   const {benches,plants}=greenhouseItems(plan,seed);
   assert.ok(benches.length>=2&&plants.length>=benches.length*2);
   const items=[...benches,...plants];
   assert.equal(new Set(items.map(interiorItemKey)).size,items.length);
   for(const b of plan.furniture){
    assert.ok(Math.abs(b.x)+b.w/2<width/2&&Math.abs(b.z)+b.d/2<length/2);
    assert.ok(buildingBlocked(plan,b.x,b.z,0));
   }
  }
 }
});

test('seed changes crops in a fixed style and editing one pot preserves the others',()=>{
 const plan=buildGreenhousePlan(3,'brick');
 const {plants}=greenhouseItems(plan,3);
 assert.equal(plan.id,'brick');
 assert.deepEqual(plants,greenhouseItems(plan,3).plants);
 assert.notDeepEqual(plants,greenhouseItems(plan,5).plants);
 const {benches,plants:remaining}=greenhouseItems(plan,3,[interiorItemKey(plants[0])]);
 assert.deepEqual(remaining,plants.slice(1));
 assert.deepEqual(benches.flatMap(b=>b.plants),remaining);
 const [pot]=interiorRecords(record,plan.rise,plants[0],'pot');
 assert.equal(pot.kind,'interior-plant-table');
 assert.equal(pot.seed,plants[0].plant.seed);
 assert.equal(pot.supportId,record.id);
 assert.ok(Math.abs(pot.interiorElevation-.816)<1e-8);
});

test('bench edits and plant stacks survive rotation and chunk saves',()=>{
 const plan=buildGreenhousePlan(record.seed,undefined,greenhouse);
 const {benches}=greenhouseItems(plan,record.seed),bench=benches[0];
 const building={...record,removedInterior:[interiorItemKey(bench)]};
 const additions=interiorRecords(building,plan.rise,bench,'bench');
 const records=[building];
 addWorldObject(records,...additions);
 assert.ok(validStacks(records));
 assert.equal(additions.length,bench.plants.length+1);
 assert.ok(additions.slice(1).every(p=>p.supportId==='bench'));
 assert.equal(greenhouseItems(plan,record.seed,building.removedInterior).benches.length,benches.length-1);
 const {manifest,chunks}=splitObjectChunks(islandFile({...initialIslandWorld(),records}));
 const restored=mergeObjectChunks(manifest,chunks);
 assert.ok(validIslandWorld(restored));
 const r=restored.records.find(r=>r.id==='g');
 assert.deepEqual(r.greenhouse,greenhouse);
 const area=grassExclusionArea(r);
 assert.ok(Math.abs(area.maxZ-area.minZ-greenhouse.width-.18)<1e-7);
 assert.ok(area.maxX-area.minX>greenhouse.length);
});

test('browser and PHP agree on greenhouse dimensions and styles',t=>{
 const good=[record,...greenhousePlans.map(p=>({...record,commercialPlan:p.id}))];
 const bad=[{...record,kind:'house'},{...record,commercialPlan:'steel'},
  ...[null,{}, {...greenhouse,width:1.9},{...greenhouse,length:97},{...greenhouse,height:'5'},
   {...greenhouse,height:2}].map(greenhouse=>({...record,greenhouse}))];
 const samples=[...good,...bad],expected=samples.map((_,i)=>i<good.length);
 assert.deepEqual(samples.map(r=>validObjectRecords([r])),expected);
 const result=spawnSync('php',['-r',`require 'editor/validate.php';
 foreach(json_decode(stream_get_contents(STDIN)) as $r)
  $results[]=valid_world((object)['version'=>3,'records'=>[$r],'points'=>(object)[],'ways'=>[]]);
 echo json_encode($results);`],{input:JSON.stringify(samples),encoding:'utf8'});
 if(result.error?.code==='ENOENT'){t.diagnostic('PHP CLI unavailable');return;}
 assert.equal(result.status,0,result.stderr);
 assert.deepEqual(JSON.parse(result.stdout),expected);
});
