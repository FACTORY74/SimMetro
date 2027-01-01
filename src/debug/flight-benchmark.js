// A fixed westbound route over St Anne, driven by the wall clock.
export const flightRoute={name:'St Anne town',start:{x:-200,y:120,z:-25},waypoints:[-824,-1400],yaw:Math.PI/2,pitch:-.2,speed:65};

const SETTLED_MS=1000,TIMEOUT_MS=120000;

function summarise(intervals){
 const sorted=[...intervals].sort((a,b)=>a-b),total=sorted.reduce((sum,ms)=>sum+ms,0);
 const at=share=>+(sorted[Math.floor(share*(sorted.length-1))]??0).toFixed(1);
 return {frames:sorted.length,fps:total?+(sorted.length*1000/total).toFixed(1):0,
  p50:at(.5),p95:at(.95),p99:at(.99),max:at(1),
  over10:sorted.filter(ms=>ms>10).length,over16_7:sorted.filter(ms=>ms>1000/60).length,
  over25:sorted.filter(ms=>ms>25).length,over50:sorted.filter(ms=>ms>50).length};
}

export function createFlightBenchmark(route=flightRoute){
 const {start,waypoints,yaw,pitch,speed}=route,end=waypoints.at(-1);
 const flight=[],arrival=[],passed=[];
 let phase='load',phaseStart=null,last=null,quietSince=null,x=start.x,loadSeconds=null,loadTimedOut=false,report=null;
 return {
  yaw,pitch,
  // Call once per frame with the number of outstanding streaming jobs.
  // Returns where the camera belongs; report is set when the run ends.
  step(now,pending,sample){
   phaseStart??=now;
   const interval=last===null?0:now-last;last=now;
   quietSince=pending?null:quietSince??now;
   const settled=quietSince!==null&&now-quietSince>=SETTLED_MS;
   const timedOut=now-phaseStart>TIMEOUT_MS;
   if(phase==='load'&&(settled||timedOut)){
    loadSeconds=+((now-phaseStart)/1000).toFixed(1);
    loadTimedOut=timedOut&&!settled;
    phase='fly';phaseStart=now;
   }else if(phase==='fly'){
    flight.push(interval);
    x=Math.max(end,start.x-speed*(now-phaseStart)/1000);
    while(passed.length<waypoints.length&&x<=waypoints[passed.length])passed.push({x:waypoints[passed.length],pending,...sample?.()});
    if(x===end){phase='arrive';phaseStart=now;quietSince=null;}
   }else if(phase==='arrive'){
    arrival.push(interval);
    if(settled||timedOut){
     phase='done';
     report={route:route.name,loadSeconds,loadTimedOut,waypoints:passed,fullDetailSeconds:settled?+((quietSince-phaseStart)/1000).toFixed(1):null,
      flight:summarise(flight),arrival:summarise(arrival)};
    }
   }
   return {x,y:start.y,z:start.z};
  },
  get phase(){return phase;},
  get report(){return report;}
 };
}
