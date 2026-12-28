import test from 'node:test';
import assert from 'node:assert/strict';
import {containerColliders,industrialItems,industrialSpec,containerSizes,containerColours,nearestContainerDoor} from '../src/world/industrial.js';
import {validObjectRecords,addWorldObject} from '../src/world/objects.js';
import {grassExclusionArea} from '../src/world/features.js';
import {initialIslandWorld,validIslandWorld,islandFile} from '../src/world/alderney-world.js';
import {skipJunk} from '../src/assets/outdoor/skip-junk.js';

const record=kind=>({kind,id:'item-'+kind,x:10,z:25,yaw:Math.PI/2,seed:12});

test('skip seeds select empty or junk-filled independently of paint',()=>{
 const spec=(seed,skipColourSeed=0)=>industrialSpec({...record('skip'),seed,skipColourSeed});
 assert.deepEqual([0,1,2,3,-1,-2].map(seed=>spec(seed).filled),[false,true,false,true,true,false]);
 assert.equal(spec(1).paint,spec(2).paint);
 assert.notEqual(spec(1,0).paint,spec(1,1).paint);
 assert.equal(spec(1,0).paint,spec(1,7).paint);
 const junk=seed=>{
  const boxes=[];
  skipJunk({box:(...box)=>boxes.push(box),local:(...args)=>{boxes.push(args.slice(0,6));args[6]();}},seed);
  return boxes;
 };
 assert.ok(junk(1).length>0);
 assert.deepEqual(junk(1),junk(1));
 assert.notDeepEqual(junk(1),junk(3));
 const saved=JSON.parse(JSON.stringify(islandFile({...initialIslandWorld(),records:[{...record('skip'),skipColourSeed:-3}]})));
 assert.ok(validIslandWorld(saved));
 assert.equal(saved.records[0].skipColourSeed,-3);
});

test('industrial objects round trip through the world with rotated grass footprints',()=>{
 const world=initialIslandWorld();
 for(const kind of Object.keys(industrialItems)){
  const r={...record(kind),...(kind==='iso-container'?{doorsOpen:true}:{})};
  addWorldObject(world.records,r);
  const {w,d}=industrialSpec(r),area=grassExclusionArea(r);
  assert.ok(Math.abs(area.maxX-area.minX-d)<1e-8);
  assert.ok(Math.abs(area.maxZ-area.minZ-w)<1e-8);
 }
 const saved=JSON.parse(JSON.stringify(islandFile(world)));
 assert.ok(validIslandWorld(saved));
 assert.deepEqual(saved.records.map(r=>r.kind),Object.keys(industrialItems));
 assert.equal(saved.records[0].doorsOpen,true);
});

test('container sizes and paint survive validation without accepting options on other objects',()=>{
 const r=record('iso-container');
 assert.equal(industrialSpec(r).d,6.058);
 assert.deepEqual(industrialSpec(r),industrialSpec({...r}));
 for(const [containerSize,[d,h]] of Object.entries(containerSizes))
  for(const [containerColour,paint] of Object.entries(containerColours)){
   const item={...r,containerSize,containerColour};
   assert.ok(validObjectRecords([item]));
   assert.deepEqual(industrialSpec(item),{w:2.438,d,h,paint,pad:false});
  }
 for(const options of [{containerSize:'90ft'},{containerColour:'constructor'},{doorsOpen:'true'},{kind:['barrel']}])
  assert.equal(validObjectRecords([{...r,...options}]),false);
 for(const options of [{doorsOpen:false},{containerSize:'20ft'},{containerColour:'blue'}])
  assert.equal(validObjectRecords([{...record('crate'),...options}]),false);
});

test('opening a container clears the entrance but retains the side and back collisions',()=>{
 assert.deepEqual(containerColliders(false,2.4,6),[{x:0,z:0,w:2.4,d:6}]);
 assert.deepEqual(containerColliders(true,2.4,6),[
  {x:-1.13,z:0,w:.14,d:6},{x:1.13,z:0,w:.14,d:6},{x:0,z:-2.93,w:2.4,d:.14}
 ]);
});

test('door interaction chooses the nearest container in three dimensions',()=>{
 const upper={id:'upper'},ground={id:'ground'},candidates=[
  {record:upper,door:{x:0,y:3.9,z:0}},
  {record:ground,door:{x:1,y:1.3,z:0}}
 ];
 assert.equal(nearestContainerDoor(candidates,{x:0,y:1.65,z:0}),ground);
 assert.equal(nearestContainerDoor(candidates,{x:0,y:4,z:0}),upper);
 assert.equal(nearestContainerDoor(candidates,{x:0,y:10,z:0}),null);
});

test('oil barrel seeds cycle through eight finishes, including zero and negative seeds',()=>{
 const spec=seed=>industrialSpec({...record('barrel'),seed});
 const finishes=Array.from({length:8},(_,i)=>spec(i+1));
 assert.equal(new Set(finishes.map(s=>s.paint)).size,8);
 for(const {w,d,paint,band,label} of finishes){
  assert.equal(w,.59);assert.equal(d,.59);
  assert.notEqual(paint,band);assert.notEqual(band,label);
 }
 assert.deepEqual(spec(9),spec(1));
 assert.deepEqual(spec(0),spec(8));
 assert.deepEqual(spec(-1),spec(7));
});
