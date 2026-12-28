// The player's body and the first/third person camera. Game logic keeps using the head
// position; only the rendered camera moves back in third person.
import {person} from '../assets/people/person.js';
import {createGait,stepGait} from '../world/player-gait.js';
import {wrapAngle} from '../world/person.js';

const look=Object.freeze({height:1.75,gender:'neutral'}),seed=7;
// Over the right shoulder, so the character sits left of the view ahead.
const boomLength=2,shoulderSide=.65,shoulderRise=.1,sample=.2,hideWithin=.6;

export function createPlayerView(scene){
 const {group,character}=person(look,seed),gait=createGait(look);
 scene.add(group);
 let thirdPerson=false,bodyYaw=null,previous=null,boom=boomLength;
 return {
  group,
  get thirdPerson(){return thirdPerson;},
  setThirdPerson(enabled){thirdPerson=enabled;boom=boomLength;},
  // Third person turns the body to face where it walks; first person faces the view.
  update(dt,position,yaw,ground,airborne,place){
   let heading=bodyYaw??yaw+Math.PI;
   if(!thirdPerson)heading=yaw+Math.PI;
   else if(previous){
    const dx=position.x-previous.x,dz=position.z-previous.z,moved=Math.hypot(dx,dz);
    if(moved>dt*.2&&moved<2)heading=Math.atan2(dx,dz);
   }
   previous={x:position.x,z:position.z};
   bodyYaw=bodyYaw===null?heading:bodyYaw+wrapAngle(heading-bodyYaw)*(1-Math.exp(-12*dt));
   const pose=stepGait(gait,{x:position.x,y:position.y,z:position.z,yaw:bodyYaw},dt,ground,airborne);
   place(group,pose.position.x,pose.position.y,pose.position.z);
   group.rotation.y=pose.yaw;
   character.applyPose(pose);
  },
  // Shortens the boom at once behind walls and lets it out again gently.
  chase(dt,eye,yaw,pitch,blocked,floor){
   const flat=Math.cos(pitch),back={x:Math.sin(yaw)*flat,y:-Math.sin(pitch),z:Math.cos(yaw)*flat};
   const right={x:Math.cos(yaw),z:-Math.sin(yaw)};
   // Step out to the shoulder first, stopping short of a wall beside the player.
   let side=0;
   while(side<shoulderSide){
    const next=Math.min(shoulderSide,side+sample);
    if(blocked(eye.x+right.x*next,eye.y,eye.z+right.z*next))break;
    side=next;
   }
   const at=distance=>({x:eye.x+right.x*side+back.x*distance,y:eye.y+shoulderRise+back.y*distance,z:eye.z+right.z*side+back.z*distance});
   let clear=0;
   while(clear<boomLength){
    const next=Math.min(boomLength,clear+sample),p=at(next);
    if(blocked(p.x,p.y,p.z))break;
    clear=next;
   }
   boom=clear<boom?clear:boom+(clear-boom)*(1-Math.exp(-5*dt));
   const camera=at(boom);
   camera.y=Math.max(camera.y,floor(camera.x,camera.z)+.25);
   return camera;
  },
  // Too close a camera would look out from inside the head.
  get visibleToChase(){return boom>hideWithin;}
 };
}
