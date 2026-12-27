import test from 'node:test';
import assert from 'node:assert/strict';
import {createWeather} from '../src/environment/weather.js';
import {createStarField,poleTilt,siderealAngle,skyVisibility} from '../src/environment/celestial.js';
import {transformFromKeys} from '../src/editor/transform.js';
import {solarDirection,solarLighting,shadowFocus} from '../src/environment/solar.js';
import {nearestStreetlights,streetlightBrightness} from '../src/environment/streetlights.js';
import {cloudExtent,cloudDetail,cloudCoverage,cloudPosition,createCloudField,moveCloudField,overcastCoverage} from '../src/environment/cloud-field.js';
import {bindEnvironmentPreferences} from '../src/environment/preferences.js';

function environmentControls(){
 return {
  weather:{value:'auto',options:['auto','clear','cloudy','rain'].map(value=>({value}))},
  automaticTime:{checked:true},time:{value:'10'},status:{textContent:''}
 };
}

test('weather and manual time restore across reloads without saving every slider input',()=>{
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
 const controls=environmentControls(),weather=createWeather();
 bindEnvironmentPreferences(controls,weather,'/world/',()=>storage);
 controls.weather.value='clear';controls.weather.onchange();
 controls.time.value='13.5';controls.time.oninput();
 assert.equal(controls.automaticTime.checked,false);
 assert.equal(JSON.parse(values.get('simmetro-environment-v1:/world/')).time,10);
 controls.time.onchange();
 const restored=environmentControls(),next=createWeather();
 bindEnvironmentPreferences(restored,next,'/world/',()=>storage);
 assert.equal(restored.weather.value,'clear');
 assert.equal(restored.automaticTime.checked,false);
 assert.equal(restored.time.value,'13.5');
 const state=next.update(30);
 assert.equal(state.weather,'clear');
 assert.equal(state.time,13.5);
});

test('automatic weather and the day/night cycle can be restored',()=>{
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
 const controls=environmentControls();
 bindEnvironmentPreferences(controls,createWeather(),'/world/',()=>storage);
 controls.weather.value='rain';controls.weather.onchange();
 controls.weather.value='auto';controls.weather.onchange();
 controls.time.value='18';controls.time.oninput();controls.time.onchange();
 controls.automaticTime.checked=true;controls.automaticTime.onchange();
 const restored=environmentControls(),next=createWeather();
 bindEnvironmentPreferences(restored,next,'/world/',()=>storage);
 assert.equal(restored.weather.value,'auto');
 assert.equal(restored.automaticTime.checked,true);
 assert.equal(next.update(25).time,19);
 assert.equal(next.update(100).weather,'cloudy');
});

test('invalid or unavailable saved preferences are reported without breaking the controls',()=>{
 const controls=environmentControls(),storage={getItem:()=>'{',setItem(){throw Error('Storage blocked');}};
 bindEnvironmentPreferences(controls,createWeather(),'/world/',()=>storage);
 assert.match(controls.status.textContent,/Could not restore environment settings/);
 controls.weather.value='clear';controls.weather.onchange();
 assert.match(controls.status.textContent,/Could not save environment settings: Storage blocked/);
 const invalid=environmentControls();
 bindEnvironmentPreferences(invalid,createWeather(),'/world/',()=>({
  getItem:()=>JSON.stringify({weather:'snow',automaticTime:false,time:12})
 }));
 assert.match(invalid.status.textContent,/Invalid saved environment settings/);
 assert.equal(invalid.weather.value,'auto');
});

test('celestial dots keep fixed directions on a unit sphere',()=>{
 const field=createStarField(),{positions,styles}=field;
 assert.deepEqual(field,createStarField());
 assert.equal(positions.length,styles.length);
 for(let i=0;i<positions.length;i+=3){
  assert.ok(Math.abs(Math.hypot(positions[i],positions[i+1],positions[i+2])-1)<1e-9);
 }
});

