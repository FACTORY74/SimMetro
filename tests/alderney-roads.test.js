import test from 'node:test';
import assert from 'node:assert/strict';
import {alderney,project,coordinates} from '../src/world/alderney.js';
import {nodes,ways} from '../src/world/alderney-osm.js';
import {drawRoadLines,visibleRoads} from '../src/rendering/road-lines.js';
import {treesForTile} from '../src/world/trees.js';

const {roads,distance,roadAt}=alderney.roadNetwork;

test('Alderney preserves all way IDs, ordered node references and shared junctions',()=>{
 const byId=new Map(roads.map(r=>[Number(r.id),r]));
 assert.equal(byId.size,ways.length);
 const seen=new Map();
 for(const [id,tags,refs] of ways){
  const r=byId.get(id);
  assert.equal(r.tags.highway,tags.highway);
  assert.deepEqual(r.points.map(p=>Number(p.id)),refs);
  assert.ok(r.width>0&&r.length>0);
  for(const p of r.points){
   if(seen.has(p.id))assert.equal(p,seen.get(p.id));
   seen.set(p.id,p);
  }
 }
 assert.equal(seen.size,nodes.length);
 for(const [id,lat,lon] of nodes){
  const p=seen.get(String(id));
  const back=coordinates(p.x,p.z);
  assert.ok(Math.abs(lat-back.lat)<1e-10&&Math.abs(lon-back.lon)<1e-10);
 }
 assert.ok(roads.reduce((sum,r)=>sum+r.length,0)>84000);
});

test('roads, tracks and footpaths each reach the overview and intersecting terrain tiles',()=>{
 for(const r of roads){
  const a=r.points[0],x=Math.floor(a.x/64)*64,z=Math.floor(a.z/64)*64;
  assert.ok(visibleRoads(roads,x,z,64,64).includes(r));
 }
 const all=visibleRoads(roads,-3640,-2380,6480,4320);
 assert.equal(all.length,roads.length);
 for(const map of [true,false]){
  const lines=[];
  const ctx={beginPath(){},moveTo(){},lineTo(x,z){assert.ok(Number.isFinite(x+z));},stroke(){lines.push(this.strokeStyle);}};
  drawRoadLines(ctx,all,-3640,-2380,1/12,map);
  assert.ok(lines.length>=ways.length&&new Set(lines).size>=4);
 }
});

test('spatial lookup follows Victoria Street and clears vegetation from road edges',()=>{
 const {x,z}=project(49.7143278,-2.205176);
 assert.equal(roadAt(x,z).tags.name,'Victoria Street');
 assert.ok(distance(x,z)<0);
 assert.equal(roadAt(5000,5000),null);
 let trees=0;
 for(let i=-960;i<=-640;i+=64)for(let j=-256;j<=64;j+=64){
  for(const p of treesForTile({x:i,z:j,size:64},[],alderney)){
   assert.ok(distance(p.x,p.z)>=1.2);
   trees++;
  }
 }
 assert.ok(trees>0);
});

test('coastal causeways, the breakwater and stream crossings have a dry walking surface',()=>{
 for(const road of roads){
  for(const {a,dx,dz,span} of road.segments){
   for(let d=0;d<span;d+=3){
    const x=a.x+d*dx/span,z=a.z+d*dz/span;
    assert.ok(distance(x,z)<0);
    assert.ok(alderney.walkable(x,z));
    assert.ok(alderney.groundAt(x,z)>=alderney.field(x,z).water);
   }
  }
 }
 const tip=project(49.7303177,-2.1946704);
 assert.ok(alderney.height(tip.x,tip.z)>0);
 assert.ok(alderney.height(tip.x-40,tip.z)<0);
});
