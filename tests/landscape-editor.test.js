import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {initialIslandWorld,islandFile,validIslandWorld,islandRoadLimit as landscapeEditLimit} from '../src/world/alderney-world.js';
import {validFeature} from '../src/world/features.js';
import {objectChunkKey} from '../src/world/object-chunks.js';
import {createLocalServer} from '../scripts/local-server.js';

function authoredWorld(world){
 for(let [id,x,z] of [['p0',1000,0],['p1',1020,0],['p2',1020,20],['p3',1000,20]])world.points[id]={id,x,z};
 world.plots=[{id:'plot',nodes:['p0','p1','p2','p3']}];
 world.records=[{id:'house',kind:'house',x:1010,z:10,yaw:0,seed:1,plotId:'plot'}];
 world.records.push({id:'moved-tree',kind:'tree',treeStyle:'landscape',treeSpecies:'willow',seed:7123,x:1200,z:1000,yaw:1});
 world.features=[{id:'fence',plotId:'plot',kind:'picket-fence',points:[{x:1000,z:0},{x:1020,z:0}],segments:[{kind:'line'}]}];
 world.features.push(
  {id:'short-hedge',plotId:'plot',kind:'short-hedge',points:[{x:1000,z:20},{x:1020,z:20}],segments:[{kind:'line'}]},
  {id:'tall-hedge',plotId:'plot',kind:'tall-hedge',points:[{x:1000,z:0},{x:1000,z:20}],segments:[{kind:'quadratic',control:{x:995,z:10}}]}
 );
 world.airfield={elevation:70,magneticVariation:0,surfaces:[{id:'runway',name:'Airfield',kind:'runway',surface:'asphalt',width:30,priority:1,points:[{x:1000,z:1000},{x:1400,z:1000}]}]};
 world.removedTrees=['tree:160:-144','tree:-12:8'];
 return world;
}

test('Alderney exports migrate objects and features to map tiles',()=>{
 let world=authoredWorld(initialIslandWorld()),restored=JSON.parse(JSON.stringify(islandFile(world)));
 assert.ok(validIslandWorld(restored));
 assert.ok(!('plots' in restored));assert.ok(!('p0' in restored.points));
 assert.equal(restored.records[0].tileKey,'15,0');
 assert.equal(restored.features[0].tileKey,'15,0');
 assert.ok([...restored.records,...restored.features].every(r=>!('plotId' in r)));
 restored.records[0].x=-0.1;restored.records[0].z=-64;
 assert.equal(islandFile(restored).records[0].tileKey,'-1,-1');
 assert.deepEqual(restored.airfield,world.airfield);
 assert.deepEqual(restored.removedTrees,world.removedTrees);
 assert.equal(validFeature(restored.features[0]),false);
 assert.ok(validFeature(restored.features[0],landscapeEditLimit));
});

test('Alderney rejects exports from other maps and out-of-bounds points',()=>{
 let world=authoredWorld(initialIslandWorld());
 assert.ok(validIslandWorld(JSON.parse(JSON.stringify(world))));
 assert.equal(validIslandWorld({...world,landscape:'highlands'}),false);
 world.points.p0.x=5000;
 assert.equal(validIslandWorld(world),false);
});

test('landscape exports discard legacy footprint references without changing authored content',()=>{
 const world=authoredWorld(initialIslandWorld());
 const shared=world.ways[0].nodes[0];world.plots[0].nodes.push(shared);
 const expected=islandFile(world);
 assert.deepEqual(expected.points[shared],world.points[shared]);
 assert.deepEqual(expected.ways,world.ways);
 world.plots[0].osmBuilding={id:123,outline:[{x:1000,z:0},{x:1020,z:0},{x:1020,z:20}]};
 assert.deepEqual(islandFile(world),expected);
 assert.ok(world.plots[0].osmBuilding,'serialization does not mutate live edits');
});


test('only the Alderney endpoint loads and saves content; removed world endpoints stay unavailable',async()=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'simmetro-landscape-editor-')),file=path.join(dir,'alderney-world.json'),other=path.join(dir,'world.json');
 await writeFile(other,'retired world sentinel');
 const server=createLocalServer(file);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 try{
  const url=base+'/api/alderney',loaded=await fetch(url).then(r=>r.json()),world=authoredWorld(loaded.world),expected=islandFile(world);
  world.plots[0].osmBuilding={id:123,outline:[{x:1000,z:0},{x:1020,z:0},{x:1020,z:20}]};
  assert.ok(loaded.usingDefault);
  const save=await fetch(url,{method:'PUT',headers:{'Content-Type':'application/json','X-SimMetro-Local':'1',Origin:base},body:JSON.stringify({revision:loaded.revision,world})});
  assert.equal(save.status,200);
  const restored=await fetch(url).then(r=>r.json());
  assert.deepEqual(restored.world,expected);
  const savedManifest=JSON.parse(await readFile(file,'utf8'));
  assert.equal(Object.hasOwn(savedManifest,'records'),false,'object records stay in chunk files');
  assert.ok(savedManifest.objectChunks.includes(objectChunkKey(expected.records[0])));
  assert.equal(restored.usingDefault,false);
  await writeFile(file,JSON.stringify(world));
  const legacy=await fetch(url).then(r=>r.json());
  assert.deepEqual(legacy.world,expected,'loading an older file drops reference footprints before editing');
  const invalid=await fetch(url,{method:'PUT',headers:{'Content-Type':'application/json','X-SimMetro-Local':'1',Origin:base},body:JSON.stringify({revision:restored.revision,world:{...world,landscape:'highlands'}})});
  assert.equal(invalid.status,400);
  for(const endpoint of ['/api/world','/api/highlands']){
   assert.equal((await fetch(base+endpoint)).status,404);
   assert.equal((await fetch(base+endpoint,{method:'PUT',body:'{}'})).status,404);
  }
  assert.equal(await readFile(other,'utf8'),'retired world sentinel');
 }finally{
  await new Promise(resolve=>server.close(resolve));
  await rm(dir,{recursive:true,force:true});
 }
});
