import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {terrainBlock,applyQuays,quayAt,quaySample,validQuays,requireQuays,splitQuayPolygon,quayTerrainSample,quayHullBlocked,quayEdgeEffects} from '../src/world/quays.js';
import {landscape} from '../src/world/landscape.js';
import {navigable} from '../src/world/boating.js';
import {initialIslandWorld,islandFile,validIslandWorld} from '../src/world/alderney-world.js';
import {validWorld} from '../src/world/world-validation.js';

const quay=()=>({id:'quay',name:'Test quay',elevation:1.2,dredgeDepth:4,dredgeWidth:12,
 points:[{x:-20,z:-20},{x:0,z:-20},{x:0,z:20},{x:-20,z:20}],waterfront:[false,true,true,true]});
const area=points=>Math.abs(points.reduce((sum,p,i)=>{const q=points[(i+1)%points.length];return sum+p.x*q.z-q.x*p.z;},0)/2);
const centre=points=>({x:points.reduce((s,p)=>s+p.x,0)/points.length,z:points.reduce((s,p)=>s+p.z,0)/points.length});
const world=quays=>({version:3,points:{},ways:[],records:[],features:[],quays});

test('quays flatten only their polygon, dredge alongside waterfront and blend landward edges',()=>{
 const quays=[quay()],p={height:3,water:0,depth:-3,slope:.1,kind:'grass'};
 for(const [x,z] of [[-10,0],[0,0],[-20,-20]]){
  const sample=quaySample(quays,x,z,p);
  assert.equal(sample.height,1.2);assert.equal(sample.slope,0);assert.equal(sample.kind,'concrete');
 }
 for(const x of [.001,2,12])assert.equal(quaySample(quays,x,0,p).height,-4);
 const transition=quaySample(quays,16,0,p);assert.equal(transition.height,-.5);
 assert.strictEqual(quaySample(quays,20,0,p),p);
 assert.ok(quaySample(quays,-10,-24,p).height>1.2,'landward side blends, without dredging');
 assert.equal(quaySample(quays,-10,-28,p).height,3);
 assert.deepEqual(p,{height:3,water:0,depth:-3,slope:.1,kind:'grass'});
 assert.equal(quaySample(quays,1,0,{...p,height:-8}).height,-8,'do not fill a deeper seabed');
 const other={...quay(),id:'other',points:quay().points.map(p=>({x:p.x+24,z:p.z})),waterfront:[false,true,true,false]};
 assert.ok(validQuays([...quays,other]));
 for(const list of [[...quays,other],[other,...quays]])assert.equal(quaySample(list,2,0,p).height,-4,'landward blending must not refill another quay berth');
});

test('boat collision uses the exact quay edge, including clearance without a phantom road bridge',()=>{
 let quays=[quay()];
 const map=landscape('test','Test',()=>({height:.6,water:0}),[]);
 map.groundAt=()=>.74;map.walkable=()=>true;
 applyQuays(map,()=>quays);
 assert.equal(map.groundAt(-1,0),1.2);assert.ok(map.walkable(-1,0));
 assert.equal(map.groundAt(.01,0),-4);assert.equal(map.walkable(.01,0),false);
 const plan={length:12,beam:4.1,draft:.82};
 assert.ok(navigable({kind:'harbour12',x:2.05,z:0,yaw:0},map,plan),'hull can lie 5 cm from the wall');
 assert.equal(navigable({kind:'harbour12',x:1.95,z:0,yaw:0},map,plan),false,'hull crossing the wall is blocked');
 const thin={...quay(),points:[{x:1,z:.5},{x:3,z:.5},{x:3,z:1},{x:1,z:1}]};
 quays=[thin];
 assert.equal(navigable({kind:'harbour12',x:2,z:0,yaw:0},map,plan),false,'a narrow quay between hull samples still blocks the boat');
 assert.equal(quayHullBlocked([thin],[{x:0,z:0},{x:4,z:0},{x:4,z:4},{x:0,z:4}]),true,'a hull enclosing a quay is blocked');
 quays=[];assert.equal(map.height(-1,0),.6);assert.equal(map.groundAt(.01,0),.74);assert.ok(map.walkable(.01,0));
});

