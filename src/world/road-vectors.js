import {createRoadNetwork,sampleRoadCurve} from './roads.js';

import {mappedStyle} from './osm-roads.js';
import {raceMarkings} from './racetrack.js';

const styles=Object.fromEntries(['residential','distributor','unclassified','service','track','pedestrian','footway','path','steps','racetrack','race-pit']
 .map(type=>[type,mappedStyle({highway:type})]));
export function roadTags(way,type){
 if(type==='mapped')return way.osm.tags;
 return {highway:type,name:way?.osm?.tags.name??way?.name,access:way?.osm?.tags.access};
}
export function roadStyle(way,type){
 return type==='mapped'||way?.osm?.tags.access?mappedStyle(roadTags(way,type)):styles[type];
}
export function inRoadBounds(data,x,z){
 const limit=data.roadLimit??500;
 return Number.isFinite(x)&&Number.isFinite(z)&&Math.abs(x)<=limit&&Math.abs(z)<=limit;
}
const cross=(ax,az,bx,bz)=>ax*bz-az*bx;

// Split sampled paths at crossings so junctions reference one shared node.
export function vectorizeRoads(roads){
 let segments=[];
 for(let road of roads)for(let s of road.segments)segments.push({road:road.id,...s,splits:[0,1]});
 for(let i=0;i<segments.length;i++)for(let j=i+1;j<segments.length;j++){
  let a=segments[i],b=segments[j];if(a.road===b.road)continue;
  if(Math.max(a.a.x,a.b.x)+1e-7<Math.min(b.a.x,b.b.x)||Math.max(b.a.x,b.b.x)+1e-7<Math.min(a.a.x,a.b.x)||Math.max(a.a.z,a.b.z)+1e-7<Math.min(b.a.z,b.b.z)||Math.max(b.a.z,b.b.z)+1e-7<Math.min(a.a.z,a.b.z))continue;
  let den=cross(a.dx,a.dz,b.dx,b.dz);if(Math.abs(den)<1e-9)continue;
  let dx=b.a.x-a.a.x,dz=b.a.z-a.a.z,t=cross(dx,dz,b.dx,b.dz)/den,u=cross(dx,dz,a.dx,a.dz)/den;
  if(t>=-1e-7&&t<=1+1e-7&&u>=-1e-7&&u<=1+1e-7){a.splits.push(Math.max(0,Math.min(1,t)));b.splits.push(Math.max(0,Math.min(1,u)));}
 }
 let points={},ids=new Map(),ways=[];
 function node(x,z){
  let key=`${Math.round(x*1e5)},${Math.round(z*1e5)}`,id=ids.get(key);
  if(!id){id=`road-node-${ids.size}`;ids.set(key,id);points[id]={id,x,z};}
  return id;
 }
 for(let road of roads){
  let nodes=[];
  for(let seg of segments.filter(s=>s.road===road.id)){
   let values=seg.splits.sort((a,b)=>a-b).filter((v,i,a)=>i===0||v-a[i-1]>1e-7);
   for(let t of values){let id=node(seg.a.x+seg.dx*t,seg.a.z+seg.dz*t);if(nodes[nodes.length-1]!==id)nodes.push(id);}
  }
  ways.push({id:road.id,roadType:road.width>7?'distributor':'residential',nodes,segments:Array.from({length:nodes.length-1},()=>({kind:'line'}))});
 }
 return {points,ways};
}

// Bound the deviation of each fitted quadratic from the original polyline.
function fitRoadRun(vertices,tolerance){
 let distances=[0],total=0;
 for(let i=1;i<vertices.length;i++){total+=Math.hypot(vertices[i].x-vertices[i-1].x,vertices[i].z-vertices[i-1].z);distances.push(total);}
 let a=vertices[0],b=vertices.at(-1),times=distances.map(d=>d/total),line=true;
 if(Math.hypot(a.x-b.x,a.z-b.z)<.05)return null;
 for(let i=1;i<vertices.length-1;i++){
  let t=times[i];if(Math.hypot(vertices[i].x-(a.x+(b.x-a.x)*t),vertices[i].z-(a.z+(b.z-a.z)*t))>tolerance){line=false;break;}
 }
 if(line)return {kind:'line'};
 let weight=0,cx=0,cz=0;
 for(let i=1;i<vertices.length-1;i++){
  let t=times[i],u=1-t,w=2*u*t;weight+=w*w;
  cx+=w*(vertices[i].x-u*u*a.x-t*t*b.x);cz+=w*(vertices[i].z-u*u*a.z-t*t*b.z);
 }
 if(!weight)return null;
 let control={x:cx/weight,z:cz/weight};
 if(Math.abs(control.x)>500||Math.abs(control.z)>500)return null;
 function delta(t,p){let u=1-t;return {x:u*u*a.x+2*u*t*control.x+t*t*b.x-p.x,z:u*u*a.z+2*u*t*control.z+t*t*b.z-p.z};}
 for(let i=1;i<vertices.length;i++){
  let p=vertices[i-1],q=vertices[i],d0=delta(times[i-1],p),d2=delta(times[i],q);
  let mid=delta((times[i-1]+times[i])/2,{x:(p.x+q.x)/2,z:(p.z+q.z)/2});
  let d1={x:2*mid.x-(d0.x+d2.x)/2,z:2*mid.z-(d0.z+d2.z)/2};
  if([d0,d1,d2].some(d=>Math.hypot(d.x,d.z)>tolerance))return null;
 }
 return {kind:'quadratic',control};
}

