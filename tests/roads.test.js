import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoadNetwork,quadraticCurve,sampleRoadCurve,roadFields,roadSurface,roadWidthAt,villageRoads} from '../src/world/roads.js';
import {compileRoads,pickRoad} from '../src/world/road-vectors.js';
import {createAdaptiveLod} from '../src/rendering/adaptive-lod.js';
import {desiredTiles} from '../src/world/world.js';
import {buildRoadGeometry} from '../src/world/road-geometry.js';

test('roads support configurable pavements and markings',()=>{
 let roads=createRoadNetwork([{id:'street',width:6,points:[{x:0,z:0},{x:0,z:40}],pavement:{width:2,from:5,to:20,sides:'left'},markings:{center:'dashed',edges:true}}]);
 assert.equal(roadSurface(roads,0,1),'marking');
 assert.equal(roadSurface(roads,0,4),'road');
 assert.equal(roadSurface(roads,2.5,10),'marking');
 assert.equal(roadSurface(roads,-4,10),'pavement');
 assert.equal(roadSurface(roads,4,10),null);
 assert.equal(roadSurface(roads,-4,25),null);
});

test('junctions replace pavement and suppress markings on both roads',()=>{
 assert.equal(roadSurface(villageRoads,0,0),'road');
 assert.equal(roadSurface(villageRoads,4,0),'road');
 assert.equal(roadSurface(villageRoads,0,64),'road');
 assert.equal(roadSurface(villageRoads,12,64),'marking');
});

test('curved road follows its sampled path',()=>{
 let points=quadraticCurve({x:0,z:0},{x:20,z:0},{x:20,z:20});
 let roads=createRoadNetwork([{id:'curve',width:4,points}]);
 assert.equal(roadSurface(roads,15,5),'road');
 assert.equal(roadSurface(roads,5,15),null);
});

test('road curves subdivide by both length and direction change',()=>{
 let start={x:-500,z:0},control={x:0,z:500},end={x:500,z:0};
 let points=sampleRoadCurve(start,control,end);
 assert.deepEqual(points[0],start);assert.deepEqual(points.at(-1),end);
 let straight=sampleRoadCurve({x:0,z:0},{x:5,z:0},{x:10,z:0});
 let tight=sampleRoadCurve({x:0,z:0},{x:5,z:0},{x:5,z:5});
 for(let path of [points,tight]){
  for(let i=1;i<path.length;i++){
   let dx=path[i].x-path[i-1].x,dz=path[i].z-path[i-1].z;
   assert.ok(Math.hypot(dx,dz)<=10+1e-9);
   if(i>1){
    let px=path[i-1].x-path[i-2].x,pz=path[i-1].z-path[i-2].z;
    assert.ok(Math.atan2(Math.abs(px*dz-pz*dx),px*dx+pz*dz)<=5*Math.PI/180+1e-9);
   }
  }
 }
 assert.equal(straight.length,2);
 assert.ok(tight.length>straight.length+2);
 let turnaround=sampleRoadCurve({x:0,z:0},{x:8,z:0},{x:2,z:0});
 assert.ok(turnaround.length<100);
 assert.ok(turnaround.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.z)));
});

test('compiled curves and road picking use the same adaptive samples',()=>{
 let points={a:{x:-500,z:0},b:{x:500,z:0},c:{x:0,z:500}};
 let ways=[{id:'long',roadType:'residential',nodes:['a','b'],segments:[{kind:'quadratic',control:'c'}]}];
 let path=compileRoads(points,ways)[0].points;
 assert.ok(path.length>9);
 let t=.4375,x=-500+1000*t,z=1000*t*(1-t);
 assert.equal(pickRoad(points,ways,x,z+3.8)?.way.id,'long');
});

