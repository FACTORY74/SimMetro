import * as T from 'three';
import {uniform,vec3,mix,smoothstep,sin,positionWorld,normalWorld,cameraPosition,reflect} from 'three/tsl';
import {quality,wetnessAfter} from './quality.js';

export const wet=uniform(0),wind=uniform(new T.Vector2()),drift=uniform(new T.Vector2());
export const skyLight=uniform(new T.Color(0xb9d5df)),sunlight=uniform(new T.Color()),sunVector=uniform(new T.Vector3());
export const worldOffset=uniform(new T.Vector2()),cloudShade=uniform(0),clock=uniform(0);
export const season=globalThis.document?.getElementById?.('season')?.value??'summer';
export const foliage=new T.Color(({spring:0xcaff88,summer:0xffffff,autumn:0xffae54,winter:0xa6afa0})[season]);
export function updateClimate(dt,state,sky,sun,origin){
 wet.value=wetnessAfter(wet.value,state.rain,dt);
 wind.value.set(state.windX,state.windZ);
 drift.value.addScaledVector(wind.value,dt);
 clock.value+=dt;
 worldOffset.value.set(origin.x,origin.z);
 skyLight.value.copy(sky);
 sunlight.value.copy(sun.color).multiplyScalar(sun.intensity);
 sunVector.value.subVectors(sun.position,sun.target.position).normalize();
 cloudShade.value=Math.min(.32,state.cloud*.9)*Math.min(1,sun.intensity);
}
export function cloudLight(point){
 if(quality==='low')return 1;
 const q=point.sub(drift).mul(.022);
 const waves=sin(q.x.add(sin(q.y))).add(sin(q.y.mul(1.37).sub(q.x.mul(.43))));
 return smoothstep(.32,1.8,waves).mul(cloudShade).oneMinus();
}
// Analytic sky reflection works on streamed meshes without a cubemap per tile.
export function reflection(normal=normalWorld){
 const ray=reflect(positionWorld.sub(cameraPosition).normalize(),normal);
 const dome=mix(vec3(.13,.17,.21),vec3(.58,.88,1.24),smoothstep(-.12,.3,ray.y));
 const glint=ray.dot(sunVector).max(0).pow(180).mul(sunlight);
 return dome.mul(skyLight).add(glint);
}