export function simplifyRoadWays(data,tolerance=.25){
 let uses=new Map(),protectedPoints=new Set();
 for(let way of data.ways){
  for(let id of way.nodes)uses.set(id,(uses.get(id)||0)+1);
  for(let segment of way.segments)if(segment.control)protectedPoints.add(segment.control);
 }
 for(let [id,count] of uses)if(count>1)protectedPoints.add(id);
 let points={...data.points},ways=[],added=0,removed=0;
 for(let way of data.ways){
  let nodes=[way.nodes[0]],segments=[],i=0;
  function eligible(segment){return segment.kind==='line'&&!segment.control&&Object.keys(segment).every(key=>key==='kind'||key==='roadType');}
  while(i<way.segments.length){
   let first=way.segments[i],type=first.roadType??way.roadType,end=i+1,best=null;
   if(eligible(first)){
    while(end<way.segments.length&&end-i<256&&!protectedPoints.has(way.nodes[end])&&eligible(way.segments[end])&&(way.segments[end].roadType??way.roadType)===type){
     let candidate=fitRoadRun(way.nodes.slice(i,end+2).map(id=>points[id]),tolerance);
     if(!candidate)break;
     best=candidate;end++;
    }
   }
   if(best){
    let segment={kind:best.kind,roadType:type};
    if(best.control){
     let id=`simplified-${way.id}-${i}`,suffix=0;while(Object.prototype.hasOwnProperty.call(points,id))id=`simplified-${way.id}-${i}-${++suffix}`;
     points[id]={id,...best.control};segment.control=id;added++;
    }
    segments.push(segment);nodes.push(way.nodes[end]);removed+=end-i-1;i=end;
   }else{segments.push(first);nodes.push(way.nodes[i+1]);i++;}
  }
  ways.push({...way,nodes,segments});
 }
 if(Object.keys(points).length>50000||!validRoadVectors(points,ways))throw Error('Road simplification exceeds the supported geometry limits.');
 return {points,ways,removed,added};
}

export function validRoadVectors(points,ways){
 if(!Array.isArray(ways)||ways.length>5000)return false;
 let ids=new Set();
 for(let way of ways){
  if(!way||typeof way.id!=='string'||ids.has(way.id)||!Array.isArray(way.nodes)||way.nodes.length<2||way.nodes.length>5000||!Array.isArray(way.segments)||way.segments.length!==way.nodes.length-1)return false;
  ids.add(way.id);
  for(let i=0;i<way.nodes.length;i++){
   let id=way.nodes[i];if(typeof id!=='string'||!Object.prototype.hasOwnProperty.call(points,id))return false;
   let p=points[id];if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z))return false;
   if(i&&Math.hypot(p.x-points[way.nodes[i-1]].x,p.z-points[way.nodes[i-1]].z)<.05)return false;
  }
  for(const s of way.segments){
   if(!s||!['line','quadratic'].includes(s.kind))return false;
   const type=s.roadType??way.roadType;
   if(type==='mapped'?typeof way.osm?.tags?.highway!=='string':!Object.hasOwn(styles,type))return false;
   if((s.kind==='quadratic'||s.control!==undefined)&&(typeof s.control!=='string'||!Object.hasOwn(points,s.control)))return false;
  }
 }
 return true;
}

export function wayPoints(way,points){
 let out=[points[way.nodes[0]]];
 for(let i=0;i<way.segments.length;i++){
  let a=points[way.nodes[i]],b=points[way.nodes[i+1]],s=way.segments[i];
  if(s.kind==='quadratic')out.push(...sampleRoadCurve(a,points[s.control],b).slice(1));else out.push(b);
 }
 return out;
}

