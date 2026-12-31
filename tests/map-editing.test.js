import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoadNetwork,quadraticCurve,roadSurface} from '../src/world/roads.js';
import {buildRoadGeometry} from '../src/world/road-geometry.js';
import {vectorizeRoads,simplifyRoadWays,compileRoads,validRoadVectors,moveRoadPoint,nearestRoadNode,addRoadWay,snapRoadPoint,deleteRoadSegment,pickRoad} from '../src/world/road-vectors.js';
import {validObjectRecords,addWorldObject} from '../src/world/objects.js';
import {validFeature,validFeatures,featurePath,grassExclusionArea,pointInFeatureArea} from '../src/world/features.js';
import {spawnSync} from 'node:child_process';
import {mappedStyle} from '../src/world/osm-roads.js';
import {createTrafficGraph} from '../src/world/traffic-graph.js';
import {validWorld} from '../src/world/world-validation.js';
import {islandFile,initialIslandWorld,validIslandWorld} from '../src/world/alderney-world.js';
import {splitObjectChunks,mergeObjectChunks,validObjectChunk} from '../src/world/object-chunks.js';
import {parkingBuildingChoices,updateParkingBuildingSelector} from '../src/editor/parking-buildings.js';
import {interiorItems} from '../src/world/interior-items.js';

test('commercial buildings survive object validation and round trips',()=>{
 let records=[];
 for(let [i,kind] of ['office','warehouse','factory','retail','cafe'].entries()){
  addWorldObject(records,{id:`building-${i}`,kind,x:i*20,z:0,yaw:0,seed:i});
 }
 assert.ok(validObjectRecords(JSON.parse(JSON.stringify(records))));
 assert.equal(validObjectRecords([{...records[0],kind:'unknown'}]),false);
});

test('object names validate consistently for buildings and other objects',t=>{
 const house={id:'house',kind:'house',x:0,z:0,yaw:0,seed:1};
 const tree={...house,id:'tree',kind:'tree'};
 const samples=[{...house,name:'Harbour Café'},{...tree,name:'Old oak'},
  {...house,name:'😀'.repeat(80)},{...house,name:'x'.repeat(81)},
  {...house,name:null},{...house,name:12},house];
 const expected=[true,true,true,false,false,false,true];
 assert.deepEqual(samples.map(record=>validObjectRecords([record])),expected);
 const result=spawnSync('php',['-r',`require 'editor/validate.php'; $samples=json_decode(stream_get_contents(STDIN)); foreach ($samples as $record) { $world=(object)['version'=>3,'records'=>[$record],'points'=>(object)[],'ways'=>[]]; $results[]=valid_world($world); } echo json_encode($results);`],
  {input:JSON.stringify(samples),encoding:'utf8'});
 if(result.error?.code==='ENOENT'){t.diagnostic('PHP CLI unavailable');return;}
 assert.equal(result.status,0,result.stderr);
 assert.deepEqual(JSON.parse(result.stdout),expected);
});

