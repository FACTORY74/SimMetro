import test from 'node:test';
import assert from 'node:assert/strict';
import {stepDriving,vehicleDistance,vehiclePoint,vehicleExit,vehicleSamples,rectanglesOverlap,vehicleBuildingBlocked} from '../src/world/driving.js';
import {buildHallPlan} from '../src/world/hall-plans.js';

const state=()=>({x:0,z:0,yaw:0,speed:0,steering:0,wheelbase:2.9});
function run(car,controls,seconds,hz=60,canMove=()=>true){
 for(let i=0;i<Math.round(seconds*hz);i++)stepDriving(car,controls,1/hz,canMove);
 return car;
}

test('W accelerates towards the model front; S brakes before reversing, with bounded speeds',()=>{
 const car=run(state(),{throttle:1,steer:0},4);
 assert.equal(car.speed,12);assert.ok(car.z>25);assert.equal(car.x,0);
 const ahead=car.z;
 run(car,{throttle:-1,steer:0},.5);
 assert.ok(car.speed>0&&car.speed<12);assert.ok(car.z>ahead);
 run(car,{throttle:-1,steer:0},3);
 assert.equal(car.speed,-4);
 const behind=car.z;
 run(car,{throttle:0,steer:0},2);
 assert.equal(car.speed,0);assert.ok(car.z<behind);
});

test('steering turns left/right as seen from the +Z-facing cockpit and reverses correctly',()=>{
 const left=run(state(),{throttle:1,steer:1},2),right=run(state(),{throttle:1,steer:-1},2);
 assert.ok(left.x>0&&left.yaw>0);
 assert.ok(right.x<0&&right.yaw<0);
 assert.ok(Math.abs(left.x+right.x)<1e-10);
 const reverse=run(state(),{throttle:-1,steer:1},2);
 assert.ok(reverse.yaw<0&&reverse.z<0);
 const stopped=run(state(),{throttle:0,steer:1},2);
 assert.equal(stopped.yaw,0);assert.equal(stopped.x,0);assert.equal(stopped.z,0);
});

test('integration remains consistent across frame rates and wraps heading without jumping position',()=>{
 const results=[20,60,144].map(hz=>run(state(),{throttle:1,steer:.6},6,hz));
 for(const car of results){
  assert.ok(Math.hypot(car.x-results[1].x,car.z-results[1].z)<.12);
  assert.ok(Math.abs(car.yaw-results[1].yaw)<.01);
  assert.ok(Math.abs(car.yaw)<=Math.PI);
 }
});

test('substeps stop the complete vehicle footprint before a thin obstacle, then allow reversing away',()=>{
 const bounds={x:0,z:0,w:2,d:4.5},wall={x:0,z:8,yaw:0,w:8,d:.03},car=state();
 const allowed=next=>!rectanglesOverlap({...bounds,...next},wall);
 run(car,{throttle:1,steer:0},5,20,allowed);
 assert.ok(car.z<8-bounds.d/2);assert.ok(car.z>5.4);assert.equal(car.speed,0);
 const stopped=car.z;
 run(car,{throttle:-1,steer:0},1,20,allowed);
 assert.ok(car.z<stopped);assert.ok(car.speed<0);
});

test('oriented footprints catch corner/side collisions without treating empty bounding-box space as solid',()=>{
 const car={x:0,z:0,yaw:Math.PI/4,w:2,d:5};
 assert.ok(rectanglesOverlap(car,{x:2,z:1,yaw:0,w:.2,d:.2}));
 assert.ok(!rectanglesOverlap(car,{x:2,z:-2,yaw:0,w:.2,d:.2}));
 assert.ok(rectanglesOverlap(car,{x:0,z:0,yaw:-Math.PI/4,w:.1,d:8}));
 const samples=vehicleSamples(car);
 assert.ok(samples.some(p=>p.x===-1&&p.z===-2.5));
 assert.ok(samples.some(p=>Math.abs(p.x)<.4&&Math.abs(p.z)<.4));
});

test('entry distance uses rotated body edges, not the centre of long vehicles',()=>{
 const pose={x:1000,z:-4000,yaw:Math.PI/2},bounds={w:2.5,d:6.7};
 const near=vehiclePoint(pose,-2,2);
 assert.ok(Math.abs(vehicleDistance(near,pose,bounds)-.75)<1e-10);
 assert.equal(vehicleDistance(pose,pose,bounds),0);
 assert.ok(vehicleDistance(vehiclePoint(pose,0,6),pose,bounds)>2);
});

test('safe exits try the driver side, the other side and rear, never a blocked fallback',()=>{
 const pose={x:2000,z:-3000,yaw:Math.PI/2},bounds={w:2,d:4};
 const driver=vehicleExit(pose,bounds,.2,()=>true),expected=vehiclePoint(pose,-1.65,.2);
 assert.deepEqual(driver,expected);
 const other=vehicleExit(pose,bounds,.2,p=>p.z<pose.z);
 assert.deepEqual(other,vehiclePoint(pose,1.65,.2));
 const rear=vehicleExit(pose,bounds,.2,p=>p.x<pose.x-2);
 assert.deepEqual(rear,vehiclePoint(pose,0,-2.65));
 assert.equal(vehicleExit(pose,bounds,.2,()=>false),null);
});

