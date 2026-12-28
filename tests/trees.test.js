import test from 'node:test';
import assert from 'node:assert/strict';
import {worldTreeSeed,treeSpecies,treeForm,treesForTile,validRemovedTrees} from '../src/world/trees.js';
import {treeMesh} from '../src/world/tree-mesh.js';
import {alderney} from '../src/world/alderney.js';
import {createRoadNetwork} from '../src/world/roads.js';
import {validObjectRecords,defaultTreeObject,addDefaultTreeObject} from '../src/world/objects.js';
import {validWorld} from '../src/world/world-validation.js';
import {spawnSync} from 'node:child_process';
import {TREE_EFFECT_RADIUS,BOAT_EFFECT_RADIUS,TURBINE_EFFECT_RADIUS,PERSON_EFFECT_RADIUS,effectWeight,treeSwayAngle} from '../src/world/object-effects.js';

test('object effects fade with three-dimensional distance and stop at their own radii',()=>{
 const origin={x:0,y:0,z:0};
 for(const radius of [TREE_EFFECT_RADIUS,BOAT_EFFECT_RADIUS,TURBINE_EFFECT_RADIUS,PERSON_EFFECT_RADIUS]){
  assert.equal(effectWeight(origin,{x:radius-30,y:0,z:0},radius),1);
  assert.equal(effectWeight(origin,{x:radius-15,y:0,z:0},radius),.5);
  assert.equal(effectWeight(origin,{x:radius,y:0,z:0},radius),0);
  assert.equal(effectWeight(origin,{x:0,y:radius+1,z:0},radius),0);
 }
});

test('tree wind motion is bounded, varies over time and stays still in calm air',()=>{
 assert.equal(treeSwayAngle(0,20,42),0);
 const angles=Array.from({length:200},(_,i)=>treeSwayAngle(8,i/10,42));
 assert.ok(Math.max(...angles)-Math.min(...angles)>.015);
 assert.ok(angles.every(angle=>angle>0&&angle<=.075));
 assert.notEqual(treeSwayAngle(8,10,42),treeSwayAngle(8,10,43));
 assert.ok(treeSwayAngle(3,10,42)<treeSwayAngle(8,10,42));
});

test('tree trunks cross the soil and extend into the crown',()=>{
 for(const species of treeSpecies)for(const variant of [0,1]){
  const {positions,colors,trunkTriangles}=treeMesh(species,variant);
  assert.ok(positions.every(Number.isFinite));
  assert.equal(positions.length,colors.length*9);
  assert.ok(colors.length<=1300);
  const y=positions.filter((_,i)=>i%3===1),trunk=y.slice(0,trunkTriangles*3);
  assert.ok(Math.min(...trunk)<0&&Math.max(...trunk)>4,species);
  assert.ok(Math.max(...y)>Math.max(...trunk),species);
  // A continuous woody path across all heights below the first branches.
  for(let h=0;h<4;h+=.1){
   let crosses=false;
   for(let i=0;i<trunk.length;i+=3){
    const a=trunk[i],b=trunk[i+1],c=trunk[i+2];
    if(Math.min(a,b,c)<=h&&Math.max(a,b,c)>=h){crosses=true;break;}
   }
   assert.ok(crosses,species+' at '+h);
  }
 }
});

test('middle distance trees are far cheaper and keep their silhouette',()=>{
 for(const species of treeSpecies){
  const full=treeMesh(species),simple=treeMesh(species,0,true);
  assert.ok(simple.colors.length<full.colors.length*.6,species);
  assert.ok(simple.colors.length<=320,species);
  for(const axis of [0,1,2]){
   const extent=mesh=>{
    const values=mesh.positions.filter((_,i)=>i%3===axis);
    return Math.max(...values)-Math.min(...values);
   };
   // Dropping the surface roots narrows only the soil line.
   assert.ok(Math.abs(extent(simple)-extent(full))<extent(full)*.2,species+' axis '+axis);
  }
 }
});

