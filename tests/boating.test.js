import test from 'node:test';
import assert from 'node:assert/strict';
import {deckHeight,deckPosition,onBoat,beginBoardingJump,jumpDeck,stern,bridge,walkDeck,atHelm,atStern,navigable,shorePoint,stepBoat,canBoardBoat,boatBobbing} from '../src/world/boating.js';
import {harbourPlans} from '../src/world/harbour-plans.js';
import {validObjectRecords} from '../src/world/objects.js';
import {alderney} from '../src/world/alderney.js';
import {vehicleDistance,vehiclePoint} from '../src/world/driving.js';

for(const boat of Object.values(harbourPlans))test(boat.name+' supports jumps onto the stern and side decks',()=>{
 const e={boat,r:{x:12,z:-41,yaw:.83},y:2,bob:.065,colliders:[{w:boat.beam,d:boat.length}]};
 const point=(u,v,h)=>onBoat(e,{u,v,h});
 const aft=-boat.length/2,side=boat.beam/2;
 assert.equal(beginBoardingJump(point(0,aft-7,1),[e]),null);
 assert.equal(jumpDeck(e,point(0,aft-.1,1.5)),null);
 assert.ok(jumpDeck(e,point(0,aft+.55,.9)).blocked);
 assert.ok(jumpDeck(e,point(0,0,1.6)).blocked); // Cabin
 for(const u of [side-.3,.3-side]){
  const deck=jumpDeck(e,point(u,0,1.6));
  assert.equal(deck.y,e.y+e.bob+1.15);
  assert.ok(Math.abs(deck.p.u-u)<1e-6);
 }
 for(const dt of [.05,1/60])for(const height of [-.52,0,.85]){
  const player=point(0,aft-.65,height-e.bob);
  let vy=beginBoardingJump(player,[e]).lift,landing;
  for(let t=0;t<1.5;t+=dt){
   const next=point(0,aft-.65+1.6*t,player.y-e.y-e.bob);
   const deck=jumpDeck(e,next);
   if(!deck?.blocked)Object.assign(player,next);
   vy-=9.8*dt;
   player.y+=vy*dt;
   if(vy<0&&player.y<=deck?.y){landing=deck;break;}
  }
  assert.equal(landing?.p.h,1.15);
  assert.ok(walkDeck(landing.p,0,.1,boat).v>landing.p.v);
 }
});

test('Walk from the stern up the starboard stairs, through the lounge and back',()=>{
 let p=stern;
 assert.equal(atStern(p),true);
 const route=[[1.54,0],[0,3.05],[-1.2,0],[0,3.2]];
 for(const [du,dv] of route)p=walkDeck(p,du,dv);
 assert.equal(p.h,3.32);
 assert.ok(atHelm(p));
 assert.ok(atHelm(bridge));
 for(const [du,dv] of route.reverse())p=walkDeck(p,-du,-dv);
 assert.ok(atStern(p));
 assert.ok(Math.abs(p.v-stern.v)<1e-6);
 const stairs=walkDeck(walkDeck(stern,1.54,0),0,1.4);
 assert.equal(walkDeck(stairs,-2,0).h,stairs.h);
});

test('Saloon entrance is open and furniture and rails block motion',()=>{
 const cabin=walkDeck(stern,0,5.8);
 assert.equal(cabin.h,1.19);
 assert.equal(atHelm(cabin),false);
 assert.ok(walkDeck(cabin,3,0).u<.7);
 assert.ok(walkDeck(stern,0,-10).v> -6);
 assert.ok(walkDeck(bridge,0,-5).v> -1);
 assert.equal(deckHeight({u:0,v:9,h:1.15}),null);
});

test('Deck coordinates survive changes in heading and water level',()=>{
 for(const yaw of [0,1.2,-2.8]){
  const boat={r:{x:-431,z:-1200,yaw},y:3};
  const p=deckPosition(boat,onBoat(boat,bridge));
  assert.ok(Math.abs(p.v-bridge.v)<1e-8&&Math.abs(p.u)<1e-8&&atHelm(p));
 }
});

test('boat bobbing is mild, continuous and stable across movement and streaming',()=>{
 const record={id:'harbour-12',kind:'harbour12',seed:174,x:0,z:0,yaw:0},before={...record};
 const samples=Array.from({length:1201},(_,i)=>boatBobbing(record,i/20));
 assert.ok(Math.max(...samples)-Math.min(...samples)>.09,'stationary boats visibly bob');
 assert.ok(samples.every(y=>Math.abs(y)<=.065),'motion stays within 6.5 cm of the waterline');
 for(let i=1;i<samples.length;i++)assert.ok(Math.abs(samples[i]-samples[i-1])<.004,'motion has no per-frame jumps');
 assert.deepEqual(record,before,'animation never changes the saved boat pose');
 assert.equal(boatBobbing({...record,x:200,z:-300,yaw:1.4},12),boatBobbing(record,12),'navigation cannot reset the phase');
 assert.equal(boatBobbing({...record},12),boatBobbing(record,12),'recreating a streamed model preserves its phase');
 assert.notEqual(boatBobbing({...record,id:'harbour-18'},12),boatBobbing(record,12),'different boats do not bob in lockstep');
});

test('stern and helm positions remain attached to the bobbing boat without changing logical water height',()=>{
 for(const yaw of [0,1.2,-2.8])for(const bob of [-.065,0,.065]){
  const boat={r:{x:-431,z:-1200,yaw},y:3,bob};
  for(const deck of [stern,bridge]){
   const position=onBoat(boat,deck),local=deckPosition(boat,position);
   assert.ok(Math.abs(position.y-(3+bob+deck.h))<1e-8);
   assert.ok(Math.abs(local.u-deck.u)<1e-8&&Math.abs(local.v-deck.v)<1e-8&&Math.abs(local.h-deck.h)<1e-8);
   assert.equal(deckHeight(local),deck.h,'bobbing cannot move the player off the deck');
  }
  assert.equal(boat.y,3,'draft and transfer checks retain the unanimated waterline');
 }
});

