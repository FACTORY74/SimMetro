import test from 'node:test';
import assert from 'node:assert/strict';
import {hooks} from './three-loader.js';
import {buildingBlocked} from '../src/world/plan-geometry.js';

const {garage}=await import('../src/assets/buildings/garage.js');
const T=await import('three');
hooks.deregister();

function hits(group,x,y,z,dx,dy,dz,range){
 group.updateMatrixWorld();
 const ray=new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz),0,range);
 const result=[];
 group.traverseVisible(mesh=>{if(mesh.isMesh)ray.intersectObject(mesh,false,result);});
 return result;
}

test('only the frame covers each jamb and lintel reveal',()=>{
 for(const seed of [0,1,2,3]){
  const {group,plan}=garage(seed,{garageDoors:7});
  for(const {x,z,width} of plan.connections){
   const top=z<0?2.08:2.3;
   for(const depth of [-.06,.04]){
    for(const y of [.17,1.23])for(const side of [-1,1])
     assert.equal(hits(group,x,y,z+depth,side,0,0,width/2+.04).length,1);
    assert.equal(hits(group,x+.11,1,z+depth,0,1,0,top-1+.04).length,1);
   }
  }
 }
});

test('roller doors lift independently, reverse smoothly and block until clear',()=>{
 const {group,plan,setDoorsOpen,updateDoors}=garage(3);
 const [left,right]=plan.connections;
 const shutter=(p,y)=>hits(group,p.x,y,0,0,0,1,4).length>0;
 const blocked=p=>buildingBlocked(plan,p.x,p.z,0);
 setDoorsOpen(1);
 updateDoors(1.1);
 assert.ok(!shutter(left,.85)&&shutter(left,1.45)&&blocked(left));
 assert.ok(shutter(right,.85)&&blocked(right));
 setDoorsOpen(2);
 assert.ok(!shutter(left,.85));
 updateDoors(.55);
 assert.ok(shutter(left,.85));
 updateDoors(2);
 assert.ok(blocked(left)&&!blocked(right)&&!shutter(right,2.2));
 setDoorsOpen(0);
 assert.ok(blocked(right));
 setDoorsOpen(2);
 assert.ok(!blocked(right));
});

test('saved open doors start clear and rear leaf swings on its hinge',()=>{
 const {group,plan,setDoorsOpen,updateDoors}=garage(1,{garageDoors:5});
 const rear=plan.connections.at(-1);
 const open=()=>!buildingBlocked(plan,0,rear.z,0);
 assert.ok(open());
 assert.equal(hits(group,0,1,0,0,0,-1,4).length,0);
 setDoorsOpen(1);
 assert.ok(!open());
 updateDoors(.475);
 assert.ok(hits(group,0,1,rear.z-.55,-1,0,0,.6).length);
 updateDoors(.5);
 assert.ok(hits(group,0,1,0,0,0,-1,4).length);
 setDoorsOpen(5);
 updateDoors(1);
 assert.ok(open());
});
