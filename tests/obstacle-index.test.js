import test from 'node:test';
import assert from 'node:assert/strict';
import {createObstacleIndex} from '../src/world/obstacle-index.js';

test('a query returns only objects that can reach the point, and follows changes',()=>{
 const wall={r:{x:5,z:5},colliders:[{x:0,z:0,w:2,d:2}]},far={r:{x:500,z:5},colliders:[{x:0,z:0,w:2,d:2}]};
 const hall={r:{x:-30,z:0},w:60,d:10,foundation:true,colliders:[]},decal={r:{x:5,z:5},colliders:[]};
 const entities=[wall,far,hall,decal],index=createObstacleIndex(()=>entities);
 assert.deepEqual(index.near(5,5),[wall,hall]);
 assert.deepEqual(index.near(500,5),[far]);
 far.r.x=6;
 index.update(1);
 assert.deepEqual(index.near(5,5),[wall,far,hall]);
});
