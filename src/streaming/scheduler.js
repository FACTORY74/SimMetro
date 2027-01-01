// Spends a slice of each frame on queued main-thread work. The slice grows while
// frames arrive on time and halves when one is missed.
export function createFrameScheduler(sources,{now=()=>performance.now(),frame=1000/60,minBudget=1,maxBudget=8,maxSteps=24}={}){
 const ceiling=()=>Math.min(maxBudget,Math.max(minBudget,frame/2));
 let budget=Math.min(4,ceiling());
 return {
  get budget(){return budget;},
  // interval is the time since the previous frame, in milliseconds.
  run(interval){
   budget=interval>frame*1.3?Math.max(minBudget,budget/2):Math.min(ceiling(),budget+.25);
   const start=now();
   // The step limit also bounds the GPU uploads that follow in the next frame.
   let steps=0;
   for(const source of sources){
    while(steps<maxSteps&&(!steps||now()-start<budget)&&source.step())steps++;
   }
   return steps;
  },
  set frame(value){frame=value;budget=Math.min(budget,ceiling());}
 };
}

// The display's own frame time, so a 30 Hz screen is not treated as overloaded.
export async function measureFrameTime(frames=20,request=globalThis.requestAnimationFrame){
 // A hidden tab gets no animation frames; do not hold up loading for one.
 if(globalThis.document?.hidden)return 1000/60;
 const times=[];
 for(let i=0;i<=frames;i++)times.push(await new Promise(request));
 const intervals=times.slice(1).map((time,i)=>time-times[i]).sort((a,b)=>a-b);
 // A lower quartile ignores frames delayed by loading work.
 return Math.min(1000/30,Math.max(1000/360,intervals[Math.floor(intervals.length/4)]));
}
