import test from 'node:test';
import assert from 'node:assert/strict';
import {createWaterMotion,rippleMetres,rippleValue,waterSurfaceHeight,waterDetailScale} from '../src/rendering/water-motion.js';

import {waterMaps} from '../src/rendering/water-maps.js';

test('cached wave samples preserve the original normal map across tile seams',()=>{
 const {n,normals,ripples}=waterMaps(16),step=1/n;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const u=i/n,v=j/n,k=(j*n+i)*4;
  const x=(waterSurfaceHeight(u-step,v)-waterSurfaceHeight(u+step,v))/(2*step*rippleMetres);
  const y=(waterSurfaceHeight(u,v-step)-waterSurfaceHeight(u,v+step))/(2*step*rippleMetres);
  const length=Math.hypot(x,y,1);
  assert.deepEqual(normals.slice(k,k+4),new Uint8Array([Math.round((x/length*.5+.5)*255),
   Math.round((y/length*.5+.5)*255),Math.round((1/length*.5+.5)*255),Math.round(128+waterSurfaceHeight(u,v)*700)]));
  assert.equal(ripples[k],Math.trunc(rippleValue(u*2*Math.PI,v*2*Math.PI)));
 }
});

function coordinates(state,point){
 return {
  x:(state.alongX*point.x+state.alongZ*point.z)/rippleMetres+state.offsetX,
  y:(state.acrossX*point.x+state.acrossZ*point.z)/rippleMetres+state.offsetY
 };
}
function samePhase(a,b){
 for(const axis of ['x','y'])assert.ok(Math.abs((a[axis]-b[axis])-Math.round(a[axis]-b[axis]))<1e-9);
}
function detailCoordinates(state,point){
 const uv=coordinates(state,point);
 return {x:-(uv.y-state.offsetY)*waterDetailScale+state.detailX,
  y:(uv.x-state.offsetX)*waterDetailScale+state.detailY};
}

test('water ripples include fine surface chop and tile without seams',()=>{
 const n=256,step=2*Math.PI/n;
 let curvature=0;
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
  const u=i*step,v=j*step,value=rippleValue(u,v);
  assert.ok(value>=0&&value<=255);
  curvature+=(rippleValue(u+step,v)-2*value+rippleValue(u-step,v))**2;
  if(j===0){
   assert.ok(Math.abs(value-rippleValue(u,v+2*Math.PI))<1e-9);
   assert.ok(Math.abs(value-rippleValue(u+2*Math.PI,v))<1e-9);
  }
 }
 assert.ok(Math.sqrt(curvature/(n*n))>2,'fine chop must remain visible between broad wave crests');
});

test('water texture coordinates track the wind in every direction',()=>{
 const motion=createWaterMotion(),eye={x:1320,z:-950};
 for(const wind of [{windX:3,windZ:4},{windX:-5,windZ:0},{windX:0,windZ:-2}]){
  motion.update(0,wind,eye);
  const s=motion.state,speed=Math.hypot(wind.windX,wind.windZ);
  assert.ok(Math.abs(s.acrossX*wind.windX+s.acrossZ*wind.windZ)<1e-9);
  assert.ok(Math.abs(s.alongX*wind.windX+s.alongZ*wind.windZ-speed)<1e-9);
 }
});

test('rough water has irregular slopes in both directions and seamless tiling',()=>{
 const n=128,step=1/256;
 let across=0,along=0;
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
  const u=i/n,v=j/n,h=waterSurfaceHeight(u,v);
  assert.ok(Number.isFinite(h));
  assert.ok(128+h*700>=0&&128+h*700<=255,'surface height must fit the foam texture channel');
  along+=((waterSurfaceHeight(u+step,v)-waterSurfaceHeight(u-step,v))/(2*step*rippleMetres))**2;
  across+=((waterSurfaceHeight(u,v+step)-waterSurfaceHeight(u,v-step))/(2*step*rippleMetres))**2;
  if(j===0){
   assert.ok(Math.abs(h-waterSurfaceHeight(u+1,v))<1e-9);
   assert.ok(Math.abs(h-waterSurfaceHeight(u,v+1))<1e-9);
  }
 }
 assert.ok(Math.sqrt(along/n/n)>.12,'windward slopes must break up highlights');
 assert.ok(Math.sqrt(across/n/n)>.06,'crosswind noise must prevent smooth parallel bands');
});

