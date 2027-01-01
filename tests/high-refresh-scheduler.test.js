import test from 'node:test';
import assert from 'node:assert/strict';
import {createFrameScheduler,measureFrameTime} from '../src/streaming/scheduler.js';

test('high refresh displays use their measured frame interval and a smaller work budget',async()=>{
 let time=0;
 const frame=await measureFrameTime(20,callback=>{time+=1000/144;callback(time);});
 assert.ok(Math.abs(frame-1000/144)<.001);
 let clock=0;
 const scheduler=createFrameScheduler([{step(){clock++;return true;}}],{frame,now:()=>clock});
 for(let i=0;i<10;i++)scheduler.run(frame);
 assert.ok(scheduler.budget<=frame/2);
 scheduler.frame=1000/240;
 assert.ok(scheduler.budget<=1000/480);
});
