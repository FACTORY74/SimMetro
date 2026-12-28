import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {loadSharedObjectChunks,loadSharedWorld} from '../src/world/shared-world.js';
import {validIslandWorld} from '../src/world/alderney-world.js';
import {objectChunkFilename} from '../src/world/object-chunks.js';
import {compileRoads} from '../src/world/road-vectors.js';

test('captured world is valid and can be loaded as the published world',async()=>{
 let text=await readFile(new URL('../alderney-world.json',import.meta.url),'utf8'),world=JSON.parse(text),original=globalThis.fetch;
 globalThis.fetch=async (url,options)=>{
  assert.equal(options.cache,'no-cache');
  if(url==='./alderney-world.json')return new Response(text);
  const filename=url.replace('./alderney-world-chunks/','');
  return new Response(await readFile(new URL(`../alderney-world-chunks/${filename}`,import.meta.url),'utf8'));
 };
 try{
  let {world:manifest,revision}=await loadSharedWorld();
  assert.equal(manifest.version,3);
  assert.ok(validIslandWorld(manifest));
  assert.ok(compileRoads(manifest.points,manifest.ways).length>0);
  assert.equal(revision,createHash('sha256').update(text).digest('hex'));
  const key=manifest.objectChunks[0],chunks=await loadSharedObjectChunks(manifest,[key]);
  assert.ok(chunks.get(key).records.length+chunks.get(key).features.length>0);
  assert.deepEqual(manifest.records,[]);
  assert.ok(world.objectChunks.includes(key));
 }finally{globalThis.fetch=original;}
});

test('shared-world requests report malformed data and network failures clearly',async()=>{
 let original=globalThis.fetch;
 try{
  globalThis.fetch=async()=>new Response('{broken');
  await assert.rejects(loadSharedWorld(),/not valid JSON/);
  globalThis.fetch=async()=>{throw Error('offline');};
  await assert.rejects(loadSharedWorld(),/Cannot load the published world: offline/);
 }finally{globalThis.fetch=original;}
});

test('object chunk loading uses the manifest filename and rejects invalid responses',async()=>{
 const key='-1,2',chunk={records:[],features:[]},chunkText=JSON.stringify(chunk);
 const filename=objectChunkFilename(key,createHash('sha256').update(chunkText).digest('hex'));
 const manifest={objectChunks:[key],objectChunkFiles:{[key]:filename}};
 const original=globalThis.fetch;
 try{
  globalThis.fetch=async(url,options)=>{
   assert.equal(url,'./alderney-world-chunks/'+manifest.objectChunkFiles[key]);
   assert.equal(options.cache,'no-cache');
   return new Response(chunkText);
  };
  const chunks=await loadSharedObjectChunks(manifest,[key]);
  assert.deepEqual(chunks.get(key),chunk);
  // Prefetched content-hashed files are reused, without sharing parsed records.
  globalThis.fetch=async()=>{throw Error('downloaded twice');};
  const again=(await loadSharedObjectChunks(manifest,[key])).get(key);
  assert.deepEqual(again,chunk);
  assert.notEqual(again,chunks.get(key));
  const invalid={records:[{id:'wrong-cell',kind:'tree',x:64,z:0,yaw:0,seed:1}],features:[]},invalidText=JSON.stringify(invalid);
  manifest.objectChunkFiles[key]=objectChunkFilename(key,createHash('sha256').update(invalidText).digest('hex'));
  globalThis.fetch=async()=>new Response(invalidText);
  await assert.rejects(loadSharedObjectChunks(manifest,[key]),/failed validation/);
  globalThis.fetch=async()=>new Response('',{status:503});
  await assert.rejects(loadSharedObjectChunks(manifest,[key]),/HTTP 503/);
 }finally{globalThis.fetch=original;}
});

test('shared-world loading explains when Web Crypto is unavailable',async()=>{
 const originalFetch=globalThis.fetch,cryptoDescriptor=Object.getOwnPropertyDescriptor(globalThis,'crypto');
 try{
  globalThis.fetch=async()=>Response.json({});
  for(const crypto of [undefined,{}]){
   Object.defineProperty(globalThis,'crypto',{configurable:true,value:crypto});
   await assert.rejects(loadSharedWorld(),/Web Crypto is unavailable.*HTTPS/);
  }
 }finally{
  globalThis.fetch=originalFetch;
  Object.defineProperty(globalThis,'crypto',cryptoDescriptor);
 }
});

test('hosted editing entrypoints stay retired even for previously authenticated owners',t=>{
 for(const entry of ['access.php','index.php','publish.php']){
  for(const authenticated of [false,true]){
   const code=`register_shutdown_function(function(){echo "\\nHTTP ".http_response_code();});${authenticated?'$_SERVER["REMOTE_USER"]="owner";$_SERVER["HTTPS"]="on";':''} require ${JSON.stringify('editor/'+entry)};`;
   const result=spawnSync('php',['-r',code],{cwd:fileURLToPath(new URL('../',import.meta.url)),encoding:'utf8'});
   if(result.error?.code==='ENOENT'){t.skip('PHP is not installed');return;}
   assert.equal(result.status,0,result.stderr);
   assert.match(result.stdout,/Hosted editing is disabled\./);
   assert.match(result.stdout,/\nHTTP 410$/);
  }
 }
});
