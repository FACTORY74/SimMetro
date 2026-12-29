import test from 'node:test';
import assert from 'node:assert/strict';
import {copyFile,mkdir,mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createLocalServer} from '../scripts/local-server.js';
import {createLocalSaver,createLocalDraft,createRecordWorldSnapshot,createLocalSaveTransport,loadEditableLocalWorld,loadLocalWorld} from '../src/world/local-world.js';
import {objectChunkKey} from '../src/world/object-chunks.js';

test('local server saves validated worlds, protects against conflicts, and reloads from disk',async()=>{
 let dir=await mkdtemp(path.join(os.tmpdir(),'simmetro-test-'));
 let file=path.join(dir,'alderney-world.json'),original=await readFile(new URL('../alderney-world.json',import.meta.url));
 let chunkSource=new URL('../alderney-world-chunks/',import.meta.url),chunkDir=path.join(dir,'alderney-world-chunks');
 await mkdir(chunkDir);
 let originalChunks=new Map();
 for(const name of await readdir(chunkSource)){
  const contents=await readFile(new URL(name,chunkSource));
  originalChunks.set(name,contents);
  await copyFile(new URL(name,chunkSource),path.join(chunkDir,name));
 }
 await writeFile(file,original);
 let server=createLocalServer(file);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let base=`http://127.0.0.1:${server.address().port}`,headers={'Content-Type':'application/json','X-SimMetro-Local':'1','Origin':base};
 const get=()=>fetch(`${base}/api/alderney`).then(r=>r.json());
 const put=(revision,world,extra={})=>fetch(`${base}/api/alderney`,{method:'PUT',headers:{...headers,...extra},body:JSON.stringify({revision,world})});
 try{
  for(const entry of ['/','/index.html']){
   const html=await (await fetch(base+entry)).text();
   assert.match(html,/<body data-world-mode="local"/);
   assert.doesNotMatch(html,/Owner sign-in/);
  }
  let first=await get();
  assert.ok(first.world.records.length>100);
  const manifest=await loadLocalWorld(`${base}/api/alderney`,{manifest:true});
  assert.equal(manifest.revision,first.revision);
  assert.deepEqual(manifest.world.records,[]);
  assert.deepEqual(manifest.world.features,[]);
  const key=manifest.world.objectChunks[0],filename=manifest.world.objectChunkFiles[key];
  const chunk=await fetch(`${base}/api/alderney/chunks/${filename}`).then(response=>response.json());
  assert.ok(chunk.records.length+chunk.features.length>0);
  assert.equal((await fetch(`${base}/api/alderney/chunks/not-a-chunk`)).status,400);
  let changed=structuredClone(first.world);
  // Keep both edits valid regardless of which furnished building sorts first.
  const supports=new Set(changed.records.map(r=>r.supportId));
  const moved=changed.records.find(r=>r.supportId===undefined&&!supports.has(r.id));
  moved.x+=1;
  changed.removedTrees=['tree:80:2','tree:-80:3'];
  changed.quays=[{id:'test-quay',name:'Test quay',elevation:1.2,dredgeDepth:4,dredgeWidth:12,
   points:[{x:2000,z:0},{x:2020,z:0},{x:2020,z:20},{x:2000,z:20}],edgeEffects:['none','dredge','dredge','blend']}];
  const people=[
   {id:'test-walker',kind:'person',x:100,z:-770,yaw:.6,seed:1,person:{height:1.6,gender:'female',pose:'walk',walkDistance:4,walkSpeed:.9}},
   {id:'test-sitter',kind:'person',x:102,z:-770,yaw:0,seed:2,person:{height:1.9,gender:'male',pose:'sit',seatHeight:.45}}
  ];
  const ferrari={id:'test-f40',kind:'f40',seed:4,x:1070.12367,z:-1302.30038,yaw:-1.06531};
  const container={id:'test-container',kind:'iso-container',seed:5,x:1040,z:-1300,yaw:0,doorsOpen:true};
  changed.records.push(ferrari,container,...people);
  const expectedPeople=changed.records.filter(r=>r.kind==='person').map(r=>({...r,tileKey:Math.floor(r.x/64)+','+Math.floor(r.z/64)}));
  assert.equal((await put(first.revision,changed,{Origin:'http://evil.example'})).status,403);
  assert.equal((await put(first.revision,{version:3})).status,400);
  assert.equal((await get()).revision,first.revision);
  let saved=await put(first.revision,changed);
  assert.equal(saved.status,200);
  let revision=(await saved.json()).revision;
  assert.equal((await get()).world.records.find(record=>record.id===moved.id).x,moved.x);
  assert.deepEqual((await get()).world.removedTrees,changed.removedTrees);
  const savedManifest=JSON.parse(await readFile(file,'utf8'));
  assert.deepEqual(savedManifest.removedTrees,changed.removedTrees);
  assert.deepEqual((await get()).world.quays,changed.quays);
  assert.deepEqual(savedManifest.quays,changed.quays);
  assert.deepEqual((await get()).world.records.filter(r=>r.kind==='person'),expectedPeople);
  assert.equal(Object.hasOwn(savedManifest,'records'),false);
  const savedKey=objectChunkKey(changed.records.find(r=>r.id==='test-walker'));
  const savedChunk=JSON.parse(await readFile(path.join(dir,'alderney-world-chunks',savedManifest.objectChunkFiles[savedKey]),'utf8'));
  assert.deepEqual(savedChunk.records.filter(r=>people.some(person=>person.id===r.id)),expectedPeople.filter(record=>people.some(person=>person.id===record.id)));
  assert.deepEqual((await get()).world.records.find(r=>r.id===ferrari.id),{...ferrari,x:1070.124,z:-1302.3,yaw:-1.065,tileKey:'16,-21'});
  assert.deepEqual((await get()).world.records.find(r=>r.id===container.id),{...container,tileKey:'16,-21'});
  const invalidPerson=structuredClone(changed);invalidPerson.records.at(-1).person.height=-1;
  assert.equal((await put(revision,invalidPerson)).status,400);
  assert.deepEqual((await get()).world.records.filter(r=>r.kind==='person'),expectedPeople);
  const invalidQuay=structuredClone(changed);invalidQuay.quays[0].edgeEffects=[];
  assert.equal((await put(revision,invalidQuay)).status,400);
  assert.deepEqual((await get()).world.quays,changed.quays);
  assert.equal((await put(first.revision,changed)).status,200);
  let stale=structuredClone(changed);stale.records.find(r=>r.id===moved.id).x+=1;
  assert.equal((await put(first.revision,stale)).status,409);
  assert.equal((await get()).revision,revision);
  const driving=await get(),records=structuredClone(driving.world.records);
  records.find(r=>r.id===ferrari.id).x+=2;
  const snapshot=createRecordWorldSnapshot(driving.world);
  const vehicleSave=await fetch(`${base}/api/alderney`,{method:'PUT',headers,
   body:`{"revision":${JSON.stringify(driving.revision)},"world":${snapshot.serialize(records)}}`});
  assert.equal(vehicleSave.status,200);
  const driven=await get();
  assert.equal(driven.world.records.find(r=>r.id===ferrari.id).x,1072.124);
  assert.deepEqual(driven.world.terrainEdits,driving.world.terrainEdits);
  assert.equal((await fetch(`${base}/import/car_001.glb`)).status,404);
  assert.equal((await fetch(`${base}/import/%2e%2e%2falderney-world.json`)).status,404);
  await writeFile(file,original);
  for(const [name,contents] of originalChunks)await writeFile(path.join(chunkDir,name),contents);
  assert.equal((await put((await vehicleSave.json()).revision,stale)).status,409);
  assert.equal((await get()).revision,first.revision);
  let denied=await fetch(`${base}/src/%2e%2e%2feditor%2fstorage.php`);
  assert.equal(denied.status,403);
 }finally{
  await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
  await rm(dir,{recursive:true,force:true});
 }
});

