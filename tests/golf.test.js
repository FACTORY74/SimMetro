import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validObjectChunk,objectChunksNear} from '../src/world/object-chunks.js';
import {terrainPatchAt,grassExclusionArea} from '../src/world/features.js';
import {golfBallSurface,golfItems,golfBallRadius,strikeGolfBall,sinkGolfBall,golfSurfaces} from '../src/world/golf.js';
import {footballState,stepBall} from '../src/world/football.js';
import {drawMinimap} from '../src/rendering/minimap.js';
import {hooks} from './three-loader.js';
const {drawTerrainPatches}=await import('../src/rendering/terrain-patches.js');
const T=await import('three');
const {generate}=await import('../src/assets/assets.js');
hooks.deregister();

test('first hole streams across tile boundaries and shows all four cuts on the map',()=>{
 const read=file=>JSON.parse(readFileSync(new URL('../'+file,import.meta.url)));
 const world=read('alderney-world.json'),player={x:1049,z:-300};
 const patches=objectChunksNear(world,player,150).flatMap(key=>{
  const chunk=read('alderney-world-chunks/'+world.objectChunkFiles[key]);
  assert.ok(validObjectChunk(key,chunk));
  return chunk.features.filter(f=>f.id.startsWith('golf-01-'));
 });
 assert.equal(patches.filter(p=>p.kind==='patch-bunker').length,2);
 assert.ok(patches.every(p=>grassExclusionArea(p)));
 for(const [x,z,kind] of [[1049,-300,'tee-box'],[1110,-317,'fairway'],[1174,-335,'green'],[1116,-336,'bunker']]){
  const top=terrainPatchAt(patches.values(),x,z);
  assert.equal(top.kind,'patch-'+kind);
  assert.ok(objectChunksNear(world,{x,z},0).includes(top.tileKey));
 }
 const colours=new Set(),ctx=new Proxy({fill(){colours.add(this.fillStyle);}},{get:(o,k)=>o[k]??(()=>{})});
 drawTerrainPatches(ctx,patches,{x:1024,z:-320,size:64},8);
 for(const p of Object.values(golfSurfaces))assert.ok(colours.has(p.colour));
 colours.clear();
 drawMinimap(ctx,{player,yaw:0,features:patches.values(),records:[],roads:[],buildings:[],trees:[],vehicles:[],airfield:world.airfield});
 for(const p of Object.values(golfSurfaces))assert.ok(colours.has(p.colour));
});

test('sand absorbs impacts and a putt rolls further on the green than on the fairway',()=>{
 function run(kind,y){
  const ball=footballState({x:0,y,z:0},golfBallRadius);
  ball.vx=2;
  let height=0,landed=false;
  for(let i=0;i<600&&!ball.asleep;i++){
   stepBall(ball,1/60,()=>0,()=>false,()=>golfBallSurface('patch-'+kind),()=>{landed=true;});
   if(landed)height=Math.max(height,ball.y);
  }
  assert.ok(ball.asleep);
  return {height,distance:ball.x};
 }
 assert.ok(run('bunker',1).height<run('fairway',1).height*.2);
 const distances=['bunker','rough','tee-box','fairway','green'].map(kind=>run(kind,0).distance);
 assert.ok(distances.every((d,i)=>!i||d>distances[i-1]));
});

test('a short chip settles in downhill rough even on a 25 percent grade',()=>{
 const b=footballState({x:0,y:0,z:0},golfBallRadius);
 b.asleep=true;
 strikeGolfBall(b,-Math.PI/2,true,.046);
 const ground=x=>-Math.max(0,x-4)*.25;
 let landing;
 for(let frame=0;frame<300&&!b.asleep;frame++){
  stepBall(b,1/60,ground,()=>false,()=>golfBallSurface(),p=>{landing??=p.x;});
 }
 assert.ok(landing>3.5&&landing<4.5);
 assert.ok(b.asleep&&b.x>=landing&&b.x-landing<1);
});

test('a putt loses speed immediately on leaving the green for unmarked rough',()=>{
 function run(edge){
  const b=footballState({x:0,y:0,z:0},golfBallRadius);
  b.vx=3;
  for(let frame=0;frame<360&&!b.asleep;frame++)
   stepBall(b,1/60,()=>0,()=>false,x=>golfBallSurface(x<edge?'patch-green':undefined));
  assert.ok(b.asleep);
  return b.x;
 }
 assert.ok(run(Infinity)>4);
 const stopped=run(1);
 assert.ok(stopped>1&&stopped<2);
 assert.ok(run(0)<1);
});

test('golf objects have visible geometry and cups only on the hole and combined pin',()=>{
 for(const kind of Object.keys(golfItems)){
  const model=generate(kind,1);
  const bounds=new T.Box3().setFromObject(model.group);
  assert.ok(!bounds.isEmpty()&&Number.isFinite(bounds.max.y),kind);
  assert.equal(!!model.cup,['golf-hole','golf-pin'].includes(kind));
  if(kind==='golf-ball')assert.ok(Math.abs(bounds.max.y-2*golfBallRadius)<.001);
 }
});

test('a putt drops into the cup while a chip and an off-line putt miss',()=>{
 const cup={r:{x:0,z:-1},y:0};
 function shot(x,chip){
  const b=footballState({x,y:0,z:0},golfBallRadius);
  b.asleep=true;
  assert.ok(strikeGolfBall(b,0,chip));
  assert.ok(!strikeGolfBall(b,0,chip));
  for(let i=0;i<30;i++)stepBall(b,1/30,()=>0,()=>false,()=>golfSurfaces['patch-green'],b=>sinkGolfBall(b,[cup]));
  return b;
 }
 const made=shot(0,false);
 assert.ok(made.holed&&made.asleep&&made.y<0&&made.z===-1);
 assert.ok(!strikeGolfBall(made,0,false));
 assert.ok(shot(.07,false).z< -1);
 assert.ok(shot(0,true).z< -1);
 assert.ok(!sinkGolfBall({x:0,y:0,z:-1,vx:0,vy:0,vz:-5},[cup]));
});
