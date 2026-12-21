export const rippleMetres=16;
const driftFraction=.65/3;

export function rippleValue(u,v){
 const wave=Math.sin(7*u+Math.sin(2*v)+.6*Math.cos(4*v+u))+
  .6*Math.sin(13*u+2*v+Math.cos(5*v-u));
 return 202+18*wave+24*Math.max(0,wave-1);
}

export function createWaterMotion(){
 const state={acrossX:1,acrossZ:0,alongX:0,alongZ:1,offsetX:0,offsetY:0,time:0};
 return {
  state,
  update(dt,{windX,windZ},eye){
   const speed=Math.hypot(windX,windZ);
   state.time+=dt;
   if(!speed)return;
   const alongX=windX/speed,alongZ=windZ/speed,acrossX=alongZ,acrossZ=-alongX;
   state.offsetX=(state.offsetX+((state.alongX-alongX)*eye.x+(state.alongZ-alongZ)*eye.z)/rippleMetres-speed*dt*driftFraction/rippleMetres)%1;
   state.offsetY=(state.offsetY+((state.acrossX-acrossX)*eye.x+(state.acrossZ-acrossZ)*eye.z)/rippleMetres)%1;
   Object.assign(state,{acrossX,acrossZ,alongX,alongZ});
  }
 };
}
