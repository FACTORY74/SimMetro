import test from 'node:test';
import assert from 'node:assert/strict';
import {createTileStream} from '../src/streaming/tiles.js';
import {createCells,featureBounds} from '../src/streaming/cells.js';
import {desiredTiles} from '../src/world/world.js';
import {alderney} from '../src/world/alderney.js';
import {visibleRoads} from '../src/rendering/road-lines.js';
import {createGrassRefreshQueue} from '../src/streaming/grass-refresh.js';

test('streamed grass updates are spread out, coalesced and skip replaced tiles',()=>{
 const a={key:'a'},b={key:'b'},old={},replacement={},other={};
 const tiles=new Map([['a',{g:old}],['b',{g:other}]]),callbacks=[],updated=[];
 const queue=createGrassRefreshQueue(tiles,(t,g)=>updated.push([t.key,g]),work=>callbacks.push(work));
 queue.request(a,old);queue.request(a,old);queue.request(b,other);
 assert.equal(callbacks.length,1);
 tiles.set('a',{g:replacement});
 callbacks.shift()();
 assert.deepEqual(updated,[]);
 assert.equal(callbacks.length,1);
 callbacks.shift()();
 assert.deepEqual(updated,[['b',other]]);
 queue.request(a,replacement);queue.request(a,replacement);
 callbacks.shift()();
 assert.deepEqual(updated,[['b',other],['a',replacement]]);
 queue.request(a,replacement);queue.cancel('a');
 callbacks.shift()();
 assert.equal(updated.length,2);
});

function fixture(cost=0){
 const tiles=new Map(),live=new Set(),mounted=new Set();
 let time=0;
 const stream=createTileStream({
  tiles,now:()=>time,
  build(t){time+=cost;const g={t};live.add(g);return g;},
  release(g){assert.ok(live.delete(g),'released exactly once');mounted.delete(g);},
  mount(t,g){assert.ok(live.has(g)&&!mounted.has(g));mounted.add(g);}
 });
 return {tiles,live,mounted,stream};
}
function expected(p,detail){
 return new Set(desiredTiles(p.x,p.z,detail,2).map(t=>t.key));
}

test('fast travel retires old roots even if the build queue never empties',()=>{
 const {tiles,live,mounted,stream}=fixture();
 let p;
 for(let x=-2048;x<2048;x+=32){
  p={x,z:0};
  stream.update(p,1.65,x===-2048);
  assert.equal(mounted.size,tiles.size);
  for(const {t} of live){
   assert.ok(Math.abs(Math.floor(t.x/512)-Math.floor(x/512))<=2);
   assert.ok(Math.abs(Math.floor(t.z/512))<=2);
  }
 }
 for(let i=0;i<200&&stream.pending;i++)stream.update(p,1.65);
 assert.deepEqual(new Set(tiles.keys()),expected(p,1.65));
 assert.equal(live.size,tiles.size);
});

test('budgeted LOD changes preserve complete coverage and release unfinished work',()=>{
 const {tiles,stream,live}=fixture(6),p={x:-12,z:25};
 stream.update(p,1,true);
 const start=tiles.size;
 stream.update(p,2);
 assert.equal(live.size,start+1);
 assert.equal(tiles.size,start);
 stream.invalidate();
 assert.equal(live.size,start);
 for(const detail of [2,1.2,1.8,1]){
  for(let i=0;i<300;i++){
   stream.update(p,detail);
   const cells=new Set();
   for(const {t} of tiles.values()){
    for(let x=t.x;x<t.x+t.size;x+=64)for(let z=t.z;z<t.z+t.size;z+=64){
     const key=x+','+z;
     assert.ok(!cells.has(key),'no overlapping leaves');cells.add(key);
    }
   }
   assert.equal(cells.size,25*8*8);
   if(!stream.pending)break;
  }
  assert.deepEqual(new Set(tiles.keys()),expected(p,detail));
 }
 stream.update({x:8000,z:4000},1.65,true);
 assert.equal(stream.pending,0);
 assert.equal(tiles.size,live.size);
 assert.deepEqual(new Set(tiles.keys()),expected({x:8000,z:4000},1.65));
});

test('a viewpoint change waits for background terrain instead of rebuilding it synchronously',()=>{
 const tiles=new Map(),old={x:0,z:0},destination={x:8000,z:4000};
 let built=0,ready=false;
 const pool={count:1,invalidate(){},prepare(){},take(){return ready?{}:undefined;}};
 const stream=createTileStream({tiles,pool,now:()=>0,build(){built++;return {};},mount(){},release(){}});
 stream.update(old,1,true);
 const before=built;
 stream.update(destination,1);
 assert.equal(built,before);
 assert.ok(stream.pending>0);
 ready=true;
 stream.update(destination,1);
 assert.ok(built>before);
 assert.ok(stream.pending>0,'completed tiles continue to mount over subsequent frames');
});

test('ordinary streaming builds at most one terrain tile per frame even when tiles are cheap',()=>{
 let built=0;
 const stream=createTileStream({tiles:new Map(),build(){built++;return {};},mount(){},release(){}});
 stream.update({x:0,z:0},1);
 assert.equal(built,1);
 stream.update({x:0,z:0},1);
 assert.equal(built,2);
});

test('cell queries track in-place vehicle moves, pinned selections, replacement and deletion',()=>{
 const car={id:'car',x:-64,z:-.1},p={x:0,z:0};
 const cells=createCells([car]);
 assert.equal(cells.query(p,64).get(car.id),car);
 car.x=-64.1;cells.put(car);
 assert.equal(cells.query(p,64).size,0);
 car.x=1000;cells.put(car);
 assert.equal(cells.query(p,380).size,0);
 assert.equal(cells.query(p,380,car.id).get(car.id),car);
 cells.put({...car,x:1});
 assert.equal(cells.query(car,1).size,0);
 cells.remove(car.id);
 assert.equal(cells.query(p,64,car.id).size,0);
 cells.reset([car]);assert.equal(cells.query(car,0).size,1);
 cells.reset([]);assert.equal(cells.query(car,0).size,0);
});

test('features span cells once and moving a curve updates its indexed bounds',()=>{
 const control={x:128,z:-140};
 const feature={id:'wall',points:[{x:-100,z:0},{x:100,z:0}],segments:[{kind:'quadratic',control}]};
 const cells=createCells([feature],featureBounds);
 assert.equal(cells.query(control,300).size,1);
 assert.equal(cells.query(control,0).size,1);
 control.z=30;cells.put(feature);
 assert.equal(cells.query({x:128,z:-140},0).size,0);
 assert.equal(cells.query({x:0,z:0},0).size,1);
});

test('indexed roads match full scans including draw order at tile and map scales',()=>{
 const {roads,candidates}=alderney.roadNetwork;
 for(const {x,z} of alderney.places)for(const size of [64,128,512,2400]){
  const rect=[Math.floor(x/64)*64-size/2,Math.floor(z/64)*64-size/2,size,size];
  const local=candidates(...rect);
  if(size===64)assert.ok(local.length<roads.length);
  assert.deepEqual(visibleRoads(local,...rect),visibleRoads(roads,...rect));
 }
});
