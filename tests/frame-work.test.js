import test from 'node:test';
import assert from 'node:assert/strict';
import './three-loader.js';

const {createFrameScheduler}=await import('../src/streaming/scheduler.js');
const {buildPriority}=await import('../src/streaming/priority.js');

test('the scheduler fills its time budget, shrinks it after a missed frame and always progresses',()=>{
 let clock=0,left=100,cost=1;
 const scheduler=createFrameScheduler([{step(){if(!left)return false;left--;clock+=cost;return true;}}],{now:()=>clock,frame:16});
 assert.equal(scheduler.run(16),5);
 assert.equal(scheduler.run(50),3);
 scheduler.run(50);scheduler.run(50);
 assert.equal(scheduler.budget,1);
 cost=40;
 assert.equal(scheduler.run(50),1);
 cost=0;
 assert.equal(scheduler.run(16),24);
});

test('models ahead of the viewer and large buildings are built first',()=>{
 const viewer={x:0,z:0},ahead=buildPriority(0,-100,viewer,0),behind=buildPriority(0,100,viewer,0);
 assert.ok(ahead<behind);
 assert.ok(buildPriority(0,-100,viewer,0,true)<ahead);
});