test('F40 acceleration, braking and top speed exceed the standard car',()=>{
 const fast={...state(),kind:'f40',wheelbase:2.45};
 const gas={throttle:1,steer:0};
 run(fast,gas,3.5);
 assert.ok(fast.speed>100/3.6);
 const standard=run(state(),gas,3.5);
 assert.equal(standard.speed,12);
 run(fast,gas,20);
 assert.equal(fast.speed,80);
 const brake={throttle:-1,steer:0};
 run(fast,brake,1);assert.ok(Math.abs(fast.speed-66)<.001);
 run(standard,brake,1);assert.ok(Math.abs(standard.speed-3)<.001);
});

test('F40 keeps collision checks and timing samples close together at full speed',()=>{
 const fast={...state(),kind:'f40',wheelbase:2.45,speed:80};
 const gas={throttle:1,steer:0};
 let last=0;
 stepDriving(fast,gas,.05,()=>true,(a,b,fraction)=>{
  assert.ok(fraction>last);last=fraction;
  assert.ok(b.z-a.z<=.24);
 });
 assert.equal(last,1);assert.ok(Math.abs(fast.z-4)<1e-6);
 stepDriving(fast,gas,.05,next=>next.z<5);
 assert.ok(fast.z>=4.76&&fast.z<5);
 assert.equal(fast.speed,0);
});

test('F40 steering tightens at low speed and limits lateral acceleration at speed',()=>{
 const turn={throttle:1,steer:1};
 const fast=run({...state(),kind:'f40',wheelbase:2.45,speed:80},turn,1,20);
 const slow=run({...state(),kind:'f40',wheelbase:2.45},turn,1,20);
 assert.ok(fast.yaw>0&&fast.yaw<.18);
 assert.ok(slow.steering>fast.steering*20);
});

test('forklift has slow, rear-steered forward and reverse handling',()=>{
 const create=()=>({...state(),kind:'forklift',wheelbase:1.52,frontAxleOffset:.48});
 const straight=run(create(),{throttle:1,steer:0},4);
 assert.equal(straight.speed,4);
 const turn=run(create(),{throttle:1,steer:1},.5);
 assert.ok(turn.yaw>0);
 assert.ok(turn.x<0,'rear steering initially swings the back out');
 const reverse=run(create(),{throttle:-1,steer:1},4);
 assert.equal(reverse.speed,-3);
 assert.ok(reverse.yaw<0);
});

test('light truck has distinct acceleration and brakes before reversing',()=>{
 const truck={...state(),kind:'light-truck',wheelbase:3.81};
 run(truck,{throttle:1,steer:0},2);
 assert.ok(Math.abs(truck.speed-5.6)<1e-8);
 run(truck,{throttle:1,steer:0},8);
 assert.equal(truck.speed,18);
 const before=truck.z;
 run(truck,{throttle:-1,steer:0},1);
 assert.ok(Math.abs(truck.speed-10)<1e-8&&truck.z>before);
 run(truck,{throttle:-1,steer:0},4);
 assert.equal(truck.speed,-3.5);
});

test('bicycle rides along its model front with bicycle-scale speed and steering',()=>{
 const bike={...state(),kind:'bicycle',wheelbase:1.3};
 run(bike,{throttle:1,steer:0},4);
 assert.equal(bike.speed,8);
 assert.ok(bike.x>15);assert.ok(Math.abs(bike.z)<1e-10);
 const before=bike.x;
 run(bike,{throttle:1,steer:1},1);
 assert.ok(bike.yaw>0&&bike.x>before&&bike.z<0);
 run(bike,{throttle:-1,steer:0},2);
 assert.ok(bike.speed<8);
});

test('forklift collision uses industrial walls, furniture and the actual doorway',()=>{
 const plan=buildHallPlan(4,'steel',{width:18,length:28,floors:1});
 plan.furniture=[{x:3,z:0,w:2,d:2,level:0}];
 const building={r:{x:50,z:-20,yaw:Math.PI/2},plan},bounds={w:1.92,d:3.72};
 const pose=(x,z)=>({...vehiclePoint(building.r,x,z),yaw:building.r.yaw});
 assert.equal(vehicleBuildingBlocked(pose(0,0),bounds,building),false);
 assert.equal(vehicleBuildingBlocked(pose(3,0),bounds,building),true);
 assert.equal(vehicleBuildingBlocked(pose(0,14),bounds,building),false,'the entrance is open');
 assert.equal(vehicleBuildingBlocked(pose(2,14),bounds,building),true,'the wall beside it remains solid');
});

test('a forklift can drive through the industrial hall entrance and reverse back out',()=>{
 const plan=buildHallPlan(4,'steel',{width:18,length:28,floors:1});
 plan.furniture=[];
 const building={r:{x:0,z:0,yaw:0},plan},bounds={w:1.92,d:3.72};
 const forklift={...state(),kind:'forklift',wheelbase:1.52,frontAxleOffset:.48,z:19,yaw:Math.PI};
 const clear=next=>!vehicleBuildingBlocked(next,bounds,building);
 run(forklift,{throttle:1,steer:0},3,60,clear);
 assert.ok(forklift.z<12,'the forklift enters the building');
 run(forklift,{throttle:-1,steer:0},4,60,clear);
 assert.ok(forklift.z>16,'the forklift reverses back through the doorway');
});
