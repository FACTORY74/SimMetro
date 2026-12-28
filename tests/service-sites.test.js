import test from 'node:test';
import assert from 'node:assert/strict';
import {sitePlan} from '../src/assets/buildings/service-plan.js';
import {serviceSites,siteSize,underSiteRoof,siteBevel,fitSiteBevel,padClearance,siteGround} from '../src/world/service-sites.js';
import {foundation} from '../src/world/world.js';
import {splitObjectChunks,mergeObjectChunks,validObjectChunk} from '../src/world/object-chunks.js';
import {grassExclusionArea} from '../src/world/features.js';
import {rectanglesOverlap,vehiclePoint} from '../src/world/driving.js';

const kinds=Object.keys(serviceSites);
test('service sites survive chunk storage with seed and rotated grass footprint',()=>{
 const records=kinds.map((kind,seed)=>({kind,seed,id:kind,x:5,z:9,yaw:Math.PI/2}));
 const {manifest,chunks}=splitObjectChunks({records,features:[]});
 for(const [key,chunk] of chunks)assert.ok(validObjectChunk(key,chunk));
 assert.deepEqual(mergeObjectChunks(manifest,chunks).records,records);
 for(const r of records){
  const {w,d}=siteSize(r.kind,r.seed),area=grassExclusionArea(r);
  assert.ok(Math.abs(area.maxX-r.x-d/2-siteBevel(r.kind))<1e-6);
  assert.ok(Math.abs(area.maxZ-r.z-w/2-siteBevel(r.kind))<1e-6);
 }
});

function approachLanes(kind,signs){
 if(kind==='petrol-station')return [-3,3];
 if(kind==='waste-disposal')return [-1.8,3,7.8];
 return signs.filter(s=>kind==='recycling-centre'||/^(EV|BAY) /.test(s.text)).map(s=>s.x);
}

test('car and truck bay approaches rise smoothly from ground to a low pad',()=>{
 for(const kind of ['car-workshop','charging-station','petrol-station','waste-disposal','recycling-centre'])for(const seed of [0,1]){
  const r={kind,x:17,z:-6,yaw:2.3}, {w,d,signs}=sitePlan(kind,seed);
  const {top}=foundation(r.x,r.z,r.yaw,w,d,()=>3,padClearance);
  assert.equal(top,3.06);
  const {height}=fitSiteBevel(r,w,d,top,()=>3);
  for(const x of approachLanes(kind,signs)){
   for(let i=-2;i<=10;i++){
    const p=vehiclePoint(r,x,d/2+i*.1);
    const expected=top-.06*Math.max(0,Math.min(1,i/8));
    assert.ok(Math.abs(siteGround({access:height},p.x,p.z,3)-expected)<1e-8);
   }
  }
 }
 assert.equal(foundation(0,0,0,10,10,()=>3).top,3.25);
});

test('a lorry can cross the bevel and approach every tipping bay and recycling bin',()=>{
 for(const kind of ['waste-disposal','recycling-centre']){
  const {d,signs,colliders}=sitePlan(kind,0);
  const lanes=approachLanes(kind,signs);
  assert.equal(lanes.length,kind==='waste-disposal'?3:5);
  const stop=kind==='waste-disposal'?2:3.6;
  for(const x of lanes)for(let z=stop;z<=d/2+4.2;z+=.1){
   const truck={x,z,w:2.5,d:6.7,yaw:0};
   for(const b of colliders)assert.ok(!rectanglesOverlap(truck,{...b,w:b.w+.1,d:b.d+.1,yaw:0}),kind);
  }
 }
});

test('rotated bevel collision follows every rendered triangle on uneven ground',()=>{
 const r={kind:'car-workshop',x:4,z:5,yaw:-.73};
 const {positions,indices,height}=fitSiteBevel(r,16,15,4,(x,z)=>3+.03*x-.02*z);
 for(let i=0;i<indices.length;i+=3){
  const [a,b,c]=indices.slice(i,i+3).map(k=>3*k);
  const [x,y,z]=[0,1,2].map(j=>(positions[a+j]+positions[b+j]+positions[c+j])/3);
  const p=vehiclePoint(r,x,z);
  assert.ok(Math.abs(height(p.x,p.z)-(4+y))<1e-8);
 }
});

test('site variants are deterministic and obstacles fit on their pads',()=>{
 for(const kind of kinds){
  assert.notDeepEqual(sitePlan(kind,0),sitePlan(kind,1),kind);
  for(let seed=0;seed<6;seed++){
   const p=sitePlan(kind,seed);
   assert.deepEqual(p,sitePlan(kind,seed));
   assert.ok(p.parts.length&&p.signs.length&&p.colliders.length);
   for(const b of p.colliders){
    assert.ok(b.w>0&&b.d>0&&Math.abs(b.x)+b.w/2<=p.w/2&&Math.abs(b.z)+b.d/2<=p.d/2,kind);
   }
  }
 }
});

test('saloon can pull into every service bay and drive between the fuel islands',()=>{
 for(const kind of ['car-workshop','charging-station','petrol-station'])for(let seed=0;seed<3;seed++){
  const {colliders,d,signs}=sitePlan(kind,seed);
  const lanes=kind==='petrol-station'?[-3,3]:signs.filter(s=>/^(EV|BAY) /.test(s.text)).map(s=>s.x);
  assert.ok(lanes.length>=2);
  const end=kind==='car-workshop'?-2:kind==='petrol-station'?-.7:0;
  for(const x of lanes)for(let z=end;z<d/2+3;z+=.1){
   const car={x,z,w:2.1,d:4.45,yaw:0};
   for(const b of colliders)assert.ok(!rectanglesOverlap(car,{...b,w:b.w+.1,d:b.d+.1,yaw:0}),kind);
  }
 }
});

test('bus shelter follows the rotated roof and excludes the open bench variant',()=>{
 const stop={x:4,z:3,yaw:Math.PI/2},eye={x:4,z:4.5,y:6.65};
 const {roofs}=sitePlan('bus-stop',1);
 assert.ok(underSiteRoof(roofs,stop,eye,5));
 assert.ok(!underSiteRoof(roofs,stop,{...eye,x:6},5));
 assert.ok(!underSiteRoof(roofs,stop,{...eye,y:8},5));
 assert.ok(!underSiteRoof(sitePlan('bus-stop',2).roofs,stop,eye,5));
});