test('switching from streamed exploration to editing rejects a changed or invalid project',async()=>{
 const original=globalThis.fetch,revision='a'.repeat(64),world={records:[{id:'one'}],features:[]};
 try{
  globalThis.fetch=async()=>Response.json({revision,world});
  assert.deepEqual(await loadEditableLocalWorld(revision,value=>value.records.length===1),world);
  await assert.rejects(loadEditableLocalWorld('b'.repeat(64),()=>true),/changed elsewhere/);
  await assert.rejects(loadEditableLocalWorld(revision,()=>false),/invalid/);
 }finally{globalThis.fetch=original;}
});

test('save worker forwards responses and restarts after a worker failure',async()=>{
 const workers=[];
 const transport=createLocalSaveTransport(()=>{
  const worker={postMessage(message){this.message=message;},terminate(){this.terminated=true;}};
  workers.push(worker);return worker;
 },'http://127.0.0.1:8001/editor/');
 const first=transport('./test',{method:'PUT',body:'world'});
 assert.deepEqual(workers[0].message,{endpoint:'http://127.0.0.1:8001/editor/test',options:{method:'PUT',body:'world'}});
 await assert.rejects(transport('/test',{}),/already in progress/);
 workers[0].onmessage({data:{ok:false,status:409,body:'{"error":"conflict"}'}});
 const response=await first;
 assert.equal(response.status,409);
 assert.deepEqual(await response.json(),{error:'conflict'});
 const failed=transport('/test',{});
 workers[0].onerror({message:'worker stopped',preventDefault(){}});
 await assert.rejects(failed,/worker stopped/);
 assert.equal(workers[0].terminated,true);
 const retry=transport('/test',{});
 assert.equal(workers.length,2);
 workers[1].onmessage({data:{ok:true,status:200,body:'{"revision":"next"}'}});
 assert.deepEqual(await (await retry).json(),{revision:'next'});
});

