import test from 'node:test';
import assert from 'node:assert/strict';
import {createTerrainEdits,validTerrainEdits} from '../src/world/terrain-edits.js';
import {alderney} from '../src/world/alderney.js';
import {initialIslandWorld,islandFile,validIslandWorld} from '../src/world/alderney-world.js';

test('raise and lower use a soft circular edge across negative tile boundaries',()=>{
 const grid=createTerrainEdits(()=>20);
 grid.begin('raise');
 grid.stamp(-64,0,10,2);
 const bounds=grid.finish();
 assert.ok(bounds.minX< -64&&bounds.maxX> -64);
 assert.equal(grid.offset(-64,0),2);
 assert.equal(grid.offset(-54,0),0);
 assert.equal(grid.offset(-63,0),(grid.offset(-64,0)+grid.offset(-62,0))/2);
 assert.ok(grid.offset(-56,0)>0&&grid.offset(-56,0)<1);
 assert.equal(grid.offset(-60,0),grid.offset(-68,0));
 grid.begin('lower');grid.stamp(-64,0,10,3);grid.finish();
 assert.equal(grid.offset(-64,0),-1);
});

test('strength scales raising and lowering without changing the default',()=>{
 for(const [strength,expected] of [[.1,.1],[1,1],[3,3]]){
  const grid=createTerrainEdits(()=>0);
  grid.begin('raise');grid.stamp(0,0,10,1,undefined,strength);grid.finish();
  assert.equal(grid.offset(0,0),expected);
  grid.begin('lower');grid.stamp(0,0,10,1,undefined,strength);grid.finish();
  assert.equal(grid.offset(0,0),0);
 }
});

test('level holds its starting height along the stroke and respects protected areas',()=>{
 const base=(x,z)=>10+x/2-z/4;
 const grid=createTerrainEdits(base);
 grid.begin('level',base(0,0));
 for(let x=0;x<=20;x+=2)grid.stamp(x,0,8,0,x=>x>20);
 grid.finish();
 for(const x of [0,3,8,19,20])assert.equal(base(x,0)+grid.offset(x,0),10);
 assert.equal(grid.offset(22,0),0);
});

test('level strength approaches the target from either side without overshooting and remains undoable',()=>{
 for(const target of [-8,8]){
  const grid=createTerrainEdits(()=>0),protectedAt=(x,z)=>x===2&&z===0;
  grid.begin('level',target);
  grid.stamp(0,0,10,.35,protectedAt,.25);
  assert.equal(grid.offset(0,0),target*.25);
  grid.stamp(0,0,10,.35,protectedAt,.25);
  assert.equal(grid.offset(0,0),target*.4375);
  assert.equal(grid.offset(2,0),0);
  grid.finish();grid.undo();assert.equal(grid.offset(0,0),0);
  grid.redo();assert.equal(grid.offset(0,0),target*.4375);
  grid.begin('level',target);grid.stamp(0,0,10,.35,protectedAt,3);grid.finish();
  assert.equal(grid.offset(0,0),target);
 }
});

test('a whole drag can be cancelled, undone, redone or replaced',()=>{
 const grid=createTerrainEdits(()=>0);
 grid.begin('raise');grid.stamp(0,0,10,1);grid.stamp(2,0,10,2);grid.finish();
 const saved=grid.serialize();
 grid.begin('lower');grid.stamp(0,0,10,4);grid.finish(true);
 assert.deepEqual(grid.serialize(),saved);
 grid.undo();assert.deepEqual(grid.serialize(),[]);assert.equal(grid.canRedo,true);
 grid.redo();assert.deepEqual(grid.serialize(),saved);
 grid.undo();grid.begin('raise');grid.stamp(6,0,4,1);grid.finish();
 assert.equal(grid.canRedo,false);
 grid.load(saved);
 assert.equal(grid.canUndo,false);
 assert.deepEqual(grid.serialize(),saved);
});

