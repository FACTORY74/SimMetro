import * as T from 'three';
import {overcastCoverage} from './cloud-field.js';
import {createStarField,galacticPole,poleTilt,siderealAngle,skyVisibility} from './celestial.js';

function createStars(uniforms){
 const {positions,styles,links}=createStarField(),geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('style',new T.Float32BufferAttribute(styles,3));
 // Keep additive points in the opaque queue between the dome and the sun,
 // so clouds and scenery always draw over them.
 const material=new T.ShaderMaterial({
  uniforms,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,
  vertexShader:`
   uniform mat3 celestialRotation;
   uniform float visibility,pixelScale;
   attribute vec3 style;
   varying vec4 star;
   void main(){
    vec3 d=celestialRotation*position;
    vec3 tint=mix(vec3(.68,.82,1.),vec3(1.,.94,.86),.5+.5*style.z);
    tint=mix(tint,vec3(1.,.52,.31),smoothstep(.65,1.,style.z));
    star=vec4(tint,style.y*visibility*smoothstep(.015,.23,d.y));
    gl_PointSize=style.x*pixelScale;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(d*19000.,1.);
   }`,
  fragmentShader:`
   varying vec4 star;
   void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float r=dot(p,p);
    gl_FragColor=vec4(star.rgb,star.a*(exp(-7.*r)+.1*exp(-2.8*r)));
   }`
 });
 const stars=new T.Points(geometry,material);
 stars.frustumCulled=false;stars.renderOrder=-100;
 stars.onBeforeRender=renderer=>{uniforms.pixelScale.value=renderer.getPixelRatio();};
 const lines=new T.BufferGeometry();
 lines.setAttribute('position',geometry.attributes.position);
 lines.setIndex(links);
 const guides=new T.LineSegments(lines,new T.ShaderMaterial({
  uniforms,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,
  vertexShader:`
   uniform mat3 celestialRotation;
   varying float altitude;
   void main(){
    vec3 d=celestialRotation*position;
    altitude=d.y;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(d*19000.,1.);
   }`,
  fragmentShader:`
   uniform float visibility;
   varying float altitude;
   void main(){
    float fade=visibility*visibility*smoothstep(.015,.23,altitude);
    gl_FragColor=vec4(.52,.72,1.,.05*fade);
   }`
 }));
 guides.frustumCulled=false;guides.renderOrder=stars.renderOrder;
 stars.add(guides);
 return stars;
}

export function createSky(scene){
 const uniforms={
  celestialRotation:{value:new T.Matrix3()},visibility:{value:0},pixelScale:{value:1},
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
   uniform mat3 celestialRotation;
   uniform float visibility;
   float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x),
     mix(hash(i+vec2(0.0,1.0)),hash(i+1.0),f.x),f.y);
   }
   vec3 milkyWay(vec3 p){
    // Project onto the galactic plane without a longitude seam.
    float latitude=dot(p,vec3(${galacticPole.join(',')}));
    if(abs(latitude)>.42)return vec3(0.);
    vec2 uv=vec2(dot(p,vec3(.975,0.,-.222)),dot(p,vec3(.101,.89,.445)));
    vec2 q=uv*9.+latitude*vec2(7.,-13.);
    float dust=.5*noise(q)+.28*noise(q*3.)+.15*noise(q*9.)+.07*noise(q*27.);
    float lane=latitude+.055*(noise(uv*18.)-.5);
    float band=exp(-latitude*latitude*24.)+.85*exp(-latitude*latitude*115.);
    band*=1.-.65*exp(-lane*lane*650.);
    return mix(vec3(.022,.038,.077),vec3(.10,.072,.065),smoothstep(.42,.85,dust))
     *band*dust*dust;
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
    if(visibility>.012 && d.y>.015){
     colour+=milkyWay(d*celestialRotation)*visibility*smoothstep(.015,.23,d.y);
    }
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
 const dome=new T.Mesh(new T.SphereGeometry(20000,32,16),material),stars=createStars(uniforms);
 dome.renderOrder=-101;dome.frustumCulled=false;scene.add(dome,stars);
 const tilt=new T.Matrix4().makeRotationX(poleTilt),spin=new T.Matrix4();
 const midnightUTC=new Date().setUTCHours(0,0,0,0);
 return (eye,origin,colour,direction,warmth,state,layer)=>{
  dome.position.set(eye.x-origin.x,eye.y-origin.y,eye.z-origin.z);
  stars.position.copy(dome.position);
  const angle=siderealAngle(midnightUTC,state.skyHours);
  uniforms.celestialRotation.value.setFromMatrix4(spin.makeRotationY(-angle).premultiply(tilt));
  uniforms.skyColour.value.copy(colour);
  uniforms.sunDirection.value.copy(direction);
  uniforms.warmth.value=warmth;
  uniforms.cloudCover.value=overcastCoverage(state.cloud);
  uniforms.visibility.value=skyVisibility(direction.y,uniforms.cloudCover.value);
  uniforms.cloudOffset.value.set((eye.x-layer.driftX)/100,(eye.z-layer.driftZ)/100);
  uniforms.cloudHeight.value=Math.max(35,layer.height-eye.y)/100;
  uniforms.daylight.value=state.daylight;
 };
}
