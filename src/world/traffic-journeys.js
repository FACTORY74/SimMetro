import {bayWidth,parkingBays} from './parking.js';
import {junctionClearance,vehicleLength} from './traffic-rules.js';

export function trafficTurnChoices(graph,incoming){
 const options=graph.outgoing.get(incoming.to)??[];
 const forward=options.filter(edge=>edge.to!==incoming.from);
 return forward.length?forward:options;
}

// Buildings are reached at the nearest usable point on a driving lane.
function anchorsFor(place,edges,shortEdges=false){
 const anchors=[];
 for(const edge of edges){
  if(edge.length<(shortEdges?5:20))continue;
  let best=null;
  for(const segment of edge.segments){
   const t=Math.max(0,Math.min(segment.span,(place.x-segment.a.x)*segment.dx+(place.z-segment.a.z)*segment.dz));
   // Short-road anchors must remain between the junction connectors.
   const margin=shortEdges?Math.min(4,edge.length/3):8;
   const along=Math.max(margin,Math.min(edge.length-(shortEdges?margin:10),segment.start+t));
   const s=edge.segments.find(part=>along<=part.start+part.span)??edge.segments.at(-1);
   const x=s.a.x+s.dx*(along-s.start),z=s.a.z+s.dz*(along-s.start);
   if(place.forecourt){
    // Approach the street-facing edge, never through the shop or chargers.
    const dx=x-place.entry.x,dz=z-place.entry.z;
    const c=Math.cos(place.yaw),s=Math.sin(place.yaw);
    if(dx*s+dz*c>0||Math.abs(dx*c-dz*s)>bayWidth)continue;
   }
   const distance=Math.hypot(place.x-x,place.z-z);
   if(!best||distance<best.distance)best={edge,along,distance};
  }
  if(best&&best.distance<=80){
   // Start the turn before drawing level with the bay. Turning at the
   // nearest point swings the nose through the neighbouring parked car.
   if(place.entry&&best.distance<10){
    const exit=Math.min(junctionClearance-vehicleLength,edge.length/3);
    best.along=Math.max(exit,best.along-bayWidth/2);
   }
   anchors.push(best);
  }
 }
 anchors.sort((a,b)=>a.distance-b.distance);
 return anchors.filter(anchor=>anchor.distance<=anchors[0].distance+(place.entry ? .25 : 5)).slice(0,6);
}

export function createResidentJourneyPlanner(graph,records,town,parking,visitParking=[]){
 const buildings=new Map(records.map(record=>[record.id,record]));
 const lots=parking&&new Map();
 if(lots)for(const feature of parking){
  const buildingId=feature.buildingId??(feature.id.startsWith('parking:')?feature.id.slice(8).split('/')[0]:null);
  if(!buildingId)continue;
  const lotId=feature.buildingId?feature.id:`parking:${buildingId}`;
  if(!lots.has(buildingId))lots.set(buildingId,[]);
  lots.get(buildingId).push(...parkingBays(feature).map(bay=>({...bay,lotId})));
 }
 const places=new Map();
 function addPlace(building){
  if(places.has(building.id))return;
  const hasParking=lots?.has(building.id)??false,bays=lots?.get(building.id)??[];
  const anchors=hasParking?bays.flatMap(spot=>anchorsFor(spot,graph.edges,true).map(anchor=>({...anchor,spot}))):anchorsFor(building,graph.edges);
  places.set(building.id,{...building,anchors,bays,hasParking});
 }
 for(const household of town.households){
  const building=buildings.get(household.homeId);
  if(building)addPlace(building);
 }
 for(const workplace of town.workplaces){
  const building=buildings.get(workplace.buildingId);
  if(building)addPlace(building);
 }
 for(const feature of visitParking){
  const bays=parkingBays(feature).map(bay=>({...bay,lotId:feature.id}));
  const anchors=bays.flatMap(spot=>anchorsFor(spot,graph.edges,true).map(anchor=>({...anchor,spot})));
  places.set(feature.id,{id:feature.id,bays,anchors});
 }
 const households=new Map(town.households.map(home=>[home.id,home]));
 const workplaces=new Map(town.workplaces.map(work=>[work.id,work]));
 const shops=town.workplaces.filter(work=>work.kind==='retail'||work.kind==='cafe')
  .map(work=>work.buildingId).filter(id=>places.get(id)?.anchors.length);
 const residents=town.residents.flatMap(resident=>{
  const home=households.get(resident.householdId)?.homeId,work=workplaces.get(resident.workplaceId)?.buildingId;
  return places.get(home)?.anchors.length?[{id:resident.id,name:resident.name,home,work}]:[];
 });
 const paths=new Map(),trips=new Map();
 function path(incoming,destination){
  const key=JSON.stringify([incoming.id,destination.id]);
  if(paths.has(key))return paths.get(key);
  const distance=new Map([[incoming,0]]),previous=new Map(),visited=new Set();
  let final=null;
  while(true){
   let current,best=Infinity;
   for(const [edge,value] of distance)if(!visited.has(edge)&&value<best){current=edge;best=value;}
   if(!current)break;
   const choices=trafficTurnChoices(graph,current);
   if(current.to===destination.from&&choices.includes(destination)){final=current;break;}
   visited.add(current);
   for(const edge of choices){
    // Do not send through traffic down a cul-de-sac just to turn around.
    // Cars starting there or returning to a bay on the opposite lane can turn.
    if(current!==incoming&&edge.to===current.from&&edge!==destination)continue;
    const next=best+edge.length;
    if(next<(distance.get(edge)??Infinity)){distance.set(edge,next);previous.set(edge,current);}
   }
  }
  if(!final){paths.set(key,null);return null;}
  const edges=[];
  for(let edge=final;edge!==incoming;edge=previous.get(edge))edges.unshift(edge);
  const result={edges,length:distance.get(final)};paths.set(key,result);return result;
 }
 function trip(fromId,toId,startSpot,destinationSpot){
  const key=JSON.stringify([fromId,toId,startSpot,destinationSpot]);
  if(trips.has(key))return trips.get(key);
  let best=null;
  for(const start of places.get(fromId)?.anchors??[])for(const destination of places.get(toId)?.anchors??[]){
   if(startSpot&&start.spot?.id!==startSpot||destinationSpot&&destination.spot?.id!==destinationSpot)continue;
   let edges,length;
   if(start.edge===destination.edge&&destination.along>start.along+1){
    edges=[start.edge];length=destination.along-start.along;
   }else{
    const middle=path(start.edge,destination.edge);
    if(!middle)continue;
    edges=[start.edge,...middle.edges,destination.edge];
    length=start.edge.length-start.along+middle.length+destination.along;
   }
   const score=length+start.distance+destination.distance;
   if(!best||score<best.score)best={start,destination,edges,fromId,toId,score};
  }
  trips.set(key,best);return best;
 }
 function continuation(node,toId,choices,destinationSpot){
  let best=null;
  for(const first of choices)for(const destination of places.get(toId)?.anchors??[]){
   if(destinationSpot&&destination.spot?.id!==destinationSpot)continue;
   if(first.from!==node)continue;
   let edges,length;
   if(first===destination.edge){edges=[first];length=destination.along;}
   else{
    const middle=path(first,destination.edge);
    if(!middle)continue;
    edges=[first,...middle.edges,destination.edge];length=first.length+middle.length+destination.along;
   }
   const score=length+destination.distance;
   if(!best||score<best.score)best={edges,destination,score};
  }
  return best;
 }
 return {places,residents,shops,trip,continuation};
}
