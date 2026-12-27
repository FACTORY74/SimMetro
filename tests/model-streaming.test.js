import test from 'node:test';
import assert from 'node:assert/strict';
import {createModelQueue} from '../src/streaming/models.js';

function fixture(prepare){
 const callbacks=[],built=[],released=[];
 let clock=0;
 const queue=createModelQueue({
  prepare,now:()=>clock,scheduleWork:work=>callbacks.push(work),release:model=>released.push(model.id)
 });
 const request=(id,distance,cost=0)=>queue.request(id,distance,()=>{
  clock+=cost;built.push(id);return {id};
 });
 function idle(ms=10,wait=0){
  clock+=wait;
  assert.equal(callbacks.length,1);
  callbacks.shift()({timeRemaining:()=>ms,didTimeout:false});
 }
 return {queue,request,idle,built,released};
}

test('a flight frame only requests models, and idle time goes to the nearest first',()=>{
 const {queue,request,idle,built}=fixture();
 queue.begin();
 request('distant',300);request('middle',100);request('near',10);
 queue.finish();
 assert.deepEqual(built,[]);
 idle();
 assert.deepEqual(built,['near']);
 queue.begin();
 assert.equal(request('near',12).id,'near');
 assert.equal(request('middle',80),null);
 assert.equal(request('distant',90),null);
 queue.finish();
 idle();
 assert.deepEqual(built,['near','middle']);
 queue.begin();
 assert.equal(request('middle',80).id,'middle');
 assert.equal(request('distant',90),null);
 queue.finish();
 idle();
 assert.deepEqual(built,['near','middle','distant']);
});

test('unneeded work is cancelled and an unmounted result is released once',()=>{
 const {queue,request,idle,built,released}=fixture();
 queue.begin();request('boat',100);request('tree',10,3);queue.finish();
 idle();
 assert.deepEqual(built,['tree']);
 queue.begin();queue.finish();
 assert.equal(queue.pending,0);
 queue.begin();queue.finish();
 assert.deepEqual(released,['tree']);
});

test('turning before an idle callback reprioritises pending work without starving it',()=>{
 const {queue,request,idle,built}=fixture();
 queue.begin();request('a',1);request('b',2);queue.finish();
 idle(0,125);
 assert.deepEqual(built,[]);
 queue.begin();request('a',20);request('b',1);queue.finish();
 idle(0,126);
 assert.deepEqual(built,['b']);
 queue.begin();queue.finish();
 assert.equal(queue.pending,0);
});

test('only completed models mount and cancelled preparation cannot replace a new request',async()=>{
 const pending=[];
 const {queue,request,idle,released}=fixture(()=>new Promise(resolve=>pending.push(resolve)));
 queue.begin();request('boat',0);request('car',1);queue.finish();
 idle();
 queue.begin();assert.equal(request('boat',0),null);assert.equal(request('car',1),null);queue.finish();
 idle();
 queue.begin();assert.equal(request('car',1),null);queue.finish();
 assert.deepEqual(released,[]);
 pending[1]();
 await Promise.resolve();
 queue.begin();request('boat',1);assert.equal(request('car',0).id,'car');queue.finish();
 idle();
 pending[0]();
 await Promise.resolve();
 assert.deepEqual(released,['boat']);
 queue.begin();assert.equal(request('boat',1),null);queue.finish();
 pending[2]();
 await Promise.resolve();
 queue.begin();assert.equal(request('boat',1).id,'boat');queue.finish();
 assert.equal(queue.pending,0);
});
