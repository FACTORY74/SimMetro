import * as T from 'three';
import {hash} from '../world/world.js';

// Shared seamless tiles, tinted per feature. Values are in linear light.
const maps=new Map();
export function boundaryTexture(kind){
 if(maps.has(kind))return maps.get(kind);
 const n=256,data=new Uint8ClampedArray(n*n*4);
 function pixel(x,y,v){
  const i=4*((y&255)*n+(x&255));
  data[i]=data[i+1]=data[i+2]=v;data[i+3]=255;
 }
 if(kind==='soil'){
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   pixel(x,y,55+hash(x,y)*93+hash(x>>2,y>>2)*62+hash(x>>4,y>>4)*34);
  }
  for(let j=0;j<900;j++){
   const x=hash(j,1)*n,y=hash(j,2)*n,a=hash(j,3)*6.28;
   for(let k=0;k<6;k++)pixel(Math.floor(x+k*Math.cos(a)),Math.floor(y+k*Math.sin(a)),hash(j,4)*210+32);
  }
 }else if(kind==='leaves'){
  data.fill(57);
  // Scatter pointed leaf pairs over a dark understory, wrapping at tile edges.
  for(let k=0;k<1800;k++){
   const x=Math.floor(hash(k,0)*n),y=Math.floor(hash(k,1)*n),angle=hash(k,2)*6.28;
   const c=Math.cos(angle),s=Math.sin(angle),size=4+hash(k,3)*5,v=90+hash(k,4)*165;
   for(let a=-9;a<=9;a++)for(let b=-9;b<=9;b++){
    const u=(a*c+b*s)/size,t=(b*c-a*s)/size;
    if(u*u+Math.abs(t)*2.3<1)pixel(x+a,y+b,v*(t>0?1:.76));
   }
  }
 }else{
  const brick=kind==='brick',cap=kind==='coping',slate=kind==='slate';
  const rows=cap?1:brick?16:slate?12:8;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const noise=hash(x,y),row=Math.floor(y*rows/n),cols=cap?3:brick?6:3+Math.floor(hash(row,5)*3);
   const u=(x*cols/n+(brick?row%2*.5:cap?0:hash(row,9)))%cols;
   const col=Math.floor(u),dx=Math.min(u-col,1-u+col)*n/cols,dy=Math.min(y*rows/n-row,1+row-y*rows/n)*n/rows;
   const edge=Math.min(dx,cap?100:dy)+(noise-.5)*(brick||cap?.45:1.7);
   const grain=24*(noise-.5)+22*(hash(x>>2,y>>2)-.5)+14*(hash(x>>4,y>>4)-.5);
   let value=166+hash(col,row,31)*81+grain;
   if(edge<.95)value=(brick?117:75)+grain;
   else if(edge<2.1)value*=y*rows/n-row>.5?1.24:.69;
   pixel(x,y,value);
  }
 }
 const map=new T.DataTexture(new Uint8Array(data.buffer),n,n);
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.anisotropy=4;map.needsUpdate=true;
 maps.set(kind,map);return map;
}
