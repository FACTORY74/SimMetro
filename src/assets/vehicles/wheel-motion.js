import {wrappedAngle} from '../../world/driving.js';

// Vehicle forward is +Z. Roll about the local axle before steering about Y.
export function wheelMotion(wheels,radius,steeringAxle){
 const steering=wheels.filter(w=>w.position.z===steeringAxle);
 for(const wheel of wheels){
  wheel.name='road-wheel';
  wheel.rotation.order='YXZ';
 }
 return {
  steerWheels(angle){
   for(const wheel of steering)wheel.rotation.y=angle;
  },
  rollWheels(from,to){
   const dx=to.x-from.x,dz=to.z-from.z;
   if(!dx&&!dz)return;
   const turn=wrappedAngle(to.yaw-from.yaw),heading=from.yaw+turn/2;
   const sin=Math.sin(heading),cos=Math.cos(heading);
   const forward=dx*sin+dz*cos,side=dx*cos-dz*sin;
   // Rotation of the chassis adds travel on the outside of a bend.
   const arc=2*Math.sin(turn/2);
   for(const wheel of wheels){
    const {x,z}=wheel.position;
    const travel=Math.hypot(forward-x*arc,side+z*arc)*Math.sign(forward);
    wheel.rotation.x=(wheel.rotation.x+travel/radius)%(2*Math.PI);
   }
  }
 };
}
