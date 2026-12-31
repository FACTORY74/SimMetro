import test from 'node:test';
import assert from 'node:assert/strict';
import {worldForChunkSave} from '../src/world/alderney-world.js';
import {createObjectChunkStream,mergeObjectChunks,objectChunksNear,objectChunkFilename,splitObjectChunks,validObjectChunkKey} from '../src/world/object-chunks.js';

test('split world assigns records and features to their 64 metre owner cells',()=>{
 const world={
  version:3,
  records:[{id:'east',kind:'tree',x:64,z:-1},{id:'west',kind:'tree',x:-.1,z:-64}],
  features:[{id:'path',points:[{x:128,z:0},{x:200,z:0}]}]
 };
 const {manifest,chunks}=splitObjectChunks(world);
 assert.deepEqual(manifest.objectChunks,['-1,-1','1,-1','2,0']);
 assert.equal(Object.hasOwn(manifest,'records'),false);
 assert.equal(chunks.get('1,-1').records[0].id,'east');
 assert.equal(chunks.get('-1,-1').records[0].id,'west');
 assert.equal(chunks.get('2,0').features[0].id,'path');
 const merged=mergeObjectChunks(manifest,chunks);
 assert.deepEqual(merged.records.sort((a,b)=>a.id.localeCompare(b.id)),world.records.sort((a,b)=>a.id.localeCompare(b.id)));
 assert.deepEqual(merged.features,world.features);
});

test('chunk saves round positions before computing ownership and extended bounds',()=>{
 const input={
  points:{road:{x:63.99998,z:23.456789}},ways:[],
  records:[{id:'house',kind:'house',x:63.99998,z:-.0001,yaw:-1.23456,seed:73},
   {id:'plant',kind:'interior-plant-table',x:62.12349,z:-1.75289,yaw:1.00001,
    supportId:'house',floorLevel:0,interiorElevation:.78599999}],
  features:[{id:'fence',kind:'picket-fence',points:[{x:-64.0002,z:64.0003},{x:15.77777,z:92.33333}],
   segments:[{kind:'quadratic',control:{x:37.55555,z:84.24242}}]}]
 };
 const original=structuredClone(input),saved=worldForChunkSave(input);
 assert.deepEqual(input,original);
 assert.deepEqual(saved.points,input.points);
 assert.deepEqual(worldForChunkSave(saved),saved);
 assert.deepEqual(saved.records[0],{...input.records[0],x:64,z:0,yaw:-1.235,tileKey:'1,0'});
 assert.deepEqual(saved.records[1],{...input.records[1],x:62.123,z:-1.753,yaw:1,tileKey:'0,-1'});
 assert.equal(saved.features[0].tileKey,'-1,1');
 assert.deepEqual(saved.features[0].segments[0].control,{x:37.556,z:84.242});
 const {manifest,chunks}=splitObjectChunks(saved);
 assert.equal(chunks.get('1,0').records[0].id,'house');
 assert.deepEqual(manifest.objectChunkBounds['-1,1'],{minX:-64,minZ:64,maxX:37.556,maxZ:92.333});
 assert.deepEqual(manifest.objectChunkBounds['1,0'],{minX:62.123,minZ:-1.753,maxX:62.123,maxZ:-1.753});
});

test('nearby selection uses signed cell coordinates and ignores distant chunks',()=>{
 const manifest={objectChunks:['-7,0','-6,0','0,0','6,0','7,0']};
 assert.deepEqual(objectChunksNear(manifest,{x:0,z:0},380),['-6,0','0,0']);
});

test('indexed streaming selects the same chunks as the full scan, including extended bounds',async()=>{
 const objectChunks=[];
 for(let x=-15;x<=15;x++)for(let z=-5;z<=5;z++)objectChunks.push(`${x},${z}`);
 const manifest={objectChunks,objectChunkBounds:{
  '-15,-5':{minX:100,maxX:220,minZ:-20,maxZ:20},
  '15,5':{minX:-110,maxX:-50,minZ:0,maxZ:100}
 }};
 const stream=createObjectChunkStream(manifest,async keys=>new Map(keys.map(key=>[key,{records:[],features:[]}])));
 for(const [point,radius] of [[{x:0,z:0},32],[{x:63.99,z:-64},80],[{x:180,z:0},10],[{x:-80,z:64},0],[{x:0,z:0},2000]]){
  await stream.update(point,radius);
  assert.deepEqual([...stream.active.keys()].sort(),objectChunksNear(manifest,point,radius).sort());
 }
});

