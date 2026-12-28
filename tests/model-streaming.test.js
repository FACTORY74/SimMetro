import test from 'node:test';
import assert from 'node:assert/strict';
import {createModelQueue} from '../src/streaming/models.js';

function fixture(){
 const built=[],released=[];
 const queue=createModelQueue({release:model=>released.push(model.id)});
 const request=(id,priority)=>queue.request(id,priority,()=>{built.push(id);return {id};});
 return {queue,request,built,released};
}

test('a frame only requests models, and each step builds the most urgent one',()=>{
 const {queue,request,built}=fixture();
 queue.begin();
 request('distant',300);request('middle',100);request('near',10);
 queue.finish();
 assert.deepEqual(built,[]);
 queue.step();
 assert.deepEqual(built,['near']);
 queue.begin();
 assert.equal(request('near',12).id,'near');
 assert.equal(request('middle',80),null);
 assert.equal(request('distant',50),null);
 queue.finish();
 queue.step();
 assert.deepEqual(built,['near','distant']);
 queue.step();
 assert.equal(queue.step(),false);
 assert.deepEqual(built,['near','distant','middle']);
});

test('unneeded work is cancelled and an unmounted result is released once',()=>{
 const {queue,request,released}=fixture();
 queue.begin();request('boat',100);request('tree',10);queue.finish();
 queue.step();
 queue.begin();queue.finish();
 assert.equal(queue.pending,0);
 assert.equal(queue.step(),false);
 queue.begin();queue.finish();
 assert.deepEqual(released,['tree']);
});
