import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {surfaceFrame} from '../src/world/world.js';
import {vehiclePoint,vehicleExit,vehicleDistance} from '../src/world/driving.js';
import {gearFrame,skyhawk,airbusProfile,aircraftPaint,flightNumber,flightState,stepFlight} from '../src/world/aircraft.js';
import {onAirfield,airfieldSurfaceHeight} from '../src/world/airfield.js';
import {validIslandWorld} from '../src/world/alderney-world.js';
import {mergeObjectChunks,objectChunkFilename} from '../src/world/object-chunks.js';

const manifest=JSON.parse(readFileSync(new URL('../alderney-world.json',import.meta.url)));
const chunks=new Map((manifest.objectChunks??[]).map(key=>[key,JSON.parse(readFileSync(new URL(`../alderney-world-chunks/${manifest.objectChunkFiles?.[key]??objectChunkFilename(key)}`,import.meta.url)))]));
const world=manifest.objectChunks?mergeObjectChunks(manifest,chunks):manifest;
// Driving and flying update the live save. Use the original apron pose for tests.
const aircraft={x:-1600,z:621,yaw:-.29};
const floor=()=>world.airfield.elevation+airfieldSurfaceHeight;
const run=(a,seconds,controls={},clear=()=>true)=>{
 const input={roll:0,pitch:0,throttle:0,...controls};
 for(let i=0;i<seconds*50;i++)stepFlight(a,input,.02,floor,clear);
};

test('Alderney Cessna starts on the apron with a clear takeoff path',()=>{
 assert.ok(validIslandWorld(world));
 assert.ok(world.records.some(r=>r.kind==='cessna'));
 const a=flightState(aircraft,floor());
 const paved=({x,z})=>onAirfield(world.airfield,x,z);
 assert.ok(paved(a));
 run(a,5,{throttle:1,pitch:1},paved);
 assert.equal(a.airborne,false);
 run(a,5,{pitch:1},paved);
 assert.ok(a.airborne&&a.y>floor()+3);
});

test('paint, UK registration and operator flight numbers are deterministic',()=>{
 assert.deepEqual(aircraftPaint(172),aircraftPaint(172));
 assert.match(aircraftPaint(172).registration,/^G-[A-Z]{4}$/);
 assert.ok(new Set([1,2,3,4,5,6].map(i=>aircraftPaint(i).body)).size>1);
 assert.equal(flightNumber(172,'xy'),'XY140');
 assert.match(flightNumber(172),/^GR[1-9]\d\d$/);
});

test('taxiing respects obstacles and steering, then banks, levels, lands and brakes',()=>{
 const a=flightState(aircraft,floor());
 run(a,2,{throttle:1},()=>false);
 assert.equal(a.z,aircraft.z);
 run(a,2,{throttle:1,roll:-1});
 assert.ok(a.yaw>aircraft.yaw&&a.roll===0);
 run(a,8,{throttle:1,pitch:1});
 assert.equal(a.throttle,1);
 const yaw=a.yaw;
 run(a,2,{roll:1});
 assert.ok(a.airborne&&a.roll>.5&&a.yaw<yaw);
 run(a,3);
 assert.ok(Math.abs(a.pitch)<.001&&Math.abs(a.roll)<.001);
 run(a,6,{pitch:-1,throttle:-1});
 assert.equal(a.airborne,false);
 assert.equal(a.y,floor());
 run(a,15);
 assert.equal(a.speed,0);
 assert.equal(a.throttle,0);
});

test('Skyhawk separates stall from takeoff and limits sustained climb',()=>{
 const a=flightState(aircraft,floor());
 a.speed=48*1852/3600;
 a.throttle=1;
 run(a,.2,{pitch:1});
 assert.equal(a.airborne,false);
 run(a,4,{pitch:1});
 assert.ok(a.airborne);
 const y=a.y;
 run(a,10,{pitch:1});
 assert.ok(Math.abs(a.y-y-36.6)<.01);
 run(a,90);
 assert.ok(Math.abs(a.speed*3600/1852-122)<.1);
});

