export function createAdaptiveLod(mobile=false,{refresh=60}={}){
 const slow=refresh*55/60,fast=refresh-1;
 let detail=mobile?1.2:1.65,start=null,frames=0,goodWindows=0;
 return {
  get detail(){return detail;},
  get hedgeRange(){return 65+Math.round((detail-.9)*140);},
  get resolutionScale(){return Math.min(1,.75+(detail-.9)*.5);},
  update(now,active,streaming=false){
   if(!active){start=null;frames=0;goodWindows=0;return false;}
   if(start===null){start=now;return false;}
   frames++;
   let elapsed=now-start;
   if(elapsed<5000)return false;
   let fps=frames*1000/elapsed,previous=detail;
   if(fps<slow){detail=Math.max(.9,Math.round((detail-.15)*100)/100);goodWindows=0;}
   else if(fps>=fast&&!streaming){if(++goodWindows>=3){detail=Math.min(1.65,Math.round((detail+.15)*100)/100);goodWindows=0;}}
   else goodWindows=0;
   start=now;frames=0;
   return detail!==previous;
  }
 };
}
