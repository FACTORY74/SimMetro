import test from 'node:test';
import assert from 'node:assert/strict';
import {commercialPlans,buildCommercialPlan,commercialSize} from '../src/world/commercial-plans.js';
import {buildingBlocked,buildingFloor} from '../src/world/plan-geometry.js';
import {grassExclusionArea,pointInFeatureArea} from '../src/world/features.js';
import {validObjectRecords} from '../src/world/objects.js';
import {rng} from '../src/world/world.js';
import {windowOpening,exteriorWallPanels} from '../src/world/building-windows.js';
import {officeExterior} from '../src/assets/buildings/office.js';

function checkClearance(furniture){
 for(const [i,a] of furniture.entries())for(const b of furniture.slice(i+1)){
  assert.ok(Math.abs(a.x-b.x)>=(a.w+b.w)/2||Math.abs(a.z-b.z)>=(a.d+b.d)/2,a.type+' overlaps '+b.type);
 }
}

test('commercial seeds retain colour variants and select valid typed architectural layouts',()=>{
 for(const kind of ['office','cafe','factory','retail','warehouse']){
  const layouts=commercialPlans.filter(p=>p.kind===kind);
  for(let seed=0;seed<12;seed++){
   const r={id:'plot-building',kind,x:10,z:-10,yaw:Math.PI/2,seed};
   assert.ok(validObjectRecords([r]));
   const plan=buildCommercialPlan(kind,seed),random=rng(seed);
   const office={studio:[20,12,3.8],suites:[18,16,3.5],hub:[24,14,3.4]}[plan.id];
   assert.equal(plan.rise,kind==='office'?office[2]:{cafe:3.4,factory:7,retail:4.2,warehouse:6}[kind]);
   assert.equal(plan.variant,Math.floor(random()*3));
   if(kind==='office'){
    assert.ok(plan.w>=office[0]&&plan.w<=office[0]+10&&plan.d>=office[1]&&plan.d<=office[1]+8);
    assert.ok(plan.id==='studio'?plan.levels===1:plan.levels>=2&&plan.levels<=(plan.id==='suites'?4:3));
   }else{
    assert.equal(plan.levels,1);
    assert.deepEqual([plan.w,plan.d],{cafe:[9,8],factory:[22,20],retail:[12,10],warehouse:[24,18]}[kind]);
   }
   assert.deepEqual(commercialSize(kind,seed),{w:plan.w,d:plan.d});
   assert.deepEqual(plan,buildCommercialPlan(kind,seed,layouts[seed%layouts.length].id));
   const area=grassExclusionArea(r);
   assert.ok(pointInFeatureArea(r.x+plan.d/2+2.95,r.z,area.points));
   assert.ok(!pointInFeatureArea(r.x+plan.d/2+2.95,r.z+2,area.points));
   for(const {id} of layouts){
    const [copy]=JSON.parse(JSON.stringify([{...r,commercialPlan:id}]));
    assert.ok(validObjectRecords([copy]));
    assert.equal(buildCommercialPlan(copy.kind,copy.seed,copy.commercialPlan).id,id);
    const named=buildCommercialPlan(kind,seed,id);
    assert.deepEqual(commercialSize(kind,seed,id),{w:named.w,d:named.d});
   }
   for(const commercialPlan of [null,'missing',kind==='office'?'coffee':'hub'])
    assert.ok(!validObjectRecords([{...r,commercialPlan}]));
   assert.ok(!validObjectRecords([{...r,kind:'house',commercialPlan:plan.id}]));
  }
 }
});

