// Coordinates and widths are in metres. Paths are polylines; curves are sampled
// into short segments so the same representation handles straight and curved roads.
export function quadraticCurve(start,control,end,steps=24){
 const points=[];
 for(let i=0;i<=steps;i++){let t=i/steps,u=1-t;points.push({x:u*u*start.x+2*u*t*control.x+t*t*end.x,z:u*u*start.z+2*u*t*control.z+t*t*end.z});}
 return points;
}

export function sampleRoadCurve(start,control,end){
 const points=[start],maxLength=10,maxAngle=5*Math.PI/180;
 function split(a,c,b,depth){
  let ax=c.x-a.x,az=c.z-a.z,bx=b.x-c.x,bz=b.z-c.z;
  let first=Math.hypot(ax,az),second=Math.hypot(bx,bz);
  let angle=first&&second?Math.atan2(Math.abs(ax*bz-az*bx),ax*bx+az*bz):0;
  if(depth===32||(first+second<=maxLength&&angle<=maxAngle)){points.push(b);return;}
  let ac={x:(a.x+c.x)/2,z:(a.z+c.z)/2},cb={x:(c.x+b.x)/2,z:(c.z+b.z)/2};
  let mid={x:(ac.x+cb.x)/2,z:(ac.z+cb.z)/2};
  split(a,ac,mid,depth+1);split(mid,cb,b,depth+1);
 }
 split(start,control,end,0);
 return points;
}

export function createRoadNetwork(definitions){
 return definitions.map(def=>{
  let length=0,segments=[];
  for(let i=1;i<def.points.length;i++){
   let a=def.points[i-1],b=def.points[i],dx=b.x-a.x,dz=b.z-a.z,span=Math.hypot(dx,dz);
   if(!span)continue;
   segments.push({a,b,dx,dz,span,start:length});
   length+=span;
  }
  if(!segments.length||!(def.width>0))throw new Error('A road needs a positive width and at least two distinct points');
  let margin=Math.max(def.width,def.startJoin?.width||0,def.endJoin?.width||0)/2+(def.pavement?.width||0)+1;
  let bounds={minX:Math.min(...def.points.map(p=>p.x))-margin,maxX:Math.max(...def.points.map(p=>p.x))+margin,minZ:Math.min(...def.points.map(p=>p.z))-margin,maxZ:Math.max(...def.points.map(p=>p.z))+margin};
  return {...def,segments,length,bounds};
 });
}

export const villageRoads=createRoadNetwork([
 {id:'main',width:6.2,points:[{x:0,z:-76},{x:0,z:76}],pavement:{width:1.5,from:21,to:121,sides:'both'},markings:{center:'dashed',edges:true}},
 {id:'cross',width:6.2,points:[{x:-65,z:0},{x:65,z:0}],markings:{center:'dashed',edges:true}},
 {id:'branch',width:6.2,points:[{x:0,z:64},{x:35,z:64},...quadraticCurve({x:35,z:64},{x:70,z:64},{x:70,z:105}).slice(1)],markings:{center:'dashed',edges:true}}
]);

function nearest(road,x,z){
 let best=null;
 for(let index=0;index<road.segments.length;index++){
  let segment=road.segments[index];
  let projection=((x-segment.a.x)*segment.dx+(z-segment.a.z)*segment.dz)/segment.span;
  let t=Math.max(0,Math.min(1,projection/segment.span));
  let dx=x-(segment.a.x+t*segment.dx),dz=z-(segment.a.z+t*segment.dz),dist=Math.hypot(dx,dz);
  let cap=-Infinity;
  if(road.startJunction&&index===0)cap=Math.max(cap,-projection);
  if(road.endJunction&&index===road.segments.length-1)cap=Math.max(cap,projection-segment.span);
  if(!best||dist<best.distance)best={distance:dist,along:segment.start+t*segment.span,side:(segment.dx*dz-segment.dz*dx)/segment.span,cap};
 }
 return best;
}