test('landscape trees keep the same positions, species and sizes across tile splits',()=>{
 const parent=treesForTile({x:1280,z:-1152,size:128},[],alderney);
 const children=[];
 for(const x of [1280,1344])for(const z of [-1152,-1088])children.push(...treesForTile({x,z,size:64},[],alderney));
 const order=(a,b)=>a.x-b.x||a.z-b.z;
 assert.deepEqual(children.sort(order),parent.sort(order));
 assert.ok(parent.some(t=>t.species==='willow'));
 for(const t of parent){
  const p=alderney.sample(t.x,t.z);
  assert.equal(p.kind,'grass');
  assert.ok(p.depth<0&&p.slope<=.46);
  if(t.species==='willow')assert.ok(p.water>0&&p.depth>=-5);
 }
});

test('cleared default trees stay removed across tile splits without changing their neighbours',()=>{
 const tile={x:1280,z:-1152,size:128},original=treesForTile(tile,[],alderney),removed=new Set([original[0].id,original.at(-1).id]);
 assert.equal(new Set(original.map(tree=>tree.id)).size,original.length);
 const expected=original.filter(tree=>!removed.has(tree.id)),children=[];
 for(const x of [1280,1344])for(const z of [-1152,-1088])children.push(...treesForTile({x,z,size:64},[],alderney,removed));
 const order=(a,b)=>a.id.localeCompare(b.id);
 assert.deepEqual(treesForTile(tile,[],alderney,removed),expected);
 assert.deepEqual(children.sort(order),expected.sort(order));
 assert.deepEqual(treesForTile(tile,[],alderney),original,'a different world or resetting removals restores the trees');
 const suburbTile={x:512,z:0,size:64},trees=treesForTile(suburbTile,[]),cleared=new Set([trees[0].id]);
 assert.deepEqual(treesForTile(suburbTile,[],undefined,cleared),trees.slice(1));
});

test('editing a default tree creates one ordinary object while preserving its natural form and suppressing its source',()=>{
 const tile={x:1280,z:-1152,size:128},trees=treesForTile(tile,[],alderney),tree=trees[0],records=[],removed=new Set();
 const record=addDefaultTreeObject(records,removed,tree,{x:tree.x+15,z:tree.z-8,yaw:tree.yaw+.5});
 assert.equal(record.x,tree.x+15);assert.equal(record.z,tree.z-8);assert.equal(record.yaw,tree.yaw+.5);
 const {id,x,z,seed,...form}=tree;
 assert.deepEqual(treeForm(record.seed,record.treeSpecies),form);
 const restored=JSON.parse(JSON.stringify({version:3,records,points:{},ways:[],removedTrees:[...removed]}));
 assert.ok(validWorld(restored));assert.equal(restored.records[0].treeStyle,'landscape');
 assert.deepEqual(treesForTile(tile,[],alderney,new Set(restored.removedTrees)),trees.slice(1));
 assert.throws(()=>addDefaultTreeObject(records,removed,tree),/already been cleared or edited/);
 assert.equal(records.length,1);
});

test('default-tree edits are atomic, avoid object ID collisions and allow seeded species selection',()=>{
 const tree=treesForTile({x:512,z:0,size:64},[])[0],records=[defaultTreeObject(tree)],removed=new Set();
 const before=structuredClone(records);
 assert.throws(()=>addDefaultTreeObject(records,removed,tree,{x:Infinity}),/invalid object/);
 assert.deepEqual(records,before);assert.equal(removed.size,0);
 const record=addDefaultTreeObject(records,removed,tree,{treeSpecies:undefined,seed:17});
 assert.notEqual(record.id,before[0].id);assert.deepEqual(records[0],before[0]);
 assert.equal(record.treeSpecies,undefined);assert.equal(record.seed,17);
 assert.ok(validObjectRecords(records));
});

test('natural tree objects validate on both client and host without changing legacy tree records',t=>{
 const tree=treesForTile({x:512,z:0,size:64},[])[0],record=defaultTreeObject(tree);
 const examples=[record,{...record,treeStyle:undefined},{...record,treeStyle:'unknown'},{...record,treeStyle:null},{...record,kind:'bench',treeSpecies:undefined}];
 const worlds=examples.map(r=>({version:3,records:[r],points:{},ways:[]}));
 assert.deepEqual(worlds.map(validWorld),[true,true,false,false,false]);
 const result=spawnSync('php',['-r',`require 'editor/validate.php'; echo json_encode(array_map('valid_world',json_decode(stream_get_contents(STDIN))));`],{input:JSON.stringify(worlds),encoding:'utf8'});
 if(result.error?.code==='ENOENT'){t.skip('PHP CLI unavailable');return;}
 assert.equal(result.status,0,result.stderr);assert.deepEqual(JSON.parse(result.stdout),worlds.map(validWorld));
});

