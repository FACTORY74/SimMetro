import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createPersonState,stepPerson,solveTwoBone,personDimensions,footBasis} from '../src/world/person.js';
import {validWorld} from '../src/world/world-validation.js';

const record={id:'test-person',kind:'person',x:10,z:20,yaw:.6,seed:1};
const flat=()=>({height:3,walkable:true});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
function checkLegs(pose,d){
 for(const side of ['left','right']){
  assert.ok(Math.abs(distance(pose.joints[`${side}UpperLeg`],pose.joints[`${side}LowerLeg`])-d.thigh)<1e-7);
  assert.ok(Math.abs(distance(pose.joints[`${side}LowerLeg`],pose.joints[`${side}Foot`])-d.shin)<1e-7);
 }
 assert.equal(pose.status,'');
}

test('distant characters continue their route without calculating a visual pose',()=>{
 const near=createPersonState(record),far=createPersonState(record);
 let nearSamples=0,farSamples=0;
 const nearGround=()=>{nearSamples++;return flat();},farGround=()=>{farSamples++;return flat();};
 for(let i=0;i<200;i++){
  stepPerson(near,record,.02,nearGround);
  const position=stepPerson(far,record,.02,farGround,false);
  assert.equal(position.joints,undefined);
 }
 assert.deepEqual(far,near);
 assert.equal(farSamples,nearSamples);
 assert.deepEqual(stepPerson(far,record,0,flat),stepPerson(near,record,0,flat));
});

test('ground is sampled per step, not per animation frame',()=>{
 const samples=rate=>{
  const state=createPersonState(record);let count=0;
  for(let i=0;i<rate*8;i++)stepPerson(state,record,1/rate,()=>{count++;return flat();});
  return count;
 };
 const slow=samples(30);
 assert.ok(samples(240)<=slow*1.05);
 assert.ok(slow<8*80,`${slow} samples in eight seconds`);
});

test('a blocked walker waits before looking again',()=>{
 const state=createPersonState(record),shut={height:3,walkable:false};
 let count=0;
 for(let i=0;i<60;i++)stepPerson(state,record,1/60,()=>{count++;return shut;});
 assert.ok(count<150,`${count} samples while blocked`);
 assert.match(stepPerson(state,record,0,flat).status,/support|blocked/);
 for(let i=0;i<150;i++)stepPerson(state,record,1/60,flat);
 assert.equal(stepPerson(state,record,0,flat).status,'');
});

test('walking plants feet without sliding and keeps leg lengths through route turns',()=>{
 const state=createPersonState(record),planted=new Map();
 let supportFrames=0,swings=0,turns=0;
 for(let i=0;i<1000;i++){
  const pose=stepPerson(state,record,.02,flat);
  checkLegs(pose,state.dimensions);
  for(const [side,foot] of Object.entries(pose.feet)){
   if(foot.planted){
    assert.ok(Math.abs(foot.contact.y-3)<1e-9);
    const old=planted.get(side);
    if(old){assert.ok(distance(old,foot.contact)<1e-9,'stance foot remains fixed in world space');supportFrames++;}
    planted.set(side,foot.contact);
   }else{planted.delete(side);swings++;}
  }
  if(state.step?.turning)turns++;
  assert.ok(state.distance>=-1e-8&&state.distance<=6+1e-8);
 }
 assert.ok(supportFrames>300&&swings>300&&turns>0);
 assert.ok(state.root.yaw>=record.yaw+Math.PI*2,'the figure turns at both ends and begins another lap');
 assert.deepEqual(record,{id:'test-person',kind:'person',x:10,z:20,yaw:.6,seed:1},'animation leaves the saved route origin alone');
});

test('different heights and builds have ground-aligned feet on sloped terrain',()=>{
 const slope=(x,z)=>({height:.2*x+.12*z,walkable:true});
 for(const height of [.8,1.75,2.4])for(const gender of ['neutral','female','male']){
  const r={...record,person:{height,gender,walkDistance:2}},state=createPersonState(r);
  for(let i=0;i<200;i++){
   const pose=stepPerson(state,r,.025,slope);
   checkLegs(pose,state.dimensions);
   for(const foot of Object.values(pose.feet)){
    const floor=slope(foot.contact.x,foot.contact.z).height;
    assert.ok(foot.contact.y>=floor-1e-9,'swing feet cannot pass through the ground');
    if(foot.planted)assert.ok(Math.abs(foot.contact.y-floor)<1e-8);
    assert.ok(Math.abs(foot.normal.x/foot.normal.y+.2)<1e-8&&Math.abs(foot.normal.z/foot.normal.y+.12)<1e-8);
   }
  }
 }
});

test('sitting uses the requested seat height with grounded feet and bent knees',()=>{
 for(const height of [1.2,1.75,2.4]){
  const r={...record,person:{height,pose:'sit',seatHeight:height*.24}},state=createPersonState(r);
  const pose=stepPerson(state,r,1,flat),d=state.dimensions;
  checkLegs(pose,d);
  assert.ok(Math.abs(pose.joints.hips.y-(d.seatHeight+d.ankle))<1e-8);
  for(const side of ['left','right']){
   assert.ok(pose.joints[`${side}LowerLeg`].z>height*.18,'knees bend forwards');
   assert.ok(Math.abs(pose.feet[side].contact.y-3)<1e-9);
   assert.ok(distance(pose.joints[`${side}Hand`],pose.joints[`${side}LowerLeg`])<height*.07,'hands rest near the knees');
  }
 }
});

