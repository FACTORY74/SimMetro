import {tinted} from '../rendering/tinted.js';
import * as T from 'three';
import {rng} from '../world/world.js';

const materials=new Map();
export function interiorMaterial(kind){
 if(materials.has(kind))return materials.get(kind);
 if(kind==='lamp'){
  const material=tinted(new T.MeshLambertNodeMaterial({emissive:0xffdfa8,emissiveIntensity:.35}));
  materials.set(kind,material);return material;
 }
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
 const ctx=canvas.getContext('2d'),random=rng(731);
 ctx.fillStyle='#eeeeee';ctx.fillRect(0,0,128,128);
 for(let y=0;y<128;y++)for(let x=0;x<128;x++){
  const v=Math.floor(225+random()*25);
  ctx.fillStyle=`rgb(${v},${v},${v})`;ctx.fillRect(x,y,1,1);
 }
 if(kind==='timber'){
  for(let x=0;x<128;x+=26){
   ctx.fillStyle='#aaaaaa';ctx.fillRect(x,0,1,128);
   for(let i=0;i<35;i++){
    ctx.fillStyle=`rgba(60,60,60,${.025+random()*.06})`;
    ctx.fillRect(x+2+random()*23,random()*128,.5,8+random()*45);
   }
   ctx.fillStyle='#bbbbbb';ctx.fillRect(x,Math.floor(x/26)%2?40:92,26,1);
  }
 }else if(kind==='tile'){
  ctx.fillStyle='#a9a9a9';
  for(let i=0;i<128;i+=64){ctx.fillRect(i,0,2,128);ctx.fillRect(0,i,128,2);}
 }else if(kind==='carpet'){
  ctx.fillStyle='#dddddd';
  for(let i=0;i<128;i+=4){ctx.fillRect(i,0,1,128);ctx.fillRect(0,i,128,1);}
 }else if(kind==='concrete'){
  ctx.fillStyle='#cccccc';ctx.fillRect(0,0,1,128);ctx.fillRect(0,0,128,1);
 }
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