test('parking building choices show the nearest 20 and preserve distant or missing links',()=>{
 const feature={kind:'patch-parking',points:[{x:0,z:0},{x:10,z:0},{x:10,z:10},{x:0,z:10}]};
 const buildings=Array.from({length:25},(_,i)=>({id:`b${String(i).padStart(2,'0')}`,kind:'house',x:11+i,z:5,
  ...(i===1?{name:'Harbour House'}:{})})).reverse();
 const choices=parkingBuildingChoices(buildings,feature);
 assert.deepEqual(choices.nearby.map(b=>b.id),Array.from({length:20},(_,i)=>`b${String(i).padStart(2,'0')}`));
 assert.equal(choices.outside,undefined);
 assert.equal(parkingBuildingChoices([{id:'near-edge',x:10,z:11},{id:'near-corner',x:-2,z:0}],feature).nearby[0].id,'near-edge');
 const previous=globalThis.Option;
 globalThis.Option=class{constructor(text,value){this.text=text;this.value=value;this.disabled=false;}};
 const input={
  options:[],selectedIndex:0,
  replaceChildren(...options){this.options=options;this.selectedIndex=0;},
  add(option,index){if(index===undefined)this.options.push(option);else this.options.splice(index,0,option);},
  set value(value){this.selectedIndex=this.options.findIndex(option=>option.value===value);},
  get value(){return this.options[this.selectedIndex]?.value;}
 };
 const status={textContent:''};
 try{
  updateParkingBuildingSelector(input,status,buildings,{...feature,buildingId:'b01'});
  assert.equal(input.value,'b01');
  assert.match(input.options.find(option=>option.value==='b01').text,/Harbour House/);
  assert.equal(input.options.filter(option=>option.value).length,20);
  const linked={...feature,buildingId:'b24'};
  updateParkingBuildingSelector(input,status,buildings,linked);
  assert.equal(linked.buildingId,'b24');
  assert.ok(input.options[0].disabled);
  assert.equal(input.options.filter(option=>option.value).length,20);
  assert.match(status.textContent,/b24/);
  assert.ok(input.options.some(option=>!option.disabled&&option.value===''),'the existing link can be cleared');
  updateParkingBuildingSelector(input,status,buildings,{...feature,buildingId:'missing'});
  assert.match(status.textContent,/missing/);
  assert.equal(input.options.filter(option=>option.value).length,20);
 }finally{globalThis.Option=previous;}
});

test('detailed vehicle variants are valid saved object types',()=>{
 let records=[];
 for(let [i,kind] of ['saloon','hatchback','sports-car','f40','forklift','van','4x4-truck'].entries()){
  addWorldObject(records,{id:`vehicle-${i}`,kind,x:i*10,z:0,yaw:0,seed:i});
 }
 assert.ok(validObjectRecords(JSON.parse(JSON.stringify(records))));
 assert.equal(validObjectRecords([{...records[0],kind:'sports-car-unknown'}]),false);
});

test('light-truck seed and independently selected colour survive saves and host validation',t=>{
 const truck={id:'truck',kind:'light-truck',x:10,z:-10,yaw:0,seed:0,lightTruckColour:'#aA12ef'};
 for(const seed of [0,1,2]){
  const record={...truck,seed},world=islandFile({...initialIslandWorld(),records:[record]});
  const saved=JSON.parse(JSON.stringify(world));
  assert.ok(validIslandWorld(saved));
  assert.equal(saved.records[0].lightTruckColour,truck.lightTruckColour);
 }
 const samples=[truck,{...truck,lightTruckColour:undefined},{...truck,lightTruckColour:'#123456\n'},
  {...truck,lightTruckColour:'#123'},{...truck,lightTruckColour:42},{...truck,kind:'van'}];
 const expected=[true,true,false,false,false,false];
 assert.deepEqual(samples.map(record=>validObjectRecords([record])),expected);
 const result=spawnSync('php',['-r',`require 'editor/validate.php'; $samples=json_decode(stream_get_contents(STDIN)); foreach ($samples as $record) { $world=(object)['version'=>3,'records'=>[$record],'points'=>(object)[],'ways'=>[]]; $results[]=valid_world($world); } echo json_encode($results);`],
  {input:JSON.stringify(samples),encoding:'utf8'});
 if(result.error?.code==='ENOENT'){t.diagnostic('PHP CLI unavailable');return;}
 assert.equal(result.status,0,result.stderr);
 assert.deepEqual(JSON.parse(result.stdout),expected);
});