test('Alderney mooring has a dry boarding point and a clear route east',()=>{
 const pose={x:-431,z:-1200,yaw:Math.PI/2};
 const visit=alderney.places.find(p=>p.label==='Harbour 12 mooring');
 assert.ok(vehicleDistance(visit,pose,{w:4.1,d:12})<4.8);
 const dry=({x,z})=>alderney.field(x,z).height>=0&&alderney.walkable(x,z);
 assert.ok(dry(visit)&&shorePoint(pose,dry));
 for(let x=pose.x;x<-395;x++)assert.ok(navigable({...pose,x},alderney));
 assert.ok(!navigable({...pose,x:-437},alderney));
 assert.equal(shorePoint({...pose,x:-400},dry),null);
});

test('Boat accelerates, coasts, turns, reverses and stops before an obstruction',()=>{
 const a={x:0,z:0,yaw:0,speed:0};
 const step=(throttle,steer,clear=()=>true)=>stepBoat(a,{throttle,steer},.05,clear);
 for(let i=0;i<40;i++)step(1,0);
 const speed=a.speed,z=a.z;
 step(0,1);
 assert.ok(a.z>z&&a.speed<speed&&a.yaw>0);
 const before={...a};
 step(1,0,()=>false);
 assert.deepEqual(a,{...before,speed:0});
 step(-1,0);
 assert.ok(a.z<before.z);
});

test('boarding accepts the reach and quay-height boundaries without extending to unsafe heights',()=>{
 const pose={x:0,z:0,yaw:0},bounds={w:4.1,d:12};
 const point={...vehiclePoint(pose,bounds.w/2+4.8,0),y:1.2};
 assert.ok(canBoardBoat(point,pose,bounds,0));
 assert.equal(canBoardBoat({...point,x:point.x+.01},pose,bounds,0),false);
 assert.equal(canBoardBoat({...point,y:1.21},pose,bounds,0),false);
});

for(const kind of ['harbour12','harbour18','harbour24']){
 const plan=harbourPlans[kind],bounds={w:plan.beam,d:plan.length};
 test(plan.name+' disembarks farther than boarding, including hull corners and rotated quays',()=>{
  for(const yaw of [0,Math.PI/2,-.73]){
   const pose={kind,x:100,z:-200,yaw},b=plan.beam/2,l=plan.length/2;
   const quay=vehiclePoint(pose,b+5.25/Math.sqrt(2),l+5.25/Math.sqrt(2));
   const dry=p=>Math.hypot(p.x-quay.x,p.z-quay.z)<.08;
   assert.equal(canBoardBoat({...quay,y:1.2},pose,bounds,0),false);
   const landing=shorePoint(pose,dry);
   assert.ok(landing,'find a small dry patch diagonally beyond a hull corner');
   assert.ok(vehicleDistance(landing,pose,bounds)>4.8&&vehicleDistance(landing,pose,bounds)<=5.5);
   const side=vehiclePoint(pose,b+5.5,-l+.5);
   assert.ok(shorePoint(pose,p=>Math.hypot(p.x-side.x,p.z-side.z)<.01),'cover side landings near the stern at maximum reach');
   const tooFar=vehiclePoint(pose,b+5.6,0);
   assert.equal(shorePoint(pose,p=>Math.hypot(p.x-tooFar.x,p.z-tooFar.z)<.01),null);
   assert.equal(shorePoint(pose,()=>false),null,'unsafe landing checks remain authoritative');
  }
 });
}

for(const kind of ['harbour18','harbour24']){
 const plan=harbourPlans[kind];
 test(plan.name+' has a continuous path between the stern and flybridge',()=>{
  let p=plan.stern;
  const landing=plan.aft+.64;
  const route=[[plan.stair,0],[0,landing-p.v],[-plan.stair,0],[0,plan.bridge.v-landing]];
  for(const [du,dv] of route)p=walkDeck(p,du,dv,plan);
  assert.equal(p.h,3.32);
  assert.ok(atHelm(p,plan));
  assert.equal(deckHeight(plan.bridge,plan),3.32);
  for(const [du,dv] of route.reverse())p=walkDeck(p,-du,-dv,plan);
  assert.ok(atStern(p,plan));
  assert.ok(Math.abs(p.v-plan.stern.v)<1e-6);
  const saloon=walkDeck(plan.stern,0,plan.aft+2-plan.stern.v,plan);
  assert.equal(saloon.h,1.19);
  assert.ok(walkDeck(saloon,-3,0,plan).u>-.3);
  assert.equal(deckHeight({...plan.stern,u:plan.beam/2},plan),null);
 });
 test(plan.name+' uses its full hull and draft when mooring',()=>{
  const pose={id:kind,kind,x:-436+plan.length/2,z:-1200,yaw:Math.PI/2,seed:1};
  assert.ok(validObjectRecords([pose]));
  assert.ok(navigable(pose,alderney));
  const land=shorePoint(pose,({x,z})=>alderney.field(x,z).height>=0);
  assert.ok(land&&land.x<=-439);
  assert.ok(!navigable({...pose,x:pose.x-5},alderney));
  const shallow={field:()=>({height:.05-plan.draft,water:0})};
  assert.ok(!navigable(pose,shallow));
 });
}
