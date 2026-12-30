import {drawRoadLines,visibleRoads} from './road-lines.js';
import {golfSurfaces} from '../world/golf.js';
import {drawAirfield} from './airfield-lines.js';

const size=256,center=size/2,radius=104,defaultRange=150;
const groundColors={grass:'#789854',rock:'#918a76',sand:'#dac593',gravel:'#b7aa8b',freshwater:'#4d9d9c',sea:'#38758b',concrete:'#b4b3a7'};

export function zoomMinimap(range,zoomIn){return Math.max(40,Math.min(1200,range*(zoomIn ? .8:1.25)));}

export function minimapPoint(x,z,player,range=defaultRange){
 const scale=radius/range;
 return {x:center+(x-player.x)*scale,y:center+(z-player.z)*scale};
}

export function updateWindIndicator(indicator,arrow,label,wind){
 const speed=Math.hypot(wind.windX,wind.windZ),text=`${speed.toFixed(1)} m/s`;
 arrow.style.visibility=speed?'':'hidden';
 arrow.style.transform=`rotate(${Math.atan2(wind.windZ,wind.windX)}rad)`;
 label.textContent=text;
 indicator.setAttribute('aria-label',speed?`Wind blowing toward ${Math.round(wind.windDegrees)%360} degrees at ${text}`:`No wind, ${text}`);
}

export function drawMinimap(ctx,{player,yaw,roads,buildings,features,records,trees,vehicles,landscape,airfield,quays=[],range=defaultRange}){
 const scale=radius/range,point=p=>minimapPoint(p.x,p.z,player,range);
 const nearby=(x,z,margin=0)=>Math.abs(x-player.x)<=range+margin&&Math.abs(z-player.z)<=range+margin;
 const polygon=(points,fill,stroke)=>{
  if(!points.length)return;
  ctx.beginPath();let p=point(points[0]);ctx.moveTo(p.x,p.y);
  for(let i=1;i<points.length;i++){p=point(points[i]);ctx.lineTo(p.x,p.y);}
  ctx.closePath();ctx.fillStyle=fill;ctx.fill();
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.8;ctx.stroke();}
 };
 ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,size,size);
 ctx.fillStyle='#14191b';ctx.beginPath();ctx.arc(center,center,126,0,Math.PI*2);ctx.fill();
 ctx.save();ctx.beginPath();ctx.arc(center,center,radius,0,Math.PI*2);ctx.clip();
 ctx.fillStyle=groundColors.grass;ctx.fillRect(center-radius,center-radius,radius*2,radius*2);
 if(landscape){
  const step=8;
  for(let y=center-radius;y<center+radius;y+=step)for(let x=center-radius;x<center+radius;x+=step){
   let wx=player.x+(x+step/2-center)/scale,wz=player.z+(y+step/2-center)/scale;
   ctx.fillStyle=groundColors[landscape.sample(wx,wz).kind];ctx.fillRect(x,y,step,step);
  }
 }
 for(let tree of trees)if(nearby(tree.x,tree.z,5)){
  let p=point(tree);ctx.fillStyle='#416d3c';ctx.beginPath();ctx.arc(p.x,p.y,Math.max(1.4,tree.radius*scale),0,Math.PI*2);ctx.fill();
 }
 for(let record of records)if(record.kind==='tree'&&nearby(record.x,record.z,5)){
  let p=point(record);ctx.fillStyle='#416d3c';ctx.beginPath();ctx.arc(p.x,p.y,2.4,0,Math.PI*2);ctx.fill();
 }
 const featureColors={'tarmac-drive':'#777b72','flower-bed':'#a1836a','patch-sand':'#cbb88c','patch-gravel':'#99958a','patch-tarmac':'#55575a','patch-parking':'#626e81','patch-concrete':'#a3a095','patch-loading':'#a7945a'};
 for(const feature of [...features].filter(f=>featureColors[f.kind]||golfSurfaces[f.kind]).sort((a,b)=>a.id.localeCompare(b.id))){
  let xs=feature.points.map(p=>p.x),zs=feature.points.map(p=>p.z);
  if(Math.max(...xs)>=player.x-range&&Math.min(...xs)<=player.x+range&&Math.max(...zs)>=player.z-range&&Math.min(...zs)<=player.z+range)polygon(feature.points,featureColors[feature.kind]??golfSurfaces[feature.kind].colour);
 }
 ctx.lineCap='round';ctx.lineJoin='round';
 if(landscape?.roadNetwork){
  const x=player.x-range,z=player.z-range;
  const network=landscape.roadNetwork;
  const local=network.sections?.(x,z,range*2,range*2).runs??visibleRoads(network.roads,x,z,range*2,range*2);
  drawRoadLines(ctx,local,player.x-center/scale,player.z-center/scale,scale,true);
 }
 else for(let road of roads){
  let b=road.bounds;if(b.maxX<player.x-range||b.minX>player.x+range||b.maxZ<player.z-range||b.minZ>player.z+range)continue;
  ctx.beginPath();let p=point(road.points[0]);ctx.moveTo(p.x,p.y);
  for(let i=1;i<road.points.length;i++){p=point(road.points[i]);ctx.lineTo(p.x,p.y);}
  ctx.strokeStyle='#c9bc94';ctx.lineWidth=Math.max(2,road.width*scale);ctx.stroke();
 }
 drawAirfield(ctx,airfield,player.x-center/scale,player.z-center/scale,scale,size/scale,size/scale,true);
 for(const quay of quays)polygon(quay.points,quay.material==='stonework'?'#8b8172':'#b4b3a7','#62645c');
 for(let area of buildings){
  if(area.maxX<player.x-range||area.minX>player.x+range||area.maxZ<player.z-range||area.minZ>player.z+range)continue;
  polygon(area.points,'#98968a','#51594c');
 }
 for(let vehicle of vehicles)if(nearby(vehicle.x,vehicle.z)){
  let p=point(vehicle);ctx.fillStyle='#f0d99c';ctx.beginPath();ctx.arc(p.x,p.y,1.3,0,Math.PI*2);ctx.fill();
 }
 ctx.fillStyle='#142323cc';ctx.fillRect(center-40,198,80,24);
 ctx.fillStyle='#f3f5f1';ctx.font='18px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillText(`${Math.round(range)} m`,center,210);
 ctx.save();ctx.translate(center,center);ctx.rotate(-yaw);
 ctx.beginPath();ctx.moveTo(0,-11);ctx.lineTo(7,8);ctx.lineTo(0,5);ctx.lineTo(-7,8);ctx.closePath();
 ctx.fillStyle='#49e2df';ctx.fill();ctx.strokeStyle='#10272a';ctx.lineWidth=1.5;ctx.stroke();ctx.restore();
 ctx.restore();
 ctx.strokeStyle='#f3f5f1';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(center,center,radius+1,0,Math.PI*2);ctx.stroke();
 ctx.lineWidth=2;ctx.beginPath();ctx.arc(center,center,125,0,Math.PI*2);ctx.stroke();
 for(let i=0;i<16;i++){
  let angle=i*Math.PI/8,major=i%4===0,inner=major?radius+1:113,outer=major?110:118;
  ctx.beginPath();ctx.moveTo(center+Math.sin(angle)*inner,center-Math.cos(angle)*inner);
  ctx.lineTo(center+Math.sin(angle)*outer,center-Math.cos(angle)*outer);ctx.lineWidth=major?2:1;ctx.stroke();
 }
 ctx.fillStyle='#f3f5f1';ctx.font='bold 11px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
 for(let [label,x,y] of [['N',128,12],['E',244,128],['S',128,244],['W',12,128]])ctx.fillText(label,x,y);
}
