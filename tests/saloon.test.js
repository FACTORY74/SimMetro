import test from 'node:test';
import assert from 'node:assert/strict';
import {hooks} from './three-loader.js';

const T=await import('three');
const {generate,roadVehiclePaint}=await import('../src/assets/assets.js');
const {createVehicleLights}=await import('../src/rendering/vehicle-lights.js');
hooks.deregister();

test('imported saloon retains its reference proportions and independent driving controls',()=>{
 const first=generate('saloon',7),second=generate('saloon',7);
 const body=first.group.children[0],windows=first.group.children[1];
 body.geometry.computeBoundingBox();
 const {min,max}=body.geometry.boundingBox;
 assert.ok(min.z< -2.2&&max.z>2.05);
 assert.ok(max.y>1.5&&max.y<1.6);
 const whole=new T.Box3().setFromObject(first.group),collider=first.colliders[0];
 assert.ok(whole.min.x>=-collider.w/2&&whole.max.x<=collider.w/2);
 assert.ok(whole.min.z>=-collider.d/2&&whole.max.z<=collider.d/2);
 assert.equal(body.geometry,second.group.children[0].geometry);
 assert.equal(body.material.color.getHex(),roadVehiclePaint(7));
 assert.ok(first.driver.seat.x>0);
 const before=windows.material;
 first.driver.setOccupied(true);
 assert.notEqual(windows.material,before);
 assert.equal(second.group.children[1].material,before);
 assert.ok(windows.material.transparent);
 first.driver.setOccupied(false);
 assert.equal(windows.material,before);
 first.driver.setSteering(.2);
 assert.equal(second.driver.steering.rotation.z,0);
});

test('saloon lenses sit on the model and switch independently at night',()=>{
 const first=generate('saloon',7),second=generate('saloon',7),body=first.group.children[0];
 first.group.updateMatrixWorld(true);
 const lamps=first.group.userData.lamps;
 for(const [list,side] of [[lamps.heads,1],[lamps.tails,-1]])for(const lamp of list){
  const ray=new T.Raycaster(new T.Vector3(lamp.position.x,lamp.position.y,side*4),new T.Vector3(0,0,-side));
  const hit=ray.intersectObject(body)[0];
  assert.ok(hit&&Math.abs(hit.point.z-lamp.position.z)<.03);
 }
 const original=lamps.heads[0].material;
 const update=createVehicleLights(new T.Scene());
 update(0,new T.Vector3(),[],first.group);
 assert.notEqual(lamps.heads[0].material,original);
 assert.equal(second.group.userData.lamps.heads[0].material,original);
 update(12,new T.Vector3(),[],first.group);
 assert.equal(lamps.heads[0].material,original);
});
