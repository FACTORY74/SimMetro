import {profile} from '../rendering/quality.js';
import {updateClimate} from '../rendering/climate.js';
import * as T from 'three';
import {height as defaultHeight,rng} from '../world/world.js';
import {createWeather} from './weather.js';
import {solarLighting,shadowFocus} from './solar.js';
import {createSky} from './sky.js';
import {createClouds} from './clouds.js';

export function createEnvironment(scene,landscape,camera){
 const height=landscape?.height??defaultHeight;
 const updateSky=createSky(scene),warmColour=new T.Color(0xff8c42),sunColour=new T.Color(0xffdeb0);
 const skyFill=new T.Color(0xb1d4ff),overcastFill=new T.Color(0xd4dce4),nightFill=new T.Color(0xb8c9e6);
 const groundFill=new T.Color(0x887056),overcastGround=new T.Color(0x6a6b63);
 const weather=createWeather(),ambient=new T.HemisphereLight(skyFill,groundFill,1),sun=new T.DirectionalLight(0xffe4bf,3);
 const shadowSize=profile.shadow,extent=profile.span/2;
 sun.shadow.radius=2;
 sun.castShadow=true;sun.shadow.mapSize.set(shadowSize,shadowSize);sun.shadow.camera.left=-extent;sun.shadow.camera.right=extent;sun.shadow.camera.top=extent;sun.shadow.camera.bottom=-extent;sun.shadow.camera.near=80;sun.shadow.camera.far=280;sun.shadow.bias=-.00015;sun.shadow.normalBias=.04;
 sun.shadow.camera.updateProjectionMatrix();
 scene.add(ambient,sun,sun.target);
 const sunDisc=new T.Mesh(new T.SphereGeometry(14,24,16),new T.MeshBasicMaterial({color:0xffe6a1,fog:false,depthWrite:false,toneMapped:false}));
 sunDisc.renderOrder=-99;
 scene.add(sunDisc);
 const day=new T.Color(0xabcfe7),night=new T.Color(0x111d35),storm=new T.Color(0x71818a),sky=new T.Color();
 scene.background=sky;scene.fog=new T.FogExp2(sky,.0025);
 const random=rng(774),updateClouds=createClouds(scene);
 const count=1400,drops=new Float32Array(count*3),positions=new Float32Array(count*6);
 for(let i=0;i<count;i++){drops[i*3]=(random()-.5)*50;drops[i*3+1]=(random()-.5)*30;drops[i*3+2]=(random()-.5)*50;}
 const rainGeometry=new T.BufferGeometry();rainGeometry.setAttribute('position',new T.BufferAttribute(positions,3));
 const rainMaterial=new T.LineBasicMaterial({color:0xc9ddea,transparent:true,opacity:.7,depthWrite:false}),rain=new T.LineSegments(rainGeometry,rainMaterial);rain.frustumCulled=false;scene.add(rain);
 let last=null;
 const wrap=(v,size)=>((v%size)+size)%size;
 return {
  setWeather:weather.setWeather,setTime:weather.setTime,setAutomaticTime:weather.setAutomaticTime,
  update(dt,eye,origin,sheltered=false){
   let state=weather.update(dt),lighting=solarLighting(state.time,state.weather,state.cloud),{direction,daylight,intensity,visible}=lighting;
   state.daylight=daylight;
   const glow=Math.min(1,1.22*Math.exp(-Math.pow((direction.y-.015)/.28,2)))*(1-state.cloud*.65)*(1-state.rain*.65);
   sky.copy(night).lerp(day,daylight).lerp(storm,state.cloud*.35*daylight);
   sun.color.copy(sunColour).lerp(warmColour,glow);
   sunDisc.material.color.copy(sunColour).lerp(warmColour,glow);
   scene.fog.color.copy(sky).lerp(warmColour,glow*.28);scene.fog.density=(landscape ? .0018 : .0025)+state.rain*.0022+glow*.00038;
   ambient.color.copy(skyFill).lerp(overcastFill,state.cloud).lerp(nightFill,1-daylight);
   ambient.groundColor.copy(groundFill).lerp(overcastGround,state.cloud);
   ambient.intensity=lighting.ambient*(1+.37*daylight);sun.intensity=intensity;sun.castShadow=visible;
   sun.shadow.intensity=lighting.shadow;
   const focus=shadowFocus(eye.x,height(eye.x,eye.z)+2,eye.z,direction,profile.span/shadowSize);
   sun.target.position.set(focus.x-origin.x,focus.y-origin.y,focus.z-origin.z);
   sun.position.set(sun.target.position.x+direction.x*180,sun.target.position.y+direction.y*180,sun.target.position.z+direction.z*180);
   updateClimate(dt,state,sky,sun,origin);
   sunDisc.visible=visible;sunDisc.position.set(eye.x-origin.x+direction.x*600,eye.y-origin.y+direction.y*600,eye.z-origin.z+direction.z*600);
   const cloudLayer=updateClouds(dt,eye,origin,state,daylight,glow,warmColour,camera);
   updateSky(eye,origin,sky,direction,glow,state,cloudLayer);
   rain.visible=state.rain>.01&&!sheltered;rainMaterial.opacity=state.rain*.75;rain.position.set(eye.x-origin.x,eye.y-origin.y,eye.z-origin.z);
   if(rain.visible){for(let i=0;i<count;i++){let n=i*3,v=i*6;drops[n]=wrap(drops[n]+state.windX*dt+25,50)-25;drops[n+1]=wrap(drops[n+1]-18*dt+15,30)-15;drops[n+2]=wrap(drops[n+2]+state.windZ*dt+25,50)-25;positions[v]=drops[n];positions[v+1]=drops[n+1];positions[v+2]=drops[n+2];positions[v+3]=drops[n]-state.windX*.055;positions[v+4]=drops[n+1]+.99;positions[v+5]=drops[n+2]-state.windZ*.055;}rainGeometry.attributes.position.needsUpdate=true;}
   last=state;return state;
  },
  get state(){return last;}
 };
}
