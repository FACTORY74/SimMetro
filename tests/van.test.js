import test from 'node:test';
import assert from 'node:assert/strict';
import {hooks} from './three-loader.js';

const T=await import('three');
const {generate}=await import('../src/assets/assets.js');
const {prepareVanTextures}=await import('../src/assets/vehicles/van.js');
const {trafficVehicleSize}=await import('../src/world/traffic-rules.js');
const {createVehicleLights}=await import('../src/rendering/vehicle-lights.js');
const {createTrafficDriver,updateTrafficDriver}=await import('../src/rendering/traffic-driver.js');
hooks.deregister();

test('van textures are loaded into shared UV-mapped materials',async()=>{
 const previous=globalThis.Image;
 globalThis.Image=class {
  set src(value){assert.ok(value.startsWith('data:image/png;base64,'));queueMicrotask(()=>this.onload());}
 };
 try{await prepareVanTextures();}finally{
  if(previous===undefined)delete globalThis.Image;else globalThis.Image=previous;
 }
 const first=generate('van',1),second=generate('van',2);
 const body=first.group.children[0],other=second.group.children[0];
 assert.equal(body.geometry,other.geometry);
 assert.ok(body.geometry.getAttribute('uv'));
 assert.ok(body.material.map.image);
 assert.equal(body.material.map.flipY,false);
 assert.equal(body.material.map.colorSpace,T.SRGBColorSpace);
 assert.equal(body.material.map,other.material.map);
 assert.notEqual(body.material,other.material);
});

test('van retains its footprint, independently rotating wheels and steering',()=>{
 const model=generate('van',3),body=model.group.children[0],bounds=model.colliders[0];
 body.geometry.computeBoundingBox();
 const {min,max}=body.geometry.boundingBox;
 assert.ok(min.z>=-bounds.d/2&&max.z<=bounds.d/2&&min.x>=-bounds.w/2&&max.x<=bounds.w/2);
 assert.deepEqual({w:bounds.w,d:bounds.d},trafficVehicleSize({kind:'van'}));
 const wheels=model.group.children.filter(child=>child.name==='road-wheel');
 assert.equal(wheels.length,4);
 model.driver.setSteering(.2);
 assert.equal(wheels.filter(wheel=>wheel.rotation.y===.2&&wheel.position.z>0).length,2);
 assert.equal(wheels.filter(wheel=>wheel.rotation.y===0&&wheel.position.z<0).length,2);
 model.driver.rollWheels({x:0,z:0,yaw:0},{x:0,z:1,yaw:0});
 assert.ok(wheels.every(wheel=>wheel.rotation.x!==0));
});

test('selected van colour overrides the seed while unconfigured vans vary by seed',()=>{
 const blue=generate('van',7,undefined,undefined,undefined,{vanColour:'#1265d4'});
 const red=generate('van',7,undefined,undefined,undefined,{vanColour:'#dc3028'});
 const sameBlue=generate('van',99,undefined,undefined,undefined,{vanColour:'#1265d4'});
 const body=model=>model.group.children[0];
 assert.equal(body(blue).material.color.getHexString(),'1265d4');
 assert.equal(body(red).material.color.getHexString(),'dc3028');
 assert.equal(body(sameBlue).material.color.getHexString(),'1265d4');
 assert.equal(body(blue).material.map,body(red).material.map);
 assert.ok(body(blue).material.colorNode,'the textured body preserves its livery');
 assert.equal(blue.group.children[1].material,red.group.children[1].material);
 const colours=new Set(Array.from({length:64},(_,seed)=>body(generate('van',seed)).material.color.getHex()));
 assert.ok(colours.size>=6,'seeded vans have several distinct colours');
});

test('occupied van reveals a driver and its lamps respond to lighting',()=>{
 const model=generate('van',3),glass=model.group.getObjectByName('van-windows'),opaque=glass.material;
 updateTrafficDriver(model,true,()=>createTrafficDriver(17));
 assert.ok(glass.material.transparent);
 assert.notEqual(glass.material,opaque);
 model.group.updateMatrixWorld(true);
 const head=model.trafficDriver.group.getObjectByName('head').getWorldPosition(new T.Vector3());
 const origin=new T.Vector3(.52,1.68,4),ray=new T.Raycaster(origin,head.clone().sub(origin).normalize());
 assert.ok(ray.intersectObject(glass).length,'driver is behind the windscreen');
 for(const mesh of model.group.children.slice(0,3)){
  const hit=ray.intersectObject(mesh)[0];
  assert.ok(!hit||hit.distance>origin.distanceTo(head),'the cab does not obscure the driver');
 }
 const lamps=model.group.userData.lamps,original=lamps.heads[0].material;
 const lights=createVehicleLights(new T.Scene());
 lights(0,new T.Vector3(),[],model.group);
 assert.notEqual(lamps.heads[0].material,original);
 lights(12,new T.Vector3(),[],model.group);
 assert.equal(lamps.heads[0].material,original);
 updateTrafficDriver(model,false,()=>assert.fail('driver should be reused'));
 assert.equal(glass.material,opaque);
});