test('landward edges keep a dry connection and waterfront dredging never wraps behind its ends',()=>{
 const p={height:3,water:0,depth:-3,slope:0,kind:'grass'},q={...quay(),waterfront:[false,true,false,false]};
 for(const points of [q.points,q.points.toReversed()]){
  const config={...q,points,waterfront:points.map((a,i)=>a.x===0&&points[(i+1)%points.length].x===0)};
  assert.equal(quaySample([config],2,0,p).height,-4);
  for(const [x,z] of [[-21,0],[-10,-21],[-10,21],[1,-21],[1,21]]){
   assert.ok(quaySample([config],x,z,p).height>=1.2,`land stays dry at ${x}, ${z}`);
  }
 }
 const landward={...q,waterfront:q.waterfront.map(()=>false)};
 for(const [x,z] of [[2,0],[-22,0],[-10,-22],[-10,22]])assert.ok(quaySample([landward],x,z,p).depth<0);
});

test('three edge effects independently blend land, dredge water or leave outside terrain unchanged',()=>{
 const {waterfront,...q}=quay(),p={height:3,water:0,depth:-3,slope:0,kind:'grass'};
 q.edgeEffects=['none','dredge','blend','none'];
 assert.ok(validQuays([q]));
 assert.strictEqual(quaySample([q],-10,-21,p),p,'neutral edge must not smooth or grade outside ground');
 assert.strictEqual(quaySample([q],-21,0,p),p);
 assert.equal(quaySample([q],2,0,p).height,-4);
 assert.ok(quaySample([q],-10,21,p).height>1.2&&quaySample([q],-10,21,p).height<3);
 assert.equal(quaySample([q],-10,0,p).height,1.2,'edge effects never change apron level');
 assert.deepEqual(quayEdgeEffects(quay()),['blend','dredge','dredge','dredge'],'legacy edge flags retain their meaning');
 for(const edgeEffects of [[],['none','dredge','blend','unknown'],[null,'dredge','blend','none']]){
  assert.equal(validQuays([{...q,edgeEffects}]),false);
 }
 assert.equal(validQuays([{...q,waterfront}]),false,'ambiguous old and new edge settings are rejected');
});

test('a U-shaped apron leaves the basin and entrance open with land blending behind the walls',()=>{
 const {waterfront,...q}=quay();
 q.points=[{x:-12,z:-20},{x:-12,z:12},{x:12,z:12},{x:12,z:-20},
  {x:20,z:-20},{x:20,z:20},{x:-20,z:20},{x:-20,z:-20}];
 q.edgeEffects=['dredge','dredge','dredge','none','blend','blend','blend','none'];
 assert.ok(validQuays([q]));
 assert.equal(quayAt([q],0,0),undefined,'basin is outside the solid polygon');
 assert.equal(quayAt([q],0,-21),undefined,'entrance is open');
 assert.equal(quaySample([q],-16,0,{height:3,water:0}).height,1.2);
 assert.equal(quaySample([q],-11,0,{height:3,water:0}).height,-4,'water lies beside the hard inner wall');
 assert.ok(quaySample([q],-21,0,{height:3,water:0}).height>=1.2,'outer road-side remains dry');
 const sea={height:-4,water:0,depth:4,kind:'sea'};
 assert.strictEqual(quaySample([q],0,-21,sea),sea,'entrance terrain is not changed');
});

test('exact triangle cuts conserve area and never interpolate an apron-to-seabed ramp',()=>{
 const quays=[quay()],map=landscape('test','Test',()=>({height:2,water:0}),[]);
 applyQuays(map,()=>quays);
 const triangle=[{x:-2,z:-2},{x:2,z:-2},{x:-2,z:2}],pieces=splitQuayPolygon(triangle,quays);
 assert.equal(pieces.length,2);assert.equal(pieces.reduce((sum,p)=>sum+area(p),0),area(triangle));
 for(const piece of pieces){
  const mid=centre(piece),inside=!!quayAt(quays,mid.x,mid.z);
  for(const point of piece){
   const p=quayTerrainSample(map,point,mid,quays);
   assert.equal(p.height,inside?1.16:-4);
  }
 }
 const edge=splitQuayPolygon([{x:-2,z:0},{x:2,z:0}],quays);
 assert.deepEqual(edge,[[{x:-2,z:0},{x:0,z:0}],[{x:0,z:0},{x:2,z:0}]]);
});

