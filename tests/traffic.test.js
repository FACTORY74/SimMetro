import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrafficSimulation} from '../src/world/traffic.js';
import {createTrafficGraph} from '../src/world/traffic-graph.js';
import {initialTownWorld} from '../src/world/starter-town.js';
import {rectanglesOverlap} from '../src/world/driving.js';
import {compileRoads} from '../src/world/road-vectors.js';
import {roadPaint} from '../src/rendering/road-surface.js';

const points={a:{id:'a',x:-50,z:0},j:{id:'j',x:0,z:0},b:{id:'b',x:50,z:0},c:{id:'c',x:0,z:50}};
const ways=[{id:'east-west',roadType:'residential',nodes:['a','j','b'],segments:[{kind:'line'},{kind:'line'}]},{id:'branch',roadType:'residential',nodes:['j','c'],segments:[{kind:'line'}]}];

test('authored and mapped road classes share lane geometry and road styles',()=>{
 const pts={a:{x:0,z:0},b:{x:50,z:0}};
 for(const type of ['residential','distributor','unclassified','service','track','pedestrian','footway','path','steps']){
  const native={id:'native',roadType:type,nodes:['a','b'],segments:[{kind:'line'}]};
  const mapped={...native,id:'mapped',roadType:'mapped',osm:{tags:{highway:type}}};
  const [first,second]=[native,mapped].map(way=>compileRoads(pts,[way])[0]);
  assert.deepEqual([first.width,first.rank,first.surface,first.traffic],[second.width,second.rank,second.surface,second.traffic],type);
  const graphs=[native,mapped].map(way=>createTrafficGraph(pts,[way]).edges);
  assert.equal(graphs[0].length,graphs[1].length,type);
  if(graphs[0].length){
   for(const edges of graphs){
    assert.equal(edges.length,2,type);
     assert.equal(edges[0].laneOffset,Math.min(first.width/4,(first.width-2.1)/2),type);
     assert.ok(edges[0].laneOffset+2.1/2<=first.width/2+1e-9,`${type} stays within the road`);
    assert.ok(edges[0].segments[0].a.z>0&&edges[1].segments[0].a.z<0,type);
    assert.ok(Math.abs(edges[0].segments[0].a.z-edges[1].segments[0].a.z)>0,type);
    if(roadPaint(first).centre)assert.ok(edges[0].laneOffset>2.1/2,`${type} stays clear of the centre line`);
   }
  }
 }
});

test('editing one OSM segment makes it two-way consistently in paint and traffic',()=>{
 const pts={a:{x:0,z:0},b:{x:40,z:0},c:{x:80,z:0}};
 const way={id:'osm',roadType:'mapped',osm:{tags:{highway:'residential',oneway:'yes',width:'8'}},
  nodes:['a','b','c'],segments:[{kind:'line'},{kind:'line',roadType:'residential'}]};
 const roads=compileRoads(pts,[way]),edges=createTrafficGraph(pts,[way]).edges;
 assert.deepEqual(roads.map(road=>road.width),[8,4.8]);
 assert.deepEqual(roads.map(road=>roadPaint(road).centre),[false,true]);
 assert.deepEqual(edges.map(edge=>edge.id),['osm:0:f','osm:1:f','osm:1:r']);
 assert.equal(edges[0].laneOffset,0);
 assert.ok(edges[1].laneOffset>2.1/2);
 const privateWay={...way,osm:{tags:{...way.osm.tags,access:'private'}}};
 assert.equal(createTrafficGraph(pts,[privateWay]).edges.length,0);
 assert.ok(compileRoads(pts,[privateWay]).every(road=>road.traffic===false));
});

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
 const withParking=createTrafficSimulation(pts,roads,{count:0,parkingVisits:{
  features:[{id:'parking',kind:'patch-parking',points:[{x:8,z:-2},{x:9,z:-2},{x:9,z:-4},{x:8,z:-4}]}]}}).graph;
 assert.equal(withParking.outgoing.has('b'),false,'parking access does not create an artificial junction');
});

