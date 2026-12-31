import test from 'node:test';
import assert from 'node:assert/strict';
import './three-loader.js';
import {createProxyCells} from '../src/streaming/proxy-cells.js';
import {createObjectCells} from '../src/streaming/cells.js';
import {VEGETATION_RANGE} from '../src/streaming/vegetation-cells.js';

const settle=()=>new Promise(resolve=>setImmediate(resolve));

test('a turbine keeps its moving rotor across distant chunks, close detail and editable worlds',async()=>{
 const {createTurbineView}=await import('../src/rendering/turbine-view.js');
 const {generate}=await import('../src/assets/assets.js');
 const {Scene,Matrix4,StaticDrawUsage}=await import('three');
 const scene=new Scene(),objects=createObjectCells([]),entities=new Map();
 const r={id:'mill',kind:'wind-turbine',seed:9,x:1024,z:-256,yaw:.6};
 const origin={x:768,y:8,z:-128},wind={windX:7,windZ:-3};
 let ground=12;
 const view=createTurbineView(scene,()=>ground);
 const update=(distance,dt=0)=>view.update(dt,wind,{x:r.x+distance,z:r.z},origin,objects.turbines,entities);
 view.setCell('16,-4',[r]);
 update(VEGETATION_RANGE-1);
 const [tower,rotor]=scene.children;
 assert.equal(tower.instanceMatrix.usage,StaticDrawUsage);
 assert.equal(rotor.instanceMatrix.usage,StaticDrawUsage);
 const transform=()=>{const m=new Matrix4();rotor.getMatrixAt(0,m);return m;};
 assert.equal(tower.count,1);assert.equal(rotor.count,1);
 rotor.geometry.computeBoundingBox();
 assert.ok(rotor.geometry.boundingBox.max.y>9.7);
 const initial=transform();
 objects.put({...r});
 update(381,.4);
 assert.equal(rotor.count,1,'resident and prefetched records draw only once');
 const far=transform();
 assert.ok(!initial.equals(far));
 const full=generate(r.kind,r.seed,undefined,undefined,undefined,r);
 full.group.position.set(r.x-origin.x,ground+.25-origin.y,r.z-origin.z);
 full.group.rotation.y=r.yaw;
 entities.set(r.id,full);update(379);
 assert.equal(tower.count,0);assert.equal(rotor.count,0);
 full.group.updateMatrixWorld();
 full.rotor.blades.matrixWorld.elements.forEach((v,i)=>assert.ok(Math.abs(v-far.elements[i])<1e-5));
 // Rotating the tower in the editor should leave the whole head facing the wind.
 full.group.rotation.y+=.82;
 update(100);
 full.group.updateMatrixWorld();
 full.rotor.blades.matrixWorld.elements.forEach((v,i)=>assert.ok(Math.abs(v-far.elements[i])<1e-5));
 entities.clear();view.clear();update(500);
 assert.ok(transform().equals(far),'local records still render after prefetch is disabled');
 ground+=5;view.invalidateTerrain();update(500);
 assert.equal(transform().elements[13],far.elements[13]+5);
 objects.remove(r.id);update(500);assert.equal(rotor.count,0);
 objects.reset([r]);update(500);assert.equal(rotor.count,1);
 update(VEGETATION_RANGE+1);assert.equal(rotor.count,0);
});

test('proxy cells arrive nearest first with bounded requests, and stale results are dropped',async()=>{
 const pending=new Map(),loaded=[],unloaded=[];
 const cells=createProxyCells({objectChunks:['8,0','0,0','4,0','40,0']},key=>new Promise(resolve=>pending.set(key,resolve)),
  {concurrency:2,range:600,onLoad:key=>loaded.push(key),onUnload:key=>unloaded.push(key)});
 cells.update({x:0,z:0});
 assert.deepEqual([...pending.keys()],['0,0','4,0']);
 pending.get('0,0')({});await settle();
 assert.deepEqual([...pending.keys()],['0,0','4,0','8,0']);
 cells.update({x:2560,z:0});
 assert.deepEqual(unloaded,['0,0']);
 pending.get('4,0')({});pending.get('8,0')({});await settle();
 assert.deepEqual(loaded,['0,0']);
 pending.get('40,0')({});await settle();
 assert.deepEqual(loaded,['0,0','40,0']);
});

test('a proxy shows until its full model mounts and returns when it unloads',async()=>{
 const {createProxyView}=await import('../src/rendering/proxy-view.js');
 const {Scene,Matrix4}=await import('three');
 const scene=new Scene(),view=createProxyView(scene),mounted=new Set(),origin={x:0,y:0,z:0};
 const [box,roof]=scene.children[0].children,matrix=new Matrix4();
 const scale=mesh=>{mesh.getMatrixAt(0,matrix);return matrix.getMaxScaleOnAxis();};
 view.setCell('0,0',[{id:'home',kind:'house',seed:1,x:10,z:10,yaw:0}],()=>0);
 const update=now=>view.update(id=>mounted.has(id),origin,now);
 update(0);
 assert.ok(scale(box)>1&&scale(roof)>1);
 box.instanceMatrix.clearUpdateRanges();roof.instanceMatrix.clearUpdateRanges();
 mounted.add('home');update(16);
 assert.equal(scale(box),0);
 assert.equal(scale(roof),0);
 assert.deepEqual(box.instanceMatrix.updateRanges,[{start:0,count:16}]);
 assert.deepEqual(roof.instanceMatrix.updateRanges,[{start:0,count:16}]);
 mounted.clear();update(32);
 assert.ok(scale(box)>1);
 view.removeCell('0,0');update(200);
 assert.equal(scale(box),0);
 assert.deepEqual(box.instanceMatrix.updateRanges,[{start:0,count:16}]);
});

test('proxy visibility changes upload only the changed instance',async()=>{
 const {createProxyView}=await import('../src/rendering/proxy-view.js');
 const {Scene,Matrix4,StaticDrawUsage}=await import('three');
 const scene=new Scene(),view=createProxyView(scene),mounted=new Set(),origin={x:0,y:0,z:0};
 const [box,roof]=scene.children[0].children,matrix=new Matrix4();
 view.setCell('0,0',[
  {id:'first',kind:'house',seed:1,x:10,z:10,yaw:0},
  {id:'second',kind:'house',seed:1,x:20,z:10,yaw:0}
 ],()=>0);
 const update=now=>view.update(id=>mounted.has(id),origin,now);
 update(0);
 assert.equal(box.instanceMatrix.usage,StaticDrawUsage);
 assert.deepEqual(box.instanceMatrix.updateRanges,[{start:0,count:32}]);
 box.instanceMatrix.clearUpdateRanges();roof.instanceMatrix.clearUpdateRanges();
 mounted.add('second');update(16);
 assert.deepEqual(box.instanceMatrix.updateRanges,[{start:16,count:16}]);
 assert.deepEqual(roof.instanceMatrix.updateRanges,[{start:16,count:16}]);
 box.getMatrixAt(0,matrix);assert.ok(matrix.getMaxScaleOnAxis()>1);
 box.getMatrixAt(1,matrix);assert.equal(matrix.getMaxScaleOnAxis(),0);
});
