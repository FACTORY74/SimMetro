import test from 'node:test';
import assert from 'node:assert/strict';
import {hooks} from './three-loader.js';

const T=await import('three');
const {generate,roadVehiclePaint}=await import('../src/assets/assets.js');
const {createVehicleLights}=await import('../src/rendering/vehicle-lights.js');
hooks.deregister();

test('headlamps are horizontal, mirrored front-corner lights and still illuminate independently',()=>{
 const first=generate('sports-car',7),second=generate('sports-car',7);
 const head=first.group.userData.lamps.heads[0],positions=head.geometry.attributes.position;
 const bounds=side=>{
  const box=new T.Box3();
  for(let i=0;i<positions.count;i++){
   const point=new T.Vector3().fromBufferAttribute(positions,i);
   if(Math.sign(point.x)===side)box.expandByPoint(point);
  }
  return box;
 };
 const left=bounds(-1),right=bounds(1);
 for(const box of [left,right]){
  assert.ok(box.min.z>1.7,'headlamps must sit at the front rather than along the bonnet');
  assert.ok(box.max.x-box.min.x>1.25*(box.max.z-box.min.z),'each housing is wider than it is deep');
 }
 assert.ok(Math.abs(left.min.x+right.max.x)<1e-5);
 assert.ok(Math.abs(left.max.x+right.min.x)<1e-5);
 const unlit=head.material,other=second.group.userData.lamps.heads[0];
 const update=createVehicleLights(new T.Scene());
 update(0,new T.Vector3(),[],first.group);
 assert.notEqual(head.material,unlit);
 assert.equal(other.material,unlit);
 update(12,new T.Vector3(),[],first.group);
 assert.equal(head.material,unlit);
});

test('sports car is an open roadster with painted doors and independent driving controls',()=>{
 const first=generate('sports-car',7),second=generate('sports-car',7);
 const {group,driver}=first;
 group.updateWorldMatrix(true,true);
 const ray=(origin,direction)=>new T.Raycaster(new T.Vector3(...origin),new T.Vector3(...direction)).intersectObject(group,true);
 const cabin=ray([0,5,-.2],[0,-1,0]);
 assert.ok(cabin.length&&cabin[0].point.y<1,'the cockpit must remain open above the seats');
 const paint=new T.Color(roadVehiclePaint(7));
 for(const side of [-1,1]){
  const hit=ray([side*2,.35,0],[-side,0,0])[0];
  assert.ok(hit);
  assert.ok(Math.abs(hit.object.geometry.attributes.color.getX(hit.face.a)-paint.r)<1e-5,'interior trim must not protrude through the door');
 }
 assert.ok(driver.seat.x>0,'right-hand driving position');
 assert.equal(group.userData.lamps.heads.length,1);
 assert.equal(group.userData.lamps.tails.length,1);
 assert.equal(group.children[0].geometry,second.group.children[0].geometry);
 assert.notEqual(driver.steering,second.driver.steering);
 const wheels=group.children.filter(child=>child.name==='road-wheel');
 assert.equal(wheels.length,4);
 driver.setOccupied(true);
 driver.setSteering(.2);
 driver.rollWheels({x:0,z:0,yaw:0},{x:0,z:1,yaw:0});
 assert.ok(wheels.filter(w=>w.position.z>0).every(w=>w.rotation.y===.2));
 assert.ok(wheels.every(w=>w.rotation.x!==0));
 assert.ok(Math.abs(second.driver.steering.rotation.z)<1e-8);
 driver.setOccupied(false);
});
