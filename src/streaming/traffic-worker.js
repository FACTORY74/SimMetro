import {createTrafficSimulation} from '../world/traffic.js';
import {trafficJourneyTrace,trafficDebugTrace} from '../world/traffic-trace.js';
import {trafficFrames} from './traffic-stream.js';

let simulation,debugId=null,debugFrames=0;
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
 const vehicle=data.routeId?simulation.vehicles.find(item=>item.id===data.routeId):null;
 const route=vehicle?trafficJourneyTrace(vehicle):null;
 const sendDebug=data.routeId&&(debugId!==data.routeId||debugFrames>=15);
 if(sendDebug){debugId=data.routeId;debugFrames=0;}else if(!data.routeId)debugId=null;
 debugFrames+=data.count;
 self.postMessage({fleet,frames,...(data.routeId?{routeId:data.routeId,route}:{}),
  ...(sendDebug?{debug:trafficDebugTrace(simulation,vehicle)}:{})},frames.map(frame=>frame.buffer));
};
