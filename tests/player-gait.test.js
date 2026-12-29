import test from 'node:test';
import assert from 'node:assert/strict';
import {createGait,stepGait,reachForward} from '../src/world/player-gait.js';

const flat=()=>0,dt=1/60;
function walk(gait,speed,frames,root,check){
 let pose;
 for(let i=0;i<frames;i++){
  root.z+=speed*dt;
  const before=pose;
  pose=stepGait(gait,{...root},dt,flat);
  check?.(pose,before,i);
 }
 return pose;
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);

test('running lifts the heel, leans into the stride and pumps bent arms',()=>{
 const gait=createGait({height:1.75});
 let kick=0,pump=0,flight=0;
 walk(gait,4.8,120,{x:0,y:0,z:0,yaw:0},({joints:j,feet},_,frame)=>{
  if(frame<40)return;
  assert.ok(j.chest.z>.07);
  if(j.leftFoot.z<0)kick=Math.max(kick,feet.left.contact.y);
  pump=Math.max(pump,j.rightHand.z-j.leftHand.z);
  if(Math.min(feet.left.contact.y,feet.right.contact.y)>.03)flight++;
 });
 assert.ok(kick>.3&&pump>.5&&flight>15);
});

test('a jump tucks through zero vertical speed, extends and absorbs the landing',()=>{
 const gait=createGait({height:1.75}),root={x:0,y:0,z:0,yaw:0};
 const step=(air=false,vy=0)=>stepGait(gait,root,dt,flat,air,vy).joints;
 const rest=step(),launch=step(true,4.4),peak=step(true),drop=step(true,-4);
 assert.ok(peak.leftFoot.y>launch.leftFoot.y+.15&&peak.rightFoot.y>drop.rightFoot.y+.15);
 assert.ok(Math.abs(peak.leftLowerLeg.y-peak.rightLowerLeg.y)>.1);
 const landed=Array.from({length:30},()=>step());
 assert.ok(Math.min(...landed.map(j=>j.hips.y))<rest.hips.y-.12);
 assert.equal(landed.at(-1).hips.y,rest.hips.y);
});

test('a climbing character reaches for the edge and releases at the top',()=>{
 const root={x:0,y:.5,z:0,yaw:0};
 const standing=createGait({height:1.75}),climbing=createGait({height:1.75});
 const regular=stepGait(standing,root,dt,flat,true).joints;
 const reach=stepGait(climbing,root,dt,flat,true,0,null,{progress:.3}).joints;
 assert.ok(reach.leftHand.y>regular.leftHand.y+.3);
 assert.ok(reach.rightHand.y>regular.rightHand.y+.3);
 const released=stepGait(climbing,root,dt,flat,true,0,null,{progress:1}).joints;
 assert.ok(released.leftHand.y<reach.leftHand.y-.3);
});

test('a door reach extends one hand then releases back into the current gait',()=>{
 const gait=createGait({height:1.75}),root={x:0,y:0,z:0,yaw:0};
 reachForward(gait);
 const frames=Array.from({length:40},()=>stepGait(gait,root,dt,flat).joints);
 assert.ok(frames[15].rightHand.z>.59&&frames[15].leftHand.z<.1);
 assert.ok(Math.abs(frames.at(-1).rightHand.z)<.001);
});

test('the player gait alternates feet, holds planted feet still and never stretches a leg',()=>{
 for(const speed of [1.6,4.8]){
  const gait=createGait({height:1.75}),d=gait.dimensions,root={x:0,y:0,z:0,yaw:0},lifted={left:0,right:0};
  let planted=0;
  walk(gait,speed,240,root,(pose,before,i)=>{
   assert.ok(pose.reachable);
   for(const side of ['left','right']){
    const foot=pose.feet[side];
    if(foot.contact.y>.02)lifted[side]++;
    // Once up to speed, a foot on the ground stays where it landed.
    else if(i>60&&before.feet[side].contact.y<1e-9&&foot.contact.y<1e-9&&Math.abs(foot.contact.z-before.feet[side].contact.z)<1e-9)planted++;
    const knee=pose.joints[`${side}LowerLeg`],hip=pose.joints[`${side}UpperLeg`];
    assert.ok(Math.abs(distance(hip,knee)-d.thigh)<1e-6);
   }
  });
  assert.ok(lifted.left>20&&lifted.right>20);
  assert.ok(planted>40,`planted frames at ${speed} m/s: ${planted}`);
 }
});

test('the player gait settles both feet under the body after stopping, and resets on teleport',()=>{
 const gait=createGait({height:1.75}),root={x:0,y:0,z:0,yaw:0};
 walk(gait,1.6,95,root);
 const still=walk(gait,0,90,root);
 for(const [side,sign] of [['left',-1],['right',1]]){
  assert.ok(Math.abs(still.feet[side].contact.x-sign*gait.dimensions.hips/2)<.1);
  assert.ok(Math.abs(still.feet[side].contact.z-root.z)<.1);
  assert.ok(still.feet[side].contact.y<1e-9);
 }
 const moved=stepGait(gait,{x:500,y:0,z:500,yaw:0},dt,flat);
 assert.ok(Math.abs(moved.feet.left.contact.x-500)<.2);
});

test('walking can resume while a foot is settling after turning in place',()=>{
 const gait=createGait({height:1.75}),root={x:0,y:0,z:0,yaw:0};
 stepGait(gait,root,dt,flat);
 root.yaw=Math.PI;
 stepGait(gait,root,dt,flat);
 assert.ok(gait.feet.left.settle);
 const previous={...gait.feet.left.point};
 root.z+=.05;
 const pose=stepGait(gait,root,dt,flat);
 assert.ok(Number.isFinite(pose.feet.left.contact.x));
 assert.deepEqual(gait.feet.left.from,{x:previous.x-root.x,z:previous.z-root.z});
});