test('van colour survives world saves and is validated by both hosts',t=>{
 const van={id:'van',kind:'van',x:10,z:-10,yaw:0,seed:0,vanColour:'#aA12ef'};
 const saved=JSON.parse(JSON.stringify(islandFile({...initialIslandWorld(),records:[van]})));
 assert.ok(validIslandWorld(saved));
 assert.equal(saved.records[0].vanColour,van.vanColour);
 const {manifest,chunks}=splitObjectChunks(saved);
 for(const [key,chunk] of chunks)assert.ok(validObjectChunk(key,JSON.parse(JSON.stringify(chunk))));
 assert.equal(mergeObjectChunks(manifest,chunks).records[0].vanColour,van.vanColour);
 const samples=[van,{...van,vanColour:undefined},{...van,vanColour:'#123456\n'},
  {...van,vanColour:'#123'},{...van,vanColour:42},{...van,vanColour:null},{...van,kind:'car'}];
 const expected=[true,true,false,false,false,false,false];
 assert.deepEqual(samples.map(record=>validObjectRecords([record])),expected);
 const result=spawnSync('php',['-r',`require 'editor/validate.php'; $samples=json_decode(stream_get_contents(STDIN)); foreach ($samples as $record) { $world=(object)['version'=>3,'records'=>[$record],'points'=>(object)[],'ways'=>[]]; $results[]=valid_world($world); } echo json_encode($results);`],
  {input:JSON.stringify(samples),encoding:'utf8'});
 if(result.error?.code==='ENOENT'){t.diagnostic('PHP CLI unavailable');return;}
 assert.equal(result.status,0,result.stderr);
 assert.deepEqual(JSON.parse(result.stdout),expected);
});

test('skip colour seeds validate consistently on both hosts',t=>{
 const skip={id:'skip',kind:'skip',x:0,z:0,yaw:0,seed:1};
 const samples=[skip,{...skip,skipColourSeed:0},{...skip,skipColourSeed:-3},
  ...[1.5,'2',null,Infinity,9007199254740992].map(skipColourSeed=>({...skip,skipColourSeed})),
  {...skip,kind:'crate',skipColourSeed:1}];
 const expected=[true,true,true,false,false,false,false,false,false];
 assert.deepEqual(samples.map(record=>validObjectRecords([record])),expected);
 const result=spawnSync('php',['-r',`require 'editor/validate.php'; $samples=json_decode(stream_get_contents(STDIN)); foreach ($samples as $record) { $world=(object)['version'=>3,'records'=>[$record],'points'=>(object)[],'ways'=>[]]; $results[]=valid_world($world); } echo json_encode($results);`],
  {input:JSON.stringify(samples),encoding:'utf8'});
 if(result.error?.code==='ENOENT'){t.diagnostic('PHP CLI unavailable');return;}
 assert.equal(result.status,0,result.stderr);
 assert.deepEqual(JSON.parse(result.stdout),expected);
});

test('interior objects and generated-item tombstones validate consistently on both hosts',t=>{
 const house={id:'house',kind:'house',x:0,z:0,yaw:0,seed:1,removedInterior:['0|chair|1|0.5|2','1|bed|2|3|4']};
 const item={id:'item',kind:'interior-custom',x:0,z:0,yaw:0,seed:1,
  interiorPieces:[[0,.5,0,1,1,1,0xffffff]],interiorElevation:.2};
 const samples=[house,item,{...item,interiorLight:{ceiling:3,warm:true,offsetY:-.085}},
  ...Object.keys(interiorItems).map(kind=>({...item,kind,interiorPieces:undefined})),
  {...house,kind:'interior-plant-table',removedInterior:undefined,potColour:'#ffAB03',potSeed:-1},
  {...house,potSeed:3},{...house,potColour:'#123456'},
  ...[{potSeed:1.2},{potSeed:'4'},{potColour:'#123'},{potColour:null}].map(options=>
   ({...item,kind:'interior-plant-floor',interiorPieces:undefined,...options})),
  {...house,removedInterior:['a','a']},{...house,removedInterior:[3]},
  {...house,kind:'tree'},{...item,interiorPieces:[]},{...item,interiorPieces:[[0,0,0,1,0,1,0]]},
  {...item,interiorPieces:[[0,0,0,1,1,1,0x1000000]]},{...item,interiorElevation:'1'},
  {...item,kind:'interior-chair'},{...item,interiorLight:{ceiling:0,warm:true,offsetY:0}},
  {...item,interiorLight:{ceiling:3,warm:'yes',offsetY:0}}];
 const expected=[...samples.map(()=>true)];
 expected.fill(false,4+Object.keys(interiorItems).length);
 assert.deepEqual(samples.map(record=>validObjectRecords([record])),expected);
 const result=spawnSync('php',['-r',`require 'editor/validate.php'; $samples=json_decode(stream_get_contents(STDIN)); foreach ($samples as $record) { $world=(object)['version'=>3,'records'=>[$record],'points'=>(object)[],'ways'=>[]]; $results[]=valid_world($world); } echo json_encode($results);`],
  {input:JSON.stringify(samples),encoding:'utf8'});
 if(result.error?.code==='ENOENT'){t.diagnostic('PHP CLI unavailable');return;}
 assert.equal(result.status,0,result.stderr);
 assert.deepEqual(JSON.parse(result.stdout),expected);
});