test('parked gear follows the same compound slope as a car at any heading',()=>{
 const surface=(x,z)=>37+.17*x-.09*z;
 for(const yaw of [0,.53,Math.PI/2,Math.PI,-2.7]){
  const pose={x:34,z:-18,yaw};
  const car=surfaceFrame(pose.x,pose.z,yaw,2,4,surface);
  const plane=gearFrame(pose,surface);
  assert.ok(Math.abs(plane.y-car.y)<1e-10);
  for(const key of ['xAxis','yAxis','zAxis']){
   assert.ok(plane[key].every((value,i)=>Math.abs(value-car[key][i])<1e-10));
  }
 }
});

test('the nose wheel rising alone tilts the plane around the main wheels',()=>{
 const [nose,main]=skyhawk.gear;
 const frame=gearFrame({x:0,z:0,yaw:0},(x,z)=>z>1?.2:0);
 const grade=frame.zAxis[1]/frame.zAxis[2];
 assert.ok(Math.abs(frame.y+main.z*grade)<1e-10);
 assert.ok(Math.abs(frame.y+nose.z*grade-.2)<1e-10);
 assert.equal(frame.xAxis[1],0);
});

test('taxi follows changing terrain through a turn and landing restores wheel contact',()=>{
 const terrain=(x,z)=>10+.3*Math.sin(x*.4)+.08*z;
 const floor=(x,z,yaw)=>gearFrame({x,z,yaw},terrain).y;
 const a=flightState({x:0,z:0,yaw:0},floor(0,0,0));
 const tick=input=>stepFlight(a,input,.04,floor,()=>true);
 for(let i=0;i<85;i++){
  tick({throttle:1,roll:.4,pitch:0});
  assert.equal(a.airborne,false);
  assert.equal(a.y,floor(a.x,a.z,a.yaw));
 }
 assert.ok(a.yaw<0);
 Object.assign(a,{airborne:true,y:a.y+3,speed:32,pitch:-.25});
 for(let i=0;i<40&&a.airborne;i++)tick({throttle:0,roll:0,pitch:-1});
 assert.equal(a.airborne,false);
 assert.equal(a.y,floor(a.x,a.z,a.yaw));
});

test('A320 fits on the apron with access to the forward door',()=>{
 const pose={x:-1610,z:643,yaw:-.22};
 const paved=({x,z})=>onAirfield(world.airfield,x,z);
 for(const {x,z} of [...airbusProfile.gear,{x:17.05,z:-5},{x:-17.05,z:-5},
  {x:0,z:18.785},{x:0,z:-18.785}])assert.ok(paved(vehiclePoint(pose,x,z)));
 const bounds={w:3.95,d:37.57};
 const exit=vehicleExit(pose,bounds,13.32,paved);
 assert.ok(exit&&vehicleDistance(exit,pose,bounds)<1.8);
 assert.match(flightNumber(320,'AU'),/^AU[1-9]\d\d$/);
});

test('A320 takes off east from the taxiway junction, climbs, banks and lands',()=>{
 const [west,east]=world.airfield.surfaces[0].points;
 const yaw=Math.atan2(east.x-west.x,east.z-west.z);
 const start=vehiclePoint({...west,yaw},0,380);
 const a=flightState({...start,yaw},floor());
 const paved=pose=>airbusProfile.gear.every(({x,z})=>{
  const p=vehiclePoint(pose,x,z);
  return onAirfield(world.airfield,p.x,p.z);
 });
 const tick=(pitch,roll)=>stepFlight(a,{pitch,roll,throttle:1},.04,floor,paved,airbusProfile);
 for(let i=0;i<500&&!a.airborne;i++)tick(1,0);
 assert.ok(a.airborne&&a.speed>=135*1852/3600&&a.x<east.x);
 for(let i=0;i<200;i++)tick(1,0);
 assert.ok(a.y>floor()+80&&a.speed>78);
 for(let i=0;i<80;i++)tick(0,1);
 assert.ok(a.roll>.5&&a.yaw<yaw);
 // Use an unobstructed landing strip to check flare, touchdown and braking.
 for(let i=0;i<1100;i++)stepFlight(a,{pitch:-1,roll:0,throttle:-1},.04,floor,()=>true,airbusProfile);
 assert.equal(a.airborne,false);
 assert.equal(a.y,floor());
 assert.equal(a.roll,0);
 assert.equal(a.speed,0);
});
