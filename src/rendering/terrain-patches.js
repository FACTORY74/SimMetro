import * as T from 'three';
import {textureRoad} from './road-surface.js';

const colors={'patch-sand':'#cbb88c','patch-gravel':'#99958a','patch-tarmac':'#55575a'};

export function drawTerrainPatches(ctx,patches,tile,scale){
 ctx.save();ctx.translate(-tile.x*scale,-tile.z*scale);ctx.scale(scale,scale);
 for(const patch of patches){
  ctx.fillStyle=colors[patch.kind];ctx.beginPath();
  patch.points.forEach((point,i)=>i?ctx.lineTo(point.x,point.z):ctx.moveTo(point.x,point.z));
  ctx.closePath();ctx.fill();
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
 const material=new T.MeshLambertMaterial({map,alphaTest:.05,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-.5,polygonOffsetUnits:-.5});
 textureRoad(material,tile);
 const mesh=new T.Mesh(geometry,material);mesh.renderOrder=1;mesh.receiveShadow=true;
 mesh.userData.owned=[geometry,material,map];group.add(mesh);
 return mesh;
}
