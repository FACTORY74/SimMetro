import {roadStyle,wayPoints} from './road-vectors.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function random(seed){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};}
const angleDifference=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
// Begin turns before the node so right turns do not loop around the offset lane endpoints.
const junctionInset=edge=>Math.min(4,edge.length/3);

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

export function createTrafficSimulation(points,ways,{count=36,seed=7401}={}){
 let graph=createTrafficGraph(points,ways),rand=random(seed),vehicles=[],junctions=new Map(),serial=0;
 let groups=new Map();
 function group(node){if(!groups.has(node))groups.set(node,node);let parent=groups.get(node);if(parent!==node)groups.set(node,group(parent));return groups.get(node);}
 // Nearby junctions share one reservation so opposing cars cannot lock each other in between.
 for(let edge of graph.edges)if(edge.length<14){let a=group(edge.from),b=group(edge.to);if(a!==b)groups.set(a,b);}
 let candidates=graph.edges.filter(edge=>edge.length>14||edge.length>12&&group(edge.from)===group(edge.to));
 for(let attempts=0;vehicles.length<count&&attempts<count*30&&candidates.length;attempts++){
  let edge=candidates[Math.floor(rand()*candidates.length)],key=group(edge.from),inside=key===group(edge.to),along=edge.length>14?7+rand()*(edge.length-14):edge.length/2;
  if(inside&&junctions.has(key))continue;
  if(vehicles.some(v=>v.edge===edge&&Math.abs(v.along-along)<12))continue;
  let v={id:`traffic-${serial}`,seed:seed+serial++,edge,along,speed:4+rand()*2,maxSpeed:edge.length>45?9:7,...position(edge,along)};
  if(inside){junctions.set(key,v.id);v.reservedNode=key;}
  vehicles.push(v);
 }
 function choose(vehicle){
  let options=graph.outgoing.get(vehicle.edge.to)??[];
  let forward=options.filter(edge=>edge.to!==vehicle.edge.from),choices=forward.length?forward:options;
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
  let lanes=new Map();for(let v of vehicles){if(!lanes.has(v.edge.id))lanes.set(v.edge.id,[]);lanes.get(v.edge.id).push(v);}
  for(let lane of lanes.values())lane.sort((a,b)=>b.along-a.along);
  for(let lane of lanes.values())for(let i=0;i<lane.length;i++){
   let v=lane[i];
   let leader=lane[i-1],gap=leader&&leader.edge===v.edge?leader.along-v.along-4.4:Infinity,remaining=v.edge.length-v.along,node=v.edge.to,key=group(node),owner=junctions.get(key);
   if(!v.edge.connector&&remaining<10&&v.next===undefined)v.next=choose(v);
   let entryBlocked=!v.edge.connector&&v.next&&vehicles.some(other=>other!==v&&other.edge===v.next&&other.along<9),junctionBlocked=!v.edge.connector&&Boolean(owner&&owner!==v.id||entryBlocked);
   let blocked=gap<9||(remaining<9&&junctionBlocked);
   let target=blocked?0:v.maxSpeed;if(gap<18)target=Math.min(target,Math.max(0,(gap-5)*.7));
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
   if(v.edge.connector)advance=connectorTravel(v.edge,v.along,advance,dt);
   else if(v.edge.segments.length>1&&Number.isFinite(v.yaw)&&advance>0){
    const to=Math.min(v.along+advance,v.edge.length-junctionInset(v.edge));
    const bend=Math.abs(angleDifference(v.yaw,position(v.edge,to).yaw));
    if(bend>steeringRate*dt)advance*=steeringRate*dt/bend;
   }
   let nextAlong=junctionBlocked?Math.min(v.along+advance,Math.max(v.along,v.edge.length-7)):v.along+advance;
   if(v.reservedNode&&!v.edge.connector&&key!==v.reservedNode&&nextAlong>=7){if(junctions.get(v.reservedNode)===v.id)junctions.delete(v.reservedNode);v.reservedNode=null;}
   if(!v.edge.connector&&remaining-advance<=7&&!junctionBlocked&&!owner){junctions.set(key,v.id);v.reservedNode=key;}
   v.along=nextAlong;
   let end=v.edge.connector?v.edge.length:v.edge.length-junctionInset(v.edge);
   if(v.along>=end){
    let overflow=v.along-end,next=v.edge.connector?v.edge.next:(v.next??choose(v));v.next=undefined;
    if(v.edge.connector){let nextAlong=v.edge.nextAlong;v.edge=next;v.along=nextAlong+overflow;}
    else if(next){
     const connector=junctionConnector(v.edge,next,node,v.id);
     v.edge=connector??next;
     v.along=connector?connectorTravel(connector,0,overflow,dt*overflow/(advance||1)):junctionInset(next)+overflow;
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
