import * as T from 'three';
import {textureRoad} from './road-material.js';
import {golfSurfaces} from '../world/golf.js';
import {parkingBays} from '../world/parking.js';

const colors={'patch-sand':'#cbb88c','patch-gravel':'#99958a','patch-tarmac':'#55575a',
 'patch-parking':'#484d52','patch-loading':'#656568','patch-concrete':'#aca99e','patch-oil':'#302f2c'};

function markings(ctx,patch,tile){
 if(golfSurfaces[patch.kind]){
  const sand=patch.kind==='patch-bunker',green=patch.kind==='patch-green';
  // Stroke inside the clipped outline to give each cut a narrow collar.
  ctx.strokeStyle=sand?'#b49c68':green?'#78a249':'#4d803e';
  ctx.lineWidth=sand?.8:green?1.8:.6;ctx.lineJoin='round';ctx.stroke();
  const [a,b]=patch.points;
  ctx.translate(a.x,a.z);ctx.rotate(Math.atan2(b.z-a.z,b.x-a.x));
  const radius=Math.ceil(Math.max(...patch.points.map(p=>Math.hypot(p.x-a.x,p.z-a.z))));
  const stripe=sand?.45:green?1.6:patch.kind==='patch-tee-box'?1.4:5;
  // Anchor the mowing passes to the polygon so tile seams stay invisible.
  ctx.fillStyle=sand?'#b698602b':'#e5ffac1c';
  for(let i=-Math.ceil(radius/(2*stripe));i*2*stripe<radius;i++)
   ctx.fillRect(-radius,i*2*stripe,radius*2,sand?.095:stripe);
 }else if(patch.kind==='patch-parking'){
  ctx.strokeStyle='#eee9cf';ctx.lineWidth=.12;
  for(const bay of parkingBays(patch)){
   if(bay.x<tile.x-3||bay.z<tile.z-3||bay.x>tile.x+tile.size+3||bay.z>tile.z+tile.size+3)continue;
   ctx.save();ctx.translate(bay.x,bay.z);ctx.rotate(-bay.yaw);
   // The open end of the U is the approach side of the NPC target.
   const w=bay.width/2,d=bay.depth/2-.07;
   ctx.beginPath();ctx.moveTo(-w,-d);ctx.lineTo(-w,d);ctx.lineTo(w,d);ctx.lineTo(w,-d);ctx.stroke();
   ctx.restore();
  }
 }else if(patch.kind==='patch-loading'||patch.kind==='patch-concrete'){
  const [a,b]=patch.points,loading=patch.kind==='patch-loading';
  ctx.translate(a.x,a.z);ctx.rotate(Math.atan2(b.z-a.z,b.x-a.x));
  ctx.strokeStyle=loading?'#f7bf39':'#7e7c75';ctx.lineWidth=loading?.19:.07;
  if(loading){ctx.stroke();ctx.rotate(Math.PI/4);}
  const radius=Math.ceil(Math.max(...patch.points.map(p=>Math.hypot(p.x-a.x,p.z-a.z))));
  const spacing=loading?1.25:4;
  ctx.beginPath();
  for(let x=-Math.ceil(radius/spacing)*spacing;x<=radius;x+=spacing){
   ctx.moveTo(x,-radius);ctx.lineTo(x,radius);
   if(!loading){ctx.moveTo(-radius,x);ctx.lineTo(radius,x);}
  }
  ctx.stroke();
 }
}

export function drawTerrainPatches(ctx,patches,tile,scale){
 ctx.save();ctx.translate(-tile.x*scale,-tile.z*scale);ctx.scale(scale,scale);
 for(const patch of patches){
  ctx.fillStyle=colors[patch.kind]??golfSurfaces[patch.kind].colour;ctx.beginPath();
  patch.points.forEach((point,i)=>i?ctx.lineTo(point.x,point.z):ctx.moveTo(point.x,point.z));
  ctx.closePath();ctx.fill();
  if(patch.kind!=='patch-parking'){
   ctx.save();ctx.clip();markings(ctx,patch,tile);ctx.restore();
  }
 }
 // Parking paint sits above every patch fill, independent of creation order.
 for(const patch of patches)if(patch.kind==='patch-parking'){
  ctx.beginPath();
  patch.points.forEach((point,i)=>i?ctx.lineTo(point.x,point.z):ctx.moveTo(point.x,point.z));
  ctx.closePath();
  ctx.save();ctx.clip();markings(ctx,patch,tile);ctx.restore();
 }
 ctx.restore();
}

export function terrainOverlayGeometry(tile,positions,indices){
 const geometry=new T.BufferGeometry(),uv=[];
 for(let i=0;i<positions.length;i+=3)uv.push(positions[i]/tile.size,1-positions[i+2]/tile.size);
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geometry.setIndex(indices);geometry.computeVertexNormals();
 return geometry;
}

export function addTerrainPatches(group,tile,patches,positions,indices){
 if(!patches.length)return null;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
 drawTerrainPatches(canvas.getContext('2d'),patches,tile,canvas.width/tile.size);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const geometry=terrainOverlayGeometry(tile,positions,indices);
 const material=new T.MeshLambertNodeMaterial({map,alphaTest:.05,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-.5,polygonOffsetUnits:-.5});
 textureRoad(material,tile);
 const mesh=new T.Mesh(geometry,material);mesh.renderOrder=1;mesh.receiveShadow=true;
 mesh.userData.owned=[geometry,material,map];group.add(mesh);
 return mesh;
}
