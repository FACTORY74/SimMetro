import {rng} from '../world/world.js';

export const cloudLayers=[
 {count:1152,spread:4800,height:210,heightVariation:55,speed:1},
 {count:480,spread:8800,height:550,heightVariation:90,speed:1.8}
];

function falloff(t){
 t=Math.max(0,Math.min(1,t));
 return 1-t*t*(3-2*t);
}

// Horizontal range keeps the wrap seam invisible even when flying above
// the layer. Leave a margin before either axis changes side.
export function cloudExtent(layer,distance){
 return falloff((distance/layer.spread-.32)/.16);
}

export function cloudDetail(layer,distance){
 return falloff((distance/layer.spread-.085)/.115);
}

export function createCloudField(seed=774){
 const random=rng(seed);
 return cloudLayers.map((layer,index)=>({
  ...layer,driftX:0,driftZ:0,
  clouds:Array.from({length:layer.count},(_,i)=>({
   x:random()*layer.spread,z:random()*layer.spread,
   y:layer.height+random()*layer.heightVariation,
   threshold:index===0?i/layer.count*.84:0,
   size:.8+random()*.4,seed:Math.floor(random()*0x100000000)
  }))
 }));
}

export function moveCloudField(layers,wind,dt){
 for(const layer of layers){
  layer.driftX+=wind.windX*dt*layer.speed;
  layer.driftZ+=wind.windZ*dt*layer.speed;
 }
}

export function cloudPosition(layer,cloud,eye,origin){
 const wrap=(v,size)=>((v%size)+size)%size,half=layer.spread/2;
 return {
  x:eye.x+wrap(cloud.x+layer.driftX-eye.x+half,layer.spread)-half-origin.x,
  y:cloud.y-origin.y,
  z:eye.z+wrap(cloud.z+layer.driftZ-eye.z+half,layer.spread)-half-origin.z
 };
}

export function cloudCoverage(cloud,amount){
 return Math.max(0,Math.min(1,(amount-cloud.threshold)/.14));
}

export function overcastCoverage(amount){
 const t=Math.max(0,Math.min(1,(amount-.55)/.15));
 return t*t*(3-2*t);
}
