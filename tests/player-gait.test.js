import test from 'node:test';
import assert from 'node:assert/strict';
import {createGait,stepGait} from '../src/world/player-gait.js';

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
