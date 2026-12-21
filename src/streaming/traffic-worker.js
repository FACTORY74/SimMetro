import {createTrafficSimulation} from '../world/traffic.js';
import {trafficFrames} from './traffic-stream.js';

let simulation;
self.onmessage=({data})=>{
 let fleet;
 if(!simulation){
  simulation=createTrafficSimulation(data.points,data.ways,data.options);
  // These fields stay constant until a road edit replaces this worker.
  fleet=simulation.vehicles.map(({id,seed})=>({id,seed}));
 }
 const frames=trafficFrames(simulation,data.count);
 self.postMessage({fleet,frames},frames.map(frame=>frame.buffer));
};
