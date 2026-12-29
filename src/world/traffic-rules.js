import {lightTruckFootprint} from './light-truck.js';

export const vehicleLength=4.4;
export const junctionClearance=7;
export const giveWayLineDistance=junctionClearance-vehicleLength/2;
const carSize=Object.freeze({w:2.1,d:vehicleLength});
export const vanFootprint=Object.freeze({w:2.2,d:5.25});

export function trafficVehicleSize(vehicle){
 return vehicle?.kind==='light-truck'?lightTruckFootprint:vehicle?.kind==='van'?vanFootprint:carSize;
}

export function roadPriority(highway,rank){
 return ({
  motorway:9,trunk:8,primary:7,secondary:6,tertiary:5,
  distributor:4,unclassified:4,residential:3,living_street:2,service:1
 })[highway]??rank;
}

export function throughArms(arms){
 const through=new Set();
 if(arms.length<3)return through;
 let bestPriority=-Infinity,best=-Infinity;
 for(const [i,a] of arms.entries())for(const b of arms.slice(i+1)){
  const alignment=-(a.dx*b.dx+a.dz*b.dz);
  if(alignment<-.45)continue;
  const priority=Math.min(a.priority,b.priority),score=alignment+.06*Math.min(a.width,b.width);
  if(priority<bestPriority||priority===bestPriority&&score<=best)continue;
  bestPriority=priority;best=score;through.clear();through.add(a);through.add(b);
 }
 return through;
}
