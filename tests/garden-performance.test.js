import test from 'node:test';
import assert from 'node:assert/strict';
import './three-loader.js';
import {createAdaptiveLod} from '../src/rendering/adaptive-lod.js';
const {generate}=await import('../src/assets/assets.js');
const {createFeature}=await import('../src/rendering/features.js');

test('garden props share coloured geometry but remain independently editable',()=>{
 for(const [kind,triangles] of Object.entries({bench:48,shrub:60,planter:60,'picnic-table':84})){
  const a=generate(kind,17).group,b=generate(kind,17).group;
  assert.equal(a.children.length,1);
  const mesh=a.children[0];
  assert.notEqual(mesh,b.children[0]);
  assert.equal(mesh.geometry,b.children[0].geometry);
  assert.equal(mesh.geometry.index.count,triangles*3);
  assert.equal(mesh.geometry.attributes.color.count,mesh.geometry.attributes.position.count);
 }
});

test('distant hedges simplify, retain detail near either end and avoid switching every frame',()=>{
 const {group,updateDetail}=createFeature({kind:'short-hedge',points:[{x:0,z:0},{x:150,z:0}],segments:[{kind:'line'}]},()=>0);
 function triangles(x,y,range=80){
  updateDetail({x,y,z:0},range);
  let total=0;
  group.traverseVisible(o=>{
   if(o.isMesh)total+=o.count*(o.geometry.index??o.geometry.attributes.position).count/3;
  });
  return total;
 }
 const near=triangles(0,2),far=triangles(150,120);
 assert.ok(far>0&&far<near/10);
 assert.equal(triangles(150,85),far);
 assert.equal(triangles(150,2),near);
 assert.equal(triangles(150,85),near);
 assert.equal(triangles(150,120),far);
 assert.equal(triangles(150,120,Infinity),near);
});

test('mobile starts lighter, adapts during sustained streaming and recovers gradually',()=>{
 const mobile=createAdaptiveLod(true),desktop=createAdaptiveLod();
 assert.ok(mobile.resolutionScale<desktop.resolutionScale);
 assert.ok(mobile.hedgeRange<desktop.hedgeRange);
 let now=0;
 function run(seconds,fps,pending){
  for(let i=0;i<seconds*fps;i++)mobile.update(now+=1000/fps,true,pending);
 }
 run(2,30,true);
 assert.equal(mobile.detail,1.2);
 run(16,30,true);
 assert.equal(mobile.resolutionScale,.75);
 run(20,60,true);
 assert.equal(mobile.detail,.9);
 run(10,60,false);
 assert.equal(mobile.detail,.9);
 run(85,60,false);
 assert.equal(mobile.resolutionScale,1);
 assert.equal(mobile.detail,desktop.detail);
});
