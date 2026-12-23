// Model factories create Three.js objects, so run them between frames. The
// simulation requests work by identity each frame and alone mounts results.
// A browser with no idle time still builds one item after a short timeout.
function schedule(work){
 if(globalThis.requestIdleCallback)return requestIdleCallback(work,{timeout:80});
 return setTimeout(()=>work({didTimeout:true,timeRemaining:()=>0}),0);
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
  const waiting=[...jobs.values()].filter(job=>!job.result).sort((a,b)=>a.distance-b.distance);
  let built=0;
  for(const job of waiting){
   if(preparing>=2||built>=2||now()-start>=2)break;
   // Several short idle callbacks can arrive before a timeout fires. Keep
   // the original wait limit even when the browser repeatedly reschedules.
   if(deadline.timeRemaining()<2&&(built||(!deadline.didTimeout&&start-lastBuild<80)))break;
   job.result=job.build();
   if(prepare)prepareJob(job);
   lastBuild=now();
   built++;
  }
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