test('thin exterior triangles agree at quay edges instead of sampling the apron through boundary tolerance',()=>{
 const {waterfront,...q}=quay();q.edgeEffects=['none','dredge','blend','none'];
 const quays=[q],map=landscape('test','Test',()=>({height:3,water:0}),[]);
 applyQuays(map,()=>quays);
 const point={x:0,z:0};
 for(const centre of [{x:2e-6,z:10},{x:2,z:0},{x:2e-6,z:-10}]){
  assert.equal(quayAt(quays,centre.x,centre.z),undefined);
  assert.equal(quayTerrainSample(map,point,centre,quays).height,-4);
 }
 assert.equal(quayTerrainSample(map,point,{x:-2e-6,z:10},quays).height,1.16);
 const corner={x:0,z:20},a=quayTerrainSample(map,corner,{x:2,z:20},quays),b=quayTerrainSample(map,corner,{x:0,z:22},quays);
 assert.equal(a.height,b.height,'exterior corner height must not depend on which triangle asks');
 assert.ok(Number.isFinite(a.height));
});

test('concave and reversed quay boundaries retain their shape through mesh cuts',()=>{
 const q={...quay(),points:[{x:0,z:0},{x:20,z:0},{x:20,z:8},{x:8,z:8},{x:8,z:20},{x:0,z:20}],waterfront:Array(6).fill(true)};
 for(const points of [q.points,q.points.toReversed()]){
  const quays=[{...q,points}];assert.ok(validQuays(quays));
  assert.ok(quayAt(quays,4,16));assert.equal(quayAt(quays,16,16),undefined);
  const triangle=[{x:-4,z:-4},{x:28,z:-4},{x:-4,z:28}],pieces=splitQuayPolygon(triangle,quays);
  assert.ok(Math.abs(pieces.reduce((s,p)=>s+area(p),0)-area(triangle))<1e-8);
  for(const piece of pieces){
   const c=centre(piece),inside=!!quayAt(quays,c.x,c.z);
   for(const p of piece){
    const mid={x:p.x+(c.x-p.x)*.01,z:p.z+(c.z-p.z)*.01};
    assert.equal(!!quayAt(quays,mid.x,mid.z),inside);
   }
  }
 }
});

function invalidExamples(){
 const examples=[],bad=change=>{const q=quay();change(q);examples.push([q]);};
 bad(q=>q.elevation=NaN);bad(q=>q.elevation=0);bad(q=>q.dredgeDepth=31);bad(q=>q.dredgeWidth=1);
 bad(q=>q.waterfront=[true]);bad(q=>q.waterfront[0]=1);bad(q=>q.points[0].x=-501);
 bad(q=>q.points=[{x:0,z:0},{x:20,z:20},{x:0,z:20},{x:20,z:0}]);
 bad(q=>q.points=[{x:0,z:0},{x:20,z:0},{x:20,z:20},{x:10,z:0},{x:0,z:20}]);
 examples.push([quay(),quay()]);
 examples.push([quay(),{...quay(),id:'overlap',points:quay().points.map(p=>({x:p.x+10,z:p.z+10}))}]);
 return examples;
}
test('quay validation rejects malformed polygons, overlaps and airfield grading conflicts',()=>{
 assert.ok(validQuays(undefined));assert.equal(validQuays(null),false);
 for(const quays of invalidExamples()){assert.equal(validQuays(quays),false);assert.throws(()=>requireQuays(quays),/Invalid quays/);}
 const airfield={elevation:10,magneticVariation:0,surfaces:[{id:'apron',name:'Apron',kind:'apron',surface:'concrete',points:[{x:30,z:0},{x:50,z:0},{x:50,z:20},{x:30,z:20}]}]};
 assert.equal(validQuays([quay()],500,airfield),false);
 assert.equal(validWorld({...world([quay()]),airfield}),false);
});

