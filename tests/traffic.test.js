import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrafficGraph,createTrafficSimulation} from '../src/world/traffic.js';
import {initialTownWorld} from '../src/world/starter-town.js';
import {rectanglesOverlap} from '../src/world/driving.js';

const points={a:{id:'a',x:-50,z:0},j:{id:'j',x:0,z:0},b:{id:'b',x:50,z:0},c:{id:'c',x:0,z:50}};
const ways=[{id:'east-west',roadType:'residential',nodes:['a','j','b'],segments:[{kind:'line'},{kind:'line'}]},{id:'branch',roadType:'residential',nodes:['j','c'],segments:[{kind:'line'}]}];

test('traffic graph creates both driving directions and junction choices',()=>{
 let graph=createTrafficGraph(points,ways);
 assert.equal(graph.edges.length,6);
 assert.equal(graph.outgoing.get('j').length,3);
 assert.ok(graph.edges.every(edge=>edge.length===50));
});

test('drawn road shape points are not treated as junctions',()=>{
 const pts={a:{x:0,z:0},b:{x:8,z:0},c:{x:16,z:2},d:{x:30,z:2},e:{x:16,z:20}};
 const roads=[{id:'drawn',roadType:'residential',nodes:['a','b','c','d'],segments:Array.from({length:3},()=>({kind:'line'}))},
  {id:'branch',roadType:'residential',nodes:['c','e'],segments:[{kind:'line'}]}];
 const graph=createTrafficGraph(pts,roads);
 assert.ok(graph.edges.some(edge=>edge.from==='a'&&edge.to==='c'&&edge.segments.length===2));
 assert.equal(graph.outgoing.has('b'),false);
 assert.equal(graph.outgoing.get('c').length,3);
 const byParking=createTrafficGraph(pts,roads,{parkingAreas:[{points:[{x:8,z:-2},{x:9,z:-2},{x:9,z:-4}]}]});
 assert.ok(byParking.outgoing.has('b'),'parking access retains its local road anchors');
});

test('traffic circulates without overlapping on a lane',()=>{
 let simulation=createTrafficSimulation(points,ways,{count:10,seed:7});
 for(let i=0;i<3000;i++){
  simulation.update(1/30);
  for(let a=0;a<simulation.vehicles.length;a++)for(let b=a+1;b<simulation.vehicles.length;b++){
   let first=simulation.vehicles[a],second=simulation.vehicles[b];
   assert.ok(Math.hypot(first.x-second.x,first.z-second.z)>2.2,'vehicles remain physically separated');
  }
 }
 for(let edge of simulation.graph.edges){
  let lane=simulation.vehicles.filter(v=>v.edge===edge).sort((a,b)=>a.along-b.along);
  for(let i=1;i<lane.length;i++)assert.ok(lane[i].along-lane[i-1].along>=4.49,'vehicles retain collision spacing');
 }
 assert.ok(simulation.vehicles.every(v=>Number.isFinite(v.x)&&Number.isFinite(v.z)&&Number.isFinite(v.yaw)));
});

test('vehicles drive continuously between offset lanes through junctions',()=>{
 let simulation=createTrafficSimulation(points,ways,{count:6,seed:19}),previous=new Map(simulation.vehicles.map(v=>[v.id,{x:v.x,z:v.z}])),usedConnector=false;
 for(let i=0;i<2400;i++){
  simulation.update(.1);
  for(let vehicle of simulation.vehicles){
   let old=previous.get(vehicle.id),distance=Math.hypot(vehicle.x-old.x,vehicle.z-old.z);
   assert.ok(distance<=1.01,`vehicle jumped ${distance.toFixed(3)} m at a junction`);
   usedConnector||=Boolean(vehicle.edge.connector);previous.set(vehicle.id,{x:vehicle.x,z:vehicle.z});
  }
 }
 assert.equal(usedConnector,true);
});

for(let [name,heading,turn] of [
 ['left',180,90],['right',180,-90],
 ['left across the angle boundary',170,20],['right across the angle boundary',-170,-20]
])test(`vehicles turn ${name} without taking the long way around`,()=>{
 let startYaw=heading*Math.PI/180,targetYaw=startYaw+turn*Math.PI/180;
 let points={a:{id:'a',x:-50*Math.sin(startYaw),z:-50*Math.cos(startYaw)},j:{id:'j',x:0,z:0},b:{id:'b',x:50*Math.sin(targetYaw),z:50*Math.cos(targetYaw)}};
 let ways=[{id:'in',roadType:'residential',nodes:['a','j'],segments:[{kind:'line'}]},{id:'out',roadType:'residential',nodes:['j','b'],segments:[{kind:'line'}]}];
 let simulation=createTrafficSimulation(points,ways,{count:0}),incoming=simulation.graph.edges.find(e=>e.id==='in:0:f'),outgoing=simulation.graph.edges.find(e=>e.id==='out:0:f');
 let vehicle={id:'turning',edge:incoming,along:40,speed:5,maxSpeed:7,next:outgoing,yaw:startYaw};
 simulation.vehicles.push(vehicle);
 let rotation=0,previous=startYaw,usedConnector=false;
 for(let i=0;i<1000&&vehicle.edge!==outgoing;i++){
  simulation.update(.02);
  let delta=vehicle.yaw-previous;
  assert.ok(Math.abs(delta)<.3,'heading does not jump at the angle boundary');
  rotation+=Math.abs(delta);previous=vehicle.yaw;usedConnector||=Boolean(vehicle.edge.connector);
 }
 assert.equal(vehicle.edge,outgoing,'vehicle reaches its chosen exit');
 assert.ok(usedConnector);
 assert.ok(Math.abs(vehicle.yaw-startYaw-turn*Math.PI/180)<1e-8,'heading follows the signed turn');
 assert.ok(rotation<=Math.abs(turn)*Math.PI/180+.01,'vehicle never loops the opposite way');
});

