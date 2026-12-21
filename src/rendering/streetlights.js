import * as T from 'three';
import {nearestStreetlights,streetlightBrightness} from '../environment/streetlights.js';
import {setStreetlightBrightness} from '../assets/assets.js';

export function createStreetlights(scene){
 let lights=Array.from({length:4},()=>{
  let spot=new T.SpotLight(0xffdfa0,0,13,Math.PI/4,.65,2),spill=new T.PointLight(0xffdca0,0,9,2);
  spot.visible=spill.visible=false;
  scene.add(spot,spot.target,spill);
  return {spot,spill};
 });
 return {
  update(time,eye,entities){
   let brightness=streetlightBrightness(time),enabled=brightness>0;
   setStreetlightBrightness(brightness);
   let lamps=[];
   for(let entity of entities)if(entity.r.kind==='lamppost'){
    entity.group.userData.beam.visible=enabled;
    if(enabled)lamps.push(entity);
   }
   let nearest=nearestStreetlights(lamps,eye);
   for(let [i,{spot,spill}] of lights.entries()){
    let e=nearest[i];
    spot.visible=spill.visible=!!e;
    if(!e)continue;
    let x=e.group.position.x+Math.cos(e.r.yaw)*.62,y=e.group.position.y+3.94,z=e.group.position.z-Math.sin(e.r.yaw)*.62;
    spot.position.set(x,y,z);spot.target.position.set(x,y-4,z);
    spill.position.set(x,y,z);
    spot.intensity=110*brightness;spill.intensity=9*brightness;
   }
  }
 };
}