test('a chunk is selected when a long feature crosses the nearby area away from its owner cell',()=>{
 const {manifest}=splitObjectChunks({records:[],features:[{
  id:'long-fence',kind:'picket-fence',points:[{x:0,z:0},{x:500,z:0}],
  segments:[{kind:'line'}]
 }]});
 assert.deepEqual(objectChunksNear(manifest,{x:400,z:0},32),['0,0']);
});

test('chunk paths reject malformed or unsafe keys',()=>{
 assert.equal(objectChunkFilename('-2,3'),'-2_3.json');
 assert.equal(validObjectChunkKey('-2,3'),true);
 assert.equal(validObjectChunkKey('01,3'),false);
 assert.equal(validObjectChunkKey('../manifest'),false);
 assert.throws(()=>objectChunkFilename('../manifest'),/Invalid object chunk key/);
});

test('stream loads nearby chunks, pins requested chunks, and unloads distant chunks',async()=>{
 const manifest={objectChunks:['-6,0','0,0','6,0']},loaded=[],unloaded=[];
 const stream=createObjectChunkStream(manifest,async keys=>{
  loaded.push(...keys);
  return new Map(keys.map(key=>[key,{records:[{id:key}],features:[]}]));
 },{onUnload:key=>unloaded.push(key)});
 await stream.update({x:0,z:0},64);
 assert.deepEqual([...stream.active.keys()],['0,0']);
 await stream.update({x:384,z:0},64,['-6,0']);
 assert.deepEqual([...stream.active.keys()].sort(),['-6,0','6,0']);
 assert.deepEqual(loaded,['0,0','6,0','-6,0']);
 assert.deepEqual(unloaded,['0,0']);
 assert.deepEqual(stream.records.map(record=>record.id).sort(),['-6,0','6,0']);
});

test('a retained chunk waits for its neighbouring hall before exposing the entire stack',async()=>{
 const hall={id:'hall',kind:'industrial-hall',x:-523,z:-1023};
 const shelf={id:'shelf',kind:'interior-shelf',x:-511,z:-1023,supportId:'hall',floorLevel:0};
 const pot={id:'pot',kind:'interior-plant-table',x:-511,z:-1023,supportId:'shelf'};
 const tree={id:'tree',kind:'tree',x:-475,z:-1023};
 const {manifest,chunks}=splitObjectChunks({records:[pot,shelf,tree,hall]});
 const stream=createObjectChunkStream(manifest,async keys=>new Map(keys.map(k=>[k,chunks.get(k)])));
 const outside={x:-100,z:-1004},inside={x:-140,z:-1004};
 await stream.update(outside,380);
 assert.deepEqual(stream.records,[tree]);
 const pending=stream.update(inside,380);
 assert.deepEqual(stream.records,[tree]);
 await pending;
 assert.deepEqual(stream.records,[pot,shelf,tree,hall]);
 await stream.update(outside,380);
 assert.deepEqual(stream.records,[tree]);
 assert.deepEqual(stream.active.get('-8,-16').records,[pot,shelf,tree]);
});

test('late chunk responses do not restore chunks after the player has moved away',async()=>{
 const pending=[];
 const stream=createObjectChunkStream({objectChunks:['0,0','6,0']},keys=>new Promise(resolve=>pending.push({keys,resolve})));
 const first=stream.update({x:0,z:0},32);
 assert.equal(stream.pending,1);
 const second=stream.update({x:384,z:0},32);
 assert.equal(stream.pending,1);
 await Promise.resolve();
 pending[0].resolve(new Map([['0,0',{records:[{id:'old'}],features:[]}]]));
 await first;
 assert.equal(stream.active.has('0,0'),false);
 assert.equal(stream.pending,1);
 pending[1].resolve(new Map([['6,0',{records:[{id:'current'}],features:[]}]]));
 await second;
 assert.deepEqual([...stream.active.keys()],['6,0']);
 assert.equal(stream.pending,0);
});

test('a failed chunk load can be retried without moving',async()=>{
 let calls=0;
 const stream=createObjectChunkStream({objectChunks:['0,0']},async()=>{
  if(++calls===1)throw Error('offline');
  return new Map([['0,0',{records:[{id:'one'}],features:[]}]]);
 });
 await assert.rejects(stream.update({x:0,z:0},32),/offline/);
 assert.equal(stream.pending,1);
 await stream.update({x:0,z:0},32);
 assert.equal(stream.pending,0);
 assert.deepEqual(stream.records.map(record=>record.id),['one']);
});
