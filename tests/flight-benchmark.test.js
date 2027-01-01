import test from 'node:test';
import assert from 'node:assert/strict';
import {createFlightBenchmark,flightRoute} from '../src/debug/flight-benchmark.js';
import {alderney,project} from '../src/world/alderney.js';

test('the town route crosses Victoria Street above the terrain',()=>{
 const town=project(49.7143278,-2.205176);
 assert.ok(flightRoute.start.x>town.x&&flightRoute.waypoints.at(-1)<town.x);
 assert.ok(Math.abs(flightRoute.start.z-town.z)<10);
 for(let x=flightRoute.start.x;x>=flightRoute.waypoints.at(-1);x-=25){
  assert.ok(flightRoute.start.y-alderney.height(x,flightRoute.start.z)>30);
 }
});

test('the benchmark waits for streaming and reports the 100 FPS frame budget',()=>{
 const route={name:'test',start:{x:0,y:120,z:-25},waypoints:[-2],yaw:1,pitch:-.2,speed:1};
 const benchmark=createFlightBenchmark(route);
 assert.deepEqual(benchmark.step(0,1),route.start);
 benchmark.step(1000,0);
 benchmark.step(1999,0);
 assert.equal(benchmark.phase,'load');
 benchmark.step(2000,0);
 assert.equal(benchmark.phase,'fly');
 assert.equal(benchmark.pitch,-.2);
 benchmark.step(2008,1);
 benchmark.step(2020,1);
 benchmark.step(4000,1,()=>({models:17,drawCalls:43}));
 assert.equal(benchmark.phase,'arrive');
 benchmark.step(5000,0);
 benchmark.step(6000,0);
 const report=benchmark.report;
 assert.equal(report.route,'test');
 assert.equal(report.loadTimedOut,false);
 assert.deepEqual(report.waypoints,[{x:-2,pending:1,models:17,drawCalls:43}]);
 assert.equal(report.fullDetailSeconds,1);
 assert.equal(report.flight.frames,3);
 assert.equal(report.flight.over10,2);
 assert.equal(report.flight.over16_7,1);
 assert.equal(report.flight.over50,1);
});

test('streaming timeouts are identified instead of reported as settled',()=>{
 const route={name:'test',start:{x:0,y:0,z:0},waypoints:[-1],yaw:0,pitch:0,speed:1};
 const benchmark=createFlightBenchmark(route);
 benchmark.step(0,1);
 benchmark.step(120001,1);
 assert.equal(benchmark.phase,'fly');
 benchmark.step(121001,1);
 benchmark.step(241002,1);
 assert.equal(benchmark.report.loadTimedOut,true);
 assert.equal(benchmark.report.fullDetailSeconds,null);
});
