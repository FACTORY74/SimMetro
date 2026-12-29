import test from 'node:test';
import assert from 'node:assert/strict';
import {hooks} from './three-loader.js';
import {furnitureSeats,objectSeats,worldSeats,nearestSeat} from '../src/world/seating.js';
import {interiorRecords} from '../src/world/interior-items.js';

const T=await import('three');
const {furnish}=await import('../src/assets/buildings/commercial.js');
const {addInteriorItems}=await import('../src/assets/indoor/interior-batch.js');
hooks.deregister();

function item(type,facing=1){
 const boxes=[];
 furnish((...box)=>boxes.push(box),{type,x:2,z:3,w:type==='sofa'?.9:.48,
  d:type==='sofa'?2.1:.48,level:0,facing},3,0x678478);
 return {type,level:0,boxes};
}

test('placed outdoor seating has distinct, correctly facing places',()=>{
 const bench=objectSeats({kind:'bench'});
 assert.equal(bench.length,2);
 assert.ok(bench.every(seat=>seat.y===.56&&seat.yaw===0));
 const picnic=objectSeats({kind:'picnic-table'});
 assert.equal(picnic.length,4);
 assert.ok(picnic.some(seat=>seat.z<0&&seat.yaw===Math.PI));
 assert.ok(picnic.some(seat=>seat.z>0&&seat.yaw===0));
 assert.deepEqual(objectSeats({kind:'interior-workbench'}),[]);
});

test('generated and captured chairs and sofas keep their seat heights and facing',()=>{
 const chair=item('chair',-2),sofa=item('sofa',1);
 const seats=furnitureSeats(chair.type,chair.boxes);
 assert.equal(seats.length,1);
 assert.ok(Math.abs(seats[0].y-.51)<1e-8);
 assert.equal(seats[0].yaw,Math.PI/2);
 assert.equal(furnitureSeats('bench',item('bench').boxes).length,0);
 const group=new T.Group();
 addInteriorItems(group,[chair,sofa]);
 assert.equal(group.userData.furnitureSeats.length,4);
 assert.ok(group.userData.furnitureSeats.every(seat=>seat.collider));
 const [captured]=interiorRecords({id:'b',x:10,z:20,yaw:0,seed:1},3,chair,'chair');
 const restored=worldSeats(objectSeats(captured),{x:captured.x,y:captured.interiorElevation,z:captured.z,yaw:captured.yaw});
 assert.ok(Math.abs(restored[0].x-12)<1e-8);
 assert.ok(Math.abs(restored[0].z-23)<1e-8);
 assert.ok(Math.abs(restored[0].y-seats[0].y)<.01);
 const hidden=new T.Group();
 addInteriorItems(hidden,[chair],[`0|chair|${chair.boxes[0].slice(0,3).join('|')}`]);
 assert.equal(hidden.userData.furnitureSeats.length,0);
});

test('seat selection rejects occupied, inaccessible, distant and other-floor places',()=>{
 const seats=[{x:1,y:.5,z:0},{x:1.2,y:.5,z:0},{x:.1,y:3.5,z:0},{x:2,y:.5,z:0}];
 const person={x:0,y:0,z:0};
 assert.equal(nearestSeat(seats,person,s=>s===seats[0],()=>true),seats[1]);
 assert.equal(nearestSeat(seats,person,()=>false,s=>s!==seats[0]),seats[1]);
 assert.equal(nearestSeat(seats,person,()=>true,()=>true),null);
});
