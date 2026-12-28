import {roadStyle,roadTags,wayPoints} from './road-vectors.js';
import {createResidentJourneyPlanner,trafficTurnChoices} from './traffic-journeys.js';
import {rectanglesOverlap} from './driving.js';
import {parkingBayOccupied} from './parking.js';
import {junctionClearance,vehicleLength,roadPriority,throughArms} from './traffic-rules.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function random(seed){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};}
const angleDifference=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
// Begin turns before the node so right turns do not loop around the offset lane endpoints.
function nearsideTurn(edge,next){
 if(!next||!edge.throughApproach||next.throughExit)return false;
 const a=edge.endDirection,b=next.startDirection;
 const angle=Math.atan2(a.dz*b.dx-a.dx*b.dz,a.dx*b.dx+a.dz*b.dz);
 return angle<-.5&&angle>-2.4;
}
const junctionInset=(edge,next)=>Math.min(nearsideTurn(edge,next)?5:4,edge.length/3);
// Complete the turn before the nose of an opposing car waiting at its line.
const junctionExit=edge=>Math.min(junctionClearance-vehicleLength,edge.length/3);
const followingStopGap=2.5;
const giveWayGapSeconds=5;
const acceleration=2;
// Forecast the same acceleration and speed limit used by the driving loop.
function clearRoadTravel(car,seconds){
 const accelerating=clamp((car.maxSpeed-car.speed)/acceleration,0,seconds);
 return car.speed*accelerating+acceleration*accelerating**2/2+car.maxSpeed*(seconds-accelerating);
}
const exitClearance=junctionClearance+vehicleLength+followingStopGap+2;

function pathLength(points){let length=0,segments=[];for(let i=1;i<points.length;i++){let a=points[i-1],b=points[i],span=Math.hypot(b.x-a.x,b.z-a.z);if(span){segments.push({a,b,start:length,span,dx:(b.x-a.x)/span,dz:(b.z-a.z)/span});length+=span;}}return {segments,length};}
function lanePath(points,offset){
 let segments=pathLength(points).segments;if(!segments.length)return {segments:[],length:0};
 let lane=[];
 for(let i=0;i<=segments.length;i++){
  let before=segments[Math.max(0,i-1)],after=segments[Math.min(i,segments.length-1)],dx=before.dx+after.dx,dz=before.dz+after.dz,length=Math.hypot(dx,dz),point=i?before.b:after.a;
  if(length<.000001){dx=after.dx;dz=after.dz;length=1;}
  lane.push({x:point.x-dz/length*offset,z:point.z+dx/length*offset});
 }
 return pathLength(lane);
}
// Average a short length of lane around the car. Integrating the polyline
// gives a continuous path whose tangent is the chord across the window,
// including where several short shape segments fall inside one wheelbase.
function position(edge,along){
 const segments=edge.segments;
 let lo=0,hi=segments.length-1;
 const radius=edge.connector?0:Math.min(2.2,edge.length/3);
 const start=along-radius,end=along+radius;
 while(lo<hi){
  const mid=(lo+hi)>>1;
  if(segments[mid+1].start<=start)lo=mid+1;else hi=mid;
 }
 const first=segments[lo];
 if(edge.connector){
  const t=clamp((along-first.start)/first.span,0,1);
  return {x:first.a.x+first.dx*first.span*t,z:first.a.z+first.dz*first.span*t,
   yaw:first.a.yaw+t*angleDifference(first.a.yaw,first.b.yaw)};
 }
 let x=0,z=0,dx=0,dz=0;
 for(let i=lo;i<segments.length;i++){
  const s=segments[i],a=i===lo?start:s.start,b=i===segments.length-1?end:Math.min(end,s.start+s.span);
  const length=b-a,mid=(a+b)/2-s.start;
  x+=(s.a.x+s.dx*mid)*length;z+=(s.a.z+s.dz*mid)*length;
  dx+=s.dx*length;dz+=s.dz*length;
  if(b>=end)break;
 }
 return {x:x/(2*radius),z:z/(2*radius),yaw:Math.atan2(dx,dz)};
}
const steeringRate=2.6;
// Walk the sampled tangents in order. A tight bend may use up a frame's
// steering before it uses up the distance budget, especially at a U-turn.
function connectorTravel(edge,from,distance,dt){
 let budget=steeringRate*dt;
 for(const s of edge.segments){
  const a=Math.max(from,s.start),b=Math.min(from+distance,s.start+s.span);
  if(b<=a)continue;
  const rate=Math.abs(angleDifference(s.a.yaw,s.b.yaw))/s.span;
  if((b-a)*rate>budget)return a-from+budget/rate;
  budget-=(b-a)*rate;
 }
 return distance;
}
function junctionConnector(incoming,outgoing,node,id,maxExit=Infinity){
 const start=position(incoming,incoming.length-junctionInset(incoming,outgoing));
 let nextAlong=junctionExit(outgoing),end=position(outgoing,nextAlong);
 // For a nearside turn, equal tangent lengths give a circular bend. Ending
 // too early makes the car pivot and swing its tail into oncoming traffic.
 const angle=angleDifference(start.yaw,end.yaw);
 const nearside=nearsideTurn(incoming,outgoing)&&angle<-.5&&angle>-2.4;
 if(nearside){
  const along=yaw=>(end.x-start.x)*Math.sin(yaw)+(end.z-start.z)*Math.cos(yaw);
  const extra=(along(start.yaw)-along(end.yaw))/(1-Math.cos(angle));
  nextAlong=Math.max(nextAlong,Math.min(nextAlong+extra,outgoing.length/3,4.5,maxExit));
  end=position(outgoing,nextAlong);
 }
 const distance=Math.hypot(end.x-start.x,end.z-start.z);
 if(distance<.03)return null;
 let turn=angleDifference(start.yaw,end.yaw),handle=Math.min(3.2,distance/(3*Math.cos(turn/4)**2)),points=[];
 const c1={x:start.x+Math.sin(start.yaw)*handle,z:start.z+Math.cos(start.yaw)*handle};
 const c2={x:end.x-Math.sin(end.yaw)*handle,z:end.z-Math.cos(end.yaw)*handle};
 for(let i=0;i<=32;i++){
  const t=i/32,u=1-t;
  const tangent=k=>u*u*(c1[k]-start[k])+2*u*t*(c2[k]-c1[k])+t*t*(end[k]-c2[k]);
  const coord=k=>u*u*u*start[k]+3*u*u*t*c1[k]+3*u*t*t*c2[k]+t*t*t*end[k];
  const yaw=Math.atan2(tangent('x'),tangent('z'));
  // The rear wheels follow inside the bend. Ease the heading into the
  // turn so the rear corner clears the centre line on narrow approaches.
  const slip=nearside&&incoming.laneOffset<1.8 ? .135*Math.sin(Math.PI*t):0;
  points.push({yaw:yaw+slip,x:coord('x'),z:coord('z')});
 }
 let path=pathLength(points);
 return {id:`junction:${node}:${id}`,from:node,to:node,offset:0,connector:true,incoming,next:outgoing,nextAlong,...path};
}

function vehiclePathsOverlap(first,second){
 const samples=path=>{
  const steps=Math.ceil(path.length/.5);
  return Array.from({length:steps+1},(_,i)=>position(path,path.length*i/steps));
 };
 const other=samples(second);
 return samples(first).some(a=>other.some(b=>Math.hypot(a.x-b.x,a.z-b.z)<6&&
  rectanglesOverlap({...a,w:2.1,d:vehicleLength},{...b,w:2.1,d:vehicleLength})));
}

