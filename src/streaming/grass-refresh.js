function schedule(work){
 if(globalThis.requestIdleCallback&&globalThis.requestAnimationFrame)
  return requestAnimationFrame(()=>requestIdleCallback(work,{timeout:250}));
 return setTimeout(work,100);
}

export function createGrassRefreshQueue(tiles,update,scheduleWork=schedule){
 const pending=new Map();
 let scheduled=false;
 function run(){
  scheduled=false;
  const entry=pending.entries().next().value;
  if(!entry)return;
  const [key,{t,g}]=entry;
  pending.delete(key);
  if(tiles.get(key)?.g===g)update(t,g);
  if(pending.size&&!scheduled){scheduled=true;scheduleWork(run);}
 }
 return {
  request(t,g){
   pending.set(t.key,{t,g});
   if(!scheduled){scheduled=true;scheduleWork(run);}
  },
  cancel(key){pending.delete(key);}
 };
}
