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
  const near=mesh.geometry;
  assert.ok(near.index.count>triangles*3&&near.index.count<=2100*3);
  a.userData.updatePropDetail(75);
  assert.equal(mesh.geometry.index.count,triangles*3);
  assert.equal(b.children[0].geometry,near);
  a.userData.updatePropDetail(50);
  assert.notEqual(mesh.geometry,near);
  a.userData.updatePropDetail(40);
  assert.equal(mesh.geometry,near);
  assert.equal(mesh.geometry.attributes.color.count,mesh.geometry.attributes.position.count);
 }
});

test('seeded flowerbeds respect concave outlines, colour locks and distance',()=>{
 const points=[[0,0],[3,0],[3,1],[1,1],[1,3],[0,3]].map(([x,z])=>({x,z}));
 for(const finish of ['daisies','mixed','tulips','lavender'])for(const edging of ['timber','stone','brick','none']){
  const build=accentColour=>createFeature({kind:'flower-bed',points,seed:13,finish,edging,accentColour},x=>x*.2);
  const {group,updateDetail}=build('#bb1122'),other=build('#119988');
  const [soil,edge,near,far]=group.children;
  assert.ok(soil.material.map&&edge.material.map);
  assert.ok(near.children.length>0&&near.children.length<=3);
  near.children.forEach((mesh,i)=>{
   const poses=mesh.instanceMatrix.array,recoloured=other.group.children[2].children[i];
   assert.deepEqual(poses,recoloured.instanceMatrix.array);
   assert.notDeepEqual(mesh.geometry.attributes.color.array,recoloured.geometry.attributes.color.array);
   assert.deepEqual(poses,far.children[i].instanceMatrix.array);
   assert.ok(mesh.geometry.index.count>far.children[i].geometry.index.count);
   for(let j=0;j<poses.length;j+=16){
    const x=poses[j+12],y=poses[j+13],z=poses[j+14];
    assert.ok(x<=1||z<=1);
    assert.ok(Math.abs(y-x*.2-.143)<1e-5);
   }
  });
  updateDetail({x:100,y:0,z:0},60);
  assert.ok(far.visible&&!near.visible);
  updateDetail({x:0,y:0,z:0},60);
  assert.ok(!far.visible&&near.visible);
 }
});
test('large flowerbeds bound soil subdivision and plant counts',()=>{
 const points=[[0,0],[200,0],[200,200],[0,200]].map(([x,z])=>({x,z}));
 const {group}=createFeature({kind:'flower-bed',points},()=>0);
 assert.ok(group.children[0].geometry.attributes.position.count<=24576);
 assert.ok(group.children[2].children.reduce((n,m)=>n+m.count,0)<=800);
});

const boundary={points:[{x:0,z:0},{x:4,z:2},{x:5,z:8}],segments:[{kind:'quadratic',control:{x:2,z:0}},{kind:'line'}]};
test('hedge styles reproduce seeded foliage and preserve shape across colour changes',()=>{
 for(const kind of ['short-hedge','tall-hedge'])for(const finish of ['natural','clipped','flowering']){
  const crowns=(seed,accentColour)=>createFeature({...boundary,kind,finish,seed,accentColour},()=>0).group.children[1];
  const a=crowns(7,'#cc4499'),b=crowns(7,'#228833');
  assert.deepEqual(a.instanceMatrix.array,b.instanceMatrix.array);
  assert.notDeepEqual(a.instanceColor.array,b.instanceColor.array);
  assert.notDeepEqual(a.instanceMatrix.array,crowns(8,'#cc4499').instanceMatrix.array);
 }
});
test('textured wall bodies and coping follow terrain at both heights',()=>{
 for(const kind of ['low-wall','high-wall'])for(const finish of ['brick','slate','sandstone']){
  const {group}=createFeature({...boundary,kind,finish,seed:18,objectColour:'#224466',accentColour:'#bb8855'},x=>x*.1);
  assert.equal(group.children.length,2);
  const [body,cap]=group.children;
  assert.equal(body.material.color.getHex(),0x224466);
  assert.equal(cap.material.color.getHex(),0xbb8855);
  for(const part of [body,cap]){
   assert.ok(part.material.map.isDataTexture);
   for(const attr of Object.values(part.geometry.attributes))assert.ok(attr.array.every(Number.isFinite));
  }
  cap.geometry.computeBoundingBox();
  assert.ok(Math.abs(cap.geometry.boundingBox.max.y-(kind==='low-wall'?1.4:2.5))<1e-5);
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
