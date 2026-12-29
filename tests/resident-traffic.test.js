import test from 'node:test';
import assert from 'node:assert/strict';
import {initialTownWorld} from '../src/world/starter-town.js';
import {generateTown} from '../src/world/town-generator.js';
import {createTrafficSimulation} from '../src/world/traffic.js';
import {trafficJourneyTrace} from '../src/world/traffic-trace.js';
import {rectanglesOverlap} from '../src/world/driving.js';
import {trafficVehicleSize} from '../src/world/traffic-rules.js';
import {parkingBays,parkingVisitInputs} from '../src/world/parking.js';
import {createResidentJourneyPlanner,trafficTurnChoices} from '../src/world/traffic-journeys.js';
import {sitePlan} from '../src/assets/buildings/service-plan.js';

test('station visitors park beside pumps or at chargers and return home without a drawn lot',()=>{
 const points={a:{x:-100,z:0},b:{x:100,z:0}};
 const ways=[{id:'road',roadType:'residential',nodes:['a','b'],segments:[{kind:'line'}]}];
 const records=[{id:'home',kind:'house',x:70,z:10,yaw:0,seed:1}],town=generateTown(records);
 for(const kind of ['petrol-station','charging-station']){
  const station={kind,id:'station',x:0,z:kind==='petrol-station'?-13:-9,yaw:0,seed:2};
  const parkingVisits=parkingVisitInputs([...records,station],[]);
  const sim=createTrafficSimulation(points,ways,{count:0,residentTown:{records,town},parkingVisits});
  const bays=parkingBays(station),visited=new Set(),visitor=sim.vehicles[0];
  assert.equal(bays.length,kind==='petrol-station'?2:4);
  assert.ok(visitor);
  const {colliders}=sitePlan(kind,station.seed);
  let returned=false;
  for(let i=0;i<18000&&visited.size<bays.length;i++){
   sim.update(.1);
   if(visitor.parked&&visitor.place===station.id){
    visited.add(visitor.spot.id);
    assert.ok(visitor.visibleParked);
   }
   if(visited.size&&visitor.parked&&visitor.place==='home')returned=true;
   if(visitor.z<-2){
    const car={x:visitor.x,z:visitor.z-station.z,yaw:visitor.yaw,w:2.1,d:4.45};
    for(const b of colliders)assert.ok(!rectanglesOverlap(car,{...b,yaw:0}),kind);
   }
  }
  assert.ok(returned);
  assert.deepEqual(visited,new Set(bays.map(b=>b.id)));
 }
});

test('rotated stations use the approach road even when a road behind the pumps is closer',()=>{
 const points={a:{x:15,z:-80},b:{x:15,z:80},c:{x:-10,z:-80},d:{x:-10,z:80}};
 const ways=[['a','b'],['c','d']].map((nodes,i)=>({id:i?'rear':'front',nodes,roadType:'residential',segments:[{kind:'line'}]}));
 const {graph}=createTrafficSimulation(points,ways,{count:0});
 const stations=['petrol-station','charging-station'].map(kind=>({kind,id:kind,x:0,z:0,yaw:Math.PI/2,seed:1}));
 const {places}=createResidentJourneyPlanner(graph,[],{households:[],residents:[],workplaces:[]},undefined,stations);
 for(const {id} of stations){
  const {bays,anchors}=places.get(id);
  assert.equal(bays.length,id==='charging-station'?6:2);
  assert.ok(bays.every(bay=>anchors.some(a=>a.spot===bay)));
  assert.ok(anchors.every(a=>a.edge.wayId==='front'));
 }
});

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

test('explicit parking works at either end of a journey with an off-screen fallback at the other',()=>{
 const world=initialTownWorld();
 const records=world.records.filter(record=>['house:1','business:0'].includes(record.id));
 const town=generateTown(records);
 town.residents=town.residents.slice(0,1);
 town.residents[0].workplaceId=town.workplaces[0].id;
 for(const buildingId of ['house:1','business:0']){
  const original=world.features.find(feature=>feature.id===`parking:${buildingId}`||feature.id===`parking:${buildingId}/0`);
  const parking=[{...original,id:'manual-bay',buildingId}];
  const sim=createTrafficSimulation(world.points,world.ways,{count:1,seed:1,residentTown:{records,town,parking}});
  const car=sim.vehicles[0];
  assert.ok(car);
  let parkedAtBay=false,parkedOffscreen=false,returned=false;
  for(let i=0;i<3500;i++){
   sim.update(.1);
   if(car.parked&&car.place===buildingId&&car.visibleParked)parkedAtBay=true;
   if(car.parked&&car.place!==buildingId&&!car.visibleParked)parkedOffscreen=true;
   if(parkedAtBay&&parkedOffscreen&&car.parked&&car.place===car.driver.home){returned=true;break;}
  }
  assert.ok(parkedAtBay,`${buildingId} uses its drawn bay`);
  assert.ok(parkedOffscreen,'the other end retains off-screen parking');
  assert.ok(returned,'the resident returns home');
 }
});

