// Read-only journey and debug overlays derived from simulation state.
import {trafficVehicleSize} from './traffic-rules.js';
import {clamp,position,junctionInset,junctionExit,junctionConnector} from './traffic-paths.js';

function appendSection(points,edge,from,to){
 if(to<from)return;
 const add=along=>{
  const {x,z}=position(edge,along),last=points.at(-1);
  if(!last||Math.hypot(last.x-x,last.z-z)>1e-6)points.push({x,z});
 };
 add(from);
 for(const segment of edge.segments){
  const start=Math.max(from,segment.start),end=Math.min(to,segment.start+segment.span);
  if(end<=start)continue;
  const steps=Math.ceil((end-start)/4);
  for(let i=1;i<=steps;i++)add(start+(end-start)*i/steps);
 }
}

export function trafficJourneyTrace(vehicle){
 const journey=vehicle?.journey;
 if(!journey||vehicle.parked)return null;
 const red=[],green=[];
 if(journey.departure){
  const progress=vehicle.phase==='departing'?vehicle.manoeuvreAlong:journey.departure.length;
  appendSection(red,journey.departure,0,progress);
  if(vehicle.phase==='departing')appendSection(green,journey.departure,progress,journey.departure.length);
 }
 for(const section of journey.history)appendSection(red,section.edge,section.from,section.to);
 if(vehicle.phase==='arriving'){
  appendSection(red,journey.arrival,0,vehicle.manoeuvreAlong);
  appendSection(green,journey.arrival,vehicle.manoeuvreAlong,journey.arrival.length);
  return {id:vehicle.id,fromId:journey.fromId,toId:journey.toId,red,green};
 }
 if(vehicle.phase!=='departing')appendSection(red,vehicle.edge,journey.traceStart,vehicle.along);
 let index=journey.index,edge=vehicle.edge;
 if(edge.connector){
  appendSection(green,edge,vehicle.along,edge.length);
  index++;edge=journey.edges[index];
  appendSection(green,edge,vehicle.edge.nextAlong,index===journey.edges.length-1?journey.destination.along:edge.length-junctionInset(edge,journey.edges[index+1]));
 }else appendSection(green,edge,vehicle.along,index===journey.edges.length-1?journey.destination.along:edge.length-junctionInset(edge,journey.edges[index+1]));
 for(index++;index<journey.edges.length;index++){
  const next=journey.edges[index],connector=junctionConnector(edge,next,edge.to,vehicle.id,index===journey.edges.length-1?journey.destination.along:Infinity);
  if(connector)appendSection(green,connector,0,connector.length);
  appendSection(green,next,connector?.nextAlong??junctionExit(next),index===journey.edges.length-1?journey.destination.along:next.length-junctionInset(next,journey.edges[index+1]));
  edge=next;
 }
 if(journey.arrival)appendSection(green,journey.arrival,0,journey.arrival.length);
 return {id:vehicle.id,fromId:journey.fromId,toId:journey.toId,red,green};
}

export function trafficDebugTrace(simulation,vehicle){
 if(!vehicle)return null;
 const radius=40,tracks=[],occupied=[];
 const addTrack=edge=>{
  for(const segment of edge.segments){
   const {a,dx,dz,span}=segment,along=clamp((vehicle.x-a.x)*dx+(vehicle.z-a.z)*dz,0,span);
   const x=a.x+dx*along,z=a.z+dz*along,distance=Math.hypot(vehicle.x-x,vehicle.z-z);
   if(distance>radius)continue;
   const reach=Math.sqrt(radius*radius-distance*distance),start=Math.max(0,along-reach),end=Math.min(span,along+reach);
   tracks.push([a.x+dx*start,a.z+dz*start,a.x+dx*end,a.z+dz*end]);
   if(end-start>=4){
    const midpoint=(start+end)/2,tipX=a.x+dx*midpoint,tipZ=a.z+dz*midpoint;
    for(const side of [-1,1])tracks.push([tipX,tipZ,tipX-dx*1.5-dz*side*.7,tipZ-dz*1.5+dx*side*.7]);
   }
  }
 };
 for(const edge of simulation.graph.edges)addTrack(edge);
 if(vehicle.edge.connector)addTrack(vehicle.edge);
 for(const other of simulation.vehicles){
  if(other.parked&&!other.visibleParked||Math.hypot(other.x-vehicle.x,other.z-vehicle.z)>radius)continue;
  const length=trafficVehicleSize(other).d;
  const dx=Math.sin(other.yaw)*length/2,dz=Math.cos(other.yaw)*length/2;
  occupied.push([other.x-dx,other.z-dz,other.x+dx,other.z+dz]);
 }
 const edge=vehicle.edge,incoming=edge.connector?edge.incoming:edge;
 return {id:vehicle.id,track:edge.id,speed:vehicle.speed,maxSpeed:vehicle.maxSpeed,reason:vehicle.stopReason??null,
  position:{x:vehicle.x,z:vehicle.z,yaw:vehicle.yaw},phase:vehicle.phase??(vehicle.parked?'parked':'driving'),
  along:vehicle.along,trackLength:edge.length,destination:vehicle.journey?.toId??null,
  junctionEntry:vehicle.junctionEntry?{incoming:vehicle.junctionEntry.incoming.id,
   outgoing:vehicle.junctionEntry.outgoing.id,marked:vehicle.junctionEntry.marked}:null,
  priority:vehicle.parked?'parked':vehicle.phase==='departing'||vehicle.phase==='arriving'?'parking manoeuvre':
   edge.connector?'inside junction':simulation.graph.giveWayIncoming.has(incoming)?'give way':
   simulation.graph.throughIncoming.has(incoming)?'right of way':'unmarked',
  next:(edge.connector?edge.next:vehicle.next)?.id??null,
  lineDistance:vehicle.parked||vehicle.phase==='departing'||vehicle.phase==='arriving'||edge.connector?null:
   Math.max(0,edge.length-simulation.priorityStopDistance(edge)-vehicle.along),
  blockedBy:vehicle.blockedBy??null,tracks,occupied};
}
