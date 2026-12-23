import {roadStyle,wayPoints} from './road-vectors.js';
import {createResidentJourneyPlanner,trafficTurnChoices} from './traffic-journeys.js';
import {rectanglesOverlap} from './driving.js';
import {junctionClearance,vehicleLength,roadPriority,throughArms} from './traffic-rules.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function random(seed){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};}
const angleDifference=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
// Begin turns before the node so right turns do not loop around the offset lane endpoints.
const junctionInset=edge=>Math.min(4,edge.length/3);
// Complete the turn before the nose of an opposing car waiting at its line.
const junctionExit=edge=>Math.min(junctionClearance-vehicleLength,edge.length/3);
const followingStopGap=2.5;
const giveWayGapSeconds=5;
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
function junctionConnector(incoming,outgoing,node,id){
 let start=position(incoming,incoming.length-junctionInset(incoming)),nextAlong=junctionExit(outgoing),end=position(outgoing,nextAlong),distance=Math.hypot(end.x-start.x,end.z-start.z);
 if(distance<.03)return null;
 let turn=angleDifference(start.yaw,end.yaw),handle=Math.min(3.2,distance/(3*Math.cos(turn/4)**2)),points=[];
 let c1={x:start.x+Math.sin(start.yaw)*handle,z:start.z+Math.cos(start.yaw)*handle},c2={x:end.x-Math.sin(end.yaw)*handle,z:end.z-Math.cos(end.yaw)*handle};
 for(let i=0;i<=32;i++){
  let t=i/32,u=1-t;
  const tangent=k=>u*u*(c1[k]-start[k])+2*u*t*(c2[k]-c1[k])+t*t*(end[k]-c2[k]);
  points.push({yaw:Math.atan2(tangent('x'),tangent('z')),x:u*u*u*start.x+3*u*u*t*c1.x+3*u*t*t*c2.x+t*t*t*end.x,z:u*u*u*start.z+3*u*u*t*c1.z+3*u*t*t*c2.z+t*t*t*end.z});
 }
 let path=pathLength(points);
 return {id:`junction:${node}:${id}`,from:node,to:node,offset:0,connector:true,incoming,next:outgoing,nextAlong,...path};
}

function pathsCross(first,second){
 for(const a of first.segments)for(const b of second.segments){
  const ax=a.b.x-a.a.x,az=a.b.z-a.a.z,bx=b.b.x-b.a.x,bz=b.b.z-b.a.z;
  const divisor=ax*bz-az*bx;
  if(Math.abs(divisor)<1e-9)continue;
  const x=b.a.x-a.a.x,z=b.a.z-a.a.z;
  const t=(x*bz-z*bx)/divisor,u=(x*az-z*ax)/divisor;
  if(t>=0&&t<=1&&u>=0&&u<=1)return true;
 }
 return false;
}

function parkingConnector(anchor,reverse=false){
 const start=position(anchor.edge,anchor.along),end=anchor.spot;
 const distance=Math.hypot(end.x-start.x,end.z-start.z),handle=Math.min(5,distance/2),points=[];
 const c1={x:start.x+Math.sin(start.yaw)*handle,z:start.z+Math.cos(start.yaw)*handle};
 const c2={x:end.x-Math.sin(end.yaw)*handle,z:end.z-Math.cos(end.yaw)*handle};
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
  appendSection(green,edge,vehicle.edge.nextAlong,index===journey.edges.length-1?journey.destination.along:edge.length-junctionInset(edge));
 }else appendSection(green,edge,vehicle.along,index===journey.edges.length-1?journey.destination.along:edge.length-junctionInset(edge));
 for(index++;index<journey.edges.length;index++){
  const next=journey.edges[index],connector=junctionConnector(edge,next,edge.to,vehicle.id);
  if(connector)appendSection(green,connector,0,connector.length);
  appendSection(green,next,junctionExit(next),index===journey.edges.length-1?journey.destination.along:next.length-junctionInset(next));
  edge=next;
 }
 if(journey.arrival)appendSection(green,journey.arrival,0,journey.arrival.length);
 return {id:vehicle.id,fromId:journey.fromId,toId:journey.toId,red,green};
}

