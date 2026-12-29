import test from 'node:test';
import assert from 'node:assert/strict';
import {indexRoads,mappedStyle} from '../src/world/osm-roads.js';
import {createRoadNetwork} from '../src/world/roads.js';
import {drawRoadSurface,giveWayMarkings,roadPaint,roadTriangles} from '../src/rendering/road-surface.js';
import {giveWayLineDistance} from '../src/world/traffic-rules.js';

const main={id:'through',rank:3,width:6,surface:'asphalt'};
const network=defs=>indexRoads(createRoadNetwork(defs));

test('pavement defaults and mapped side tags leave tracks and explicitly absent sidewalks clear',()=>{
 assert.deepEqual(mappedStyle({highway:'residential'}).pavement,{width:1.5,sides:'both'});
 assert.deepEqual(mappedStyle({highway:'distributor'}).pavement,{width:1.5,sides:'both'});
 assert.equal(mappedStyle({highway:'track'}).pavement,undefined);
 assert.equal(mappedStyle({highway:'residential',surface:'gravel'}).pavement,undefined);
 assert.equal(mappedStyle({highway:'residential',sidewalk:'no'}).pavement,undefined);
 assert.equal(mappedStyle({highway:'residential',sidewalk:'yes','sidewalk:both':'no'}).pavement,undefined);
 assert.deepEqual(mappedStyle({highway:'unclassified',sidewalk:'left'}).pavement,{width:1.5,sides:'left'});
 assert.deepEqual(mappedStyle({highway:'residential','sidewalk:right':'separate'}).pavement,{width:1.5,sides:'left'});
 assert.deepEqual(mappedStyle({highway:'service',sidewalk:'no','sidewalk:right':'yes'}).pavement,{width:1.5,sides:'right'});
});

test('pavement survives tile clipping and clears vegetation without widening the carriageway',()=>{
 const net=network([{...main,pavement:{width:1.5,sides:'left'},points:[{x:0,z:0},{x:100,z:0}]}]);
 assert.equal(net.distance(20,4),1);
 assert.equal(net.roadAt(20,4),null);
 assert.equal(net.surfaceDistance(20,4),-.5);
 assert.equal(net.surfaceDistance(20,-4),1);
 assert.deepEqual(net.sections(0,0,64,64).runs[0].pavement,{width:1.5,sides:'left'});
 assert.equal(net.sections(10,4.4,10,1).runs.length,1);
 const indices=Array.from({length:64*64*6},(_,i)=>i);
 const used=roadTriangles(net.sections(0,0,64,64).runs,{x:0,z:0,size:64},64,indices);
 assert.ok(used.includes((4*64+20)*6));
});

test('pavements follow the requested side and interval, underneath crossing roads',()=>{
 const p={id:'junction',x:10,z:0};
 const net=network([{...main,pavement:{width:1.5,sides:'left',from:5,to:15},points:[{x:0,z:0},p,{x:20,z:0}]},
  {...main,id:'cross',points:[{x:10,z:-10},p,{x:10,z:10}]}]);
 const previous=globalThis.Path2D,strokes=[];
 globalThis.Path2D=class{
  constructor(){this.points=[];}
  moveTo(x,z){this.points.push({x,z});}
  lineTo(x,z){this.points.push({x,z});}
 };
 const ctx={setTransform(){},stroke(line){strokes.push({colour:this.strokeStyle,width:this.lineWidth,points:line.points});}};
 try{
  drawRoadSurface({width:64,height:64,getContext:()=>ctx},net.sections(-10,-10,40,40),-10,-10,1);
 }finally{globalThis.Path2D=previous;}
 const pavement=strokes.find(s=>s.colour==='#a7a49b');
 assert.deepEqual(pavement.points,[{x:5,z:3.75},{x:10,z:3.75},{x:15,z:3.75}]);
 assert.equal(pavement.width,1.5);
 assert.equal(strokes.filter(s=>s.colour==='#a7a49b').length,1);
 assert.ok(strokes.findIndex(s=>s.colour==='#55575a')>strokes.indexOf(pavement));
});

test('tile sections clip long segments and retain the same dash phase across a negative boundary',()=>{
 const net=network([{...main,points:[{x:-257,z:15},{x:200,z:15}]}]);
 const left=net.sections(-64,0,64,64).runs,right=net.sections(0,0,64,64).runs;
 for(const runs of [left,right]){
  assert.equal(runs.length,1);
  const run=runs[0];
  assert.equal(run.points.length,2);
  assert.ok(run.end-run.start<80);
  assert.ok(Math.abs(run.start-run.points[0].x-257)<1e-9);
 }
 assert.equal(net.sections(-64,64,64,64).runs.length,0);
});

