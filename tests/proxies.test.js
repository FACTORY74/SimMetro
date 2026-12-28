import test from 'node:test';
import assert from 'node:assert/strict';
import './three-loader.js';
import {createProxyCells} from '../src/streaming/proxy-cells.js';

const settle=()=>new Promise(resolve=>setImmediate(resolve));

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
 mounted.add('home');update(16);
 assert.equal(scale(box),0);
 assert.equal(scale(roof),0);
 mounted.clear();update(32);
 assert.ok(scale(box)>1);
 view.removeCell('0,0');update(200);
 assert.equal(scale(box),0);
});
