import {hash} from '../world/world.js';

export const rippleMetres=16;
export const waterDetailScale=1.73;
const driftFraction=.65/3;

export function rippleValue(u,v){
 const wave=Math.sin(7*u+Math.sin(2*v)+.6*Math.cos(4*v+u))+
  .6*Math.sin(13*u+2*v+Math.cos(5*v-u));
 const chop=3.5*Math.sin(31*u+9*v+Math.sin(3*v))+
  2.5*Math.sin(53*u-17*v+Math.cos(4*u));
 return 202+18*wave+24*Math.max(0,wave-1)+chop;
}

export function waterSurfaceHeight(u,v){
 function periodicNoise(cells,salt){
  const x=u*cells,z=v*cells,i=Math.floor(x),j=Math.floor(z);
  const wrap=n=>(n%cells+cells)%cells;
  const sample=(a,b)=>hash(wrap(a),wrap(b),salt);
  const smooth=t=>t*t*(3-2*t),a=smooth(x-i),b=smooth(z-j);
  const near=sample(i,j)*(1-a)+sample(i+1,j)*a;
  const far=sample(i,j+1)*(1-a)+sample(i+1,j+1)*a;
  return near*(1-b)+far*b-.5;
 }
 return .08*periodicNoise(24,91)+.045*periodicNoise(48,173)+.02*periodicNoise(96,257)+
  .002*(rippleValue(u*2*Math.PI,v*2*Math.PI)-202);
}

export function createWaterMotion(){
 const state={acrossX:1,acrossZ:0,alongX:0,alongZ:1,offsetX:0,offsetY:0,detailX:0,detailY:0,time:0};
 return {
  state,
  update(dt,{windX,windZ},eye){
   const speed=Math.hypot(windX,windZ);
   state.time+=dt;
   state.detailX=(state.detailX+.012*dt)%1;
   state.detailY=(state.detailY-.018*dt)%1;
   if(!speed){
    state.offsetX=(state.offsetX-.35*dt/rippleMetres)%1;
    return;
   }
   const alongX=windX/speed,alongZ=windZ/speed,acrossX=alongZ,acrossZ=-alongX;
   const alongShift=((state.alongX-alongX)*eye.x+(state.alongZ-alongZ)*eye.z)/rippleMetres;
   const acrossShift=((state.acrossX-acrossX)*eye.x+(state.acrossZ-acrossZ)*eye.z)/rippleMetres;
   state.offsetX=(state.offsetX+alongShift-Math.max(.35,speed*driftFraction)*dt/rippleMetres)%1;
   state.offsetY=(state.offsetY+acrossShift)%1;
   state.detailX=(state.detailX-acrossShift*waterDetailScale)%1;
   state.detailY=(state.detailY+alongShift*waterDetailScale)%1;
   Object.assign(state,{acrossX,acrossZ,alongX,alongZ});
  }
 };
}
