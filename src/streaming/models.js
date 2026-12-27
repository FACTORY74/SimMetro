// Model factories create Three.js objects, so run them between frames. The
// simulation requests work by identity each frame and alone mounts results.
// A browser with no idle time still builds one item after a short timeout.
const waitMs=250;
function schedule(work){
 if(globalThis.requestIdleCallback&&globalThis.requestAnimationFrame)
  return requestAnimationFrame(()=>requestIdleCallback(work,{timeout:waitMs}));
 return setTimeout(()=>work({didTimeout:true,timeRemaining:()=>0}),waitMs);
}

export function createModelQueue({release,prepare,scheduleWork=schedule,now=()=>performance.now()}){
 const jobs=new Map();
 let preparing=0,generation=0,scheduled=false,lastBuild=0;
 async function prepareJob(job){
  preparing++;
  job.preparing=true;
  try{await prepare(job.result);}
  catch(error){console.warn('Model preparation failed, using normal first draw',error);}
  finally{
   preparing--;
   job.preparing=false;
   if(job.cancelled)release(job.result);
  }
 }
 function run(deadline){
  scheduled=false;
  const start=now();
  if(preparing>=2)return;
  let nearest=null;
  for(const job of jobs.values())if(!job.result&&(!nearest||job.distance<nearest.distance))nearest=job;
  if(!nearest)return;
  // Several short idle callbacks can arrive before a timeout fires.
  if(deadline.timeRemaining()<2&&!deadline.didTimeout&&start-lastBuild<waitMs)return;
  nearest.result=nearest.build();
  if(prepare)prepareJob(nearest);
  lastBuild=now();
 }
 return {
  begin(){generation++;},
  request(key,distance,build){
   let job=jobs.get(key);
   if(job?.result&&!job.preparing){
    jobs.delete(key);
    return job.result;
   }
   if(!job){
    if(!jobs.size)lastBuild=now();
    job={build};
    jobs.set(key,job);
   }
   job.generation=generation;
   job.distance=distance;
   return null;
  },
  finish(){
   for(const [key,job] of jobs){
    if(job.generation===generation)continue;
    jobs.delete(key);
    if(job.preparing)job.cancelled=true;
    else if(job.result)release(job.result);
   }
   if(preparing<2&&!scheduled&&[...jobs.values()].some(job=>!job.result)){
    scheduled=true;
    scheduleWork(run);
   }
  },
  get pending(){return jobs.size;}
 };
}
