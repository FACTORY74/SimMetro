import test from 'node:test';
import assert from 'node:assert/strict';
import {initialTownWorld} from '../src/world/starter-town.js';
import {generateTown} from '../src/world/town-generator.js';
import {createTrafficSimulation,trafficJourneyTrace} from '../src/world/traffic.js';
import {rectanglesOverlap} from '../src/world/driving.js';
import {parkingBays} from '../src/world/parking.js';
import {createResidentJourneyPlanner,trafficTurnChoices} from '../src/world/traffic-journeys.js';

test('resident routes take a loop rather than reversing at a junction',()=>{
 const points={a:{x:-60,z:0},j:{x:0,z:0},b:{x:60,z:0},c:{x:30,z:60}};
 const way=(id,nodes)=>({id,roadType:'residential',nodes,segments:[{kind:'line'}]});
 const sim=createTrafficSimulation(points,[way('approach',['a','j']),way('east',['j','b']),way('north',['b','c']),way('west',['c','j'])],{count:0});
 const edge=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
 const planner=createResidentJourneyPlanner(sim.graph,[],{households:[],workplaces:[],residents:[]});
 planner.places.set('start',{anchors:[{edge:edge('a','j'),along:20,distance:0}]});
 planner.places.set('end',{anchors:[{edge:edge('j','a'),along:20,distance:0}]});
 const trip=planner.trip('start','end');
 assert.ok(trip);
 assert.ok(trip.edges.length>=5);
 for(let i=1;i<trip.edges.length;i++){
  assert.ok(trafficTurnChoices(sim.graph,trip.edges[i-1]).includes(trip.edges[i]));
  assert.notEqual(trip.edges[i-1].from,trip.edges[i].to);
 }
});

test('resident routes can return to an earlier point on the same lane via a loop',()=>{
 const points={a:{x:0,z:0},b:{x:60,z:0},c:{x:60,z:60},d:{x:0,z:60}};
 const way=(id,nodes)=>({id,roadType:'residential',nodes,segments:[{kind:'line'}]});
 const sim=createTrafficSimulation(points,[way('ab',['a','b']),way('bc',['b','c']),way('cd',['c','d']),way('da',['d','a'])],{count:0});
 const edge=sim.graph.edges.find(e=>e.from==='a'&&e.to==='b');
 const planner=createResidentJourneyPlanner(sim.graph,[],{households:[],workplaces:[],residents:[]});
 planner.places.set('start',{anchors:[{edge,along:40,distance:0}]});
 planner.places.set('end',{anchors:[{edge,along:20,distance:0}]});
 const trip=planner.trip('start','end');
 assert.ok(trip);
 assert.equal(trip.edges[0],edge);
 assert.equal(trip.edges.at(-1),edge);
 for(let i=1;i<trip.edges.length;i++)assert.notEqual(trip.edges[i-1].from,trip.edges[i].to);
});

test('resident cars travel between their homes, workplaces and shops and return home',()=>{
 const world=initialTownWorld(),town=generateTown(world.records);
 const sim=createTrafficSimulation(world.points,world.ways,{count:36,seed:7401,scaleToRoads:true,residentTown:{records:world.records,town}});
 const people=new Map(town.residents.map(person=>[person.id,person]));
 const households=new Map(town.households.map(home=>[home.id,home]));
 const workplaces=new Map(town.workplaces.map(work=>[work.id,work]));
 const shops=new Set(town.workplaces.filter(work=>work.kind==='retail'||work.kind==='cafe').map(work=>work.buildingId));
 assert.ok(sim.vehicles.length>=20);
 assert.equal(new Set(sim.vehicles.map(car=>car.driver.id)).size,sim.vehicles.length);
 const arrivals=new Map(),returns=new Set();
 for(let tick=0;tick<9000;tick++){
  sim.update(.1);
  for(const car of sim.vehicles){
   const person=people.get(car.driver.id),home=households.get(person.householdId).homeId;
   assert.equal(car.driver.home,home);
   if(car.parked){
    if(car.place===home&&arrivals.has(car.id))returns.add(car.id);
    else if(car.place!==home)arrivals.set(car.id,car.place);
   }else{
    const journey=car.journey;
    assert.ok(journey);
    assert.ok(journey.start.distance<30&&journey.destination.distance<30,'journeys use roads near their buildings');
    assert.ok(journey.fromId===home||journey.toId===home);
    if(journey.fromId===home){
     const work=workplaces.get(person.workplaceId)?.buildingId;
     assert.ok(journey.toId===work||shops.has(journey.toId));
    }
    if(!car.edge.connector)assert.equal(car.edge,journey.edges[journey.index]);
    for(let i=1;i<journey.edges.length;i++)assert.equal(journey.edges[i-1].to,journey.edges[i].from);
   }
  }
 }
 assert.ok(arrivals.size>=20,'residents reach their destinations');
 assert.ok(returns.size>=15,'residents subsequently return home');
});