test('quays survive Alderney JSON exports without changing underlying terrain edits',()=>{
 const {waterfront,...mixed}=quay();mixed.id='mixed';mixed.points=mixed.points.map(p=>({x:p.x+2000,z:p.z}));mixed.edgeEffects=['none','dredge','blend','none'];
 const quays=[quay(),mixed],terrainEdits=[[-10,0,123]];
 const restored=JSON.parse(JSON.stringify(islandFile({...initialIslandWorld(),quays,terrainEdits})));
 assert.ok(validIslandWorld(restored));assert.deepEqual(restored.quays,quays);assert.deepEqual(restored.terrainEdits,terrainEdits);
 assert.equal(initialIslandWorld().quays,undefined,'older worlds remain valid and need no migration');
});

test('TerrainBlock intersects the original slope and only supports movement above it',()=>{
 const block=terrainBlock({...quay(),material:'stonework',elevation:133});
 assert.equal(validQuays([block]),true);
 assert.deepEqual(quayEdgeEffects(block),Array(4).fill('none'));
 assert.ok(!('waterfront' in block)&&!('dredgeDepth' in block));
 const map=landscape('test','test',(x,z)=>({height:130+z,water:0}),[]);
 let list=[block];applyQuays(map,()=>list);
 assert.equal(map.height(-10,15),145);
 assert.equal(map.groundAt(-10,15),145);
 assert.deepEqual(map.sample(-10,15),map.terrainSurface.sample(-10,15));
 assert.equal(map.walkable(-10,15),false,'the buried top cannot make steep ground walkable');
 assert.equal(map.terrainSurface.sample(-10,3).slope,1,'the intersection does not flatten the slope');
 assert.equal(map.terrainSurface.height(-10,-15),115);
 assert.equal(map.field(-10,-15).height,133);
 assert.equal(map.sample(-10,-15).kind,'concrete');
 assert.equal(map.groundAt(-10,-15),133);
 assert.ok(map.walkable(-10,0));
 assert.equal(map.height(.001,10),140);
 assert.equal(map.height(-20.001,-10),120);
 assert.ok(map.quayBlocked([{x:-5,z:2},{x:1,z:2},{x:1,z:4},{x:-5,z:4}]));
 const data=JSON.parse(JSON.stringify(islandFile({...initialIslandWorld(),quays:list})));
 assert.ok(validIslandWorld(data));assert.deepEqual(data.quays,list);
 list=[];assert.equal(map.height(-10,-15),115);
});

test('a clipped corner just outside the exact bounding box still joins both block walls',()=>{
 const points=[{x:122.75991904062188,z:-795.7086784153572},{x:127.21023836822948,z:-788.2978108870965},
  {x:118.50942445414861,z:-783.5643042966522},{x:115.6129995793847,z:-789.3385054948916}];
 const block=terrainBlock({id:'corner',name:'test',elevation:6,points});
 const quays=[block],pieces=splitQuayPolygon([{x:116,z:-790},{x:114,z:-788},{x:116,z:-788}],quays);
 const corner=pieces.flat().filter(p=>Math.hypot(p.x-points[3].x,p.z-points[3].z)<1e-7);
 assert.ok(corner.length>=3);
 for(const p of corner)assert.equal(quayAt(quays,p.x,p.z),block);
});

test('PHP validation matches quay geometry and rejects invalid imports',t=>{
 const {waterfront,...mixed}=quay();mixed.edgeEffects=['none','dredge','blend','none'];
 const block=terrainBlock({...quay(),elevation:135,material:'stonework'});
 const examples=[world([block]),world([{...block,material:'concrete',elevation:0}]),
  world([{...block,material:'timber'}]),world([{...block,dredgeDepth:2}]),world([{...block,elevation:-1}]),
  world([quay()]),world([mixed]),world([{...mixed,edgeEffects:['none','unknown','blend','none']}]),
  world([{...mixed,waterfront}]),world(undefined),world(null),...invalidExamples().map(world)];
 const result=spawnSync('php',['-r',"require 'editor/validate.php'; echo json_encode(array_map('valid_world',json_decode(stream_get_contents(STDIN))));"],{input:JSON.stringify(examples),encoding:'utf8'});
 if(result.error?.code==='ENOENT'){t.skip('PHP CLI unavailable');return;}
 assert.equal(result.status,0,result.stderr);assert.deepEqual(JSON.parse(result.stdout),examples.map(a=>validWorld(JSON.parse(JSON.stringify(a)))));
});
