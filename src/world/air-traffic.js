import {airbusProfile} from './aircraft.js';
import {rng} from './world.js';

export const trailLifetime=60;
export const SKY_EFFECT_RADIUS=35000;
// A pass is visible for 180 seconds. After another minute the last
// exhaust has dissipated, so two alternating slots cover every pass.
const interval=124,halfPass=90;
export function passage(seconds,slot){
 const t=seconds-10-slot*interval;
 const cycle=Math.floor((t+halfPass)/(2*interval));
 const id=2*cycle+slot,random=rng(7420+id);
 const yaw=(slot?-.83:1.95)+(random()-.5)*1.1;
 const dx=Math.sin(yaw),dz=Math.cos(yaw);
 // Keep the closest approach over the island so the silhouette is
 // distinguishable from the ground, even on the higher route.
 const offset=(random()-.5)*1600;
 return {id,yaw,dx,dz,x:dz*offset,z:-dx*offset,
  altitude:1400+slot*500+random()*200,time:t-cycle*2*interval};
}

export function passageOpacity(time){
 const f=Math.min(1,Math.max(0,(halfPass-Math.abs(time))/18));
 return f*f*(3-2*f);
}

// Evaluate the same flight at the instant the vapour was emitted. This
// keeps the path in world space across frame-rate changes and rebases.
export function airPoint(flight,age,side,wind,out={}){
 const {dx,dz,x,z,altitude,time}=flight;
 const {exhaust,cruise}=airbusProfile;
 const along=(time-age)*cruise+(side?exhaust.z:0);
 const drift=age/trailLifetime;
 const ripple=drift*(5*Math.sin(along*.009)+2*Math.sin(along*.033));
 const across=side*exhaust.x+ripple;
 out.x=x+along*dx+across*dz+age*wind.windX;
 out.z=z+along*dz-across*dx+age*wind.windZ;
 out.y=altitude+(side?exhaust.y:0)-age*.32+ripple*.35;
 out.opacity=passageOpacity(time-age)*Math.max(0,1-drift*drift);
 return out;
}

export function trailMayBeVisible(flight,eye,wind){
 if(flight.time<=-halfPass||flight.time-trailLifetime>=halfPass)return false;
 const a=airPoint(flight,0,0,wind),b=airPoint(flight,trailLifetime,0,wind);
 const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,length=x*x+y*y+z*z;
 const t=length?Math.max(0,Math.min(1,((eye.x-a.x)*x+(eye.y-a.y)*y+(eye.z-a.z)*z)/length)):0;
 // Allow for the rippled, widening trail around the straight centre line.
 return Math.hypot(eye.x-a.x-t*x,eye.y-a.y-t*y,eye.z-a.z-t*z)<SKY_EFFECT_RADIUS+500;
}
