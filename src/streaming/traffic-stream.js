import {createTrafficSimulation} from '../world/traffic.js';
import {trafficJourneyTrace,trafficDebugTrace} from '../world/traffic-trace.js';
import {wrappedAngle} from '../world/driving.js';

const step=1/30;

export function createJourneySelector(){
 let selected=null,previous=null,nextChange=0;
 return {
  update(vehicles,now,preferred=vehicles){
   if(!vehicles.length){selected=null;return null;}
   if(now<nextChange)return vehicles.some(vehicle=>vehicle.id===selected)?selected:null;
   const choices=preferred.length&&!(preferred.length===1&&preferred[0].id===previous&&vehicles.length>1)?preferred:vehicles;
   const index=choices.findIndex(vehicle=>vehicle.id===previous);
   selected=choices[(index+1)%choices.length].id;previous=selected;
   nextChange=now+1000;
   return selected;
  },
  reset(){selected=null;previous=null;nextChange=0;}
 };
}

// Run a few ticks ahead, sending poses in stable vehicle order, never the
// graph, journey state, junction reservations or Three.js objects.
export function trafficFrames(simulation,count){
 const frames=[];
 for(let i=0;i<count;i++){
  const vehicles=simulation.update(step);
  const frame=new Float64Array(vehicles.length*4);
  for(const [j,v] of vehicles.entries()){
   frame[j*4]=v.x;frame[j*4+1]=v.z;frame[j*4+2]=v.yaw;frame[j*4+3]=v.parked?(v.visibleParked?2:0):1;
  }
  frames.push(frame);
 }
 return frames;
}

export function createTrafficStream(points,ways,options,spawn=()=>new Worker(
 new URL('./traffic-worker.js',import.meta.url),{type:'module'})){
 let worker,local,timer,pending=false,elapsed=0,vehicles=[],ready=false,selected=null,route=null,debug=null;
 const frames=[];
 function stop(){
  clearTimeout(timer);
  worker?.terminate();
  worker=null;
 }
 function fallback(){
  // Module workers may be unavailable or blocked. Recreate the same seeded
  // fleet so its ids and cached models still match after a worker failure.
  stop();
  local=createTrafficSimulation(points,ways,options);
  vehicles=local.vehicles;
  ready=true;
  frames.length=0;
 }
 function request(message){
  pending=true;
  timer=setTimeout(fallback,10000);
  worker.postMessage(message);
 }
 try{
  worker=spawn();
  worker.onerror=worker.onmessageerror=fallback;
  worker.onmessage=({data})=>{
   if(!worker)return;
   clearTimeout(timer);
   pending=false;
   if(data.fleet){vehicles=data.fleet;ready=true;}
   if(data.routeId===selected){route=data.route;if('debug' in data)debug=data.debug;}
   frames.push(...data.frames);
  };
  request({points,ways,options,count:4});
 }catch{fallback();}

 return {
  get vehicles(){return vehicles;},
  get ready(){return ready;},
  get threaded(){return !!worker;},
  get route(){return local?trafficJourneyTrace(vehicles.find(vehicle=>vehicle.id===selected)):route;},
  get debug(){return local?trafficDebugTrace(local,vehicles.find(vehicle=>vehicle.id===selected)):debug;},
  select(id){if(id!==selected){selected=id;route=null;debug=null;}},
  dispose:stop,
  update(dt){
   if(local)return local.update(dt);
   // Keep one frame on either side of the render time. If the worker stalls,
   // hold the last pose rather than extrapolating through a junction or
   // accumulating a backlog that would fast-forward cars on recovery.
   if(frames.length<2)return vehicles;
   elapsed=Math.min(elapsed+dt,(frames.length-1)*step);
   while(elapsed>=step&&frames.length>2){
    frames.shift();
    elapsed-=step;
   }
   const [a,b]=frames,t=Math.min(1,elapsed/step);
   for(let i=0;i<vehicles.length;i++){
    const v=vehicles[i],k=i*4;
    v.visible=Boolean(a[k+3]&&b[k+3]);
    v.parked=a[k+3]===2;
    v.visibleParked=a[k+3]===2;
    v.x=a[k]+(b[k]-a[k])*t;
    v.z=a[k+1]+(b[k+1]-a[k+1])*t;
    v.yaw=a[k+2]+wrappedAngle(b[k+2]-a[k+2])*t;
   }
   // One outstanding batch at most, even in throttled background tabs.
   if(frames.length<=3&&!pending){
    try{request(selected?{count:2,routeId:selected}:{count:2});}catch{fallback();}
   }
   return vehicles;
  }
 };
}