test('wave crests run across the wind for cardinal and diagonal directions',()=>{
 const n=128,step=4*rippleMetres/n,eye={x:1320,z:-950};
 for(const wind of [{windX:3.8,windZ:0},{windX:0,windZ:-3.8},{windX:-3,windZ:4}]){
  const motion=createWaterMotion();
  motion.update(0,wind,eye);
  const s=motion.state;
  const sample=point=>{
   const uv=coordinates(s,point);
   return Math.floor(rippleValue(uv.x*2*Math.PI,uv.y*2*Math.PI));
  };
  let along=0,across=0;
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
   const point={x:i*rippleMetres/n,z:j*rippleMetres/n},base=sample(point);
   along+=(sample({x:point.x+s.alongX*step,z:point.z+s.alongZ*step})-base)**2;
   across+=(sample({x:point.x+s.acrossX*step,z:point.z+s.acrossZ*step})-base)**2;
   assert.ok(base>=0&&base<=255,'ripple pixels must not wrap when stored as bytes');
  }
  assert.ok(along>5*across,'irregular crests must still run across the wind, not along their motion');
 }
});

test('a moderate wind moves the ripple pattern noticeably within half a second',()=>{
 const motion=createWaterMotion(),eye={x:0,z:0},wind={windX:3.8,windZ:0},n=128;
 motion.update(0,wind,eye);
 const first={...motion.state};
 motion.update(.5,wind,eye);
 let difference=0;
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
  const point={x:i*rippleMetres/n,z:j*rippleMetres/n};
  const a=coordinates(first,point),b=coordinates(motion.state,point);
  const before=Math.floor(rippleValue(a.x*2*Math.PI,a.y*2*Math.PI));
  const after=Math.floor(rippleValue(b.x*2*Math.PI,b.y*2*Math.PI));
  difference+=(before-after)**2;
 }
 assert.ok(Math.sqrt(difference/(n*n))>8,'water should visibly change at ordinary wind speeds');
});

test('changing wind preserves phase at the viewer and ripples drift downwind',()=>{
 const motion=createWaterMotion(),eye={x:1406,z:-1087};
 motion.update(0,{windX:2,windZ:3},eye);
 const before=coordinates(motion.state,eye);
 const detailBefore=detailCoordinates(motion.state,eye);
 motion.update(0,{windX:-4,windZ:1},eye);
 samePhase(coordinates(motion.state,eye),before);
 samePhase(detailCoordinates(motion.state,eye),detailBefore);
 motion.update(5,{windX:-4,windZ:1},eye);
 samePhase(coordinates(motion.state,{x:eye.x-4*(.65/3)*5,z:eye.z+(.65/3)*5}),before);
 const prior={...motion.state};
 motion.update(2,{windX:0,windZ:0},{x:0,z:0});
 assert.equal(motion.state.time,prior.time+2);
 for(const key of ['acrossX','acrossZ','alongX','alongZ','offsetY'])assert.equal(motion.state[key],prior[key]);
 assert.ok(motion.state.offsetX<prior.offsetX,'calm water retains a gentle drift');
});

test('layered sea noise evolves rather than translating a frozen pattern, even without wind',()=>{
 const eye={x:1406,z:-1087},n=32;
 for(const wind of [{windX:0,windZ:0},{windX:3.8,windZ:0}]){
  const motion=createWaterMotion();
  motion.update(0,wind,eye);
  const before={...motion.state};
  motion.update(.5,wind,eye);
  const after=motion.state;
  let changed=0,evolved=0;
  const sample=(s,u,v)=>.6*waterSurfaceHeight(u,v)+
   .4*waterSurfaceHeight(-(v-s.offsetY)*waterDetailScale+s.detailX,
    (u-s.offsetX)*waterDetailScale+s.detailY);
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
   const point={x:eye.x+i*rippleMetres/n,z:eye.z+j*rippleMetres/n};
   const a=coordinates(before,point),b=coordinates(after,point);
   changed+=(sample(before,a.x,a.y)-sample(after,b.x,b.y))**2;
   const translated={...after,detailX:before.detailX,detailY:before.detailY};
   evolved+=(sample(translated,b.x,b.y)-sample(after,b.x,b.y))**2;
  }
  assert.ok(Math.sqrt(changed/n/n)>.01,'the sea must visibly change within half a second');
  assert.ok(Math.sqrt(evolved/n/n)>.005,'detail must change relative to the main ripples');
 }
});
