import test from 'node:test';
import assert from 'node:assert/strict';
import {passage,airPoint,passageOpacity,trailLifetime,trailMayBeVisible,SKY_EFFECT_RADIUS} from '../src/world/air-traffic.js';
import {airbusProfile} from '../src/world/aircraft.js';
import {vehiclePoint} from '../src/world/driving.js';

const still={windX:0,windZ:0};

test('contrail updates stop outside their visible range without losing a nearby trail behind a distant plane',()=>{
 const flight={x:0,z:0,dx:1,dz:0,altitude:1500,time:80};
 const nearTrail=airPoint(flight,30,0,still);
 assert.equal(trailMayBeVisible(flight,nearTrail,still),true);
 assert.equal(trailMayBeVisible(flight,{x:nearTrail.x,y:nearTrail.y+SKY_EFFECT_RADIUS+1000,z:nearTrail.z},still),false);
 assert.equal(trailMayBeVisible({...flight,time:-90},nearTrail,still),false);
 assert.equal(trailMayBeVisible({...flight,time:150},nearTrail,still),false);
 assert.equal(trailMayBeVisible({...flight,time:98},airPoint({...flight,time:98},30,0,still),still),true);
});

test('Alderney has one or two overflights with no gap between passes',()=>{
 const counts=new Set();
 for(let t=0;t<3600;t+=.5){
  const flights=[passage(t,0),passage(t,1)];
  counts.add(flights.filter(f=>passageOpacity(f.time)>0).length);
  assert.ok(flights.some(f=>passageOpacity(f.time)===1));
  assert.ok(flights[0].altitude>=1400&&flights[1].altitude<=2100);
  assert.ok(flights[1].altitude-flights[0].altitude>=300);
  for(const f of flights)assert.ok(Math.hypot(f.x,f.z)<=800);
 }
 assert.deepEqual(counts,new Set([1,2]));
});

test('twin trails follow the exhaust positions and advect independently of the aircraft',()=>{
 for(const slot of [0,1]){
  const seconds=slot*124,flight=passage(seconds,slot),wind={windX:3,windZ:-2};
  const plane=airPoint(flight,0,0,still);
  const {exhaust}=airbusProfile;
  for(const side of [-1,1]){
   const p=airPoint(flight,0,side,wind);
   const nozzle=vehiclePoint({...plane,yaw:flight.yaw},side*exhaust.x,exhaust.z);
   assert.ok(Math.hypot(p.x-nozzle.x,p.z-nozzle.z)<1e-8);
   assert.equal(p.y,plane.y+exhaust.y);
   const older=airPoint(passage(seconds+30,slot),30,side,wind);
   assert.ok(Math.abs(older.x-p.x-90)<4);
   assert.ok(Math.abs(older.z-p.z+60)<4);
   assert.ok(older.opacity<p.opacity&&older.opacity>0);
  }
 }
});

test('vapour persists after departure and vanishes before the slot is reused',()=>{
 assert.equal(trailLifetime,60);
 const flight=passage(98-passage(0,0).time,0);
 assert.equal(passageOpacity(flight.time),0);
 assert.ok(airPoint(flight,30,1,still).opacity>0);
 assert.equal(airPoint(flight,60,1,still).opacity,0);
 for(let t=1;t<600;t++){
  if(passage(t,0).id===passage(t-1,0).id)continue;
  for(let age=0;age<=60;age++){
   assert.equal(airPoint(passage(t-1,0),age,1,still).opacity,0);
   assert.equal(airPoint(passage(t,0),age,1,still).opacity,0);
  }
 }
});