test('opposing traffic clears a curved parking access road without artificial stops or overlaps',()=>{
 const pts={a:{x:-546,z:-959},p0:{x:-566.2384,z:-970.9957},p1:{x:-574.5556,z:-975.8563},
  p2:{x:-581.9228,z:-976.5820},p3:{x:-593.0329,z:-983.4664},p4:{x:-596.2611,z:-988.0173},
  p5:{x:-600.5417,z:-992.3252},j:{x:-604.562,z:-997.3907},b:{x:-624,z:-1018}};
 const way=(id,nodes)=>({id,roadType:'unclassified',nodes,segments:Array.from({length:nodes.length-1},()=>({kind:'line'}))});
 const parking={id:'parking',kind:'patch-parking',points:[
  {x:-580.59,z:-980.49},{x:-589.25,z:-985.49},{x:-586.75,z:-989.82},{x:-578.09,z:-984.82}]};
 const sim=createTrafficSimulation(pts,[way('approach',['a','p0']),
  way('access',['p0','p1','p2','p3','p4','p5','j']),way('exit',['j','b'])],
  {count:0,parkingVisits:{features:[parking],records:[]}});
 const edge=(from,to)=>sim.graph.edges.find(item=>item.from===from&&item.to===to);
 function route(start,end){
  const result=[start];
  while(result.at(-1)!==end){
   const current=result.at(-1),next=(sim.graph.outgoing.get(current.to)??[]).find(item=>item.to!==current.from);
   assert.ok(next&&!result.includes(next),'the route remains connected');
   result.push(next);
  }
  return result;
 }
 function car(id,edges){
  const start=edges[0],last=edges.at(-1);
  return {id,edge:start,along:start.length-7,speed:0,maxSpeed:7,next:edges[1],
   journey:{edges,index:0,history:[],traceStart:start.length-7,destination:{edge:last,along:last.length-5}}};
 }
 const forward=car('forward',route(edge('a','p0'),edge('j','b')));
 const reverse=car('reverse',route(edge('b','j'),edge('p0','a')));
 sim.vehicles.push(forward,reverse);
 let forwardCleared=false,reverseCleared=false;
 for(let i=0;i<1800&&(!forwardCleared||!reverseCleared);i++){
  sim.update(1/30);
  forwardCleared||=forward.edge===edge('j','b');
  reverseCleared||=reverse.edge===edge('p0','a');
  assert.ok(!rectanglesOverlap({...forward,w:2.1,d:4.4},{...reverse,w:2.1,d:4.4}),'cars remain separated');
 }
 assert.ok(forwardCleared&&reverseCleared,'both cars clear the access road');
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

for(const [dt,reverse] of [[1/30,false],[1/30,true],[.1,false],[.1,true]])test(
 `opposing committed cars clear two short links leading to the same junction (${dt}s, reversed: ${reverse})`,()=>{
 const pts={a:{x:-650,z:-965},j:{x:-620.8002,z:-987.0341},k:{x:-613.3327,z:-992.4368},
  l:{x:-604.562,z:-997.3907},b:{x:-580,z:-1011},
  s:{x:-640,z:-1010},t:{x:-590,z:-980},u:{x:-638,z:-976}};
 const way=(id,type,nodes)=>({id,roadType:type,nodes,segments:Array.from({length:nodes.length-1},()=>({kind:'line'}))});
 const sim=createTrafficSimulation(pts,[way('main','distributor',['a','j','k','l','b']),
  way('side-j','service',['j','u']),way('side-k','unclassified',['k','s']),
  way('side-l','unclassified',['l','t'])],{count:0});
 const edge=(from,to)=>sim.graph.edges.find(item=>item.from===from&&item.to===to);
 function car(id,previous,current,next,exit){
  const vehicle={id,edge:previous,along:previous.length-6.99,speed:1,maxSpeed:7,next:current};
  sim.vehicles.push(vehicle);sim.update(.1);sim.vehicles.pop();
  assert.ok(vehicle.junctionEntry);
  Object.assign(vehicle,{edge:current,along:current.length-7,speed:0,next,x:undefined,z:undefined,
   journey:{edges:[previous,current,next,exit],index:1,history:[],traceStart:current.length-7,
    destination:{edge:exit,along:exit.length-5}}});
  return vehicle;
 }
 const east=car('east',edge('a','j'),edge('j','k'),edge('k','l'),edge('l','b'));
 const west=car('west',edge('t','l'),edge('l','k'),edge('k','j'),edge('j','a'));
 sim.vehicles.push(...(reverse?[west,east]:[east,west]));
 let eastCleared=false,westCleared=false;
 for(let i=0;i<1200&&(!eastCleared||!westCleared);i++){
  sim.update(dt);
  eastCleared||=east.edge===edge('l','b');
  westCleared||=west.edge===edge('j','a');
  assert.ok(!rectanglesOverlap({...east,w:2.1,d:4.4},{...west,w:2.1,d:4.4}),'cars remain separated');
 }
 assert.ok(eastCleared&&westCleared,JSON.stringify([east,west].map(car=>({id:car.id,edge:car.edge.id,along:car.along,
  speed:car.speed,reason:car.stopReason,by:car.blockedBy,entry:car.junctionEntry?.incoming.id}))));
});

test('a stopped entrant cannot trap the car leaving a narrow road across a short link',()=>{
 const pts={a:{x:-502.6235,z:-1081.5098},j:{x:-487.3455,z:-1106.6344},
  k:{x:-480.1932,z:-1118.1012},b:{x:-475.3625,z:-1177.1479},side:{x:-542.8409,z:-1107.9913}};
 const main={id:'main',roadType:'mapped',osm:{tags:{highway:'unclassified'}},nodes:['a','j','k'],
  segments:[{kind:'line',roadType:'distributor'},{kind:'line'}]};
 const service=(id,nodes)=>({id,roadType:'service',nodes,segments:[{kind:'line'}]});
 const sim=createTrafficSimulation(pts,[main,service('access',['b','k']),service('side',['j','side'])],{count:0});
 const edge=(from,to)=>sim.graph.edges.find(item=>item.from===from&&item.to===to);
 const previous=edge('a','j'),short=edge('j','k'),narrow=edge('k','b');
 const entrant={id:'entrant',edge:previous,along:previous.length-6.99,speed:1,maxSpeed:7,next:short};
 sim.vehicles.push(entrant);sim.update(.1);sim.vehicles.pop();
 assert.ok(entrant.junctionEntry);
 Object.assign(entrant,{edge:short,along:short.length-7,speed:0,next:narrow,x:undefined,z:undefined,
  journey:{edges:[previous,short,narrow],index:1,history:[],traceStart:short.length-7,
   destination:{edge:narrow,along:narrow.length-8}}});
 const incoming=edge('b','k'),opposite=edge('k','j'),exit=edge('j','a');
 const leaving={id:'leaving',edge:incoming,along:incoming.length-7,speed:0,maxSpeed:7,next:opposite,
  journey:{edges:[incoming,opposite,exit],index:0,history:[],traceStart:incoming.length-7,
   destination:{edge:exit,along:exit.length-8}}};
 sim.vehicles.push(entrant,leaving);
 let entered=false,cleared=false;
 for(let i=0;i<900&&(!entered||!cleared);i++){
  sim.update(1/30);
  entered||=entrant.edge===narrow;
  cleared||=leaving.edge===exit;
  assert.ok(!rectanglesOverlap({...entrant,w:2.1,d:4.4},{...leaving,w:2.1,d:4.4}));
 }
 assert.ok(cleared,'the narrow-road occupant exits first');
 assert.ok(entered,'the entrant proceeds when the narrow road is clear');
});

for(const [dt,reverse] of [[1/30,false],[1/30,true],[.1,false],[.1,true]])test(`a blocked turn leaves an acute narrow-road approach clear (${dt}s, reversed: ${reverse})`,()=>{
 const angle=2.545;
 const pts={w:{x:-50,z:0},j:{x:0,z:0},e:{x:50,z:0},
  n:{x:50*Math.cos(angle),z:50*Math.sin(angle)},s:{x:-50*Math.cos(angle),z:-50*Math.sin(angle)}};
 const roads=[
  {id:'main',roadType:'distributor',nodes:['w','j','e'],segments:[{kind:'line'},{kind:'line'}]},
  {id:'side',roadType:'service',nodes:['n','j','s'],segments:[{kind:'line'},{kind:'line'}]}
 ];
 const sim=createTrafficSimulation(pts,roads,{count:0}),edge=(a,b)=>sim.graph.edges.find(e=>e.from===a&&e.to===b);
 const makeCar=(id,from,to)=>{
  const incoming=edge(from,'j'),next=edge('j',to),along=27;
  return {id,edge:incoming,along,speed:4,maxSpeed:7,next,
   journey:{edges:[incoming,next],index:0,history:[],traceStart:along,destination:{edge:next,along:40}}};
 };
 const turn=makeCar('turn','e','n'),leaving=makeCar('leaving','n','s');
 sim.vehicles.push(...(reverse?[leaving,turn]:[turn,leaving]));
 let turnCleared=false,leavingCleared=false,sawBlocker=false;
 for(let i=0;i<40/dt&&(!turnCleared||!leavingCleared);i++){
  sim.update(dt);
  sawBlocker||=turn.stopReason==='single-track'&&turn.blockedBy==='leaving';
  turnCleared||=turn.edge===edge('j','n');
  leavingCleared||=leaving.edge===edge('j','s');
  assert.ok(!rectanglesOverlap({...turn,w:2.1,d:4.4},{...leaving,w:2.1,d:4.4}),'cars remain separated');
 }
 assert.ok(sawBlocker,'the waiting turn identifies the narrow-road occupant');
 assert.ok(leavingCleared,'the car on the narrow approach can clear the junction');
 assert.ok(turnCleared,'the blocked turn proceeds once the narrow road is clear');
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

function opposingShortLinkTraffic(reverse=false){
 const pts={a:{x:-511.4097,z:-802.2731},b:{x:-500.97963598353925,z:-851.1731832450209},
  c:{x:-497.6578923175749,z:-863.0545499078079},d:{x:-480.8068912625883,z:-857.1082788175388},
  e:{x:-508.7206473988008,z:-883.8720177845648},f:{x:-532.5155,z:-889.9738},
  g:{x:-440,z:-842.71},h:{x:-465,z:-880}};
 const mapped=(id,nodes,highway)=>({id,roadType:'mapped',osm:{tags:{highway}},nodes,
  segments:Array.from({length:nodes.length-1},()=>({kind:'line'}))});
 const sim=createTrafficSimulation(pts,[mapped('main',['a','b','c'],'unclassified'),
  mapped('east',['c','d','g'],'unclassified'),mapped('south',['c','e'],'unclassified'),
  mapped('west',['b','f'],'residential'),mapped('spur',['d','h'],'service')],{count:0});
 const edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const makeCar=(id,previous,current,next)=>{
  const car={id,edge:previous,along:previous.length-6.99,speed:1,maxSpeed:9,next:current};
  sim.vehicles.push(car);sim.update(.1);sim.vehicles.pop();
  assert.ok(car.junctionEntry,'the car has already entered the previous junction');
  Object.assign(car,{edge:current,along:current.length-7,speed:0,next,x:undefined,z:undefined,
   journey:{edges:[previous,current,next],index:1,history:[],traceStart:current.length-7,
    destination:{edge:next,along:next.length-8}}});
  return car;
 };
 const red=makeCar('red',edge('a','b'),edge('b','c'),edge('c','e'));
 const blue=makeCar('blue',edge('d','c'),edge('c','b'),edge('b','f'));
 sim.vehicles.push(...(reverse?[blue,red]:[red,blue]));
 return {sim,red,blue,edge};
}

for(const [dt,reverse] of [[1/30,false],[1/30,true],[.1,false],[.1,true]])test(`opposing cars clear the short link (${dt}s, reversed: ${reverse})`,()=>{
 const {sim,red,blue,edge}=opposingShortLinkTraffic(reverse),start=blue.along;
 assert.ok(sim.graph.giveWayIncoming.has(red.edge),'the red car is on the give-way approach');
 assert.ok(sim.graph.throughIncoming.has(blue.edge),'the blue car has right of way');
 sim.update(0);
 assert.equal(red.blockedBy,blue.id);
 assert.equal(blue.blockedBy,red.id);
 let redCleared=false,blueCleared=false;
 for(let i=0;i<30/dt&&(!redCleared||!blueCleared);i++){
  sim.update(dt);
  redCleared||=red.edge===edge('c','e');
  blueCleared||=blue.edge===edge('b','f');
  if(!redCleared||red.along<7)assert.equal(blue.along,start,'the obstructed car waits until the safe route clears');
  assert.ok(!rectanglesOverlap({...red,w:2.1,d:4.4},{...blue,w:2.1,d:4.4}),'cars remain separated');
 }
 assert.ok(redCleared,'the car on the give-way approach clears');
 assert.ok(blueCleared,'the car with right of way clears');
});

test('short-link recovery does not drive into an occupied exit',()=>{
 const {sim,red,blue,edge}=opposingShortLinkTraffic(),exit=edge('c','e'),segment=exit.segments[0];
 const obstacle={id:'obstacle',edge:exit,along:8.5,parked:true,visibleParked:true,parkedTime:Infinity,speed:0,
  x:segment.a.x+segment.dx*8.5,z:segment.a.z+segment.dz*8.5,yaw:Math.atan2(segment.dx,segment.dz)};
 sim.vehicles.push(obstacle);
 for(let i=0;i<180;i++){
  sim.update(1/30);
  assert.ok(!rectanglesOverlap({...red,w:2.1,d:4.4},{...obstacle,w:2.1,d:4.4}));
  assert.ok(!rectanglesOverlap({...red,w:2.1,d:4.4},{...blue,w:2.1,d:4.4}));
 }
 assert.equal(red.edge,edge('b','c'),'the exit remains blocked');
 sim.vehicles.splice(sim.vehicles.indexOf(obstacle),1);
 let redCleared=false,blueCleared=false;
 for(let i=0;i<900&&(!redCleared||!blueCleared);i++){
  sim.update(1/30);
  redCleared||=red.edge===exit;
  blueCleared||=blue.edge===edge('b','f');
  assert.ok(!rectanglesOverlap({...red,w:2.1,d:4.4},{...blue,w:2.1,d:4.4}));
 }
 assert.ok(redCleared&&blueCleared,'both cars clear once the exit is unobstructed');
});

test('a blocked priority car does not forecast itself through an occupied exit',()=>{
 const {sim,red,blue,edge}=opposingShortLinkTraffic();
 const approach=edge('g','d'),occupied=edge('d','c'),across=edge('c','b'),exit=edge('b','f');
 const priority={id:'priority',edge:approach,along:approach.length-7,speed:0,maxSpeed:7,next:occupied,
  journey:{edges:[approach,occupied,across,exit],index:0,history:[],traceStart:approach.length-7,
   destination:{edge:exit,along:exit.length-8}}};
 const blocker={id:'blocker',edge:occupied,along:3,speed:0,maxSpeed:0,next:across};
 sim.vehicles.push(priority,blocker);
 let redCleared=false,blueCleared=false;
 for(let i=0;i<900&&(!redCleared||!blueCleared);i++){
  sim.update(1/30);
  redCleared||=red.edge===edge('c','e');
  blueCleared||=blue.edge===exit;
  for(const car of [red,blue])for(const other of [priority,blocker])
   assert.ok(!rectanglesOverlap({...car,w:2.1,d:4.4},{...other,w:2.1,d:4.4}));
  assert.ok(!rectanglesOverlap({...red,w:2.1,d:4.4},{...blue,w:2.1,d:4.4}));
 }
 assert.equal(priority.stopReason,'blocked-exit');
 assert.ok(redCleared&&blueCleared,'the stopped queue must not block both junctions indefinitely');
});

test('a priority car held by the opposing reservation does not prevent recovery',()=>{
 const {sim,red,blue,edge}=opposingShortLinkTraffic();
 const approach=edge('e','c'),exit=edge('c','d');
 const priority={id:'priority',edge:approach,along:approach.length-7,speed:0,maxSpeed:7,next:exit,
  journey:{edges:[approach,exit],index:0,history:[],traceStart:approach.length-7,
   destination:{edge:exit,along:exit.length-8}}};
 sim.vehicles.push(priority);
 let redCleared=false,blueCleared=false,observedBlock=false;
 for(let i=0;i<900&&(!redCleared||!blueCleared);i++){
  sim.update(1/30);
  observedBlock||=priority.stopReason==='junction-occupied'&&priority.blockedBy===blue.id;
  redCleared||=red.edge===edge('c','e');
  blueCleared||=blue.edge===edge('b','f');
  for(const [a,b] of [[red,blue],[red,priority],[blue,priority]])
   assert.ok(!rectanglesOverlap({...a,w:2.1,d:4.4},{...b,w:2.1,d:4.4}));
 }
 assert.ok(observedBlock,'priority car initially waits for the opposing reservation');
 assert.ok(redCleared&&blueCleared,'the reservation-blocked priority car must not cause a deadlock');
});

test('a queued car does not recreate a short-link deadlock during recovery',()=>{
 const {sim,red,blue,edge}=opposingShortLinkTraffic();
 const approach=edge('a','b'),short=edge('b','c'),exit=edge('c','d');
 const follower={id:'follower',edge:approach,along:approach.length-7,speed:0,maxSpeed:7,next:short,
  journey:{edges:[approach,short,exit],index:0,history:[],traceStart:approach.length-7,
   destination:{edge:exit,along:exit.length-8}}};
 sim.vehicles.push(follower);
 let blueCleared=false;
 for(let i=0;i<900&&!blueCleared;i++){
  sim.update(1/30);
  for(const car of [red,blue,follower])if(car.parked)car.parkedTime=1e6;
  blueCleared=blue.edge===edge('b','f');
  for(const [a,b] of [[red,blue],[red,follower],[blue,follower]])
   assert.ok(!rectanglesOverlap({...a,w:2.1,d:4.4},{...b,w:2.1,d:4.4}));
 }
 assert.ok(blueCleared,`the opposing car clears before the queue enters: ${JSON.stringify([red,blue,follower].map(car=>
  ({id:car.id,edge:car.edge.id,along:car.along,speed:car.speed,reason:car.stopReason,by:car.blockedBy})))}`);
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

test('a stopped priority turn lets the car obstructing it clear first',()=>{
 const pts={a:{x:-21.27,z:33.17},b:{x:-15.28,z:25.12},j:{x:0,z:0},k:{x:7.15,z:-11.47},
  c:{x:-68.60,z:-24.94},d:{x:-16.085,z:-8.542},e:{x:-55.50,z:-1.36}};
 const roads=[
  {id:'main',roadType:'mapped',osm:{tags:{highway:'unclassified'}},nodes:['a','b','j','k'],
   segments:Array.from({length:3},()=>({kind:'line',roadType:'distributor'}))},
  {id:'side',roadType:'mapped',osm:{tags:{highway:'service'}},nodes:['c','d','j'],segments:[{kind:'line'},{kind:'line'}]},
  {id:'exit',roadType:'service',nodes:['j','e'],segments:[{kind:'line'}]}
 ];
 const sim=createTrafficSimulation(pts,roads,{count:0}),edge=(a,b)=>sim.graph.edges.find(e=>e.from===a&&e.to===b);
 const main={id:'main',edge:edge('a','j'),speed:0,maxSpeed:7,next:edge('j','e')};
 const side={id:'side',edge:edge('c','j'),speed:0,maxSpeed:7,next:edge('j','e')};
 for(const car of [main,side]){
  car.along=car.edge.length-7;
  car.journey={edges:[car.edge,car.next],index:0,history:[],traceStart:car.along,destination:{edge:car.next,along:40}};
 }
 sim.vehicles.push(main,side);
 let sideEntered=false,mainEntered=false;
 for(let i=0;i<300&&!mainEntered;i++){
  sim.update(.1);
  if(side.edge.connector||side.edge===edge('j','e'))sideEntered=true;
  if(main.edge.connector||main.edge===edge('j','e'))mainEntered=true;
  assert.ok(!rectanglesOverlap({...main,w:2.1,d:4.4},{...side,w:2.1,d:4.4}),'cars remain separated');
 }
 assert.ok(sideEntered,'the obstructing minor-road car clears the junction');
 assert.ok(mainEntered,'the priority car follows after the obstruction clears');
});

test('a stopped priority car with a blocked exit does not hold a clear minor-road turn',()=>{
 const roads=[{...ways[0],roadType:'distributor'},{...ways[1],roadType:'service'}];
 const sim=createTrafficSimulation(points,roads,{count:0}),edge=(a,b)=>sim.graph.edges.find(e=>e.from===a&&e.to===b);
 const main={id:'main',edge:edge('a','j'),along:43,speed:0,maxSpeed:7,next:edge('j','b')};
 const minor={id:'minor',edge:edge('c','j'),along:43,speed:0,maxSpeed:7,next:edge('j','a')};
 const blocker={id:'blocker',edge:edge('j','b'),along:8,speed:0,maxSpeed:0,next:edge('b','j')};
 sim.vehicles.push(main,minor,blocker);
 for(let i=0;i<200&&minor.edge!==edge('j','a');i++){
  sim.update(.1);
  assert.ok(!rectanglesOverlap({...main,w:2.1,d:4.4},{...minor,w:2.1,d:4.4}),'cars remain separated');
  assert.ok(!rectanglesOverlap({...blocker,w:2.1,d:4.4},{...minor,w:2.1,d:4.4}),'the exit queue remains clear');
 }
 assert.equal(main.edge,edge('a','j'),'the priority car cannot enter its blocked exit');
 assert.equal(minor.edge,edge('j','a'),'the clear minor-road turn can proceed');
});

test('a through car waits for an already committed crossing turn',()=>{
 const sim=createTrafficSimulation(points,ways,{count:0}),edge=(a,b)=>sim.graph.edges.find(e=>e.from===a&&e.to===b);
 const turning={id:'turning',edge:edge('b','j'),along:43,speed:0,maxSpeed:7,next:edge('j','c')};
 sim.vehicles.push(turning);
 sim.update(.1);
 assert.ok(turning.junctionEntry,'the turn has already entered the junction');
 const through={id:'through',edge:edge('a','j'),along:43,speed:0,maxSpeed:7,next:edge('j','b')};
 sim.vehicles.push(through);
 let turnCleared=false,throughCleared=false;
 for(let i=0;i<300&&!throughCleared;i++){
  sim.update(.1);
  turnCleared||=turning.edge===edge('j','c');
  throughCleared||=through.edge===edge('j','b');
  assert.ok(!rectanglesOverlap({...turning,w:2.1,d:4.4},{...through,w:2.1,d:4.4}),'cars remain separated');
 }
 assert.ok(turnCleared,'the committed turn clears');
 assert.ok(throughCleared,'through traffic continues after the turn');
});

test('a through car keeps a congested junction clear until its exit has room',()=>{
 const pts={a:{x:-50,z:0},j:{x:0,z:0},k:{x:22,z:0},b:{x:72,z:0},c:{x:0,z:50},d:{x:22,z:-50}};
 const roads=[
  {id:'main',roadType:'residential',nodes:['a','j','k','b'],segments:[{kind:'line'},{kind:'line'},{kind:'line'}]},
  {id:'side-j',roadType:'service',nodes:['j','c'],segments:[{kind:'line'}]},
  {id:'side-k',roadType:'service',nodes:['k','d'],segments:[{kind:'line'}]}
 ];
 const sim=createTrafficSimulation(pts,roads,{count:0}),edge=(a,b)=>sim.graph.edges.find(e=>e.from===a&&e.to===b);
 const main={id:'main',edge:edge('a','j'),along:43,speed:0,maxSpeed:7,next:edge('j','k')};
 main.journey={edges:[main.edge,main.next,edge('k','b')],index:0,history:[],traceStart:43,destination:{edge:edge('k','b'),along:40}};
 const blocker={id:'blocker',edge:edge('j','k'),along:9,speed:0,maxSpeed:0,next:edge('k','b')};
 sim.vehicles.push(main,blocker);
 for(let i=0;i<100;i++){
  sim.update(.1);
  assert.equal(main.edge,edge('a','j'),'the approaching car does not block the junction');
  assert.ok(main.along<=43,'the car stays outside the junction while its exit is full');
  assert.equal(main.stopReason,'blocked-exit');
  assert.equal(main.blockedBy,'blocker');
 }
 sim.vehicles.splice(sim.vehicles.indexOf(blocker),1);
 for(let i=0;i<100&&main.edge!==edge('j','k');i++)sim.update(.1);
 assert.equal(main.edge,edge('j','k'),'the car continues when its exit is clear');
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

test('a same-way crossing turn yields to oncoming straight traffic',()=>{
 const roads=[
  {id:'bent-way',roadType:'residential',nodes:['b','j','c'],segments:[{kind:'line'},{kind:'line'}]},
  {id:'straight-branch',roadType:'residential',nodes:['a','j'],segments:[{kind:'line'}]}
 ];
 const sim=createTrafficSimulation(points,roads,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const turning={id:'a-turn',edge:edge('b','j'),along:39,speed:7,maxSpeed:7,next:edge('j','c')};
 const straight={id:'z-straight',edge:edge('a','j'),along:39,speed:7,maxSpeed:7,next:edge('j','b')};
 sim.vehicles.push(turning,straight);
 for(let i=0;i<200&&straight.edge!==edge('j','b');i++){
  sim.update(.1);
  assert.equal(straight.speed,7,'oncoming traffic keeps its priority');
  assert.equal(turning.edge,edge('b','j'),'the crossing turn waits');
  assert.ok(turning.along<=43,'the crossing turn stays behind the line');
  assert.ok(!rectanglesOverlap({...straight,w:2.1,d:4.4},{...turning,w:2.1,d:4.4}));
 }
 assert.equal(straight.edge,edge('j','b'));
 for(let i=0;i<200&&turning.edge!==edge('j','c');i++)sim.update(.1);
 assert.equal(turning.edge,edge('j','c'),'the turn proceeds when the road is clear');
});

test('a minor approach remains clear of a departing car at an acute junction',()=>{
 const pts={a:{x:-43.41,z:-53.35},b:{x:-19.86,z:-22.7},j:{x:0,z:0},c:{x:19.13,z:10.21},
  d:{x:102.09,z:31.16},e:{x:15.30,z:23.62},f:{x:19.16,z:41.50}};
 const roads=[
  {id:'main',roadType:'unclassified',nodes:['a','b','j','c','d'],segments:Array.from({length:4},()=>({kind:'line'}))},
  {id:'minor',roadType:'residential',nodes:['f','e','j'],segments:[{kind:'line'},{kind:'line'}]}
 ];
 const sim=createTrafficSimulation(pts,roads,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const exiting={id:'exiting',edge:edge('j','d'),along:5,speed:7,maxSpeed:7};
 const approach=edge('f','j'),minor={id:'minor',edge:approach,along:approach.length-14,speed:7,maxSpeed:7,next:edge('j','a')};
 sim.vehicles.push(exiting,minor);
 for(let i=0;i<180;i++){
  sim.update(1/30);
  assert.ok(!rectanglesOverlap({...exiting,w:2.1,d:4.4},{...minor,w:2.1,d:4.4}),'the approaches do not overlap');
  if(exiting.along<25)assert.equal(exiting.speed,7,'the departing major-road car is not stopped');
  if(minor.edge===edge('j','a'))return;
 }
 assert.fail('the minor-road car should continue after the major-road car clears');
});

test('a minor approach stays clear of priority traffic through neighbouring junctions',()=>{
 const pts={a:{x:-37,z:-197.6},j:{x:0,z:0},k:{x:1.824,z:13.925},
  b:{x:11.77,z:47.88},c:{x:-.274,z:17.46},d:{x:19.56,z:22.74}};
 const roads=[
  {id:'main',roadType:'unclassified',nodes:['a','j','k','b'],segments:[{kind:'line'},{kind:'line'},{kind:'line'}]},
  {id:'minor',roadType:'residential',nodes:['c','j'],segments:[{kind:'line'}]},
  {id:'branch',roadType:'unclassified',nodes:['k','d'],segments:[{kind:'line'}]}
 ];
 const sim=createTrafficSimulation(pts,roads,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const main={id:'main',edge:edge('k','j'),along:0,speed:7,maxSpeed:7,next:edge('j','a')};
 const approach=edge('c','j'),minor={id:'minor',edge:approach,along:0,speed:7,maxSpeed:7,next:edge('j','a')};
 sim.vehicles.push(main,minor);
 let mainCleared=false;
 for(let i=0;i<300;i++){
  sim.update(1/30);
  assert.ok(!rectanglesOverlap({...main,w:2.1,d:4.4},{...minor,w:2.1,d:4.4}),'the approaches do not overlap');
  mainCleared||=main.edge===edge('j','a');
  if(!mainCleared)assert.ok(main.speed>4,'priority traffic continues');
  if(mainCleared&&!minor.edge.connector&&minor.edge.from==='j')return;
 }
 assert.fail('both cars should clear the junction');
});

test('a long-waiting minor-road car yields to approaching straight traffic',()=>{
 const roads=[{...ways[0],roadType:'distributor'},{...ways[1],roadType:'service'}];
 const sim=createTrafficSimulation(points,roads,{count:0}),edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const minor={id:'a-minor',edge:edge('c','j'),along:43,speed:0,maxSpeed:7,next:edge('j','a'),waitSince:1,waitTime:100};
 const straight={id:'z-straight',edge:edge('a','j'),along:39,speed:7,maxSpeed:7,next:edge('j','b'),waitSince:99,waitTime:0};
 sim.vehicles.push(minor,straight);
 for(let i=0;i<200&&straight.edge!==edge('j','b');i++){
  sim.update(.1);
  assert.equal(straight.speed,7);
  assert.equal(minor.edge,edge('c','j'));
  assert.ok(minor.along<=43);
  assert.ok(!rectanglesOverlap({...straight,w:2.1,d:4.4},{...minor,w:2.1,d:4.4}));
 }
 assert.equal(straight.edge,edge('j','b'));
 for(let i=0;i<200&&minor.edge!==edge('j','a');i++)sim.update(.1);
 assert.equal(minor.edge,edge('j','a'));
});

for(const farSide of ['opposing-through','opposing-minor'])test(`a nearside-lane turn on a wide road does not wait for ${farSide} traffic`,()=>{
 const roads=[{...ways[0],roadType:'distributor'},{...ways[1],roadType:'distributor'}];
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

test('cars, light trucks and vans leave bumper clearance in a queue',()=>{
 for(const [kind,length] of [['light-truck',6.32],['van',5.25]])for(const commercialLeads of [true,false]){
  const sim=createTrafficSimulation(points,ways,{count:0,lightTrucks:1});
  const edge=(from,to)=>sim.graph.edges.find(edge=>edge.from===from&&edge.to===to);
  const leader={id:'leader',...(commercialLeads?{kind}:{}),edge:edge('a','j'),along:43,speed:0,maxSpeed:0,next:edge('j','b')};
  const follower={id:'follower',...(!commercialLeads?{kind}:{}),edge:edge('a','j'),along:20,speed:7,maxSpeed:7};
  sim.vehicles.push(leader,follower,{id:'blocker',edge:edge('j','b'),along:2,speed:0,maxSpeed:0});
  for(let i=0;i<300;i++)sim.update(.1);
  const gap=leader.along-follower.along-(4.4+length)/2;
  assert.ok(gap>=2.49&&gap<3,`stationary bumper gap is ${gap}`);
 }
});

test('a car waits when all alternative exits are occupied',()=>{
 const simulation=createTrafficSimulation(points,ways,{count:0}),edge=(from,to)=>simulation.graph.edges.find(edge=>edge.from===from&&edge.to===to);
 const car={id:'car',edge:edge('c','j'),along:42,speed:5,maxSpeed:7,next:edge('j','b')};
 const blockers=['a','b','c'].map((to,i)=>({id:`blocker-${i}`,edge:edge('j',to),along:8,speed:0,maxSpeed:0}));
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

test('three cars entering consecutive short junctions clear the links in both directions',()=>{
 const pts={w:{x:-60,z:30},a:{x:-20.8,z:13},b:{x:-13.33,z:7.56},c:{x:-4.56,z:2.61},
  e:{x:25,z:-14},s:{x:-54,z:-16},n:{x:34,z:29},p:{x:91,z:116}};
 const road=(id,nodes,roadType='residential')=>({id,nodes,roadType,segments:nodes.slice(1).map(()=>({kind:'line'}))});
 const sim=createTrafficSimulation(pts,[road('main',['w','a','b','c','e'],'distributor'),
  road('west',['p','a']),road('south',['s','b']),road('north',['n','c'])],{count:0});
 const lane=(a,b)=>sim.graph.edges.find(edge=>edge.from===a&&edge.to===b);
 for(const route of ['pabs','sbce','ncba']){
  const edges=[...route.slice(1)].map((node,i)=>lane(route[i],node)),edge=edges[0];
  const along=edge.length-8,last=edges.at(-1);
  sim.vehicles.push({id:route,edge,along,next:edges[1],speed:4,maxSpeed:7,
   journey:{edges,index:0,history:[],traceStart:along,destination:{edge:last,along:last.length-3}}});
 }
 const cleared=new Set();
 for(let i=0;i<400&&cleared.size<3;i++){
  sim.update(.1);
  for(const car of sim.vehicles){
   if(car.parked){car.parkedTime=Infinity;cleared.add(car.id);}
   for(const other of sim.vehicles)if(other.id<car.id&&!other.parked&&!car.parked)
    assert.ok(!rectanglesOverlap({...car,w:2.1,d:4.4},{...other,w:2.1,d:4.4}));
  }
 }
 assert.equal(cleared.size,3);
});

test('a joining car waits while slow priority traffic accelerates on a clear road',()=>{
 for(const dt of [.1,1/30]){
  const sim=createTrafficSimulation(points,ways,{count:0});
  const lane=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
  const main={id:'main',edge:lane('a','j'),along:35,speed:1,maxSpeed:7,next:lane('j','b')};
  const side={id:'side',edge:lane('c','j'),along:43,speed:0,maxSpeed:7,next:lane('j','b')};
  sim.vehicles.push(side,main);
  for(let i=0;i<8/dt&&main.edge!==lane('j','b');i++){
   const speed=main.speed;
   sim.update(dt);
   assert.equal(main.speed,Math.min(7,speed+2*dt),'clear main road keeps accelerating');
   assert.equal(side.along,43,'joining car stays at the line');
  }
  assert.equal(main.edge,lane('j','b'));
 }
});

test('a right turn from a short link waits for the oncoming main road car without braking it',()=>{
 const pts={...points,k:{x:12,z:0},d:{x:12,z:-50}};
 const roads=[{id:'main',roadType:'distributor',nodes:['a','j','k','b'],segments:Array.from({length:3},()=>({kind:'line'}))},
  ...['j','k'].map((node,i)=>({id:'minor'+i,roadType:'service',nodes:[node,i?'d':'c'],segments:[{kind:'line'}]}))];
 for(const dt of [.1,1/30])for(const start of [20,33]){
  const sim=createTrafficSimulation(pts,roads,{count:0});
  const lane=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
  function add(id,nodes,along){
   const edges=nodes.slice(1).map((to,i)=>lane(nodes[i],to));
   const car={id,edge:edges[0],along,speed:7,maxSpeed:7,next:edges[1],
    journey:{edges,index:0,history:[],traceStart:along,destination:{edge:edges.at(-1),along:30}}};
   sim.vehicles.push(car);
   return car;
  }
  const turn=add('turn',['b','k','j','c'],30);
  const main=add('main',['a','j','k','b'],start);
  for(let i=0;i<12/dt&&main.edge!==lane('k','b');i++){
   sim.update(dt);
   assert.equal(main.speed,7,'through traffic keeps its speed');
   assert.notEqual(turn.edge,lane('j','c'));
   assert.ok(!rectanglesOverlap({...turn,w:2.1,d:4.4},{...main,w:2.1,d:4.4}));
  }
  assert.equal(main.edge,lane('k','b'));
  for(let i=0;i<10/dt&&turn.edge!==lane('j','c');i++)sim.update(dt);
  assert.equal(turn.edge,lane('j','c'));
 }
});

test('a left turn into a service road clears the opposing residential lane at speed',()=>{
 const roads=[ways[0],{...ways[1],roadType:'service'}];
 for(const start of [32,39]){
  const sim=createTrafficSimulation(points,roads,{count:0});
  const lane=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
  const left={id:'left',edge:lane('a','j'),along:39,speed:7,maxSpeed:7,next:lane('j','c')};
  const through={id:'through',edge:lane('b','j'),along:start,speed:9,maxSpeed:9,next:lane('j','a')};
  sim.vehicles.push(left,through);
  for(let i=0;i<100&&(left.edge!==lane('j','c')||through.edge!==lane('j','a'));i++){
   sim.update(1/30);
   assert.equal(through.speed,9);
   assert.ok(left.speed>4);
   assert.ok(!rectanglesOverlap({...left,w:2.1,d:4.4},{...through,w:2.1,d:4.4}));
  }
  assert.equal(left.edge,lane('j','c'));
  assert.equal(through.edge,lane('j','a'));
 }
});

test('a minor road car takes a clear left turn while traffic passes in the far lane',()=>{
 const roads=ways.map(way=>({...way,roadType:'distributor'}));
 const sim=createTrafficSimulation(points,roads,{count:0});
 const lane=(a,b)=>sim.graph.edges.find(e=>e.from===a&&e.to===b);
 const left={id:'left',edge:lane('c','j'),along:43,speed:0,maxSpeed:7,next:lane('j','b')};
 const far={id:'far',edge:lane('b','j'),along:28,speed:7,maxSpeed:7,next:lane('j','a')};
 sim.vehicles.push(left,far);
 for(let i=0;i<120&&left.edge!==lane('j','b');i++){
  sim.update(1/30);
  assert.ok(left.speed>0,'no waiting for traffic that does not cross the turn');
  assert.equal(far.speed,7);
  assert.ok(!rectanglesOverlap({...left,w:2.1,d:4.4},{...far,w:2.1,d:4.4}));
 }
 assert.equal(left.edge,lane('j','b'));
});

test('a standing queue pulls away together once the lead car moves',()=>{
 const sim=createTrafficSimulation(points,ways,{count:0});
 const edge=sim.graph.edges.find(e=>e.from==='a'&&e.to==='j');
 const exit=sim.graph.edges.find(e=>e.from==='j'&&e.to==='b');
 for(let i=0;i<4;i++)sim.vehicles.push({id:String(i),edge,along:25-6.9*i,speed:0,maxSpeed:7,next:exit});
 for(let i=0;i<30;i++){
  sim.update(1/30);
  for(let j=1;j<4;j++)assert.ok(sim.vehicles[j-1].along-sim.vehicles[j].along>=6.899);
 }
 assert.ok(sim.vehicles[3].speed>1.5,'the fourth car accelerates within the first second');
});

test('a moving leader clears the exit without forcing a stop on the main road',()=>{
 const sim=createTrafficSimulation(points,ways,{count:0});
 const lane=(a,b)=>sim.graph.edges.find(e=>e.from===a&&e.to===b);
 const leader={id:'leader',edge:lane('j','b'),along:8,speed:7,maxSpeed:7,next:null};
 const follower={id:'follower',edge:lane('a','j'),along:43,speed:7,maxSpeed:7,next:lane('j','b')};
 sim.vehicles.push(leader,follower);
 for(let i=0;i<60&&follower.edge!==leader.edge;i++){
  sim.update(1/30);
  assert.equal(follower.speed,7);
  assert.ok(leader.x-follower.x>=6.9);
 }
 assert.equal(follower.edge,leader.edge);
});

test('a single-track road drains for a waiting car before another convoy enters',()=>{
 const pts={a:{x:-80,z:0},j:{x:0,z:0},k:{x:50,z:0},b:{x:130,z:0}};
 const roads=['aj','jk','kb'].map((id,i)=>({id,nodes:[...id],roadType:i===1?'service':'residential',segments:[{kind:'line'}]}));
 const sim=createTrafficSimulation(pts,roads,{count:0});
 const lane=(a,b)=>sim.graph.edges.find(e=>e.from===a&&e.to===b);
 const inside={id:'inside',edge:lane('j','k'),along:15,speed:7,maxSpeed:7,next:lane('k','b')};
 const waiting={id:'waiting',edge:lane('b','k'),along:73,speed:0,maxSpeed:7,next:lane('k','j')};
 const following={id:'following',edge:lane('a','j'),along:55,speed:7,maxSpeed:7,next:lane('j','k')};
 sim.vehicles.push(inside,waiting,following);
 for(let i=0;i<400&&waiting.edge!==lane('k','j');i++){
  sim.update(1/30);
  assert.equal(following.edge,lane('a','j'));
  assert.ok(inside.speed>0);
 }
 assert.equal(waiting.edge,lane('k','j'));
 for(let i=0;i<500&&following.edge!==lane('j','k');i++)sim.update(1/30);
 assert.equal(following.edge,lane('j','k'));
});
