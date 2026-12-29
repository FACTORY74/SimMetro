import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrafficStream,trafficFrames,createJourneySelector} from '../src/streaming/traffic-stream.js';
import {createTrafficSimulation} from '../src/world/traffic.js';
import {trafficDebugTrace} from '../src/world/traffic-trace.js';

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

test('worker sends light truck and van types through the traffic stream',async t=>{
 const previous=globalThis.self,messages=[];
 globalThis.self={postMessage:message=>messages.push(message)};
 try{
  await import('../src/streaming/traffic-worker.js');
  globalThis.self.onmessage({data:{points,ways,options:{count:4,lightTrucks:4,vans:3},count:4}});
 }finally{
  if(previous===undefined)delete globalThis.self;else globalThis.self=previous;
 }
 const truck=messages[0].fleet.find(vehicle=>vehicle.kind==='light-truck');
 const van=messages[0].fleet.find(vehicle=>vehicle.kind==='van');
 assert.ok(truck);
 assert.ok(van);
 const worker=mockWorker(),stream=createTrafficStream(points,ways,{count:4,lightTrucks:4,vans:3},()=>worker);
 t.after(()=>stream.dispose());
 worker.reply(messages[0]);
 assert.equal(stream.update(1/60).find(vehicle=>vehicle.id===truck.id).kind,'light-truck');
 assert.equal(stream.vehicles.find(vehicle=>vehicle.id===van.id).kind,'van');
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
 worker.reply({routeId:'a',route:{id:'a',red:[],green:[]},debug:{id:'a'},frames});
 assert.equal(stream.route,null);
 assert.equal(stream.debug,null);
 for(let i=0;i<10;i++)stream.update(1/30);
 assert.equal(worker.messages.at(-1).routeId,'b');
 const route={id:'b',red:[],green:[]};
 const debug={id:'b',tracks:[],occupied:[]};
 worker.reply({routeId:'b',route,debug,frames});
 assert.equal(stream.route,route);
 assert.equal(stream.debug,debug);
 stream.select(null);
 assert.equal(stream.debug,null);
});

test('traffic diagnostics report nearby tracks, occupied bodies and the selected car blocker',()=>{
 const sim=createTrafficSimulation(points,ways,{count:0}),edge=sim.graph.edges[0];
 const selected={id:'selected',edge,along:10,x:1,z:50,yaw:0,speed:0,stopReason:'queue',blockedBy:'other'};
 const other={id:'other',edge,x:1,z:60,yaw:0,speed:0};
 sim.vehicles.push(selected,other,{id:'hidden',edge,x:1,z:55,yaw:0,parked:true});
 const debug=trafficDebugTrace(sim,selected);
 assert.equal(debug.reason,'queue');
 assert.equal(debug.blockedBy,'other');
 assert.equal(debug.track,edge.id);
 assert.equal(debug.priority,'unmarked');
 assert.equal(debug.lineDistance,edge.length-17);
 assert.equal(debug.next,null);
 assert.equal(debug.tracks.length,6,'both tracks include direction arrows');
 assert.equal(debug.occupied.length,2,'hidden parked cars do not occupy a visible body');
 assert.equal(trafficDebugTrace(sim,undefined),null);
});

test('traffic diagnostics identify give-way state and the intended exit',()=>{
 const pts={a:{x:-50,z:0},j:{x:0,z:0},b:{x:50,z:0},c:{x:0,z:50}};
 const roads=[
  {id:'main',roadType:'distributor',nodes:['a','j','b'],segments:[{kind:'line'},{kind:'line'}]},
  {id:'minor',roadType:'service',nodes:['j','c'],segments:[{kind:'line'}]}
 ];
 const sim=createTrafficSimulation(pts,roads,{count:0}),edge=(a,b)=>sim.graph.edges.find(item=>item.from===a&&item.to===b);
 const minor={id:'minor',edge:edge('c','j'),next:edge('j','a'),along:40,x:0,z:10,yaw:0,speed:0,maxSpeed:7,stopReason:'give-way',blockedBy:'main'};
 sim.vehicles.push(minor);
 const debug=trafficDebugTrace(sim,minor);
 assert.equal(debug.priority,'give way');
 assert.equal(debug.next,minor.next.id);
 assert.equal(debug.reason,'give-way');
 assert.equal(debug.blockedBy,'main');
 assert.equal(debug.lineDistance,Math.max(0,minor.edge.length-sim.priorityStopDistance(minor.edge)-minor.along));
 minor.parked=true;
 assert.equal(trafficDebugTrace(sim,minor).priority,'parked');
 assert.equal(trafficDebugTrace(sim,minor).lineDistance,null);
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
