import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrafficStream,trafficFrames,createJourneySelector} from '../src/streaming/traffic-stream.js';
import {createTrafficSimulation} from '../src/world/traffic.js';

const points={a:{x:0,z:0},b:{x:0,z:100}};
const ways=[{id:'road',roadType:'residential',nodes:['a','b'],segments:[{kind:'line'}]}];
const options={count:2};

function mockWorker(){
 return {
  messages:[],stopped:false,
  postMessage(data){this.messages.push(data);},
  terminate(){this.stopped=true;},
  reply(data){this.onmessage({data});}
 };
}

test('traffic stream interpolates across the yaw wrap and bounds pending work',t=>{
 const worker=mockWorker();
 const stream=createTrafficStream(points,ways,options,()=>worker);
 t.after(()=>stream.dispose());
 assert.deepEqual(stream.update(.05),[]);
 assert.equal(worker.messages[0].points,points);
 const fleet=[{id:'traffic-0',seed:7401}];
 const frame=i=>new Float64Array([i,2*i,i===0?Math.PI-.1:-Math.PI+.1,1]);
 worker.reply({fleet,frames:[0,1,2,3].map(frame)});
 const [car]=stream.update(1/60);
 assert.equal(car.x,.5);
 assert.equal(car.z,1);
 assert.ok(Math.abs(car.yaw-Math.PI)<1e-10);
 for(let i=0;i<120;i++)stream.update(1/60);
 assert.equal(car.x,3);
 assert.deepEqual(worker.messages.slice(1),[{count:2}]);
 worker.reply({frames:[4,5].map(frame)});
 assert.equal(stream.update(1/60)[0].x,3.5);
 stream.dispose();
 assert.ok(worker.stopped);
 worker.reply({fleet:[],frames:[]});
 assert.equal(stream.vehicles.length,1);
});

test('worker poses match a fixed-step traffic simulation',()=>{
 const simulation=createTrafficSimulation(points,ways,options);
 const reference=createTrafficSimulation(points,ways,options);
 assert.equal(simulation.vehicles.length,2);
 const frames=trafficFrames(simulation,4);
 for(const frame of frames){
  const poses=reference.update(1/30).flatMap(v=>[v.x,v.z,v.yaw,v.parked?0:1]);
  assert.deepEqual([...frame],poses);
 }
});

test('parked cars remain hidden until their departure pose is available',t=>{
 const worker=mockWorker(),stream=createTrafficStream(points,ways,options,()=>worker);
 t.after(()=>stream.dispose());
 worker.reply({fleet:[{id:'traffic-0',seed:1}],frames:[
  new Float64Array([0,0,0,0]),new Float64Array([100,0,0,1]),
  new Float64Array([101,0,0,1]),new Float64Array([102,0,0,1])
 ]});
 const [car]=stream.update(1/60);
 assert.equal(car.visible,false);
 stream.update(1/30);
 assert.equal(car.visible,true);
 assert.ok(car.x>=100&&car.x<=101,'the visible car does not interpolate from the parked position');
});

test('parking-enabled cars stay visible while parked and begin moving without a jump',t=>{
 const worker=mockWorker(),stream=createTrafficStream(points,ways,options,()=>worker);
 t.after(()=>stream.dispose());
 worker.reply({fleet:[{id:'traffic-0',seed:1,visibleParked:true}],frames:[
  new Float64Array([10,0,0,2]),new Float64Array([10,0,0,2]),
  new Float64Array([10.1,0,0,1]),new Float64Array([10.2,0,0,1])
 ]});
 const [car]=stream.update(1/60);
 assert.equal(car.visible,true);
 assert.equal(car.parked,true);
 stream.update(1/30);
 assert.equal(car.visible,true);
 assert.ok(car.x>=10&&car.x<=10.1);
});

test('a visitor becomes visible when it parks after starting at a hidden home',t=>{
 const worker=mockWorker(),stream=createTrafficStream(points,ways,options,()=>worker);
 t.after(()=>stream.dispose());
 worker.reply({fleet:[{id:'traffic-0',seed:1}],frames:[
  new Float64Array([10,0,0,0]),new Float64Array([10,0,0,1]),
  new Float64Array([11,0,0,2]),new Float64Array([11,0,0,2])
 ]});
 const [car]=stream.update(1/30);
 assert.equal(car.visible,true);
 stream.update(1/30);
 assert.equal(car.parked,true);
 assert.equal(car.visibleParked,true);
});

test('journey selection changes every second, preferring visible cars',()=>{
 const select=createJourneySelector(),vehicles=[{id:'a'},{id:'b'},{id:'c'}];
 assert.equal(select.update(vehicles,0,vehicles.slice(0,2)),'a');
 assert.equal(select.update(vehicles,999,[vehicles[1]]),'a');
 assert.equal(select.update(vehicles,1000,vehicles.slice(0,2)),'b');
 assert.equal(select.update(vehicles,1999,vehicles),'b');
 assert.equal(select.update(vehicles,2000,vehicles.slice(0,2)),'a');
 assert.equal(select.update([vehicles[2]],2100,[vehicles[2]]),null);
 assert.equal(select.update([vehicles[2]],3000,[vehicles[2]]),'c');
 assert.equal(select.update([],3100),null);
});

test('worker route responses are scoped to the currently selected car',t=>{
 const worker=mockWorker(),stream=createTrafficStream(points,ways,options,()=>worker);
 t.after(()=>stream.dispose());
 const frames=[0,1,2,3].map(i=>new Float64Array([i,0,0,1]));
 worker.reply({fleet:[{id:'a',seed:1}],frames});
 stream.select('a');
 for(let i=0;i<10;i++)stream.update(1/30);
 assert.equal(worker.messages.at(-1).routeId,'a');
 stream.select('b');
 worker.reply({routeId:'a',route:{id:'a',red:[],green:[]},frames});
 assert.equal(stream.route,null);
 for(let i=0;i<10;i++)stream.update(1/30);
 assert.equal(worker.messages.at(-1).routeId,'b');
 const route={id:'b',red:[],green:[]};
 worker.reply({routeId:'b',route,frames});
 assert.equal(stream.route,route);
});

test('traffic falls back locally on startup failure or a lost worker',()=>{
 const worker=mockWorker();
 const stream=createTrafficStream(points,ways,options,()=>worker);
 worker.onerror();
 assert.ok(worker.stopped);
 assert.equal(stream.threaded,false);
 const unavailable=createTrafficStream(points,ways,options,()=>{throw Error('blocked');});
 assert.equal(unavailable.threaded,false);
 assert.equal(stream.vehicles.length,2);
 assert.deepEqual(stream.update(.02),unavailable.update(.02));
});