test('a resident does not drive without a reachable return journey',()=>{
 const records=[
  {id:'home',kind:'house',x:10,z:5,yaw:0,seed:1},
  {id:'shop',kind:'retail',x:90,z:5,yaw:0,seed:2}
 ];
 const points={a:{x:0,z:0},b:{x:100,z:0}};
 const ways=[{id:'one-way',roadType:'mapped',osm:{tags:{highway:'residential',oneway:'yes'}},nodes:['a','b'],segments:[{kind:'line'}]}];
 const town=generateTown(records);
 const sim=createTrafficSimulation(points,ways,{count:10,residentTown:{records,town}});
 assert.equal(sim.vehicles.length,0);
});

test('a resident reroutes around a blocked exit without changing destination',()=>{
 const world=initialTownWorld(),town=generateTown(world.records);
 const sim=createTrafficSimulation(world.points,world.ways,{count:1,seed:7401,residentTown:{records:world.records,town}});
 const car=sim.vehicles[0],destination=car.journey.toId,blocked=car.journey.edges[1];
 assert.ok(blocked);
 car.along=car.edge.length-8;car.speed=0;
 sim.vehicles.push({id:'blocker',edge:blocked,along:3,speed:0,maxSpeed:0});
 sim.update(.1);
 assert.equal(car.journey.toId,destination);
 assert.notEqual(car.next,blocked);
 assert.equal(car.journey.edges.at(-1),car.journey.destination.edge);
});

test('journey trace follows the travelled and remaining roads across junctions',()=>{
 const world=initialTownWorld(),town=generateTown(world.records);
 const sim=createTrafficSimulation(world.points,world.ways,{count:1,seed:7401,residentTown:{records:world.records,town}});
 const car=sim.vehicles[0],origin={x:car.x,z:car.z},destination=car.journey.toId;
 let trace;
 for(let i=0;i<2000;i++){
  sim.update(.05);
  if(car.parked)break;
  if(car.journey.history.length>=2){trace=trafficJourneyTrace(car);break;}
 }
 assert.ok(trace,'journey crossed at least one junction');
 const near=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)<1e-6;
 assert.ok(near(trace.red[0],origin));
 assert.ok(near(trace.red.at(-1),car));
 assert.ok(near(trace.green[0],car));
 assert.equal(trace.toId,destination);
 assert.ok(trace.red.length>2&&trace.green.length>2);
 const end=trace.green.at(-1);
 for(let i=0;i<5000&&!car.parked;i++)sim.update(.05);
 assert.ok(car.parked);
 assert.equal(car.place,destination);
 assert.ok(near(end,car),'green line ends at the actual arrival point');
 assert.equal(trafficJourneyTrace(car),null);
});

test('rerouting preserves the road already travelled in the red trace',()=>{
 const world=initialTownWorld(),town=generateTown(world.records);
 const sim=createTrafficSimulation(world.points,world.ways,{count:1,seed:7401,residentTown:{records:world.records,town}});
 const car=sim.vehicles[0],origin={x:car.x,z:car.z},destination=car.journey.toId;
 for(let i=0;i<2000;i++){
  sim.update(.05);
  if(!car.edge.connector&&car.journey?.history.length>=2&&car.journey.index+1<car.journey.edges.length)break;
 }
 assert.ok(car.journey?.history.length>=2);
 const blocked=car.journey.edges[car.journey.index+1];
 assert.ok(blocked);
 car.along=car.edge.length-8;car.speed=0;
 sim.vehicles.push({id:'blocker',edge:blocked,along:3,speed:0,maxSpeed:0});
 sim.update(.1);
 const trace=trafficJourneyTrace(car);
 assert.notEqual(car.next,blocked);
 assert.equal(trace.toId,destination);
 assert.ok(Math.hypot(trace.red[0].x-origin.x,trace.red[0].z-origin.z)<1e-6);
 assert.ok(Math.hypot(trace.red.at(-1).x-car.x,trace.red.at(-1).z-car.z)<1e-6);
});

