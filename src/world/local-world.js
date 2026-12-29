export async function loadLocalWorld(endpoint='./api/alderney',{manifest=false}={}){
 let response;
 try{response=await fetch(manifest?`${endpoint}?manifest=1`:endpoint,{cache:'no-store'});}
 catch(error){throw Error(`Cannot reach the local world server: ${error.message}. Start it as described in README.`);}
 if(!response.ok){
  if(response.status===404&&endpoint==='./api/alderney')return null;
  if(response.status===404)throw Error('Local world server not found. Start it as described in README.');
  let detail;
  try{detail=(await response.json()).error;}catch{detail=null;}
  throw Error(`Cannot load the project world: ${detail||`HTTP ${response.status}`}`);
 }
 let result;
 try{result=await response.json();}catch{throw Error('The local world server returned invalid JSON.');}
 if(typeof result.revision!=='string'||!/^[a-f0-9]{64}$/.test(result.revision))throw Error('Invalid local world revision.');
 return result;
}

export async function loadEditableLocalWorld(revision,validWorld,endpoint='./api/alderney'){
 const loaded=await loadLocalWorld(endpoint);
 if(!loaded||loaded.revision!==revision)throw Error('The project changed elsewhere. Reload before editing.');
 if(!validWorld(loaded.world))throw Error('The project world is invalid.');
 return loaded.world;
}

export function createLocalDraft(key,getStorage=()=>localStorage){
 let previous=null,recordBase=null;
 const baseKey=`${key}:record-base`;
 function storage(){
  const store=getStorage();
  if(store.getItem(key)!==previous)throw Error('Another editor tab changed the recovery draft. Export your edits.');
  return store;
 }
 function saveSerialized(revision,world){
  if(typeof world!=='string')throw Error('Serialized world is required.');
  const raw=`{"revision":${JSON.stringify(revision)},"world":${world}}`;
  const store=storage();
  if(recordBase&&previous===null){store.removeItem(baseKey);recordBase=null;}
  store.setItem(key,raw);previous=raw;
  if(recordBase){store.removeItem(recordBase.key);recordBase=null;}
 }
 function saveRecordSnapshot(revision,base,records){
  const store=storage();
  if((recordBase&&recordBase.data!==base||!recordBase)&&previous!==null)return false;
  const existing=store.getItem(baseKey);
  if(existing!==base){
   if(previous!==null)throw Error('The recovery draft base changed in another tab.');
   store.setItem(baseKey,base);
  }
  recordBase={key:baseKey,data:base};
  const raw=`{"revision":${JSON.stringify(revision)},"recordBase":${JSON.stringify(baseKey)},"records":${records}}`;
  store.setItem(key,raw);previous=raw;
  return true;
 }
 return {
  load(validWorld=()=>true){
   const store=getStorage(),raw=store.getItem(key);
   if(raw===null){store.removeItem(baseKey);previous=null;recordBase=null;return null;}
   const draft=JSON.parse(raw);
   if(typeof draft.revision!=='string'||!/^[a-f0-9]{64}$/.test(draft.revision))throw Error('Invalid recovery draft.');
   let world=draft.world,base=null;
   if(draft.recordBase!==undefined){
    if(draft.recordBase!==baseKey||!Array.isArray(draft.records))throw Error('Invalid recovery draft.');
    const data=store.getItem(draft.recordBase);
    if(data===null)throw Error('Missing recovery draft base.');
    world={...JSON.parse(data),records:draft.records};base={key:draft.recordBase,data};
   }
   if(!world||!validWorld(world))throw Error('Invalid recovery draft.');
   previous=raw;
   recordBase=base;
   return {revision:draft.revision,world};
  },
  save(revision,world){
   saveSerialized(revision,JSON.stringify(world));
  },
  saveSerialized,
  saveRecordSnapshot,
  get hasRecordSnapshot(){return !!recordBase;},
  clear({retainRecordBase=false}={}){
   const store=storage();
   store.removeItem(key);previous=null;
   if(recordBase&&!retainRecordBase){store.removeItem(recordBase.key);recordBase=null;}
  }
 };
}

// World geometry and terrain stay unchanged while a vehicle is driven.
export function createRecordWorldSnapshot(world){
 if(!Array.isArray(world.records))throw Error('World records are required.');
 const base=JSON.stringify({...world,records:undefined}),prefix=base.slice(0,-1);
 const fromSerialized=records=>`${prefix}${prefix.length>1?',':''}"records":${records}}`;
 return {
  base,fromSerialized,
  serialize(records){
   if(!Array.isArray(records))throw Error('World records are required.');
   return fromSerialized(JSON.stringify(records));
  }
 };
}

