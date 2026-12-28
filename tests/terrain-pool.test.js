import test from 'node:test';
import assert from 'node:assert/strict';
import {createTerrainPool,workerCount} from '../src/streaming/terrain-pool.js';
import {createTileStream} from '../src/streaming/tiles.js';
import {waterBuffers} from '../src/rendering/water-buffers.js';
import {terrainBuffers} from '../src/rendering/terrain-buffers.js';
import {terrainGrid,terrainJob,kinds} from '../src/streaming/terrain-grid.js';
import {configureSurface} from '../src/world/terrain-surface.js';
import {landscape} from '../src/world/landscape.js';
import {treesForTile} from '../src/world/trees.js';

function setup(count=1){
 const workers=[],state={edits:{revision:0,serialize:()=>[]},roads:[],quays:[]};
 const pool=createTerrainPool(count,()=>state,()=>{
  const worker={sent:[],postMessage(m){this.sent.push(m);},terminate(){this.done=true;}};
  workers.push(worker);return worker;
 });
 return {workers,pool,state};
}

test('touch hardware caps terrain workers and low resource devices stay synchronous',()=>{
 assert.equal(workerCount({hardwareConcurrency:8,maxTouchPoints:5}),1);
 assert.equal(workerCount({hardwareConcurrency:8,deviceMemory:2}),0);
 assert.equal(workerCount({hardwareConcurrency:2}),0);
 assert.equal(workerCount({}),1);
 assert.equal(workerCount({hardwareConcurrency:12}),2);
});

test('stale grids cannot replace an edited tile or resend an unchanged network',()=>{
 const {workers:[worker],pool,state}=setup();
 const queue=[{t:{key:'A'}}];
 pool.prepare(queue,new Map());
 assert.equal(worker.sent[0].roads,state.roads);
 state.edits.revision++;state.quays=[];
 pool.invalidate();pool.prepare(queue,new Map());
 worker.onmessage({data:'old'});
 assert.equal(pool.take('A'),undefined);
 assert.equal(worker.sent[1].roads,undefined);
 assert.deepEqual(worker.sent[1].edits,[]);
 assert.equal(worker.sent[1].structures.quays,state.quays);
 worker.onmessage({data:'new'});
 assert.equal(pool.take('A'),'new');
});

test('terrain jobs finish out of order and failed workers resume the same stream locally',()=>{
 const {workers,pool}=setup(2),tiles=new Map(),point={x:0,z:0};
 const stream=createTileStream({pool,tiles,build:(t,grid)=>grid??'local',mount(){},release(){}});
 stream.update(point,1);
 const [a,b]=workers;
 b.onmessage({data:'second'});
 stream.update(point,1);
 assert.equal(tiles.size,0);
 a.onmessage({data:'first'});
 stream.update(point,1);
 assert.deepEqual([...tiles.values()].map(e=>e.g),['first']);
 stream.update(point,1);
 assert.deepEqual([...tiles.values()].map(e=>e.g),['first','second']);
 b.onerror();
 assert.ok(workers.every(w=>w.done));
 for(let i=0;i<300&&stream.pending;i++)stream.update(point,1);
 assert.equal(stream.pending,0);
 assert.ok([...tiles.values()].some(e=>e.g==='local'));
 assert.equal(createTerrainPool(1,()=>{},()=>{throw Error('blocked');}).count,0);
});

test('transferable tile data matches graded terrain at every lattice point',()=>{
 const map=landscape('test','test',(x,z)=>({height:x*.04+z*.02,water:0}),[]);
 const quays=[{elevation:4,dredgeWidth:10,dredgeDepth:4,waterfront:[true,false,true,false],
  points:[{x:-10,z:-10},{x:10,z:-10},{x:10,z:10},{x:-10,z:10}]}];
 configureSurface(map,()=>undefined,()=>quays);
 const tile={x:-32,z:-32,size:64},grid=terrainGrid(tile,map.terrainSurface);
 const result=structuredClone(grid,{transfer:Object.values(grid).map(a=>a.buffer)});
 assert.equal(grid.water.byteLength,0);
 for(let k=0;k<1089;k++){
  const x=(k%33)*2,z=Math.floor(k/33)*2,p=map.terrainSurface.sample(x-32,z-32);
  assert.deepEqual(Array.from(result.positions.subarray(k*3,k*3+3)),[x,p.height,z]);
  assert.equal(result.water[k],p.water);
  assert.equal(kinds[result.kind[k]],p.kind);
  if(x===0||x===64||z===0||z===64)assert.ok(result.edges[k*3+1]>0);
 }
});

test('transferred terrain matches local geometry, including quay cuts and both normal modes',()=>{
 const map=landscape('test','test',(x,z)=>({height:x*.04+z*.02,water:0}),[]);
 const quays=[{elevation:4,dredgeWidth:10,dredgeDepth:4,waterfront:[true,false,true,false],
  points:[{x:-11,z:-9},{x:10,z:-10},{x:10,z:10},{x:-10,z:10}]}];
 configureSurface(map,()=>undefined,()=>quays);
 const surface=map.terrainSurface;
 for(const x of [-32,128]){
  const tile={x,z:-32,size:64};
  const local=terrainBuffers(tile,surface,surface.height,null,quays);
  const worker=terrainBuffers(tile,surface,surface.height,terrainGrid(tile,surface),quays);
  const transfer=Object.values(worker).filter(ArrayBuffer.isView).map(a=>a.buffer);
  const copy=structuredClone(worker,{transfer});
  assert.equal(worker.position.byteLength,0);
  assert.equal(copy.cut,x===-32);
  assert.deepEqual(copy,local);
  const water=waterBuffers(tile,copy);
  if(x===-32){
   assert.ok(water.index.length>0);
   assert.equal(water.waterDepth.length,copy.surfaceVertices);
   for(const i of water.index)assert.ok(i<copy.surfaceVertices);
  }else assert.equal(water,null);
 }
});

test('worker-prepared trees match local generation and respect current removals',()=>{
 const map=landscape('test','test',()=>({height:15,water:0}),[]);
 configureSurface(map,()=>undefined,()=>[]);
 let count=0;
 for(let x=-256;x<256;x+=64){
  const tile={x,z:64,size:64},job=terrainJob(tile,map);
  const copy=structuredClone(job,{transfer:[job.positions.buffer,job.water.buffer,job.kind.buffer,job.edges.buffer]});
  const removed=new Set(copy.trees.filter((_,i)=>i%2===0).map(tree=>tree.id));
  assert.deepEqual(copy.trees.filter(tree=>!removed.has(tree.id)),treesForTile(tile,[],map,removed));
  count+=copy.trees.length;
 }
 assert.ok(count>0);
 assert.equal(terrainJob({x:0,z:0,size:256},map).trees,undefined);
});
