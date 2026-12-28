import {waterMaps} from '../rendering/water-maps.js';
import {paintInterior} from '../assets/indoor/interior-texture.js';

const water=waterMaps(),interiors={};
if(typeof OffscreenCanvas!=='undefined'){
 for(const kind of ['plaster','timber','concrete','carpet','tile']){
  const ctx=paintInterior(new OffscreenCanvas(128,128),kind);
  interiors[kind]=ctx.getImageData(0,0,128,128).data;
 }
}
self.postMessage({water,interiors},[water.ripples.buffer,water.normals.buffer,...Object.values(interiors).map(a=>a.buffer)]);
