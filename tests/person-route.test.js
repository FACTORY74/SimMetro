import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoute,createRouteLookup} from '../src/world/person-route.js';
import {createPersonState,stepPerson} from '../src/world/person.js';

const flat=()=>({height:0,walkable:true});
const corner=[{x:0,z:0},{x:0,z:6},{x:6,z:6}];

test('a walker follows a bent footpath to each end and back, keeping left',()=>{
 const record={x:.5,z:1,yaw:0,person:{footpath:'way',walkSpeed:1.5}},route=createRoute(corner);
 const state=createPersonState(record,route);
 assert.equal(state.distance,1,'starts at the nearest point of the path');
 assert.equal(state.direction,1,'sets off the way the record faces');
 const seen={ends:new Set(),sides:new Set()};
 let previous=state.root;
 for(let i=0;i<500;i++){
  const pose=stepPerson(state,record,.05,flat),{x,z}=pose.position;
  assert.equal(pose.status,'');
  assert.ok(Math.hypot(x-previous.x,z-previous.z)<.2,'never jumps');
  const gap=route.at(route.nearest(x,z));
  assert.ok(Math.hypot(x-gap.x,z-gap.z)<.75,'stays on the path round the bend');
  if(Math.hypot(x,z)<.3)seen.ends.add('start');
  if(Math.hypot(x-6,z-6)<.3)seen.ends.add('finish');
  // On the first leg, keeping left puts opposite directions on opposite sides.
  if(z>2.5&&z<3.5&&!state.turn)seen.sides.add(Math.sign(x)*state.direction);
  previous={x,z};
 }
 assert.deepEqual([...seen.ends].sort(),['finish','start']);
 assert.deepEqual([...seen.sides],[1]);
});

test('routes follow road edits and a missing footpath is reported',()=>{
 const points={a:{x:0,z:0},b:{x:0,z:10}},ways=[{id:'way',nodes:['a','b'],segments:[{kind:'line'}]}];
 let roads=[];
 const lookup=createRouteLookup(()=>({roads,ways,points}));
 const first=lookup('way');
 assert.equal(first.length,10);assert.equal(lookup('way'),first);
 points.b.z=20;roads=[];
 assert.equal(lookup('way').length,20);
 assert.equal(lookup('gone'),null);
 const record={x:0,z:0,yaw:0,person:{footpath:'gone'}};
 assert.match(stepPerson(createPersonState(record,lookup('gone')),record,.1,flat).status,/Footpath not found/);
});