test('a stationary placed car overlapping a linked bay prevents its reservation',()=>{
 const world=initialTownWorld();
 const records=world.records.filter(record=>['house:1','business:0'].includes(record.id));
 const town=generateTown(records);
 town.residents=town.residents.slice(0,1);
 town.residents[0].workplaceId=town.workplaces[0].id;
 const original=world.features.find(feature=>feature.id==='parking:business:0/0');
 const parking=[{...original,id:'manual-bay',buildingId:'business:0'}];
 const bay=parkingBays(parking[0])[0];
 for(const offset of [0,1.1]){
  const sim=createTrafficSimulation(world.points,world.ways,{count:1,seed:1,
   residentTown:{records,town,parking,parkingRecords:[{id:'placed-car',kind:'hatchback',x:bay.x+offset,z:bay.z,yaw:bay.yaw}]}});
  const car=sim.vehicles[0];
  assert.ok(car);
  for(let i=0;i<200;i++)sim.update(.1);
  assert.ok(car.parked&&!car.visibleParked);
  assert.equal(car.place,car.driver.home);
  assert.equal(car.journey,undefined);
 }
});

test('legacy lot cars use linked home bays and return without sharing spaces',()=>{
 const points={a:{x:-100,z:0},j:{x:0,z:0},k:{x:10,z:0},l:{x:20,z:0},b:{x:100,z:0}};
 const ways=[{id:'road',roadType:'residential',nodes:['a','j','k','l','b'],segments:Array.from({length:4},()=>({kind:'line'}))}];
 const records=[{id:'home',kind:'house',x:70,z:10,yaw:0,seed:1},{id:'business',kind:'retail',x:0,z:-12,yaw:0,seed:2}];
 const town=generateTown(records);
 const home={id:'home-bay',kind:'patch-parking',buildingId:'home',points:[{x:70,z:3},{x:80,z:3},{x:80,z:8},{x:70,z:8}]};
 const lot={id:'lot',kind:'patch-parking',buildingId:'business',points:[{x:10,z:-3},{x:0,z:-3},{x:0,z:-8},{x:10,z:-8}]};
 const bay=parkingBays(lot)[0],source={id:'parked-car',kind:'hatchback',x:bay.x,z:bay.z,yaw:bay.yaw,seed:42};
 const sim=createTrafficSimulation(points,ways,{count:0,residentTown:{records,town,parking:[home,lot],parkingRecords:[source]},
  parkingVisits:{features:[lot],records:[source]}});
 const original=sim.vehicles.find(car=>car.sourceId===source.id);
 assert.ok(original);
 let homeReached=false,returned=false;
 for(let i=0;i<4000;i++){
  sim.update(.1);
  const parked=sim.vehicles.filter(car=>car.parked&&car.visibleParked);
  assert.equal(new Set(parked.map(car=>car.spot.id)).size,parked.length);
  if(original.parked&&original.place==='home'&&original.visibleParked)homeReached=true;
  if(homeReached&&original.parked&&original.place==='lot'&&original.visibleParked){returned=true;break;}
 }
 assert.ok(homeReached,'the original lot car reaches a linked home bay');
 assert.ok(returned,'the original car returns to the linked lot');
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
 const segment=original.edge.segments.find(part=>original.along<=part.start+part.span);
 const anchorX=segment.a.x+segment.dx*(original.along-segment.start);
 assert.ok(anchorX>=0&&anchorX<=10,'the bay uses the adjacent section of road');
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

test('all drawn parking areas are included in visitor inputs',()=>{
 const lot=(id,x,buildingId)=>({id,kind:'patch-parking',buildingId,
  points:[{x,z:-3},{x:x+5,z:-3},{x:x+5,z:-8},{x,z:-8}]});
 const linked=lot('linked',0,'business'),unlinked=lot('unlinked',30);
 const spot=parkingBays(unlinked)[0];
 const parked={id:'parked',kind:'hatchback',x:spot.x,z:spot.z},elsewhere={id:'elsewhere',kind:'hatchback',x:1000,z:1000};
 const inputs=parkingVisitInputs([parked,elsewhere],[linked,unlinked,{id:'grass',kind:'patch-gravel'}]);
 assert.deepEqual(inputs.features.map(feature=>feature.id),['linked','unlinked']);
 assert.deepEqual(inputs.records,[parked]);
});

test('a visitor uses every accessible bay over repeated visits',()=>{
 const points={a:{x:-100,z:0},b:{x:100,z:0}};
 const ways=[{id:'road',roadType:'residential',nodes:['a','b'],segments:[{kind:'line'}]}];
 const records=[{id:'home',kind:'house',x:70,z:10,yaw:0,seed:1}],town=generateTown(records);
 const lot={id:'lot',kind:'patch-parking',points:[{x:10,z:-3},{x:0,z:-3},{x:0,z:-8},{x:10,z:-8}]};
 const bays=parkingBays(lot),sim=createTrafficSimulation(points,ways,{count:0,residentTown:{records,town},
  parkingVisits:{features:[lot],records:[]}});
 const visitor=sim.vehicles[0],visited=new Set();
 assert.ok(visitor);
 for(let i=0;i<18000&&visited.size<bays.length;i++){
  sim.update(.1);
  if(visitor.parked&&visitor.place===lot.id)visited.add(visitor.spot.id);
 }
 assert.deepEqual([...visited].sort(),bays.map(bay=>bay.id).sort());
});

test('one visitor serves multiple reachable parking areas when only one home bay is free',()=>{
 const points={a:{x:-100,z:0},b:{x:100,z:0}};
 const ways=[{id:'road',roadType:'residential',nodes:['a','b'],segments:[{kind:'line'}]}];
 const records=[{id:'home',kind:'house',x:70,z:10,yaw:0,seed:1}],town=generateTown(records);
 const home={id:'home-bay',kind:'patch-parking',buildingId:'home',
  points:[{x:70,z:3},{x:72.5,z:3},{x:72.5,z:8},{x:70,z:8}]};
 const lots=[-30,-10,10].map((x,i)=>({id:`lot-${i}`,kind:'patch-parking',
  points:[{x:x+2.5,z:-3},{x,z:-3},{x,z:-8},{x:x+2.5,z:-8}]}));
 const sim=createTrafficSimulation(points,ways,{count:0,residentTown:{records,town,parking:[home]},
  parkingVisits:{features:lots,records:[]}});
 const visitors=sim.vehicles.filter(car=>car.parkingVisit),visited=new Set();
 assert.equal(visitors.length,1);
 for(let i=0;i<24000&&visited.size<lots.length;i++){
  sim.update(.1);
  const car=visitors[0];
  if(car.parked&&lots.some(lot=>lot.id===car.place))visited.add(car.place);
 }
 assert.deepEqual([...visited].sort(),lots.map(lot=>lot.id).sort());
});

test('resident journeys use every accessible bay at a linked destination',()=>{
 const points={a:{x:-100,z:0},b:{x:100,z:0}};
 const ways=[{id:'road',roadType:'residential',nodes:['a','b'],segments:[{kind:'line'}]}];
 const records=[{id:'home',kind:'house',x:70,z:10,yaw:0,seed:1},{id:'shop',kind:'retail',x:5,z:-12,yaw:0,seed:2}];
 const town=generateTown(records);
 town.residents=town.residents.slice(0,1);
 town.residents[0].workplaceId=town.workplaces[0].id;
 const lot={id:'lot',kind:'patch-parking',buildingId:'shop',points:[{x:10,z:-3},{x:0,z:-3},{x:0,z:-8},{x:10,z:-8}]};
 const bays=parkingBays(lot),sim=createTrafficSimulation(points,ways,{count:1,residentTown:{records,town,parking:[lot]}});
 const car=sim.vehicles[0],visited=new Set();
 assert.ok(car);
 for(let i=0;i<18000&&visited.size<bays.length;i++){
  sim.update(.1);
  if(car.parked&&car.place==='shop')visited.add(car.spot.id);
 }
 assert.deepEqual([...visited].sort(),bays.map(bay=>bay.id).sort());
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

test('light trucks and vans circulate with resident traffic without occupying car-sized bays',()=>{
 const world=initialTownWorld(),town=generateTown(world.records);
 const parking=world.features.filter(feature=>feature.kind==='patch-parking');
 const sim=createTrafficSimulation(world.points,world.ways,{count:36,seed:7401,lightTrucks:4,vans:3,scaleToRoads:true,
  residentTown:{records:world.records,town,parking}});
 const trucks=sim.vehicles.filter(vehicle=>vehicle.kind==='light-truck');
 const vans=sim.vehicles.filter(vehicle=>vehicle.kind==='van');
 assert.equal(trucks.length,4);
 assert.equal(vans.length,3);
 const commercial=[...trucks,...vans];
 let distance=0;
 for(let tick=0;tick<1000;tick++){
  const before=commercial.map(({x,z})=>({x,z}));
  sim.update(.1);
  for(const [index,truck] of commercial.entries()){
   distance+=Math.hypot(truck.x-before[index].x,truck.z-before[index].z);
   assert.ok(!truck.parked&&!truck.spot);
   for(const other of sim.vehicles){
    if(other===truck||other.parked&&!other.visibleParked)continue;
    assert.equal(rectanglesOverlap({...truck,...trafficVehicleSize(truck)},{...other,...trafficVehicleSize(other)}),false);
   }
  }
 }
 assert.ok(distance/commercial.length>100,'commercial vehicles continue to travel');
});

test('a parked hatchback skips a fully reserved home and cycles through a blind parking aisle',()=>{
 const points={a:{x:-80,z:0},j:{x:0,z:0},b:{x:80,z:0},k:{x:0,z:48}};
 const ways=[{id:'main',roadType:'residential',nodes:['a','j','b'],segments:[{kind:'line'},{kind:'line'}]},
  {id:'aisle',roadType:'residential',nodes:['j','k'],segments:[{kind:'line'}]}];
 const records=[{id:'near',kind:'house',x:20,z:10,yaw:0,seed:1},{id:'free',kind:'house',x:-60,z:10,yaw:0,seed:2}];
 const home={id:'home',buildingId:'near',kind:'patch-parking',
  points:[{x:20,z:3},{x:22.5,z:3},{x:22.5,z:8},{x:20,z:8}]};
 const lot={id:'lot',kind:'patch-parking',
  points:[{x:3,z:30},{x:3,z:20},{x:8,z:20},{x:8,z:30}]};
 const bays=parkingBays(lot),source={...bays[0],id:'original',kind:'hatchback',seed:42};
 const occupied={...parkingBays(home)[0],id:'stationary',kind:'car'};
 const sim=createTrafficSimulation(points,ways,{count:0,
  residentTown:{records,town:generateTown(records),parking:[home],parkingRecords:[occupied]},
  parkingVisits:{features:[lot],records:[source]}});
 const original=sim.vehicles.find(c=>c.sourceId===source.id);
 assert.equal(original.parkingVisit.home,'free');
 const visited=new Set();
 let away=false,returned=false;
 for(let i=0;i<6000;i++){
  sim.update(.1);
  const visible=sim.vehicles.filter(c=>!c.parked||c.visibleParked);
  for(const [index,car] of visible.entries())for(const other of visible.slice(0,index))
   assert.ok(!rectanglesOverlap({...car,w:2.1,d:4.4},{...other,w:2.1,d:4.4}),'leave room to reverse and turn around');
  for(const c of sim.vehicles)if(c.parked&&c.place===lot.id&&i>400)visited.add(c.spot.id);
  if(original.parked&&original.place==='free')away=true;
  if(away&&original.parked&&original.place===lot.id)returned=true;
  if(returned&&visited.size===bays.length)break;
 }
 assert.ok(returned);
 assert.equal(visited.size,bays.length);
});

test('a car behind the parking road give-way line does not hold the priority turn',()=>{
 const pts={a:{x:-50,z:0},j:{x:0,z:0},b:{x:26.45,z:0},c:{x:8,z:47}};
 const roads=[{id:'main',roadType:'distributor',nodes:['a','j','b'],segments:[{kind:'line'},{kind:'line'}]},
  {id:'parking',roadType:'unclassified',nodes:['c','j'],segments:[{kind:'line'}]}];
 const lot={id:'lot',kind:'patch-parking',points:[{x:6,z:22},{x:6,z:17},{x:11,z:17},{x:11,z:22}]};
 const records=[{id:'shop',kind:'retail',x:10,z:22}];
 const town={households:[],residents:[],workplaces:[{buildingId:'shop',kind:'retail'}]};
 for(const exit of ['a','b']){
  const sim=createTrafficSimulation(pts,roads,{count:0,residentTown:{records,town,parking:[{...lot,buildingId:'shop'}]}});
  const lane=(from,to)=>sim.graph.edges.find(e=>e.from===from&&e.to===to);
  const priority={id:'traffic-41',edge:lane('b','j'),along:lane('b','j').length-7,speed:0,maxSpeed:7,next:lane('j','c')};
  const waiting={id:'traffic-48',edge:lane('c','j'),along:lane('c','j').length-7,speed:0,maxSpeed:7,next:lane('j',exit)};
  assert.ok(sim.graph.giveWayIncoming.has(waiting.edge));
  sim.vehicles.push(waiting,priority);
  for(let i=0;i<150&&priority.edge!==lane('j','c');i++){
   sim.update(1/30);
   assert.equal(priority.stopReason,null);
   assert.ok(priority.speed>0);
   assert.ok(!rectanglesOverlap({...priority,w:2.1,d:4.4},{...waiting,w:2.1,d:4.4}));
  }
  assert.equal(priority.edge,lane('j','c'));
 }
});
