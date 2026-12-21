import test from 'node:test';
import assert from 'node:assert/strict';
import {initialTownWorld,starterTown,validTownWorld} from '../src/world/starter-town.js';
import {initialIslandWorld,validIslandWorld} from '../src/world/alderney-world.js';
import {compileRoads} from '../src/world/road-vectors.js';
import {parkingBays} from '../src/world/parking.js';
import {houseFootprint} from '../src/world/house-plans.js';
import {commercialSize} from '../src/world/commercial-plans.js';
import {rectanglesOverlap} from '../src/world/driving.js';

test('starter town has a valid, separate world with roads, homes and workplaces',()=>{
 const world=initialTownWorld();
 assert.ok(validTownWorld(world));
 assert.equal(validIslandWorld(world),false);
 assert.equal(validTownWorld(initialIslandWorld()),false);
 assert.ok(compileRoads(world.points,world.ways).length);
 assert.ok(world.records.some(record=>record.kind==='house'));
 assert.ok(world.records.some(record=>record.kind==='retail'));
 for(const place of starterTown.places)assert.ok(starterTown.walkable(place.x,place.z));
});

test('starter town generates independent world objects',()=>{
 const first=initialTownWorld(),second=initialTownWorld();
 first.records[0].x=1000;
 assert.notEqual(first.records[0].x,second.records[0].x);
 assert.ok(validTownWorld(second));
});

test('starter town has clear home bays and multi-space workplace car parks',()=>{
 const world=initialTownWorld(),patches=world.features.filter(feature=>feature.kind==='patch-parking');
 const buildings=world.records.map(record=>{
  if(record.kind==='house'){
   const footprint=houseFootprint(record),xs=footprint.map(p=>p.x),zs=footprint.map(p=>p.z);
   return {x:(Math.min(...xs)+Math.max(...xs))/2,z:(Math.min(...zs)+Math.max(...zs))/2,
    w:Math.max(...xs)-Math.min(...xs),d:Math.max(...zs)-Math.min(...zs),yaw:0};
  }
  const {w,d}=commercialSize(record.kind,record.seed);
  return {...record,w,d};
 });
 for(const record of world.records){
  const lots=patches.filter(patch=>patch.id===`parking:${record.id}`||patch.id.startsWith(`parking:${record.id}/`));
  const bays=lots.flatMap(parkingBays);
  assert.equal(bays.length,record.kind==='house'?1:4,record.id);
  assert.ok(world.features.some(feature=>feature.id===`drive:${record.id}`));
  for(const bay of bays)assert.ok(buildings.every(building=>!rectanglesOverlap({ ...bay,w:bay.width,d:bay.depth },building)),bay.id);
 }
});
