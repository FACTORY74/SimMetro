import * as T from 'three';
import {bodyPose,footContact,offset} from '../world/person.js';
import {impactTime} from '../world/golf-play.js';

const smooth=t=>t*t*(3-2*t);
export function swingAngle(time,chip,power){
 const scale=power===undefined?1:.38+.62*power;
 const back=(chip?1.14:.29)*scale,finish=(chip?1.48:.38)*scale;
 if(time<.4)return -back*smooth(time/.4);
 if(time<impactTime)return -back*Math.cos((time-.4)/(impactTime-.4)*Math.PI/2);
 if(time<1)return finish*Math.sin((time-impactTime)/.36*Math.PI/2);
 return finish*(1-.18*smooth(Math.min(1,(time-1)/.65)));
}

export function createGolfClub(){
 const club=new T.Group();
 function part(geometry,colour,y){
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color:colour,metalness:.35,roughness:.38}));
  mesh.position.y=y;club.add(mesh);
  return mesh;
 }
 part(new T.CylinderGeometry(.009,.006,.94,10),0xd9e4ed,.47);
 part(new T.CylinderGeometry(.016,.013,.23,10),0x193844,.87);
 part(new T.CylinderGeometry(.017,.017,.022,10),0xf6b336,.97);
 part(new T.BoxGeometry(.045,.039,.123),0x394850,0);
 const face=part(new T.BoxGeometry(.005,.032,.116),0xeff5f6,0);
 face.position.x=.023;
 club.visible=false;
 return club;
}

// In stance space +X is down the target line and +Z points towards the ball.
export function golfPose(d,swing,ground,club){
 const {start,yaw,time,chip}=swing,angle=swingAngle(time,chip,swing.power);
 const root=offset({...start,yaw:yaw+Math.PI/2},0,-.76);
 root.y=ground(root.x,root.z);
 const feet={};
 for(const [side,x] of [['left',-.21],['right',.21]]){
  feet[side]=footContact(offset(root,x,0),d,(x,z)=>({height:ground(x,z),walkable:true}));
 }
 const grip=new T.Vector3(.30*Math.sin(angle),.86+.37*(1-Math.cos(angle)),.38);
 const shaft=new T.Vector3(.044,.839+root.y-start.y,-.38).applyAxisAngle(new T.Vector3(0,0,1),angle);
 club.position.copy(grip).sub(shaft);
 club.scale.y=shaft.length()/.92;
 club.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),shaft.normalize());
 club.visible=true;
 return bodyPose(d,root,feet,.842,{lean:.39,arms(side,sign,shoulder,hand,pole){
  const turn=angle*.53;
  shoulder.x*=Math.cos(turn);
  shoulder.z-=sign*d.shoulders/2*Math.sin(turn);
  Object.assign(hand,grip.clone().addScaledVector(shaft,sign*.046));
  pole.x=sign*.8;pole.y=-.4;
 }});
}
