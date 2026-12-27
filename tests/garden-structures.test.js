import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {gardenPlan,postLevels,underGazebo} from '../src/world/garden-structures.js';
import {validObjectRecords} from '../src/world/objects.js';

const record={id:'garden',kind:'gazebo',seed:3,x:17,z:-6,yaw:Math.PI/4};

test('garden seeds vary gazebo footprints and pergola vines reproducibly',()=>{
 assert.deepEqual([0,1,2].map(seed=>gardenPlan('gazebo',seed).sides),[4,8,6]);
 for(const kind of ['gazebo','pergola'])for(let seed=-6;seed<7;seed++){
  const plan=gardenPlan(kind,seed);
  assert.deepEqual(plan,gardenPlan(kind,seed));
  assert.equal(plan.vines,kind==='pergola'&&seed%2!==0);
  assert.ok(plan.posts.every(p=>Math.hypot(p.x,p.z)>1.4));
  assert.ok(plan.posts.every(p=>Math.abs(p.x)>.45));
 }
});

test('rotated posts stand on the slope with a shared level roof',()=>{
 const height=(x,z)=>.23*x-.11*z;
 for(const kind of ['gazebo','pergola']){
  const plan=gardenPlan(kind,1);
  const {top,offsets}=postLevels(plan,record,height);
  assert.equal(Math.max(...offsets),0);
  for(const [i,{x,z}] of plan.posts.entries()){
   const ground=height(record.x+(x+z)/Math.SQRT2,record.z+(z-x)/Math.SQRT2);
   assert.ok(Math.abs(top+offsets[i]-ground)<1e-9);
  }
 }
});

test('only the solid roof shelters the rotated garden footprint',()=>{
 const gazebo=gardenPlan('gazebo',0),eye={...record,y:1.65};
 assert.ok(underGazebo(gazebo,record,eye,0));
 assert.ok(!underGazebo(gardenPlan('pergola',1),record,eye,0));
 assert.ok(!underGazebo(gazebo,record,{...eye,y:4},0));
 assert.ok(!underGazebo(gazebo,record,{...eye,x:eye.x+gazebo.w/2,z:eye.z+gazebo.w/2},0));
});

test('garden structures are accepted by both world validators',t=>{
 const records=[record,{...record,id:'arbour',kind:'pergola'}];
 assert.ok(validObjectRecords(records));
 const result=spawnSync('php',['-r',`require 'editor/validate.php';
 exit(valid_world(json_decode(stream_get_contents(STDIN)))?0:1);`],
  {input:JSON.stringify({version:3,records,points:{},ways:[]}),encoding:'utf8'});
 if(result.error?.code==='ENOENT'){t.diagnostic('PHP CLI unavailable');return;}
 assert.equal(result.status,0,result.stderr);
});