export function createLocalSaveTransport(spawn=()=>new Worker(new URL('./local-world-save-worker.js',import.meta.url),{type:'module'}),base=globalThis.location?.href){
 let worker=null,request=null;
 function fail(error){
  worker?.terminate();worker=null;
  const pending=request;request=null;
  pending?.reject(error);
 }
 return (endpoint,options)=>new Promise((resolve,reject)=>{
  if(request){reject(Error('A world save is already in progress.'));return;}
  try{
   if(!worker){
    worker=spawn();
    worker.onerror=event=>{
     event.preventDefault?.();
     fail(Error(`World save worker failed: ${event.message||'unknown error'}`));
    };
    worker.onmessageerror=()=>fail(Error('World save worker returned an unreadable message.'));
    worker.onmessage=({data})=>{
     if(!request)return;
     const pending=request;request=null;
     if(typeof data?.error==='string')pending.reject(Error(data.error));
     else if(typeof data?.ok==='boolean'&&typeof data.status==='number'&&typeof data.body==='string')
      pending.resolve({ok:data.ok,status:data.status,json:async()=>JSON.parse(data.body)});
     else{request=pending;fail(Error('World save worker returned an invalid response.'));}
    };
   }
   request={resolve,reject};
   worker.postMessage({endpoint:new URL(endpoint,base).href,options});
  }catch(error){
   if(request)fail(error);else reject(error);
  }
 });
}

export function createLocalSaver(revision,onStatus,onRevision,endpoint='./api/alderney',draft,request=fetch){
 let pending=null,running=false,blocked=false,conflict=false,backupError=null,abandoned=false,retainRecordBase=false;
 function checkpoint(){
  try{
   if(pending===null)draft?.clear({retainRecordBase});
   else if(!pending.base||!draft?.saveRecordSnapshot?.(revision,pending.base,pending.records)){
    if(draft?.saveSerialized)draft.saveSerialized(revision,pending.world);
    else draft?.save(revision,JSON.parse(pending.world));
   }
   backupError=null;
  }catch(error){backupError=error.message;}
 }
 async function save(){
  if(running||blocked||pending===null)return;
  running=true;
  let snapshot=pending;
  onStatus(backupError?`Browser recovery unavailable: ${backupError} Saving project world…`:'Saving project world…',!!backupError);
  try{
   let response=await request(endpoint,{
    method:'PUT',headers:{'Content-Type':'application/json','X-SimMetro-Local':'1'},
    body:`{"revision":${JSON.stringify(revision)},"world":${snapshot.world}}`
   });
   let result=await response.json();
   if(!response.ok){
    conflict=response.status===409;
    throw Error(result.error||`HTTP ${response.status}`);
   }
   if(typeof result.revision!=='string'||!/^[a-f0-9]{64}$/.test(result.revision))throw Error('Invalid server revision');
   revision=result.revision;
   onRevision?.(revision);
   if(pending===snapshot)pending=null;
   checkpoint();
   if(pending===null)onStatus(backupError?`Saved to project file, but browser recovery cleanup failed: ${backupError}`:'Saved to project world file.',!!backupError);
  }catch(error){
   blocked=true;
   const recovery=backupError?'Browser recovery unavailable. Export your world before reloading.':
    draft?'Unsaved edits are backed up in this browser.':'Export your world before reloading.';
   onStatus(`Save failed: ${error.message}. ${recovery}`,true);
  }finally{
   running=false;
   if(pending!==null&&!blocked)save();
  }
 }
 function enqueuePending(snapshot){
  pending=snapshot;checkpoint();
  if(!conflict)blocked=false;
  if(blocked)onStatus(`Save blocked: the project changed elsewhere. ${backupError?'Browser recovery unavailable. Export now.':'Export your edits before resolving the conflict.'}`,true);
  save();
 }
 function enqueueSerialized(world){
  if(abandoned)return;
  if(typeof world!=='string')throw Error('Serialized world is required.');
  retainRecordBase=false;
  enqueuePending({world});
 }
 return {
  enqueue(world){if(!abandoned)enqueueSerialized(JSON.stringify(world));},
  enqueueRecordSnapshot(snapshot,records){
   if(abandoned)return;
   if(typeof snapshot?.base!=='string'||typeof snapshot.fromSerialized!=='function'||!Array.isArray(records))throw Error('Invalid record snapshot.');
   const serialized=JSON.stringify(records);
   retainRecordBase=true;
   enqueuePending({world:snapshot.fromSerialized(serialized),base:snapshot.base,records:serialized});
  },
  finishRecordSnapshots(){
   retainRecordBase=false;
   if(pending===null&&draft?.hasRecordSnapshot){
    checkpoint();
    if(backupError)onStatus(`Browser recovery cleanup failed: ${backupError}`,true);
   }
  },
  retry(){
   if(abandoned)return;
   blocked=false;checkpoint();
   if(pending===null)onStatus(backupError?`Browser recovery unavailable: ${backupError}`:'Saved to project world file.',!!backupError);
   else save();
  },
  canAbandon(){return blocked&&pending!==null;},
  abandon(){
   if(running||!blocked||pending===null)throw Error('The save status changed. Check the project before continuing.');
   draft?.clear();
   // Unload handlers can flush transforms and vehicle positions during reload.
   abandoned=true;
   pending=null;
  },
  isDirty(){return running||pending!==null;}
 };
}
