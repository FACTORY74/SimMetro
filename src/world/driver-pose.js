import {stepGait} from './player-gait.js';

// Solve in cabin coordinates so the same pose follows a banked vehicle.
export function driverPose(gait,driver,dt){
 const {seat,steering,rimRadius}=driver,height=gait.dimensions.height;
 const root=seat.clone();
 root.y-=height*(.26+.44);
 const grips={};
 for(const [side,sign] of [['left',-1],['right',1]]){
  const wrist=steering.position.clone().set(sign*rimRadius,0,0)
   .applyQuaternion(steering.quaternion).add(steering.position).sub(root);
  wrist.z-=.06;
  grips[side]=wrist;
 }
 const pose=stepGait(gait,{x:0,y:0,z:0,yaw:0},dt,()=>0,false,0,
  {grips,pedalLift:Math.max(0,.16-root.y)});
 const dip=.09*Math.sin(Math.PI*gait.sit);
 root.y=seat.y-pose.joints.head.y-height*.03-dip;
 return {root,pose,dip};
}
