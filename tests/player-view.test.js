import test from 'node:test';
import assert from 'node:assert/strict';
import {hooks} from './three-loader.js';

const T=await import('three');
const {createPlayerView}=await import('../src/rendering/player-view.js');
const {generate}=await import('../src/assets/assets.js');
hooks.deregister();

test('driver folds into the seat, follows the wheel in both views and stands on exit',()=>{
 const view=createPlayerView(new T.Scene()),dt=1/60;
 const joint=name=>view.group.getObjectByName(name).getWorldPosition(new T.Vector3());
 const geometry=view.group.getObjectByName('person-lod0').geometry;
 for(const kind of ['saloon','sports-car','hatchback','f40','light-truck','forklift','bicycle']){
  const e=generate(kind,7);
  e.r={yaw:.6};e.group.rotation.set(.1,e.r.yaw,.04);
  e.group.position.set(3,2,5);
  e.driver.setOccupied(true);
  const local=name=>e.group.worldToLocal(joint(name));
  view.setThirdPerson(false);
  view.drive(dt,e);
  const initial=local('leftFoot');
  for(let i=0;i<35;i++)view.drive(dt,e);
  assert.ok(geometry.drawRange.start>0);
  const foot=local('leftFoot');
  if(kind==='bicycle'){
   const riderForward=new T.Vector3(0,0,1).applyQuaternion(view.group.quaternion);
   const bikeForward=new T.Vector3(1,0,0).applyQuaternion(e.group.quaternion);
   assert.ok(riderForward.distanceTo(bikeForward)<1e-6);
  }else assert.ok(foot.z-initial.z>.4,kind);
  assert.ok(local('leftFoot').y>.18,kind);
  assert.ok(Math.abs(local('head').y-(e.driver.eye??e.driver.seat).y+.0525)<1e-5);
  const hip=joint('hips'),hand=local('rightHand');
  view.setThirdPerson(true);
  view.drive(dt,e);
  assert.equal(geometry.drawRange.start,0);
  assert.ok(joint('hips').distanceTo(hip)<1e-6);
  e.driver.setSteering(.18,0);
  view.drive(dt,e);
  assert.ok(local('rightHand').distanceTo(hand)>(kind==='bicycle' ? .015 : .04),kind);
  const exit=()=>view.update(dt,{x:1,y:0,z:2},0,()=>0,false,
   (group,x,y,z)=>group.position.set(x,y,z),0,false);
  assert.ok(exit()<1.3);
  for(let i=0;i<35;i++)exit();
  assert.ok(joint('hips').y>.85);
  assert.ok(Math.abs(joint('leftFoot').y-.06125)<1e-5);
 }
});

test('player sits at furniture height with grounded feet and stands again',()=>{
 const view=createPlayerView(new T.Scene()),dt=1/60;
 const joint=name=>view.group.getObjectByName(name).getWorldPosition(new T.Vector3());
 const place=(group,x,y,z)=>group.position.set(x,y,z);
 const update=seat=>view.update(dt,{x:1,y:0,z:2},0,()=>0,false,place,0,false,seat);
 for(let i=0;i<60;i++)update({y:.55,yaw:Math.PI/2});
 assert.ok(Math.abs(joint('hips').y-.55)<.02);
 assert.ok(Math.abs(joint('leftFoot').y-.06125)<.01);
 assert.ok(Math.abs(view.group.rotation.y-Math.PI/2)<.01);
 for(let i=0;i<60;i++)update(null);
 assert.ok(joint('hips').y>.85);
});
