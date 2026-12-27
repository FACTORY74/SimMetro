import test from 'node:test';
import assert from 'node:assert/strict';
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

test('late chunk responses do not restore chunks after the player has moved away',async()=>{
 const pending=[];
 const stream=createObjectChunkStream({objectChunks:['0,0','6,0']},keys=>new Promise(resolve=>pending.push({keys,resolve})));
 const first=stream.update({x:0,z:0},32);
 const second=stream.update({x:384,z:0},32);
 await Promise.resolve();
 pending[0].resolve(new Map([['0,0',{records:[{id:'old'}],features:[]}]]));
 await first;
 assert.equal(stream.active.has('0,0'),false);
 pending[1].resolve(new Map([['6,0',{records:[{id:'current'}],features:[]}]]));
 await second;
 assert.deepEqual([...stream.active.keys()],['6,0']);
});

test('a failed chunk load can be retried without moving',async()=>{
 let calls=0;
 const stream=createObjectChunkStream({objectChunks:['0,0']},async()=>{
  if(++calls===1)throw Error('offline');
  return new Map([['0,0',{records:[{id:'one'}],features:[]}]]);
 });
 await assert.rejects(stream.update({x:0,z:0},32),/offline/);
 await stream.update({x:0,z:0},32);
 assert.deepEqual(stream.records.map(record=>record.id),['one']);
});
