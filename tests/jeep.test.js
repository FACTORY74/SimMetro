import test from 'node:test';
import assert from 'node:assert/strict';
import {hooks} from './three-loader.js';

const T=await import('three');
const {generate}=await import('../src/assets/assets.js');
const {trafficVehicleSize}=await import('../src/world/traffic-rules.js');
const {createTrafficDriver,updateTrafficDriver}=await import('../src/rendering/traffic-driver.js');
const {createVehicleLights}=await import('../src/rendering/vehicle-lights.js');
hooks.deregister();

test('Jeep replaces the 4x4 and fits the existing car traffic footprint',()=>{
 const jeep=generate('4x4-truck',7),other=generate('4x4-truck',8);
 const bounds=new T.Box3().setFromObject(jeep.group),size=bounds.getSize(new T.Vector3());
 const traffic=trafficVehicleSize({kind:'car'});
 assert.ok(size.x<=traffic.w&&size.z<=traffic.d);
 assert.ok(size.y>1.8&&size.y<2.1);
 assert.equal(jeep.group.children[0].geometry,other.group.children[0].geometry);
 assert.deepEqual(jeep.colliders,[{x:0,z:0,w:2.6,d:4.85}]);
 let trafficJeep;
 for(let seed=0;seed<100&&!trafficJeep;seed++){
  const car=generate('car',seed);
  if(car.group.getObjectByName('jeep-windows'))trafficJeep=car;
 }
 assert.ok(trafficJeep,'the Jeep remains a seeded ambient car variant');
 assert.equal(trafficJeep.driver,trafficJeep.group.userData.driver);
});

test('Jeep steering and wheels move independently of parked copies',()=>{
 const jeep=generate('4x4-truck',7),parked=generate('4x4-truck',7);
 const wheels=jeep.group.children.filter(child=>child.name==='road-wheel');
 assert.equal(wheels.length,4);
 jeep.driver.setSteering(.2);
 assert.equal(wheels.filter(wheel=>wheel.rotation.y===.2&&wheel.position.z>0).length,2);
 assert.equal(wheels.filter(wheel=>wheel.rotation.y===0&&wheel.position.z<0).length,2);
 assert.ok(Math.abs(jeep.driver.steering.rotation.z+.6)<1e-10);
 jeep.driver.rollWheels({x:0,z:0,yaw:0},{x:0,z:1,yaw:0});
 assert.ok(wheels.every(wheel=>wheel.rotation.x!==0));
 assert.ok(parked.group.children.filter(child=>child.name==='road-wheel').every(wheel=>wheel.rotation.x===0));
});

test('Jeep windscreen reveals the driver and its lamps respond to lighting',()=>{
 const jeep=generate('4x4-truck',7),glass=jeep.group.getObjectByName('jeep-windows'),opaque=glass.material;
 updateTrafficDriver(jeep,true,()=>createTrafficDriver(17));
 assert.ok(glass.material.transparent);
 jeep.group.updateMatrixWorld(true);
 const head=jeep.trafficDriver.group.getObjectByName('head').getWorldPosition(new T.Vector3());
 const origin=new T.Vector3(.49,1.75,4),ray=new T.Raycaster(origin,head.clone().sub(origin).normalize());
 assert.ok(ray.intersectObject(glass).length);
 const bodyHit=ray.intersectObject(jeep.group.children[0])[0];
 assert.ok(!bodyHit||bodyHit.distance>origin.distanceTo(head),'the bonnet and windscreen frame do not hide the driver');
 const lamps=jeep.group.userData.lamps,headMaterial=lamps.heads[0].material,tailMaterial=lamps.tails[0].material;
 const lights=createVehicleLights(new T.Scene());
 lights(0,new T.Vector3(),[],jeep.group);
 assert.notEqual(lamps.heads[0].material,headMaterial);
 assert.notEqual(lamps.tails[0].material,tailMaterial);
 lights(12,new T.Vector3(),[],jeep.group);
 assert.equal(lamps.heads[0].material,headMaterial);
 assert.equal(lamps.tails[0].material,tailMaterial);
 updateTrafficDriver(jeep,false,()=>assert.fail('driver should be reused'));
 assert.equal(glass.material,opaque);
});
