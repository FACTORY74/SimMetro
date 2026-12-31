import {giveWayLineDistance,throughArms} from '../world/traffic-rules.js';

export function roadPaint(road){
 const oneWay=['yes','1','true','-1'].includes(road.tags?.oneway);
 const paved=road.rank===3&&road.surface!=='earth'&&!['racetrack','race-pit'].includes(road.tags?.highway);
 return {
  centre:paved&&!oneWay&&road.tags?.lanes!=='1'&&(road.width>=4.8||road.markings?.center==='dashed'),
  edges:paved&&(road.width>=5.5||!!road.markings?.edges)
 };
}

export function giveWayMarkings(node){
 const arms=node.arms.filter(arm=>arm.road.traffic!==false&&!['private','no'].includes(arm.road.tags?.access));
 if(arms.length<3)return [];
 const through=throughArms(arms);
 const lines=[];
 for(const arm of arms){
  if(!arm.incoming||through.has(arm))continue;
  const {road,sign}=arm,oneWay=['yes','1','true','-1'].includes(road.tags?.oneway);
  for(const distance of [giveWayLineDistance,giveWayLineDistance+.45]){
   const along=arm.along+sign*distance;
   if(along<0||along>road.length)continue;
   const segment=road.segments.find(s=>along>=s.start&&along<=s.start+s.span);
   if(!segment)continue;
   const t=(along-segment.start)/segment.span,dx=sign*segment.dx/segment.span,dz=sign*segment.dz/segment.span;
   const x=segment.a.x+t*segment.dx,z=segment.a.z+t*segment.dz,half=road.width/2;
   lines.push({a:{x:x-(oneWay?dz*half:0),z:z+(oneWay?dx*half:0)},b:{x:x+dz*half,z:z-dx*half}});
  }
 }
 return lines;
}

// The terrain grid has two triangles per cell, in row-major order.
// Rasterise a conservative strip so empty tile areas need no road shading.
export function roadTriangles(runs,tile,n,indices){
 const cell=tile.size/n,used=new Uint8Array(n*n),result=[];
 const clamp=i=>Math.min(n-1,Math.max(0,Math.floor(i)));
 for(const r of runs){
  const pad=(r.width*.5+(r.pavement?.width??0)+.6)/cell;
  for(let i=1;i<r.points.length;i++){
   const a=r.points[i-1],b=r.points[i];
   const x=(a.x-tile.x)/cell,z=(a.z-tile.z)/cell;
   const dx=(b.x-a.x)/cell,dz=(b.z-a.z)/cell;
   const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))));
   for(let k=0;k<=steps;k++){
    const u=x+dx*k/steps,v=z+dz*k/steps;
    const left=clamp(u-pad-.5),right=clamp(u+pad+.5);
    for(let j=clamp(v-pad-.5);j<=clamp(v+pad+.5);j++)used.fill(1,j*n+left,j*n+right+1);
   }
  }
 }
 for(let i=0;i<used.length;i++)if(used[i])for(let k=0;k<6;k++)result.push(indices[6*i+k]);
 return result;
}

// Intersect consecutive offset lines at the bend. Clamp the mitre to
// avoid spikes at switchbacks. All coordinates and widths are in metres.
function path(points,offset=0){
 const line=new Path2D();
 let before;
 for(let i=0;i<points.length;i++){
  const p=points[i],next=points[i+1];
  let x=p.x,z=p.z;
  if(offset){
   const span=next?Math.hypot(next.x-x,next.z-z):0;
   const after=span?{x:(z-next.z)/span,z:(next.x-x)/span}:before;
   before??=after;
   const k=offset/Math.max(.65,1+before.x*after.x+before.z*after.z);
   x+=(before.x+after.x)*k;z+=(before.z+after.z)*k;
   before=after;
  }
  if(i)line.lineTo(x,z);else line.moveTo(x,z);
 }
 return line;
}

