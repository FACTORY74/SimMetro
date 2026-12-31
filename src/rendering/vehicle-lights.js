import * as T from 'three';
import {streetlightBrightness} from '../environment/streetlights.js';

export function createVehicleLights(scene){
 const head=new T.MeshLambertMaterial({color:0xd9e2ec,emissive:0xfff2d5,side:T.DoubleSide});
 const tail=new T.MeshLambertMaterial({color:0xa7121a,emissive:0xff0302,side:T.DoubleSide});
 const unlit=new WeakMap();
 function setLenses(group,on){
  const lamps=group.userData.lamps;
  if(!!lamps.lit===on)return;
  lamps.lit=on;
  for(const meshes of [lamps.heads,lamps.tails])for(const mesh of meshes){
   if(on){
    unlit.set(mesh,mesh.material);
    mesh.material=meshes===lamps.heads?head:tail;
   }else mesh.material=unlit.get(mesh);
  }
 }

 // Three includes the number of visible spotlights in its shader cache key.
 // Register all six before compileAsync and keep them visible even by day.
 // Zero intensity parks a beam without compiling new shaders as cars pass.
 const pairs=Array.from({length:3},()=>[-1,1].map(side=>{
  const spot=new T.SpotLight(0xfff2dc,0,42,.32,.78,1);
  spot.target.position.set(0,0,1);
  scene.add(spot,spot.target);
  return {spot,side};
 }));
 let previous=null;
 return function update(time,cameraPosition,traffic,driven,rain=0){
  const brightness=Math.max(streetlightBrightness(time),T.MathUtils.smoothstep(rain,.35,.85)*.57),on=brightness>0;
  head.emissiveIntensity=3*brightness;
  tail.emissiveIntensity=1.05*brightness;
  const player=driven?.userData.lamps?driven:null;
  if(previous&&previous!==player)setLenses(previous,false);
  previous=player;
  if(player)setLenses(player,on);
  const nearby=[];
  for(const {group} of traffic){
   setLenses(group,on);
   if(!on)continue;
   const distance=group.position.distanceTo(cameraPosition);
   if(distance<95)nearby.push({group,distance});
  }
  nearby.sort((a,b)=>a.distance-b.distance);
  if(player&&on)nearby.unshift({group:player,distance:0});
  for(const [i,pair] of pairs.entries()){
   const car=nearby[i];
   for(const {spot,side} of pair){
    if(!car){spot.intensity=0;continue;}
    const {group,distance}=car,{x,y,z}=group.userData.lamps;
    // Local +Z follows the road slope as well as the steering direction.
    spot.position.set(side*x,y,z).applyQuaternion(group.quaternion).add(group.position);
    spot.target.position.set(side*.035,-.05,1).applyQuaternion(group.quaternion).add(spot.position);
    spot.intensity=105*brightness*(1-T.MathUtils.smoothstep(distance,65,95));
   }
  }
 };
}