test('elbows bend behind the shoulder-to-hand line while retaining arm lengths',()=>{
 for(const height of [.8,1.75,2.4])for(const gender of ['neutral','female','male'])for(const pose of ['stand','walk','sit']){
  const r={...record,person:{height,gender,pose,walkDistance:2}},state=createPersonState(r),d=state.dimensions;
  for(let i=0;i<(pose==='walk'?300:1);i++){
   const frame=stepPerson(state,r,.02,flat);
   for(const side of ['left','right']){
    const shoulder=frame.joints[`${side}UpperArm`],elbow=frame.joints[`${side}LowerArm`],hand=frame.joints[`${side}Hand`];
    const axis={x:hand.x-shoulder.x,y:hand.y-shoulder.y,z:hand.z-shoulder.z};
    const t=((elbow.x-shoulder.x)*axis.x+(elbow.y-shoulder.y)*axis.y+(elbow.z-shoulder.z)*axis.z)/(axis.x**2+axis.y**2+axis.z**2);
    assert.ok(elbow.z<shoulder.z+t*axis.z-1e-6,'elbow bends backwards so the forearm flexes forwards');
    assert.ok(Math.abs(distance(shoulder,elbow)-d.upperArm)<1e-8);
    assert.ok(Math.abs(distance(elbow,hand)-d.forearm)<1e-8);
   }
  }
 }
});

test('a blocked walking route stops safely and reports the problem',()=>{
 for(const ground of [
  (x,z)=>({height:0,walkable:z<1.3}),
  (x,z)=>({height:z<1.3?0:2,walkable:true})
 ]){
  const r={...record,x:0,z:0,yaw:0},state=createPersonState(r);
  let pose;
  for(let i=0;i<100;i++)pose=stepPerson(state,r,.05,ground);
  assert.match(pose.status,/Walking route blocked/);
  assert.ok(pose.position.z<1.3);
  const stopped={...pose.position};
  assert.deepEqual(stepPerson(state,r,1,ground).position,stopped);
 }
});

test('heel-anchored feet keep their forward toe corners above uneven ground',()=>{
 const ground=(x,z)=>({height:.1*x+.35*z+.8*z*z,walkable:true});
 for(const yaw of [0,.6,Math.PI]){
  const r={...record,x:0,z:0,yaw,person:{pose:'stand'}},state=createPersonState(r),d=state.dimensions;
  const frame=stepPerson(state,r,0,ground);
  for(const foot of Object.values(frame.feet)){
   const basis=footBasis(foot.normal,foot.yaw);
   for(const x of [-d.footWidth/2,d.footWidth/2])for(const z of [0,d.footLength]){
    const corner={x:foot.contact.x+basis.right.x*x+basis.forward.x*z,
     y:foot.contact.y+basis.right.y*x+basis.forward.y*z,
     z:foot.contact.z+basis.right.z*x+basis.forward.z*z};
    assert.ok(corner.y>=ground(corner.x,corner.z).height-1e-8,'heel and toe corners cannot penetrate terrain');
   }
  }
 }
});

test('heel-anchored feet reject support when their forward toes extend over water',()=>{
 const r={...record,x:0,z:0,yaw:0,person:{pose:'stand'}},state=createPersonState(r);
 const ground=(x,z)=>({height:0,walkable:z<state.dimensions.height*.12});
 const frame=stepPerson(state,r,0,ground);
 assert.match(frame.status,/Feet need dry, unobstructed support/);
});

test('IK bends towards its pole, preserves lengths and explicitly reports unreachable targets',()=>{
 for(const pole of [{x:0,y:0,z:1},{x:0,y:-1,z:0}]){
  const origin={x:0,y:1,z:0},result=solveTwoBone(origin,{x:0,y:0,z:0},.6,.6,pole);
  assert.equal(result.reachable,true);
  assert.ok(Math.abs(distance(origin,result.joint)-.6)<1e-9);
  assert.ok(Math.abs(distance(result.joint,result.end)-.6)<1e-9);
 }
 const result=solveTwoBone({x:0,y:0,z:0},{x:0,y:0,z:5},.4,.5);
 assert.equal(result.reachable,false);assert.ok(result.end.z<.9);
 assert.throws(()=>personDimensions({height:NaN}),/Invalid mannequin/);
});

test('mannequin parameters validate consistently on the client and host',t=>{
 const examples=[record,{...record,person:{}},{...record,person:{height:.8,gender:'female',pose:'sit'}},
  { ...record,person:{height:2.4,gender:'male',walkDistance:20,walkSpeed:1.8,seatHeight:.8}},
  {...record,person:{skinColour:'#8D5a3b',headSeed:0,bodySeed:1,legsSeed:999999,shoesSeed:4294967295,footpath:'user-road-1'}},
  ...[null,[],{height:null},{height:.79},{height:2.41},{gender:'unknown'},{pose:'unknown'},
   {walkSpeed:0},{walkDistance:21},{seatHeight:1},{skinColour:'tan'},{skinColour:'#fff'},{skinColour:7},
   {headSeed:-1},{bodySeed:1.5},{legsSeed:'3'},{shoesSeed:4294967296},{headSeed:null},{footpath:''},{footpath:'a b'},{footpath:7}].map(person=>({...record,person})),
  {...record,kind:'tree',person:{height:1.75}}];
 const worlds=examples.map(r=>({version:3,records:[r],points:{},ways:[]}));
 const expected=[true,true,true,true,true,...Array(examples.length-5).fill(false)];
 assert.deepEqual(worlds.map(validWorld),expected);
 const result=spawnSync('php',['-r',"require 'editor/validate.php'; echo json_encode(array_map('valid_world',json_decode(stream_get_contents(STDIN))));"],{input:JSON.stringify(worlds),encoding:'utf8'});
 if(result.error?.code==='ENOENT'){t.skip('PHP CLI unavailable');return;}
 assert.equal(result.status,0,result.stderr);assert.deepEqual(JSON.parse(result.stdout),expected);
});
