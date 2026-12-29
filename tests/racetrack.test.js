import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {alderney} from '../src/world/alderney.js';
import {validIslandManifest} from '../src/world/alderney-world.js';
import {compileRoads} from '../src/world/road-vectors.js';
import {createRoadNetwork} from '../src/world/roads.js';
import {indexRoads} from '../src/world/osm-roads.js';
import {treesForTile} from '../src/world/trees.js';
import {drawRoadSurface,roadPaint} from '../src/rendering/road-surface.js';

test('the saved Indy circuit has a full-length closed loop, connected pit lane and graded surface',()=>{
 const world=JSON.parse(readFileSync(new URL('../alderney-world.json',import.meta.url)));
 assert.ok(validIslandManifest(world));
 const circuit=world.ways.find(w=>w.id==='brands-hatch-indy');
 const pit=world.ways.find(w=>w.id==='brands-hatch-pit-lane');
 assert.equal(circuit.nodes[0],circuit.nodes.at(-1));
 assert.ok(circuit.nodes.includes(pit.nodes[0])&&circuit.nodes.includes(pit.nodes.at(-1)));
 const roads=compileRoads(world.points,world.ways);
 const main=roads.find(r=>r.id===circuit.id),lane=roads.find(r=>r.id===pit.id);
 assert.ok(main.length>1900&&main.length<2000);
 assert.ok(main.bounds.minX<1082&&main.bounds.maxX>1082&&main.bounds.minZ< -1303&&main.bounds.maxZ> -1303);
 assert.equal(main.race.kerbs.length,7);
 assert.equal(main.tags.name,'Brands Hatch Indy');
 assert.ok(Number.isFinite(main.race.finish));
 for(const road of [main,lane]){
  assert.equal(road.traffic,false);
  assert.deepEqual(roadPaint(road),{centre:false,edges:false});
 }
 const race=indexRoads([main,lane]);
 const viewpoint=alderney.places.find(p=>p.label==='Brands Hatch Indy');
 assert.ok(viewpoint&&race.distance(viewpoint.x,viewpoint.z)<=0);
 for(const road of roads.filter(r=>r!==main&&r!==lane))for(const s of road.segments){
  const count=Math.ceil(s.span/2);
  for(let i=0;i<=count;i++){
   const t=i/count;
   assert.ok(race.distance(s.a.x+s.dx*t,s.a.z+s.dz*t)>=road.width/2+.4,`Road ${road.id} overlaps the circuit`);
  }
 }
 alderney.terrainEdits.load(world.terrainEdits,world.landUseEdits);
 alderney.roadEditor.setRoads(roads);
 for(let x=768;x<=1344;x+=64)for(let z=-1600;z<=-960;z+=64)
  for(const tree of treesForTile({x,z,size:64},roads,alderney))
   assert.ok(race.raceDistance(tree.x,tree.z)>=tree.radius+1,'Tree crown overlaps the circuit');
 for(const road of [main,lane]){
  let first,previous;
  for(const s of road.segments){
   const count=Math.ceil(s.span/2);
   for(let i=0;i<count;i++){
    const t=i/count,x=s.a.x+s.dx*t,z=s.a.z+s.dz*t,height=alderney.height(x,z);
    const point={x,z,height};
    first??=point;
    assert.ok(height>1);
    if(previous)assert.ok(Math.abs(height-previous.height)/Math.hypot(x-previous.x,z-previous.z)<.17);
    previous=point;
   }
  }
  if(road===main)assert.ok(Math.abs(first.height-previous.height)/Math.hypot(first.x-previous.x,first.z-previous.z)<.17);
 }
});

test('kerbs and the chequered finish survive road tile clipping',()=>{
 const [road]=createRoadNetwork([{id:'race',width:12,rank:3,surface:'asphalt',
  tags:{highway:'racetrack'},race:{kerbs:[{from:50,to:90,side:1}],finish:64},
  points:[{x:0,z:0},{x:120,z:0}]}]);
 const network=indexRoads([road]),previous=globalThis.Path2D;
 globalThis.Path2D=class{moveTo(){}lineTo(){}closePath(){}};
 try{
  for(const left of [0,64]){
   const colours=[],fills=[];
   const ctx={setTransform(){},save(){},restore(){},setLineDash(){},
    stroke(){colours.push(this.strokeStyle);},fill(){fills.push(this.fillStyle);}};
   drawRoadSurface({width:256,height:256,getContext:()=>ctx},network.sections(left,-16,64,32),left,-16,4);
   assert.ok(colours.includes('#c42a2e')&&colours.includes('#f4f1e8'));
   assert.equal(fills.length,24);
   assert.ok(fills.includes('#242424')&&fills.includes('#f4f1e8'));
  }
  const world=JSON.parse(readFileSync(new URL('../alderney-world.json',import.meta.url)));
  const circuit=compileRoads(world.points,world.ways).find(r=>r.id==='brands-hatch-indy');
  const ctx={setTransform(){},save(){},restore(){},setLineDash(){},stroke(){},fill(){}};
  drawRoadSurface({width:260,height:260,getContext:()=>ctx},
   indexRoads([circuit]).sections(1279.5,-1216.5,65,65),1279.5,-1216.5,4);
 }finally{globalThis.Path2D=previous;}
});
