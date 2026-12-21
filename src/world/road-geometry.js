import {roadBounds,roadFields,roadSurface,roadWidthAt} from './roads.js';

function clip(polygon,key,inside){
 let out=[];
 for(let i=0;i<polygon.length;i++){
  let a=polygon[i],b=polygon[(i+1)%polygon.length],va=a[key]*inside,vb=b[key]*inside;
  if(va<=0)out.push(a);
  if((va<0&&vb>0)||(va>0&&vb<0)){
   let t=va/(va-vb),p={};
   for(let k of ['x','z','asphalt','pavement','marking'])p[k]=a[k]+(b[k]-a[k])*t;
   out.push(p);
  }
 }
 return out;
}

export function buildRoadGeometry(network,step=.5,region=null){
 let b=region||roadBounds(network);
 if(region)network=network.filter(r=>r.bounds.maxX>=b.minX&&r.bounds.minX<=b.maxX&&r.bounds.maxZ>=b.minZ&&r.bounds.minZ<=b.maxZ);
 if(!network.length)return {road:[],pavement:[],marking:[],curb:[]};
 let minX=Math.floor(b.minX/step)*step,minZ=Math.floor(b.minZ/step)*step;
 let nx=Math.ceil((b.maxX-minX)/step),nz=Math.ceil((b.maxZ-minZ)/step),grid=[];
 for(let i=0;i<=nx;i++){
  grid[i]=[];
  for(let j=0;j<=nz;j++){let x=minX+i*step,z=minZ+j*step;grid[i][j]={x,z,...roadFields(network,x,z)};}
 }
 let result={road:[],pavement:[],marking:[],curb:[]};
 function add(type,poly){
  for(let i=1;i+1<poly.length;i++)for(let p of [poly[0],poly[i],poly[i+1]])result[type].push(p.x,p.z);
 }
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
  let a=grid[i][j],b=grid[i+1][j],c=grid[i][j+1],d=grid[i+1][j+1];
  for(let tri of [[a,c,b],[b,c,d]]){
   add('road',clip(tri,'asphalt',1));
   let pavement=clip(clip(tri,'pavement',1),'asphalt',-1);
   add('pavement',pavement);
   for(let k=0;k<pavement.length;k++){
    let p=pavement[k],q=pavement[(k+1)%pavement.length];
    if((Math.abs(p.pavement)<1e-8&&Math.abs(q.pavement)<1e-8||Math.abs(p.asphalt)<1e-8&&Math.abs(q.asphalt)<1e-8)&&Math.hypot(p.x-q.x,p.z-q.z)>1e-8)result.curb.push(p.x,p.z,q.x,q.z);
   }
  }
 }
 for(let road of network){
  if(!road.markings)continue;
  let directions=road.segments.map(segment=>({x:segment.dx/segment.span,z:segment.dz/segment.span}));
  function normal(before,after,offset){
   if(!before)before=after;
   if(!after)after=before;
   let dot=before.x*after.x+before.z*after.z,turn=before.x*after.z-before.z*after.x;
   if(dot<-.999)return {x:-before.z,z:before.x};
   let x=-(before.z+after.z)/(1+dot),z=(before.x+after.x)/(1+dot),length=Math.hypot(x,z);
   let limit=turn*offset<0?1:4;
   if(length>limit){x*=limit/length;z*=limit/length;}
   return {x,z};
  }
  function point(index,distance,offset){
   let segment=road.segments[index],t=(distance-segment.start)/segment.span,direction=directions[index];
   let start=road.startJoin?.direction,end=road.endJoin?.direction;
   let before=index?directions[index-1]:start?{x:-start.x,z:-start.z}:null;
   let after=index+1<directions.length?directions[index+1]:end||null;
   let a=normal(before,direction,offset),b=normal(direction,after,offset);
   return {x:segment.a.x+segment.dx*t+offset*(a.x+(b.x-a.x)*t),z:segment.a.z+segment.dz*t+offset*(a.z+(b.z-a.z)*t)};
  }
  let offsets=[];
  if(road.markings.center)offsets.push(0);
  if(road.markings.edges)offsets.push(-1,1);
  for(let side of offsets)for(let index=0;index<road.segments.length;index++){
   let segment=road.segments[index],finish=segment.start+segment.span;
   for(let s=segment.start;s<finish;){
    let begin=s,end=Math.min(s+.25,finish),mid=(s+end)/2,offset=distance=>side?side*(roadWidthAt(road,distance)/2-.45):0,p=point(index,mid,offset(mid)),t=(mid-segment.start)/segment.span;
    let sample={x:segment.a.x+segment.dx*t-directions[index].z*offset(mid),z:segment.a.z+segment.dz*t+directions[index].x*offset(mid)};s=end;
    if(region&&(p.x<region.minX||p.x>=region.maxX||p.z<region.minZ||p.z>=region.maxZ)||roadSurface(network,p.x,p.z)!=='marking'&&roadSurface(network,sample.x,sample.z)!=='marking')continue;
    let a=point(index,begin,offset(begin)-.14),b=point(index,begin,offset(begin)+.14),c=point(index,end,offset(end)-.14),d=point(index,end,offset(end)+.14);
    for(let v of [a,c,b,b,c,d])result.marking.push(v.x,v.z);
   }
  }
 }
 return result;
}
