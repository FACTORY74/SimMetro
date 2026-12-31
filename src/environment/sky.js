import * as T from 'three';
import {attribute,uniform,positionLocal,vec2,vec3,mix,smoothstep,exp,fract,sin,dot,floor,normalize} from 'three/tsl';
import {overcastCoverage} from './cloud-field.js';
import {createStarField,galacticPole,poleTilt,siderealAngle,skyVisibility} from './celestial.js';

function createStars(rotation,visibility){
 const {positions,styles,links}=createStarField(),geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('style',new T.Float32BufferAttribute(styles,3));
 const direction=rotation.mul(positionLocal),style=attribute('style','vec3');
 const fade=visibility.mul(smoothstep(.015,.23,direction.y));
 const options={depthWrite:false,depthTest:true,blending:T.AdditiveBlending,fog:false};
 const material=new T.PointsNodeMaterial(options);
 material.positionNode=direction.mul(19000);
 material.colorNode=mix(vec3(.68,.82,1),vec3(1,.8,.65),style.z.mul(.5).add(.5)).mul(style.y).mul(fade);
 const stars=new T.Points(geometry,material);
 stars.frustumCulled=false;stars.renderOrder=-100;
 const lines=new T.BufferGeometry();
 lines.setAttribute('position',geometry.attributes.position);
 lines.setIndex(links);
 const line=new T.LineBasicNodeMaterial(options);
 line.positionNode=material.positionNode;
 line.colorNode=vec3(.52,.72,1).mul(fade).mul(visibility).mul(.05);
 const guides=new T.LineSegments(lines,line);
 guides.frustumCulled=false;guides.renderOrder=stars.renderOrder;
 stars.add(guides);
 return stars;
}

export function createSky(scene){
 const rotation=uniform(new T.Matrix3()),visibility=uniform(0),sky=uniform(new T.Color());
 const sun=uniform(new T.Vector3()),warm=uniform(0),cover=uniform(0),offset=uniform(new T.Vector2());
 const height=uniform(1),day=uniform(1);
 const material=new T.MeshBasicNodeMaterial({side:T.BackSide,depthWrite:false,depthTest:false,fog:false});
 const d=normalize(positionLocal);
 const facing=dot(normalize(d.xz.add(.00001)),normalize(sun.xz.add(.00001)));
 const fan=smoothstep(-.65,1,facing).pow(.85).mul(warm);
 const glow=(x,scale)=>exp(x.mul(x).mul(-scale));
 const red=vec3(1,.048,.008),orange=vec3(1,.255,.008);
 const zenith=mix(sky,vec3(.032,.19,.52),smoothstep(.0,.64,d.y).pow(.55).mul(day));
 const angle=dot(d,sun).max(0);
 const halo=angle.pow(12).mul(.19).add(angle.pow(420).mul(1.8));
 const scattered=zenith.add(mix(vec3(1,.89,.65),orange,warm).mul(halo).mul(day));
 const upper=mix(scattered,red,fan.mul(glow(d.y.sub(.12),3)).mul(.72));
 const sunset=mix(upper,mix(red,orange,smoothstep(.2,1,facing)),fan.mul(glow(d.y.sub(.025),8.65)));
 const latitude=dot(d,rotation.mul(vec3(...galacticPole)));
 const band=vec3(.025,.04,.075).mul(glow(latitude,55)).mul(visibility).mul(smoothstep(.015,.23,d.y));
 const horizon=.12;
 const cloud=d.xz.div(d.y.max(horizon)).mul(height).add(offset);
 const cell=floor(vec2(cloud.x.add(cloud.y.mul(.35)),cloud.y.mul(.866)));
 const facet=fract(sin(dot(cell,vec2(127.1,311.7))).mul(43758.5453));
 // Below the projection clamp each cell stretches down to the horizon.
 // Fade its contrast to the mean shade while keeping the overcast sky opaque.
 const detail=smoothstep(horizon,.24,d.y);
 const shade=mix(.5,facet,detail).mul(.24).add(.85);
 const grey=vec3(.49,.53,.57).mul(shade).mul(day.mul(.88).add(.12));
 material.colorNode=mix(sunset.add(band),grey,cover.mul(smoothstep(-.04,-.005,d.y)));
 const dome=new T.Mesh(new T.SphereGeometry(20000,32,16),material),stars=createStars(rotation,visibility);
 dome.renderOrder=-101;dome.frustumCulled=false;scene.add(dome,stars);
 const tilt=new T.Matrix4().makeRotationX(poleTilt),spin=new T.Matrix4();
 const midnightUTC=new Date().setUTCHours(0,0,0,0);
 return (eye,origin,colour,direction,warmth,state,layer)=>{
  dome.position.set(eye.x-origin.x,eye.y-origin.y,eye.z-origin.z);
  stars.position.copy(dome.position);
  const angle=siderealAngle(midnightUTC,state.skyHours);
  rotation.value.setFromMatrix4(spin.makeRotationY(-angle).premultiply(tilt));
  sky.value.copy(colour);sun.value.copy(direction);warm.value=warmth;
  cover.value=overcastCoverage(state.cloud);
  visibility.value=skyVisibility(direction.y,cover.value);
  stars.visible=visibility.value>.012;
  offset.value.set((eye.x-layer.driftX)/100,(eye.z-layer.driftZ)/100);
  height.value=Math.max(35,layer.height-eye.y)/100;
  day.value=state.daylight;
 };
}
