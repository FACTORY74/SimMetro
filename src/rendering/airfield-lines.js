import {compiledAirfield,boundsTouch,runwayOutline,runwayFrame,runwayDesignation} from '../world/airfield.js';

const colors={asphalt:'#4d5153',concrete:'#a7a69f',grass:'#6f864d'};
function polygon(ctx,points){
 ctx.moveTo(points[0].x,points[0].z);
 for(const p of points.slice(1))ctx.lineTo(p.x,p.z);
 ctx.closePath();
}
function path(ctx,surface){
 ctx.beginPath();ctx.moveTo(surface.points[0].x,surface.points[0].z);
 for(const p of surface.points.slice(1))ctx.lineTo(p.x,p.z);
}
export function markingOrder(airfield){
 return (airfield?.surfaces??[]).map((surface,index)=>({surface,index}))
  .sort((a,b)=>(a.surface.kind==='runway'?2:a.surface.kind==='taxiway'?1:0)-(b.surface.kind==='runway'?2:b.surface.kind==='taxiway'?1:0)||
   (a.surface.priority??0)-(b.surface.priority??0)||b.index-a.index).map(entry=>entry.surface);
}
// All pavement is painted into one texture; intersecting strips never become
// overlapping meshes. Later (higher-priority) runway footprints clip paint.
export function drawAirfield(ctx,airfield,x,z,scale,width,height,mini=false){
 const bounds={minX:x,minZ:z,maxX:x+width,maxZ:z+height},visible=new Set(compiledAirfield(airfield).filter(a=>boundsTouch(a.bounds,bounds)).map(a=>a.surface));
 const ordered=markingOrder(airfield).filter(surface=>visible.has(surface));
 if(!ordered.length)return false;
 ctx.save();ctx.translate(-x*scale,-z*scale);ctx.scale(scale,scale);
 for(const surface of ordered){
  ctx.fillStyle=ctx.strokeStyle=colors[surface.surface];ctx.lineWidth=surface.width;
  if(surface.kind==='apron'||surface.kind==='runway'){
   ctx.beginPath();polygon(ctx,surface.kind==='runway'?runwayOutline(surface):surface.points);ctx.fill();
  }else{ctx.lineCap=ctx.lineJoin='round';path(ctx,surface);ctx.stroke();}
 }
 for(let i=0;i<ordered.length;i++){
  const surface=ordered[i];if(surface.kind==='apron')continue;
  ctx.save();
  for(const higher of ordered.slice(i+1).filter(s=>s.kind==='runway')){
   ctx.beginPath();ctx.rect(x-1,z-1,width+2,height+2);polygon(ctx,runwayOutline(higher));ctx.clip('evenodd');
  }
  if(surface.kind==='taxiway'){
   if(surface.surface!=='grass'){ctx.strokeStyle='#edcd54';ctx.lineWidth=mini?Math.max(.15,.7/scale):.15;ctx.lineCap=ctx.lineJoin='round';path(ctx,surface);ctx.stroke();}
  }else runwayMarkings(ctx,surface,airfield.magneticVariation,mini,scale);
  ctx.restore();
 }
 ctx.restore();return true;
}
function runwayMarkings(ctx,surface,variation,mini,scale){
 const {a,b,length,dx,dz}=runwayFrame(surface),w=surface.width,edge=w>=30?.9:.45;
 ctx.save();ctx.translate(a.x,a.z);ctx.rotate(Math.atan2(dz,dx));
 ctx.fillStyle=ctx.strokeStyle='#f4f3e7';ctx.lineCap='butt';
 if(surface.surface==='grass'){
  for(let u=0;u<=length;u+=50)for(const side of [-1,1])ctx.fillRect(u,side*w/2-.45,3,.9);
 }else{
  ctx.lineWidth=mini?Math.max(.45,.7/scale):.45;ctx.setLineDash([30,30]);
  ctx.beginPath();ctx.moveTo(70,0);ctx.lineTo(Math.max(70,length-70),0);ctx.stroke();ctx.setLineDash([]);
  for(const side of [-1,1])ctx.fillRect(0,side*(w-edge)/2-edge/2,length,edge);
 }
 ctx.restore();
 if(surface.surface==='grass'||mini)return;
 const count=w>=60?16:w>=45?12:w>=30?8:w>=23?6:w>=18?4:2,stripe=Math.min(1.8,(w-2)/(2*count));
 const numbers=runwayDesignation(surface,variation);
 for(let end=0;end<2;end++){
  const start=end?b:a,angle=Math.atan2(end?-dz:dz,end?-dx:dx)+Math.PI/2;
  ctx.save();ctx.translate(start.x,start.z);ctx.rotate(angle);ctx.fillStyle='#f4f3e7';
  for(let i=0;i<count/2;i++)for(const side of [-1,1])ctx.fillRect(side>0?stripe*(1+2*i):-stripe*(2+2*i),-36,stripe,30);
  ctx.font='bold 12px monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.scale(Math.min(.7,(w-2)/14.4),1);ctx.fillText(numbers[end],0,-53);
  ctx.restore();
 }
}
