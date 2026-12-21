import {createTrafficSimulation} from '../world/traffic.js';
import {wrappedAngle} from '../world/driving.js';

const step=1/30;

// Traffic only depends on the road graph and other simulated vehicles. Run a
// few ticks ahead, sending poses in stable vehicle order, never the graph,
// junction reservations or Three.js objects. The renderer owns world rebasing.
export function trafficFrames(simulation,count){
 const frames=[];
 for(let i=0;i<count;i++){
  const vehicles=simulation.update(step);
  const frame=new Float64Array(vehicles.length*3);
  for(const [j,v] of vehicles.entries()){
   frame[j*3]=v.x;frame[j*3+1]=v.z;frame[j*3+2]=v.yaw;
  }
  frames.push(frame);
 }
 return frames;
}

export function createTrafficStream(points,ways,options,spawn=()=>new Worker(
 new URL('./traffic-worker.js',import.meta.url),{type:'module'})){
 let worker,local,timer,pending=false,elapsed=0,vehicles=[];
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
   if(data.fleet)vehicles=data.fleet;
   frames.push(...data.frames);
  };
  request({points,ways,options,count:4});
 }catch{fallback();}

 return {
  get vehicles(){return vehicles;},
  get threaded(){return !!worker;},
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
    const v=vehicles[i],k=i*3;
    v.x=a[k]+(b[k]-a[k])*t;
    v.z=a[k+1]+(b[k+1]-a[k+1])*t;
    v.yaw=a[k+2]+wrappedAngle(b[k+2]-a[k+2])*t;
   }
   // One outstanding batch at most, even in throttled background tabs.
   if(frames.length<=3&&!pending){
    try{request({count:2});}catch{fallback();}
   }
   return vehicles;
  }
 };
}
