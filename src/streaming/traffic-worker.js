import {createTrafficSimulation,trafficJourneyTrace} from '../world/traffic.js';
import {trafficFrames} from './traffic-stream.js';

let simulation;
self.onmessage=({data})=>{
 let fleet;
 if(!simulation){
  simulation=createTrafficSimulation(data.points,data.ways,data.options);
  // These fields stay constant until a road edit replaces this worker.
  fleet=simulation.vehicles.map(({id,seed,driver,visibleParked,sourceId,kind,parkingVisit})=>({id,seed,
   ...(driver?{residentId:driver.id}:{}),...(visibleParked?{visibleParked:true}:{}),
   ...(sourceId?{sourceId}:{}),...(kind?{kind}:{}),...(parkingVisit?{parkingVisit:true}:{})}));
 }
 const frames=trafficFrames(simulation,data.count);
 const route=data.routeId?trafficJourneyTrace(simulation.vehicles.find(vehicle=>vehicle.id===data.routeId)):null;
 self.postMessage({fleet,frames,...(data.routeId?{routeId:data.routeId,route}:{})},frames.map(frame=>frame.buffer));
};