test('local autosave serializes edits, retains failures, and retries the latest snapshot',async()=>{
 let original=globalThis.fetch,calls=[],resolveFirst,status=[],revisions=[];
 let first=new Promise(resolve=>{resolveFirst=resolve;});
 globalThis.fetch=async(url,options)=>{
  let body=JSON.parse(options.body);calls.push(body);
  if(calls.length===1)return first;
  if(calls.length===2)return Response.json({error:'offline'},{status:503});
  return Response.json({revision:'c'.repeat(64)});
 };
 let saver=createLocalSaver('a'.repeat(64),(message,failed)=>status.push({message,failed}),revision=>revisions.push(revision));
 try{
  saver.enqueue({n:1});saver.enqueue({n:2});
  assert.equal(calls.length,1);
  resolveFirst(Response.json({revision:'b'.repeat(64)}));
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(calls.length,2);
  assert.deepEqual(calls[1],{revision:'b'.repeat(64),world:{n:2}});
  assert.equal(saver.isDirty(),true);
  assert.equal(status.at(-1).failed,true);
  assert.deepEqual(revisions,['b'.repeat(64)]);
  saver.enqueue({n:3});
  assert.equal(calls.length,3);
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.deepEqual(calls[2],{revision:'b'.repeat(64),world:{n:3}});
  assert.equal(saver.isDirty(),false);
  assert.equal(status.at(-1).failed,false);
  assert.deepEqual(revisions,['b'.repeat(64),'c'.repeat(64)]);
 }finally{globalThis.fetch=original;}
});

