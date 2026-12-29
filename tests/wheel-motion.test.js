import test from 'node:test';
import assert from 'node:assert/strict';
import {hooks} from './three-loader.js';

const {generate}=await import('../src/assets/assets.js');
const {truckMesh}=await import('../src/assets/vehicles/truck-mesh.js');
const {jeepMesh}=await import('../src/assets/vehicles/jeep-mesh.js');
const {Vector3}=await import('three');
hooks.deregister();

const wheels=model=>model.group.children.filter(child=>child.name==='road-wheel');
const origin={x:0,z:0,yaw:0};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} differs from ${b}`);

for(const [kind,radius] of Object.entries({
 hatchback:.317,f40:.332,saloon:.319369*.95,'sports-car':.31,'4x4-truck':jeepMesh.radius,
 van:.38,lorry:.46,'light-truck':truckMesh.radius,forklift:.3
})){
 test(`${kind} rolls one quarter turn, stops and reverses without moving a parked copy`,()=>{
  const model=generate(kind,7),parked=generate(kind,7);
  const tyres=wheels(model),end={...origin,z:radius*Math.PI/2};
  assert.equal(tyres.length,kind==='lorry'?6:4);
  if(kind==='sports-car')for(const tyre of tyres){
   tyre.geometry.computeBoundingBox();
   assert.ok(Math.abs(tyre.geometry.boundingBox.max.y-radius)<1e-6);
  }
  model.driver.rollWheels(origin,end);
  model.driver.rollWheels(end,end);
  for(const tyre of tyres){
   // The tread at the top of the wheel travels towards the nose (+Z).
   const top=new Vector3(0,1,0).applyQuaternion(tyre.quaternion);
   close(top.z,1);
  }
  for(const tyre of wheels(parked))close(tyre.rotation.x,0);
  model.driver.rollWheels(end,origin);
  for(const tyre of tyres)close(tyre.rotation.x,0);
 });
}

test('steered wheels keep their axle direction as the outside wheels cover more ground',()=>{
 for(const kind of ['hatchback','f40','saloon']){
  const model=generate(kind,1),tyres=wheels(model);
  model.driver.setSteering(.35);
  const axle=wheel=>new Vector3(1,0,0).applyQuaternion(wheel.quaternion);
  const before=tyres.map(axle);
  model.driver.rollWheels({x:2,z:4,yaw:Math.PI-.05},{x:2,z:3.2,yaw:-Math.PI+.05});
  for(const [i,wheel] of tyres.entries()){
   close(axle(wheel).distanceTo(before[i]),0);
   close(wheel.rotation.y,wheel.position.z>0?.35:0);
   if(wheel.position.x<0){
    const inside=tyres.find(w=>w.position.z===wheel.position.z&&w.position.x>0);
    assert.ok(wheel.rotation.x>inside.rotation.x);
   }
  }
 }
});