test('Alderney edits survive export, affect terrain, water depth and collision, and reset cleanly',()=>{
 const world=initialIslandWorld(),grid=alderney.terrainEdits;
 assert.equal(world.terrainEdits,undefined);
 const original=alderney.sample(0,0);
 try{
  grid.begin('raise');grid.stamp(0,0,16,2);grid.finish();
  const copy=JSON.parse(JSON.stringify(islandFile({...world,terrainEdits:grid.serialize()})));
  assert.ok(validIslandWorld(copy));
  grid.load(copy.terrainEdits);
  assert.equal(alderney.height(0,0),original.height+2);
  assert.equal(alderney.groundAt(0,0),original.height+2);
  assert.equal(alderney.sample(0,0).depth,original.depth-2);
  grid.begin('lower');grid.stamp(0,0,16,150);grid.finish();
  assert.ok(alderney.sample(0,0).depth>0);
  assert.equal(alderney.walkable(0,0),false);
 }finally{grid.load();}
 assert.deepEqual(alderney.sample(0,0),original);
});

test('invalid offsets, duplicate samples and out-of-bounds grids are rejected before loading',()=>{
 assert.ok(validTerrainEdits(undefined));
 for(const data of [null,{},[{}],[[0,0,0]],[[1,2,10]],[[0,0,2.5]],[[0,0,NaN]],
  [[0,0,10],[0,0,-20]],[[4098,0,1]],[[0,-4098,1]],[[0,0,100001]]]){
  assert.equal(validTerrainEdits(data),false);
 }
 const grid=createTerrainEdits(()=>0);
 grid.load([[4096,-4096,100]]);
 assert.equal(grid.offset(4096,-4096),1);
 assert.equal(grid.offset(-4098,-4094),0);
 assert.throws(()=>grid.load([[0,0,0]]));
 assert.equal(grid.offset(4096,-4096),1);
});

test('smooth softens natural peaks and edited hollows symmetrically across tile edges',()=>{
 const grid=createTerrainEdits((x,z)=>x===-64&&z===0?8:0);
 grid.load([[-48,0,-800]]);
 grid.begin('smooth');
 grid.stamp(-64,0,10,.35);
 const first=grid.offset(-64,0);
 assert.ok(first<0&&first> -8);
 assert.ok(grid.offset(-62,0)>0);
 assert.equal(grid.offset(-62,0),grid.offset(-66,0));
 assert.equal(grid.offset(-64,2),grid.offset(-64,-2));
 grid.stamp(-64,0,10,.35);
 assert.ok(grid.offset(-64,0)<first);
 grid.stamp(-48,0,10,.35);
 grid.finish();
 const dip=grid.offset(-48,0);
 assert.ok(dip> -8&&dip<0);
 grid.undo();assert.deepEqual(grid.serialize(),[[-48,0,-800]]);
 grid.redo();assert.equal(grid.offset(-48,0),dip);
});

test('higher smoothing strength makes more progress while retaining undo and protected ground',()=>{
 const base=(x,z)=>x===0&&z===0?8:0,protectedAt=(x,z)=>x===4&&z===0;
 const results=[];
 for(const strength of [.2,.9,1,1.1,1.9,2,2.1,3]){
  const grid=createTerrainEdits(base);
  grid.begin('smooth');grid.stamp(0,0,12,.35,protectedAt,strength);grid.finish();
  results.push(base(0,0)+grid.offset(0,0));
  assert.equal(grid.offset(4,0),0);
  const saved=grid.serialize();grid.undo();assert.deepEqual(grid.serialize(),[]);
  grid.redo();assert.deepEqual(grid.serialize(),saved);
 }
 for(let i=1;i<results.length;i++)assert.ok(results[i-1]>results[i]);
 assert.ok(results.at(-1)>0);
});

test('smooth preserves slopes, protected ground and points outside the brush',()=>{
 const grid=createTerrainEdits((x,z)=>100+x*.35-z*.2);
 grid.load([[0,0,500],[10,0,500]]);
 grid.begin('smooth');
 assert.equal(grid.stamp(0,0,10,.35,(x,z)=>x===0&&z===0),true);
 assert.equal(grid.offset(0,0),5);
 assert.equal(grid.offset(10,0),5);
 assert.equal(grid.offset(2,0),0);
 grid.finish(true);
 grid.begin('smooth');
 assert.equal(grid.stamp(4096,-4096,16,.35),false);
 assert.equal(grid.stamp(200,120,16,.35),false);
 assert.equal(grid.finish(),undefined);
});
