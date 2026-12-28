// A road or footpath as a line people can walk: positions by distance along it.
import {wayPoints} from './road-vectors.js';

export function createRoute(points){
 const starts=[0],spans=[];
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],span=Math.hypot(b.x-a.x,b.z-a.z);
  if(!span)continue;
  spans.push({a,dx:(b.x-a.x)/span,dz:(b.z-a.z)/span,span});
  starts.push(starts.at(-1)+span);
 }
 if(!spans.length)return null;
 const length=starts.at(-1);
 function point(distance){
  let low=0,high=spans.length-1;
  while(low<high){
   const middle=(low+high+1)>>1;
   if(starts[middle]<=distance)low=middle;else high=middle-1;
  }
  const s=spans[low],t=Math.max(0,Math.min(s.span,distance-starts[low]));
  return {x:s.a.x+s.dx*t,z:s.a.z+s.dz*t};
 }
 return {
  length,
  // The heading spans a couple of metres, so walkers round sharp corners in a few steps.
  at(distance){
   const back=point(distance-1),ahead=point(distance+1);
   return {...point(distance),heading:Math.atan2(ahead.x-back.x,ahead.z-back.z)};
  },
  nearest(x,z){
   let best=Infinity,distance=0;
   spans.forEach((s,i)=>{
    const t=Math.max(0,Math.min(s.span,(x-s.a.x)*s.dx+(z-s.a.z)*s.dz));
    const gap=Math.hypot(x-s.a.x-s.dx*t,z-s.a.z-s.dz*t);
    if(gap<best){best=gap;distance=starts[i]+t;}
   });
   return distance;
  }
 };
}

// Routes are shared by everyone on a way and rebuilt whenever the road network is recompiled.
export function createRouteLookup(network){
 let version=null,routes=new Map();
 return id=>{
  if(!id)return null;
  const {roads,ways,points}=network();
  if(roads!==version){version=roads;routes=new Map();}
  if(!routes.has(id)){
   const way=ways.find(way=>way.id===id);
   routes.set(id,way?createRoute(wayPoints(way,points)):null);
  }
  return routes.get(id);
 };
}
