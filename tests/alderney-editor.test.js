import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {initialIslandWorld,validIslandWorld,islandRoadLimit} from '../src/world/alderney-world.js';
import {alderney} from '../src/world/alderney.js';
import {addRoadWay,compileRoads,deleteRoadSegment,moveRoadPoint,pickRoad} from '../src/world/road-vectors.js';
import {createTrafficGraph,createTrafficSimulation} from '../src/world/traffic.js';
import {validWorld} from '../src/world/world-validation.js';
import {indexRoads} from '../src/world/osm-roads.js';
import {createLocalServer} from '../scripts/local-server.js';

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
  assert.equal((await put(revision,world)).status,200);
  const saved=await get();
  assert.ok(!saved.usingDefault);
  assert.equal(saved.world.points[id].x,world.points[id].x);
  assert.notEqual(saved.revision,revision);
  world.points[id].x+=3;
  assert.equal((await put(revision,world)).status,409);
  world.points[id].x=5000;
  assert.equal((await put(saved.revision,world)).status,400);
  assert.equal(JSON.parse(await readFile(file,'utf8')).points[id].x,saved.world.points[id].x);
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