test('a road leaving and returning to a tile stays in separate runs with no shortcut',()=>{
 const net=network([{...main,points:[{x:0,z:0},{x:100,z:0},{x:100,z:40},{x:0,z:40}]}]);
 const {runs}=net.sections(0,0,64,64);
 assert.equal(runs.length,2);
 assert.deepEqual(runs.map(r=>r.points.map(p=>p.z)),[[0,0],[40,40]]);
 assert.ok(runs[1].start>runs[0].end);
 const indices=Array.from({length:32*32*6},(_,i)=>i);
 const used=roadTriangles(runs,{x:0,z:0,size:64},32,indices);
 assert.ok(used.length<indices.length/2);
 for(const k of [0,20])assert.ok(used.includes((32*k+8)*6));
 assert.ok(!used.includes((32*10+8)*6));
});

test('paint masks include shared junctions and respect narrow, one-way and loose roads',()=>{
 const p={id:'junction',x:0,z:0};
 const net=network([{...main,points:[{x:-20,z:0},p,{x:20,z:0}]},
  {...main,id:'side',rank:2,width:3,points:[p,{x:0,z:20}]}]);
 const {runs,junctions}=net.sections(-10,-10,20,20);
 assert.equal(junctions.size,1);assert.equal([...junctions][0].arms.length,3);
 assert.deepEqual([...junctions][0].through,new Set(['through']));
 assert.deepEqual(runs.map(r=>r.id),['side','through']);
 assert.deepEqual(roadPaint(main),{centre:true,edges:true});
 assert.equal(roadPaint({...main,tags:{oneway:'yes'}}).centre,false);
 for(const road of [{...main,width:3.2},{...main,surface:'earth'}])
  assert.deepEqual(roadPaint(road),{centre:false,edges:false});
});

test('adjacent T junctions keep through paint across split ways and open only the joining side',()=>{
 const a={id:'a',x:0,z:0},b={id:'b',x:0,z:8};
 const net=network([
  {...main,id:'north',points:[{x:0,z:-30},a]},
  {...main,id:'south',points:[a,b,{x:0,z:30}]},
  {...main,id:'east',points:[a,{x:20,z:0}]},
  {...main,id:'west',points:[b,{x:-20,z:8}]}
 ]);
 const {junctions}=net.sections(-10,-10,20,30);
 const [first,second]=[...junctions].sort((p,q)=>p.z-q.z);
 assert.deepEqual(first.through,new Set(['north','south']));
 assert.deepEqual(second.through,new Set(['south']));
 assert.equal(first.arms.find(a=>!first.through.has(a.id)).dx,1);
 assert.equal(second.arms.find(a=>!second.through.has(a.id)).dx,-1);
});

test('give-way lines mark only the incoming side road and match the traffic stop line',()=>{
 const p={id:'junction',x:0,z:0};
 const net=network([{...main,points:[{x:-30,z:0},p,{x:30,z:0}]},
  {...main,id:'side',rank:2,width:4,points:[p,{x:0,z:30}]}]);
 const node=[...net.sections(-10,-10,20,20).junctions][0],lines=giveWayMarkings(node);
 assert.equal(lines.length,2);
 assert.equal(lines[0].a.z,giveWayLineDistance);
 assert.equal(lines[0].b.z,giveWayLineDistance);
 assert.equal(lines[0].a.x,0);
 assert.equal(lines[0].b.x,2);
 assert.equal(lines[1].a.z,giveWayLineDistance+.45);
});

test('give-way lines follow curved approaches and ignore outgoing-only and non-traffic arms',()=>{
 const p={id:'junction',x:0,z:0};
 const roads=tags=>[{...main,points:[{x:-30,z:0},p,{x:30,z:0}]},
  {...main,id:'side',rank:2,width:4,tags,points:[p,{x:0,z:2},{x:3,z:6},{x:6,z:10}]}];
 let node=[...network(roads({oneway:'-1'})).sections(-10,-10,20,20).junctions][0];
 const lines=giveWayMarkings(node);
 assert.equal(lines.length,2);
 const first=lines[0],mid={x:(first.a.x+first.b.x)/2,z:(first.a.z+first.b.z)/2};
 assert.ok(Math.abs(mid.x-1.68)<1e-9&&Math.abs(mid.z-4.24)<1e-9);
 assert.ok(Math.abs(Math.hypot(first.a.x-first.b.x,first.a.z-first.b.z)-4)<1e-9);
 node=[...network(roads({oneway:'yes'})).sections(-10,-10,20,20).junctions][0];
 assert.equal(giveWayMarkings(node).length,0);
 const privateRoads=roads({access:'private'});
 node=[...network(privateRoads).sections(-10,-10,20,20).junctions][0];
 assert.equal(giveWayMarkings(node).length,0);
});

test('a higher-class road keeps priority and no give-way lines around a bend',()=>{
 const p={id:'junction',x:0,z:0};
 const net=network([
  {...main,id:'major-west',tags:{highway:'unclassified'},points:[{x:-30,z:0},p]},
  {...main,id:'major-north',tags:{highway:'unclassified'},points:[p,{x:0,z:30}]},
  {...main,id:'minor',tags:{highway:'residential'},points:[p,{x:30,z:0}]}
 ]);
 const node=[...net.sections(-10,-10,20,20).junctions][0],lines=giveWayMarkings(node);
 assert.equal(lines.length,2);
 for(const line of lines)assert.ok(line.a.x>0&&line.b.x>0,'only the minor east approach is marked');
});
