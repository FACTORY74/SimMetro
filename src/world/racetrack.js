import {sampleRoadCurve} from './roads.js';

// Keep distances in the same sampled geometry used by road tile clipping.
export function raceMarkings(way,points){
 const kerbs=[];
 let length=0,finish;
 for(let i=0;i<way.segments.length;i++){
  const segment=way.segments[i],a=points[way.nodes[i]],b=points[way.nodes[i+1]];
  const control=segment.control&&points[segment.control];
  const path=segment.kind==='quadratic'?sampleRoadCurve(a,control,b):[a,b];
  let span=0;
  for(let j=1;j<path.length;j++)span+=Math.hypot(path[j].x-path[j-1].x,path[j].z-path[j-1].z);
  if(segment.corner&&control){
   const cross=(control.x-a.x)*(b.z-control.z)-(control.z-a.z)*(b.x-control.x);
   if(Math.abs(cross)>1e-6)kerbs.push({from:length,to:length+span,side:Math.sign(cross)});
  }
  if(segment.finish)finish=length+span*.5;
  length+=span;
 }
 return {kerbs,...(finish===undefined?{}:{finish})};
}