function pavementPoints(road){
 const {pavement:p,points}=road;
 if(p.from===undefined&&p.to===undefined)return points;
 const result=[];
 let along=road.start;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],span=Math.hypot(b.x-a.x,b.z-a.z);
  const lo=Math.max(0,((p.from??0)-along)/span),hi=Math.min(1,((p.to??Infinity)-along)/span);
  if(lo<hi){
   const at=t=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
   if(!result.length)result.push(at(lo));
   result.push(at(hi));
  }
  along+=span;
 }
 return result;
}

function roadInterval(road,from,to){
 const result=[];
 let along=road.start;
 for(let i=1;i<road.points.length;i++){
  const a=road.points[i-1],b=road.points[i],span=Math.hypot(b.x-a.x,b.z-a.z);
  const lo=Math.max(0,(from-along)/span),hi=Math.min(1,(to-along)/span);
  if(lo<hi){
   const at=t=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
   const first=at(lo),last=at(hi);
   if(Math.hypot(last.x-first.x,last.z-first.z)>1e-7){
    if(!result.length)result.push(first);
    result.push(last);
   }
  }
  along+=span;
 }
 return result;
}

function finishPosition(road,distance){
 let along=road.start;
 for(let i=1;i<road.points.length;i++){
  const a=road.points[i-1],b=road.points[i],span=Math.hypot(b.x-a.x,b.z-a.z);
  if(distance>=along&&distance<=along+span){
   const t=(distance-along)/span;
   return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,dx:(b.x-a.x)/span,dz:(b.z-a.z)/span};
  }
  along+=span;
 }
}