function parkingConnector(anchor,reverse=false){
 const start=position(anchor.edge,anchor.along),end=anchor.spot;
 const distance=Math.hypot(end.x-start.x,end.z-start.z),handle=Math.min(5,distance/2),points=[];
 // Turn early and straighten before entering the row of parked cars.
 const turn=Math.min(handle,.6),straight=Math.min(distance*.6,6);
 const c1={x:start.x+Math.sin(start.yaw)*turn,z:start.z+Math.cos(start.yaw)*turn};
 const c2={x:end.x-Math.sin(end.yaw)*straight,z:end.z-Math.cos(end.yaw)*straight};
 for(let i=0;i<=32;i++){
  const t=i/32,u=1-t;
  const tangent=k=>u*u*(c1[k]-start[k])+2*u*t*(c2[k]-c1[k])+t*t*(end[k]-c2[k]);
  points.push({x:u**3*start.x+3*u*u*t*c1.x+3*u*t*t*c2.x+t**3*end.x,
   z:u**3*start.z+3*u*u*t*c1.z+3*u*t*t*c2.z+t**3*end.z,
   yaw:Math.atan2(tangent('x'),tangent('z'))});
 }
 if(reverse)points.reverse();
 return {connector:true,...pathLength(points)};
}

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
  const dx=Math.sin(other.yaw)*vehicleLength/2,dz=Math.cos(other.yaw)*vehicleLength/2;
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

export function createTrafficGraph(points,ways){
 let edges=[],outgoing=new Map();
 function add(edge){edges.push(edge);if(!outgoing.has(edge.from))outgoing.set(edge.from,[]);outgoing.get(edge.from).push(edge);}
 const degree=new Map();
 function drives(way,i){
  const type=way.segments[i].roadType??way.roadType;
  return roadStyle(way,type).traffic!==false&&!['private','no'].includes(way.osm?.tags.access);
 }
 for(const way of ways)for(let i=0;i<way.segments.length;i++)if(drives(way,i)){
  for(const id of [way.nodes[i],way.nodes[i+1]])degree.set(id,(degree.get(id)??0)+1);
 }
 for(const way of ways)for(let i=0;i<way.segments.length;i++){
  if(!drives(way,i))continue;
  const type=way.segments[i].roadType??way.roadType;
  let end=i+1;
  while(end<way.segments.length&&degree.get(way.nodes[end])===2&&
        (way.segments[end].roadType??way.roadType)===type)end++;
  const from=way.nodes[i],to=way.nodes[end];
  const line=wayPoints({nodes:way.nodes.slice(i,end+1),segments:way.segments.slice(i,end)},points);
  const direction=roadTags(way,type).oneway;
  const forwardOnly=['yes','1','true'].includes(direction),reverseOnly=direction==='-1';
  const style=roadStyle(way,type),oneWay=forwardOnly||reverseOnly;
  const offset=oneWay?0:Math.min(style.width*.25,Math.max(0,(style.width-2.1)/2));
  function lane(path,suffix,a,b){
   const shape=lanePath(path,offset);
   const centre=pathLength(path).segments;
   if(shape.length>(way.osm?0:3))add({id:way.id+':'+i+':'+suffix,wayId:way.id,from:a,to:b,width:style.width,rank:style.rank??3,
    priority:roadPriority(type==='mapped'?way.osm?.tags?.highway:type,style.rank??3),
    startDirection:{dx:centre[0].dx,dz:centre[0].dz},endDirection:{dx:centre.at(-1).dx,dz:centre.at(-1).dz},
    offset:0,laneOffset:offset,oneWay,...shape});
  }
  if(!reverseOnly)lane(line,'f',from,to);
  if(!forwardOnly)lane(line.reverse(),'r',to,from);
  i=end-1;
 }
 const armsByNode=new Map();
 for(const edge of edges)for(const [node,segment,sign,incoming] of [
  [edge.from,edge.startDirection,1,false],[edge.to,edge.endDirection,-1,true]
 ]){
  if(!armsByNode.has(node))armsByNode.set(node,new Map());
  const arms=armsByNode.get(node),id=edge.id.slice(0,-2);
  let arm=arms.get(id);
  if(!arm){arm={dx:sign*segment.dx,dz:sign*segment.dz,width:edge.width,priority:edge.priority,incoming:[],outgoing:[]};arms.set(id,arm);}
  if(incoming)arm.incoming.push(edge);
  else arm.outgoing.push(edge);
 }
 const throughIncoming=new Set(),throughOutgoing=new Set(),giveWayIncoming=new Set();
 for(const arms of armsByNode.values()){
  const through=throughArms([...arms.values()]);
  for(const arm of arms.values()){
   if(through.has(arm))for(const edge of arm.outgoing)throughOutgoing.add(edge);
   for(const edge of arm.incoming){
    if(through.has(arm))throughIncoming.add(edge);
    else if(arms.size>=3)giveWayIncoming.add(edge);
   }
  }
 }
 for(const edge of throughIncoming)edge.throughApproach=true;
 for(const edge of throughOutgoing)edge.throughExit=true;
 return {edges,outgoing,throughIncoming,throughOutgoing,giveWayIncoming};
}

