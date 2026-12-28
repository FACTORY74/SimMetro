// Model factories create Three.js objects on the main thread, so the frame
// scheduler builds them one step at a time. The simulation requests work by
// identity each frame and alone mounts results.
export function createModelQueue({release}){
 const jobs=new Map();
 let generation=0,waiting=0;
 return {
  begin(){generation++;},
  // Lower priority values are built first.
  request(key,priority,build){
   let job=jobs.get(key);
   if(job?.result){
    jobs.delete(key);
    return job.result;
   }
   if(!job){
    job={build};
    jobs.set(key,job);
    waiting++;
   }
   job.generation=generation;
   job.priority=priority;
   return null;
  },
  finish(){
   for(const [key,job] of jobs){
    if(job.generation===generation)continue;
    jobs.delete(key);
    if(job.result)release(job.result);
    else waiting--;
   }
  },
  step(){
   if(!waiting)return false;
   let next=null;
   for(const job of jobs.values())if(!job.result&&(!next||job.priority<next.priority))next=job;
   next.result=next.build();
   waiting--;
   return true;
  },
  get pending(){return jobs.size;}
 };
}
