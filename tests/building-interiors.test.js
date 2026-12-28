import test from 'node:test';
import assert from 'node:assert/strict';
import {housePlans,buildHousePlan} from '../src/world/house-plans.js';
import {commercialPlans,buildCommercialPlan} from '../src/world/commercial-plans.js';
import {buildingBlocked} from '../src/world/plan-geometry.js';
import {windowOpening,exteriorWallPanels} from '../src/world/building-windows.js';
import {roomCeiling,roomLights,ceilingLightItem,interiorLightLayout,interiorLightSources,selectInteriorLights} from '../src/world/interior-lighting.js';
import {interiorItemKey,captureInteriorItem} from '../src/world/interior-items.js';
import {industrialExterior} from '../src/assets/buildings/factory.js';
import {buildingInteriorState,interiorOwners} from '../src/world/interior-streaming.js';

test('interior lifetimes follow the floor attachment of the entire stack in any load order',()=>{
 const hall={id:'hall'},house={id:'house'};
 const pallet={id:'pallet',supportId:hall.id,floorLevel:0};
 const crate={id:'crate',supportId:pallet.id},barrel={id:'barrel',supportId:crate.id};
 const other={id:'other',supportId:house.id,floorLevel:1};
 const records=[barrel,other,crate,pallet,hall,house];
 const owners=()=>interiorOwners(new Map(records.map(r=>[r.id,r])));
 const stack=()=>[pallet,crate,barrel].map(r=>owners().get(r.id));
 assert.deepEqual(stack(),['hall','hall','hall']);
 assert.equal(owners().get(other.id),'house');
 records.reverse();
 pallet.supportId=house.id;pallet.floorLevel=1;
 assert.deepEqual(stack(),['house','house','house']);
 delete pallet.supportId;delete pallet.floorLevel;
 assert.deepEqual(stack(),[undefined,undefined,undefined]);
 assert.equal(owners().get(other.id),'house');
});

const plans=[
 ...housePlans.map(p=>buildHousePlan(0,p.id)),
 ...commercialPlans.map(p=>buildCommercialPlan(p.kind,0,p.id))
];
const contains=(b,p)=>Math.abs(p.x-b.x)<b.w/2+1e-6&&Math.abs(p.y-b.y)<b.h/2+1e-6&&Math.abs(p.z-b.z)<b.d/2+1e-6;

test('building interiors preload beyond the window blend and retain a separate unloading margin',()=>{
 for(const [w,d] of [[8,9],[34,22]]){
  const radius=Math.hypot(w,d)/2;
  assert.equal(buildingInteriorState(radius+43,w,d,0,1).load,true);
  assert.equal(buildingInteriorState(radius+45,w,d,0,1).load,false);
  assert.equal(buildingInteriorState(radius+45,w,d,0,1).retain,true);
  assert.equal(buildingInteriorState(radius+53,w,d,0,1).retain,false);
  assert.equal(buildingInteriorState(radius+36,w,d,0,1).visibility,0);
  assert.equal(buildingInteriorState(radius+24,w,d,0,1).visibility,1);
  assert.equal(buildingInteriorState(radius+12,w,d,0,1).visibility,1);
 }
});

test('stopping within the approach band completes the fade instead of leaving ghosted furniture',()=>{
 for(const [w,d] of [[8,9],[34,22],[4.1,12]]){
  const radius=Math.hypot(w,d)/2;
  for(const edge of [12,24,35.9]){
   let visibility=0;
   for(let frame=0;frame<60;frame++)visibility=buildingInteriorState(radius+edge,w,d,visibility,1/60).visibility;
   assert.equal(visibility,1);
   assert.equal(buildingInteriorState(radius+edge,w,d,visibility,0).visibility,1);
  }
  assert.equal(buildingInteriorState(radius+40,w,d,0,1).visibility,0);
  assert.equal(buildingInteriorState(radius+40,w,d,1,1).visibility,1);
  assert.equal(buildingInteriorState(radius+45,w,d,1,1).visibility,0);
 }
});