test('object validation supports worlds larger than the former 9,999-record limit',()=>{
 const records=Array.from({length:10000},(_,i)=>({id:`tree-${i}`,kind:'tree',x:i,z:0,yaw:0,seed:i}));
 assert.equal(validObjectRecords(records),true);
 assert.equal(validObjectRecords(records,9999),false);
 addWorldObject(records,{id:'tree-10000',kind:'tree',x:10000,z:0,yaw:0,seed:10000});
 assert.equal(records.length,10001);
});

test('new object kinds validate for tile objects',()=>{
 let kinds=['lamppost','litter-bin','postbox','road-sign','shrub','planter','picnic-table','van','lorry','bicycle','dumpster','pallet','barrel'];
 let records=kinds.map((kind,i)=>({id:kind,kind,x:i,z:0,yaw:0,seed:i}));
 assert.ok(validObjectRecords(JSON.parse(JSON.stringify(records))));
});

test('features validate editable polygons and curved fence paths',()=>{
 let points=[{x:0,z:0},{x:10,z:0},{x:10,z:10},{x:0,z:10}];
 let drive={id:'drive',kind:'tarmac-drive',points},bed={...drive,id:'bed',kind:'flower-bed'};
 let fence={id:'fence',kind:'picket-fence',points:points.slice(0,3),segments:[{kind:'line'},{kind:'quadratic',control:{x:15,z:5}}]};
 assert.ok(validFeatures(JSON.parse(JSON.stringify([drive,bed,fence]))));
 assert.ok(featurePath(fence).some(p=>p.x>10),'curve follows its control');
 assert.equal(validFeature({...drive,points:[points[0],points[2],points[1],points[3]]}),false);
 assert.equal(validFeature({...drive,points:[points[0],points[1],points[0]]}),false);
 assert.equal(validFeature({...drive,points:[{x:0,z:0},{x:10,z:0},{x:5,z:0},{x:0,z:10}]}),false);
 assert.equal(validFeature({...fence,segments:[{kind:'line'},{kind:'quadratic',control:{x:501,z:0}}]}),false);
 assert.equal(validFeatures([drive,{...bed,id:'drive'}]),false);
 assert.ok(validFeatures(undefined),'older worlds remain valid');
});

test('drawn surface polygons exclude grass, including edges and concave boundaries',()=>{
 let points=[{x:0,z:0},{x:8,z:0},{x:8,z:3},{x:3,z:3},{x:3,z:8},{x:0,z:8}];
 for(let kind of ['tarmac-drive','flower-bed','patch-sand','patch-gravel','patch-tarmac']){
  let area=grassExclusionArea({kind,points});
  assert.deepEqual([area.minX,area.maxX,area.minZ,area.maxZ],[0,8,0,8]);
  assert.ok(pointInFeatureArea(1,6,area.points));
  assert.ok(pointInFeatureArea(3,5,area.points));
  assert.ok(pointInFeatureArea(3.1,5,area.points,.13));
  assert.equal(pointInFeatureArea(3.2,5,area.points,.13),false);
  assert.equal(pointInFeatureArea(6,6,area.points),false);
 }
 assert.equal(grassExclusionArea({kind:'picket-fence',points}),null);
 assert.equal(grassExclusionArea({kind:'tall-fence',points}),null);
});