test('constellation strokes join only bright stars in 13 separate figures',()=>{
 const {links,styles}=createStarField(),neighbours=new Map();
 for(let i=0;i<links.length;i++){
  const a=links[i],b=links[i^1];
  assert.equal(styles[3*a+1],.95);
  assert.notEqual(a,b);
  if(!neighbours.has(a))neighbours.set(a,[]);
  neighbours.get(a).push(b);
 }
 const seen=new Set();
 function visit(a){
  if(seen.has(a))return;
  seen.add(a);
  neighbours.get(a).forEach(visit);
 }
 let count=0;
 for(const a of neighbours.keys())if(!seen.has(a)){visit(a);count++;}
 assert.equal(count,13);
 assert.equal(seen.size,styles.filter((v,i)=>i%3===1&&v===.95).length);
});

test('Alderney sky places the pole above north and Orion south at winter midnight',()=>{
 const angle=siderealAngle(Date.UTC(2026,11,21),0);
 assert.ok(Math.sin(poleTilt)<0);
 assert.ok(Math.abs(Math.asin(Math.cos(poleTilt))*180/Math.PI-49.714)<.01);
 assert.ok(Math.abs(angle*180/Math.PI-5.6*15)<5);
});

test('the sky tracks time selection, keeps turning when paused and crosses midnight continuously',()=>{
 const weather=createWeather();
 weather.setTime(23);
 weather.setAutomaticTime(false);
 const paused=weather.update(50);
 assert.equal(paused.time,23);
 assert.equal(paused.skyHours,25);
 weather.setTime(23.5);
 weather.setAutomaticTime(true);
 const next=weather.update(25);
 assert.equal(next.time,.5);
 assert.equal(next.skyHours,24.5);
});

test('stars brighten through twilight and disappear under overcast',()=>{
 const at=time=>skyVisibility(solarDirection(time).y,0);
 assert.ok(at(12)>0&&at(12)<at(18)&&at(18)<at(18.5)&&at(18.5)<at(0));
 assert.ok(at(0)>at(5.5)&&at(5.5)>at(6)&&at(6)>at(12));
 assert.equal(skyVisibility(-1,.5),.5);
 assert.equal(skyVisibility(-1,1),0);
});

test('sun follows a continuous day arc from sunrise to sunset',()=>{
 let sunrise=solarDirection(6),morning=solarDirection(9),noon=solarDirection(12),evening=solarDirection(15),sunset=solarDirection(18),midnight=solarDirection(0),nextMidnight=solarDirection(24);
 assert.ok(sunrise.x>.999&&Math.abs(sunrise.y)<1e-9);
 assert.ok(sunset.x<-.999&&Math.abs(sunset.y)<1e-9);
 assert.ok(morning.y>0&&noon.y>morning.y&&evening.y>0);
 assert.ok(morning.x>0&&evening.x<0&&midnight.y<0);
 for(let axis of ['x','y','z'])assert.ok(Math.abs(midnight[axis]-nextMidnight[axis])<1e-9);
 for(let direction of [sunrise,morning,noon,evening,sunset,midnight])assert.ok(Math.abs(Math.hypot(direction.x,direction.y,direction.z)-1)<1e-9);
});

test('direct sun and its shadows are disabled at night and in overcast or rainy weather',()=>{
 let clear=solarLighting(10,'clear',.2);
 assert.ok(clear.visible&&clear.intensity>0);
 for(let [time,weather,cloud] of [[10,'cloudy',.75],[10,'rain',1],[0,'clear',.2],[18,'clear',.2]]){
  let lighting=solarLighting(time,weather,cloud);
  assert.equal(lighting.visible,false);assert.equal(lighting.intensity,0);
 }
});

test('direct sunlight fades with cloud cover rather than the selected weather mode',()=>{
 const bright=solarLighting(10,'clear',.3),hazy=solarLighting(10,'rain',.6),overcast=solarLighting(10,'clear',.75);
 assert.ok(bright.intensity>hazy.intensity&&hazy.intensity>0);
 assert.equal(overcast.intensity,0);assert.equal(overcast.visible,false);
});

