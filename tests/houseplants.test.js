import test from 'node:test';
import assert from 'node:assert/strict';
import {plantPot,foliage} from '../src/assets/indoor/plant-geometry.js';

function triangles(build,value){
 const result=[];
 build((...triangle)=>result.push(triangle),value);
 return result;
}

test('pot seeds cover three polygons and four profiles independently of paint',()=>{
 const shapes=new Set();
 for(let potSeed=0;potSeed<12;potSeed++){
  const pot=triangles(plantPot,{potSeed,potColour:'#123456'});
  const vertices=pot.map(t=>t.slice(0,3));
  shapes.add(JSON.stringify(vertices));
  assert.equal(pot.filter(([a,b,c])=>!a[1]&&!b[1]&&!c[1]).length,[4,6,8][potSeed%3]);
  assert.deepEqual(vertices,triangles(plantPot,{potSeed,potColour:'#ffffff'}).map(t=>t.slice(0,3)));
  assert.ok(pot.every(t=>t[3]===(t[0][1]&&t[0][0]===0&&t[0][2]===0?0x412d23:'#123456')));
 }
 assert.equal(shapes.size,12);
});

test('foliage is reproducible, varies within each species and starts inside the soil',()=>{
 for(let seed=-4;seed<8;seed++){
  const leaves=triangles(foliage,seed);
  assert.deepEqual(leaves,triangles(foliage,seed));
  assert.notDeepEqual(leaves,triangles(foliage,seed+4));
  const points=leaves.flatMap(t=>t.slice(0,3));
  assert.ok(points.flat().every(Number.isFinite));
  assert.equal(Math.min(...points.map(p=>p[1])),1.46);
 }
});
