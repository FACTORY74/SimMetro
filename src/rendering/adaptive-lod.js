export function createAdaptiveLod(){
 let detail=1.65,start=null,frames=0,goodWindows=0;
 return {
  get detail(){return detail;},
  update(now,active){
   if(!active){start=null;frames=0;goodWindows=0;return false;}
   if(start===null){start=now;return false;}
   frames++;
   let elapsed=now-start;
   if(elapsed<5000)return false;
   let fps=frames*1000/elapsed,previous=detail;
   if(fps<55){detail=Math.max(.9,Math.round((detail-.15)*100)/100);goodWindows=0;}
   else if(fps>=59){if(++goodWindows>=3){detail=Math.min(1.65,Math.round((detail+.15)*100)/100);goodWindows=0;}}
   else goodWindows=0;
   start=now;frames=0;
   return detail!==previous;
  }
 };
}