test('terrain patches validate and survive island and chunk round trips',async t=>{
 const {islandFile,initialIslandWorld,validIslandWorld}=await import('../src/world/alderney-world.js');
 const {splitObjectChunks,mergeObjectChunks,objectChunksNear}=await import('../src/world/object-chunks.js');
 const points=[{x:0,z:0},{x:120,z:0},{x:120,z:20},{x:0,z:20}];
 const patches=['patch-sand','patch-gravel','patch-tarmac','patch-concrete','patch-parking','patch-loading','patch-oil','patch-fairway','patch-green','patch-tee-box','patch-bunker'].map(kind=>({
  id:kind,kind,points,...(kind==='patch-parking'?{buildingId:'building:1'}:{})
 }));
 const world=islandFile({...initialIslandWorld(),features:patches});
 assert.ok(validIslandWorld(world));
 const {manifest,chunks}=splitObjectChunks(world);
 assert.ok(objectChunksNear(manifest,{x:120,z:10},1).includes('0,0'));
 assert.deepEqual(mergeObjectChunks(manifest,chunks),world);
 assert.equal(validFeature({...patches[0],points:[points[0],points[2],points[1],points[3]]}),false);
 assert.equal(validFeature({...patches[0],buildingId:'building:1'}),false);
 assert.equal(validFeature({...patches[4],buildingId:''}),false);
 assert.equal(validFeature({...patches[4],buildingId:null}),false);
 const samples=[patches,[{...patches[0],buildingId:'building:1'}],[{...patches[4],buildingId:''}],[{...patches[4],buildingId:null}]];
 const result=spawnSync('php',['-r',`require 'editor/validate.php'; $samples=json_decode(stream_get_contents(STDIN)); echo json_encode(array_map('world_features_valid',$samples));`],{input:JSON.stringify(samples),encoding:'utf8'});
 if(result.error?.code==='ENOENT'){t.diagnostic('PHP CLI unavailable');return;}
 assert.equal(result.status,0,result.stderr);assert.deepEqual(JSON.parse(result.stdout),[true,false,false,false]);
});

test('flowerbeds, hedges and walls share editable straight and curved paths with host validation',t=>{
 const bed={id:'bed',kind:'flower-bed',seed:0,finish:'mixed',edging:'timber',objectColour:'#112233',accentColour:'#ee7788',
  points:[{x:0,z:0},{x:4,z:0},{x:0,z:4}]};
 const examples=[bed,{...bed,seed:1.2},{...bed,finish:'brick'},{...bed,edging:'lavender'},{...bed,accentColour:'123'}],expected=[true,false,false,false,false];
 for(const kind of ['short-hedge','tall-hedge','low-wall','high-wall']){
  const hedge={id:kind,kind,points:[{x:0,z:0},{x:10,z:0}],segments:[{kind:'line'}]};
  const curve={...hedge,segments:[{kind:'quadratic',control:{x:5,z:8}}]};
  const styled={...curve,seed:42,finish:kind.endsWith('wall')?'slate':'flowering',objectColour:'#bad123',accentColour:'#123ABC'};
  examples.push(styled,{...styled,seed:-1},{...styled,objectColour:'red'},{...styled,finish:kind.endsWith('wall')?'natural':'brick'});
  expected.push(true,false,false,false);
  examples.push(hedge,curve,{...hedge,segments:[]},{...hedge,points:[{x:0,z:0}],segments:[]},
   {...curve,segments:[{kind:'quadratic'}]},{...hedge,kind:'unknown'},
   {...hedge,points:[{x:-500,z:0},{x:500,z:0}]},
   {...hedge,points:[{x:-500,z:0},{x:500,z:0}],segments:[{kind:'quadratic',control:{x:0,z:20}}]});
  expected.push(true,true,false,false,false,false,true,false);
  assert.ok(featurePath(curve).some(p=>p.z>3),'curved hedges follow their controls');
 }
 assert.deepEqual(examples.map(f=>validFeature(f)),expected);
 const result=spawnSync('php',['-r',`require 'editor/validate.php'; $features=json_decode(stream_get_contents(STDIN)); echo json_encode(array_map(fn($f)=>world_features_valid([$f]),$features));`],{input:JSON.stringify(examples),encoding:'utf8'});
 if(result.error?.code==='ENOENT'){t.skip('PHP CLI unavailable');return;}
 assert.equal(result.status,0,result.stderr);assert.deepEqual(JSON.parse(result.stdout),expected);
});

