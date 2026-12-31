import test from 'node:test';
import assert from 'node:assert/strict';
import {profiles,resolveQuality,wetnessAfter} from '../src/rendering/quality.js';
import {wearPixels} from '../src/rendering/surface-wear.js';
import {wheelMotion} from '../src/assets/vehicles/wheel-motion.js';

test('graphics automatic defaults and increasing preset budgets',()=>{
 assert.equal(resolveQuality('auto',true),'low');
 assert.equal(resolveQuality('invalid',false),'high');
 assert.equal(resolveQuality('ultra',true),'ultra');
 for(const key of ['ratio','grass','shadow','span','ao']){
  const values=Object.values(profiles).map(p=>p[key]);
  assert.deepEqual(values,[...values].sort((a,b)=>a-b));
 }
});

test('wet surfaces respond consistently across frame rates and dry gradually',()=>{
 let wet=0;
 for(let i=0;i<600;i++)wet=wetnessAfter(wet,1,1/60);
 assert.ok(Math.abs(wet-wetnessAfter(0,1,10))<1e-10);
 assert.ok(wet>.9&&wet<1);
 assert.ok(wetnessAfter(wet,0,10)>.7);
 assert.ok(wetnessAfter(wet,0,300)<.01);
});

test('shared finish texture is repeatable and has four distinct channels',()=>{
 const data=wearPixels(64);
 assert.deepEqual(data,wearPixels(64));
 assert.equal(data.length,64*64*4);
 for(let j=0;j<4;j++)assert.ok(new Set(data.filter((_,i)=>i%4===j)).size>30);
});

test('suspension follows the road plane and resets to the original axle height',()=>{
 const wheels=[-1,1].map(x=>({position:{x,y:.4,z:1},rotation:{}}));
 const driver=wheelMotion(wheels,.4,1);
 const frame={xAxis:[1,0,0],zAxis:[0,0,1],y:10};
 driver.suspension(frame,0,0,x=>10+x);
 assert.ok(Math.abs(wheels[0].position.y-.315)<1e-8);
 assert.ok(Math.abs(wheels[1].position.y-.485)<1e-8);
 driver.suspension(frame,0,0,()=>10);
 assert.ok(wheels.every(w=>w.position.y===.4));
});

test('roof and gable triangles carry non-degenerate texture coordinates',async()=>{
 const {hooks}=await import('./three-loader.js');
 const ctx=new Proxy({},{get:()=>()=>ctx});
 const previous=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>ctx})};
 try{
  const {house}=await import('../src/assets/buildings/house.js');
  for(const id of ['bungalow','terrace','family']){
   const {group}=house(2,id);
   const mesh=group.children.find(child=>Array.isArray(child.material));
   const {index,attributes:{uv}}=mesh.geometry;
   for(let i=0;i<index.count;i+=3){
    const [a,b,c]=index.array.subarray(i,i+3);
    const det=(uv.getX(b)-uv.getX(a))*(uv.getY(c)-uv.getY(a))-
     (uv.getX(c)-uv.getX(a))*(uv.getY(b)-uv.getY(a));
    assert.ok(Math.abs(det)>1e-6,id+' face '+i/3);
   }
  }
 }finally{
  hooks.deregister();
  if(previous===undefined)delete globalThis.document;else globalThis.document=previous;
 }
});
