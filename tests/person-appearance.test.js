import test from 'node:test';
import assert from 'node:assert/strict';
import {hooks} from './three-loader.js';
import {personAppearance,hairStyles,torsoStyles,legStyles,shoeStyles} from '../src/world/person-appearance.js';
import {createPersonState,stepPerson} from '../src/world/person.js';

const {person}=await import('../src/assets/people/person.js');
hooks.deregister();

const meshes=asset=>asset.group.children.find(child=>child.isLOD).levels.map(level=>level.object);
const triangles=mesh=>mesh.geometry.attributes.position.count/3;

test('both ears stand taller than their depth and have outward-facing surfaces',()=>{
 // On a bald head only the ears extend beyond the widest skull row.
 let headSeed=0;
 while(headSeed<600&&personAppearance({headSeed}).head.hair!=='bald')headSeed++;
 const asset=person({headSeed,height:1.75}),width=asset.character.appearance.head.width;
 for(const mesh of meshes(asset).slice(0,2)){
  const {position,normal}=mesh.geometry.attributes;
  for(const side of [-1,1]){
   const heights=[],depths=[];
   let outward=false;
   for(let i=0;i<mesh.geometry.userData.headCount;i++){
    if(position.getX(i)*side<=.445*width*1.75*.143)continue;
    heights.push(position.getY(i));depths.push(position.getZ(i));
    if(normal.getX(i)*side>.9)outward=true;
   }
   const span=values=>Math.max(...values)-Math.min(...values);
   assert.ok(outward&&span(depths)>.02&&span(heights)>1.4*span(depths));
  }
 }
});

test('each part seed changes only its own part',()=>{
 const base={gender:'female',skinColour:'#c98d62',headSeed:1,bodySeed:2,legsSeed:3,shoesSeed:4};
 const look=personAppearance(base,9);
 assert.deepEqual(personAppearance(base,500),look,'explicit choices ignore the object seed');
 for(const [key,part] of [['headSeed','head'],['bodySeed','torso'],['legsSeed','legs'],['shoesSeed','shoes']]){
  const changed=personAppearance({...base,[key]:70},9);
  assert.notDeepEqual(changed[part],look[part]);
  assert.deepEqual({...changed,[part]:look[part]},look);
 }
 assert.notDeepEqual(personAppearance({},1),personAppearance({},2),'unspecified people vary with the object seed');
});

test('shoes leave a gap between the feet in a standing pose at every detail level',()=>{
 const seen=new Set();
 for(let shoesSeed=0;shoesSeed<100&&seen.size<shoeStyles.length;shoesSeed++){
  const options={shoesSeed,height:1.75},style=personAppearance(options).shoes.style;
  if(seen.has(style))continue;
  seen.add(style);
  for(const mesh of meshes(person(options))){
   const {position}=mesh.geometry.attributes;
   let gap=Infinity;
   for(let i=0;i<position.count;i++){
    if(position.getY(i)<.075)gap=Math.min(gap,Math.abs(position.getX(i)));
   }
   assert.ok(Number.isFinite(gap)&&gap>.01,style);
  }
 }
 assert.equal(seen.size,shoeStyles.length);
});

test('every style can be generated and builds finite, fully weighted geometry at falling detail',()=>{
 const lists={head:hairStyles,torso:torsoStyles,legs:legStyles,shoes:shoeStyles};
 const keys={head:'headSeed',torso:'bodySeed',legs:'legsSeed',shoes:'shoesSeed'};
 const seeds={};
 for(const [part,styles] of Object.entries(lists)){
  const found=new Map();
  for(let seed=0;seed<600&&found.size<styles.length;seed++){
   const look=personAppearance({[keys[part]]:seed})[part];
   found.set(look.hair??look.style,seed);
  }
  assert.equal(found.size,styles.length,`all ${part} styles are reachable`);
  seeds[keys[part]]=[...found.values()];
 }
 const count=Math.max(...Object.values(seeds).map(list=>list.length));
 for(let i=0;i<count;i++){
  const options=Object.fromEntries(Object.entries(seeds).map(([key,list])=>[key,list[i%list.length]]));
  options.gender=['neutral','female','male'][i%3];
  const levels=meshes(person(options,i));
  for(const mesh of levels){
   const {position,normal,skinWeight}=mesh.geometry.attributes;
   assert.ok([...position.array,...normal.array].every(Number.isFinite));
   for(let v=0;v<skinWeight.count;v++)assert.ok(Math.abs(skinWeight.getX(v)+skinWeight.getY(v)-1)<1e-6);
  }
  assert.ok(triangles(levels[0])<2600&&triangles(levels[1])<triangles(levels[0])&&triangles(levels[2])<900);
 }
});

test('the skinned body stays on the walking skeleton and above its feet',()=>{
 const record={x:0,z:0,yaw:0,person:{height:1.8,walkDistance:4}},state=createPersonState(record);
 const asset=person(record.person,3),[mesh]=meshes(asset),vertex=mesh.position.clone();
 for(let frame=0;frame<80;frame++){
  asset.character.applyPose(stepPerson(state,record,.05,()=>({height:0,walkable:true})));
  let low=Infinity,high=-Infinity;
  for(let i=0;i<mesh.geometry.attributes.position.count;i+=7){
   mesh.getVertexPosition(i,vertex);
   low=Math.min(low,vertex.y);high=Math.max(high,vertex.y);
   assert.ok(mesh.boundingSphere.containsPoint(vertex),'fixed culling bounds cover the pose');
  }
  assert.ok(low>-.04&&high<1.95);
 }
});
