import test from 'node:test';
import assert from 'node:assert/strict';
import {hooks} from './three-loader.js';
import {createGolfMeter} from '../src/rendering/golf-meter.js';
import {createGolfPlay,impactTime,golfForecast} from '../src/world/golf-play.js';
import {footballState,stepBall} from '../src/world/football.js';
import {golfBallRadius,golfSurfaces,sinkGolfBall,strikeGolfBall} from '../src/world/golf.js';
import {personDimensions} from '../src/world/person.js';
const T=await import('three');
const {golfCamera,markerPosition}=await import('../src/rendering/golf-overlay.js');
const {createGolfClub,golfPose}=await import('../src/rendering/golf-swing.js');
const {createPlayerView}=await import('../src/rendering/player-view.js');
hooks.deregister();

function fixture(){
 const b=footballState({x:1049,y:67,z:-300},golfBallRadius);
 b.asleep=true;
 const entity={r:{kind:'golf-ball'},renderPosition:b,ball:new T.Group()};
 const game=createGolfPlay();
 function step(seconds,cups=[]){
  for(let i=0;i<Math.round(seconds*60);i++){
   stepBall(b,1/60,()=>67,()=>false,()=>golfSurfaces['patch-green'],ball=>sinkGolfBall(ball,cups));
   game.advance(1/60,true);
  }
 }
 return {b,entity,game,step};
}

test('backswing precedes impact, measured chip trail rises and falls, reset works in flight',()=>{
 const {b,entity,game,step}=fixture();
 assert.ok(game.begin(entity,0,true));
 assert.ok(!game.begin(entity,0,true));
 step(.5);
 assert.ok(b.asleep&&!game.last);
 step(.15);
 assert.ok(game.swing.hit&&b.vy>0);
 step(.95);
 const trail=game.last.trail;
 assert.ok(Math.max(...trail.map(p=>p.y))>trail.at(-1).y+.3);
 assert.ok(b.y>67&&b.vy<0);
 entity.ball.rotation.x=1;
 assert.equal(game.reset(),entity);
 assert.ok(!game.last&&!game.swing&&b.asleep);
 assert.deepEqual([b.x,b.y,b.z,b.vx,b.vy,b.vz],[1049,67,-300,0,0,0]);
 assert.ok(entity.ball.quaternion.equals(new T.Quaternion()));
});

test('a second shot resets to its own lie, including after holing out',()=>{
 const {game,entity,step,b}=fixture();
 game.begin(entity,0,false);step(10);
 assert.ok(b.asleep&&b.z< -301);
 const z=b.z;
 assert.ok(game.begin(entity,0,false));
 step(3,[{r:{x:b.x,z:z-1},y:67}]);
 assert.ok(b.holed);
 game.reset();
 assert.ok(!b.holed&&b.asleep);
 assert.equal(b.z,z);
 assert.ok(game.begin(entity,0,false));
 game.remove(entity);
 assert.ok(!game.swing&&!game.last);
});

test('both hands follow the shaft and the club face meets the ball at impact',()=>{
 const d=personDimensions({height:1.75,gender:'male'}),club=createGolfClub(),ground=()=>67;
 const start={x:1049,y:67,z:-300},yaw=-1.298;
 const view=createPlayerView(new T.Scene());
 for(const chip of [false,true])for(const time of [0,.2,.4,.58,impactTime,.8,1,1.5]){
  const swing={time,start,yaw,chip},pose=golfPose(d,swing,ground,club);
  assert.ok(pose.reachable);
  for(const side of ['left','right']){
   const grip=club.worldToLocal(new T.Vector3().copy(pose.joints[side+'Hand']));
   assert.ok(Math.hypot(grip.x,grip.z)<.001&&grip.y>.75&&grip.y<1);
  }
  view.swing(swing,ground,(g,x,y,z)=>g.position.set(x,y,z));
  if(time===impactTime){
   const face=view.group.localToWorld(club.localToWorld(new T.Vector3(.023,0,0)));
   assert.ok(Math.abs(face.distanceTo(new T.Vector3(start.x,67+golfBallRadius,start.z))-golfBallRadius)<.003);
  }
 }
});

test('overlay follows the camera after rebasing and keeps out-of-view indicators on screen',()=>{
 const {game,entity}=fixture();
 game.begin(entity,0,true);
 const camera=new T.PerspectiveCamera(65,16/9,.08,35000);
 const origin={x:1024,y:64,z:-320};
 golfCamera(camera,game.swing,origin);camera.updateMatrixWorld();
 const p=new T.Vector3(25,3,20).applyMatrix4(camera.matrixWorldInverse);
 assert.equal(markerPosition(p,1280,720,565).edge,false);
 for(const x of [-5,5])for(const z of [-1,2]){
  const m=markerPosition({x,y:0,z},1280,720,565);
  assert.ok(m.edge&&m.x>=64&&m.x<=1216&&m.y>=87&&m.y<=633);
  assert.equal(Math.sign(m.x-640),Math.sign(x));
 }
});