test('clear skies favour directional light while cloud cover increases diffuse fill and softens shadows',()=>{
 const clear=solarLighting(10,'clear',.2),hazy=solarLighting(10,'cloudy',.6),overcast=solarLighting(10,'rain',1);
 assert.ok(clear.intensity/clear.ambient>3,'sunlit surfaces should stand out from sky-lit shade');
 assert.ok(clear.intensity>hazy.intensity&&hazy.intensity>overcast.intensity);
 assert.ok(clear.ambient<hazy.ambient&&hazy.ambient<overcast.ambient);
 assert.ok(clear.shadow>hazy.shadow);
 const night=solarLighting(0,'clear',.2),dawn=solarLighting(6,'clear',.2);
 assert.ok(night.ambient>0&&night.ambient<dawn.ambient&&dawn.ambient<clear.ambient);
 assert.equal(night.intensity,0);
});

test('shadow focus stays on a world-anchored light-space texel grid as the camera moves',()=>{
 for(const time of [6.1,9,12,16,17.9]){
  const direction=solarDirection(time),texel=96/2048,h=Math.hypot(direction.x,direction.z);
  for(const x of [103,103.002,103.006,359.4]){
   const p=shadowFocus(x,4.2,-776,direction,texel);
   const side=(p.x*direction.z-p.z*direction.x)/h;
   const up=(-p.x*direction.y*direction.x-p.z*direction.y*direction.z)/h+p.y*h;
   assert.ok(Math.abs(side/texel-Math.round(side/texel))<1e-8);
   assert.ok(Math.abs(up/texel-Math.round(up/texel))<1e-8);
   assert.ok(Math.hypot(p.x-x,p.y-4.2,p.z+776)<=texel/Math.SQRT2+1e-9);
  }
 }
});

test('weather changes automatically, can be overridden and returns to automatic',()=>{
 let weather=createWeather(),state=weather.update(1);
 assert.equal(state.weather,'clear');
 state=weather.update(120);assert.equal(state.weather,'cloudy');
 state=weather.update(120);assert.equal(state.weather,'rain');assert.ok(state.rain>.9);
 weather.setWeather('clear');state=weather.update(30);assert.equal(state.weather,'clear');assert.ok(state.rain<.1);
 weather.setWeather('auto');assert.equal(weather.update(1).weather,'rain');
 assert.ok(Number.isFinite(state.windDegrees));assert.ok(Math.hypot(state.windX,state.windZ)>0);
 assert.throws(()=>weather.setWeather('snow'));
});

test('rain only falls under substantial cloud cover during either transition',()=>{
 const weather=createWeather();weather.setWeather('rain');
 let raining=false;
 for(let i=0;i<80;i++){
  const state=weather.update(.5);
  if(state.rain>0){raining=true;assert.ok(state.cloud>.7);assert.equal(overcastCoverage(state.cloud),1);}
 }
 assert.ok(raining);
 weather.setWeather('clear');
 for(let i=0;i<80;i++){
  const state=weather.update(.5);
  if(state.rain>0){assert.ok(state.cloud>.7);assert.equal(overcastCoverage(state.cloud),1);}
 }
 assert.equal(weather.update(1).rain,0);
});

test('overcast sky builds before rain and leaves clear skies uncovered',()=>{
 assert.equal(overcastCoverage(.2),0);
 assert.ok(overcastCoverage(.625)>0&&overcastCoverage(.625)<1);
 assert.equal(overcastCoverage(.7),1);
 assert.equal(overcastCoverage(1),1);
});

test('cloud layers follow the same wind, with faster drift aloft and coverage tied to weather',()=>{
 const field=createCloudField(),eye={x:0,z:0},origin={x:0,y:0,z:0},wind={windX:3,windZ:-4};
 const before=field.map(layer=>cloudPosition(layer,layer.clouds[0],eye,origin));
 moveCloudField(field,wind,2);
 const after=field.map(layer=>cloudPosition(layer,layer.clouds[0],eye,origin));
 for(let i=0;i<field.length;i++){
  assert.ok(Math.abs(after[i].x-before[i].x-wind.windX*2*field[i].speed)<1e-9);
  assert.ok(Math.abs(after[i].z-before[i].z-wind.windZ*2*field[i].speed)<1e-9);
 }
 assert.ok(field[1].height>field[0].height&&field[1].speed>field[0].speed);
 const clouds=field[0].clouds,shown=amount=>clouds.reduce((sum,c)=>sum+cloudCoverage(c,amount),0);
 assert.ok(shown(.2)<shown(.75)&&shown(.75)<shown(1));
 assert.ok(shown(.75)>clouds.length*.7);
});