export function compileRoads(points,ways){
 if(!validRoadVectors(points,ways))throw Error('Invalid road geometry');
 let nodes=new Map(),definitions=[];
 for(let way of ways)for(let i=0;i<way.segments.length;i++){
  let type=way.segments[i].roadType??way.roadType;
  for(let id of [way.nodes[i],way.nodes[i+1]]){if(!nodes.has(id))nodes.set(id,[]);nodes.get(id).push(roadStyle(way,type).width);}
 }
 for(let way of ways){
  let start=0;
  while(start<way.segments.length){
   let type=way.segments[start].roadType??way.roadType,end=start+1;
   while(end<way.segments.length&&(way.segments[end].roadType??way.roadType)===type)end++;
   let part={nodes:way.nodes.slice(start,end+1),segments:way.segments.slice(start,end)};
   let junction=(id)=>{let edges=nodes.get(id);return edges.length===2?{node:id,width:(edges[0]+edges[1])/2}:null;};
   const style=roadStyle(way,type);
   const tags=roadTags(way,type);
   definitions.push({id:start===0&&end===way.segments.length?way.id:JSON.stringify([way.id,start]),wayId:way.id,startIndex:start,endIndex:end,osmId:way.osm?.id,tags,rank:3,surface:'asphalt',...style,points:wayPoints(part,points),
    ...(type==='racetrack'?{race:raceMarkings(part,points)}:{}),
    startJoin:junction(way.nodes[start]),endJoin:junction(way.nodes[end]),startJunction:nodes.get(way.nodes[start]).length>2,endJunction:nodes.get(way.nodes[end]).length>2});
   start=end;
  }
 }
 let roads=createRoadNetwork(definitions),joins=new Map();
 for(let road of roads)for(let end of ['start','end']){
  let join=road[`${end}Join`];if(!join)continue;
  if(!joins.has(join.node))joins.set(join.node,[]);
  joins.get(join.node).push({road,end});
 }
 for(let ends of joins.values())if(ends.length===2)for(let i=0;i<2;i++){
  let {road,end}=ends[i],other=ends[1-i],segment=other.end==='start'?other.road.segments[0]:other.road.segments.at(-1),sign=other.end==='start'?1:-1;
  road[`${end}Join`].direction={x:sign*segment.dx/segment.span,z:sign*segment.dz/segment.span};
 }
 return roads;
}
export function moveRoadPoint(data,id,x,z){
 let p=data.points[id];
 if(!p||!inRoadBounds(data,x,z))return false;
 let referenced=data.ways.some(way=>way.nodes.includes(id)||way.segments.some(segment=>segment.control===id));
 if(!referenced)return false;
 let old={x:p.x,z:p.z};p.x=x;p.z=z;
 if(!validRoadVectors(data.points,data.ways)){p.x=old.x;p.z=old.z;return false;}
 return true;
}

export function nearestRoadNode(data,x,z,distance=2){
 let nodes=new Set(data.ways.flatMap(way=>way.nodes)),best=null,bestDistance=distance;
 for(let id of nodes){
  let p=data.points[id],d=Math.hypot(x-p.x,z-p.z);
  if(d<=bestDistance){best=id;bestDistance=d;}
 }
 return best;
}

