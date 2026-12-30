import test from 'node:test';
import assert from 'node:assert/strict';
import {hooks} from './three-loader.js';
import {validObjectRecords} from '../src/world/objects.js';
import {sofaDesign,sofaSettings} from '../src/world/sofa.js';
import {objectSeats} from '../src/world/seating.js';

const T=await import('three');
const {generate}=await import('../src/assets/assets.js');
hooks.deregister();

const record=options=>({id:'sofa',kind:'interior-sofa',x:0,z:0,yaw:0,seed:1,...options});

test('sofa seat count controls generated length and sitting places',()=>{
 const lengths=[];
 for(const sofaSeats of [1,2,3]){
  const options={sofaSeats,sofaColourSeed:0,sofaStyleSeed:0};
  const model=generate('interior-sofa',1,undefined,undefined,undefined,options);
  const bounds=new T.Box3().setFromObject(model.group);
  lengths.push(bounds.max.z-bounds.min.z);
  assert.equal(model.group.userData.sofa.seats,sofaSeats);
  assert.equal(model.group.getObjectByName('sofa-seat-cushions').count,sofaSeats);
  assert.equal(objectSeats(record(options)).length,sofaSeats);
 }
 assert.ok(lengths[0]<lengths[1]&&lengths[1]<lengths[2]);
});

test('colour and style seeds independently and reproducibly select sofa designs',()=>{
 const base=sofaDesign(0,0);
 assert.deepEqual(sofaDesign(0,0),base);
 const generated=options=>generate('interior-sofa',1,undefined,undefined,undefined,options).group.userData.sofa;
 assert.deepEqual(generated({sofaColourSeed:0,sofaStyleSeed:0}),{
  seats:2,colour:base.colour.name,style:base.style.name
 });
 const colourSeed=Array.from({length:100},(_,seed)=>seed).find(seed=>sofaDesign(seed,0).colour.name!==base.colour.name);
 const styleSeed=Array.from({length:100},(_,seed)=>seed).find(seed=>sofaDesign(0,seed).style.name!==base.style.name);
 assert.notEqual(colourSeed,undefined);
 assert.notEqual(styleSeed,undefined);
 assert.equal(sofaDesign(colourSeed,0).style.name,base.style.name);
 assert.equal(sofaDesign(0,styleSeed).colour.name,base.colour.name);
 assert.equal(generated({sofaColourSeed:colourSeed,sofaStyleSeed:0}).style,base.style.name);
 assert.equal(generated({sofaColourSeed:0,sofaStyleSeed:styleSeed}).colour,base.colour.name);
 assert.equal(sofaSettings(record({seed:4})).sofaColourSeed,4);
});

test('sofa options validate and survive the normal object record schema',()=>{
 assert.equal(validObjectRecords([record({sofaSeats:3,sofaColourSeed:4,sofaStyleSeed:8})]),true);
 assert.equal(validObjectRecords([record()]),true);
 for(const options of [
  {sofaSeats:0},{sofaSeats:4},{sofaSeats:'2'},
  {sofaColourSeed:-1},{sofaColourSeed:1.5},{sofaStyleSeed:2147483648},
  {kind:'interior-chair',sofaSeats:2}
 ])assert.equal(validObjectRecords([record(options)]),false,JSON.stringify(options));
});
