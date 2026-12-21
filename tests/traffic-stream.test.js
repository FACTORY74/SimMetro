import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrafficStream,trafficFrames} from '../src/streaming/traffic-stream.js';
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
 const frame=i=>new Float64Array([i,2*i,i===0?Math.PI-.1:-Math.PI+.1]);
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
  const poses=reference.update(1/30).flatMap(v=>[v.x,v.z,v.yaw]);
  assert.deepEqual([...frame],poses);
 }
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
