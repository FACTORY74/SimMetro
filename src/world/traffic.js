import {roadStyle,wayPoints} from './road-vectors.js';
import {createResidentJourneyPlanner} from './traffic-journeys.js';
import {rectanglesOverlap} from './driving.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function random(seed){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};}
const angleDifference=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
// Begin turns before the node so right turns do not loop around the offset lane endpoints.
const junctionInset=edge=>Math.min(4,edge.length/3);
const junctionClearance=7,vehicleLength=4.4,followingStopGap=9;
// Leave space to release the junction reservation even if the leader stops.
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
 let start=position(incoming,incoming.length-junctionInset(incoming)),nextAlong=junctionInset(outgoing),end=position(outgoing,nextAlong),distance=Math.hypot(end.x-start.x,end.z-start.z);
 if(distance<.03)return null;
 let turn=angleDifference(start.yaw,end.yaw),handle=Math.min(3.2,distance/(3*Math.cos(turn/4)**2)),points=[];
 let c1={x:start.x+Math.sin(start.yaw)*handle,z:start.z+Math.cos(start.yaw)*handle},c2={x:end.x-Math.sin(end.yaw)*handle,z:end.z-Math.cos(end.yaw)*handle};
 for(let i=0;i<=32;i++){
  let t=i/32,u=1-t;
  const tangent=k=>u*u*(c1[k]-start[k])+2*u*t*(c2[k]-c1[k])+t*t*(end[k]-c2[k]);
  points.push({yaw:Math.atan2(tangent('x'),tangent('z')),x:u*u*u*start.x+3*u*u*t*c1.x+3*u*t*t*c2.x+t*t*t*end.x,z:u*u*u*start.z+3*u*u*t*c1.z+3*u*t*t*c2.z+t*t*t*end.z});
 }
 let path=pathLength(points);
 return {id:`junction:${node}:${id}`,from:node,to:node,offset:0,connector:true,next:outgoing,nextAlong,...path};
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
  appendSection(green,next,junctionInset(next),index===journey.edges.length-1?journey.destination.along:next.length-junctionInset(next));
  edge=next;
 }
 if(journey.arrival)appendSection(green,journey.arrival,0,journey.arrival.length);
 return {id:vehicle.id,fromId:journey.fromId,toId:journey.toId,red,green};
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
  // OSM places many shape points within a car length. Follow those curves
  // as one lane until a true decision point, endpoint or type change.
  let end=i+1;
  while(way.osm&&end<way.segments.length&&degree.get(way.nodes[end])===2&&
        (way.segments[end].roadType??way.roadType)===type)end++;
  const from=way.nodes[i],to=way.nodes[end];
  const line=wayPoints({nodes:way.nodes.slice(i,end+1),segments:way.segments.slice(i,end)},points);
  const direction=way.osm?.tags.oneway;
  const forwardOnly=['yes','1','true'].includes(direction),reverseOnly=direction==='-1';
  const offset=forwardOnly||reverseOnly?0:roadStyle(way,type).width*.24;
  function lane(path,suffix,a,b){
   const shape=lanePath(path,offset);
   if(shape.length>(way.osm?0:3))add({id:way.id+':'+i+':'+suffix,wayId:way.id,from:a,to:b,offset:0,...shape});
  }
  if(!reverseOnly)lane(line,'f',from,to);
  if(!forwardOnly)lane(line.reverse(),'r',to,from);
  i=end-1;
 }
 return {edges,outgoing};
}

