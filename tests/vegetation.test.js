import test from 'node:test';
import assert from 'node:assert/strict';
import {hooks} from './three-loader.js';
import {createVegetationStream,cellsWithin,treeCell,VEGETATION_CELL} from '../src/streaming/vegetation-cells.js';
import {treesForTile,treeForm} from '../src/world/trees.js';

const T=await import('three');
const {createVegetationView}=await import('../src/rendering/vegetation-view.js');
hooks.deregister();

test('the view picks a level per tree, hides cleared trees and keeps instances pickable',()=>{
 const removed=new Set(),scene=new T.Scene();
 const view=createVegetationView(scene,{keep:()=>tree=>!removed.has(tree.id)});
 const tree=(id,x)=>({id,x,y:0,z:0,seed:1,...treeForm(1,'oak')});
 view.setCell('0,0',[tree('near',10),tree('middle',250),tree('far',600),tree('beyond',1200)]);
 const eye={x:0,y:2,z:0},origin={x:0,y:0,z:0};
 const drawn=()=>view.meshes.filter(mesh=>mesh.visible).map(mesh=>mesh.userData.defaultTrees.map(t=>t.id).join());
 view.update(eye,origin,null,0,1000);
 assert.deepEqual(drawn(),['near','middle','far']);
 const triangles=view.meshes.filter(mesh=>mesh.visible).map(mesh=>mesh.geometry.attributes.position.count);
 assert.ok(triangles[0]>triangles[1]&&triangles[1]>triangles[2]);

 scene.updateMatrixWorld();
 const ray=new T.Raycaster(new T.Vector3(600,500,0),new T.Vector3(0,-1,0));
 const hit=ray.intersectObjects(view.meshes.filter(mesh=>mesh.visible))[0];
 assert.equal(hit.object.userData.defaultTrees[hit.instanceId].id,'far');

 view.update({x:600,y:2,z:0},origin,null,0,2000);
 assert.deepEqual(drawn(),['far','middle','near,beyond'],'the levels follow the viewer tree by tree');
 removed.add('far');view.refresh();view.update({x:600,y:2,z:0},origin,null,0,2001);
 assert.deepEqual(drawn(),['middle','near,beyond']);
});

test('a cell holds the deterministic trees of its square, standing on the ground',()=>{
 const trees=treeCell('8,0',undefined,[],(x,z)=>x+z);
 const expected=treesForTile({x:8*VEGETATION_CELL,z:0,size:VEGETATION_CELL},[]);
 assert.ok(trees.length>0);
 assert.deepEqual(trees,expected.map(tree=>({...tree,y:tree.x+tree.z})));
 assert.equal(cellsWithin({x:32,z:32},100)[0],'0,0');
});

function fakeWorker(){
 const worker={sent:[],postMessage(message){this.sent.push(message);},terminate(){},
  reply(){const {keys,version}=this.sent.at(-1);this.onmessage({data:{version,cells:keys.map(key=>[key,[]])}});}};
 return worker;
}

test('walking and driving see adjacent trunks before streaming completes and respect tree removal',()=>{
 const worker=fakeWorker(),view=createVegetationView(new T.Scene(),{keep:()=>()=>!removed});
 let removed=false,loads=0;
 const tree={x:64.2,y:4,z:24,id:'oak',seed:7,...treeForm(7,'oak')};
 const stream=createVegetationStream({state:()=>({}),spawn:()=>worker,range:150,
  local:key=>{loads++;return key==='1,0'?[tree]:[];},onCell:view.setCell,onRemove:view.removeCell});
 const p={x:63.9,z:24},car={x:62.1,z:24,w:2,d:4,yaw:Math.PI/2};
 stream.update(p);
 assert.ok(view.blocked(p,4,stream.ensureCell));
 assert.ok(view.blocked(car,4,stream.ensureCell));
 assert.equal(loads,2);
 worker.reply();
 assert.ok(view.blocked(p,4),'a late worker reply must not replace the local cell');
 assert.ok(!view.blocked({x:62.8,z:24},4),'can walk under branches');
 removed=true;view.refresh();
 assert.ok(!view.blocked(p,4,stream.ensureCell));
 assert.ok(!view.blocked(car,4,stream.ensureCell));
});

test('cells stream nearest first, unload behind and regenerate after an edit settles',()=>{
 let time=0,revision=0;
 const worker=fakeWorker(),cells=new Set(),arrivals=[],roads=[],quays=[];
 const edits={get revision(){return revision;},serialize:()=>[revision]};
 const stream=createVegetationStream({state:()=>({roads,edits,quays}),spawn:()=>worker,range:200,now:()=>time,
  onCell:key=>{cells.add(key);arrivals.push(key);},onRemove:key=>cells.delete(key)});
 const drain=()=>{while(stream.pending)worker.reply();};
 stream.update({x:32,z:32});
 assert.equal(worker.sent[0].keys[0],'0,0');
 assert.equal(worker.sent[0].roads,roads);
 drain();
 assert.deepEqual([...cells].sort(),cellsWithin({x:32,z:32},200).sort());
 assert.equal(stream.step(),false,'the worker owns generation');

 stream.update({x:1056,z:32});drain();
 assert.ok(!cells.has('0,0')&&cells.has('16,0'));

 arrivals.length=0;revision=1;const before=worker.sent.length;
 stream.update({x:1056,z:32});
 assert.equal(stream.pending,0,'a stroke in progress does not regenerate');
 time=400;stream.update({x:1056,z:32});
 assert.deepEqual(worker.sent[before].edits,[1]);
 drain();
 assert.ok(arrivals.includes('16,0'));
});

test('without a worker, or after one fails, cells generate one per step',()=>{
 for(const spawn of [null,()=>{throw Error('blocked');}]){
  const made=[];
  const stream=createVegetationStream({state:()=>({}),spawn,range:100,local:key=>[key],
   onCell:key=>made.push(key),onRemove(){}});
  stream.update({x:32,z:32});
  const total=stream.pending;
  assert.equal(stream.step(),true);
  assert.deepEqual(made,['0,0']);
  while(stream.step());
  assert.equal(made.length,total);
  assert.equal(stream.pending,0);
 }
});
