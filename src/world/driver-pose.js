import {cycle} from './bicycle.js';
import {bodyPose} from './person.js';
import {stepGait} from './player-gait.js';

// Solve in cabin coordinates so the same pose follows a banked vehicle.
export function driverPose(gait,driver,dt){
 if(driver.bicycle)return bicyclePose(gait,driver);
 const {seat,steering,rimRadius}=driver,height=gait.dimensions.height;
 const orientation=driver.orientation??0,c=Math.cos(orientation),s=Math.sin(orientation);
 const root=seat.clone();
 root.y-=height*(.26+.44);
 const grips={};
 for(const [side,sign] of [['left',-1],['right',1]]){
  const wrist=steering.position.clone().set(sign*rimRadius,0,0)
   .applyQuaternion(steering.quaternion).add(steering.position).sub(root);
  grips[side]={x:c*wrist.x-s*wrist.z,y:wrist.y,z:s*wrist.x+c*wrist.z-.06};
 }
 const pose=stepGait(gait,{x:0,y:0,z:0,yaw:0},dt,()=>0,false,0,
  {grips,pedalLift:Math.max(0,.16-root.y)});
 const dip=.09*Math.sin(Math.PI*gait.sit);
 root.y=seat.y-pose.joints.head.y-height*.03-dip;
 return {root,pose,dip};
}

// Use the saddle as the pelvis reference, independent of the camera anchor.
// The rig faces +Z. Both feet follow the same level platforms as the mesh.
function bicyclePose(gait,driver){
 const d=gait.dimensions,root=driver.seat.clone().set(cycle.saddleX,0,0);
 const feet={},angle=driver.steering.rotation.y-Math.PI/2;
 gait.sit=1;
 for(const [side,i] of [['left',0],['right',1]]){
  const p=driver.pedals[i].position;
  const contact={x:-p.z,y:p.y+cycle.pedalTop,z:p.x-root.x-d.footLength*.36};
  feet[side]={contact,position:{...contact,y:contact.y+d.ankle},normal:{x:0,y:1,z:0},yaw:0};
 }
 const pose=bodyPose(d,{x:0,y:0,z:0,yaw:0},feet,cycle.hipY,{
  lean:cycle.lean,
  arms(side,sign,shoulder,hand,pole){
   const lateral=sign*cycle.grip;
   hand.x=lateral*Math.cos(angle)-.073*Math.sin(angle);
   hand.z=cycle.barX-root.x-lateral*Math.sin(angle)-.073*Math.cos(angle);
   hand.y=cycle.barY+.045;
   Object.assign(pole,{x:sign*.4,y:-1,z:-.55});
  }
 });
 pose.handlebarAngle=angle;
 return {root,pose,dip:0};
}