export function addRoadWay(data,nodes,segments){
 if(!Array.isArray(nodes)||nodes.length<2||nodes.length>5000||!Array.isArray(segments)||segments.length!==nodes.length-1||data.ways.length>=5000)throw Error('A road needs at least two points within the supported limits.');
 let existingNodes=new Set(data.ways.flatMap(way=>way.nodes));
 let id=`user-road-${Date.now()}`,suffix=0;while(data.ways.some(way=>way.id===id))id=`user-road-${Date.now()}-${++suffix}`;
 let points={...data.points},created={},wayNodes=[],waySegments=[],serial=0;
 function addPoint(x,z){
  let pointId;do{pointId=`${id}-point-${serial++}`;}while(Object.prototype.hasOwnProperty.call(points,pointId));
  let point={id:pointId,x,z};points[pointId]=point;created[pointId]=point;return pointId;
 }
 for(let [i,node] of nodes.entries()){
  if(!node||!inRoadBounds(data,node.x,node.z))throw Error(data.roadLimit?'Road points must be inside the island editing area.':'Road points must be inside the 1 km area.');
  if(node.nodeId!==undefined){
   if(!existingNodes.has(node.nodeId))throw Error('The selected road node cannot be connected.');
   wayNodes.push(node.nodeId);
  }else if(node.draftIndex!==undefined){
   if(!Number.isInteger(node.draftIndex)||node.draftIndex<0||node.draftIndex>=i)throw Error('Invalid road point reference.');
   wayNodes.push(wayNodes[node.draftIndex]);
  }else wayNodes.push(addPoint(node.x,node.z));
 }
 for(let [i,segment] of segments.entries()){
  if(!segment||!['line','quadratic'].includes(segment.kind)||!Object.prototype.hasOwnProperty.call(styles,segment.roadType))throw Error('Invalid road segment type or shape.');
  let next={kind:segment.kind,roadType:segment.roadType};
  if(next.kind==='quadratic'){let a=points[wayNodes[i]],b=points[wayNodes[i+1]];next.control=addPoint((a.x+b.x)/2,(a.z+b.z)/2);}
  waySegments.push(next);
 }
 let way={id,nodes:wayNodes,segments:waySegments};
 if(Object.keys(points).length>50000||!validRoadVectors(points,[...data.ways,way]))throw Error('Road points must form distinct segments within the supported limits.');
 let connected=new Set(wayNodes),affected=data.ways.filter(other=>other.nodes.some(node=>connected.has(node))).map(other=>other.id);
 Object.assign(data.points,created);data.ways.push(way);
 return {way,affected};
}

export function snapRoadPoint(data,id,distance=2){
 if(!data.ways.some(way=>way.nodes.includes(id))||data.ways.some(way=>way.segments.some(segment=>segment.control===id)))return null;
 let source=data.points[id],candidates=new Set(data.ways.flatMap(way=>way.nodes));
 candidates.delete(id);
 let nearest=[...candidates].filter(other=>Math.hypot(source.x-data.points[other].x,source.z-data.points[other].z)<=distance).sort((a,b)=>Math.hypot(source.x-data.points[a].x,source.z-data.points[a].z)-Math.hypot(source.x-data.points[b].x,source.z-data.points[b].z));
 for(let target of nearest){
  let affected=data.ways.filter(way=>way.nodes.includes(id)||way.nodes.includes(target)).map(way=>way.id);
  let changes=data.ways.filter(way=>way.nodes.includes(id)).map(way=>({way,nodes:way.nodes}));
  for(let change of changes)change.way.nodes=change.nodes.map(node=>node===id?target:node);
  if(validRoadVectors(data.points,data.ways))return {id:target,affected};
  for(let change of changes)change.way.nodes=change.nodes;
 }
 return null;
}

export function deleteRoadSegment(data,wayId,index){
 let wayIndex=data.ways.findIndex(way=>way.id===wayId),way=data.ways[wayIndex];
 if(!way||!Number.isInteger(index)||index<0||index>=way.segments.length)return null;
 let leftNodes=way.nodes.slice(0,index+1),rightNodes=way.nodes.slice(index+1),replacement=[];
 if(leftNodes.length>1)replacement.push({...way,nodes:leftNodes,segments:way.segments.slice(0,index)});
 if(rightNodes.length>1){
  let id=way.id;
  if(replacement.length){let suffix=1;do{id=`${way.id}-split-${suffix++}`;}while(data.ways.some(other=>other.id===id));}
  replacement.push({...way,id,nodes:rightNodes,segments:way.segments.slice(index+1)});
 }
 data.ways.splice(wayIndex,1,...replacement);
 return replacement.map(item=>item.id);
}

export function pickRoad(points,ways,x,z){
 let best=null;
 for(let way of ways)for(let i=0;i<way.segments.length;i++){
  let segment=way.segments[i],a=points[way.nodes[i]],b=points[way.nodes[i+1]],path=segment.kind==='quadratic'?sampleRoadCurve(a,points[segment.control],b):[a,b];
  for(let j=1;j<path.length;j++){
   let p=path[j-1],q=path[j],dx=q.x-p.x,dz=q.z-p.z,span=dx*dx+dz*dz,t=span?Math.max(0,Math.min(1,((x-p.x)*dx+(z-p.z)*dz)/span)):0,distance=Math.hypot(x-p.x-t*dx,z-p.z-t*dz);
   if(distance<=roadStyle(way,segment.roadType??way.roadType).width/2+1&&(!best||distance<best.distance))best={way,index:i,distance};
  }
 }
 return best;
}
