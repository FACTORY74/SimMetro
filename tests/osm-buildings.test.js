import test from 'node:test';
import assert from 'node:assert/strict';
import {extractBuildingFootprints,populateMappedBuildings} from '../src/world/osm-buildings.js';
import {initialIslandWorld,validIslandWorld} from '../src/world/alderney-world.js';
import {compileRoads} from '../src/world/road-vectors.js';
import {housePlanFor} from '../src/world/house-plans.js';
import {pointInFeatureArea} from '../src/world/features.js';
import {buildings} from '../src/world/alderney-buildings.js';
import {alderney} from '../src/world/alderney.js';

const flat={height:()=>2,sample:()=>({depth:-2})};
const outline=(x,z,w=14,d=14)=>[{x:x-w/2,z:z-d/2},{x:x+w/2,z:z-d/2},{x:x+w/2,z:z+d/2},{x:x-w/2,z:z+d/2}];
const source=(id,x=1000,z=0,w=14,d=14)=>({id,tags:{building:'house'},outline:outline(x,z,w,d)});
const empty=()=>({version:3,roadSimplification:1,points:{},ways:[],records:[],features:[]});
function inside(p,vertices){
 return pointInFeatureArea(p.x,p.z,vertices);
}
function roadAt(z){
 const points={a:{id:'a',x:970,z},b:{id:'b',x:1050,z}};
 return compileRoads(points,[{id:'road',roadType:'residential',nodes:['a','b'],segments:[{kind:'line'}]}]);
}

test('building import keeps complete closed footprints and selected tags, not unrelated map data',()=>{
 const nodes=[{id:1,lat:0,lon:993},{id:2,lat:0,lon:1007},{id:3,lat:14,lon:1007},{id:4,lat:14,lon:993}].map(n=>({...n,type:'node'}));
 const way={type:'way',id:10,nodes:[1,2,3,4,1],tags:{building:'house','building:levels':'2',name:'Not imported'}};
 const result=extractBuildingFootprints({elements:[...nodes,way,{...way,id:11,nodes:[1,2,3]},{type:'relation',id:12,tags:{building:'yes'}}]},(lat,lon)=>({x:lon,z:lat}));
 assert.equal(result.buildings.length,1);assert.equal(result.skipped,2);
 assert.deepEqual(result.buildings[0].tags,{building:'house','building:levels':'2'});
 assert.deepEqual(result.buildings[0].outline,nodes.map(n=>({x:n.lon,z:n.lat})));
 assert.throws(()=>extractBuildingFootprints({elements:[...nodes,way,way]},()=>({x:0,z:0})),/duplicate/);
 assert.throws(()=>extractBuildingFootprints({remark:'Query incomplete',elements:[]},()=>({})),/Query incomplete/);
});

test('mapped footprints produce independent road-facing houses',()=>{
 const world=empty(),sources=[source(1),source(2,1016)],roads=roadAt(20);
 const result=populateMappedBuildings(world,sources,roads,flat);
 assert.equal(result.placed,2);
 assert.deepEqual(world,empty(),'generation does not mutate the existing world');
 assert.deepEqual(result.world.points,world.points);
 for(const [i,record] of result.world.records.entries()){
  const plan=housePlanFor(record.seed,record.housePlan);
  assert.ok(Math.cos(record.yaw)>.99,'front door points towards the road to the south');
  const c=Math.cos(record.yaw),s=Math.sin(record.yaw);
  for(const [x,z] of [[-plan.w/2,-plan.d/2],[plan.w/2,-plan.d/2],[plan.w/2,plan.d/2],[-plan.w/2,plan.d/2]])
   assert.ok(inside({x:record.x+c*x+s*z,z:record.z-s*x+c*z},sources[i].outline),'house walls fit the real footprint');
 }
 const repeated=populateMappedBuildings(result.world,sources,roads,flat);
 assert.equal(repeated.placed,0);assert.equal(repeated.skipped.existing,2);
 assert.deepEqual(repeated.world,result.world);
});

test('generation preserves authored edits and skips non-houses, narrow footprints, roads and unsuitable terrain',()=>{
 const world=empty();world.records=[{id:'authored',kind:'house',x:1000,z:0,yaw:0,seed:1}];
 const original=structuredClone(world),blocked=populateMappedBuildings(world,[source(1)],[],flat);
 assert.equal(blocked.placed,0);assert.equal(blocked.skipped.conflict,1);assert.deepEqual(world,original);
 const small=source(2,1030,0,3,3),church={...source(3,1060),tags:{building:'church'}};
 const skipped=populateMappedBuildings(empty(),[small,church],[],flat);
 assert.equal(skipped.skipped.tooSmall,1);assert.equal(skipped.skipped.nonResidential,1);
 const water=populateMappedBuildings(empty(),[source(1)],[],{height:()=>-1,sample:()=>({depth:1})});
 assert.equal(water.placed,0);assert.equal(water.skipped.unsuitable,1);
 const steep=populateMappedBuildings(empty(),[source(1)],[],{height:(x,z)=>x+z,sample:()=>({depth:-1})});
 assert.equal(steep.placed,0);assert.equal(steep.skipped.unsuitable,1);
 const crossing=populateMappedBuildings(empty(),[source(1)],roadAt(0),flat);
 assert.equal(crossing.placed,0);assert.equal(crossing.skipped.conflict,1);
 const notch={...source(1),outline:[{x:992,z:-8},{x:1008,z:-8},{x:1008,z:8},{x:1000.1,z:8},{x:1000.1,z:0},{x:999.9,z:0},{x:999.9,z:8},{x:992,z:8}]};
 const concave=populateMappedBuildings(empty(),[notch],[],flat);
 assert.equal(concave.placed,0,'a thin concave cut cannot be missed by checking only house corners');
 const pond=populateMappedBuildings(empty(),[source(1)],[],{height:()=>2,sample:(x,z)=>({depth:Math.abs(x-1000)<2&&Math.abs(z)<2?1:-1})});
 assert.equal(pond.placed,0,'dry corners do not permit building across water inside the footprint');
 const fenced=empty();fenced.features=[{id:'authored-fence',kind:'picket-fence',points:[{x:1000,z:-20},{x:1000,z:20}],segments:[{kind:'line'}]}];
 const retained=populateMappedBuildings(fenced,[source(1)],[],flat);
 assert.equal(retained.placed,0,'authored features are protected too');
 assert.deepEqual(retained.world.features,fenced.features);
});

test('bundled Alderney buildings generate valid persistent houses without storing source outlines',()=>{
 const world=initialIslandWorld(),roads=compileRoads(world.points,world.ways);
 const result=populateMappedBuildings(world,buildings,roads,alderney);
 assert.ok(result.placed>100,'the real extract must produce a usable populated town');
 assert.equal(result.placed+Object.values(result.skipped).reduce((a,b)=>a+b,0),buildings.length);
 const restored=JSON.parse(JSON.stringify(result.world));
 assert.ok(validIslandWorld(restored));
 assert.deepEqual(restored.points,world.points);assert.equal(restored.records.length,result.placed);
});