export function roadWidthAt(road,along){
 let length=Math.min(10,road.length/2),width=road.width;
 if(length&&road.startJoin&&along<length)width=road.startJoin.width+(width-road.startJoin.width)*Math.max(0,along)/length;
 if(length&&road.endJoin&&along>road.length-length)width=road.endJoin.width+(width-road.endJoin.width)*Math.max(0,road.length-along)/length;
 return width;
}
function continuation(a,b){
 let aStart=a.along<=15&&a.road.startJoin,aEnd=a.road.length-a.along<=15&&a.road.endJoin;
 let bStart=b.along<=15&&b.road.startJoin,bEnd=b.road.length-b.along<=15&&b.road.endJoin;
 return Boolean(aStart&&(bStart&&aStart.node===bStart.node||bEnd&&aStart.node===bEnd.node)||aEnd&&(bStart&&aEnd.node===bStart.node||bEnd&&aEnd.node===bEnd.node));
}

// Asphalt takes precedence over pavement at junctions. Markings stop before
// another road's carriageway instead of continuing through the junction.
export function roadSurface(network,x,z){
 let hits=[];
 for(let road of network){let b=road.bounds;if(x>=b.minX&&x<=b.maxX&&z>=b.minZ&&z<=b.maxZ)hits.push({road,...nearest(road,x,z)});}
 let asphalt=hits.filter(hit=>hit.cap<=0&&hit.distance<=roadWidthAt(hit.road,hit.along)/2);
 if(asphalt.length){
  let hit=asphalt.reduce((a,b)=>a.distance<b.distance?a:b),r=hit.road,m=r.markings;
  let junction=hits.some(other=>other.road!==r&&other.cap<=0&&!continuation(hit,other)&&other.distance<=roadWidthAt(other.road,other.along)/2+1);
  let center=m?.center&&(m.center==='solid'||m.center==='dashed'&&hit.along%6<3)&&Math.abs(hit.side)<.26;
  let edge=m?.edges&&Math.abs(Math.abs(hit.side)-(roadWidthAt(r,hit.along)/2-.45))<.26;
  return !junction&&(center||edge)?'marking':'road';
 }
 for(let hit of hits){
  let p=hit.road.pavement;
  if(p&&hit.cap<=0&&hit.along>=(p.from??0)&&hit.along<=(p.to??hit.road.length)&&hit.distance<=roadWidthAt(hit.road,hit.along)/2+p.width&&(p.sides==='both'||p.sides==='left'&&hit.side>0||p.sides==='right'&&hit.side<0))return 'pavement';
 }
 return null;
}

export function roadBounds(network){
 let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
 for(let road of network){let margin=Math.max(road.width,road.startJoin?.width||0,road.endJoin?.width||0)/2+(road.pavement?.width||0)+1;for(let p of road.points){minX=Math.min(minX,p.x-margin);maxX=Math.max(maxX,p.x+margin);minZ=Math.min(minZ,p.z-margin);maxZ=Math.max(maxZ,p.z+margin);}}
 return {minX,minZ,maxX,maxZ};
}

// Signed distances allow the renderer to interpolate the actual boundary
// through each terrain cell instead of colouring entire square cells.
export function roadFields(network,x,z){
 let hits=[];
 for(let road of network){let b=road.bounds;if(x>=b.minX&&x<=b.maxX&&z>=b.minZ&&z<=b.maxZ)hits.push({road,...nearest(road,x,z)});}
 let asphalt=2,pavement=2,marking=2;
 for(let hit of hits){
  let r=hit.road,half=roadWidthAt(r,hit.along)/2,p=r.pavement,m=r.markings;
  asphalt=Math.min(asphalt,Math.max(hit.distance-half,hit.cap));
  if(p){
   let side=p.sides==='both'?-2:p.sides==='left'?-hit.side:hit.side;
   pavement=Math.min(pavement,Math.max(hit.distance-half-p.width,(p.from??0)-hit.along,hit.along-(p.to??r.length),side,hit.cap));
  }
  if(m){
   let center=2,edge=2;
   if(m.center){
    let dash=m.center==='dashed'?Math.max(-(hit.along%6),(hit.along%6)-3):-2;
    center=Math.max(Math.abs(hit.side)-.16,dash,hit.distance-half);
   }
   if(m.edges)edge=Math.max(Math.abs(Math.abs(hit.side)-(half-.45))-.14,hit.distance-half);
   let field=Math.max(Math.min(center,edge),hit.cap);
   for(let other of hits)if(other.road!==r&&other.cap<=0&&!continuation(hit,other))field=Math.max(field,roadWidthAt(other.road,other.along)/2+1-other.distance);
   marking=Math.min(marking,field);
  }
 }
 return {asphalt,pavement,marking};
}