test('segment types taper continuously and legacy road types remain valid',()=>{
 let points={a:{x:-20,z:0},b:{x:0,z:0},c:{x:20,z:0}};
 let ways=[{id:'road',roadType:'residential',nodes:['a','b','c'],segments:[{kind:'line'},{kind:'line',roadType:'distributor'}]}];
 let roads=compileRoads(points,ways);
 assert.equal(roads.length,2);
 assert.equal(roads[0].width,6.2);assert.equal(roads[1].width,8);
 assert.equal(roadWidthAt(roads[0],roads[0].length),7.1);
 assert.equal(roadWidthAt(roads[1],0),7.1);
 assert.equal(roadWidthAt(roads[0],0),6.2);
 assert.equal(roadWidthAt(roads[1],roads[1].length),8);
 assert.equal(roadSurface(roads,-.1,3.4),'road');
 assert.equal(roadSurface(roads,.1,3.4),'road');
 for(let [x,halfWidth] of [[-15,3.1],[-5,3.325],[5,3.775],[15,4]]){
  assert.ok(roadFields(roads,x,halfWidth-.01).asphalt<0);
  assert.ok(roadFields(roads,x,halfWidth+.01).asphalt>0);
 }
 assert.equal(pickRoad(points,ways,15,3.9).index,1);
});

test('connected road markings continue across a two-way join',()=>{
 let points={a:{x:-20,z:0},b:{x:0,z:0},c:{x:20,z:0}};
 let ways=[
  {id:'left',roadType:'distributor',nodes:['a','b'],segments:[{kind:'line'}]},
  {id:'right',roadType:'distributor',nodes:['b','c'],segments:[{kind:'line'}]}
 ];
 let roads=compileRoads(points,ways);
 assert.equal(roadSurface(roads,-.5,0),'marking');
 assert.equal(roadSurface(roads,.5,0),'marking');
});

test('different road types join across ways and junctions suppress markings',()=>{
 let points={a:{x:-20,z:0},b:{x:0,z:0},c:{x:20,z:0},d:{x:0,z:20}};
 let ways=[
  {id:'left',roadType:'residential',nodes:['a','b'],segments:[{kind:'line'}]},
  {id:'right',roadType:'distributor',nodes:['b','c'],segments:[{kind:'line'}]}
 ];
 let roads=compileRoads(points,ways);
 assert.equal(roadWidthAt(roads[0],roads[0].length),roadWidthAt(roads[1],0));
 for(let x of [-.5,0,.5])assert.equal(roadSurface(roads,x,3.4),'road');
 ways[0].roadType='distributor';
 ways.push({id:'branch',roadType:'distributor',nodes:['b','d'],segments:[{kind:'line'}]});
 assert.equal(roadSurface(compileRoads(points,ways),0,0),'road');
});

test('a wider side road does not bulge beyond the far side of a T-junction',()=>{
 let points={a:{x:-20,z:0},b:{x:0,z:0},c:{x:20,z:0},d:{x:0,z:-20}};
 let ways=[
  {id:'through',roadType:'residential',nodes:['a','b','c'],segments:[{kind:'line'},{kind:'line'}]},
  {id:'branch',roadType:'distributor',nodes:['d','b'],segments:[{kind:'line'}]}
 ];
 let roads=compileRoads(points,ways);
 assert.equal(roadSurface(roads,0,3.5),'pavement');
 assert.equal(roadSurface(roads,0,5.2),null);
 assert.ok(roadFields(roads,0,3.5).asphalt>0);
 assert.ok(roadFields(roads,0,5.2).pavement>0);
 assert.notEqual(roadSurface(roads,0,-22),null,'unconnected ends retain their rounded caps');
 let reversed=compileRoads(points,[ways[0],{...ways[1],nodes:['b','d']}]);
 assert.equal(roadSurface(reversed,0,3.5),'pavement','junction clipping also works at a road start');
 let crossing=compileRoads({...points,e:{x:0,z:20}},[
  ...ways,{id:'opposite',roadType:'distributor',nodes:['b','e'],segments:[{kind:'line'}]}
 ]);
 assert.equal(roadSurface(crossing,0,3.5),'road','an opposite branch remains connected at a crossroads');
 function contains(triangles,x,z){
  for(let i=0;i<triangles.length;i+=6){
   let [ax,az,bx,bz,cx,cz]=triangles.slice(i,i+6);
   let cross=(x1,z1,x2,z2)=>(x2-x1)*(z-z1)-(z2-z1)*(x-x1);
   let a=cross(ax,az,bx,bz),b=cross(bx,bz,cx,cz),c=cross(cx,cz,ax,az);
   if((a>=0&&b>=0&&c>=0)||(a<=0&&b<=0&&c<=0))return true;
  }
  return false;
 }
 let junction=buildRoadGeometry(roads,.25,{minX:-2,maxX:2,minZ:2,maxZ:6}).road;
 assert.equal(contains(junction,.1,3.8),false,'rendered asphalt must not protrude into the far pavement');
 let through=buildRoadGeometry(roads,.1,{minX:-16,maxX:-14,minZ:2.5,maxZ:4.5}).road;
 let branch=buildRoadGeometry(roads,.1,{minX:3,maxX:5,minZ:-16,maxZ:-14}).road;
 assert.equal(contains(through,-15,3.05),true);
 assert.equal(contains(through,-15,3.15),false,'residential asphalt remains 6.2 m wide');
 assert.equal(contains(branch,3.95,-15),true);
 assert.equal(contains(branch,4.05,-15),false,'distributor asphalt remains 8 m wide');
});