test('cars drive between reserved bays and wait for an occupied destination',()=>{
 const world=initialTownWorld();
 const records=world.records.filter(record=>['house:1','house:2','business:0'].includes(record.id));
 const town=generateTown(records);
 town.residents=town.households.map(home=>town.residents.find(person=>person.householdId===home.id));
 for(const person of town.residents)person.workplaceId=town.workplaces[0].id;
 const parking=world.features.filter(feature=>['parking:house:1','parking:house:2','parking:business:0/0'].includes(feature.id));
 const sim=createTrafficSimulation(world.points,world.ways,{count:2,seed:1,residentTown:{records,town,parking}});
 assert.equal(sim.vehicles.length,2);
 const origins=new Map(sim.vehicles.map(car=>[car.id,{x:car.x,z:car.z}]));
 const arrivals=new Set(),returns=new Set(),departures=new Set();
 let waited=false,entered=false;
 for(let i=0;i<1800;i++){
  const before=sim.vehicles.map(car=>({x:car.x,z:car.z}));
  sim.update(.1);
  const reserved=sim.vehicles.filter(car=>car.journey?.toId==='business:0'||car.parked&&car.place==='business:0'||
   car.phase==='departing'&&car.place==='business:0');
  assert.ok(reserved.length<=1,'the destination bay cannot be double-booked');
  for(const [index,car] of sim.vehicles.entries()){
   assert.ok(Math.hypot(car.x-before[index].x,car.z-before[index].z)<1.1,'parking and road transitions are continuous');
   if(car.parked){
    assert.ok(Math.hypot(car.x-car.spot.x,car.z-car.spot.z)<1e-6);
    if(car.place==='business:0')arrivals.add(car.id);
    if(car.place===car.driver.home&&arrivals.has(car.id))returns.add(car.id);
    if(reserved.length&&reserved[0]!==car&&car.place===car.driver.home&&car.parkedTime<=0)waited=true;
   }else{
    const trace=trafficJourneyTrace(car);
    if(car.phase==='departing'&&car.place===car.driver.home&&!departures.has(car.id)){
     assert.ok(Math.hypot(trace.red[0].x-origins.get(car.id).x,trace.red[0].z-origins.get(car.id).z)<1e-6);
     departures.add(car.id);
    }
    if(car.phase==='arriving'){
     entered=true;
     assert.ok(Math.hypot(trace.green.at(-1).x-car.journey.destination.spot.x,trace.green.at(-1).z-car.journey.destination.spot.z)<1e-6);
    }
   }
  }
 }
 assert.ok(waited&&entered);
 assert.equal(arrivals.size,2);
 assert.equal(returns.size,2);
});

test('existing parked cars and visitors use bays beside short connected roads',()=>{
 const points={a:{x:-100,z:0},j:{x:0,z:0},k:{x:10,z:0},l:{x:20,z:0},b:{x:100,z:0}};
 const ways=[{id:'road',roadType:'residential',nodes:['a','j','k','l','b'],segments:Array.from({length:4},()=>({kind:'line'}))}];
 const records=[{id:'home',kind:'house',x:70,z:10,yaw:0,seed:1}],town=generateTown(records);
 const lot={id:'lot',kind:'patch-parking',points:[{x:10,z:-3},{x:0,z:-3},{x:0,z:-8},{x:10,z:-8}]};
 const bay=parkingBays(lot)[0],source={id:'parked-car',kind:'hatchback',x:bay.x,z:bay.z,yaw:bay.yaw,seed:42};
 const sim=createTrafficSimulation(points,ways,{count:0,residentTown:{records,town},parkingVisits:{features:[lot],records:[source]}});
 const original=sim.vehicles.find(car=>car.sourceId===source.id),visitor=sim.vehicles.find(car=>!car.sourceId);
 assert.ok(original&&visitor);
 assert.equal(original.seed,source.seed);
 assert.ok(original.parked&&original.visibleParked);
 assert.ok(original.edge.length<20,'the bay uses the adjacent short road');
 const departed=new Set(),arrived=new Set();
 let visitorParkedTime=0;
 for(let i=0;i<1800;i++){
  const before=sim.vehicles.map(car=>({x:car.x,z:car.z,visible:!car.parked||car.visibleParked}));
  sim.update(.1);
  for(const [index,car] of sim.vehicles.entries()){
   if(car.phase==='departing')departed.add(car.id);
   if(car.parked&&car.place===lot.id&&departed.size)arrived.add(car.id);
   if(before[index].visible&&(!car.parked||car.visibleParked))
    assert.ok(Math.hypot(car.x-before[index].x,car.z-before[index].z)<1.1,'visible movement is continuous');
  }
  const parked=sim.vehicles.filter(car=>car.parked&&car.visibleParked);
  assert.equal(new Set(parked.map(car=>car.spot.id)).size,parked.length,'bays cannot be shared');
  if(visitor.parked&&visitor.visibleParked)visitorParkedTime+=.1;
  const visible=sim.vehicles.filter(car=>!car.parked||car.visibleParked);
  if(visible.length===2)assert.ok(!rectanglesOverlap({...visible[0],w:2.1,d:4.4},{...visible[1],w:2.1,d:4.4}),'cars remain separated');
 }
 assert.ok(departed.has(original.id),'the original car leaves');
 assert.ok(arrived.has(original.id),'the original car returns');
 assert.ok(arrived.has(visitor.id),'another car parks');
 assert.ok(visitorParkedTime>=8,'the visitor stays parked for a time');
});