export function drawRoadSurface(canvas,{runs,junctions},left,top,scale){
 const ground=canvas.getContext('2d'),detail=scale>=2;
 function setup(ctx){
  ctx.setTransform(scale,0,0,scale,-left*scale,-top*scale);
  ctx.lineJoin='round';ctx.lineCap='round';
 }
 setup(ground);
 const stroke=(ctx,line,width,colour)=>{
  ctx.strokeStyle=colour;ctx.lineWidth=width;ctx.stroke(line);
 };
 const lines=runs.map(road=>({road,line:path(road.points)}));
 // Draw pavements first so every intersecting carriageway opens a road mouth.
 ground.lineCap='butt';
 for(const {road:r} of lines){
  const p=r.pavement;
  if(!p)continue;
  const points=pavementPoints(r);
  if(points.length<2)continue;
  for(const [side,name] of [[1,'left'],[-1,'right']]){
   if(p.sides!=='both'&&p.sides!==name)continue;
   stroke(ground,path(points,side*(r.width*.5+p.width*.5)),p.width,'#a7a49b');
   stroke(ground,path(points,side*(r.width*.5+.08)),.16,'#777870');
  }
 }
 ground.lineCap='round';
 for(let rank=0;rank<=3;rank++){
  const group=lines.filter(({road})=>road.rank===rank);
  // Build shoulders, then fill the entire class so junctions join cleanly.
  for(const {road:r,line} of group){
   const w=Math.max(r.width,1.25/scale);
   if(detail&&r.surface==='earth'){
    stroke(ground,line,w+.86,'rgba(126,122,68,.38)');
    stroke(ground,line,w+.58,'rgba(155,130,85,.68)');
   }else stroke(ground,line,w+.62,r.surface==='earth'?'#907950':'#877f70');
   stroke(ground,line,w+.24,r.surface==='earth'?'#a58e67':'#514f48');
  }
  for(const {road:r,line} of group){
   const w=Math.max(r.width,1.25/scale);
   const colour=r.surface==='earth'?(rank?'#b79b72':'#c4ae88'):rank<3&&r.surface==='paved'?'#a59f93':rank===3?'#55575a':'#696965';
   stroke(ground,line,w,colour);
   if(detail&&rank===0&&r.surface==='earth')stroke(ground,line,w*.57,'rgba(235,209,159,.32)');
   if(rank===1&&r.surface==='earth')stroke(ground,line,w*.32,'#918956');
  }
 }
 if(!detail)return;
 // Wear belongs to the asphalt and continues under every junction.
 ground.lineCap='butt';
 const paved=lines.filter(({road:r})=>r.rank===3&&r.surface!=='earth');
 for(const {road:r} of paved)for(const side of [-1,1]){
  const track=path(r.points,side*r.width*.245);
  stroke(ground,track,r.width*.29,'rgba(185,180,164,.085)');
  stroke(ground,track,r.width*.14,'rgba(210,204,186,.055)');
 }
 // Subtract each side-road mouth separately. Overlapping approaches must
 // stay open, so intersect the clips instead of combining their holes.
 function excludeArm(node,arm){
  const {x,z}=node,{dx,dz,width}=arm;
  const half=width*.5,length=Math.max(...node.arms.map(a=>a.width))*1.5;
  ground.beginPath();
  ground.rect(left,top,canvas.width/scale,canvas.height/scale);
  ground.moveTo(x-dz*half,z+dx*half);
  ground.lineTo(x+dz*half,z-dx*half);
  ground.lineTo(x+dx*length+dz*half,z+dz*length-dx*half);
  ground.lineTo(x+dx*length-dz*half,z+dz*length+dx*half);
  ground.closePath();ground.clip('evenodd');
 }
 for(const {road:r,line} of paved){
  const {centre,edges}=roadPaint(r);
  const connected=[...junctions].filter(node=>node.arms.some(a=>a.id===r.id));
  if(edges){
   ground.save();
   for(const node of connected)for(const arm of node.arms){
    if(arm.id===r.id||node.through.has(r.id)&&node.through.has(arm.id))continue;
    excludeArm(node,arm);
   }
   for(const side of [-1,1])stroke(ground,path(r.points,side*(r.width*.5-.27)),.125,'#dedac4');
   ground.restore();
  }
  if(centre){
   ground.save();
   for(const node of connected)if(!node.through.has(r.id)){
    const radius=Math.max(...node.arms.map(a=>a.width))*.5+.18;
    ground.beginPath();ground.rect(left,top,canvas.width/scale,canvas.height/scale);
    ground.moveTo(node.x+radius,node.z);ground.arc(node.x,node.z,radius,0,2*Math.PI);
    ground.clip('evenodd');
   }
   ground.setLineDash([2.6,3.8]);ground.lineDashOffset=r.start%6.4;
   stroke(ground,line,.165,'#f4ecd2');
   ground.restore();
  }
 }
 ground.save();
 ground.lineCap='butt';ground.setLineDash([.6,.45]);ground.lineDashOffset=0;
 for(const node of junctions)for(const marking of giveWayMarkings(node)){
  const line=new Path2D();line.moveTo(marking.a.x,marking.a.z);line.lineTo(marking.b.x,marking.b.z);
  stroke(ground,line,.18,'#f4ecd2');
 }
 ground.restore();
 ground.lineCap='butt';
 for(const {road:r} of lines){
  if(!r.race)continue;
  for(const kerb of r.race.kerbs){
   const first=Math.max(0,Math.floor((r.start-kerb.from)/3));
   for(let i=first,from=kerb.from+first*3;from<kerb.to&&from<r.end;i++,from+=3){
    const points=roadInterval(r,from,Math.min(from+3,kerb.to));
    if(points.length>1)stroke(ground,path(points,kerb.side*(r.width*.5-.6)),1.2,i%2?'#f4f1e8':'#c42a2e');
   }
  }
  const finish=finishPosition(r,r.race.finish);
  if(!finish)continue;
  const {x,z,dx,dz}=finish,columns=Math.ceil(r.width),width=r.width/columns;
  for(let row=0;row<2;row++)for(let col=0;col<columns;col++){
   const a=-1+row,b=a+1,c=-r.width/2+col*width,d=c+width;
   const point=(along,side)=>({x:x+dx*along-dz*side,z:z+dz*along+dx*side});
   const vertices=[point(a,c),point(b,c),point(b,d),point(a,d)],square=new Path2D();
   square.moveTo(vertices[0].x,vertices[0].z);
   for(const p of vertices.slice(1))square.lineTo(p.x,p.z);
   square.closePath();
   ground.fillStyle=(row+col)%2?'#f4f1e8':'#242424';ground.fill(square);
  }
 }
}