export function createTrafficGraph(points,ways,{parkingAreas=[]}={}){
 let edges=[],outgoing=new Map();
 const parkingBounds=parkingAreas.filter(area=>area.points?.length).map(area=>({
  minX:Math.min(...area.points.map(p=>p.x))-6,maxX:Math.max(...area.points.map(p=>p.x))+6,
  minZ:Math.min(...area.points.map(p=>p.z))-6,maxZ:Math.max(...area.points.map(p=>p.z))+6
 }));
 const nearParking=id=>{
  const p=points[id];
  return parkingBounds.some(b=>p.x>=b.minX&&p.x<=b.maxX&&p.z>=b.minZ&&p.z<=b.maxZ);
 };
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
  // Keep parking-side nodes so manoeuvres retain their local access geometry.
  let end=i+1;
  while(end<way.segments.length&&degree.get(way.nodes[end])===2&&(way.osm||!nearParking(way.nodes[end]))&&
        (way.segments[end].roadType??way.roadType)===type)end++;
  const from=way.nodes[i],to=way.nodes[end];
  const line=wayPoints({nodes:way.nodes.slice(i,end+1),segments:way.segments.slice(i,end)},points);
  const direction=way.osm?.tags.oneway;
  const forwardOnly=['yes','1','true'].includes(direction),reverseOnly=direction==='-1';
  const style=roadStyle(way,type),offset=forwardOnly||reverseOnly?0:style.width*.24;
  function lane(path,suffix,a,b){
   const shape=lanePath(path,offset);
   const centre=pathLength(path).segments;
   if(shape.length>(way.osm?0:3))add({id:way.id+':'+i+':'+suffix,wayId:way.id,from:a,to:b,width:style.width,rank:style.rank??3,
    priority:roadPriority(type==='mapped'?way.osm?.tags?.highway:type,style.rank??3),
    startDirection:{dx:centre[0].dx,dz:centre[0].dz},endDirection:{dx:centre.at(-1).dx,dz:centre.at(-1).dz},
    offset:0,laneOffset:offset,...shape});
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
 return {edges,outgoing,throughIncoming,throughOutgoing,giveWayIncoming};
}

export function createTrafficSimulation(points,ways,{count=36,seed=7401,scaleToRoads=false,residentTown,parkingVisits}={}){
 const graph=createTrafficGraph(points,ways,{parkingAreas:[...(residentTown?.parking??[]),...(parkingVisits?.features??[])]});
 const rand=random(seed),vehicles=[],movements=new Map();
 let serial=0;
 function continuesRoad(incoming,outgoing){
  return outgoing.to!==incoming.from&&(incoming.wayId===outgoing.wayId||
   graph.throughIncoming.has(incoming)&&graph.throughOutgoing.has(outgoing)||trafficTurnChoices(graph,incoming).length===1);
 }
 function movement(incoming,outgoing){
  const key=JSON.stringify([incoming.id,outgoing.id]);
  if(movements.has(key))return movements.get(key);
  const path=junctionConnector(incoming,outgoing,incoming.to,'movement');
  const rule={incoming,outgoing,path,marked:graph.giveWayIncoming.has(incoming),
   continuation:continuesRoad(incoming,outgoing),crossings:new Set()};
  movements.set(key,rule);
  if(!rule.continuation&&!rule.marked&&path)for(const opposing of graph.edges){
   if(opposing===incoming||opposing.to!==incoming.to||graph.giveWayIncoming.has(opposing))continue;
   const exit=trafficTurnChoices(graph,opposing).find(edge=>continuesRoad(opposing,edge));
   if(!exit)continue;
   const straight=junctionConnector(opposing,exit,opposing.to,'opposing');
   if(straight&&pathsCross(path,straight))rule.crossings.add(opposing);
  }
  return rule;
 }
 function singleTrackBlocked(car,edge){
  if(!edge||edge.laneOffset===0||edge.laneOffset*2>=2.1)return false;
  const corridor=[],seen=new Set();
  let current=edge,deadEnd=false;
  while(current&&current.laneOffset>0&&current.laneOffset*2<2.1&&!seen.has(current)){
   corridor.push(current);seen.add(current);
   const choices=trafficTurnChoices(graph,current);
   deadEnd=choices.every(next=>next.to===current.from);
   if(deadEnd)break;
   const index=car?.journey?.edges.indexOf(current);
   current=index>=0?car.journey.edges[index+1]:choices.length===1?choices[0]:null;
  }
  const occupied=road=>corridor.some(target=>road.wayId===target.wayId&&road.from===target.to&&road.to===target.from||
   deadEnd&&road===target);
  return vehicles.some(other=>other!==car&&!other.parked&&(
   occupied(other.edge)||other.edge.connector&&occupied(other.edge.next)||
   other.junctionEntry&&occupied(other.junctionEntry.outgoing)));
 }
 const parking=Array.isArray(residentTown?.parking),occupied=new Map(),parkingAccess=new Map();
 const visitLots=parkingVisits?.features??[];
 let parkingObstacles=[];
 const planner=residentTown?createResidentJourneyPlanner(graph,residentTown.records,residentTown.town,residentTown.parking,visitLots):null;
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
  const manoeuvres=vehicles.filter(other=>other!==car&&(other.phase==='departing'||other.phase==='arriving'))
   .flatMap(other=>remainingManoeuvre(other).map(pose=>({...pose,id:other.id})));
  const steps=Math.ceil(path.length);
  for(let i=1;i<=steps;i++){
   const pose=position(path,path.length*i/steps);
   const obstacle=parkingConflict(car,pose)||manoeuvres.find(other=>vehicleOverlap(pose,other));
   if(obstacle)return obstacle;
  }
  return null;
 }
 function parkingPathClear(car,path){return !parkingPathObstacle(car,path);}
 function vehicleOverlap(first,second){
  return Math.hypot(first.x-second.x,first.z-second.z)<6&&
   rectanglesOverlap({...first,w:2.1,d:vehicleLength},{...second,w:2.1,d:vehicleLength});
 }
 function remainingManoeuvre(car){
  const path=car.phase==='departing'?car.journey.departure:car.journey.arrival;
  const steps=Math.ceil(path.length-car.manoeuvreAlong),poses=[];
  for(let i=0;i<=steps;i++)poses.push(position(path,Math.min(path.length,car.manoeuvreAlong+i)));
  return poses;
 }
 function manoeuvreClear(car,path){
  if(!parkingPathClear(car,path))return false;
  const poses=[];
  for(let along=0;along<=Math.ceil(path.length);along++)poses.push(position(path,Math.min(path.length,along)));
  const seconds=path.length/2+1;
  for(const other of vehicles){
   if(other===car||other.parked||other.phase==='departing'||other.phase==='arriving')continue;
   if(!car.parked&&other.edge===car.edge&&other.along<car.along)continue;
   if(graph.giveWayIncoming.has(other.edge)&&other.along<=other.edge.length-junctionClearance)continue;
   if(followingObstacle(other).gap<=followingStopGap+.01||singleTrackBlocked(other,other.next))continue;
   const acceleration=Math.min(seconds,Math.max(0,(other.maxSpeed-other.speed)/2));
   const travel=other.speed*acceleration+acceleration**2+other.maxSpeed*(seconds-acceleration);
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
   const home=parking?planner.places.get(driver.home)?.bays.find(bay=>!occupied.has(bay.id)):null;
   if(parking&&!home)continue;
   const journey=nextTrip(driver,driver.home,home?.id);
   if(parking){
    if(!journey)continue;
    const id=`traffic-${serial}`,edge=journey.start.edge,along=journey.start.along;
    occupied.set(home.id,id);
    vehicles.push({id,seed:seed+serial++,driver,edge,along,homeSpot:home.id,spot:home,
     place:driver.home,parked:true,visibleParked:true,parkedTime:rand()*8,speed:0,
     maxSpeed:edge.length>45?9:7,x:home.x,z:home.z,yaw:home.yaw});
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
  const visitorHomes=new Set();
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
     const out=planner.trip(feature.id,id,spot.id),back=planner.trip(id,feature.id,undefined,spot.id);
     if(!out||!back)continue;
     const edge=back.start.edge,inside=edge.wayId===anchor.edge.wayId;
     const used=visitor&&visitorHomes.has(id);
     const value=out.score+back.score;
     if(!best||bestInside&&!inside||bestInside===inside&&(bestUsed&&!used||bestUsed===used&&value<score)){
      best=id;score=value;bestInside=inside;bestUsed=used;
     }
    }
    return best;
   }
   for(const spot of lot.bays){
    const source=(parkingVisits.records??[]).find(record=>record.kind==='hatchback'&&
     Math.hypot(record.x-spot.x,record.z-spot.z)<.75);
    if(!source)continue;
    occupied.set(spot.id,source.id);
    const home=homeFor(spot);
    if(!home){console.warn(`No reachable round trip for parked car ${source.id}.`);continue;}
    const anchor=lot.anchors.find(item=>item.spot.id===spot.id);
    vehicles.push({id:`traffic-${serial++}`,sourceId:source.id,kind:source.kind,seed:source.seed,
     parkingVisit:{home,lot:feature.id},place:feature.id,spot,edge:anchor.edge,along:anchor.along,
     parked:true,visibleParked:true,parkedTime:10+rand()*30,speed:0,maxSpeed:7,
     x:spot.x,z:spot.z,yaw:spot.yaw});
   }
   const available=lot.bays.find(spot=>!occupied.has(spot.id));
   if(!available)continue;
   const home=homeFor(available,true);
   if(!home)continue;
   visitorHomes.add(home);
   const trip=planner.trip(home,feature.id,undefined,available.id),pose=position(trip.start.edge,trip.start.along);
   vehicles.push({id:`traffic-${serial}`,seed:seed+serial++,kind:'car',parkingVisit:{home,lot:feature.id},
    place:home,edge:trip.start.edge,along:trip.start.along,parked:true,visibleParked:false,
    parkedTime:20+rand()*20,speed:0,maxSpeed:7,...pose});
  }
  const adopted=new Set(vehicles.map(vehicle=>vehicle.sourceId).filter(Boolean));
  const bays=visitLots.flatMap(feature=>planner.places.get(feature.id).bays);
  parkingObstacles=(parkingVisits.records??[]).filter(record=>record.kind==='hatchback'&&!adopted.has(record.id)&&
   bays.some(bay=>Math.hypot(record.x-bay.x,record.z-bay.z)<.75));
 }
 function exitClear(car,edge){
  return !singleTrackBlocked(car,edge)&&!vehicles.some(other=>other!==car&&!other.parked&&
   other.edge===edge&&other.along<junctionClearance+vehicleLength+followingStopGap);
 }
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
  const parts=[],seen=new Set(),horizon=Math.max(32,car.speed*giveWayGapSeconds+junctionClearance);
  let edge=car.edge,from=car.along,index=car.journey?.index??0,start=0;
  while(edge&&!seen.has(edge)&&start<horizon){
   seen.add(edge);
   const arrival=destination(car,edge,index);
   const to=edge.connector?edge.length:arrival?arrival.along:edge.length-junctionInset(edge);
   parts.push({edge,from,to,start});
   start+=Math.max(0,to-from);
   if(arrival)break;
   if(edge.connector){from=edge.nextAlong;edge=edge.next;index++;}
   else{
    const choices=trafficTurnChoices(graph,edge);
    const next=car.journey?car.journey.edges[index+1]:edge===car.edge?car.next:choices.length===1?choices[0]:null;
    if(!next)break;
    const path=movement(edge,next).path;
    if(path){edge=path;from=0;}
    else{edge=next;from=junctionExit(next);index++;}
   }
  }
  return parts;
 }
 function followingObstacle(car,parts=routeParts(car)){
  let gap=Infinity,leader=null;
  const consider=(distance,other)=>{
   if(distance>0&&distance-vehicleLength<gap){gap=distance-vehicleLength;leader=other.id;}
  };
  for(const other of vehicles){
   if(other===car||other.parked||other.phase==='departing'||other.phase==='arriving')continue;
   for(const part of parts){
    const same=part.edge===other.edge||part.edge.connector&&other.edge.connector&&
     part.edge.incoming===other.edge.incoming&&part.edge.next===other.edge.next;
    if(same){
     const distance=part.start+other.along-part.from;
     consider(distance,other);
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
  return {gap,leader};
 }
 function approachForecast(car,parts){
  const approaches=[];
  for(let i=0;i<parts.length;i++){
   const part=parts[i],edge=part.edge;
   if(edge.connector)continue;
   if(graph.giveWayIncoming.has(edge))break;
   const arrival=destination(car,edge,car.journey?.edges.indexOf(edge));
   if(arrival&&arrival.along<=edge.length-junctionClearance)break;
   const next=parts[i+1]?.edge.connector?parts[i+1].edge.next:parts[i+1]?.edge;
   const distance=Math.max(0,part.start+edge.length-part.from-junctionClearance);
   const seconds=car.speed>.5?distance/car.speed:car.maxSpeed>0?Math.sqrt(distance):Infinity;
   if(seconds<=giveWayGapSeconds)approaches.push({car,incoming:edge,next,seconds});
   if(!next||!continuesRoad(edge,next))break;
  }
  return approaches;
 }
 function entryBlocked(car,rule,forecasts,accepted){
  if(!rule.marked&&rule.continuation)return null;
  if(car.junctionEntry?.incoming===car.edge&&car.junctionEntry.outgoing===car.next)return null;
  if(!exitClear(car,rule.outgoing))return {reason:'blocked-exit'};
  const obstacle=rule.path&&parkingPathObstacle(car,rule.path);
  if(obstacle)return {reason:'junction-occupied',leader:obstacle.id};
  const conflicts=entry=>entry.incoming!==rule.incoming&&entry.incoming.to===rule.incoming.to&&
   (entry.outgoing===rule.outgoing||entry.path&&rule.path&&pathsCross(entry.path,rule.path));
  const entry=accepted.find(conflicts),committed=vehicles.find(other=>other!==car&&other.junctionEntry&&conflicts(other.junctionEntry));
  if(entry||committed)return {reason:'junction-occupied',leader:committed?.id??entry.carId};
  for(const approach of forecasts){
   if(approach.car===car||approach.incoming.to!==rule.incoming.to)continue;
   if(!rule.marked&&(!rule.crossings.has(approach.incoming)||approach.next&&!continuesRoad(approach.incoming,approach.next)))continue;
   if(followingObstacle(approach.car).gap<=followingStopGap+.01||singleTrackBlocked(approach.car,approach.next)||
    approach.car.speed<=.5&&parkingObstacle(approach.car,routeParts(approach.car)).distance<=.01)continue;
   return {reason:rule.marked?'give-way':'crossing-traffic',leader:approach.car.id};
  }
  return null;
 }
 function parkingObstacle(car,parts){
  if(!parking&&!visitLots.length)return {distance:Infinity};
  const points=[],obstacles=new Set();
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
  const sweeps=[...obstacles].map(other=>({id:other.id,poses:other.phase==='departing'||other.phase==='arriving'?remainingManoeuvre(other):[other]}));
  for(const point of points)for(const sweep of sweeps)if(sweep.poses.some(pose=>vehicleOverlap(point.pose,pose)))
   return {distance:Math.max(0,point.distance-.5-followingStopGap),leader:sweep.id};
  return {distance:Infinity};
 }
 function drivingDecision(car,parts,forecasts,accepted){
  const {gap,leader}=followingObstacle(car,parts),arrival=destination(car);
  let target=car.maxSpeed,distance=Infinity,reason=null,blockedBy=null;
  const limit=(type,metres,speed,obstacle=null)=>{
   if(metres<distance){distance=Math.max(0,metres);reason=type;blockedBy=obstacle;}
   target=Math.min(target,speed);
  };
  if(gap<12)limit('queue',gap-followingStopGap,Math.max(0,(gap-followingStopGap)*.9),leader);
  if(!car.edge.connector&&car.next){
   const rule=movement(car.edge,car.next);
   const blocked=entryBlocked(car,rule,forecasts,accepted);
   if(blocked){
    const metres=Math.max(0,car.edge.length-junctionClearance-car.along);
    limit(blocked.reason,metres,Math.sqrt(16*metres),blocked.leader);
   }
   if(singleTrackBlocked(car,car.next)){
    const metres=Math.max(0,car.edge.length-junctionClearance-car.along);
    limit('single-track',metres,Math.sqrt(16*metres));
   }
  }
  const obstacle=parkingObstacle(car,parts);
  if(Number.isFinite(obstacle.distance))limit('parking',obstacle.distance,Math.sqrt(16*obstacle.distance),obstacle.leader);
  if(arrival){
   const metres=Math.max(0,arrival.along-car.along);
   limit('destination',metres,Math.sqrt(10*metres));
  }else if(!car.edge.connector&&car.next===null){
   const metres=Math.max(0,car.edge.length-1-car.along);
   limit('road-end',metres,Math.sqrt(10*metres));
  }
  return {target,distance,reason,blockedBy};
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
    let journey;
    if(leaving)journey=planner.trip(lot,home,v.spot.id);
    else for(const bay of planner.places.get(lot).bays){
     if(occupied.has(bay.id))continue;
     const trip=planner.trip(home,lot,undefined,bay.id);
     if(trip&&planner.trip(lot,home,bay.id)&&parkingPathClear(v,parkingConnector(trip.destination))){journey=trip;break;}
    }
    if(!journey||!departureClear(v,journey.start))continue;
    if(leaving){
     const departure=parkingConnector(journey.start,true);
     if(parkingAccess.has(v.spot.lotId)||!manoeuvreClear(v,departure))continue;
     parkingAccess.set(v.spot.lotId,v.id);
     v.journey={...journey,index:0,history:[],traceStart:journey.start.along,departure};
     v.phase='departing';v.manoeuvreAlong=0;
    }else{
     occupied.set(journey.destination.spot.id,v.id);
     v.journey={...journey,index:0,history:[],traceStart:journey.start.along,arrival:parkingConnector(journey.destination)};
     Object.assign(v,position(journey.start.edge,journey.start.along));
     v.phase='driving';
    }
    v.edge=journey.start.edge;v.along=journey.start.along;v.next=undefined;
    v.speed=0;v.parked=false;
    continue;
   }
   if(parking){
    if(!v.pendingTo){
     const next=nextTrip(v.driver,v.place,v.spot.id);
     if(!next)throw Error('Resident has no reachable return journey.');
     v.pendingTo=next.toId;
    }
    let journey;
    for(const bay of planner.places.get(v.pendingTo).bays){
     if(occupied.has(bay.id)&&occupied.get(bay.id)!==v.id)continue;
     const trip=planner.trip(v.place,v.pendingTo,v.spot.id,bay.id);
     if(trip&&planner.trip(v.pendingTo,v.place,bay.id,v.spot.id)&&parkingPathClear(v,parkingConnector(trip.destination))){journey=trip;break;}
    }
    if(!journey||parkingAccess.has(v.spot.lotId)||!departureClear(v,journey.start))continue;
    const departure=parkingConnector(journey.start,true),arrival=parkingConnector(journey.destination);
    if(!manoeuvreClear(v,departure))continue;
    occupied.set(journey.destination.spot.id,v.id);
    parkingAccess.set(v.spot.lotId,v.id);
    v.journey={...journey,index:0,history:[],traceStart:journey.start.along,departure,arrival};
    v.edge=journey.start.edge;v.along=journey.start.along;v.next=undefined;
    v.phase='departing';v.manoeuvreAlong=0;v.speed=0;v.parked=false;v.pendingTo=null;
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
   if(!Number.isFinite(car.x))Object.assign(car,position(car.edge,car.along));
   if(!car.edge.connector&&car.next===undefined)
    car.next=car.journey?car.journey.edges[car.journey.index+1]??null:choose(car)??null;
  }
  for(const car of driving){
   if(car.edge.connector||!car.next||car.edge.length-car.along>=12||car.junctionEntry?.incoming===car.edge||exitClear(car,car.next))continue;
   const rule=movement(car.edge,car.next);
   if(!rule.marked&&!singleTrackBlocked(car,car.next)&&followingObstacle(car).gap>vehicleLength+followingStopGap)continue;
   let alternative;
   if(car.journey&&planner){
    const options=trafficTurnChoices(graph,car.edge).filter(edge=>exitClear(car,edge));
    const route=planner.continuation(car.edge.to,car.journey.toId,options,car.journey.destination.spot?.id);
    if(route){
     car.journey={...car.journey,edges:[car.edge,...route.edges],destination:route.destination,index:0,
      ...(route.destination.spot?{arrival:parkingConnector(route.destination)}:{})};
     alternative=route.edges[0];
    }
   }else if(!car.journey)alternative=choose(car,true);
   if(alternative)car.next=alternative;
  }
  const forecasts=driving.flatMap(car=>approachForecast(car,routeParts(car))),accepted=[];
  driving.sort((a,b)=>(a.edge.length-a.along)-(b.edge.length-b.along)||a.id.localeCompare(b.id));
  for(const car of driving){
   const parts=routeParts(car),decision=drivingDecision(car,parts,forecasts,accepted),arrival=destination(car);
   car.stopReason=decision.reason;car.blockedBy=decision.blockedBy;
   car.speed=decision.target<car.speed?Math.max(decision.target,car.speed-8*dt):Math.min(decision.target,car.speed+2*dt);
   let advance=Math.min(car.speed*dt,decision.distance);
   if(car.edge.connector)advance=connectorTravel(car.edge,car.along,advance,dt);
   else if(car.edge.segments.length>1&&Number.isFinite(car.yaw)&&advance>0){
    const to=Math.min(car.along+advance,car.edge.length-junctionInset(car.edge));
    const bend=Math.abs(angleDifference(car.yaw,position(car.edge,to).yaw));
    if(bend>steeringRate*dt)advance*=steeringRate*dt/bend;
   }
   if(advance<car.speed*dt)car.speed=advance/dt;
   if(advance>0&&!car.edge.connector&&car.next&&car.along+advance>car.edge.length-junctionClearance){
    const rule=movement(car.edge,car.next);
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
     if(car.parkingVisit)car.visibleParked=false;
     car.parkedTime=8+rand()*12;
    }
    continue;
   }
   const end=car.edge.connector?car.edge.length:car.next?car.edge.length-junctionInset(car.edge):car.edge.length-1;
   if(car.along>=end&&car.next!==null){
    const overflow=car.along-end;
    if(car.journey)car.journey.history.push({edge:car.edge,from:car.journey.traceStart,to:end});
    if(car.edge.connector){
     const path=car.edge;
     car.edge=path.next;car.along=path.nextAlong+overflow;car.next=undefined;
     if(car.journey){car.journey.index++;car.journey.traceStart=path.nextAlong;}
    }else if(car.next){
     const next=car.next,path=junctionConnector(car.edge,next,car.edge.to,car.id);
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
 return {vehicles,update,graph};
}
