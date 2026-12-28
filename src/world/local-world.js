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
 let previous=null;
 function storage(){
  const store=getStorage();
  if(store.getItem(key)!==previous)throw Error('Another editor tab changed the recovery draft. Export your edits.');
  return store;
 }
 return {
  load(validWorld=()=>true){
   const raw=getStorage().getItem(key);
   if(raw===null)return null;
   const draft=JSON.parse(raw);
   if(typeof draft.revision!=='string'||!/^[a-f0-9]{64}$/.test(draft.revision)||!draft.world||!validWorld(draft.world))throw Error('Invalid recovery draft.');
   previous=raw;
   return draft;
  },
  save(revision,world){
   const raw=JSON.stringify({revision,world});
   storage().setItem(key,raw);previous=raw;
  },
  clear(){storage().removeItem(key);previous=null;}
 };
}

export function createLocalSaver(revision,onStatus,onRevision,endpoint='./api/alderney',draft){
 let pending=null,running=false,blocked=false,conflict=false,backupError=null,abandoned=false;
 function checkpoint(){
  try{
   if(pending===null)draft?.clear();
   else draft?.save(revision,JSON.parse(pending));
   backupError=null;
  }catch(error){backupError=error.message;}
 }
 async function save(){
  if(running||blocked||pending===null)return;
  running=true;
  let snapshot=pending;
  onStatus(backupError?`Browser recovery unavailable: ${backupError} Saving project world…`:'Saving project world…',!!backupError);
  try{
   let response=await fetch(endpoint,{
    method:'PUT',headers:{'Content-Type':'application/json','X-SimMetro-Local':'1'},
    body:JSON.stringify({revision,world:JSON.parse(snapshot)})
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
 return {
  enqueue(world){
   if(abandoned)return;
   pending=JSON.stringify(world);checkpoint();
   if(!conflict)blocked=false;
   if(blocked)onStatus(`Save blocked: the project changed elsewhere. ${backupError?'Browser recovery unavailable. Export now.':'Export your edits before resolving the conflict.'}`,true);
   save();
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