test('office architecture has distinct room programmes and physically bounded upper floors and roofs',()=>{
 const plans=['studio','suites','hub'].map(id=>buildCommercialPlan('office',0,id));
 assert.ok(plans[0].rooms.length>=7);
 for(const plan of plans)assert.equal(plan.flights.length,plan.levels-1);
 assert.notDeepEqual(plans[1].rooms.map(r=>r.type),plans[2].rooms.map(r=>r.type));
 for(const plan of plans){
  const record={kind:'office',commercialPlan:plan.id,seed:0,x:0,z:0,yaw:0};
  const area=grassExclusionArea(record);
  assert.ok(pointInFeatureArea(plan.w/2-.1,0,area.points));
  assert.ok(!pointInFeatureArea(plan.w/2+.3,0,area.points));
  assert.ok(pointInFeatureArea(3,plan.d/2-.1,area.points));
  assert.ok(!pointInFeatureArea(3,plan.d/2+.3,area.points));
  assert.equal(plan.roofs.reduce((sum,r)=>sum+r.w*r.d,0),plan.w*plan.d);
  for(const roof of plan.roofs){
   const next=plan.floorBounds[roof.level+1];
   if(next)assert.ok(roof.x+roof.w/2<=next.x1||roof.x-roof.w/2>=next.x2||
    roof.z+roof.d/2<=next.z1||roof.z-roof.d/2>=next.z2,'roof must not cap an upstairs room');
  }
  if(plan.levels>1){
   const upper=plan.floorBounds[1],setback=(upper.z2+plan.d/2)/2;
   assert.equal(buildingFloor(plan,0,setback,plan.rise),-Infinity,'no invisible upper floor over the setback');
   assert.equal(buildingFloor(plan,0,setback,0),0,'ground floor still extends below the setback');
   assert.ok(buildingBlocked(plan,0,upper.z2,plan.rise),'upper facade remains solid');
  }
 }
});

function checkPlan(plan){
  const {kind,id,rooms,w,d,rise,levels,connections,furniture}=plan;
  for(let level=0;level<levels;level++){
   const floor=rooms.filter(r=>r.level===level);
   const bounds=plan.floorBounds?.[level]??{x1:-w/2,x2:w/2,z1:-d/2,z2:d/2};
   assert.ok(Math.abs(floor.reduce((a,r)=>a+r.w*r.d,0)-(bounds.x2-bounds.x1)*(bounds.z2-bounds.z1))<1e-7);
   for(const r of floor){
    assert.ok(r.x1>=bounds.x1&&r.x2<=bounds.x2&&r.z1>=bounds.z1&&r.z2<=bounds.z2&&r.w>0&&r.d>0);
    for(const b of floor)if(r!==b)assert.ok(r.x2<=b.x1||r.x1>=b.x2||r.z2<=b.z1||r.z1>=b.z2);
   }
   assert.ok(floor.some(r=>r.type==='wc'));
  }
  const required={
   office:['lobby','work','meeting','break','reception'],
   cafe:['seating','kitchen','store'],
   factory:['lobby','receiving','dispatch','office','lockers','inspection','break',id],
   retail:['sales','stock','break'],
   warehouse:['lobby','receiving','dispatch','office','storage','packing','break',id==='cross-dock'?'sorting':'picking']
  };
  for(const type of required[kind])
   assert.ok(rooms.some(r=>r.type===type));
  assert.ok(furniture.some(f=>f.type===(kind==='cafe'?'counter':kind==='retail'?'checkout':'desk')));
  for(const f of furniture){
   const r=rooms[f.room];
   assert.ok(f.x-f.w/2>=r.x1+.06&&f.x+f.w/2<=r.x2-.06&&f.z-f.d/2>=r.z1+.06&&f.z+f.d/2<=r.z2-.06,f.type);
  }
  const reached=new Set([null]);
  for(const key of reached)for(const c of connections){
   if(c.from===key)reached.add(c.to);
   if(c.to===key)reached.add(c.from);
  }
  assert.equal(reached.size,rooms.length+1);
  for(const c of connections)if(c.kind!=='stairs'){
   assert.ok(!buildingBlocked(plan,c.x,c.z,c.level*rise));
   for(const key of [c.from,c.to])if(key!==null){
    const r=rooms[key];
    assert.equal(r.level,c.level);
    assert.ok(c.axis==='x'?(c.z===r.z1||c.z===r.z2)&&c.x-c.width/2>=r.x1&&c.x+c.width/2<=r.x2:
     (c.x===r.x1||c.x===r.x2)&&c.z-c.width/2>=r.z1&&c.z+c.width/2<=r.z2);
   }
  }
  for(let level=1;level<levels;level++)assert.ok(buildingBlocked(plan,0,plan.floorBounds?.[level].z2??d/2,level*rise));
}

