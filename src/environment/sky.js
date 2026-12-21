import * as T from 'three';
import {overcastCoverage} from './cloud-field.js';

export function createSky(scene){
 const uniforms={
  skyColour:{value:new T.Color()},sunDirection:{value:new T.Vector3()},
  warmth:{value:0},orange:{value:new T.Color('#ff8a16')},
  red:{value:new T.Color('#ff3e16')},
  cloudCover:{value:0},cloudOffset:{value:new T.Vector2()},cloudHeight:{value:1},daylight:{value:1}
 };
 const material=new T.ShaderMaterial({
  uniforms,side:T.BackSide,depthWrite:false,depthTest:false,fog:false,
  vertexShader:`
   varying vec3 skyDirection;
   void main(){
    skyDirection=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
   }`,
  fragmentShader:`
   varying vec3 skyDirection;
   uniform vec3 skyColour,sunDirection,orange,red;
   uniform float warmth,cloudCover,cloudHeight,daylight;
   uniform vec2 cloudOffset;
   float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x),
     mix(hash(i+vec2(0.0,1.0)),hash(i+1.0),f.x),f.y);
   }
   void main(){
    vec3 d=normalize(skyDirection);
    vec2 bearing=normalize(sunDirection.xz);
    float facing=dot(normalize(d.xz+vec2(0.00001)),bearing);
    float fan=pow(smoothstep(-0.65,1.0,facing),0.85);
    float horizon=exp(-pow((d.y-0.025)/0.34,2.0));
    float upper=exp(-pow((d.y-0.12)/0.58,2.0));
    vec3 colour=mix(skyColour,red,warmth*fan*upper*0.72);
    colour=mix(colour,mix(red,orange,smoothstep(0.2,1.0,facing)),
     warmth*fan*horizon*0.98);
    if(cloudCover>0.0){
     vec2 cloud=d.xz/max(d.y,0.12)*cloudHeight+cloudOffset;
     vec2 facets=vec2(cloud.x+cloud.y*.35,cloud.y*.866);
     vec2 cell=floor(facets),part=fract(facets);
     float triangle=step(1.0,part.x+part.y);
     float facet=hash(cell+triangle*vec2(19.19,7.77));
     float variation=mix(.5,.55*noise(cloud*.12)+.45*facet,smoothstep(.04,.22,d.y));
     vec3 overcast=vec3(.49,.53,.57)*(.75+.4*variation)*(.12+.88*daylight);
     colour=mix(colour,overcast,cloudCover*smoothstep(-.04,-.005,d.y));
    }
    gl_FragColor=vec4(colour,1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 });
 const dome=new T.Mesh(new T.SphereGeometry(20000,32,16),material);
 dome.renderOrder=-100;dome.frustumCulled=false;scene.add(dome);
 return (eye,origin,colour,direction,warmth,state,layer)=>{
  dome.position.set(eye.x-origin.x,eye.y-origin.y,eye.z-origin.z);
  uniforms.skyColour.value.copy(colour);
  uniforms.sunDirection.value.copy(direction);
  uniforms.warmth.value=warmth;
  uniforms.cloudCover.value=overcastCoverage(state.cloud);
  uniforms.cloudOffset.value.set((eye.x-layer.driftX)/100,(eye.z-layer.driftZ)/100);
  uniforms.cloudHeight.value=Math.max(35,layer.height-eye.y)/100;
  uniforms.daylight.value=state.daylight;
 };
}