test('opposing vehicles clear closely spaced junctions without moving backwards',()=>{
 let points={a:{id:'a',x:-50,z:0},j:{id:'j',x:0,z:0},k:{id:'k',x:4,z:0},b:{id:'b',x:54,z:0},c:{x:0,z:40},d:{x:4,z:-40}};
 let ways=[{id:'road',roadType:'residential',nodes:['a','j','k','b'],segments:[{kind:'line'},{kind:'line'},{kind:'line'}]},
  {id:'side1',roadType:'residential',nodes:['j','c'],segments:[{kind:'line'}]},
  {id:'side2',roadType:'residential',nodes:['k','d'],segments:[{kind:'line'}]}];
 let simulation=createTrafficSimulation(points,ways,{count:0}),edge=id=>simulation.graph.edges.find(edge=>edge.id===id);
 simulation.vehicles.push(
  {id:'east',edge:edge('road:0:f'),along:42,speed:5,maxSpeed:9,next:edge('road:1:f')},
  {id:'west',edge:edge('road:2:r'),along:42,speed:5,maxSpeed:9,next:edge('road:1:r')}
 );
 let visited=new Map(simulation.vehicles.map(v=>[v.id,new Set([v.edge.id])]));
 for(let i=0;i<1200;i++){
  let previous=new Map(simulation.vehicles.map(v=>[v.id,{edge:v.edge,along:v.along}]));
  simulation.update(.1);
  for(let v of simulation.vehicles){
   let old=previous.get(v.id);assert.ok(v.along>=0,'along remains non-negative');
   if(v.edge===old.edge)assert.ok(v.along>=old.along-1e-9,'vehicles never move backwards');
   visited.get(v.id).add(v.edge.id);
  }
 }
 assert.ok(visited.get('east').has('road:2:f'),'eastbound vehicle cleared both junctions');
 assert.ok(visited.get('west').has('road:0:r'),'westbound vehicle cleared both junctions');
});

test('opposing vehicles take turns through a short narrow access road',()=>{
 const pts={a:{x:-50,z:0},j:{x:0,z:0},k:{x:22,z:0},b:{x:72,z:0}};
 const roads=[
  {id:'left',roadType:'residential',nodes:['a','j'],segments:[{kind:'line'}]},
  {id:'access',roadType:'service',nodes:['j','k'],segments:[{kind:'line'}]},
  {id:'right',roadType:'residential',nodes:['k','b'],segments:[{kind:'line'}]}
 ];
 const sim=createTrafficSimulation(pts,roads,{count:0}),edge=id=>sim.graph.edges.find(e=>e.id===id);
 const east={id:'east',edge:edge('left:0:f'),along:40,speed:5,maxSpeed:7,next:edge('access:0:f')};
 const west={id:'west',edge:edge('right:0:r'),along:40,speed:5,maxSpeed:7,next:edge('access:0:r')};
 sim.vehicles.push(east,west);
 const seen=new Map([[east.id,new Set()],[west.id,new Set()]]);
 for(let i=0;i<500;i++){
  sim.update(.1);
  for(const car of sim.vehicles)seen.get(car.id).add(car.edge.id);
  assert.ok(!rectanglesOverlap({...east,w:2.1,d:4.4},{...west,w:2.1,d:4.4}),'cars do not overlap');
  if(seen.get('east').has('right:0:f')&&seen.get('west').has('left:0:r'))break;
 }
 assert.ok(seen.get('east').has('right:0:f'));
 assert.ok(seen.get('west').has('left:0:r'));
});

test('a narrow dead-end access road stays clear for a parking car to turn around',()=>{
 const pts={a:{x:-50,z:0},j:{x:0,z:0},b:{x:60,z:0}};
 const roads=[
  {id:'approach',roadType:'residential',nodes:['a','j'],segments:[{kind:'line'}]},
  {id:'access',roadType:'service',nodes:['j','b'],segments:[{kind:'line'}]}
 ];
 const sim=createTrafficSimulation(pts,roads,{count:0}),edge=id=>sim.graph.edges.find(e=>e.id===id);
 const first={id:'first',edge:edge('access:0:f'),along:20,speed:5,maxSpeed:7,parkingVisit:{}};
 const second={id:'second',edge:edge('approach:0:f'),along:42,speed:5,maxSpeed:7,next:edge('access:0:f')};
 sim.vehicles.push(first,second);
 let firstReturned=false,secondEntered=false;
 for(let i=0;i<800;i++){
  sim.update(.1);
  if(first.edge===edge('access:0:r'))firstReturned=true;
  if(second.edge===edge('access:0:f')){secondEntered=true;break;}
 }
 assert.ok(firstReturned,'the first car can turn at the end');
 assert.ok(secondEntered,'the next car enters once the access road is clear');
});