test('hold time sets shot power on release, with one input owner and a hard limit',()=>{
 const {game,entity,b}=fixture();
 assert.ok(game.startCharge(entity,true,'KeyP',100));
 assert.ok(!game.startCharge(entity,false,3,200));
 assert.ok(!game.release('ShiftLeft',400,0));
 assert.ok(b.asleep&&!game.swing);
 assert.ok(game.release('KeyP',1000,0));
 assert.equal(game.swing.power,.5);
 assert.ok(game.swing.chip);
 game.reset();
 assert.ok(game.startCharge(entity,false,3,2000));
 game.release(3,6000,0);
 assert.equal(game.swing.power,1);
 assert.ok(!game.swing.chip);
 game.reset();
 game.startCharge(entity,true,'KeyP',7000);
 game.cancel();
 assert.ok(!game.release('KeyP',8000,0));
 assert.ok(b.asleep&&!game.swing);
});

test('meter predicts first contact on a slope, records carry once and excludes rollout',()=>{
 let previous=0;
 for(const duration of [100,450,900,1350,1800]){
  const {game,entity,b}=fixture(),fields={};
  const ground=(x,z)=>67-.02*(z+300),surface=()=>golfSurfaces['patch-fairway'];
  const ui=createGolfMeter(id=>fields[id]??={},game,ground,surface);
  game.startCharge(entity,true,'KeyP',0);
  ui(duration,0,true);
  assert.equal(fields['golf-power'].value,Math.floor(duration/1800*100));
  const estimate=golfForecast(b,0,ground,surface)(true,duration/1800);
  assert.match(fields['golf-distance'].textContent,/Est. carry/);
  game.release('KeyP',duration,0);
  game.advance(impactTime,true);
  for(let i=0;i<600&&!game.last.carry;i++){
   stepBall(b,1/60,ground,()=>false,surface,p=>game.contact(p));
   game.advance(1/60,true);
  }
  const {carry}=game.last;
  assert.ok(carry>previous&&Math.abs(carry-estimate)<.25);
  previous=carry;
  ui(duration+6000,0,true);
  assert.equal(fields['golf-distance'].textContent,'Actual carry  '+carry.toFixed(1)+' m');
  for(let i=0;i<120;i++)stepBall(b,1/60,ground,()=>false,surface,p=>game.contact(p));
  assert.equal(game.last.carry,carry);
  assert.ok(-300-b.z>carry);
  game.reset();
  assert.ok(!b.flight&&b.asleep);
 }
 assert.ok(previous>130);
});

test('longer putt holds increase roll, and the meter labels it separately from carry',()=>{
 let previous=0;
 for(const duration of [100,900,1800]){
  const {game,entity,step,b}=fixture(),fields={};
  const ui=createGolfMeter(id=>fields[id]??={},game,()=>67,()=>golfSurfaces['patch-green']);
  game.startCharge(entity,false,1,0);
  ui(duration,0,true);
  assert.match(fields['golf-distance'].textContent,/Est. level roll/);
  game.release(1,duration,0);
  step(18);
  const distance=-300-b.z;
  assert.ok(b.asleep&&distance>previous);
  assert.equal(game.last.carry,undefined);
  previous=distance;
 }
});

test('wind bends golf carry in the indicated direction and the meter follows the curved path',()=>{
 function fly(windX,windZ,power=1){
  const {b}=fixture(),wind={windX,windZ};
  const ground=x=>67+.3*(x-1049);
  const forecast=golfForecast(b,0,ground)(true,power,wind);
  strikeGolfBall(b,0,true,power);
  for(let frame=0;frame<600&&b.flight;frame++)
   stepBall(b,1/60,ground,()=>false,null,()=>true,wind);
  assert.ok(!b.flight);
  const dx=b.x-1049,carry=Math.hypot(dx,b.z+300);
  assert.ok(Math.abs(carry-forecast)<.15);
  return {dx,carry};
 }
 const calm=fly(0,0),right=fly(5,0),left=fly(-5,0);
 assert.equal(calm.dx,0);
 assert.ok(right.dx>1&&right.dx<2&&left.dx< -1&&left.dx> -2);
 assert.ok(right.carry<left.carry);
 assert.ok(fly(0,5).carry<calm.carry&&fly(0,-5).carry>calm.carry);
 assert.ok(fly(5,0,.05).dx<.02);
});

test('putts and post-landing motion ignore changes in wind',()=>{
 const {b}=fixture();
 const roll=(ball,wind)=>{
  for(let i=0;i<120;i++)stepBall(ball,1/60,()=>67,()=>false,()=>golfSurfaces['patch-green'],null,wind);
  return ball;
 };
 for(const chip of [false,true]){
  const ball={...b};
  strikeGolfBall(ball,0,chip,.5);
  for(let i=0;i<600&&ball.flight;i++)stepBall(ball,1/60,()=>67,()=>false,()=>golfSurfaces['patch-green']);
  assert.ok(!ball.flight&&!ball.asleep);
  assert.deepEqual(roll({...ball},{windX:7,windZ:-4}),roll({...ball}));
 }
});