test('overflights measure distance to the roof as well as the footprint',()=>{
 const state=(distance,aboveRoof,previous=0,dt=1)=>buildingInteriorState(distance,6,8,previous,dt,true,aboveRoof);
 assert.equal(state(0,70).load,false);
 assert.equal(state(0,70).retain,false);
 assert.equal(state(0,12).load,false);
 assert.equal(state(0,10).load,true);
 assert.equal(state(0,10).visibility,0);
 assert.equal(state(0,8).visibility,1);
 assert.equal(state(35,9).load,false);
 assert.equal(state(35,-8).visibility,1);
 const retreat=state(0,70,1,.3);
 assert.equal(retreat.visibility,.5);
 assert.equal(retreat.retain,true);
 assert.equal(state(0,70,retreat.visibility,.3).retain,false);
});

test('interior blends are frame-rate independent, reversible and finish before unloading',()=>{
 for(const fps of [30,60,120]){
  let visibility=0;
  for(let i=0;i<fps;i++)visibility=buildingInteriorState(15,8,9,visibility,1/fps).visibility;
  assert.equal(visibility,1);
  const retreat=buildingInteriorState(100,8,9,visibility,.2);
  assert.ok(retreat.visibility>0&&retreat.visibility<1);
  assert.equal(retreat.retain,true);
  const returnTrip=buildingInteriorState(15,8,9,retreat.visibility,.1);
  assert.ok(returnTrip.visibility>retreat.visibility&&returnTrip.visibility<1);
  for(let i=0;i<fps;i++)visibility=buildingInteriorState(100,8,9,visibility,1/fps).visibility;
  assert.equal(visibility,0);
  assert.equal(buildingInteriorState(100,8,9,visibility,0).retain,false);
 }
});

test('asynchronous interiors keep their windows opaque until ready, then fade in normally',()=>{
 for(const [w,d] of [[4.1,12],[5.35,18],[6.45,24]]){
  const pending=buildingInteriorState(0,w,d,0,1,false);
  assert.equal(pending.visibility,0);
  assert.equal(pending.load,true);
  assert.equal(pending.retain,true);
  const ready=buildingInteriorState(0,w,d,pending.visibility,.1,true);
  assert.ok(ready.visibility>0&&ready.visibility<1);
  const retreat=buildingInteriorState(100,w,d,ready.visibility,.6,true);
  assert.equal(retreat.visibility,0);
  assert.equal(retreat.retain,false);
 }
});

test('lighting sources include every room and floor without requiring an observer inside',()=>{
 for(const plan of plans){
  const sources=interiorLightSources(plan);
  assert.equal(sources.windows.length,plan.windows.length);
  assert.equal(sources.lamps.length,plan.rooms.reduce((n,room)=>n+roomLights(plan,room).length,0));
  for(const room of plan.rooms)for(const fixture of roomLights(plan,room))
   assert.ok(sources.lamps.some(p=>p.x===fixture.x&&p.y===fixture.y&&p.z===fixture.z&&p.ceiling===roomCeiling(plan,room)&&
    p.itemKey===interiorItemKey(ceilingLightItem(plan,room,fixture))));
 }
});

test('a captured ceiling fixture retains its original light source height',()=>{
 for(const plan of plans)for(const room of plan.rooms){
  const p=roomLights(plan,room)[0],item=ceilingLightItem(plan,room,p);
  const captured=captureInteriorItem(item.boxes,item.level,plan.rise);
  const floor=item.level*plan.rise+(item.level?0:.004);
  assert.ok(Math.abs(floor+captured.interiorElevation+item.light.offsetY-p.y)<1e-9);
 }
});

test('visible interior lights have a fixed budget and stable selection across small movements',()=>{
 const sources=Array.from({length:10},(_,i)=>({distance:10+i,visibility:1}));
 sources[0].visibility=0;sources[9].distance=70;
 const first=selectInteriorLights(sources,new Set(),6);
 assert.deepEqual(first,sources.slice(1,7));
 sources[7].distance=15.5;
 assert.deepEqual(selectInteriorLights(sources,new Set(first),6),first);
 sources[7].distance=12;
 assert.ok(selectInteriorLights(sources,new Set(first),6).includes(sources[7]));
 assert.equal(selectInteriorLights(sources,new Set(),2).length,2);
 assert.ok(sources[0].visibility===0,'selection does not mutate the source list');
});

