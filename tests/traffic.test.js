import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrafficGraph,createTrafficSimulation} from '../src/world/traffic.js';

const points={a:{id:'a',x:-50,z:0},j:{id:'j',x:0,z:0},b:{id:'b',x:50,z:0},c:{id:'c',x:0,z:50}};
const ways=[{id:'east-west',roadType:'residential',nodes:['a','j','b'],segments:[{kind:'line'},{kind:'line'}]},{id:'branch',roadType:'residential',nodes:['j','c'],segments:[{kind:'line'}]}];

test('traffic graph creates both driving directions and junction choices',()=>{
 let graph=createTrafficGraph(points,ways);
 assert.equal(graph.edges.length,6);
 assert.equal(graph.outgoing.get('j').length,3);
 assert.ok(graph.edges.every(edge=>edge.length===50));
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
 let points={a:{id:'a',x:-50,z:0},j:{id:'j',x:0,z:0},k:{id:'k',x:4,z:0},b:{id:'b',x:54,z:0}};
 let ways=[{id:'road',roadType:'residential',nodes:['a','j','k','b'],segments:[{kind:'line'},{kind:'line'},{kind:'line'}]}];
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

test('a vehicle releases its previous junction before reserving a nearby one',()=>{
 let points={a:{id:'a',x:-50,z:0},j:{id:'j',x:0,z:0},k:{id:'k',x:14.03,z:0},b:{id:'b',x:64.03,z:0}};
 let ways=[{id:'road',roadType:'residential',nodes:['a','j','k','b'],segments:[{kind:'line'},{kind:'line'},{kind:'line'}]}];
 let simulation=createTrafficSimulation(points,ways,{count:0}),edge=id=>simulation.graph.edges.find(edge=>edge.id===id);
 simulation.vehicles.push(
  {id:'leader',edge:edge('road:0:f'),along:42,speed:9,maxSpeed:9,next:edge('road:1:f')},
  {id:'follower',edge:edge('road:0:f'),along:29,speed:9,maxSpeed:9}
 );
 let cleared=false;
 for(let i=0;i<800;i++){
  simulation.update(.1);
  if(simulation.vehicles[1].edge===edge('road:1:f')){cleared=true;break;}
 }
 assert.ok(cleared,'following traffic can enter the previous junction');
});

test('a blocked exit does not reserve the junction or push a waiting vehicle backwards',()=>{
 let simulation=createTrafficSimulation(points,ways,{count:0}),edge=(from,to)=>simulation.graph.edges.find(edge=>edge.from===from&&edge.to===to);
 let waiting={id:'waiting',edge:edge('a','j'),along:44,speed:5,maxSpeed:9,next:edge('j','b')};
 let crossing={id:'crossing',edge:edge('c','j'),along:43,speed:5,maxSpeed:9,next:edge('j','a')};
 simulation.vehicles.push(waiting,crossing,{id:'blocker',edge:edge('j','b'),along:3,speed:0,maxSpeed:0});
 let crossed=false;
 for(let i=0;i<300;i++){
  simulation.update(.1);
  assert.ok(waiting.along>=44,'waiting vehicle stays at or beyond its original position');
  if(crossing.edge===edge('j','a'))crossed=true;
 }
 assert.ok(crossed,'another vehicle can cross while the exit is blocked');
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
