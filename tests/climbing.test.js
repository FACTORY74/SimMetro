import test from 'node:test';
import assert from 'node:assert/strict';
import {climbLanding,findClimb,hitsHighEdge,stepClimb} from '../src/world/climbing.js';
import {hooks} from './three-loader.js';

const T=await import('three');
const {generate}=await import('../src/assets/assets.js');
hooks.deregister();

const point={x:0,y:.35,z:0},direction={x:0,z:1};
const box={x:0,z:1,yaw:0,minX:-.8,maxX:.8,minZ:-.5,maxZ:.5,top:1.5};

test('climbing finds a stable landing inside a rotated edge',()=>{
 const landing=climbLanding(point,direction,box);
 assert.ok(Math.abs(landing.z-.72)<1e-8);
 const rotated={...box,x:1,z:0,yaw:Math.PI/2};
 const other=climbLanding(point,{x:1,z:0},rotated);
 assert.ok(Math.abs(other.x-.72)<1e-8);
 assert.equal(climbLanding(point,{x:0,z:-1},box),null);
 assert.equal(climbLanding(point,direction,{...box,minX:-.1,maxX:.1}),null);
});

test('only reachable high edges with unobstructed supported landings are climbed',()=>{
 const find=(b=box,collision=()=>true,support=()=>true)=>findClimb(point,direction,0,[b],collision,support);
 assert.ok(find());
 assert.ok(findClimb({...point,y:.5},direction,0,[{...box,top:1.8}],()=>true,()=>true));
 assert.equal(find({...box,top:1.81}),null);
 assert.equal(find({...box,top:.9}),null);
 assert.equal(find({...box,top:1.75},()=>true,()=>true),null);
 assert.equal(find(box,()=>false),null);
 assert.equal(find(box,()=>true,()=>false),null);
 assert.ok(hitsHighEdge(point,direction,0,[{...box,top:1.81}],()=>true));
 assert.equal(hitsHighEdge(point,direction,0,[{...box,top:1.8}],()=>true),false);
 assert.equal(hitsHighEdge(point,direction,0,[{...box,top:2}],()=>false),false);
});

test('climbing raises the player before moving onto the top',()=>{
 const climb=findClimb(point,direction,0,[box],()=>true,()=>true);
 const halfway=stepClimb(climb,.4);
 assert.ok(halfway.y>point.y);
 assert.ok(halfway.z<climb.target.z);
 const end=stepClimb(climb,.4);
 assert.deepEqual(end,climb.target);
 assert.equal(climb.progress,1);
});

test('real crate, dumpster and container dimensions select jump, climb and impact',()=>{
 function shape(kind){
  const {min,max}=new T.Box3().setFromObject(generate(kind,7).group);
  return {x:0,z:0,yaw:0,minX:min.x,maxX:max.x,minZ:min.z,maxZ:max.z,top:max.y};
 }
 for(const [kind,expected] of [['crate','jump'],['dumpster','climb'],['iso-container','impact']]){
  const b=shape(kind),p={x:0,y:.6,z:b.minZ-.29};
  const climb=findClimb(p,direction,0,[b],()=>true,()=>true);
  const impact=hitsHighEdge(p,direction,0,[b],()=>true);
  assert.equal(climb?'climb':impact?'impact':'jump',expected,kind);
 }
});
