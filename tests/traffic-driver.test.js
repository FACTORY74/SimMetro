import test from 'node:test';
import assert from 'node:assert/strict';
import {hooks} from './three-loader.js';

const T=await import('three');
const {generate}=await import('../src/assets/assets.js');
const {createTrafficDriver,updateTrafficDriver}=await import('../src/rendering/traffic-driver.js');
hooks.deregister();

test('traffic drivers are created on demand and follow parking and visibility changes',()=>{
 const model=generate('hatchback',7);
 let requests=0;
 const pending=()=>{requests++;return null;};
 updateTrafficDriver(model,false,pending);
 assert.equal(requests,0);
 updateTrafficDriver(model,true,pending);
 assert.equal(requests,1);
 assert.equal(model.trafficDriver,undefined);
 assert.equal(model.driver.steering,undefined);

 const occupant=createTrafficDriver(7);
 updateTrafficDriver(model,true,()=>occupant);
 assert.equal(model.trafficDriver,occupant);
 assert.equal(occupant.group.parent,model.group);
 assert.equal(occupant.group.visible,true);
 assert.ok(model.driver.steering);
 const cockpit=model.driver.steering.parent;
 updateTrafficDriver(model,false,()=>assert.fail('should reuse driver'));
 assert.equal(occupant.group.visible,false);
 assert.equal(cockpit.visible,false);
 updateTrafficDriver(model,true,()=>assert.fail('should reuse driver'));
 assert.equal(occupant.group.visible,true);
 assert.equal(cockpit.visible,true);
});

test('drivers sit at each car wheel in vehicle coordinates and own independent resources',()=>{
 const kinds=['saloon','hatchback','sports-car','f40','4x4-truck','light-truck'];
 for(const kind of kinds){
  const model=generate(kind,7),occupant=createTrafficDriver(7),other=createTrafficDriver(8);
  model.group.position.set(3,2,5);
  model.group.rotation.set(.1,.6,.04);
  updateTrafficDriver(model,true,()=>occupant);
  const local=name=>model.group.worldToLocal(occupant.group.getObjectByName(name).getWorldPosition(new T.Vector3()));
  const head=local('head'),left=local('leftHand'),right=local('rightHand');
  assert.ok(Math.abs(head.y-model.driver.seat.y+(model.driver.trafficSeatDrop??0)+.0525)<1e-5,kind);
  assert.ok(Math.abs(head.x-model.driver.seat.x)<.01,kind);
  assert.ok(left.distanceTo(model.driver.steering.position)<.4,kind);
  assert.ok(right.distanceTo(model.driver.steering.position)<.4,kind);
  assert.notEqual(occupant.group.userData.owned[0],other.group.userData.owned[0]);
  let disposed=0;
  for(const item of occupant.group.userData.owned)if(item.isBufferGeometry)item.addEventListener('dispose',()=>disposed++);
  model.group.traverse(object=>{for(const item of object.userData.owned??[])item.dispose();});
  assert.equal(disposed,3,kind);
  for(const item of other.group.userData.owned)item.dispose();
 }
});

test('light-truck windows clear for the driver and return to opaque when empty',()=>{
 const model=generate('light-truck',7),glass=model.group.children[2],opaque=glass.material;
 const occupant=createTrafficDriver(7);
 updateTrafficDriver(model,true,()=>occupant);
 assert.notEqual(glass.material,opaque);
 assert.equal(glass.material.transparent,true);
 updateTrafficDriver(model,false,()=>assert.fail('should reuse driver'));
 assert.equal(glass.material,opaque);
});

test('saloon driver hair stays below the roof',()=>{
 const model=generate('saloon',7),occupant=createTrafficDriver(17);
 updateTrafficDriver(model,true,()=>occupant);
 model.group.updateMatrixWorld(true);
 const mesh=occupant.group.getObjectByName('person-lod0'),vertex=new T.Vector3();
 const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0),body=model.group.children[0];
 for(let i=0;i<mesh.geometry.userData.headCount;i++){
  mesh.getVertexPosition(i,vertex);
  mesh.localToWorld(vertex);
  if(vertex.y<1.3)continue;
  ray.set(new T.Vector3(vertex.x,3,vertex.z),down);
  const roof=ray.intersectObject(body)[0];
  if(roof)assert.ok(vertex.y<=roof.point.y+.001,'head clips through roof');
 }
});
