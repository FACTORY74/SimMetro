// Lane, junction and parking path geometry shared by the traffic graph, simulation and traces.
import {rectanglesOverlap} from './driving.js';
import {junctionClearance,vehicleLength,trafficVehicleSize} from './traffic-rules.js';

export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const angleDifference=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
// Begin turns before the node so right turns do not loop around the offset lane endpoints.
function nearsideTurn(edge,next){
 if(!next||!edge.throughApproach||next.throughExit)return false;
 const a=edge.endDirection,b=next.startDirection;
 const angle=Math.atan2(a.dz*b.dx-a.dx*b.dz,a.dx*b.dx+a.dz*b.dz);
 return angle<-.5&&angle>-2.4;
}
export const junctionInset=(edge,next)=>Math.min(nearsideTurn(edge,next)?5:4,edge.length/3);
// Complete the turn before the nose of an opposing car waiting at its line.
export const junctionExit=edge=>Math.min(junctionClearance-vehicleLength,edge.length/3);

export function pathLength(points){let length=0,segments=[];for(let i=1;i<points.length;i++){let a=points[i-1],b=points[i],span=Math.hypot(b.x-a.x,b.z-a.z);if(span){segments.push({a,b,start:length,span,dx:(b.x-a.x)/span,dz:(b.z-a.z)/span});length+=span;}}return {segments,length};}
export function lanePath(points,offset){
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
export function position(edge,along){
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
export function junctionConnector(incoming,outgoing,node,id,maxExit=Infinity){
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

export function vehiclePathsOverlap(first,second,firstVehicle,secondVehicle){
 const samples=path=>{
  const steps=Math.ceil(path.length/.5);
  return Array.from({length:steps+1},(_,i)=>position(path,path.length*i/steps));
 };
 const other=samples(second);
 const firstSize=trafficVehicleSize(firstVehicle),secondSize=trafficVehicleSize(secondVehicle);
 const radius=(Math.hypot(firstSize.w,firstSize.d)+Math.hypot(secondSize.w,secondSize.d))/2;
 return samples(first).some(a=>other.some(b=>Math.hypot(a.x-b.x,a.z-b.z)<radius&&
  rectanglesOverlap({...a,...firstSize},{...b,...secondSize})));
}

export function parkingConnector(anchor,reverse=false){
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