test('edge marking triangles meet at a bend within and between compiled roads',()=>{
 for(let angle of [Math.PI/6,Math.PI/3]){
  let points={a:{x:-10.13,z:0},b:{x:0,z:0},c:{x:10*Math.cos(angle),z:10*Math.sin(angle)}};
  let cases=[
   [{id:'bend',roadType:'distributor',nodes:['a','b','c'],segments:[{kind:'line'},{kind:'line'}]}],
   [{id:'one',roadType:'distributor',nodes:['a','b'],segments:[{kind:'line'}]},{id:'two',roadType:'distributor',nodes:['b','c'],segments:[{kind:'line'}]}]
  ];
  for(let ways of cases){
   let triangles=buildRoadGeometry(compileRoads(points,ways)).marking;
   for(let offset of [3.55-.14,3.55+.14,-3.55-.14,-3.55+.14]){
    let scale=offset<0?Math.cos(angle/2):1,x=-Math.tan(angle/2)*offset*scale,z=offset*scale,count=0;
    for(let i=0;i<triangles.length;i+=2)if(Math.hypot(triangles[i]-x,triangles[i+1]-z)<1e-8)count++;
    assert.ok(count>=3,`marking triangles must share the bend at ${angle}, ${ways.length} roads, offset ${offset} (found ${count} vertices)`);
   }
  }
 }
});

test('curved road mesh has interpolated boundaries and continuous narrow markings',()=>{
 let points=quadraticCurve({x:0,z:0},{x:20,z:0},{x:20,z:20});
 let roads=createRoadNetwork([{id:'curve',width:4,points,markings:{center:'solid',edges:true}}]);
 let geometry=buildRoadGeometry(roads);
 assert.ok(geometry.road.some(value=>Math.abs(value*2-Math.round(value*2))>1e-4),'road boundaries must not be restricted to the half-metre grid');
 assert.ok(geometry.marking.length>1000,'narrow markings must not disappear between grid samples');
 for(let value of geometry.road)assert.ok(Number.isFinite(value));
});

test('LOD responds gradually, recovers slowly, and pauses when inactive',()=>{
 let lod=createAdaptiveLod(),now=0;
 function run(seconds,fps,active=true){for(let i=0;i<seconds*fps;i++){now+=1000/fps;lod.update(now,active);}}
 run(6,30);assert.equal(lod.detail,1.5);
 run(36,60);assert.equal(lod.detail,1.65);
 run(50,30);assert.equal(lod.detail,.9);
 run(30,60,false);assert.equal(lod.detail,.9);
 assert.ok(desiredTiles(0,0,.9).length<desiredTiles(0,0,1.65).length);
});
