import * as T from 'three';
import {textureRoad} from './road-material.js';
import {roadBuffers} from './road-buffers.js';

function roadCanvas(size){
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=size;
 return canvas;
}

export function addLandscapeRoads(group,tile,n,data,network,prepared){
 const roads=prepared===undefined?roadBuffers(tile,n,data,network,roadCanvas):prepared;
 if(!roads)return;
 let canvas=roads.canvas;
 if(!canvas){
  const size=Math.sqrt(roads.pixels.length/4);
  canvas=roadCanvas(size);
  canvas.getContext('2d').putImageData(new ImageData(roads.pixels,size),0,0);
 }
 const map=new T.CanvasTexture(canvas);
 map.colorSpace=T.SRGBColorSpace;
 map.anisotropy=4;
 const material=new T.MeshStandardNodeMaterial({
  map,alphaTest:.35,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
 });
 textureRoad(material,tile);
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(roads.position,3));
 geometry.setAttribute('normal',new T.BufferAttribute(roads.normal,3));
 geometry.setAttribute('uv',new T.BufferAttribute(roads.uv,2));
 geometry.setIndex(new T.BufferAttribute(roads.index,1));
 const mesh=new T.Mesh(geometry,material);
 mesh.receiveShadow=true;mesh.renderOrder=2;group.add(mesh);
 group.userData.owned.push(geometry,material,map);
}