test('world validation rejects malformed or duplicate default-tree removals consistently on client and host',t=>{
 const examples=[undefined,[],['tree:0:-1','tree:160:-144'],null,{},['tree:1:2','tree:1:2'],['tree:01:2'],['tree:-0:2'],['tree:1.5:2'],['tree:1:2\n'],['tree:1000000000000000:2'],[5]];
 const worlds=examples.map(removedTrees=>({version:3,records:[],points:{},ways:[],...(removedTrees===undefined?{}:{removedTrees})}));
 const expected=[true,true,true,...Array(examples.length-3).fill(false)];
 assert.deepEqual(examples.map(validRemovedTrees),expected);
 assert.deepEqual(worlds.map(validWorld),expected);
 const result=spawnSync('php',['-r',`require 'editor/validate.php'; echo json_encode(array_map('valid_world',json_decode(stream_get_contents(STDIN))));`],{input:JSON.stringify(worlds),encoding:'utf8'});
 if(result.error?.code==='ENOENT'){t.skip('PHP CLI unavailable');return;}
 assert.equal(result.status,0,result.stderr);assert.deepEqual(JSON.parse(result.stdout),expected);
});

test('tree populations respect the suburb, road surfaces, water and steep ground',()=>{
 const tile={x:512,z:0,size:64};
 assert.ok(treesForTile(tile,[]).length>0);
 assert.deepEqual(treesForTile({...tile,x:0},[]),[]);
 const road={width:80,points:[{x:500,z:32},{x:590,z:32}]};
 assert.deepEqual(treesForTile(tile,createRoadNetwork([road])),[]);
 for(const kind of ['sea','freshwater','sand','rock','gravel','grass']){
  assert.deepEqual(treesForTile(tile,[],{sample:()=>({kind,slope:kind==='grass' ? .5:0})}),[]);
 }
});

test('editor trees retain seeded variation and can specify a species',()=>{
 const record={id:'t',kind:'tree',x:0,z:0,yaw:0,seed:28};
 assert.ok(validObjectRecords([record]));
 assert.deepEqual(treeForm(28),treeForm(28));
 for(const species of treeSpecies){
  assert.ok(validObjectRecords([{...record,treeSpecies:species}]));
  assert.equal(treeForm(18,species,true).species,species);
 }
 assert.ok(!validObjectRecords([{...record,kind:'bench',treeSpecies:'oak'}]));
 assert.ok(!validObjectRecords([{...record,treeSpecies:'unknown'}]));
});

test('world tree seed refreshes the mix while preserving cell locations and clearings',()=>{
 const tile={x:1024,z:1024,size:512};
 const first=treesForTile(tile,[]),removed=new Set(first.slice(0,15).map(t=>t.id));
 const current=treesForTile(tile,[],undefined,removed);
 const alternate=treesForTile(tile,[],undefined,removed,worldTreeSeed+1);
 const locations=trees=>trees.map(({id,x,z})=>({id,x,z}));
 assert.deepEqual(current,first.slice(15));
 assert.deepEqual(locations(current),locations(alternate));
 assert.ok(current.every((tree,i)=>tree.seed!==alternate[i].seed));
 assert.ok(current.some((tree,i)=>tree.species!==alternate[i].species));
 assert.deepEqual(new Set(current.map(t=>t.species)),new Set(treeSpecies.filter(s=>s!=='willow')));
 assert.deepEqual(new Set(Array.from({length:500},(_,i)=>treeForm(i,undefined,true).species)),new Set(treeSpecies));
});

test('bank and upland trees have different species mixes',()=>{
 const tile={x:1024,z:1024,size:512};
 const mix=properties=>new Set(treesForTile(tile,[],{
  sample:()=>({kind:'grass',slope:.1,...properties})
 }).map(t=>t.species));
 assert.deepEqual(mix({water:4,depth:-1}),new Set(['willow','poplar','birch']));
 assert.deepEqual(mix({height:150}),new Set(['conifer','scots-pine','birch']));
});
