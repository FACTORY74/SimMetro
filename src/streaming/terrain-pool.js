export function workerCount(device){
 if(device.deviceMemory<=2||device.hardwareConcurrency<=2)return 0;
 return device.maxTouchPoints>0||!(device.hardwareConcurrency>=6)||device.deviceMemory<=4?1:2;
}

// Only sample a small window ahead of the mount queue. One outstanding
// message per worker bounds memory even during fast flight and editor changes.
export function createTerrainPool(count,state,spawn=()=>new Worker(new URL('./terrain-worker.js',import.meta.url),{type:'module'})){
 const slots=[],jobs=new Map();
 function disable(){
  for(const slot of slots){
   clearTimeout(slot.timer);
   slot.worker.terminate();
  }
  slots.length=0;jobs.clear();
 }
 function dispatch(){
  for(const slot of slots){
   if(slot.job)continue;
   const job=Array.from(jobs.values()).find(j=>!j.started);
   if(!job)return;
   job.started=true;slot.job=job;
   try{
    const {roads,edits,airfield,quays}=state(),message={tile:job.tile};
    if(slot.roads!==roads)message.roads=roads;
    if(slot.revision!==edits.revision)message.edits=edits.serialize();
    if(slot.airfield!==airfield||slot.quays!==quays)message.structures={airfield,quays};
    slot.worker.postMessage(message);
    Object.assign(slot,{roads,airfield,quays,revision:edits.revision});
    slot.timer=setTimeout(disable,10000);
   }catch{disable();return;}
  }
 }
 try{
  for(let i=0;i<count;i++){
   const worker=spawn(),slot={worker};
   slots.push(slot);
   worker.onerror=worker.onmessageerror=disable;
   worker.onmessage=({data})=>{
    clearTimeout(slot.timer);
    // Invalidation drops the job from the map. A late reply can only
    // complete its original job, never a newer request for the same key.
    slot.job.grid=data;slot.job=null;dispatch();
   };
  }
 }catch{disable();}
 return {
  get count(){return slots.length;},
  invalidate(){jobs.clear();},
  prepare(queue,staged){
   if(!slots.length)return;
   const window=new Map();
   for(const {t} of queue){
    if(staged.has(t.key))continue;
    window.set(t.key,jobs.get(t.key)??{tile:t});
    if(window.size>=slots.length*3)break;
   }
   jobs.clear();
   for(const [key,job] of window)jobs.set(key,job);
   dispatch();
  },
  take(key){
   const grid=jobs.get(key)?.grid;
   if(grid)jobs.delete(key);
   return grid;
  }
 };
}