test('road geometry is bounded to a streamed tile',()=>{
 const data={roads:createRoadNetwork([{id:'street',width:7,points:[{x:-100,z:-96},{x:20,z:-96}]}])},region={minX:-64,minZ:-128,maxX:0,maxZ:-64},mesh=buildRoadGeometry(data.roads,1,region);
 assert.ok(mesh.road.length>0);
 for(let i=0;i<mesh.road.length;i+=2){assert.ok(mesh.road[i]>=region.minX&&mesh.road[i]<=region.maxX);assert.ok(mesh.road[i+1]>=region.minZ&&mesh.road[i+1]<=region.maxZ);}
 assert.deepEqual(buildRoadGeometry(data.roads,1,{minX:1000,minZ:1000,maxX:1064,maxZ:1064}),{road:[],pavement:[],marking:[],curb:[]});
});

test('vectorized crossing shares its junction and moving it updates both roads',()=>{
 let roads=createRoadNetwork([
  {id:'horizontal',width:6.2,points:[{x:-10,z:0},{x:10,z:0}]},
  {id:'vertical',width:6.2,points:[{x:0,z:-10},{x:0,z:10}]}
 ]),data={...vectorizeRoads(roads)};
 let junction=data.ways[0].nodes.find(id=>data.ways[1].nodes.includes(id));
 assert.ok(junction);
 assert.ok(moveRoadPoint(data,junction,1,1));
 let compiled=compileRoads(data.points,data.ways);
 assert.ok(compiled.every(road=>road.points.some(p=>p.x===1&&p.z===1)));
 assert.equal(moveRoadPoint(data,junction,-10,0),false);
 assert.deepEqual({x:data.points[junction].x,z:data.points[junction].z},{x:1,z:1});
});

test('road simplification keeps shared junctions and bounds shape changes',()=>{
 let samples=quadraticCurve({x:0,z:0},{x:50,z:30},{x:100,z:0},20),points={};
 samples.forEach((p,i)=>{points[`n${i}`]={id:`n${i}`,...p};});points.branch={id:'branch',x:50,z:45};
 let ways=[
  {id:'curve',roadType:'residential',nodes:samples.map((p,i)=>`n${i}`),segments:Array.from({length:20},()=>({kind:'line'}))},
  {id:'branch',roadType:'distributor',nodes:['n10','branch'],segments:[{kind:'line'}]}
 ],data={points,ways},before=JSON.stringify(data),simple=simplifyRoadWays(data);
 assert.ok(simple.removed>10);
 assert.ok(simple.ways[0].nodes.includes('n10'));
 assert.equal(simple.ways[1].nodes[0],'n10');
 assert.equal(JSON.stringify(data),before);
 assert.ok(validRoadVectors(simple.points,simple.ways));
 let path=compileRoads(simple.points,simple.ways).find(r=>r.wayId==='curve').points;
 function distance(p,polyline){
  return Math.min(...polyline.slice(1).map((b,i)=>{let a=polyline[i],dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz)));return Math.hypot(p.x-a.x-t*dx,p.z-a.z-t*dz);}));
 }
 for(let p of samples)assert.ok(distance(p,path)<.27);
 for(let p of path)assert.ok(distance(p,samples)<.26);
 assert.ok(Object.keys(points).every(id=>simple.points[id]===points[id]));
});

test('road simplification retains type boundaries',()=>{
 let points={};for(let i=0;i<8;i++)points[`p${i}`]={id:`p${i}`,x:i*10,z:0};
 let segments=Array.from({length:7},(_,i)=>({kind:'line',roadType:i<4?'residential':'distributor'}));
 let data={points,ways:[{id:'road',nodes:Object.keys(points),segments}]};
 let way=simplifyRoadWays(data).ways[0];
 assert.ok(way.nodes.includes('p4'));
 assert.deepEqual(way.segments.map(s=>s.roadType),['residential','distributor']);
});