test('a visitor reaches a bay at the end of a short road instead of driving past it',()=>{
 const points={a:{x:-100,z:0},j:{x:0,z:0},k:{x:10,z:0},l:{x:20,z:0},b:{x:100,z:0}};
 const ways=[{id:'road',roadType:'residential',nodes:['a','j','k','l','b'],segments:Array.from({length:4},()=>({kind:'line'}))}];
 const records=[{id:'home',kind:'house',x:70,z:10,yaw:0,seed:1}],town=generateTown(records);
 const lot={id:'lot',kind:'patch-parking',points:[{x:2.5,z:-3},{x:0,z:-3},{x:0,z:-8},{x:2.5,z:-8}]};
 const sim=createTrafficSimulation(points,ways,{count:0,residentTown:{records,town},parkingVisits:{features:[lot],records:[]}});
 const visitor=sim.vehicles[0];
 assert.ok(visitor);
 for(let i=0;i<2000&&!(visitor.parked&&visitor.place===lot.id);i++)sim.update(.1);
 assert.ok(visitor.parked&&visitor.place===lot.id,'the visitor parks in the bay');
});

test('a visitor does not set off for a bay with an obstructed parking manoeuvre',()=>{
 const points={a:{x:-100,z:0},j:{x:0,z:0},k:{x:10,z:0},l:{x:20,z:0},b:{x:100,z:0}};
 const ways=[{id:'road',roadType:'residential',nodes:['a','j','k','l','b'],segments:Array.from({length:4},()=>({kind:'line'}))}];
 const records=[{id:'home',kind:'house',x:70,z:10,yaw:0,seed:1}],town=generateTown(records);
 const lot={id:'lot',kind:'patch-parking',points:[{x:10,z:-3},{x:0,z:-3},{x:0,z:-8},{x:10,z:-8}]};
 const create=()=>createTrafficSimulation(points,ways,{count:0,residentTown:{records,town},parkingVisits:{features:[lot],records:[]}});
 const clear=create(),first=clear.vehicles[0];
 first.parkedTime=0;clear.update(.1);
 assert.ok(first.journey);
 const bay=first.journey.destination.spot.id,path=first.journey.arrival;
 const obstruction=path.segments[Math.floor(path.segments.length/2)].a;
 const blocked=create(),visitor=blocked.vehicles[0];
 blocked.vehicles.push({id:'obstruction',edge:visitor.edge,along:visitor.along,parked:true,visibleParked:true,parkedTime:Infinity,...obstruction});
 visitor.parkedTime=0;blocked.update(.1);
 assert.notEqual(visitor.journey?.destination.spot.id,bay);
});

test('a busy starter town keeps parking manoeuvres clear and journeys moving',()=>{
 const world=initialTownWorld(),town=generateTown(world.records);
 const parking=world.features.filter(feature=>feature.kind==='patch-parking');
 const sim=createTrafficSimulation(world.points,world.ways,{count:36,seed:7401,scaleToRoads:true,residentTown:{records:world.records,town,parking}});
 const arrivals=new Set(),returns=new Set();
 let distance=0;
 for(let tick=0;tick<4500;tick++){
  const before=sim.vehicles.map(car=>({x:car.x,z:car.z}));
  sim.update(.1);
  for(const [i,car] of sim.vehicles.entries()){
   if(tick>=3900)distance+=Math.hypot(car.x-before[i].x,car.z-before[i].z);
   if(car.parked&&car.place!==car.driver.home)arrivals.add(car.id);
   if(car.parked&&car.place===car.driver.home&&arrivals.has(car.id))returns.add(car.id);
   for(const other of sim.vehicles.slice(0,i)){
    if(!car.parked&&!other.parked&&car.phase==='driving'&&other.phase==='driving')continue;
    assert.equal(rectanglesOverlap({...car,w:2.1,d:4.4},{...other,w:2.1,d:4.4}),false,'cars do not overlap while parking');
   }
  }
 }
 assert.ok(arrivals.size>=20&&returns.size>=15,'cars reach spaces and return home');
 assert.ok(distance/(60*sim.vehicles.length)>.5,'the town does not lock up');
});
