import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLandscape} from '../src/landscape-tour.js';
import {alderney,origin,elevation} from '../src/world/alderney.js';
import {seaLevel} from '../src/world/landscape.js';

test('Alderney and Starter town are playable landscapes',async()=>{
 assert.equal(await loadLandscape(),alderney);
 assert.equal(await loadLandscape('alderney'),alderney);
 const {starterTown}=await import('../src/world/starter-town.js');
 assert.equal(await loadLandscape('starter-town'),starterTown);
 for(const selector of [null,'unknown','highlands'])await assert.rejects(loadLandscape(selector),/Unknown landscape/);
});

test('island coordinates use metres east and south from the supplied origin',()=>{
 assert.deepEqual(alderney.coordinates(0,0),origin);
 const p=alderney.coordinates(1406,-1087);
 assert.ok(Math.abs(p.lat-49.723877)<.00005);
 assert.ok(Math.abs(p.lon+2.174255)<.00005);
 assert.ok(elevation(0,0)>70&&elevation(0,0)<90);
 for(const [x,z] of [[-5000,0],[5000,0],[0,-5000],[0,5000]]){
  const s=alderney.sample(x,z);
  assert.equal(s.kind,'sea');
  assert.equal(s.water,seaLevel);
  assert.equal(alderney.walkable(x,z),false);
 }
});

test('all starting points and tour stops are dry, traversable and deterministic',()=>{
 for(const {x,z,label} of alderney.places){
  const sample=alderney.sample(x,z);
  assert.ok(sample.depth<0&&alderney.walkable(x,z),label);
  assert.deepEqual(alderney.sample(x,z),sample);
  assert.equal(alderney.height(x,z),sample.height);
 }
});

test('the north beach meets the sea and steep south cliffs expose rock',()=>{
 assert.equal(alderney.sample(103,-776).kind,'sand');
 assert.equal(alderney.sample(103,-840).kind,'sea');
 assert.equal(alderney.sample(-700,880).kind,'rock');
 let steep=false;
 for(let z=795;z<955;z++){
  const s=alderney.sample(-600,z);
  if(s.slope>1&&s.height>0){
   steep=true;
   assert.equal(alderney.walkable(-600,z),false);
  }
 }
 assert.ok(steep);
});

test('Longis has level freshwater and Bonne Terre descends through the mill pond to sea',()=>{
 for(let x=1366;x<=1446;x+=10){
  const p=alderney.sample(x,-1087);
  assert.equal(p.water,6.4);
  assert.equal(p.kind,'freshwater');
 }
 assert.equal(alderney.walkable(1406,-1087),false);
 let previous=Infinity;
 for(const [x,z] of [[-1686,-203],[-1688,-273],[-1685,-296],[-1681,-319],[-1650,-399],[-1620,-575],[-1612,-690],[-1600,-802],[-1600,-840]]){
  const p=alderney.sample(x,z);
  assert.ok(p.depth>0&&p.water<=previous);
  if(z<=-273&&z>=-319)assert.equal(p.water,27);
  previous=p.water;
 }
 assert.equal(previous,seaLevel);
});