test('all building windows have visual openings, retain lintels and remain solid for walking',()=>{
 for(const plan of plans){
  const before=JSON.stringify(plan);
  const panels=plan.walls.filter(b=>b.outer).flatMap(b=>exteriorWallPanels(plan,b,b.level*plan.rise,(b.level+1)*plan.rise));
  assert.ok(panels.every(p=>p.w>0&&p.h>0&&p.d>0));
  for(const window of plan.windows){
   const opening=windowOpening(plan,window),label=`${plan.id}/${window.side}/${window.level}`;
   for(const offset of [-.35,0,.35]){
    const p={...opening,x:opening.x+(opening.side?0:offset*opening.width),z:opening.z+(opening.side?offset*opening.width:0)};
    assert.ok(!panels.some(b=>contains(b,p)),`window is not covered: ${label}`);
   }
   assert.ok(panels.some(b=>contains(b,{...opening,y:opening.y+opening.height/2+.05})),`lintel remains: ${label}`);
   assert.ok(buildingBlocked(plan,opening.x,opening.z,window.level*plan.rise),`window collision remains: ${label}`);
  }
  assert.equal(JSON.stringify(plan),before);
 }
});

test('window subtraction preserves wall area outside multiple openings and an entrance',()=>{
 const plan=buildHousePlan(0,'family'),front=plan.walls.filter(b=>b.outer&&b.level===0&&b.z===plan.d/2);
 const panels=front.flatMap(b=>exteriorWallPanels(plan,b,0,plan.rise));
 const wallArea=front.reduce((sum,b)=>sum+b.w*plan.rise,0);
 const windowArea=plan.windows.filter(p=>p.level===0&&p.side==='front').reduce((sum,p)=>{const o=windowOpening(plan,p);return sum+o.width*o.height;},0);
 assert.ok(Math.abs(panels.reduce((sum,p)=>sum+p.w*p.h,0)-(wallArea-windowArea))<1e-8);
 assert.ok(!panels.some(b=>contains(b,{x:0,y:1,z:plan.d/2})),'entrance remains open');
});

test('industrial facade ribs stop at staff windows instead of crossing the glazing',()=>{
 const plan=buildCommercialPlan('factory',0,'packing'),ribs=[];
 industrialExterior((x,y,z,w,h,d)=>{if(w===.07&&d<=.055)ribs.push({x,y,z,w,h,d});},plan,0);
 assert.ok(ribs.length>0);
 for(const p of plan.windows.filter(p=>['left','right'].includes(p.side))){
  const o=windowOpening(plan,p);
  for(const rib of ribs.filter(b=>Math.sign(b.x)===o.sign)){
   const overlaps=Math.abs(rib.z-o.z)<(rib.d+o.width)/2-1e-6&&Math.abs(rib.y-o.y)<(rib.h+o.height)/2-1e-6;
   assert.ok(!overlaps,'a facade rib crosses a window');
  }
 }
});

test('indoor light selection stays in the current room and floor and uses at most two fixtures',()=>{
 for(const plan of plans)for(const room of plan.rooms){
  const point={x:room.x,z:room.z,y:room.level*plan.rise+1.65},layout=interiorLightLayout(plan,point),fixtures=roomLights(plan,room);
  assert.ok(layout.lamps.length>=1&&layout.lamps.length<=2);
  for(const p of layout.lamps){
   assert.ok(fixtures.some(f=>f.x===p.x&&f.y===p.y&&f.z===p.z));
   assert.ok(p.y>room.level*plan.rise&&p.y<(room.level+1)*plan.rise);
  }
  if(layout.window)assert.ok(Math.abs(layout.window.x)<=plan.w/2&&Math.abs(layout.window.z)<=plan.d/2);
  assert.equal(layout.ceiling,roomCeiling(plan,room));
 }
 assert.deepEqual(interiorLightLayout(plans[0],{x:1000,y:1.65,z:1000}),{lamps:[],window:null});
 assert.deepEqual(interiorLightLayout(plans[0],{x:0,y:100,z:0}),{lamps:[],window:null});
});