test('snapping merges road nodes and preserves junction connectivity',()=>{
 let points={a:{id:'a',x:-10,z:0},b:{id:'b',x:0,z:0},c:{id:'c',x:1,z:0},d:{id:'d',x:10,z:0},control:{id:'control',x:1,z:1}};
 let ways=[
  {id:'left',roadType:'residential',nodes:['a','b'],segments:[{kind:'line'}]},
  {id:'right',roadType:'distributor',nodes:['c','d'],segments:[{kind:'quadratic',control:'control'}]}
 ],data={points,ways};
 assert.equal(snapRoadPoint(data,'control'),null);
 assert.deepEqual(snapRoadPoint(data,'c'),{id:'b',affected:['left','right']});
 assert.equal(ways[1].nodes[0],'b');
 assert.ok(moveRoadPoint(data,'b',.5,.5));
 assert.ok(compileRoads(points,ways).every(road=>road.points.some(p=>p.x===.5&&p.z===.5)));
 assert.ok(points.c);
});

test('snapping cannot collapse a segment',()=>{
 let points={a:{id:'a',x:0,z:0},b:{id:'b',x:1,z:0},c:{id:'c',x:1,z:1},d:{id:'d',x:8,z:1}};
 let data={points,ways:[{id:'road',roadType:'residential',nodes:['a','b'],segments:[{kind:'line'}]}]};
 assert.equal(snapRoadPoint(data,'a'),null);
 assert.deepEqual(data.ways[0].nodes,['a','b']);
});

test('drawing road segments connects existing nodes and retains per-segment choices',()=>{
 let points={a:{id:'a',x:0,z:0},b:{id:'b',x:10,z:0}};
 let ways=[{id:'existing',roadType:'residential',nodes:['a','b'],segments:[{kind:'line'}]}];
 let data={points,ways};
 assert.equal(nearestRoadNode(data,.5,0),'a');
 assert.equal(nearestRoadNode(data,5,5),null);
 let {way,affected}=addRoadWay(data,[{x:0,z:0,nodeId:'a'},{x:0,z:10},{x:10,z:10},{x:0,z:0,draftIndex:0}],[
  {kind:'line',roadType:'residential'},{kind:'quadratic',roadType:'distributor'},{kind:'line',roadType:'residential'}
 ]);
 assert.deepEqual(affected,['existing']);
 assert.equal(way.nodes[0],'a');assert.equal(way.nodes[3],'a');
 assert.equal(way.segments[1].roadType,'distributor');
 let control=points[way.segments[1].control];
 assert.deepEqual({x:control.x,z:control.z},{x:5,z:10});
 assert.ok(validRoadVectors(points,ways));assert.ok(compileRoads(points,ways).length>=3);
});

test('all mapped road classes can be authored with their surface and traffic behaviour',t=>{
 const types=['residential','distributor','unclassified','service','track','pedestrian','footway','path','steps'];
 const data={points:{},ways:[]};
 for(const [index,type] of types.entries()){
  addRoadWay(data,[{x:index*20,z:0},{x:index*20,z:30}],[{kind:'line',roadType:type}]);
 }
 const world={version:3,records:[],...data},restored=JSON.parse(JSON.stringify(world));
 assert.ok(validWorld(restored));
 const roads=compileRoads(restored.points,restored.ways),graph=createTrafficGraph(restored.points,restored.ways);
 assert.deepEqual(roads.map(road=>road.width),[4.8,8,5.6,3.6,3.1,3.2,1.65,1.28,1.5]);
 for(const [index,type] of types.entries()){
  const road=roads[index];
  const style=mappedStyle({highway:type});
  assert.equal(road.surface,style.surface);
  assert.equal(road.rank,style.rank);
  assert.equal(road.traffic,style.traffic);
  assert.equal(graph.edges.some(edge=>edge.wayId===road.wayId),index<4);
 }
 const island=JSON.parse(JSON.stringify(islandFile({...initialIslandWorld(),...data})));
 assert.ok(validIslandWorld(island));
 assert.deepEqual(island.ways.map(way=>way.segments[0].roadType),types);
 const invalid=structuredClone(restored);invalid.ways[0].segments[0].roadType='unknown';
 const examples=[restored,invalid];
 const result=spawnSync('php',['-r',`require 'editor/validate.php'; $worlds=json_decode(stream_get_contents(STDIN)); echo json_encode(array_map('valid_world',$worlds));`],{input:JSON.stringify(examples),encoding:'utf8'});
 if(result.error?.code==='ENOENT'){t.diagnostic('PHP CLI unavailable');return;}
 assert.equal(result.status,0,result.stderr);assert.deepEqual(JSON.parse(result.stdout),examples.map(validWorld));
});