export function createTrafficSimulation(points,ways,{count=36,seed=7401,scaleToRoads=false,residentTown,parkingVisits}={}){
 const graph=createTrafficGraph(points,ways);
 const rand=random(seed),vehicles=[],movements=new Map(),pathConflicts=new WeakMap(),priorityStops=new WeakMap(),blockerStops=new WeakMap(),recoveryWaiters=new Map();
 let serial=0;
 function continuesRoad(incoming,outgoing){
  return outgoing.to!==incoming.from&&(incoming.wayId===outgoing.wayId||
   graph.throughIncoming.has(incoming)&&graph.throughOutgoing.has(outgoing)||trafficTurnChoices(graph,incoming).length===1);
 }
 function continuesThroughJunction(incoming,outgoing){
  return continuesRoad(incoming,outgoing)&&
   (!graph.throughIncoming.has(incoming)||graph.throughOutgoing.has(outgoing));
 }
 function movement(incoming,outgoing,car,index=car?.journey?.index){
  const maxExit=car?.journey?destination(car,outgoing,index+1)?.along:undefined;
  const key=JSON.stringify([incoming.id,outgoing.id,maxExit]);
  if(movements.has(key))return movements.get(key);
  const path=junctionConnector(incoming,outgoing,incoming.to,'movement',maxExit);
  const rule={incoming,outgoing,path,marked:graph.giveWayIncoming.has(incoming),
   continuation:continuesRoad(incoming,outgoing),crossings:new Set()};
  movements.set(key,rule);
  if(!continuesThroughJunction(incoming,outgoing)&&!rule.marked&&path)for(const opposing of graph.edges){
   if(opposing===incoming||opposing.to!==incoming.to||graph.giveWayIncoming.has(opposing))continue;
   const exit=trafficTurnChoices(graph,opposing).find(edge=>continuesThroughJunction(opposing,edge));
   if(!exit)continue;
   const straight=junctionConnector(opposing,exit,opposing.to,'opposing');
   if(straight&&vehiclePathsOverlap(path,straight))rule.crossings.add(opposing);
  }
  return rule;
 }
 const singleTrack=edge=>edge&&!edge.oneWay&&edge.laneOffset*2<2.1;
 function singleTrackBlocker(car,edge){
  if(!singleTrack(edge))return null;
  const corridor=[],seen=new Set();
  let current=edge,deadEnd=false;
  while(singleTrack(current)&&!seen.has(current)){
   corridor.push(current);seen.add(current);
   const choices=trafficTurnChoices(graph,current);
   deadEnd=choices.every(next=>next.to===current.from);
   if(deadEnd)break;
   const index=car?.journey?.edges.indexOf(current);
   current=index>=0?car.journey.edges[index+1]:choices.length===1?choices[0]:null;
  }
  const opposing=road=>corridor.some(target=>road.wayId===target.wayId&&road.from===target.to&&road.to===target.from);
  const occupied=road=>opposing(road)||deadEnd&&seen.has(road);
  const inside=vehicles.find(other=>other!==car&&!other.parked&&(
   occupied(other.edge)||other.edge.connector&&occupied(other.edge.next)||
   other.junctionEntry&&occupied(other.junctionEntry.outgoing)));
  if(inside||!car||!car.parked&&(singleTrack(car.edge)||car.junctionEntry?.outgoing===edge))return inside;
  // Give close followers two seconds to enter, then drain the road for
  // the side that has waited longer. Drivers already inside can leave.
  const waitToBeat=Math.max(2,car.parked?0:car.narrowWait??0);
  return vehicles.find(other=>other!==car&&!other.parked&&other.narrowWait>waitToBeat&&
   other.next&&opposing(other.next));
 }
 function singleTrackBlocked(car,edge){return !!singleTrackBlocker(car,edge);}
 const parking=Array.isArray(residentTown?.parking),occupied=new Map(),parkingAccess=new Map(),bayUses=new Map();
 const visitLots=parkingVisits?.features??[];
 let parkingObstacles=residentTown?.parkingRecords??[];
 const planner=residentTown?createResidentJourneyPlanner(graph,residentTown.records,residentTown.town,residentTown.parking,visitLots):null;
 // Keep detours out of blind parking aisles. Two-lane aisles can still
 // admit traffic while a car in the opposite lane is leaving.
 const parkingAisles=new Map();
 for(const place of planner?.places.values()??[])for(const {edge,spot} of place.anchors){
  if(!spot||edge.oneWay||edge.length>60||parkingAisles.has(edge))continue;
  const reverse=graph.outgoing.get(edge.to)?.find(e=>e.to===edge.from&&e.wayId===edge.wayId);
  if(!reverse||[edge,reverse].every(e=>trafficTurnChoices(graph,e).some(next=>next.to!==e.from)))continue;
  const aisle=new Set([edge,reverse]);
  for(const lane of aisle)parkingAisles.set(lane,aisle);
 }
 if(parking)for(const place of planner.places.values())for(const bay of place.bays){
  const obstacle=parkingObstacles.find(record=>parkingBayOccupied(bay,record));
  if(obstacle)occupied.set(bay.id,obstacle.id);
 }
 const candidates=graph.edges.filter(edge=>edge.length>12);
 if(scaleToRoads&&candidates.length){
  // Keep headroom on small networks instead of filling every available lane.
  const laneMetres=candidates.reduce((total,edge)=>total+edge.length,0);
  count=Math.min(count,Math.max(1,Math.floor(laneMetres/100)));
 }
 function nextTrip(driver,from,startSpot){
  const start=Math.floor(rand()*planner.shops.length);
  const shops=planner.shops.slice(start).concat(planner.shops.slice(0,start));
  const destinations=from===driver.home?[driver.work,...shops]:[driver.home];
  for(const destination of destinations){
   if(!destination||destination===from)continue;
   const trip=planner.trip(from,destination,startSpot);
   if(trip&&planner.trip(destination,from,undefined,startSpot))return {...trip,index:0,history:[],traceStart:trip.start.along};
  }
  return null;
 }
 function orderedBays(place){
  // Building and visitor routes can address the same physical bay.
  return [...place.bays].sort((a,b)=>(bayUses.get(a.id)??0)-(bayUses.get(b.id)??0));
 }
 function reserveBay(spot,id){
  occupied.set(spot.id,id);
  bayUses.set(spot.id,(bayUses.get(spot.id)??0)+1);
 }
 function departureClear(car,start){
  return !singleTrackBlocked(car,start.edge)&&!vehicles.some(other=>other!==car&&!other.parked&&
   other.edge===start.edge&&Math.abs(other.along-start.along)<exitClearance);
 }
 function parkingConflict(car,pose,onlyParking=false){
  return parkingObstacles.find(other=>Math.hypot(pose.x-other.x,pose.z-other.z)<6&&
   rectanglesOverlap({...pose,w:2.1,d:4.4},{...other,w:2.1,d:4.4}))||
   vehicles.find(other=>other!==car&&(!other.parked||other.visibleParked)&&
   (!onlyParking||other.parked||other.phase==='departing'||other.phase==='arriving')&&
   Math.hypot(pose.x-other.x,pose.z-other.z)<6&&
   rectanglesOverlap({...pose,w:2.1,d:4.4},{...other,w:2.1,d:4.4}));
 }
 function parkingPathObstacle(car,path){
  // Filter once per path, before sampling tight parking turns.
  const start=path.segments[0].a,radius=path.length+6;
  const nearby=other=>Math.abs(other.x-start.x)<radius&&Math.abs(other.z-start.z)<radius;
  const obstacles=parkingObstacles.filter(nearby),sweeps=[];
  for(const other of vehicles){
   if(other===car||other.parked&&!other.visibleParked)continue;
   if(nearby(other))obstacles.push(other);
   if(other.phase==='departing'||other.phase==='arriving')
    for(const pose of remainingManoeuvre(other))if(nearby(pose))sweeps.push({...pose,id:other.id});
  }
  obstacles.push(...sweeps);
  if(!obstacles.length)return null;
  const steps=Math.ceil(path.length/(path.incoming?1:.05));
  for(let i=1;i<=steps;i++){
   const pose=position(path,path.length*i/steps);
   const obstacle=obstacles.find(other=>vehicleOverlap(pose,other));
   if(obstacle)return obstacle;
  }
  return null;
 }
 function parkingPathClear(car,path){return !parkingPathObstacle(car,path);}
 function destinationPathClear(car,path){
  if(!parkingPathClear(car,path))return false;
  const end=position(path,path.length);
  const crosses=(route,pose)=>{
   const steps=Math.ceil(route.length/.05);
   for(let i=0;i<=steps;i++)
    if(vehicleOverlap(position(route,route.length*i/steps),pose))return true;
   return false;
  };
  for(const other of vehicles){
   if(other===car||other.parked||!other.journey?.arrival)continue;
   const reserved=other.journey.arrival;
   if(crosses(reserved,end)||crosses(path,position(reserved,reserved.length)))return false;
  }
  return true;
 }
 function vehicleOverlap(first,second){
  return (first.x-second.x)**2+(first.z-second.z)**2<36&&
   rectanglesOverlap({...first,w:2.1,d:vehicleLength},{...second,w:2.1,d:vehicleLength});
 }
 function blockerStopDistance(edge,blocker){
  if(!blocker)return junctionClearance;
  const incoming=blocker.junctionEntry?.incoming??(blocker.edge.connector?blocker.edge.incoming:blocker.edge);
  const outgoing=blocker.junctionEntry?.outgoing??(blocker.edge.connector?blocker.edge.next:blocker.next);
  if(incoming.to!==edge.to||!outgoing)return junctionClearance;
  let byIncoming=blockerStops.get(edge);
  if(!byIncoming){byIncoming=new WeakMap();blockerStops.set(edge,byIncoming);}
  let byOutgoing=byIncoming.get(incoming);
  if(!byOutgoing){byOutgoing=new WeakMap();byIncoming.set(incoming,byOutgoing);}
  if(byOutgoing.has(outgoing))return byOutgoing.get(outgoing);
  const path=movement(incoming,outgoing).path,poses=[];
  const sample=(track,start,end)=>{
   for(let along=start;along<=end;along+=.5)poses.push(position(track,along));
   poses.push(position(track,end));
  };
  sample(incoming,Math.max(0,incoming.length-20),incoming.length-junctionInset(incoming,outgoing));
  if(path)sample(path,0,path.length);
  sample(outgoing,path?.nextAlong??junctionExit(outgoing),Math.min(outgoing.length,20));
  let clearance=junctionClearance;
  for(let distance=junctionClearance;distance<=Math.min(20,edge.length);distance+=.5){
   const stopped=position(edge,edge.length-distance);
   if(poses.some(pose=>vehicleOverlap(stopped,pose)))clearance=distance+1;
  }
  byOutgoing.set(outgoing,clearance);
  return clearance;
 }
 function priorityStopDistance(edge){
  if(!graph.giveWayIncoming.has(edge))return junctionClearance;
  if(priorityStops.has(edge))return priorityStops.get(edge);
  const nodes=new Set([edge.to]);
  for(const next of graph.outgoing.get(edge.to)??[])if(next.length<20)nodes.add(next.to);
  const poses=[];
  for(const node of nodes)for(const other of graph.outgoing.get(node)??[]){
   if(other.wayId===edge.wayId||!graph.throughOutgoing.has(other))continue;
   for(let along=0;along<=Math.min(other.length,20);along++)poses.push(position(other,along));
  }
  let clearance=junctionClearance;
  for(let distance=junctionClearance;distance<=Math.min(20,edge.length);distance++){
   const pose=position(edge,edge.length-distance);
   if(poses.some(other=>vehicleOverlap(pose,other)))clearance=distance+1;
  }
  priorityStops.set(edge,clearance);
  return clearance;
 }
 function remainingManoeuvre(car){
  const path=car.phase==='departing'?car.journey.departure:car.journey.arrival;
  const start=car.phase==='departing'||car.phase==='arriving'?car.manoeuvreAlong:0;
  const steps=Math.ceil((path.length-start)/.2),poses=[];
  for(let i=0;i<=steps;i++)poses.push(position(path,Math.min(path.length,start+i*.2)));
  return poses;
 }
 function manoeuvreClear(car,path){
  if(!parkingPathClear(car,path))return false;
  // A car already at its bay clears the road first. Approaching traffic
  // brakes for the remaining sweep of the manoeuvre.
  if(!car.parked)return true;
  const poses=[];
  for(let along=0;along<=Math.ceil(path.length);along++)poses.push(position(path,Math.min(path.length,along)));
  const seconds=path.length/2+1;
  for(const other of vehicles){
   if(other===car||other.parked||other.phase==='departing'||other.phase==='arriving')continue;
   if(graph.giveWayIncoming.has(other.edge)&&other.along<=other.edge.length-junctionClearance)continue;
   if(other.speed<=.5&&other.stopReason==='blocked-exit'||followingObstacle(other).gap<=followingStopGap+.01||singleTrackBlocked(other,other.next)||
    other.speed<=.5&&parkingObstacle(other,routeParts(other)).distance<=.01)continue;
   const travel=clearRoadTravel(other,seconds);
   for(const part of routeParts(other)){
    const end=Math.min(part.to,part.from+travel-part.start);
    for(let along=part.from;along<=end;along++){
     const pose=position(part.edge,along);
     if(poses.some(point=>vehicleOverlap(point,pose)))return false;
    }
   }
  }
  return true;
 }
 if(planner){
  const drivers=[...planner.residents];
  for(let i=drivers.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[drivers[i],drivers[j]]=[drivers[j],drivers[i]];}
  for(const driver of drivers){
   if(vehicles.length>=count)break;
   const homePlace=planner.places.get(driver.home);
   const home=parking?homePlace?.bays.find(bay=>!occupied.has(bay.id)):null;
   if(parking&&homePlace?.hasParking&&!home)continue;
   const journey=nextTrip(driver,driver.home,home?.id);
   if(parking&&home){
    if(!journey)continue;
    const id=`traffic-${serial}`,edge=journey.start.edge,along=journey.start.along;
    reserveBay(home,id);
    vehicles.push({id,seed:seed+serial++,driver,edge,along,homeSpot:home.id,spot:home,
     place:driver.home,parked:true,visibleParked:true,parkedTime:rand()*8,speed:0,
     maxSpeed:edge.length>45?9:7,x:home.x,z:home.z,yaw:home.yaw});
    continue;
   }
   if(parking){
    if(!journey)continue;
    const {edge,along}=journey.start;
    vehicles.push({id:`traffic-${serial}`,seed:seed+serial++,driver,edge,along,place:driver.home,
     parked:true,visibleParked:false,parkedTime:rand()*8,speed:0,
     maxSpeed:edge.length>45?9:7,...position(edge,along)});
    continue;
   }
   if(!journey||!departureClear(null,journey.start))continue;
   const {edge,along}=journey.start;
   const v={id:`traffic-${serial}`,seed:seed+serial++,driver,journey,edge,along,
    speed:0,maxSpeed:edge.length>45?9:7,...position(edge,along)};
   vehicles.push(v);
  }
 }else for(let attempts=0;vehicles.length<count&&attempts<count*30&&candidates.length;attempts++){
  let edge=candidates[Math.floor(rand()*candidates.length)],along=edge.length>14?7+rand()*(edge.length-14):edge.length/2;
  if(edge.length<vehicleLength*3&&vehicles.some(v=>v.edge.wayId===edge.wayId))continue;
  if(vehicles.some(v=>v.edge===edge&&Math.abs(v.along-along)<12))continue;
  let v={id:`traffic-${serial}`,seed:seed+serial++,edge,along,speed:4+rand()*2,maxSpeed:edge.length>45?9:7,...position(edge,along)};
  vehicles.push(v);
 }
 if(planner&&visitLots.length){
  const homes=[...new Set(planner.residents.map(driver=>driver.home))];
  const visitorHomes=new Set(),visitors=[];
  const canVisit=(visitor,lot,spot)=>{
   const out=planner.trip(visitor.parkingVisit.home,lot.id,undefined,spot.id);
   return out&&planner.trip(lot.id,visitor.parkingVisit.home,spot.id,out.start.spot?.id);
  };
  for(const feature of visitLots){
   const lot=planner.places.get(feature.id);
   if(!lot.bays.length)continue;
   const nearbyHomes=homes.filter(id=>planner.places.get(id)?.anchors.length).sort((a,b)=>{
    const first=planner.places.get(a),second=planner.places.get(b),spot=lot.bays[0];
    return Math.hypot(first.x-spot.x,first.z-spot.z)-Math.hypot(second.x-spot.x,second.z-spot.z);
   });
   function homeFor(spot,visitor=false){
    let best=null,score=Infinity,bestInside=true,bestUsed=true;
    const anchor=lot.anchors.find(item=>item.spot.id===spot.id);
    if(!anchor)return null;
    for(const [index,id] of nearbyHomes.entries()){
     if(index>=12&&best)break;
     const place=planner.places.get(id);
     const homeSpot=place.hasParking?place.bays.find(bay=>!occupied.has(bay.id)&&
      planner.trip(feature.id,id,spot.id,bay.id)&&planner.trip(id,feature.id,bay.id,spot.id)):null;
     if(place.hasParking&&!homeSpot)continue;
     const out=planner.trip(feature.id,id,spot.id,homeSpot?.id);
     const back=out&&planner.trip(id,feature.id,out.destination.spot?.id,spot.id);
     if(!out||!back)continue;
     const edge=back.start.edge,inside=edge.wayId===anchor.edge.wayId;
     const used=visitor&&visitorHomes.has(id);
     const value=out.score+back.score;
     if(!best||bestInside&&!inside||bestInside===inside&&(bestUsed&&!used||bestUsed===used&&value<score)){
      best={id,spot:homeSpot};score=value;bestInside=inside;bestUsed=used;
     }
    }
    return best;
   }
   for(const spot of lot.bays){
    const source=(parkingVisits.records??[]).find(record=>record.kind==='hatchback'&&
     Math.hypot(record.x-spot.x,record.z-spot.z)<.75);
    if(!source)continue;
    reserveBay(spot,source.id);
    const home=homeFor(spot)?.id;
    if(!home){console.warn(`No reachable round trip for parked car ${source.id}.`);continue;}
    const anchor=lot.anchors.find(item=>item.spot.id===spot.id);
    vehicles.push({id:`traffic-${serial++}`,sourceId:source.id,kind:source.kind,seed:source.seed,
     parkingVisit:{home,lot:feature.id},place:feature.id,spot,edge:anchor.edge,along:anchor.along,
     parked:true,visibleParked:true,parkedTime:10+rand()*30,speed:0,maxSpeed:7,
     x:spot.x,z:spot.z,yaw:spot.yaw});
   }
   while(true){
    const uncovered=lot.bays.filter(spot=>!visitors.some(visitor=>canVisit(visitor,lot,spot)));
    if(visitors.length>=8&&!uncovered.length)break;
    let home,homeSpot,trip;
    for(const spot of visitors.length>=8?uncovered:lot.bays){
     const candidate=homeFor(spot,true);
     if(!candidate)continue;
     home=candidate.id;homeSpot=candidate.spot;
     trip=planner.trip(home,feature.id,homeSpot?.id,spot.id);
     break;
    }
    if(!trip)break;
    visitorHomes.add(home);
    const pose=homeSpot?{x:homeSpot.x,z:homeSpot.z,yaw:homeSpot.yaw}:position(trip.start.edge,trip.start.along);
    const id=`traffic-${serial}`;
    if(homeSpot)reserveBay(homeSpot,id);
    const visitor={id,seed:seed+serial++,kind:'car',parkingVisit:{home,lot:feature.id,lots:[feature.id],nextLot:0},
     place:home,spot:homeSpot,edge:trip.start.edge,along:trip.start.along,parked:true,visibleParked:!!homeSpot,
     parkedTime:20+rand()*20,speed:0,maxSpeed:7,...pose};
    vehicles.push(visitor);visitors.push(visitor);
    if(visitors.length<8&&visitors.filter(v=>v.parkingVisit.lot===feature.id).length>=Math.ceil(lot.bays.length/4))break;
   }
  }
  // Keep fuel stops in regular rotation. Only send their drivers to other
  // lots when the ordinary parking visitors cannot serve those bays.
  const regular=visitors.filter(v=>!planner.places.get(v.parkingVisit.lot).bays[0].forecourt);
  for(const feature of visitLots){
   const lot=planner.places.get(feature.id);
   if(!lot.bays.length)continue;
   const reachable=new Set(),locals=visitors.filter(visitor=>visitor.parkingVisit.lot===feature.id);
   for(const visitor of visitors){
    const bays=lot.bays.filter(spot=>canVisit(visitor,lot,spot));
    if(bays.length){
     for(const bay of bays)reachable.add(bay.id);
     // Keep local trips short. Share a visitor only for otherwise unserved bays.
     const preferred=regular.includes(visitor)?locals:locals.concat(regular);
     if(!locals.includes(visitor)&&bays.some(bay=>!preferred.some(local=>canVisit(local,lot,bay))))
      visitor.parkingVisit.lots.push(feature.id);
    }
   }
   for(const bay of lot.bays)if(!reachable.has(bay.id))
    console.warn(`No available visitor round trip for parking bay ${bay.id}.`);
  }
  const adopted=new Set(vehicles.map(vehicle=>vehicle.sourceId).filter(Boolean));
  const bays=visitLots.flatMap(feature=>planner.places.get(feature.id).bays);
  parkingObstacles=parkingObstacles.filter(record=>!adopted.has(record.id)).concat((parkingVisits.records??[]).filter(record=>record.kind==='hatchback'&&!adopted.has(record.id)&&
   bays.some(bay=>Math.hypot(record.x-bay.x,record.z-bay.z)<.75)));
 }
 function exitOccupant(car,edge){
  const required=junctionClearance+vehicleLength+followingStopGap;
  return vehicles.find(other=>{
   if(other===car||other.parked||other.edge!==edge||other.along>=required)return false;
   // Once the leader has cleared the junction, allow for the distance
   // it will travel in the next second while the follower enters.
   if(other.along<junctionClearance||other.stopReason||edge.length-junctionClearance<required)return true;
   return other.along+other.speed<required;
  });
 }
 function exitClear(car,edge){return !singleTrackBlocked(car,edge)&&!exitOccupant(car,edge);}
 function choose(vehicle,clearOnly=false){
  let choices=trafficTurnChoices(graph,vehicle.edge);
  if(clearOnly){
   choices=choices.filter(edge=>exitClear(vehicle,edge));
  }
  if(!choices.length)return null;
  // At a fork the two offset lanes can cross before the shared node.
  // Avoid doubling back onto the adjacent branch when a through route exists.
  if(choices.length>1){
   const approach=position(vehicle.edge,vehicle.edge.length-junctionInset(vehicle.edge)).yaw;
   const through=choices.filter(e=>Math.abs(angleDifference(approach,position(e,junctionInset(e)).yaw))<2.18);
   if(through.length)choices=through;
  }
  return choices[Math.floor(rand()*choices.length)];
 }
 function destination(car,edge=car.edge,index=car.journey?.index){
  return car.journey&&!edge.connector&&index===car.journey.edges.length-1?car.journey.destination:null;
 }
 function routeParts(car){
  const parts=[],seen=new Set(),horizon=Math.max(32,clearRoadTravel(car,giveWayGapSeconds)+junctionClearance);
  let edge=car.edge,from=car.along,index=car.journey?.index??0,start=0;
  while(edge&&!seen.has(edge)&&start<horizon){
   seen.add(edge);
   const arrival=destination(car,edge,index);
   const planned=car.journey?car.journey.edges[index+1]:edge===car.edge?car.next:null;
   const to=edge.connector?edge.length:arrival?arrival.along:edge.length-junctionInset(edge,planned);
   parts.push({edge,from,to,start});
   start+=Math.max(0,to-from);
   if(arrival)break;
   if(edge.connector){from=edge.nextAlong;edge=edge.next;index++;}
   else{
    const choices=trafficTurnChoices(graph,edge);
    const next=car.journey?car.journey.edges[index+1]:edge===car.edge?car.next:choices.length===1?choices[0]:null;
    if(!next)break;
    const path=movement(edge,next,car,index).path;
    if(path){edge=path;from=0;}
    else{edge=next;from=junctionExit(next);index++;}
   }
  }
  return parts;
 }
 function followingObstacle(car,parts=routeParts(car)){
  let gap=Infinity,leader=null,leaderSpeed=0;
  const consider=(distance,other,sameLane=false)=>{
   if(distance>0&&distance-vehicleLength<gap){
    gap=distance-vehicleLength;leader=other.id;
    leaderSpeed=sameLane?other.speed:0;
   }
  };
  for(const other of vehicles){
   if(other===car||other.parked||other.phase==='departing'||other.phase==='arriving')continue;
   for(const part of parts){
    const same=part.edge===other.edge||part.edge.connector&&other.edge.connector&&
     part.edge.incoming===other.edge.incoming&&part.edge.next===other.edge.next;
    if(same){
     const distance=part.start+other.along-part.from;
     consider(distance,other,true);
    }else if(other.edge.connector&&(
     !part.edge.connector&&other.edge.next===part.edge&&other.edge.length-other.along<vehicleLength||
     part.edge.connector&&other.edge.incoming===part.edge.incoming)){
     const pose=position(other.edge,other.along);
     for(const segment of part.edge.segments){
      const along=clamp((pose.x-segment.a.x)*segment.dx+(pose.z-segment.a.z)*segment.dz,0,segment.span);
      const distance=part.start+segment.start+along-part.from;
      if(distance<=0)continue;
      const heading=part.edge.connector?position(part.edge,segment.start+along).yaw:Math.atan2(segment.dx,segment.dz);
      if(Math.cos(angleDifference(heading,pose.yaw))<.5)continue;
      if(Math.hypot(pose.x-segment.a.x-segment.dx*along,pose.z-segment.a.z-segment.dz*along)<2.1)
       consider(distance,other);
     }
    }
   }
  }
  return {gap,leader,leaderSpeed};
 }
 function approachForecast(car,parts){
  const approaches=[];
  const reach=clearRoadTravel(car,giveWayGapSeconds);
  if(car.speed<=.5&&!car.edge.connector&&car.next&&car.junctionEntry?.incoming!==car.edge&&
   !exitClear(car,car.next))return approaches;
  for(let i=0;i<parts.length;i++){
   const part=parts[i],edge=part.edge;
   if(edge.connector)continue;
   if(graph.giveWayIncoming.has(edge))break;
   const arrival=destination(car,edge,car.journey?.edges.indexOf(edge));
   if(arrival&&arrival.along<=edge.length-junctionClearance)break;
   const next=parts[i+1]?.edge.connector?parts[i+1].edge.next:parts[i+1]?.edge;
   const distance=Math.max(0,part.start+edge.length-part.from-junctionClearance);
   if(reach>0&&distance<=reach)approaches.push({car,incoming:edge,next});
   if(!next||!continuesRoad(edge,next))break;
  }
  return approaches;
 }
 // Several short links can form a ring of reservations. Let one car clear
 // its previous junction if the actual route is free, holding its blocker.
 function waitingOn(start,target){
  const seen=new Set();
  for(let car=start;car&&car.speed<=.1&&!seen.has(car);){
   if(car===target)return true;
   seen.add(car);
   car=vehicles.find(other=>other.id===car.blockedBy);
  }
  return false;
 }
 function canBreakCycle(car,other,rule){
  const edge=other.edge;
  if(car.speed>.1||car.blockedBy!==other.id||!waitingOn(other,car)||
   car.stopReason!=='junction-occupied'||
   edge.connector||edge!==other.junctionEntry.outgoing||car.edge.connector||
   recoveryWaiters.has(car.id)||recoveryWaiters.has(other.id)||
   [...recoveryWaiters.values()].some(recovery=>recovery.mover===car||recovery.mover===other))return false;
  const parts=routeParts(car),exit=parts.find(part=>part.edge===rule.outgoing);
  const clearance=Math.min(junctionClearance,rule.outgoing.length-junctionInset(rule.outgoing));
  if(!exit||exit.to<clearance)return false;
  const clear=pose=>!parkingConflict(car,pose)&&!vehicles.some(vehicle=>vehicle!==car&&
   (!vehicle.parked||vehicle.visibleParked)&&Math.hypot(pose.x-vehicle.x,pose.z-vehicle.z)<7&&
   rectanglesOverlap({...pose,w:2.2,d:vehicleLength+.1},{...vehicle,w:2.2,d:vehicleLength+.1}));
  if(!clear(car))return false;
  for(const part of parts){
   const end=part===exit?clearance:part.to;
   for(let along=part.from;along<=end;along+=.1)if(!clear(position(part.edge,along)))return false;
   if(end>=part.from&&!clear(position(part.edge,end)))return false;
   if(part===exit)return true;
  }
  return false;
 }
 function entryBlocked(car,rule,forecasts,accepted){
  if(car.junctionEntry?.incoming===car.edge&&car.junctionEntry.outgoing===car.next)return null;
  let recovery=null;
  const narrowBlocker=singleTrackBlocker(car,rule.outgoing);
  if(narrowBlocker)return {reason:'single-track',leader:narrowBlocker.id,blocker:narrowBlocker};
  const exitBlocker=exitOccupant(car,rule.outgoing);
  if(exitBlocker)return {reason:'blocked-exit',leader:exitBlocker.id};
  const continuation=!rule.marked&&continuesThroughJunction(rule.incoming,rule.outgoing);
  // Keep followers out until a crossing turn can leave a short link.
  if(rule.outgoing.length<2*junctionClearance){
   const opposing=vehicles.find(other=>{
    const link=other.junctionEntry?.outgoing;
    if(other===car||other.parked||link?.from!==rule.outgoing.to||link.to!==rule.outgoing.from)return false;
    // A turn waiting across our lane still occupies only the opposite lane.
    // Its reservation at the previous junction must not stop through traffic.
    const turn=other.edge===link?other.next:other.journey?.edges[other.journey.index+2];
    if(continuation&&turn&&!recoveryWaiters.has(other.id)&&!graph.giveWayIncoming.has(rule.outgoing)&&
     movement(link,turn).crossings.has(rule.incoming))return false;
    const next=car.journey?.edges[car.journey.index+2];
    if(other.next&&next&&continuesThroughJunction(link,other.next)&&continuesThroughJunction(rule.outgoing,next)&&
     !recoveryWaiters.has(other.id))return false;
    return !waitingOn(other,car);
   });
   if(opposing)return {reason:'junction-occupied',leader:opposing.id};
  }
  const obstacle=!continuation&&rule.path&&parkingPathObstacle(car,rule.path);
  if(obstacle)return {reason:'junction-occupied',leader:obstacle.id};
  const conflicts=entry=>{
   if(entry.incoming===rule.incoming||entry.incoming.to!==rule.incoming.to)return false;
   if(entry.outgoing===rule.outgoing)return true;
   if(!entry.path||!rule.path)return false;
   let cached=pathConflicts.get(rule.path);
   if(!cached){cached=new WeakMap();pathConflicts.set(rule.path,cached);}
   if(!cached.has(entry.path))cached.set(entry.path,vehiclePathsOverlap(rule.path,entry.path));
   return cached.get(entry.path);
  };
  const entry=accepted.find(conflicts),committed=vehicles.find(other=>other!==car&&other.junctionEntry&&conflicts(other.junctionEntry));
  if(entry)return {reason:'junction-occupied',leader:entry.carId};
  if(committed&&canBreakCycle(car,committed,rule))recovery=committed;
  if(committed&&!recovery)return {reason:'junction-occupied',leader:committed.id};
  if(recovery){
   const other=vehicles.find(vehicle=>vehicle!==car&&vehicle!==recovery&&vehicle.junctionEntry&&conflicts(vehicle.junctionEntry));
   if(other)return {reason:'junction-occupied',leader:other.id};
  }
  if(continuation)return recovery?{recovery}:null;
  for(const approach of forecasts){
   if(approach.car===car||approach.incoming.to!==rule.incoming.to)continue;
   // A give-way line controls conflicting movements, not the whole road.
   if(rule.marked&&approach.next&&!conflicts(movement(approach.incoming,approach.next)))continue;
   // A stationary queue waiting on us cannot reach the crossing first.
   if(waitingOn(approach.car,car)||recovery&&waitingOn(approach.car,recovery))continue;
   if(!rule.marked&&(!rule.crossings.has(approach.incoming)||approach.next&&!continuesThroughJunction(approach.incoming,approach.next)))continue;
   if(followingObstacle(approach.car).gap<=followingStopGap+.01||singleTrackBlocked(approach.car,approach.next)||
    approach.car.speed<=.5&&parkingObstacle(approach.car,routeParts(approach.car)).distance<=.01)continue;
   if(approach.car.speed<=.5&&approach.car.edge===approach.incoming&&approach.next&&!approach.car.junctionEntry){
    if(!exitClear(approach.car,approach.next))continue;
    // A stopped priority turn cannot proceed until this obstructing car clears.
    const priority=movement(approach.incoming,approach.next);
    if(!priority.marked&&!continuesThroughJunction(priority.incoming,priority.outgoing)&&
     priority.path&&parkingPathObstacle(approach.car,priority.path)===car)continue;
   }
   return {reason:rule.marked?'give-way':'crossing-traffic',leader:approach.car.id};
  }
  return recovery?{recovery}:null;
 }
 function parkingObstacle(car,parts){
  if(!parking&&!visitLots.length)return {distance:Infinity};
  if(!parkingObstacles.length&&!vehicles.some(other=>other!==car&&
   (other.visibleParked||other.phase==='arriving'||other.phase==='departing'||other.journey?.arrival)&&
   Math.abs(other.x-car.x)<100&&Math.abs(other.z-car.z)<100))return {distance:Infinity};
  const points=[],obstacles=new Set();
  for(const other of vehicles){
   if(other===car||other.parked)continue;
   // Reserve only manoeuvres in progress. A car still waiting to park
   // must let traffic clear its path before it starts turning.
   if((other.phase==='departing'||other.phase==='arriving')&&Math.hypot(other.x-car.x,other.z-car.z)<24)
    obstacles.add(other);
  }
  const arrival=destination(car);
  if(arrival?.spot&&arrival.along-car.along<12)for(const other of vehicles){
   if(other===car||other.phase!=='departing'&&other.phase!=='arriving')continue;
   const poses=remainingManoeuvre(other),path=car.journey.arrival;
   if(path&&poses.some(pose=>{
    for(let along=0;along<=Math.ceil(path.length);along++)if(vehicleOverlap(pose,position(path,Math.min(path.length,along))))return true;
    return false;
   }))obstacles.add(other);
  }
  for(const part of parts){
   const end=Math.min(part.to,part.from+12-part.start);
   for(let along=part.from;along<=end;along+=.5){
    const pose=position(part.edge,along);
    points.push({pose,distance:part.start+along-part.from});
    const obstacle=parkingConflict(car,pose,true);
    if(obstacle)obstacles.add(obstacle);
   }
  }
  const sweeps=[...obstacles].map(other=>({id:other.id,poses:other.phase==='departing'||other.phase==='arriving'?
   remainingManoeuvre(other):[other]}));
  for(const point of points)for(const sweep of sweeps)if(sweep.poses.some(pose=>vehicleOverlap(point.pose,pose)))
   return {distance:Math.max(0,point.distance-.5-followingStopGap),leader:sweep.id};
  return {distance:Infinity};
 }
 function drivingDecision(car,parts,forecasts,accepted){
  const waiting=recoveryWaiters.get(car.id);
  if(waiting)return {target:0,distance:0,reason:'junction-occupied',blockedBy:waiting.mover.id};
  const {gap,leader,leaderSpeed}=followingObstacle(car,parts),arrival=destination(car);
  let target=car.maxSpeed,distance=Infinity,reason=null,blockedBy=null,recovery=null;
  const limit=(type,metres,speed,obstacle=null)=>{
   if(metres<distance){distance=Math.max(0,metres);reason=type;blockedBy=obstacle;}
   target=Math.min(target,speed);
  };
  if(gap<12){
   // Match a moving leader without waiting for a second gap to open.
   // The distance limit still enforces the bumper clearance every tick.
   const room=Math.max(0,gap-followingStopGap);
   limit('queue',room,leaderSpeed+room*.9,leader);
  }
  if(!car.edge.connector&&car.next){
   const rule=movement(car.edge,car.next,car);
   const blocked=entryBlocked(car,rule,forecasts,accepted);
   if(blocked?.reason){
    const blocker=blocked.reason==='single-track'||blocked.reason==='junction-occupied'?
     blocked.blocker??vehicles.find(other=>other.id===blocked.leader):null;
    const stop=Math.max(priorityStopDistance(car.edge),blockerStopDistance(car.edge,blocker));
    const metres=Math.max(0,car.edge.length-stop-car.along);
    limit(blocked.reason,metres,Math.sqrt(16*metres),blocked.leader);
   }else if(blocked?.recovery)recovery=blocked.recovery;
   if(singleTrackBlocked(car,car.next)){
    const metres=Math.max(0,car.edge.length-junctionClearance-car.along);
    limit('single-track',metres,Math.sqrt(16*metres));
   }
  }
  const obstacle=parkingObstacle(car,parts);
  if(Number.isFinite(obstacle.distance))limit('parking',obstacle.distance,Math.sqrt(16*obstacle.distance),obstacle.leader);
  // Acute approaches can overlap a major lane before the give-way line.
  if(!car.edge.connector&&graph.giveWayIncoming.has(car.edge)&&car.edge.length-car.along<20){
   const current=position(car.edge,car.along);
   const departures=vehicles.filter(other=>other!==car&&!other.parked&&
    graph.throughOutgoing.has(other.edge.connector?other.edge.next:other.edge)&&
    Math.hypot(current.x-other.x,current.z-other.z)<20);
   if(departures.length)for(const part of parts){
    if(part.start>=8)break;
    const end=Math.min(part.to,part.from+8-part.start);
    for(let along=part.from+.5;along<=end;along+=.5){
     const pose=position(part.edge,along),other=departures.find(vehicle=>vehicleOverlap(pose,vehicle));
     if(other){
      const gap=Math.max(0,part.start+along-part.from-.5);
      limit('junction-occupied',gap,Math.sqrt(16*gap),other.id);
      break;
     }
    }
   }
  }
  if(arrival){
   const metres=Math.max(0,arrival.along-car.along);
   limit('destination',metres,Math.sqrt(10*metres));
  }else if(!car.edge.connector&&car.next===null){
   const metres=Math.max(0,car.edge.length-1-car.along);
   limit('road-end',metres,Math.sqrt(10*metres));
  }
  return {target,distance,reason,blockedBy,recovery};
 }
 function update(dt){
  dt=Math.min(.1,Math.max(0,dt));
  const parkedVehicles=vehicles.filter(v=>v.parked&&!v.parkingVisit);
  parkedVehicles.push(...vehicles.filter(v=>v.parked&&v.parkingVisit).sort((a,b)=>a.parkedTime-b.parkedTime));
  for(const v of parkedVehicles){
   v.parkedTime-=dt;
   if(v.parkedTime>0)continue;
   if(v.parkingVisit){
    const {home,lot}=v.parkingVisit,leaving=v.place===lot;
    let journey,target,nextLot;
    const lots=leaving?[home]:v.parkingVisit.lots??[lot],start=leaving?0:v.parkingVisit.nextLot??0;
    for(let i=0;i<lots.length;i++){
     const index=(start+i)%lots.length;
     target=planner.places.get(lots[index]);
     if(leaving&&!target.hasParking)journey=planner.trip(lot,home,v.spot.id);
     else for(const bay of orderedBays(target)){
      if(occupied.has(bay.id))continue;
      const trip=planner.trip(v.place,target.id,v.spot?.id,bay.id);
      if(trip&&planner.trip(target.id,v.place,bay.id,v.spot?.id)&&destinationPathClear(v,parkingConnector(trip.destination))){journey=trip;break;}
     }
     if(journey){nextLot=(index+1)%lots.length;break;}
    }
    if(!journey||!departureClear(v,journey.start))continue;
    const departure=v.visibleParked&&v.spot?parkingConnector(journey.start,true):null;
    const arrival=journey.destination.spot?parkingConnector(journey.destination):null;
    if(departure){
     if(parkingAccess.has(v.spot.lotId)||!manoeuvreClear(v,departure))continue;
     parkingAccess.set(v.spot.lotId,v.id);
     v.phase='departing';v.manoeuvreAlong=0;
    }else{
     Object.assign(v,position(journey.start.edge,journey.start.along));
     v.phase='driving';
    }
    if(!leaving){v.parkingVisit.lot=target.id;v.parkingVisit.nextLot=nextLot;}
    if(journey.destination.spot)reserveBay(journey.destination.spot,v.id);
    v.journey={...journey,index:0,history:[],traceStart:journey.start.along,
     ...(departure?{departure}:{}),...(arrival?{arrival}:{})};
    v.edge=journey.start.edge;v.along=journey.start.along;v.next=undefined;
    v.speed=0;v.parked=false;
    continue;
   }
   if(parking){
    if(!v.pendingTo){
     const next=nextTrip(v.driver,v.place,v.spot?.id);
     if(!next)throw Error('Resident has no reachable return journey.');
     v.pendingTo=next.toId;
    }
    let journey;
    const destination=planner.places.get(v.pendingTo);
    if(!destination.hasParking)journey=planner.trip(v.place,v.pendingTo,v.spot?.id);
    for(const bay of orderedBays(destination)){
     if(occupied.has(bay.id)&&occupied.get(bay.id)!==v.id)continue;
     const trip=planner.trip(v.place,v.pendingTo,v.spot?.id,bay.id);
     if(trip&&planner.trip(v.pendingTo,v.place,bay.id,v.spot?.id)&&destinationPathClear(v,parkingConnector(trip.destination))){journey=trip;break;}
    }
    if(!journey||v.spot&&parkingAccess.has(v.spot.lotId)||!departureClear(v,journey.start))continue;
    const departure=v.spot?parkingConnector(journey.start,true):null;
    const arrival=journey.destination.spot?parkingConnector(journey.destination):null;
    if(departure&&!manoeuvreClear(v,departure))continue;
    if(journey.destination.spot)reserveBay(journey.destination.spot,v.id);
    if(v.spot)parkingAccess.set(v.spot.lotId,v.id);
    v.journey={...journey,index:0,history:[],traceStart:journey.start.along,
     ...(departure?{departure}:{}),...(arrival?{arrival}:{})};
    v.edge=journey.start.edge;v.along=journey.start.along;v.next=undefined;
    if(!departure)Object.assign(v,position(v.edge,v.along));
    v.phase=departure?'departing':'driving';v.manoeuvreAlong=0;v.speed=0;v.parked=false;v.pendingTo=null;
    continue;
   }
   const journey=nextTrip(v.driver,v.place);
   if(!journey)throw Error('Resident has no reachable return journey.');
   if(!departureClear(v,journey.start))continue;
   v.journey=journey;v.edge=journey.start.edge;v.along=journey.start.along;
   v.next=undefined;v.speed=0;v.parked=false;
   Object.assign(v,position(v.edge,v.along));
  }
  for(const v of vehicles)if(v.phase==='departing'||v.phase==='arriving'){
   const path=v.phase==='departing'?v.journey.departure:v.journey.arrival;
   const next=Math.min(path.length,v.manoeuvreAlong+2*dt),pose=position(path,next);
   const obstacle=parkingConflict(v,pose);
   if(obstacle){v.stopReason='parking';v.blockedBy=obstacle.id;v.speed=0;continue;}
   v.speed=(next-v.manoeuvreAlong)/dt;v.stopReason=null;v.blockedBy=null;
   v.manoeuvreAlong=next;Object.assign(v,pose);
   if(v.manoeuvreAlong<path.length)continue;
   if(v.phase==='departing'){
    parkingAccess.delete(v.spot.lotId);
    if(v.parkingVisit||v.spot.id!==v.homeSpot)occupied.delete(v.spot.id);
    v.phase='driving';v.speed=0;
   }else{
    v.spot=v.journey.destination.spot;
    parkingAccess.delete(v.spot.lotId);
    v.junctionEntry=null;
    v.place=v.journey.toId;v.journey=null;v.phase=null;v.parked=true;v.visibleParked=true;v.parkedTime=8+rand()*12;v.speed=0;
   }
  }
  const driving=vehicles.filter(v=>!v.parked&&v.phase!=='departing'&&v.phase!=='arriving');
  for(const car of driving){
   // Keep the driver's place while the last opposing car clears the junction.
   car.narrowWait=car.speed<=.1&&!singleTrack(car.edge)&&singleTrack(car.next)&&
    (car.stopReason==='single-track'||car.narrowWait)?(car.narrowWait??0)+dt:0;
   if(!Number.isFinite(car.x))Object.assign(car,position(car.edge,car.along));
   if(!car.edge.connector&&car.next===undefined)
    car.next=car.journey?car.journey.edges[car.journey.index+1]??null:choose(car)??null;
  }
  for(const car of driving){
   if(car.edge.connector||!car.next||car.edge.length-car.along>=12||car.junctionEntry?.incoming===car.edge)continue;
   const cycle=car.speed<=.1&&car.blockedBy&&waitingOn(vehicles.find(other=>other.id===car.blockedBy),car);
   if(!cycle&&exitClear(car,car.next))continue;
   const rule=movement(car.edge,car.next,car);
   if(!cycle&&!rule.marked&&!singleTrackBlocked(car,car.next)&&followingObstacle(car).gap>vehicleLength+followingStopGap)continue;
   let alternative;
   if(car.journey&&planner){
    // Wait for the reserved bay's approach instead of circling the block
    // each time a neighbour pulls out.
    if(car.parkingVisit&&!cycle)continue;
    const options=trafficTurnChoices(graph,car.edge).filter(edge=>edge!==car.next&&exitClear(car,edge)&&
     (!parkingAisles.has(edge)||parkingAisles.get(edge).has(car.journey.destination.edge)));
    const route=planner.continuation(car.edge.to,car.journey.toId,options,car.journey.destination.spot?.id);
    if(route){
     car.journey={...car.journey,edges:[car.edge,...route.edges],destination:route.destination,index:0,
      ...(route.destination.spot?{arrival:parkingConnector(route.destination)}:{})};
     alternative=route.edges[0];
    }
   }else if(!car.journey)alternative=choose(car,true);
   if(alternative)car.next=alternative;
  }
  // Re-evaluate the hold at the next junction when a link is shorter than two clearances.
  for(const [id,recovery] of recoveryWaiters)if(!driving.includes(recovery.mover)||
   recovery.mover.junctionEntry?.incoming!==recovery.incoming||
   recovery.mover.edge===recovery.mover.junctionEntry?.outgoing&&
   recovery.mover.edge.length-recovery.mover.along<=junctionClearance)recoveryWaiters.delete(id);
  const forecasts=driving.flatMap(car=>approachForecast(car,routeParts(car))),accepted=[];
  driving.sort((a,b)=>(a.edge.length-a.along)-(b.edge.length-b.along)||a.id.localeCompare(b.id));
  for(const car of driving){
   const parts=routeParts(car),decision=drivingDecision(car,parts,forecasts,accepted),arrival=destination(car);
   car.stopReason=decision.reason;car.blockedBy=decision.blockedBy;
   car.speed=decision.target<car.speed?Math.max(decision.target,car.speed-8*dt):Math.min(decision.target,car.speed+acceleration*dt);
   let advance=Math.min(car.speed*dt,decision.distance);
   if(car.edge.connector)advance=connectorTravel(car.edge,car.along,advance,dt);
   else if(car.edge.segments.length>1&&Number.isFinite(car.yaw)&&advance>0){
    const to=Math.min(car.along+advance,car.edge.length-junctionInset(car.edge,car.next));
    const bend=Math.abs(angleDifference(car.yaw,position(car.edge,to).yaw));
    if(bend>steeringRate*dt)advance*=steeringRate*dt/bend;
   }
   if(advance<car.speed*dt)car.speed=advance/dt;
   if(advance>0&&decision.recovery)recoveryWaiters.set(decision.recovery.id,{mover:car,incoming:car.edge});
   if(advance>0&&!car.edge.connector&&car.next&&car.along+advance>car.edge.length-junctionClearance){
    const rule=movement(car.edge,car.next,car);
    car.junctionEntry=rule;
    accepted.push({...rule,carId:car.id});
   }
   car.along+=advance;
   if(arrival&&car.along>=arrival.along-1e-6){
    car.speed=0;Object.assign(car,position(car.edge,car.along));
    if(arrival.spot){
     if(parkingAccess.has(arrival.spot.lotId)||!manoeuvreClear(car,car.journey.arrival))continue;
     parkingAccess.set(arrival.spot.lotId,car.id);
     car.journey.history.push({edge:car.edge,from:car.journey.traceStart,to:car.along});
     car.phase='arriving';car.manoeuvreAlong=0;
    }else{
     car.place=car.journey.toId;car.journey=null;car.parked=true;car.junctionEntry=null;
     car.visibleParked=false;car.spot=null;
     car.parkedTime=8+rand()*12;
    }
    continue;
   }
   const end=car.edge.connector?car.edge.length:car.next?car.edge.length-junctionInset(car.edge,car.next):car.edge.length-1;
   if(car.along>=end&&car.next!==null){
    const overflow=car.along-end;
    if(car.journey)car.journey.history.push({edge:car.edge,from:car.journey.traceStart,to:end});
    if(car.edge.connector){
     const path=car.edge;
     car.edge=path.next;car.along=path.nextAlong+overflow;car.next=undefined;
     if(car.journey){car.journey.index++;car.journey.traceStart=path.nextAlong;}
     const bay=destination(car);
     if(bay)car.along=Math.min(car.along,bay.along);
    }else if(car.next){
     const next=car.next,path=junctionConnector(car.edge,next,car.edge.to,car.id,destination(car,next,car.journey?.index+1)?.along);
     car.edge=path??next;car.next=undefined;
     car.along=path?connectorTravel(path,0,overflow,dt*overflow/(advance||1)):junctionExit(next)+overflow;
     if(car.journey){car.journey.traceStart=path?0:junctionExit(next);if(!path)car.journey.index++;}
    }
   }
   if(!car.edge.connector&&car.junctionEntry?.incoming!==car.edge&&car.along>=junctionClearance)car.junctionEntry=null;
   const pose=position(car.edge,car.along);
   if(Number.isFinite(car.yaw))pose.yaw=car.yaw+clamp(angleDifference(car.yaw,pose.yaw),-steeringRate*dt,steeringRate*dt);
   Object.assign(car,pose);
  }
  return vehicles;
 }
 return {vehicles,update,graph,priorityStopDistance};
}
