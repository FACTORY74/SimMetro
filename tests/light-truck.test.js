import test from 'node:test';
import assert from 'node:assert/strict';
import {hooks} from './three-loader.js';

const T=await import('three');
const {generate}=await import('../src/assets/assets.js');
const {createVehicleLights}=await import('../src/rendering/vehicle-lights.js');
const {createTrafficDriver,updateTrafficDriver}=await import('../src/rendering/traffic-driver.js');
const {trafficVehicleSize}=await import('../src/world/traffic-rules.js');
hooks.deregister();

test('imported pickup fits its traffic footprint and retains independent controls',()=>{
 const first=generate('light-truck',7,undefined,undefined,undefined,{lightTruckColour:'#a33f36'});
 const second=generate('light-truck',8,undefined,undefined,undefined,{lightTruckColour:'#326ba3'});
 const body=first.group.children[0],other=second.group.children[0],bounds=first.colliders[0];
 body.geometry.computeBoundingBox();
 const {min,max}=body.geometry.boundingBox;
 assert.ok(min.z< -3&&max.z>3&&max.y>2.2&&max.y<2.3);
 assert.ok(min.x>=-bounds.w/2&&max.x<=bounds.w/2);
 assert.ok(min.z>=-bounds.d/2&&max.z<=bounds.d/2);
 assert.deepEqual({w:bounds.w,d:bounds.d},trafficVehicleSize({kind:'light-truck'}));
 assert.equal(body.geometry,other.geometry);
 assert.notEqual(body.material,other.material);
 assert.equal(body.material.color.getHex(),0xa33f36);
 assert.equal(other.material.color.getHex(),0x326ba3);
 const wheels=first.group.children.filter(child=>child.name==='road-wheel');
 first.driver.setSteering(.2);
 assert.equal(wheels.filter(wheel=>wheel.rotation.y===.2).length,2);
 assert.ok(wheels.filter(wheel=>wheel.rotation.y===.2).every(wheel=>wheel.position.z>0));
 assert.equal(second.driver.steering.rotation.z,0);
});

test('pickup cab windows reveal the traffic driver and lamps follow vehicle lighting',()=>{
 const model=generate('light-truck',7),glass=model.group.getObjectByName('truck-windows'),opaque=glass.material;
 updateTrafficDriver(model,true,()=>createTrafficDriver(17));
 assert.notEqual(glass.material,opaque);
 assert.ok(glass.material.transparent);
 model.group.updateMatrixWorld(true);
 for(const [origin,direction] of [
  [[.43,1.8,4],[0,0,-1]],[[3,1.8,.5],[-1,0,0]],[[.43,1.8,-4],[0,0,1]]
 ]){
  const ray=new T.Raycaster(new T.Vector3(...origin),new T.Vector3(...direction));
  assert.ok(ray.intersectObject(glass).length,'cab has glass on each side');
 }
 const head=model.trafficDriver.group.getObjectByName('head').getWorldPosition(new T.Vector3());
 const origin=new T.Vector3(.43,1.84,4),ray=new T.Raycaster(origin,head.clone().sub(origin).normalize());
 const bodyHit=ray.intersectObject(model.group.children[0])[0];
 assert.ok(!bodyHit||bodyHit.distance>origin.distanceTo(head),'the windshield does not hide the driver');
 const lamps=model.group.userData.lamps,body=model.group.children[0];
 for(const [list,side] of [[lamps.heads,1],[lamps.tails,-1]])for(const lamp of list){
  const probe=new T.Raycaster(new T.Vector3(lamp.position.x,lamp.position.y,side*4),new T.Vector3(0,0,-side));
  const hit=probe.intersectObject(body)[0];
  assert.ok(hit&&Math.abs(hit.point.z-lamp.position.z)<.03,'lamp is against the body');
 }
 const original=lamps.heads[0].material,lights=createVehicleLights(new T.Scene());
 lights(0,new T.Vector3(),[],model.group);
 assert.notEqual(lamps.heads[0].material,original);
 lights(12,new T.Vector3(),[],model.group);
 assert.equal(lamps.heads[0].material,original);
 updateTrafficDriver(model,false,()=>assert.fail('driver should be reused'));
 assert.equal(glass.material,opaque);
});
