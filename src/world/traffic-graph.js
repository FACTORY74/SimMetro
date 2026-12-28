// Builds directed lane edges and junction priority from road ways.
import {roadStyle,roadTags,wayPoints} from './road-vectors.js';
import {roadPriority,throughArms} from './traffic-rules.js';
import {pathLength,lanePath} from './traffic-paths.js';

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
