// The overview and minimap use the same road centre lines as the terrain.
// Draw a whole class of shoulders before its surfaces to join adjacent ways.
export function drawRoadLines(ctx,roads,left,top,scale,map=false){
 ctx.lineCap='round';ctx.lineJoin='round';
 function stroke(road,color,width){
  ctx.beginPath();
  const [first]=road.points;
  ctx.moveTo((first.x-left)*scale,(first.z-top)*scale);
  for(let i=1;i<road.points.length;i++){
   const p=road.points[i];
   ctx.lineTo((p.x-left)*scale,(p.z-top)*scale);
  }
  ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
 }
 for(let rank=0;rank<=3;rank++){
  const group=roads.filter(r=>r.rank===rank);
  const width=r=>Math.max(r.width*scale,map?[.7,1,1.25,1.85][rank]:1.25);
  if(rank>=2)for(const r of group){
   stroke(r,map?'#544d3f':r.surface==='earth'?'#a28c66':'#ada79a',width(r)+(map ? .95:.5*scale));
  }
  for(const r of group){
   const color=map?['#e0c69b','#efd497','#f5e1bb','#fff6dd'][rank]:
    r.surface==='earth'?(rank===0?'#c3a679':'#b69b73'):
    r.surface==='paved'?'#a09b8f':rank===3?'#555858':'#696965';
   stroke(r,color,width(r));
   if(!map&&rank===1&&r.surface==='earth'&&scale>=1)stroke(r,'#96905d',r.width*.32*scale);
  }
 }
}

export function visibleRoads(roads,x,z,w,h){
 return roads.filter(({bounds:b,segments,width})=>{
  if(b.minX>x+w||b.maxX<x||b.minZ>z+h||b.maxZ<z)return false;
  const pad=width*.5+1;
  return segments.some(({a,b})=>Math.min(a.x,b.x)<=x+w+pad&&Math.max(a.x,b.x)>=x-pad&&
   Math.min(a.z,b.z)<=z+h+pad&&Math.max(a.z,b.z)>=z-pad);
 });
}