function checkWalk(plan){
 const {rooms,w,d,rise,levels,furniture}=plan;
 // Only traverse reversible steps, with player clearance around all fixtures.
 const queue=[[0,d*5,0]],seen=new Set(),visited=new Set();
 const floors=Array.from({length:levels},(_,i)=>furniture.filter(f=>f.level===i));
 for(const [i,j,y] of queue){
  const x=i/10,z=j/10,level=Math.round(y/rise);
  if(y===level*rise)for(const r of rooms){
   if(level===r.level&&x>r.x1+.4&&x<r.x2-.4&&z>r.z1+.4&&z<r.z2-.4)visited.add(r.id);
  }
  for(const [a,b] of [[i+1,j],[i-1,j],[i,j+1],[i,j-1]]){
   const u=a/10,v=b/10;
   if(Math.abs(u)>w/2||Math.abs(v)>d/2)continue;
   const next=buildingFloor(plan,u,v,y),key=(Math.round(next*100)*(w*10+1)+a)*(d*10+1)+b;
   if(seen.has(key)||Math.abs(next-y)>.4||buildingFloor(plan,x,z,next)!==y)continue;
   if(buildingBlocked(plan,u,v,y)||buildingBlocked(plan,x,z,next))continue;
   if(floors[Math.round(next/rise)].some(f=>Math.abs(f.x-u)<f.w/2+.29&&Math.abs(f.z-v)<f.d/2+.29))continue;
   seen.add(key);queue.push([a,b,next]);
  }
 }
 assert.deepEqual(rooms.filter(r=>!visited.has(r.id)).map(r=>[r.level,r.name]),[],plan.id+' seed '+plan.architecture?.seed);
}

test('office seeds produce broad deterministic geometry, room and colour variation within every named family',()=>{
 for(const id of ['studio','suites','hub']){
  const silhouettes=new Set(),arrangements=new Set(),programmes=new Set(),colours=new Set();
  for(let seed=0;seed<256;seed++){
   const plan=buildCommercialPlan('office',seed,id);
   assert.deepEqual(plan,buildCommercialPlan('office',seed,id));
   silhouettes.add(JSON.stringify(plan.floorBounds));
   arrangements.add(JSON.stringify(plan.rooms));
   programmes.add(JSON.stringify(plan.rooms.map(r=>r.type)));
   colours.add(JSON.stringify(plan.architecture.colours));
   assert.deepEqual(commercialSize('office',seed,id),{w:plan.w,d:plan.d});
  }
  assert.ok(silhouettes.size>=(id==='studio'?24:200),id+' silhouettes: '+silhouettes.size);
  assert.ok(arrangements.size>=240,id+' arrangements: '+arrangements.size);
  assert.ok(programmes.size>=(id==='studio'?3:8),id+' programmes: '+programmes.size);
  assert.ok(colours.size>=240,id+' palettes: '+colours.size);
 }
});

