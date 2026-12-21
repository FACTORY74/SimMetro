import test from 'node:test';
import assert from 'node:assert/strict';
import {drawMinimap,minimapPoint,zoomMinimap,updateWindIndicator} from '../src/rendering/minimap.js';

function context(){
 const calls=[];
 const ctx={calls};
 for(const name of ['setTransform','clearRect','beginPath','arc','fill','save','clip','fillRect','moveTo','lineTo','closePath','stroke','translate','rotate','restore','fillText']){
  ctx[name]=(...args)=>calls.push({name,args,fillStyle:ctx.fillStyle});
 }
 return ctx;
}

test('minimap keeps north up and centres world coordinates on the player',()=>{
 let player={x:100,z:-30};
 assert.deepEqual(minimapPoint(100,-30,player),{x:128,y:128});
 assert.ok(minimapPoint(110,-30,player).x>128);
 assert.ok(minimapPoint(100,-40,player).y<128);
});

test('minimap draws nearby road and building geometry and rotates the player marker',()=>{
 let ctx=context(),player={x:100,z:-30},a={x:100,z:-30},b={x:110,z:-30};
 drawMinimap(ctx,{player,yaw:Math.PI/2,roads:[
  {points:[a,b],width:6.2,bounds:{minX:100,maxX:110,minZ:-30,maxZ:-30}},
  {points:[{x:500,z:500},{x:510,z:500}],width:6,bounds:{minX:500,maxX:510,minZ:500,maxZ:500}}
 ],buildings:[{points:[a,b,{x:110,z:-20}],minX:100,maxX:110,minZ:-30,maxZ:-20}],features:[],records:[],trees:[],vehicles:[],landscape:null});
 assert.ok(ctx.calls.some(c=>c.name==='moveTo'&&c.args[0]===128&&c.args[1]===128));
 assert.ok(ctx.calls.some(c=>c.name==='lineTo'&&Math.abs(c.args[0]-minimapPoint(110,-30,player).x)<1e-9&&c.args[1]===128));
 assert.ok(ctx.calls.some(c=>c.name==='rotate'&&c.args[0]===-Math.PI/2));
 assert.deepEqual(ctx.calls.filter(c=>c.name==='fillText').map(c=>c.args[0]),['150 m','N','E','S','W']);
 assert.ok(!ctx.calls.some(c=>c.name==='lineTo'&&c.args[0]===minimapPoint(510,500,player).x));
});

test('wind indicator shows downwind direction and speed, including calm conditions',()=>{
 const indicator={setAttribute(name,value){this[name]=value;}},arrow={style:{}},label={};
 for(const [wind,angle] of [
  [{windX:3,windZ:0,windDegrees:90},0],[{windX:0,windZ:3,windDegrees:180},Math.PI/2],
  [{windX:-3,windZ:0,windDegrees:270},Math.PI],[{windX:0,windZ:-3,windDegrees:0},-Math.PI/2]
 ]){
  updateWindIndicator(indicator,arrow,label,wind);
  assert.equal(arrow.style.transform,`rotate(${angle}rad)`);
  assert.equal(arrow.style.visibility,'');
  assert.equal(label.textContent,'3.0 m/s');
  assert.match(indicator['aria-label'],new RegExp(`toward ${wind.windDegrees} degrees`));
 }
 updateWindIndicator(indicator,arrow,label,{windX:0,windZ:0,windDegrees:0});
 assert.equal(arrow.style.visibility,'hidden');assert.equal(label.textContent,'0.0 m/s');
});

test('zoom changes the visible range and stays within its limits',()=>{
 let player={x:0,z:0},initial=minimapPoint(30,0,player,150);
 assert.ok(minimapPoint(30,0,player,zoomMinimap(150,true)).x>initial.x);
 assert.ok(minimapPoint(30,0,player,zoomMinimap(150,false)).x<initial.x);
 let zoomedIn=150,zoomedOut=150;
 for(let i=0;i<30;i++){zoomedIn=zoomMinimap(zoomedIn,true);zoomedOut=zoomMinimap(zoomedOut,false);}
 assert.equal(zoomedIn,40);assert.equal(zoomedOut,1200);
 let ctx=context();
 drawMinimap(ctx,{player,yaw:0,roads:[],buildings:[],features:[],records:[],trees:[],vehicles:[],landscape:null,range:zoomedIn});
 assert.ok(ctx.calls.some(c=>c.name==='fillText'&&c.args[0]==='40 m'));
});

test('zoomed-out minimap includes roads beyond the zoomed-in view',()=>{
 let player={x:0,z:0},road={points:[{x:200,z:0},{x:210,z:0}],width:6,bounds:{minX:200,maxX:210,minZ:0,maxZ:0}};
 let scene={player,yaw:0,roads:[road],buildings:[],features:[],records:[],trees:[],vehicles:[],landscape:null};
 let near=context(),far=context();
 drawMinimap(near,{...scene,range:100});drawMinimap(far,{...scene,range:300});
 let x=minimapPoint(200,0,player,300).x;
 assert.ok(!near.calls.some(c=>c.name==='moveTo'&&c.args[0]===x&&c.args[1]===128));
 assert.ok(far.calls.some(c=>c.name==='moveTo'&&c.args[0]===x&&c.args[1]===128));
});

test('landscape minimap samples the actual terrain and water',()=>{
 let ctx=context(),samples=[];
 let landscape={sample(x,z){samples.push({x,z});return {kind:x<0?'sea':'grass'};}};
 drawMinimap(ctx,{player:{x:0,z:0},yaw:0,roads:[],buildings:[],features:[],records:[],trees:[],vehicles:[],landscape});
 assert.ok(samples.some(p=>p.x<0)&&samples.some(p=>p.x>0));
 assert.ok(ctx.calls.some(c=>c.name==='fillRect'&&c.fillStyle==='#38758b'));
 assert.ok(ctx.calls.some(c=>c.name==='fillRect'&&c.fillStyle==='#789854'));
});