test('invalid drawn roads leave existing geometry untouched',()=>{
 let data={points:{a:{id:'a',x:0,z:0},b:{id:'b',x:10,z:0}},ways:[{id:'existing',roadType:'residential',nodes:['a','b'],segments:[{kind:'line'}]}]};
 let before=JSON.stringify(data);
 assert.throws(()=>addRoadWay(data,[{x:0,z:0,nodeId:'a'},{x:0,z:0,nodeId:'a'}],[{kind:'line',roadType:'residential'}]),/distinct/);
 assert.throws(()=>addRoadWay(data,[{x:0,z:0},{x:501,z:0}],[{kind:'line',roadType:'residential'}]),/1 km/);
 assert.throws(()=>addRoadWay(data,[{x:0,z:0},{x:5,z:0}],[{kind:'line',roadType:'unknown'}]),/type/);
 assert.equal(JSON.stringify(data),before);
});

test('curves, types, picking and version 3 geometry survive JSON round-trip',()=>{
 let points={a:{id:'a',x:0,z:0},b:{id:'b',x:20,z:0},c:{id:'c',x:10,z:10}};
 let ways=[{id:'one',roadType:'distributor',nodes:['a','b'],segments:[{kind:'quadratic',control:'c'}]}];
 let world=JSON.parse(JSON.stringify({version:3,records:[],points,ways}));
 assert.ok(validRoadVectors(world.points,world.ways));
 let road=compileRoads(world.points,world.ways)[0];
 assert.equal(road.width,8);
 assert.ok(road.points.some(p=>p.z===5));
 assert.equal(pickRoad(world.points,world.ways,10,5).way.id,'one');
 world.ways[0].roadType='residential';
 assert.equal(compileRoads(world.points,world.ways)[0].width,4.8);
 world.ways[0].segments[0]={kind:'line'};
 assert.equal(compileRoads(world.points,world.ways)[0].points.length,2);
 world.ways[0].segments[0]={kind:'line',control:'missing'};
 assert.equal(validRoadVectors(world.points,world.ways),false);
 world.ways[0].segments[0]={kind:'line'};
 world.ways[0].nodes[0]='toString';
 assert.equal(validRoadVectors(world.points,world.ways),false);
});

test('deleting road segments splits ways without deleting shared points',()=>{
 let points=Object.fromEntries(['a','b','c','d','e'].map((id,i)=>[id,{id,x:i*10,z:0}]));
 let ways=[
  {id:'street',roadType:'residential',nodes:['a','b','c','d'],segments:[{kind:'line'},{kind:'line'},{kind:'line'}]},
  {id:'street-split-1',roadType:'distributor',nodes:['c','e'],segments:[{kind:'line'}]}
 ],data={points,ways},original=JSON.stringify(points);
 assert.deepEqual(deleteRoadSegment(data,'street',1),['street','street-split-2']);
 assert.deepEqual(data.ways.map(w=>w.nodes),[['a','b'],['c','d'],['c','e']]);
 assert.equal(JSON.stringify(points),original);
 assert.ok(validRoadVectors(points,data.ways));
 assert.deepEqual(deleteRoadSegment(data,'street',0),[]);
 assert.equal(JSON.stringify(points),original);
 assert.equal(deleteRoadSegment(data,'street-split-2',4),null);
});