export function createTrafficSimulation(points,ways,{count=36,seed=7401,scaleToRoads=false,residentTown}={}){
 let graph=createTrafficGraph(points,ways),rand=random(seed),vehicles=[],junctions=new Map(),serial=0;
 const parking=Array.isArray(residentTown?.parking),occupied=new Map(),parkingAccess=new Map();
 const planner=residentTown?createResidentJourneyPlanner(graph,residentTown.records,residentTown.town,residentTown.parking):null;
 let groups=new Map();
 function group(node){if(!groups.has(node))groups.set(node,node);let parent=groups.get(node);if(parent!==node)groups.set(node,group(parent));return groups.get(node);}
 // Nearby junctions share one reservation so opposing cars cannot lock each other in between.
 for(let edge of graph.edges)if(edge.length<14){let a=group(edge.from),b=group(edge.to);if(a!==b)groups.set(a,b);}
 let candidates=graph.edges.filter(edge=>edge.length>14||edge.length>12&&group(edge.from)===group(edge.to));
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
  return !vehicles.some(other=>other!==car&&!other.parked&&other.edge===start.edge&&Math.abs(other.along-start.along)<exitClearance);
 }
 function parkingConflict(car,pose,onlyParking=false){
  return vehicles.some(other=>other!==car&&(!onlyParking||other.parked||other.phase==='departing'||other.phase==='arriving')&&
   Math.hypot(pose.x-other.x,pose.z-other.z)<6&&
   rectanglesOverlap({...pose,w:2.1,d:4.4},{...other,w:2.1,d:4.4}));
 }
 function parkingPathClear(car,path){
  const steps=Math.ceil(path.length);
  for(let i=1;i<=steps;i++)if(parkingConflict(car,position(path,path.length*i/steps)))return false;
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
   vehicles.push({id:`traffic-${serial}`,seed:seed+serial++,driver,journey,edge,along,
    speed:0,maxSpeed:edge.length>45?9:7,...position(edge,along)});
  }
 }else for(let attempts=0;vehicles.length<count&&attempts<count*30&&candidates.length;attempts++){
  let edge=candidates[Math.floor(rand()*candidates.length)],key=group(edge.from),inside=key===group(edge.to),along=edge.length>14?7+rand()*(edge.length-14):edge.length/2;
  if(inside&&junctions.has(key))continue;
  if(vehicles.some(v=>v.edge===edge&&Math.abs(v.along-along)<12))continue;
  let v={id:`traffic-${serial}`,seed:seed+serial++,edge,along,speed:4+rand()*2,maxSpeed:edge.length>45?9:7,...position(edge,along)};
  if(inside){junctions.set(key,v.id);v.reservedNode=key;}
  vehicles.push(v);
 }
 function entryClear(vehicle,edge){
  return !vehicles.some(other=>other!==vehicle&&!other.parked&&other.edge===edge&&other.along<exitClearance);
 }
 function choose(vehicle,clearOnly=false,allowReturn=false){
  let options=graph.outgoing.get(vehicle.edge.to)??[];
  let forward=options.filter(edge=>edge.to!==vehicle.edge.from),choices=forward.length?forward:options;
  if(clearOnly){
   choices=choices.filter(edge=>entryClear(vehicle,edge));
   if(!choices.length&&allowReturn)choices=options.filter(edge=>entryClear(vehicle,edge));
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
 function update(dt){
  dt=Math.min(.1,Math.max(0,dt));
  for(const v of vehicles)if(v.parked){
   v.parkedTime-=dt;
   if(v.parkedTime>0)continue;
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
     if(trip&&planner.trip(v.pendingTo,v.place,bay.id,v.spot.id)){journey=trip;break;}
    }
    if(!journey||parkingAccess.has(v.spot.lotId)||!departureClear(v,journey.start))continue;
    const departure=parkingConnector(journey.start,true),arrival=parkingConnector(journey.destination);
    if(!parkingPathClear(v,departure))continue;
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
   if(parkingConflict(v,pose))continue;
   v.manoeuvreAlong=next;Object.assign(v,pose);
   if(v.manoeuvreAlong<path.length)continue;
   if(v.phase==='departing'){
    parkingAccess.delete(v.spot.lotId);
    if(v.spot.id!==v.homeSpot)occupied.delete(v.spot.id);
    v.phase='driving';v.speed=0;
   }else{
    v.spot=v.journey.destination.spot;
    parkingAccess.delete(v.spot.lotId);
    v.place=v.journey.toId;v.journey=null;v.phase=null;v.parked=true;v.parkedTime=8+rand()*12;v.speed=0;
   }
  }
  let lanes=new Map();for(let v of vehicles){if(v.parked)continue;if(!lanes.has(v.edge.id))lanes.set(v.edge.id,[]);lanes.get(v.edge.id).push(v);}
  for(let lane of lanes.values())lane.sort((a,b)=>b.along-a.along);
  for(let lane of lanes.values())for(let i=0;i<lane.length;i++){
   let v=lane[i];
   if(v.phase==='departing'||v.phase==='arriving')continue;
   let leader=lane[i-1],gap=leader&&leader.edge===v.edge?leader.along-v.along-vehicleLength:Infinity,remaining=v.edge.length-v.along,node=v.edge.to,key=group(node),owner=junctions.get(key);
   if(!v.edge.connector&&remaining<10&&v.next===undefined)v.next=v.journey?v.journey.edges[v.journey.index+1]??null:choose(v);
   let entryBlocked=!v.edge.connector&&v.next&&!entryClear(v,v.next);
   if(entryBlocked){
    v.exitWait=(v.exitWait??0)+dt;
    let alternative;
    if(v.journey){
     const options=(graph.outgoing.get(node)??[]).filter(edge=>entryClear(v,edge)&&(v.exitWait>=3||edge.to!==v.edge.from));
     const route=planner.continuation(node,v.journey.toId,options,v.journey.destination.spot?.id);
     if(route){
      v.journey={...v.journey,edges:[v.edge,...route.edges],destination:route.destination,index:0,
       ...(parking?{arrival:parkingConnector(route.destination)}:{})};
      alternative=route.edges[0];
     }
    }else alternative=choose(v,true,v.exitWait>=3);
    if(alternative){v.next=alternative;v.exitWait=0;entryBlocked=false;}
   }else v.exitWait=0;
   let junctionBlocked=!v.edge.connector&&Boolean(owner&&owner!==v.id||entryBlocked);
   let blocked=gap<followingStopGap||(remaining<9&&junctionBlocked);
   let target=blocked?0:v.maxSpeed;if(gap<18)target=Math.min(target,Math.max(0,(gap-5)*.7));
   const destination=v.journey&&v.journey.index===v.journey.edges.length-1&&!v.edge.connector?v.journey.destination:null;
   if(destination)target=Math.min(target,Math.sqrt(10*Math.max(0,destination.along-v.along)));
   // Brake ahead of sharp bends, including U-turns. The simulation
   // advances in metres, so the steering rate is independent of frame rate.
   if(v.edge.connector){
    const exit=position(v.edge,Math.min(v.edge.length,v.along+1.5));
    const bend=Math.abs(angleDifference(v.yaw,exit.yaw));
    target=Math.min(target,Math.max(1.2,2.1*Math.min(1.5,remaining)/Math.max(.01,bend)));
   }else if(v.next){
    const turn=Math.abs(angleDifference(position(v.edge,v.edge.length-junctionInset(v.edge)).yaw,position(v.next,junctionInset(v.next)).yaw));
    const cornerSpeed=Math.max(1.8,7-2.3*turn);
    target=Math.min(target,Math.sqrt(cornerSpeed**2+10*Math.max(0,remaining-junctionInset(v.edge))));
   }else if(v.next===null)target=Math.min(target,Math.sqrt(10*Math.max(0,remaining-1)));
   if(!v.edge.connector&&v.edge.segments.length>1&&Number.isFinite(v.yaw)){
    const ahead=Math.min(4,remaining-junctionInset(v.edge));
    if(ahead>0){
     const bend=Math.abs(angleDifference(v.yaw,position(v.edge,v.along+ahead).yaw));
     if(bend>.05)target=Math.min(target,Math.max(1.5,1.35*ahead/bend));
    }
   }
   v.speed=target<v.speed?Math.max(target,v.speed-8*dt):Math.min(target,v.speed+2*dt);
   let advance=Math.min(v.speed*dt,Math.max(0,gap-4.5));
   if(destination)advance=Math.min(advance,Math.max(0,destination.along-v.along));
   if(v.edge.connector)advance=connectorTravel(v.edge,v.along,advance,dt);
   else if(v.edge.segments.length>1&&Number.isFinite(v.yaw)&&advance>0){
    const to=Math.min(v.along+advance,v.edge.length-junctionInset(v.edge));
    const bend=Math.abs(angleDifference(v.yaw,position(v.edge,to).yaw));
    if(bend>steeringRate*dt)advance*=steeringRate*dt/bend;
   }
   if(parking&&advance>0&&parkingConflict(v,position(v.edge,Math.min(v.edge.length,v.along+advance)),true)){advance=0;v.speed=0;}
   let nextAlong=junctionBlocked?Math.min(v.along+advance,Math.max(v.along,v.edge.length-junctionClearance)):v.along+advance;
   if(v.reservedNode&&!v.edge.connector&&key!==v.reservedNode&&nextAlong>=junctionClearance){if(junctions.get(v.reservedNode)===v.id)junctions.delete(v.reservedNode);v.reservedNode=null;}
   if(!v.edge.connector&&remaining-advance<=junctionClearance&&!junctionBlocked&&!owner){junctions.set(key,v.id);v.reservedNode=key;}
   v.along=nextAlong;
   if(destination&&v.along>=destination.along-1e-6){
    if(parking){
     v.speed=0;Object.assign(v,position(v.edge,v.along));
     if(v.reservedNode&&junctions.get(v.reservedNode)===v.id)junctions.delete(v.reservedNode);
     v.reservedNode=null;
     if(parkingAccess.has(destination.spot.lotId)||!parkingPathClear(v,v.journey.arrival))continue;
     parkingAccess.set(destination.spot.lotId,v.id);
     v.journey.history.push({edge:v.edge,from:v.journey.traceStart,to:v.along});
     v.phase='arriving';v.manoeuvreAlong=0;
     continue;
    }
    v.place=v.journey.toId;v.journey=null;v.parked=true;v.parkedTime=8+rand()*12;v.speed=0;
    if(v.reservedNode&&junctions.get(v.reservedNode)===v.id)junctions.delete(v.reservedNode);
    v.reservedNode=null;
    Object.assign(v,position(v.edge,v.along));continue;
   }
   let end=v.edge.connector?v.edge.length:v.edge.length-junctionInset(v.edge);
   if(v.along>=end){
    let overflow=v.along-end,next=v.edge.connector?v.edge.next:(v.next??choose(v));v.next=undefined;
    if(v.journey)v.journey.history.push({edge:v.edge,from:v.journey.traceStart,to:end});
    if(v.edge.connector){let nextAlong=v.edge.nextAlong;v.edge=next;v.along=nextAlong+overflow;if(v.journey){v.journey.index++;v.journey.traceStart=nextAlong;}}
    else if(next){
     const connector=junctionConnector(v.edge,next,node,v.id);
     v.edge=connector??next;
     v.along=connector?connectorTravel(connector,0,overflow,dt*overflow/(advance||1)):junctionInset(next)+overflow;
     if(v.journey){v.journey.traceStart=connector?0:junctionInset(next);if(!connector)v.journey.index++;}
    }
    else{
     // A one-way sink has no legal exit. Stop here instead of teleporting.
     v.next=null;v.along=Math.min(v.along,v.edge.length);
     if(junctions.get(key)===v.id)junctions.delete(key);
     v.reservedNode=null;
    }
   }
   let pose=position(v.edge,v.along);
   if(Number.isFinite(v.yaw))pose.yaw=v.yaw+clamp(angleDifference(v.yaw,pose.yaw),-steeringRate*dt,steeringRate*dt);
   Object.assign(v,pose);
  }
  return vehicles;
 }
 return {vehicles,update,graph};
}
