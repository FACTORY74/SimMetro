import test from 'node:test';
import assert from 'node:assert/strict';
import {footballState,stepBall,kickBall,throwBall,ballRadius} from '../src/world/football.js';
import {validObjectRecords} from '../src/world/objects.js';
import {hooks} from './three-loader.js';
const T=await import('three');
const {generate}=await import('../src/assets/assets.js');
hooks.deregister();

const origin={x:0,y:0,z:0},flat=()=>0,clear=()=>false;
function advance(b,seconds,ground=flat,wall=clear,hz=60){
 for(let i=0;i<seconds*hz;i++)stepBall(b,1/hz,ground,wall);
}

test('placeable football has a 22 cm diameter and outward facing panels',()=>{
 const kind='football';
 assert.ok(validObjectRecords([{kind,id:'ball',x:0,z:0,yaw:0,seed:1}]));
 const {ball}=generate(kind,1);
 assert.equal(ball.position.y,ballRadius);
 const {position,color}=ball.geometry.attributes;
 const colours=new Set();
 for(let i=0;i<position.count;i+=3){
  const [a,b,c]=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(position,i+j));
  assert.ok(Math.abs(a.length()-ballRadius)<1e-6);
  assert.ok(b.sub(a).cross(c.sub(a)).dot(a)>0);
  colours.add(color.getX(i));
 }
 assert.equal(colours.size,2);
});

test('walking taps the ball, sprinting lofts it and both eventually stop',()=>{
 const tap=footballState({...origin,x:.4}),shot={...tap};
 assert.ok(!kickBall(tap,origin,-.02,0,1/60));
 assert.ok(kickBall(tap,origin,.026,0,1/60));
 assert.ok(kickBall(shot,origin,.08,0,1/60));
 assert.ok(!kickBall(shot,origin,.08,0,1/60));
 advance(shot,.3);advance(tap,.3);
 assert.ok(shot.y>1&&tap.y<.1&&shot.x>tap.x*2);
 advance(shot,20);advance(tap,20);
 assert.ok(shot.asleep&&tap.asleep&&shot.x>tap.x*3);
});

test('repeated bounces lose energy and settle at ground level',()=>{
 const b=footballState({...origin,y:2});
 let previous=0,impacts=0;
 for(let i=0;i<600;i++){
  stepBall(b,1/60,flat,clear);
  assert.ok(b.y>=0);
  if(b.y===0&&b.vy>0){
   if(impacts)assert.ok(b.vy<previous);
   previous=b.vy;impacts++;
  }
 }
 assert.ok(impacts>=3&&b.asleep&&b.y===0);
});

test('grades overcome rolling resistance and a level runout stops the ball',()=>{
 const b=footballState(origin);
 advance(b,2,x=>.03*x);
 assert.equal(b.x,0);
 const hill=footballState(origin);
 advance(hill,2,x=>Math.max(-1,.2*x));
 assert.ok(hill.x< -1&&hill.vx<0);
 advance(hill,12,x=>Math.max(-1,.2*x));
 assert.ok(hill.asleep&&hill.y===-1);
});

test('throw wakes a resting ball, follows aim and rebounds from a thin wall',()=>{
 const b=footballState({...origin,y:1.2});
 b.asleep=true;
 throwBall(b,-Math.PI/2,.2);
 advance(b,.25,flat,x=>x>=2&&x<=2.1,20);
 assert.ok(b.x<2&&b.vx<0&&b.y>1.2&&Math.abs(b.z)<1e-6);
});
