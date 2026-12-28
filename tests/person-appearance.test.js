import test from 'node:test';
import assert from 'node:assert/strict';
import {hooks} from './three-loader.js';
import {personAppearance,hairStyles,torsoStyles,legStyles,shoeStyles} from '../src/world/person-appearance.js';
import {createPersonState,stepPerson} from '../src/world/person.js';

const {person}=await import('../src/assets/people/person.js');
hooks.deregister();

const meshes=asset=>asset.group.children.find(child=>child.isLOD).levels.map(level=>level.object);
const triangles=mesh=>mesh.geometry.attributes.position.count/3;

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