function memoryStorage(){
 const values=new Map();
 return {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
}

test('record snapshots retain the rest of the world while vehicle positions change',()=>{
 const world={version:3,terrainEdits:[[2,-4,12]],features:[{id:'one'}],records:[{id:'car',x:1,z:2}]};
 const snapshot=createRecordWorldSnapshot(world),moved=[{id:'car',x:3,z:-5}];
 assert.deepEqual(JSON.parse(snapshot.serialize(moved)),{...world,records:moved});
 assert.deepEqual(JSON.parse(snapshot.serialize([])),{...world,records:[]});
 assert.throws(()=>createRecordWorldSnapshot({}),/records/);
});

test('serialized vehicle saves retain the latest recovery draft across an in-flight save',async()=>{
 const original=globalThis.fetch,requests=[],storage=memoryStorage();
 globalThis.fetch=(url,options)=>new Promise(resolve=>requests.push({body:JSON.parse(options.body),resolve}));
 const draft=createLocalDraft('draft',()=>storage),saver=createLocalSaver('a'.repeat(64),()=>{},null,'/test',draft);
 const snapshot=createRecordWorldSnapshot({terrainEdits:[[0,2,4]],records:[]});
 const first={id:'car',x:1},second={id:'car',x:2};
 try{
  saver.enqueueRecordSnapshot(snapshot,[first]);
  saver.enqueueRecordSnapshot(snapshot,[second]);
  assert.deepEqual(requests[0].body.world.records,[first]);
  assert.deepEqual(draft.load().world.records,[second]);
  assert.ok(storage.getItem('draft:record-base'));
  requests[0].resolve(Response.json({revision:'b'.repeat(64)}));
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.deepEqual(requests[1].body,{revision:'b'.repeat(64),world:{terrainEdits:[[0,2,4]],records:[second]}});
  requests[1].resolve(Response.json({error:'offline'},{status:503}));
  await new Promise(resolve=>setTimeout(resolve,0));
  const recoveredDraft=createLocalDraft('draft',()=>storage),recovered=recoveredDraft.load();
  assert.deepEqual(recovered,requests[1].body);
  const resumed=createLocalSaver(recovered.revision,()=>{},null,'/test',recoveredDraft);
  resumed.enqueueRecordSnapshot(createRecordWorldSnapshot(recovered.world),recovered.world.records);
  requests[2].resolve(Response.json({revision:'c'.repeat(64)}));
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(storage.getItem('draft'),null);
  assert.ok(storage.getItem('draft:record-base'));
  resumed.finishRecordSnapshots();
  assert.equal(storage.getItem('draft:record-base'),null);
 }finally{globalThis.fetch=original;}
});

test('successive vehicle saves reuse and then release their recovery base',async()=>{
 const original=globalThis.fetch,requests=[],storage=memoryStorage(),writes=[];
 const set=storage.setItem;
 storage.setItem=(key,value)=>{writes.push(key);set(key,value);};
 globalThis.fetch=(url,options)=>new Promise(resolve=>requests.push({body:JSON.parse(options.body),resolve}));
 const draft=createLocalDraft('draft',()=>storage),saver=createLocalSaver('a'.repeat(64),()=>{},null,'/test',draft);
 const snapshot=createRecordWorldSnapshot({terrainEdits:[[2,4,8]],records:[]});
 try{
  saver.enqueueRecordSnapshot(snapshot,[{id:'car',x:1}]);
  requests[0].resolve(Response.json({revision:'b'.repeat(64)}));
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(storage.getItem('draft'),null);
  assert.ok(storage.getItem('draft:record-base'));
  saver.enqueueRecordSnapshot(snapshot,[{id:'car',x:2}]);
  assert.equal(writes.filter(key=>key==='draft:record-base').length,1);
  saver.finishRecordSnapshots();
  requests[1].resolve(Response.json({revision:'c'.repeat(64)}));
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(storage.getItem('draft'),null);
  assert.equal(storage.getItem('draft:record-base'),null);
 }finally{globalThis.fetch=original;}
});

test('record recovery detects missing bases and conflicting tabs',()=>{
 const storage=memoryStorage(),first=createLocalDraft('draft',()=>storage);
 const snapshot=createRecordWorldSnapshot({terrainEdits:[[2,4,8]],records:[]});
 first.saveRecordSnapshot('a'.repeat(64),snapshot.base,JSON.stringify([{id:'car',x:1}]));
 const second=createLocalDraft('draft',()=>storage);
 assert.equal(second.load().world.records[0].x,1);
 first.saveRecordSnapshot('a'.repeat(64),snapshot.base,JSON.stringify([{id:'car',x:2}]));
 assert.throws(()=>second.saveRecordSnapshot('a'.repeat(64),snapshot.base,'[]'),/Another editor tab/);
 storage.removeItem('draft:record-base');
 assert.throws(()=>createLocalDraft('draft',()=>storage).load(),/Missing recovery draft base/);
});

test('rapid edits survive a failed save and reload with the last acknowledged revision',async()=>{
 const original=globalThis.fetch,requests=[],storage=memoryStorage();
 globalThis.fetch=(url,options)=>new Promise(resolve=>requests.push({body:JSON.parse(options.body),resolve}));
 const draft=createLocalDraft('draft',()=>storage),saver=createLocalSaver('a'.repeat(64),()=>{},null,'/test',draft);
 const settle=()=>new Promise(resolve=>setTimeout(resolve,0));
 try{
  saver.enqueue({records:[{id:'one'}]});
  saver.enqueue({records:[{id:'one'},{id:'two'}]});
  const latest={records:[{id:'one',x:12},{id:'two'},{id:'three'}]};
  saver.enqueue(latest);
  assert.equal(requests.length,1);
  assert.deepEqual(JSON.parse(storage.getItem('draft')).world,latest);
  requests[0].resolve(Response.json({revision:'b'.repeat(64)}));
  await settle();
  assert.deepEqual(requests[1].body,{revision:'b'.repeat(64),world:latest});
  assert.deepEqual(JSON.parse(storage.getItem('draft')),{revision:'b'.repeat(64),world:latest});
  requests[1].resolve(Response.json({error:'offline'},{status:503}));
  await settle();
  assert.equal(saver.isDirty(),true);
  const recoveredDraft=createLocalDraft('draft',()=>storage),recovered=recoveredDraft.load();
  const resumed=createLocalSaver(recovered.revision,()=>{},null,'/test',recoveredDraft);
  resumed.enqueue(recovered.world);
  assert.deepEqual(requests[2].body,{revision:'b'.repeat(64),world:latest});
  requests[2].resolve(Response.json({revision:'c'.repeat(64)}));
  await settle();
  assert.equal(resumed.isDirty(),false);
  assert.equal(storage.getItem('draft'),null);
 }finally{globalThis.fetch=original;}
});

test('revision conflicts retain every subsequent edit without silently retrying an overwrite',async()=>{
 const original=globalThis.fetch,storage=memoryStorage(),status=[];
 let calls=0;
 globalThis.fetch=async()=>{calls++;return Response.json({error:'Project changed elsewhere'},{status:409});};
 const draft=createLocalDraft('draft',()=>storage);
 const saver=createLocalSaver('a'.repeat(64),(message,failed)=>status.push({message,failed}),null,'/test',draft);
 try{
  saver.enqueue({n:1});
  await new Promise(resolve=>setTimeout(resolve,0));
  saver.enqueue({n:2});
  assert.equal(calls,1);
  assert.deepEqual(JSON.parse(storage.getItem('draft')),{revision:'a'.repeat(64),world:{n:2}});
  assert.equal(saver.isDirty(),true);
  assert.equal(status.at(-1).failed,true);
  assert.match(status.at(-1).message,/conflict/i);
 }finally{globalThis.fetch=original;}
});

test('abandoning a blocked save removes recovery and prevents unload from recreating it',async()=>{
 const original=globalThis.fetch,storage=memoryStorage(),draft=createLocalDraft('draft',()=>storage);
 let calls=0;
 globalThis.fetch=async()=>{calls++;return Response.json({error:'Conflict'},{status:409});};
 const saver=createLocalSaver('a'.repeat(64),()=>{},null,'/test',draft);
 try{
  saver.enqueue({n:1});
  assert.equal(saver.canAbandon(),false);
  assert.throws(()=>saver.abandon(),/save status changed/);
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(saver.canAbandon(),true);
  assert.ok(storage.getItem('draft'));
  saver.abandon();
  saver.enqueue({n:2});
  saver.retry();
  assert.equal(saver.isDirty(),false);
  assert.equal(saver.canAbandon(),false);
  assert.equal(storage.getItem('draft'),null);
  assert.equal(calls,1);
 }finally{globalThis.fetch=original;}
});

test('abandon refuses to clear a newer recovery draft from another tab',async()=>{
 const original=globalThis.fetch,storage=memoryStorage(),draft=createLocalDraft('draft',()=>storage);
 globalThis.fetch=async()=>Response.json({error:'Conflict'},{status:409});
 const saver=createLocalSaver('a'.repeat(64),()=>{},null,'/test',draft);
 try{
  saver.enqueue({n:1});
  await new Promise(resolve=>setTimeout(resolve,0));
  const other=createLocalDraft('draft',()=>storage);
  other.load();
  other.save('b'.repeat(64),{n:2});
  assert.throws(()=>saver.abandon(),/Another editor tab/);
  assert.equal(saver.isDirty(),true);
  assert.deepEqual(other.load().world,{n:2});
 }finally{globalThis.fetch=original;}
});

test('storage failures warn explicitly and manual retry backs up and saves the retained edits',async()=>{
 const original=globalThis.fetch,storage=memoryStorage(),status=[],write=storage.setItem;
 let calls=0;
 storage.setItem=()=>{throw Error('quota exceeded');};
 globalThis.fetch=async()=>++calls===1?Response.json({error:'offline'},{status:503}):Response.json({revision:'b'.repeat(64)});
 const draft=createLocalDraft('draft',()=>storage);
 const saver=createLocalSaver('a'.repeat(64),(message,failed)=>status.push({message,failed}),null,'/test',draft);
 try{
  saver.enqueue({n:1});
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(saver.isDirty(),true);
  assert.match(status.at(-1).message,/Browser recovery unavailable.*Export/);
  assert.equal(status.at(-1).failed,true);
  storage.setItem=write;
  saver.retry();
  assert.deepEqual(JSON.parse(storage.getItem('draft')).world,{n:1});
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(saver.isDirty(),false);
  assert.equal(status.at(-1).failed,false);
  assert.equal(storage.getItem('draft'),null);
 }finally{globalThis.fetch=original;}
});

test('acknowledgements cannot erase another tab’s newer draft or an invalid recovery copy',()=>{
 const storage=memoryStorage(),first=createLocalDraft('draft',()=>storage);
 first.save('a'.repeat(64),{n:1});
 const second=createLocalDraft('draft',()=>storage);
 second.load();
 first.save('a'.repeat(64),{n:2});
 assert.throws(()=>second.clear(),/Another editor tab/);
 assert.deepEqual(JSON.parse(storage.getItem('draft')).world,{n:2});
 const invalid=createLocalDraft('draft',()=>storage);
 assert.throws(()=>invalid.load(()=>false),/Invalid recovery/);
 assert.throws(()=>invalid.save('b'.repeat(64),{n:3}),/Another editor tab/);
 assert.deepEqual(JSON.parse(storage.getItem('draft')).world,{n:2});
});
