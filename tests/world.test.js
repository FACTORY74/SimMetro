import test from 'node:test';import assert from 'node:assert/strict';import {height,desiredTiles,localPosition,foundation,onFoundation,surfaceFrame,accessStepProfile} from '../src/world/world.js';
test('deterministic terrain, including negative and large coordinates',()=>{for(let x of [-1e9,-64,0,64,1e9])assert.equal(height(x,123),height(x,123));assert.equal(height(0,0),0);});
test('quadtree tiles do not overlap and cover nine roots at both LOD limits',()=>{for(let detail of [.9,1.65])for(let [x,z] of [[0,0],[-123,711],[1e9,-1e9]]){let a=desiredTiles(x,z,detail);assert.equal(a.reduce((s,t)=>s+t.size**2,0),9*512**2);for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){let p=a[i],q=a[j];assert.ok(p.x+p.size<=q.x||q.x+q.size<=p.x||p.z+p.size<=q.z||q.z+q.size<=p.z);}}});
test('subtract before GPU conversion',()=>assert.deepEqual(localPosition(1e9+.25,2,-1e9+.5,{x:1e9,y:0,z:-1e9}),[.25,2,.5]));
test('foundations clear flat and sloping terrain across rotated footprints',()=>{assert.deepEqual(foundation(0,0,0,6,8,()=>0),{top:.25,depth:.5});let surface=(x,z)=>2*x+z,base=foundation(10,20,Math.PI/2,4,8,surface);assert.ok(Math.abs(base.top-50.25)<1e-10);assert.ok(Math.abs(base.top-base.depth-29.75)<1e-10);});
test('foundation support follows house rotation',()=>{let r={x:10,z:20,yaw:Math.PI/2};assert.equal(onFoundation(13,20,r,4,8),true);assert.equal(onFoundation(10,23,r,4,8),false);});
test('surface frame follows terrain gradient while retaining vehicle heading',()=>{
 let frame=surfaceFrame(4,7,0,2,4,(x,z)=>.2*x+.1*z);
 assert.ok(Math.abs(frame.y-1.5)<1e-12);
 assert.ok(frame.xAxis[1]>.19&&frame.zAxis[1]>.09);
 assert.ok(frame.yAxis[1]>.97);
 for(let axis of [frame.xAxis,frame.yAxis,frame.zAxis])assert.ok(Math.abs(Math.hypot(...axis)-1)<1e-12);
 let dot=(a,b)=>a.reduce((sum,n,i)=>sum+n*b[i],0);
 assert.ok(Math.abs(dot(frame.xAxis,frame.yAxis))<1e-12&&Math.abs(dot(frame.yAxis,frame.zAxis))<1e-12);
});
test('house access steps descend continuously to sloping ground',()=>{let steps=accessStepProfile(1.8,6);assert.equal(steps.length,6);assert.equal(steps.at(-1).top,-1.8);assert.ok(steps.every((s,i)=>s.height>=.12&&(!i||s.top<steps[i-1].top)));});
