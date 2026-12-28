import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {initialIslandWorld,validIslandWorld,islandRoadLimit} from '../src/world/alderney-world.js';
import {alderney} from '../src/world/alderney.js';
import {addRoadWay,compileRoads,deleteRoadSegment,moveRoadPoint,pickRoad} from '../src/world/road-vectors.js';
import {createTrafficSimulation} from '../src/world/traffic.js';
import {createTrafficGraph} from '../src/world/traffic-graph.js';
import {validWorld} from '../src/world/world-validation.js';
import {indexRoads} from '../src/world/osm-roads.js';
import {createLocalServer} from '../scripts/local-server.js';
import {rectanglesOverlap} from '../src/world/driving.js';

test('the island uses native shared points and editable curves beyond the suburb boundary',()=>{
 const world=initialIslandWorld(),{points,ways}=world;
 assert.ok(validIslandWorld(world));
 assert.equal(validWorld(world),false);
 const way=ways.find(w=>w.osm.tags.name==='Victoria Street');
 const id=way.nodes[2],p=points[id],x=p.x+3;
 assert.ok(x< -500);
 assert.equal(moveRoadPoint(world,id,x,p.z),false);
 world.roadLimit=islandRoadLimit;
 assert.ok(moveRoadPoint(world,id,x,p.z));
 const joined=addRoadWay(world,[{...p,nodeId:id},{x:x+45,z:p.z+40}],[{kind:'quadratic',roadType:'distributor'}]).way;
 const control=points[joined.segments[0].control];
 assert.ok(moveRoadPoint(world,control.id,control.x+5,control.z));
 const roads=compileRoads(points,ways);
 const added=roads.find(r=>r.wayId===joined.id);
 assert.strictEqual(added.points[0],p);
 assert.ok(added.points.length>2);
 const mid=added.points[Math.floor(added.points.length/2)];
 assert.equal(pickRoad(points,ways,mid.x,mid.z).way,joined);
 assert.equal(indexRoads(roads).roadAt(mid.x,mid.z).wayId,joined.id);
 const graph=createTrafficGraph(points,ways);
 assert.ok(graph.outgoing.get(id).some(e=>e.wayId===joined.id));
 assert.ok(graph.outgoing.get(id).some(e=>e.wayId===way.id));
 deleteRoadSegment(world,joined.id,0);
 assert.ok(!createTrafficGraph(points,ways).edges.some(e=>e.wayId===joined.id));
 assert.ok(validIslandWorld(world));
});

test('traffic follows one-way streets, retains short bends and excludes non-driving ways',()=>{
 const {points,ways}=initialIslandWorld();
 const {edges,outgoing}=createTrafficGraph(points,ways);
 const wayById=new Map(ways.map(w=>[w.id,w]));
 let oneWayCount=0;
 for(const way of ways){
  const tags=way.osm.tags;
  if(tags.oneway==='yes'){
   oneWayCount++;
   assert.ok(!edges.some(e=>e.wayId===way.id&&e.id.endsWith(':r')));
  }
 }
 assert.ok(oneWayCount>0);
 for(const e of edges){
  const tags=wayById.get(e.wayId).osm.tags;
  assert.ok(['residential','unclassified','service'].includes(tags.highway));
  assert.ok(!['driveway','parking_aisle'].includes(tags.service));
  assert.notEqual(tags.access,'private');
  assert.ok(outgoing.has(e.to));
 }
 assert.ok(edges.some(e=>e.segments.length>1&&e.segments.some(s=>s.span<3)));
});

test('cars circulate continuously across the mapped island network',()=>{
 const {points,ways}=initialIslandWorld();
 const sim=createTrafficSimulation(points,ways,{count:96}),visited=new Set();
 assert.equal(sim.vehicles.length,96);
 for(let tick=0;tick<1200;tick++){
  const before=sim.vehicles.map(v=>[v.x,v.z]);
  sim.update(.1);
  sim.vehicles.forEach((v,i)=>{
   assert.ok(Math.hypot(v.x-before[i][0],v.z-before[i][1])<1.01);
   assert.ok(alderney.roadNetwork.distance(v.x,v.z)<=.05);
   if(v.edge.wayId)visited.add(v.edge.wayId);
  });
 }
 assert.ok(visited.size>100);
 assert.ok(sim.vehicles.filter(v=>v.speed>0).length>70);
});

