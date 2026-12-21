import test from 'node:test';
import assert from 'node:assert/strict';
import {housePlans,buildHousePlan,houseBlocked,houseFloor,storey,houseAccess,accessHeight,stride} from '../src/world/house-plans.js';
import {validObjectRecords} from '../src/world/objects.js';
import {grassExclusionArea,pointInFeatureArea} from '../src/world/features.js';

test('house grass masks follow the selected or seeded footprint, porch and steps',()=>{
 for(const [seed,plan] of housePlans.entries())for(const yaw of [0,Math.PI/2,-.64]){
  const r={kind:'house',seed,x:64,z:-128,yaw};
  const area=grassExclusionArea(r);
  assert.deepEqual(area,grassExclusionArea({...r,seed:42,housePlan:plan.id}));
  function covered(u,v){
   const x=r.x+Math.cos(yaw)*u+Math.sin(yaw)*v,z=r.z-Math.sin(yaw)*u+Math.cos(yaw)*v;
   const hit=pointInFeatureArea(x,z,area.points,.13);
   if(hit)assert.ok(x>=area.minX-.13&&x<=area.maxX+.13&&z>=area.minZ-.13&&z<=area.maxZ+.13);
   return hit;
  }
  const front=plan.d/2;
  assert.ok(covered(0,0)&&covered(plan.w/2,-front));
  assert.ok(covered(plan.w/2+.18,0),'blade radius reaches wall');
  assert.ok(covered(1.1,front+.6)&&covered(.9,front+3.2));
  assert.ok(!covered(1.8,front+.6)&&!covered(1.15,front+2));
  assert.ok(!covered(0,front+3.5)&&!covered(-plan.w/2-.3,0));
 }
 assert.equal(grassExclusionArea({kind:'tree'}),null);
});

test('porch and treads remain climbable across rotated, sloping approaches',()=>{
 for(const yaw of [0,Math.PI/2,2.75])for(const drop of [.25,.83,1.8,3.1]){
  const r={x:21,z:8,yaw},c=Math.cos(yaw),s=Math.sin(yaw);
  const surface=(x,z)=>-drop*((x-r.x)*s+(z-r.z)*c)/7.72;
  const access=houseAccess(r,9,0,surface);
  assert.ok(access.depth>stride);
  let previous=-drop;
  for(let z=7.72;z>4.5;z-=stride){
   const y=Math.max(surface(r.x+s*z,r.z+c*z),accessHeight(access,0,z));
   assert.ok(y-previous<=.4);
   previous=y;
  }
  assert.equal(previous,0);
  assert.equal(accessHeight(access,2,5),-Infinity);
 }
});

test('house seeds and explicit layouts round-trip with existing object records',()=>{
 const record={kind:'house',id:'h',x:5,z:10,yaw:1,seed:4};
 assert.ok(validObjectRecords([record]));
 assert.deepEqual(housePlans.map(p=>p.beds),[2,2,3,3,4,4]);
 for(const [seed,p] of housePlans.entries()){
  assert.deepEqual(buildHousePlan(seed),buildHousePlan(1234,p.id));
  const saved=JSON.parse(JSON.stringify([{...record,housePlan:p.id}]));
  assert.ok(validObjectRecords(saved));
  assert.equal(buildHousePlan(saved[0].seed,saved[0].housePlan).id,p.id);
 }
 assert.ok(!validObjectRecords([{...record,housePlan:'missing'}]));
 assert.ok(!validObjectRecords([{...record,kind:'tree',housePlan:'family'}]));
});

for(const spec of housePlans){
 const plan=buildHousePlan(0,spec.id);
 const {rooms,connections,w,d,stairs}=plan;
 test(spec.name+' partitions each floor and connects every room to the entrance',()=>{
  assert.equal(rooms.filter(r=>r.type==='bedroom').length,spec.beds);
  for(const type of ['living','kitchen','bathroom','hall'])assert.ok(rooms.some(r=>r.type===type));
  for(const level of spec.floors.keys()){
   const floor=rooms.filter(r=>r.level===level);
   assert.ok(Math.abs(floor.reduce((sum,r)=>sum+r.w*r.d,0)-w*d)<1e-7);
   for(const a of floor){
    assert.ok(a.x1>=-w/2&&a.x2<=w/2&&a.z1>=-d/2&&a.z2<=d/2);
    assert.ok(a.w>0&&a.d>0);
    for(const b of floor)if(a!==b)assert.ok(a.x2<=b.x1||a.x1>=b.x2||a.z2<=b.z1||a.z1>=b.z2);
   }
  }
  const reached=new Set([null]);
  for(const id of reached)for(const c of connections){
   if(id===c.from)reached.add(c.to);
   if(id===c.to)reached.add(c.from);
  }
  assert.equal(reached.size,rooms.length+1);
  for(const c of connections){
   if(c.kind==='stairs')continue;
   assert.ok(!houseBlocked(plan,c.x,c.z,c.level*storey));
   for(const id of [c.from,c.to])if(id!==null){
    const r=rooms[id];
    assert.equal(r.level,c.level);
    assert.ok(c.axis==='x' ? (c.z===r.z1||c.z===r.z2)&&c.x-c.width/2>=r.x1&&c.x+c.width/2<=r.x2 :
     (c.x===r.x1||c.x===r.x2)&&c.z-c.width/2>=r.z1&&c.z+c.width/2<=r.z2);
   }
  }
  if(stairs){
   assert.ok(houseBlocked(plan,0,d/2,storey));
   assert.ok(houseBlocked(plan,stairs.x,stairs.start,storey));
   assert.ok(houseBlocked(plan,stairs.x,stairs.end,0));
  }
 });

 test(spec.name+' can be walked from the entrance to every room and back',()=>{
  // Exercise player clearance and step height independently of the door graph.
  // Use grid coordinates to revisit the same X/Z on different storeys.
  for(const reverse of [false,true]){
   const queue=[[0,Math.round(d*5),0]],seen=new Set(),visited=new Set();
   for(const [i,j,y] of queue){
    const x=i/10,z=j/10,key=[i,j,y].join(',');
    if(seen.has(key))continue;
    seen.add(key);
    for(const r of rooms){
     // The centreline of the hall is the stair partition on two-storey plans.
     const target=stairs&&['hall','landing'].includes(r.type)?-stairs.x:r.x;
     if(y===storey*r.level&&Math.abs(x-target)<.12&&Math.abs(z-r.z)<.12)visited.add(r.id);
    }
    for(const [a,b] of [[i+1,j],[i-1,j],[i,j+1],[i,j-1]]){
     const u=a/10,v=b/10;
     if(Math.abs(u)>w/2||Math.abs(v)>d/2)continue;
     const next=houseFloor(plan,u,v,y);
     if(Math.abs(next-y)>.4||seen.has([a,b,next].join(',')))continue;
     if(houseBlocked(plan,u,v,next))continue;
     if(reverse?(houseBlocked(plan,x,z,next)||houseFloor(plan,x,z,next)!==y):houseBlocked(plan,u,v,y))continue;
     queue.push([a,b,next]);
    }
   }
   assert.deepEqual(rooms.filter(r=>!visited.has(r.id)).map(r=>r.name),[]);
  }
 });
}
