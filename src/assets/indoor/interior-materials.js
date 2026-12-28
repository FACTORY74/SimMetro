import {tinted} from '../../rendering/tinted.js';
import * as T from 'three';
import {paintInterior} from './interior-texture.js';

let prepared={};
export function setInteriorTextures(textures){prepared=textures;}

const materials=new Map();
export function interiorMaterial(kind){
 if(materials.has(kind))return materials.get(kind);
 if(kind==='lamp'){
  const material=tinted(new T.MeshLambertNodeMaterial({emissive:0xffdfa8,emissiveIntensity:.35}));
  materials.set(kind,material);return material;
 }
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
 if(prepared[kind]){
  canvas.getContext('2d').putImageData(new ImageData(prepared[kind],128,128),0,0);
  delete prepared[kind];
 }else paintInterior(canvas,kind);
 const map=new T.CanvasTexture(canvas);map.wrapS=map.wrapT=T.RepeatWrapping;
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 if(kind==='concrete')map.repeat.set(.25,.25);
 const material=tinted(new T.MeshLambertNodeMaterial({map,bumpMap:map,bumpScale:kind==='plaster'?.003:.012}));
 materials.set(kind,material);return material;
}

export const houseFloorFinish=type=>['bathroom','utility','kitchen'].includes(type)?'tile':type==='bedroom'?'carpet':'timber';
export const commercialFloorFinish=type=>['wc','kitchen','store','break','lockers'].includes(type)?'tile':
 ['sales','gallery','seating','reception','lobby','landing'].includes(type)?'timber':
 ['assembly','machining','packing','sorting','tooling','inspection','parts','storage','returns','staging','picking','receiving','dispatch'].includes(type)?'concrete':'carpet';