test('a turn across the Alderney main road waits without stopping through traffic',()=>{
 const world=initialIslandWorld(),node='13279494818',p=world.points[node];
 world.roadLimit=islandRoadLimit;
 const branch=addRoadWay(world,[{...p,nodeId:node},{x:p.x+40,z:p.z+28}],[{kind:'line',roadType:'service'}]).way;
 const sim=createTrafficSimulation(world.points,world.ways,{count:0});
 const incoming=sim.graph.edges.filter(edge=>edge.wayId==='4066552'&&edge.to===node);
 const approach=incoming.find(edge=>edge.from==='3251778762'),opposing=incoming.find(edge=>edge!==approach);
 const outgoing=sim.graph.edges.find(edge=>edge.wayId==='4066552'&&edge.from===node&&edge.to===opposing.from);
 const exit=sim.graph.edges.find(edge=>edge.wayId===branch.id&&edge.from===node);
 const main={id:'main',edge:approach,along:Math.max(0,approach.length-11),speed:7,maxSpeed:7,next:outgoing};
 const turning={id:'turning',edge:opposing,along:opposing.length-11,speed:7,maxSpeed:7,next:exit};
 sim.vehicles.push(main,turning);
 for(let i=0;i<200&&main.edge!==outgoing;i++){
  sim.update(.1);
  assert.ok(main.speed>4,'through traffic on the real curved road keeps moving');
  assert.equal(turning.edge,opposing,'the crossing turn stays out of the priority lane');
  assert.ok(!rectanglesOverlap({...main,w:2.1,d:4.4},{...turning,w:2.1,d:4.4}));
 }
 assert.equal(main.edge,outgoing);
 for(let i=0;i<200&&turning.edge!==exit;i++){
  sim.update(.1);
  assert.ok(!rectanglesOverlap({...main,w:2.1,d:4.4},{...turning,w:2.1,d:4.4}));
 }
 assert.equal(turning.edge,exit,'the turning car clears after through traffic passes');
});

test('Alderney saves, reloads and handles stale edits in its own project file',async()=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'simmetro-island-')),file=path.join(dir,'alderney-world.json');
 const server=createLocalServer(file);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 const get=()=>fetch(base+'/api/alderney').then(r=>r.json());
 const put=(revision,world)=>fetch(base+'/api/alderney',{method:'PUT',headers:{'Content-Type':'application/json','X-SimMetro-Local':'1',Origin:base},body:JSON.stringify({revision,world})});
 try{
  const {world,revision,usingDefault}=await get();
  assert.ok(usingDefault&&validIslandWorld(world));
  const id=world.ways[0].nodes[0];
  world.points[id].x+=4;
  world.records.push({id:'named-house',kind:'house',name:'Harbour House',x:0,z:0,yaw:0,seed:1},
   {id:'named-tree',kind:'tree',name:'Old oak',x:1,z:0,yaw:0,seed:2});
  assert.equal((await put(revision,world)).status,200);
  const saved=await get();
  assert.ok(!saved.usingDefault);
  assert.equal(saved.world.points[id].x,world.points[id].x);
  assert.deepEqual(saved.world.records.map(record=>record.name),['Harbour House','Old oak']);
  assert.notEqual(saved.revision,revision);
  world.points[id].x+=3;
  assert.equal((await put(revision,world)).status,409);
  world.points[id].x=5000;
  assert.equal((await put(saved.revision,world)).status,400);
  assert.equal(JSON.parse(await readFile(file,'utf8')).points[id].x,saved.world.points[id].x);
  delete saved.world.records[0].name;
  assert.equal((await put(saved.revision,saved.world)).status,200);
  assert.equal((await get()).world.records[0].name,undefined);
 }finally{
  await new Promise(resolve=>server.close(resolve));
  await rm(dir,{recursive:true,force:true});
 }
});

test('island traffic steers continuously through shape points, exits and tight U-turns',()=>{
 const {points,ways}=initialIslandWorld();
 const sim=createTrafficSimulation(points,ways,{count:96});
 let bends=0;
 for(let tick=0;tick<1800;tick++){
  const before=sim.vehicles.map(v=>[v.x,v.z,v.yaw]);
  sim.update(1/30);
  sim.vehicles.forEach((v,i)=>{
   const [x,z,yaw]=before[i],delta=Math.abs(v.yaw-yaw);
   assert.ok(delta<.09,'steering stays under 5.2 degrees per frame at 30 fps');
   if(delta>.04)bends++;
   if(Math.hypot(v.x-x,v.z-z)>.02){
    const direction=Math.atan2(v.x-x,v.z-z);
    assert.ok(Math.cos(direction-v.yaw)>.98,'the car faces the direction it travels');
   }
  });
 }
 assert.ok(bends>100);
});
