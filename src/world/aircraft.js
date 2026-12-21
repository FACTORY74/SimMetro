import {vehiclePoint} from './driving.js';
import {rng,terrainFrame} from './world.js';

export function flightNumber(seed,operator='GR'){
 const random=rng(seed);
 return operator.toUpperCase()+Math.floor(100+900*random());
}

export function aircraftPaint(seed){
 const random=rng(seed),letters='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
 const paints=[
  [0x12554f,0xe1b66d],[0x183768,0xcd423a],[0x992838,0xd9ad61],
  [0x245e97,0x58cbe3],[0x303c49,0xef792d],[0x533974,0xc1b5de]
 ];
 const [body,trim]=paints[Math.floor(random()*paints.length)];
 const registration='G-'+Array.from({length:4},()=>letters[Math.floor(random()*26)]).join('');
 return {body,trim,registration};
}

export function flightState({x,z,yaw},y){
 return {x,y,z,yaw,speed:0,throttle:0,pitch:0,roll:0,airborne:false};
}

// Approximate 172R performance for the game. Takeoff is a gameplay cue
// above the reference stall speed. No separate flap control is modelled.
const knot=1852/3600;
export const skyhawk={
 camera:{distance:12,height:5,target:1.5},thrust:5,maxSpeed:78,steering:1,response:1,
 gear:[{x:0,z:1.75,r:.157},{x:1.26,z:-.38,r:.205},{x:-1.26,z:-.38,r:.205}],
 stall:47*knot,takeoffKnots:52,cruise:122*knot,maxClimb:3.66};
// Game handling for the short Alderney runway, not operating data.
export const airbusProfile={
 exhaust:{x:5.75,y:1.67,z:.372},
 gear:[{x:0,z:10.74,r:.38},{x:3.795,z:-1.9,r:.535},{x:-3.795,z:-1.9,r:.535}],
 levelHeight:14,camera:{distance:45,height:16,target:4.2},thrust:6.1,maxSpeed:245,steering:.43,response:.55,
 stall:116*knot,takeoffKnots:135,cruise:448*knot,maxClimb:15
};
// Fit the ground plane through the nose and two main tyre contacts.
// The gear is asymmetric fore/aft, so interpolate back to the model origin.
export function gearFrame(pose,surface,gear=skyhawk.gear){
 const [nose,left,right]=gear;
 const [front,l,r]=gear.map(({x,z})=>{
  const point=vehiclePoint(pose,x,z);
  return surface(point.x,point.z);
 });
 const rear=(l+r)/2,along=(front-rear)/(nose.z-left.z);
 return terrainFrame(pose.yaw,rear-left.z*along,(l-r)/(left.x-right.x),along);
}
const clamp=(x,min,max)=>Math.max(min,Math.min(x,max));
// Model faces +Z. Pitch is nose-up, positive bank turns right. SI units.
export function stepFlight(state,input,dt,ground,canTaxi,profile=skyhawk){
 const steps=Math.ceil(dt/.02),h=dt/steps;
 for(let i=0;i<steps;i++){
  const a=state;
  a.throttle=clamp(a.throttle+input.throttle*h*.45,0,1);
  const brake=!a.airborne&&a.throttle===0;
  a.speed=clamp(a.speed+h*(profile.thrust*(a.throttle-(a.speed/profile.cruise)**2)-
   (brake?5:a.airborne?0:.65)-9.81*Math.sin(a.pitch)),0,profile.maxSpeed);
  const ready=a.speed>=profile.takeoffKnots*knot;
  const pitchTarget=a.airborne?input.pitch*.32:ready?Math.max(0,input.pitch)*.22:0;
  a.pitch+=(pitchTarget-a.pitch)*h*3*profile.response;
  a.roll+=((a.airborne?input.roll*.92:0)-a.roll)*h*2.7*profile.response;
  const turn=a.airborne?9.81*Math.tan(a.roll)/Math.max(16,a.speed):
   input.roll*profile.steering*Math.min(.85,a.speed*.18)/(1+a.speed*.045);
  const yaw=a.yaw-turn*h,d=a.speed*h*Math.cos(a.pitch);
  const x=a.x+d*Math.sin(yaw),z=a.z+d*Math.cos(yaw);
  if(!a.airborne&&d&&!canTaxi({x,z,yaw},a)){
   a.speed=0;a.throttle=0;
   return;
  }
  const floor=ground(x,z,yaw);
  // Below flying speed the aircraft sinks even with the nose up.
  const climb=Math.min(profile.maxClimb,a.speed*Math.sin(a.pitch))-Math.max(0,profile.stall-a.speed)*.85;
  const y=a.airborne?a.y+h*climb:ready&&a.pitch>.02?floor+h*climb:floor;
  Object.assign(a,{x,z,yaw,y:Math.max(floor,y),airborne:y>floor});
  if(!a.airborne){a.roll=0;if(a.pitch<0)a.pitch=0;}
 }
}
