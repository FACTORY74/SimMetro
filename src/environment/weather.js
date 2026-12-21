export const daySeconds=600;
const presets={clear:{cloud:.2,rain:0},cloudy:{cloud:.75,rain:0},rain:{cloud:1,rain:1}};
const mix=(a,b,t)=>a+(b-a)*t;
export function createWeather(){
 let time=10,skyHours=time,elapsed=0,mode='auto',automaticTime=true,cloud=.2,rain=0;
 return {
  setWeather(value){if(value!=='auto'&&!presets[value])throw new Error('Invalid weather');mode=value;},
  setTime(value){if(!Number.isFinite(value)||value<0||value>24)throw new Error('Invalid time');skyHours=time=value%24;},
  setAutomaticTime(value){automaticTime=value;},
  update(dt){
   elapsed+=dt;
   skyHours+=dt*24/daySeconds;
   if(automaticTime)time=(time+dt*24/daySeconds)%24;
   let cycle=elapsed%360,auto=cycle<120?'clear':cycle<240?'cloudy':'rain',target=presets[mode==='auto'?auto:mode],blend=1-Math.exp(-dt/8);
   cloud=mix(cloud,target.cloud,blend);
   rain=Math.min(mix(rain,target.rain,blend),Math.max(0,(cloud-.7)/.2));
   let angle=.6+Math.sin(elapsed/240)*.8,speed=3+cloud*4;
   const windX=Math.sin(angle)*speed,windZ=Math.cos(angle)*speed;
   return {time,skyHours,cloud,rain,weather:mode==='auto'?auto:mode,windX,windZ,windDegrees:(Math.atan2(windX,-windZ)*180/Math.PI+360)%360};
  }
 };
}
