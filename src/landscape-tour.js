import {drawRoadLines} from './rendering/road-lines.js';

const $=id=>document.getElementById(id);

export async function loadLandscape(id='alderney'){
 if(id==='alderney')return (await import('./world/alderney.js')).alderney;
 if(id==='starter-town')return (await import('./world/starter-town.js')).starterTown;
 throw Error('Unknown landscape: '+id);
}

export function setupTour(landscape,visit,editable=true){
 document.title='SimMetro · '+landscape.name;
 $('hud').querySelector('small').textContent=' / '+landscape.name.toUpperCase();
 $('loading').querySelector('.muted').textContent=landscape.name;
 $('mode').textContent='Enter editor [E]';
 $('island-flight').hidden=false;
 $('reset').textContent='Start point';
 $('help').textContent=(editable?'E editor · Right-drag in editor to look · ':'')+'F board boat, pilot at helm or enter nearby vehicle or aircraft, otherwise fly / land · WASD move · Shift run / faster · 1 first person · 3 third person · Space up · Q down · Esc get out / release mouse';
 $('tour').hidden=false;
 $('terrain-credit').hidden=landscape.id!=='alderney';
 $('roads-credit').hidden=landscape.id!=='alderney';
 const select=$('viewpoint');
 landscape.places.forEach((p,i)=>select.add(new Option(p.label,String(i))));
 $('visit').onclick=()=>{
  visit(landscape.places[select.selectedIndex]);
  $('visit').blur();
 };
 return setupMap(landscape,visit);
}

// Rasterise the same field used for walking once, when the map is first opened.
function setupMap(landscape,visit){
 const canvas=$('relief'),{width,height}=canvas,details=$('overview');
 const scale=landscape.id==='starter-town'?1:12;
 const left=landscape.id==='starter-town'?-270:-3640,top=landscape.id==='starter-town'?-180:-2380;
 const colors={rock:[149,137,121],sand:[240,214,157],gravel:[192,173,139],
  grass:[126,158,93],freshwater:[68,192,185],sea:[34,90,115],concrete:[180,179,167]};
 let raster,renderedNetwork,terrainRevision,renderedQuays;
 function drawBase(ctx){
  const image=ctx.createImageData(width,height);
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
   const x=left+i*scale,z=top+j*scale,p=landscape.sample(x,z);
   const slope=(p.height-landscape.height(x-scale,z-scale))/scale;
   const light=p.depth>0?1:Math.min(1.34,Math.max(.58,.87+slope*.46+p.height/350));
   const [r,g,b]=colors[p.kind];
   image.data.set([r*light,g*light,b*light,255],4*(i+j*width));
  }
  if(!landscape.roadNetwork)return image;
  ctx.putImageData(image,0,0);
  drawRoadLines(ctx,landscape.roadNetwork.roads,left,top,1/scale,true);
  return ctx.getImageData(0,0,width,height);
 }
 canvas.onclick=event=>{
  const x=left+event.offsetX*width/canvas.clientWidth*scale;
  const z=top+event.offsetY*height/canvas.clientHeight*scale;
  if(!landscape.walkable(x,z)||(landscape.sample(x,z).depth>0&&!(landscape.roadNetwork?.distance(x,z)<=0))){
   $('map-hint').textContent='Choose dry ground away from steep slopes.';
   return;
  }
  visit({x,z,yaw:0});
  $('map-hint').textContent='Choose dry ground to visit. North is up.';
 };
 return (eye,yaw)=>{
  if(landscape.roadNetwork){
   const road=landscape.roadNetwork.roadAt(eye.x,eye.z);
   const label=$('road-name');
   label.hidden=!road;
   if(road){
    label.textContent=road.tags?.name||road.tags?.highway?.replaceAll('_',' ')||'Road';
    if(road.osmId)label.href='https://www.openstreetmap.org/way/'+road.osmId;
    else label.removeAttribute('href');
   }
  }
  if(!details.open)return;
  const ctx=canvas.getContext('2d');
  if(!raster||landscape.roadNetwork!==renderedNetwork||terrainRevision!==landscape.terrainEdits?.revision||renderedQuays!==landscape.quays){
   terrainRevision=landscape.terrainEdits?.revision;
   raster=drawBase(ctx);renderedNetwork=landscape.roadNetwork;renderedQuays=landscape.quays;
  }
  ctx.putImageData(raster,0,0);
  ctx.save();ctx.translate((eye.x-left)/scale,(eye.z-top)/scale);ctx.rotate(-yaw);
  ctx.fillStyle='#ffdd65';ctx.strokeStyle='#162e39';ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(0,-17);ctx.lineTo(10,11);ctx.lineTo(0,6);ctx.lineTo(-10,11);ctx.closePath();
  ctx.fill();ctx.stroke();ctx.restore();
  if(landscape.coordinates){
   const {lat,lon}=landscape.coordinates(eye.x,eye.z);
   $('osm').textContent='OpenStreetMap ↗ '+lat.toFixed(5)+', '+lon.toFixed(5);
   $('osm').href='https://www.openstreetmap.org/#map=16/'+lat+'/'+lon;
  }
 };
}