test('generated offices keep rooms walkable, glazing open and architectural meshes valid across seeds',()=>{
 for(const id of ['studio','suites','hub'])for(const seed of [...Array.from({length:24},(_,i)=>i),-1,2147483647,4294967295]){
  const plan=buildCommercialPlan('office',seed,id);
  checkPlan(plan);checkWalk(plan);
  const panels=plan.walls.filter(b=>b.outer).flatMap(b=>exteriorWallPanels(plan,b,b.level*plan.rise,(b.level+1)*plan.rise));
  for(const p of plan.windows){
   const o=windowOpening(plan,p);
   assert.ok(!panels.some(b=>Math.abs(o.x-b.x)<b.w/2&&Math.abs(o.y-b.y)<b.h/2&&Math.abs(o.z-b.z)<b.d/2));
   assert.ok(buildingBlocked(plan,o.x,o.z,p.level*plan.rise));
  }
  officeExterior((x,y,z,w,h,d)=>assert.ok([x,y,z,w,h,d].every(Number.isFinite)&&w>0&&h>0&&d>0),plan);
 }
});

for(const {kind,id} of commercialPlans){
 const plan=buildCommercialPlan(kind,5,id);
 const {rooms,w,d,rise,levels,connections,furniture}=plan;
 test(id+' partitions the building and keeps furniture and doors in bounds',()=>checkPlan(plan));

 if(kind==='retail')test(id+' opens onto the shop floor and keeps merchandise clear of other fixtures',()=>{
  const entrance=connections.find(c=>c.kind==='entrance');
  assert.equal(rooms[entrance.to].type,'sales');
  const feature={market:'chiller',boutique:'rail',homewares:'lampStand'}[id];
  assert.ok(furniture.some(f=>f.type===feature));
  if(id==='boutique')assert.equal(rooms.filter(r=>r.type==='fitting').length,2);
  checkClearance(furniture);
 });

 if(kind==='factory'||kind==='warehouse')test(id+' has a goods route independent of staff rooms and an open staff entrance',()=>{
  const entrance=connections.find(c=>c.kind==='entrance');
  assert.equal(entrance.width,2.4);
  assert.equal(rooms[entrance.to].type,'lobby');
  for(const bay of rooms.filter(r=>['receiving','dispatch'].includes(r.type)))
   assert.ok(buildingBlocked(plan,bay.x,Math.sign(bay.z)*d/2,0),'closed roller shutter');
  checkClearance(furniture);
  const start=rooms.find(r=>r.type==='receiving');
  const reached=new Set([start.id]);
  for(const current of reached)for(const c of connections){
   if(c.kind!=='door'||c.width<2.4)continue;
   if(c.from===current)reached.add(c.to);
   if(c.to===current)reached.add(c.from);
  }
  const goods=kind==='factory'?[id,'inspection','dispatch']:['storage','packing','dispatch',id==='cross-dock'?'sorting':'picking'];
  for(const type of goods)assert.ok(reached.has(rooms.find(r=>r.type===type).id),type);
  for(const r of rooms)if(['office','lobby','break','wc','lockers'].includes(r.type))assert.ok(!reached.has(r.id),r.type);
 });

 if(kind==='warehouse')test(id+' has room for a 1.2 m square load between the shutters',()=>{
  // Test the actual aisle widths, including racks and workstations, separately
  // from the door graph. Keep goods out of staff and pedestrian areas.
  const start=rooms.find(r=>r.type==='receiving'),end=rooms.find(r=>r.type==='dispatch');
  const barriers=[...plan.walls,...furniture,...rooms.filter(r=>['lobby','office','break','wc'].includes(r.type))];
  const queue=[[start.x*10,start.z*10]],seen=new Set();
  for(const [i,j] of queue){
   if(i===end.x*10&&j===end.z*10)return;
   for(const [a,b] of [[i+1,j],[i-1,j],[i,j+1],[i,j-1]]){
    const key=a*(d*10+1)+b;
    if(Math.abs(a)>w*5||Math.abs(b)>d*5||seen.has(key))continue;
    seen.add(key);
    if(!barriers.some(r=>Math.abs(a/10-r.x)<r.w/2+.6&&Math.abs(b/10-r.z)<r.d/2+.6))queue.push([a,b]);
   }
  }
  assert.fail('No clear route to dispatch');
 });

 test(id+' allows a return walk from the street to every room, even avoiding furniture',()=>checkWalk(plan));
}