test('traffic turning into an occupied narrow road does not trap the car leaving it',()=>{
 const roads=[ways[0],{...ways[1],roadType:'service'}];
 const sim=createTrafficSimulation(points,roads,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const main={id:'main',edge:edge('a','j'),along:43,speed:0,maxSpeed:7,next:edge('j','c')};
 const leaving={id:'leaving',edge:edge('c','j'),along:43,speed:0,maxSpeed:7,next:edge('j','b')};
 sim.vehicles.push(main,leaving);
 let mainCleared=false,occupantCleared=false;
 for(let i=0;i<300&&(!mainCleared||!occupantCleared);i++){
  sim.update(.1);
  mainCleared||=main.edge===edge('j','b');
  occupantCleared||=leaving.edge.from==='j'&&!leaving.edge.connector;
  assert.ok(!rectanglesOverlap({...main,w:2.1,d:4.4},{...leaving,w:2.1,d:4.4}));
 }
 assert.ok(mainCleared,'the blocked turn takes its clear forward route');
 assert.ok(occupantCleared,'the occupant is not held by an immobile priority claimant');
});

test('a vehicle releases its previous junction before reserving a nearby one',()=>{
 let points={a:{id:'a',x:-50,z:0},j:{id:'j',x:0,z:0},k:{id:'k',x:14.03,z:0},b:{id:'b',x:64.03,z:0},c:{x:0,z:40},d:{x:14.03,z:-40}};
 let ways=[{id:'road',roadType:'residential',nodes:['a','j','k','b'],segments:[{kind:'line'},{kind:'line'},{kind:'line'}]},
  {id:'side1',roadType:'residential',nodes:['j','c'],segments:[{kind:'line'}]},
  {id:'side2',roadType:'residential',nodes:['k','d'],segments:[{kind:'line'}]}];
 let simulation=createTrafficSimulation(points,ways,{count:0}),edge=id=>simulation.graph.edges.find(edge=>edge.id===id);
 simulation.vehicles.push(
  {id:'leader',edge:edge('road:0:f'),along:42,speed:9,maxSpeed:9,next:edge('road:1:f')},
  {id:'follower',edge:edge('road:0:f'),along:29,speed:9,maxSpeed:9,next:edge('road:1:f')}
 );
 let cleared=false;
 for(let i=0;i<800;i++){
  simulation.update(.1);
  if(simulation.vehicles[1].edge===edge('road:1:f')){cleared=true;break;}
 }
 assert.ok(cleared,'following traffic can enter the previous junction');
});

test('a slow car reaches the stop line and releases the previous junction when its next exit is blocked',()=>{
 const pts={a:{x:-50,z:0},j:{x:0,z:0},k:{x:14.03,z:0},b:{x:64,z:0},c:{x:0,z:40},d:{x:14.03,z:-40}};
 const roads=[
  {id:'road',roadType:'residential',nodes:['a','j','k','b'],segments:[{kind:'line'},{kind:'line'},{kind:'line'}]},
  {id:'side1',roadType:'residential',nodes:['j','c'],segments:[{kind:'line'}]},
  {id:'side2',roadType:'residential',nodes:['k','d'],segments:[{kind:'line'}]}
 ];
 const sim=createTrafficSimulation(pts,roads,{count:0}),edge=id=>sim.graph.edges.find(e=>e.id===id);
 const first={id:'first',edge:edge('road:0:f'),along:42,speed:0,maxSpeed:1,next:edge('road:1:f')};
 const follower={id:'follower',edge:edge('road:0:f'),along:29,speed:0,maxSpeed:7,next:edge('road:1:f')};
 sim.vehicles.push(first,follower,
  {id:'block-b',edge:edge('road:2:f'),along:3,speed:0,maxSpeed:0},
  {id:'block-d',edge:edge('side2:0:f'),along:3,speed:0,maxSpeed:0});
 let released=false;
 for(let i=0;i<1200;i++){
  sim.update(.1);
  if(first.edge===edge('road:1:f')&&first.along>=7){released=true;break;}
 }
 assert.ok(released,'the first junction is not held while waiting at the next one');
});

test('a blocked exit does not prevent another vehicle crossing or push a waiting vehicle backwards',()=>{
 let simulation=createTrafficSimulation(points,ways,{count:0}),edge=(from,to)=>simulation.graph.edges.find(edge=>edge.from===from&&edge.to===to);
 let waiting={id:'waiting',edge:edge('c','j'),along:42,speed:5,maxSpeed:9,next:edge('j','b')};
 let crossing={id:'crossing',edge:edge('b','j'),along:43,speed:5,maxSpeed:9,next:edge('j','a')};
 simulation.vehicles.push(waiting,crossing,
  {id:'blocker-b',edge:edge('j','b'),along:3,speed:0,maxSpeed:0},
  {id:'blocker-c',edge:edge('j','c'),along:3,speed:0,maxSpeed:0});
 let crossed=false;
 for(let i=0;i<300;i++){
  const previous={edge:waiting.edge,along:waiting.along};
  simulation.update(.1);
  if(waiting.edge===previous.edge)assert.ok(waiting.along>=previous.along,'waiting vehicle does not move backwards');
  if(crossing.edge===edge('j','a'))crossed=true;
 }
 assert.ok(crossed,'another vehicle can cross while the exit is blocked');
});

test('waiting longer does not change eligibility ordering at give-way lines',()=>{
 const pts={...points,d:{x:0,z:-50}};
 const roads=[ways[0],{...ways[1],roadType:'service'},
  {id:'south',roadType:'service',nodes:['j','d'],segments:[{kind:'line'}]}];
 const sim=createTrafficSimulation(pts,roads,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const older={id:'older',edge:edge('c','j'),along:42,speed:0,maxSpeed:7,next:edge('j','b'),waitSince:1,waitTime:100};
 const nearer={id:'nearer',edge:edge('d','j'),along:43,speed:0,maxSpeed:7,next:edge('j','b'),waitSince:99,waitTime:0};
 sim.vehicles.push(older,nearer);
 assert.ok(sim.graph.giveWayIncoming.has(older.edge)&&sim.graph.giveWayIncoming.has(nearer.edge));
 let first;
 for(let i=0;i<200&&!first;i++){
  sim.update(.1);
  first=sim.vehicles.find(car=>car.edge.connector);
  assert.ok(!rectanglesOverlap({...older,w:2.1,d:4.4},{...nearer,w:2.1,d:4.4}));
 }
 assert.equal(first,nearer,'the nearer eligible car moves first, regardless of legacy waiting age');
});

test('a give-way approach stays behind its line while through traffic passes',()=>{
 const sim=createTrafficSimulation(points,ways,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const main={id:'main',edge:edge('a','j'),along:43,speed:0,maxSpeed:7,next:edge('j','b')};
 const minor={id:'minor',edge:edge('c','j'),along:43,speed:0,maxSpeed:7,next:edge('j','a')};
 sim.vehicles.push(main,minor);
 for(let i=0;i<200&&main.edge!==edge('j','b');i++){
  sim.update(.1);
  assert.equal(minor.edge,edge('c','j'));
  assert.ok(minor.along<=43,'the minor car stays behind its give-way line');
 }
 assert.equal(main.edge,edge('j','b'));
});

test('a minor-road vehicle cannot enter when it cannot clear the junction behind a queue',()=>{
 const pts={a:{x:-50,z:0},j:{x:0,z:0},b:{x:50,z:0},c:{x:0,z:-50}};
 const oneWay=(id,nodes)=>({id,roadType:'mapped',osm:{tags:{highway:'residential',oneway:'yes'}},nodes,segments:[{kind:'line'}]});
 const sim=createTrafficSimulation(pts,[{id:'in',roadType:'residential',nodes:['a','j'],segments:[{kind:'line'}]},
  {id:'out',roadType:'residential',nodes:['j','b'],segments:[{kind:'line'}]},oneWay('cross-in',['c','j'])],{count:0});
 const edge=(from,to)=>sim.graph.edges.find(edge=>edge.from===from&&edge.to===to);
 const waiting={id:'waiting',edge:edge('c','j'),along:42,speed:5,maxSpeed:7,next:edge('j','b')};
 const crossing={id:'crossing',edge:edge('b','j'),along:42,speed:5,maxSpeed:7,next:edge('j','a')};
 sim.vehicles.push(waiting,crossing,{id:'queued',edge:edge('j','b'),along:12,speed:0,maxSpeed:0});
 let crossed=false;
 for(let i=0;i<300;i++){
  sim.update(.1);
  if(crossing.edge===edge('j','a')){crossed=true;break;}
 }
 assert.ok(crossed,'a car waiting behind an exit queue must leave the junction available');
 assert.equal(waiting.edge,edge('c','j'),'the waiting car must not enter an exit it cannot clear');
});

test('the starter town sustains traffic using a fleet scaled to its road network',()=>{
 const {points,ways}=initialTownWorld();
 for(const seed of [1,7,7401]){
  const sim=createTrafficSimulation(points,ways,{count:96,seed,scaleToRoads:true});
  assert.ok(sim.vehicles.length>=20&&sim.vehicles.length<=40,'keep a visible fleet without saturating the small grid');
  let distance=0;
  for(let tick=0;tick<9000;tick++){
   const before=sim.vehicles.map(v=>[v.x,v.z]);
   sim.update(.1);
   if(tick>=8400)sim.vehicles.forEach((v,i)=>distance+=Math.hypot(v.x-before[i][0],v.z-before[i][1]));
  }
  assert.ok(distance/(60*sim.vehicles.length)>2,'traffic remains moving after 15 simulated minutes');
 }
});

test('a car chooses an open alternative when its chosen exit is blocked',()=>{
 const simulation=createTrafficSimulation(points,ways,{count:0}),edge=(from,to)=>simulation.graph.edges.find(edge=>edge.from===from&&edge.to===to);
 const car={id:'car',edge:edge('a','j'),along:42,speed:5,maxSpeed:7,next:edge('j','b')};
 const blocker={id:'blocker',edge:edge('j','b'),along:3,speed:0,maxSpeed:0};
 simulation.vehicles.push(car,blocker);
 let entered=false;
 for(let i=0;i<200;i++){
  simulation.update(.1);
  assert.ok(Math.hypot(car.x-blocker.x,car.z-blocker.z)>2.2,'car avoids the blocked exit');
  if(car.edge===edge('j','c')){entered=true;break;}
 }
 assert.ok(entered,'car takes the unblocked branch');
 assert.equal(blocker.along,3);
});

test('a sharp alternative remains available when the preferred through road is blocked',()=>{
 const fork={...points,c:{id:'c',x:-40,z:30}};
 const simulation=createTrafficSimulation(fork,ways,{count:0}),edge=(from,to)=>simulation.graph.edges.find(edge=>edge.from===from&&edge.to===to);
 const car={id:'car',edge:edge('a','j'),along:42,speed:5,maxSpeed:7,next:edge('j','b')};
 simulation.vehicles.push(car,{id:'blocker',edge:edge('j','b'),along:3,speed:0,maxSpeed:0});
 let entered=false;
 for(let i=0;i<200;i++){
  simulation.update(.1);
  if(car.edge===edge('j','c')){entered=true;break;}
 }
 assert.ok(entered);
});

test('a car waits instead of turning back when its forward exits stay blocked',()=>{
 const simulation=createTrafficSimulation(points,ways,{count:0}),edge=(from,to)=>simulation.graph.edges.find(edge=>edge.from===from&&edge.to===to);
 const car={id:'car',edge:edge('a','j'),along:42,speed:5,maxSpeed:7,next:edge('j','b')};
 const blocker={id:'blocker',edge:edge('j','b'),along:3,speed:0,maxSpeed:0};
 simulation.vehicles.push(car,blocker,{id:'branch-blocker',edge:edge('j','c'),along:3,speed:0,maxSpeed:0});
 for(let i=0;i<300;i++){
  simulation.update(.1);
  assert.ok(Math.hypot(car.x-blocker.x,car.z-blocker.z)>2.2,'car avoids the blocked exit');
  assert.ok(car.edge===edge('a','j')||car.edge.connector&&car.edge.next===edge('j','b'));
 }
 assert.ok(car.speed<.1,'the car stops behind the actual obstruction without reversing');
});

test('a stopped car with a blocked exit does not hold an empty junction',()=>{
 const oneWay=(id,nodes)=>({id,roadType:'mapped',osm:{tags:{highway:'residential',oneway:'yes'}},nodes,segments:[{kind:'line'}]});
 const sim=createTrafficSimulation(points,[oneWay('in-a',['a','j']),oneWay('in-c',['c','j']),oneWay('out-b',['j','b'])],{count:0});
 const edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const blocked={id:'blocked',edge:edge('a','j'),along:32,speed:0,maxSpeed:7,next:edge('j','b')};
 const crossing={id:'crossing',edge:edge('c','j'),along:43,speed:0,maxSpeed:7,next:edge('j','b')};
 const blocker={id:'blocker',edge:edge('j','b'),along:2,speed:0,maxSpeed:0};
 sim.vehicles.push(blocked,crossing,blocker);
 const leader={id:'leader',edge:blocked.edge,along:39,speed:0,maxSpeed:0,next:null};
 sim.vehicles.push(leader);
 sim.vehicles.splice(sim.vehicles.indexOf(blocker),1);
 for(let i=0;i<150&&crossing.edge!==edge('j','b');i++)sim.update(.1);
 assert.equal(crossing.edge,edge('j','b'));
 assert.equal(blocked.edge,edge('a','j'));
});

test('an approaching through-road car has priority over a side-road car',()=>{
 const sim=createTrafficSimulation(points,ways,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const side={id:'side',edge:edge('c','j'),along:42,speed:0,maxSpeed:7,next:edge('j','a')};
 const main={id:'main',edge:edge('a','j'),along:26,speed:9,maxSpeed:9,next:edge('j','b')};
 sim.vehicles.push(side,main);
 sim.update(.1);
 assert.ok(side.along<=43);
 for(let i=0;i<150&&main.edge!==edge('j','b');i++){
  sim.update(.1);
  assert.ok(main.speed>4,'the main-road vehicle does not stop for the side road');
 }
 assert.equal(main.edge,edge('j','b'));
 assert.equal(side.edge,edge('c','j'));
});

test('an unmarked approach does not stop for a waiting car at a neighbouring junction',()=>{
 const pts={a:{x:-50,z:0},j:{x:0,z:0},k:{x:10,z:0},b:{x:60,z:0},c:{x:0,z:50},d:{x:10,z:-50}};
 const roads=[
  {id:'main',roadType:'residential',nodes:['a','j','k','b'],segments:Array.from({length:3},()=>({kind:'line'}))},
  {id:'side-j',roadType:'service',nodes:['j','c'],segments:[{kind:'line'}]},
  {id:'side-k',roadType:'service',nodes:['k','d'],segments:[{kind:'line'}]}
 ];
 const sim=createTrafficSimulation(pts,roads,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const minor={id:'minor',edge:edge('d','k'),along:44,speed:0,maxSpeed:0,next:edge('k','b')};
 sim.vehicles.push(minor);sim.update(.1);
 assert.equal(minor.along,44);
 const main={id:'main',edge:edge('a','j'),along:40,speed:7,maxSpeed:7,next:edge('j','k')};
 sim.vehicles.push(main);
 assert.ok(!sim.graph.giveWayIncoming.has(main.edge));
 for(let i=0;i<100&&main.edge!==edge('j','k');i++){
  sim.update(.1);
  assert.equal(main.speed,7,'a neighbouring waiter does not brake an unmarked approach');
 }
 assert.equal(main.edge,edge('j','k'));
});

test('an unmarked approach follows an exit queue instead of stopping at an imaginary line',()=>{
 const roads=[ways[0],{id:'minor',roadType:'mapped',osm:{tags:{highway:'residential',oneway:'yes'}},nodes:['c','j'],segments:[{kind:'line'}]}];
 const sim=createTrafficSimulation(points,roads,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const main={id:'main',edge:edge('a','j'),along:40,speed:7,maxSpeed:7,next:edge('j','b')};
 const leader={id:'leader',edge:edge('j','b'),along:14,speed:0,maxSpeed:0,next:null};
 sim.vehicles.push(main,leader);
 for(let i=0;i<200&&main.edge!==edge('j','b');i++){
  sim.update(.1);
  assert.ok(main.speed>.5,'the car continues past the unmarked junction toward the queue');
 }
 assert.equal(main.edge,edge('j','b'));
 for(let i=0;i<300;i++)sim.update(.1);
 assert.ok(leader.along-main.along>=4.4+2.49,'the car stops only behind its actual leader');
});

test('a connector leader does not stop for a merging car behind it',()=>{
 const sim=createTrafficSimulation(points,ways,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const main={id:'main',edge:edge('a','j'),along:46,speed:0,maxSpeed:7,next:edge('j','b')};
 sim.vehicles.push(main);sim.update(.1);
 assert.ok(main.edge.connector);
 sim.vehicles.pop();
 const merging={id:'merging',edge:edge('c','j'),along:46,speed:0,maxSpeed:7,next:edge('j','b')};
 sim.vehicles.push(merging);sim.update(.1);
 assert.ok(merging.edge.connector);
 main.along=main.edge.length-1;main.speed=7;
 merging.along=merging.edge.length-3;merging.maxSpeed=0;
 sim.vehicles.push(main);
 const before=main.along;
 sim.update(.1);
 assert.ok(main.edge===edge('j','b')||main.along>before,'the car nearer the exit clears instead of treating a trailing merge as its leader');
 assert.ok(main.speed>4);
});

test('a minor approach is not blocked by a stationary waiter at a different junction',()=>{
 const pts={a:{x:-50,z:0},j:{x:0,z:0},k:{x:10,z:0},b:{x:60,z:0},c:{x:0,z:50},d:{x:10,z:-50}};
 const roads=[
  {id:'main',roadType:'residential',nodes:['a','j','k','b'],segments:Array.from({length:3},()=>({kind:'line'}))},
  {id:'side-j',roadType:'service',nodes:['j','c'],segments:[{kind:'line'}]},
  {id:'side-k',roadType:'service',nodes:['k','d'],segments:[{kind:'line'}]}
 ];
 const sim=createTrafficSimulation(pts,roads,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const holder={id:'holder',edge:edge('d','k'),along:43,speed:0,maxSpeed:0,next:edge('k','b')};
 sim.vehicles.push(holder);sim.update(.1);
 assert.equal(holder.along,43);
 const minor={id:'minor',edge:edge('c','j'),along:43,speed:0,maxSpeed:7,next:edge('j','a')};
 sim.vehicles.push(minor);
 for(let i=0;i<200&&minor.edge!==edge('j','a');i++)sim.update(.1);
 assert.equal(minor.edge,edge('j','a'),'a clear crossing is not monopolised by a neighbouring approach');
 assert.equal(holder.along,43,'the independent neighbouring waiter remains stationary');
});

test('a minor car stays behind its give-way line when queued main-road cars obstruct its crossing',()=>{
 const pts={...points,d:{id:'d',x:0,z:-50}};
 const roads=[...ways,{id:'south',roadType:'service',nodes:['j','d'],segments:[{kind:'line'}]}];
 const sim=createTrafficSimulation(pts,roads,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const minor={id:'minor',edge:edge('c','j'),along:42,speed:7,maxSpeed:7,next:edge('j','d')};
 const queued={id:'queued',edge:edge('j','b'),along:4,speed:0,maxSpeed:0,next:null};
 sim.vehicles.push(minor,queued);
 assert.ok(sim.graph.giveWayIncoming.has(minor.edge));
 for(let i=0;i<200;i++){
  sim.update(.1);
  assert.equal(minor.edge,edge('c','j'),'a clear destination lane is not permission to cross occupied main-road lanes');
  assert.ok(minor.along<=43,'the minor car cannot jump the painted line');
 }
 sim.vehicles.splice(sim.vehicles.indexOf(queued),1);
 for(let i=0;i<200&&minor.edge!==edge('j','d');i++)sim.update(.1);
 assert.equal(minor.edge,edge('j','d'),'the minor car crosses after the gap is clear');
});

test('minor-road gap acceptance uses the approaching car speed and distance',()=>{
 const run=speed=>{
  const sim=createTrafficSimulation(points,ways,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
  const minor={id:'minor',edge:edge('c','j'),along:43,speed:0,maxSpeed:7,next:edge('j','a')};
  const main={id:'main',edge:edge('a','j'),along:20,speed,maxSpeed:speed,next:edge('j','b')};
  sim.vehicles.push(minor,main);
  let entered=false;
  for(let i=0;i<30;i++){
   sim.update(.1);
   entered||=minor.edge.connector||minor.edge===edge('j','a');
   if(speed===9)assert.ok(minor.edge===edge('c','j')&&minor.along<=43,'an imminent arrival keeps the minor car behind its line');
  }
  return entered;
 };
 assert.equal(run(1),true,'a slow car far away leaves a usable gap');
 assert.equal(run(9),false,'a fast car at the same distance has priority');
});

test('a long road whose endpoints share a junction group does not reserve it from far away',()=>{
 const pts={j:{x:0,z:0},k:{x:10,z:0},b:{x:20,z:0},control:{x:10,z:100}};
 const roads=[
  {id:'long',roadType:'residential',nodes:['j','b'],segments:[{kind:'quadratic',control:'control'}]},
  {id:'short',roadType:'residential',nodes:['j','k','b'],segments:[{kind:'line'},{kind:'line'}]},
  {id:'spur',roadType:'service',nodes:['k','j'],segments:[{kind:'line'}]}
 ];
 const sim=createTrafficSimulation(pts,roads,{count:10,seed:7});
 const cars=sim.vehicles.filter(v=>v.edge.wayId==='long'&&v.along>7&&v.edge.length-v.along>12);
 assert.ok(cars.length,'cars spawn on the long run');
 for(const car of cars)assert.ok(car.along>0,'cars entering opposite ends keep advancing');
});

test('opposing cars continuing on the major road do not stop for each other or a minor-road queue',()=>{
 const sim=createTrafficSimulation(points,ways,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const east={id:'east',edge:edge('a','j'),along:39,speed:7,maxSpeed:7,next:edge('j','b')};
 const west={id:'west',edge:edge('b','j'),along:39,speed:7,maxSpeed:7,next:edge('j','a')};
 const minor={id:'minor',edge:edge('c','j'),along:43,speed:0,maxSpeed:7,next:edge('j','a')};
 sim.vehicles.push(east,west,minor);
 for(let i=0;i<200&&(east.edge!==edge('j','b')||west.edge!==edge('j','a'));i++){
  sim.update(.1);
  assert.equal(east.speed,7,'eastbound traffic does not give way');
  assert.equal(west.speed,7,'westbound traffic does not give way');
  assert.equal(minor.edge,edge('c','j'));
  assert.ok(!rectanglesOverlap({...east,w:2.1,d:4.4},{...west,w:2.1,d:4.4}),'opposing lanes remain separated');
 }
 assert.equal(east.edge,edge('j','b'));
 assert.equal(west.edge,edge('j','a'));
 for(let i=0;i<200&&minor.edge!==edge('j','a');i++)sim.update(.1);
 assert.equal(minor.edge,edge('j','a'),'the minor road joins after both main-road cars clear');
});

for(const turningFrom of [null,'a','b'])test(`clear straight-through traffic does not brake ${turningFrom?`when an opposing car turns from ${turningFrom}`:'at a junction node'}`,()=>{
 const roads=[ways[0],{...ways[1],roadType:'service'}];
 const sim=createTrafficSimulation(points,roads,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const from=turningFrom==='a'?'b':'a',to=from==='a'?'b':'a',outgoing=edge('j',to);
 const straight={id:'straight',edge:edge(from,'j'),along:39,speed:9,maxSpeed:9,next:outgoing};
 sim.vehicles.push(straight);
 if(turningFrom)sim.vehicles.push({id:'turning',edge:edge(turningFrom,'j'),along:39,speed:7,maxSpeed:7,next:edge('j','c')});
 for(let i=0;i<200&&(straight.edge!==outgoing||straight.along<10);i++){
  sim.update(.1);
  assert.equal(straight.speed,9,'a clear straight continuation has no junction or corner braking');
  const turning=sim.vehicles.find(car=>car.id==='turning');
  if(turning)assert.ok(!rectanglesOverlap({...straight,w:2.1,d:4.4},{...turning,w:2.1,d:4.4}));
 }
 assert.equal(straight.edge,outgoing);
 assert.ok(straight.along>=10,'the car maintains speed through and beyond the junction');
});

test('a right turn yields to oncoming straight-ahead traffic without stopping that traffic',()=>{
 const sim=createTrafficSimulation(points,ways,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const turning={id:'turning',edge:edge('b','j'),along:39,speed:7,maxSpeed:7,next:edge('j','c')};
 const straight={id:'straight',edge:edge('a','j'),along:39,speed:7,maxSpeed:7,next:edge('j','b')};
 sim.vehicles.push(turning,straight);
 for(let i=0;i<200&&straight.edge!==edge('j','b');i++){
  sim.update(.1);
  assert.ok(straight.speed>4,'oncoming straight-ahead traffic keeps its priority');
  assert.equal(turning.edge,edge('b','j'));
  assert.ok(turning.along<=43,'the right turn waits before crossing the opposing lane');
  assert.ok(!rectanglesOverlap({...turning,w:2.1,d:4.4},{...straight,w:2.1,d:4.4}));
 }
 assert.equal(straight.edge,edge('j','b'));
 for(let i=0;i<200&&turning.edge!==edge('j','c');i++)sim.update(.1);
 assert.equal(turning.edge,edge('j','c'));
});

for(const farSide of ['opposing-through','opposing-minor'])test(`a nearside-lane turn does not wait for ${farSide} traffic`,()=>{
 const roads=[ways[0],{...ways[1],roadType:'mapped',osm:{tags:{highway:'residential'}}}];
 const sim=createTrafficSimulation(points,roads,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const near={id:'near',edge:edge('a','j'),along:39,speed:7,maxSpeed:7,next:edge('j','c')};
 const far=farSide==='opposing-through'?
  {id:'far',edge:edge('b','j'),along:39,speed:9,maxSpeed:9,next:edge('j','a')}:
  {id:'far',edge:edge('c','j'),along:43,speed:0,maxSpeed:0,next:edge('j','a')};
 sim.vehicles.push(near,far);
 for(let i=0;i<200&&near.edge!==edge('j','c');i++){
  const previous=near.edge,along=near.along;
  sim.update(.1);
  assert.equal(near.stopReason,null,'traffic in the other lane does not create a give-way obligation');
  assert.ok(near.edge!==previous||near.along>along,'the nearside turn keeps moving');
  if(farSide==='opposing-through')assert.equal(far.speed,9);
  else assert.equal(far.along,43);
  assert.ok(!rectanglesOverlap({...near,w:2.1,d:4.4},{...far,w:2.1,d:4.4}),'the turn stays clear of the far lane');
 }
 assert.equal(near.edge,edge('j','c'));
});

test('a right turn can cross ahead of stationary oncoming traffic outside its path',()=>{
 const sim=createTrafficSimulation(points,ways,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const turning={id:'turning',edge:edge('b','j'),along:39,speed:7,maxSpeed:7,next:edge('j','c')};
 const stopped={id:'stopped',edge:edge('a','j'),along:44,speed:0,maxSpeed:0,next:edge('j','b')};
 sim.vehicles.push(turning,stopped);
 for(let i=0;i<200&&turning.edge!==edge('j','c');i++){
  sim.update(.1);
  assert.ok(!rectanglesOverlap({...turning,w:2.1,d:4.4},{...stopped,w:2.1,d:4.4}));
 }
 assert.equal(turning.edge,edge('j','c'),'a stationary car outside the turning path does not block the turn');
});

test('opposing cars following a bending major road do not yield as crossing turns',()=>{
 const pts={a:{x:-50,z:0},j:{x:0,z:0},b:{x:50,z:22},c:{x:0,z:-50}};
 const roads=[
  {id:'main',roadType:'distributor',nodes:['a','j','b'],segments:[{kind:'line'},{kind:'line'}]},
  {id:'minor',roadType:'service',nodes:['j','c'],segments:[{kind:'line'}]}
 ];
 const sim=createTrafficSimulation(pts,roads,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const east={id:'east',edge:edge('a','j'),along:39,speed:7,maxSpeed:7,next:edge('j','b')};
 const west={id:'west',edge:edge('b','j'),along:edge('b','j').length-11,speed:7,maxSpeed:7,next:edge('j','a')};
 sim.vehicles.push(east,west);
 for(let i=0;i<200&&(east.edge!==edge('j','b')||west.edge!==edge('j','a'));i++){
  sim.update(.1);
  assert.ok(east.speed>4&&west.speed>4,'a major-road bend does not create an imaginary give-way rule');
  assert.ok(!rectanglesOverlap({...east,w:2.1,d:4.4},{...west,w:2.1,d:4.4}));
 }
 assert.equal(east.edge,edge('j','b'));
 assert.equal(west.edge,edge('j','a'));
});

for(const movement of ['crossing turn','minor-road entry'])test(`${movement} yields to traffic arriving through a nearby junction`,()=>{
 const pts={a:{x:-50,z:0},j:{x:0,z:0},k:{x:10,z:0},b:{x:60,z:0},c:{x:0,z:-50},d:{x:10,z:50}};
 const roads=[
  {id:'main',roadType:'residential',nodes:['a','j','k','b'],segments:Array.from({length:3},()=>({kind:'line'}))},
  {id:'minor-j',roadType:'service',nodes:['j','c'],segments:[{kind:'line'}]},
  {id:'minor-k',roadType:'service',nodes:['k','d'],segments:[{kind:'line'}]}
 ];
 const sim=createTrafficSimulation(pts,roads,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const main={id:'main',edge:edge('a','j'),along:39,speed:7,maxSpeed:7,next:edge('j','k')};
 main.journey={edges:[main.edge,main.next,edge('k','b')],index:0,history:[],traceStart:39,destination:{edge:edge('k','b'),along:40}};
 const from=movement==='crossing turn'?'b':'d',to=movement==='crossing turn'?'d':'j';
 const waiting={id:'waiting',edge:edge(from,'k'),along:43,speed:0,maxSpeed:7,next:edge('k',to)};
 sim.vehicles.push(main,waiting);
 for(let i=0;i<300&&main.edge!==edge('k','b');i++){
  sim.update(.1);
  assert.ok(main.speed>4,'priority traffic keeps moving through both junctions');
  assert.equal(waiting.edge,edge(from,'k'));
  assert.ok(waiting.along<=43,'the gap decision includes the short connecting road');
  assert.ok(!rectanglesOverlap({...main,w:2.1,d:4.4},{...waiting,w:2.1,d:4.4}));
 }
 assert.equal(main.edge,edge('k','b'));
 for(let i=0;i<300&&waiting.edge!==edge('k',to);i++)sim.update(.1);
 assert.equal(waiting.edge,edge('k',to),'the waiting car proceeds after the priority traffic clears');
});

test('opposing major-road cars keep moving across a group of nearby junctions',()=>{
 const pts={a:{x:-50,z:0},j:{x:0,z:0},k:{x:10,z:0},b:{x:60,z:0},c:{x:0,z:50},d:{x:10,z:-50}};
 const roads=[
  {id:'main',roadType:'residential',nodes:['a','j','k','b'],segments:Array.from({length:3},()=>({kind:'line'}))},
  {id:'minor-j',roadType:'service',nodes:['j','c'],segments:[{kind:'line'}]},
  {id:'minor-k',roadType:'service',nodes:['k','d'],segments:[{kind:'line'}]}
 ];
 const sim=createTrafficSimulation(pts,roads,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const east={id:'east',edge:edge('a','j'),along:39,speed:7,maxSpeed:7,next:edge('j','k')};
 const west={id:'west',edge:edge('b','k'),along:39,speed:7,maxSpeed:7,next:edge('k','j')};
 east.journey={edges:[east.edge,east.next,edge('k','b')],index:0,history:[],traceStart:39,destination:{edge:edge('k','b'),along:40}};
 west.journey={edges:[west.edge,west.next,edge('j','a')],index:0,history:[],traceStart:39,destination:{edge:edge('j','a'),along:40}};
 const minor={id:'minor',edge:edge('c','j'),along:43,speed:0,maxSpeed:7,next:edge('j','a')};
 sim.vehicles.push(east,west,minor);
 for(let i=0;i<250&&(east.edge!==edge('k','b')||west.edge!==edge('j','a'));i++){
  sim.update(.1);
  assert.ok(east.speed>4&&west.speed>4,'a neighbouring junction does not impose a give-way stop');
  assert.ok(!rectanglesOverlap({...east,w:2.1,d:4.4},{...west,w:2.1,d:4.4}));
 }
 assert.equal(east.edge,edge('k','b'));
 assert.equal(west.edge,edge('j','a'));
});

test('a stopped main-road vehicle keeps priority over a side-road waiter',()=>{
 const sim=createTrafficSimulation(points,ways,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const side={id:'side',edge:edge('c','j'),along:43,speed:0,maxSpeed:7,next:edge('j','a')};
 const main={id:'main',edge:edge('a','j'),along:43,speed:0,maxSpeed:7,next:edge('j','b')};
 sim.vehicles.push(side,main);
 sim.update(.1);
 assert.ok(main.along>43&&main.speed>0,'the clear main-road car starts immediately');
 assert.equal(side.along,43,'the minor car waits at its line');
});

test('a side-road car still before its line yields to approaching main-road traffic',()=>{
 const sim=createTrafficSimulation(points,ways,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const side={id:'side',edge:edge('c','j'),along:42,speed:0,maxSpeed:7,next:edge('j','a')};
 sim.vehicles.push(side);sim.update(.1);
 assert.ok(side.along>42&&side.along<43);
 const main={id:'main',edge:edge('a','j'),along:20,speed:7,maxSpeed:7,next:edge('j','b')};
 sim.vehicles.push(main);sim.update(.1);
 assert.equal(side.stopReason,'give-way');
 for(let i=0;i<200&&main.edge!==edge('j','b');i++){
  sim.update(.1);
  assert.equal(side.edge,edge('c','j'));
  assert.ok(side.along<=43);
  assert.equal(main.speed,7);
 }
 assert.equal(main.edge,edge('j','b'));
});

test('a minor car on a short approach yields before crossing its line',()=>{
 const pts={...points,c:{x:0,z:20}};
 const roads=[ways[0],{id:'minor',roadType:'service',nodes:['j','c'],segments:[{kind:'line'}]}];
 const sim=createTrafficSimulation(pts,roads,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const minor={id:'minor',edge:edge('c','j'),along:12,speed:0,maxSpeed:7,next:edge('j','a')};
 sim.vehicles.push(minor);sim.update(.1);
 assert.ok(minor.along>12&&minor.along<13);
 const main={id:'main',edge:edge('a','j'),along:20,speed:7,maxSpeed:7,next:edge('j','b')};
 sim.vehicles.push(main);sim.update(.1);
 assert.equal(minor.stopReason,'give-way');
 for(let i=0;i<200&&main.edge!==edge('j','b');i++){
  sim.update(.1);
  assert.equal(main.speed,7);
  assert.equal(minor.edge,edge('c','j'));
  assert.ok(minor.along<=13);
 }
 assert.equal(main.edge,edge('j','b'));
});

test('a side-road car already entering the junction can clear it safely',()=>{
 const sim=createTrafficSimulation(points,ways,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const side={id:'side',edge:edge('c','j'),along:42,speed:0,maxSpeed:7,next:edge('j','a')};
 sim.vehicles.push(side);
 while(side.edge===edge('c','j')&&side.along<=43)sim.update(.1);
 const main={id:'main',edge:edge('a','j'),along:10,speed:7,maxSpeed:7,next:edge('j','b')};
 sim.vehicles.push(main);sim.update(.1);
 for(let i=0;i<200&&side.edge!==edge('j','a');i++){
  const before=side.along,previous=side.edge;
  sim.update(.1);
  assert.ok(side.edge!==previous||side.along>before,'an admitted car continues clearing the junction');
  assert.equal(main.speed,7);
  assert.ok(!rectanglesOverlap({...side,w:2.1,d:4.4},{...main,w:2.1,d:4.4}));
 }
 assert.equal(side.edge,edge('j','a'));
});

test('road class determines priority even when the main road bends',()=>{
 const pts={a:{x:-40,z:0},j:{x:0,z:0},b:{x:0,z:40},c:{x:40,z:0}};
 const way=(id,type,nodes)=>({id,roadType:type,nodes,segments:[{kind:'line'}]});
 const graph=createTrafficGraph(pts,[way('main-west','unclassified',['a','j']),way('main-north','unclassified',['j','b']),way('side','residential',['j','c'])]);
 const edge=(from,to)=>graph.edges.find(e=>e.from===from&&e.to===to);
 assert.ok(graph.throughIncoming.has(edge('a','j')));
 assert.ok(!graph.throughIncoming.has(edge('c','j')));
 assert.ok(graph.throughIncoming.has(edge('b','j')));
});

test('cars stop in a close queue without overlapping',()=>{
 const sim=createTrafficSimulation(points,ways,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const leader={id:'leader',edge:edge('a','j'),along:43,speed:0,maxSpeed:0,next:edge('j','b')};
 const follower={id:'follower',edge:edge('a','j'),along:20,speed:7,maxSpeed:7};
 sim.vehicles.push(leader,follower,{id:'blocker',edge:edge('j','b'),along:2,speed:0,maxSpeed:0});
 for(let i=0;i<300;i++)sim.update(.1);
 const gap=leader.along-follower.along-4.4;
 assert.ok(gap>=2.49&&gap<3,`stationary bumper gap is ${gap}`);
});

test('a car waits when all alternative exits are occupied',()=>{
 const simulation=createTrafficSimulation(points,ways,{count:0}),edge=(from,to)=>simulation.graph.edges.find(edge=>edge.from===from&&edge.to===to);
 const car={id:'car',edge:edge('c','j'),along:42,speed:5,maxSpeed:7,next:edge('j','b')};
 const blockers=['a','b','c'].map((to,i)=>({id:`blocker-${i}`,edge:edge('j',to),along:3,speed:0,maxSpeed:0}));
 simulation.vehicles.push(car,...blockers);
 for(let i=0;i<200;i++)simulation.update(.1);
 assert.equal(car.edge,edge('c','j'));
 assert.ok(car.along<car.edge.length);
 simulation.vehicles.splice(simulation.vehicles.indexOf(blockers[1]),1);
 let entered=false;
 for(let i=0;i<200;i++){
  simulation.update(.1);
  if(car.edge===edge('j','b')){entered=true;break;}
 }
 assert.ok(entered,'car takes an alternative when it becomes clear');
});

test('rerouting respects one-way roads when no legal exit is clear',()=>{
 const oneWay=(id,nodes)=>({id,roadType:'mapped',osm:{tags:{highway:'residential',oneway:'yes'}},nodes,segments:[{kind:'line'}]});
 const simulation=createTrafficSimulation(points,[oneWay('in',['a','j']),oneWay('out',['j','b']),oneWay('wrong-way',['c','j'])],{count:0});
 const edge=(from,to)=>simulation.graph.edges.find(edge=>edge.from===from&&edge.to===to);
 const car={id:'car',edge:edge('a','j'),along:42,speed:5,maxSpeed:7,next:edge('j','b')};
 simulation.vehicles.push(car,{id:'blocker',edge:edge('j','b'),along:3,speed:0,maxSpeed:0});
 for(let i=0;i<200;i++)simulation.update(.1);
 assert.ok(car.edge===edge('a','j')||car.edge.connector&&car.edge.next===edge('j','b'),'the car stays on its legal route');
 assert.ok(car.speed<.1,'the car stops behind the obstruction');
});

test('traffic can spawn and circulate on a short isolated road',()=>{
 let points={a:{id:'a',x:0,z:0},b:{id:'b',x:13,z:0}};
 let ways=[{id:'road',roadType:'residential',nodes:['a','b'],segments:[{kind:'line'}]}];
 let simulation=createTrafficSimulation(points,ways,{count:2,seed:1});
 assert.equal(simulation.vehicles.length,1);
 let visited=new Set();
 for(let i=0;i<600;i++){simulation.update(.1);visited.add(simulation.vehicles[0].edge.id);}
 assert.ok(visited.has('road:0:f')&&visited.has('road:0:r'));
});

test('vehicles move smoothly along curved offset lanes',()=>{
 let points={a:{id:'a',x:0,z:0},c:{id:'c',x:0,z:30},b:{id:'b',x:30,z:30}};
 let ways=[{id:'curve',roadType:'residential',nodes:['a','b'],segments:[{kind:'quadratic',control:'c'}]}];
 let simulation=createTrafficSimulation(points,ways,{count:1,seed:3}),v=simulation.vehicles[0],previous={x:v.x,z:v.z};
 for(let i=0;i<1200;i++){
  simulation.update(.1);
  let distance=Math.hypot(v.x-previous.x,v.z-previous.z);
  assert.ok(distance<=.91,`vehicle jumped ${distance.toFixed(3)} m on a curved lane`);
  previous={x:v.x,z:v.z};
 }
});

test('traffic brakes to a stop at a one-way sink without jumping to another road',()=>{
 const oneWay={id:'only',roadType:'mapped',osm:{tags:{highway:'residential',oneway:'yes'}},nodes:['a','b'],segments:[{kind:'line'}]};
 const sim=createTrafficSimulation(points,[oneWay],{count:1}),car=sim.vehicles[0];
 for(let i=0;i<600;i++){
  const x=car.x;
  sim.update(.05);
  assert.ok(car.x>=x-1e-8&&car.x-x<=.451);
 }
 assert.equal(car.speed,0);
 assert.ok(car.x>48&&car.x<=50);
});