test('wind bearing describes the shared velocity clockwise from north',()=>{
 const weather=createWeather();
 for(const dt of [0,90,120,240,480]){
  const state=weather.update(dt),radians=state.windDegrees*Math.PI/180,speed=Math.hypot(state.windX,state.windZ);
  assert.ok(Math.abs(Math.sin(radians)-state.windX/speed)<1e-12);
  assert.ok(Math.abs(-Math.cos(radians)-state.windZ/speed)<1e-12);
 }
});

test('manual time pauses and resumes the day/night cycle',()=>{
 let weather=createWeather();weather.setAutomaticTime(false);weather.setTime(23.9);
 assert.equal(weather.update(30).time,23.9);
 weather.setAutomaticTime(true);assert.ok(weather.update(10).time<1);
 assert.throws(()=>weather.setTime(NaN));
});

test('streetlights fade at dusk and dawn regardless of weather',()=>{
 assert.equal(streetlightBrightness(12),0);
 assert.equal(streetlightBrightness(0),1);
 assert.ok(streetlightBrightness(18)>0&&streetlightBrightness(18)<1);
 assert.ok(streetlightBrightness(18.5)>streetlightBrightness(18));
 assert.ok(streetlightBrightness(5.5)>streetlightBrightness(6));
 assert.equal(streetlightBrightness(24),streetlightBrightness(0));
});

test('streetlight illumination is limited to the nearest streamed lamps',()=>{
 let entity=(id,kind,x,z)=>({r:{id,kind,x,z}});
 let lamps=[entity('far','lamppost',51,0),entity('near','lamppost',2,0),entity('second','lamppost',0,3),entity('third','lamppost',4,0),entity('fourth','lamppost',5,0),entity('fifth','lamppost',6,0),entity('not-a-lamp','tree',1,0)];
 assert.deepEqual(nearestStreetlights(lamps,{x:0,z:0}).map(e=>e.r.id),['near','second','third','fourth']);
 assert.deepEqual(nearestStreetlights([lamps[0]],{x:0,z:0}),[]);
 assert.deepEqual(nearestStreetlights([],{x:0,z:0}),[]);
});

test('editor arrows move relative to view and brackets rotate',()=>{
 let r={x:10,z:20,yaw:0},keys=new Set(['ArrowUp','BracketRight']);
 let moved=transformFromKeys(r,keys,1,Math.PI/2);
 assert.ok(Math.abs(moved.x-8)<1e-9);assert.ok(Math.abs(moved.z-20)<1e-9);
 assert.equal(moved.yaw,Math.PI/2);assert.deepEqual(r,{x:10,z:20,yaw:0});
 assert.equal(transformFromKeys(r,new Set(),1,0),null);
});

test('clouds simplify before the horizon and vanish on both sides of a wrap',()=>{
 const origin={x:-512,y:0,z:640};
 for(const layer of createCloudField()){
  const half=layer.spread/2,cloud=layer.clouds[0];
  assert.ok(half>=2400);
  assert.equal(cloudExtent(layer,half*.6),1);
  assert.equal(cloudDetail(layer,half*.1),1);
  assert.equal(cloudDetail(layer,half*.5),0);
  assert.ok(cloudExtent(layer,half*.8)>.49&&cloudExtent(layer,half*.8)<.51);
  for(const axis of ['x','z'])for(const delta of [-.01,.01]){
   const eye={x:cloud.x,z:cloud.z};
   eye[axis]+=half+delta;
   const p=cloudPosition(layer,cloud,eye,origin);
   assert.equal(cloudExtent(layer,Math.hypot(p.x+origin.x-eye.x,p.z+origin.z-eye.z)),0);
  }
 }
});
