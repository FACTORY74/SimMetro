import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {loadSharedWorld} from '../src/world/shared-world.js';
import {validIslandWorld} from '../src/world/alderney-world.js';
import {compileRoads} from '../src/world/road-vectors.js';

test('captured world is valid and can be loaded as the published world',async()=>{
 let text=await readFile(new URL('../alderney-world.json',import.meta.url),'utf8'),original=globalThis.fetch;
 globalThis.fetch=async (url,options)=>{
  assert.equal(url,'./alderney-world.json');assert.equal(options.cache,'no-cache');
  return new Response(text);
 };
 try{
  let {world,revision}=await loadSharedWorld();
  assert.equal(world.version,3);
  assert.ok(validIslandWorld(world));
  assert.ok(compileRoads(world.points,world.ways).length>0);
  assert.equal(revision,createHash('sha256').update(text).digest('hex'));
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
