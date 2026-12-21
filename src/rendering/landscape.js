import * as T from 'three';
import {hash,noise} from '../world/world.js';
import {createWaterMotion,rippleMetres,rippleValue} from './water-motion.js';

const colors={
 grass:0x849854,sand:0xe8cc91,gravel:0xa39982,rock:0x857c70,
 sea:0x877e68,freshwater:0x766c4f,concrete:0xb4b3a7
};
const heath=new T.Color(0x96944e),meadow=new T.Color(0x58814c),wet=new T.Color(0x987f58);
export function paintGround(color,p,x,z){
 color.set(colors[p.kind]);
 if(p.kind==='grass')color.lerp(meadow,noise(x,z,68,90)).lerp(heath,noise(x,z,27,71)*.48);
 if(p.kind==='sand')color.lerp(wet,Math.max(0,1-p.height/.95));
 const scale=p.kind==='rock' ? .62+.48*hash(Math.floor(x/3),Math.floor(z/3),56):.9+.16*noise(x,z,5,73);
 color.multiplyScalar(scale);
}

// Tiling ripples in absolute world metres keep the surface continuous across
// tile boundaries and floating-origin changes. The mesh itself stays level.
function rippleMap(){
 const n=128,data=new Uint8Array(n*n*4),tau=2*Math.PI;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const u=i*tau/n,v=j*tau/n;
  const value=rippleValue(u,v);
  data.set([value,value,value,255],(j*n+i)*4);
 }
 const map=new T.DataTexture(data,n,n);
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
 map.generateMipmaps=true;map.needsUpdate=true;
 return map;
}
const waterMotion=createWaterMotion(),shoreTime={value:0};
let waterMaterial;
export function moveWater(dt,wind,eye){
 if(!waterMaterial)return;
 waterMotion.update(dt,wind,eye);
 const m=waterMotion.state;
 waterMaterial.map.matrix.set(m.alongX,m.alongZ,m.offsetX,m.acrossX,m.acrossZ,m.offsetY,0,0,1);
 shoreTime.value=m.time;
}

const ocean=new T.Color(0x185a78),shallows=new T.Color(0x40b6b5),lake=new T.Color(0x286560);
export function addWater(group,t,n,samples,indices,positions){
 if(!samples.some(p=>p.depth>0))return;
 if(!waterMaterial){
  const map=rippleMap();map.matrixAutoUpdate=false;
  waterMaterial=new T.MeshPhongMaterial({map,vertexColors:true,shininess:62,specular:0x516870});
  waterMaterial.onBeforeCompile=shader=>{
   shader.uniforms.shoreTime=shoreTime;
   shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
     attribute float waterDepth;
     varying float shoreDepth;
     varying vec2 shorePosition;
     varying float shoreStrength;`)
    .replace('#include <begin_vertex>',`#include <begin_vertex>
     shoreDepth=waterDepth;
     shorePosition=uv*${rippleMetres}.0;
     shoreStrength=position.y>0.0?.35:1.0;`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
     uniform float shoreTime;
     varying float shoreDepth;
     varying vec2 shorePosition;
     varying float shoreStrength;
     float shoreNoise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.0-2.0*f);
      vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),
       dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+vec2(1,1),vec2(127.1,311.7))))*43758.5453);
      return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
     }`)
    .replace('#include <color_fragment>',`#include <color_fragment>
     vec2 sx=dFdx(shorePosition),sy=dFdy(shorePosition);
     float determinant=abs(sx.x*sy.y-sx.y*sy.x);
     vec2 depthSlope=vec2(dFdx(shoreDepth)*sy.y-dFdy(shoreDepth)*sx.y,
       dFdy(shoreDepth)*sx.x-dFdx(shoreDepth)*sy.x)/max(determinant,1e-6);
     float slope=length(depthSlope);
     float distanceToShore=max(shoreDepth,0.0)/max(slope,.001);
     float foamNoise=shoreNoise(shorePosition*.65+vec2(shoreTime*.025,-shoreTime*.018));
     float foamEdge=1.0-smoothstep(.1,.55+foamNoise+min(fwidth(distanceToShore),.6),distanceToShore);
     float wash=.5+.5*sin(distanceToShore*3.0-shoreTime*1.2+foamNoise*2.0);
     float foam=foamEdge*(.32+.34*foamNoise+.2*wash)*step(.001,slope)*step(0.0,shoreDepth)*shoreStrength;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.87,.82),foam);`);
  };
 }
 const xyz=[],rgb=[],uv=[],depth=[],faces=[],c=new T.Color();
 for(let k=0;k<samples.length;k++){
  const p=samples[k],x=positions?positions[k*3]:k%(n+1)*t.size/n,z=positions?positions[k*3+2]:Math.floor(k/(n+1))*t.size/n;
  xyz.push(x,p.water,z);
  uv.push((t.x+x)/rippleMetres,(t.z+z)/rippleMetres);
  depth.push(p.depth);
  c.copy(p.water>0?lake:ocean).lerp(shallows,.8*Math.max(0,1-Math.max(0,p.depth)/4));
  rgb.push(c.r,c.g,c.b);
 }
 for(let i=0;i<indices.length;i+=3){
  const a=indices[i],b=indices[i+1],c=indices[i+2];
  if(samples[a].depth>0||samples[b].depth>0||samples[c].depth>0)faces.push(a,b,c);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geo.setAttribute('waterDepth',new T.Float32BufferAttribute(depth,1));
 geo.setIndex(faces);geo.computeVertexNormals();
 const mesh=new T.Mesh(geo,waterMaterial);
 mesh.receiveShadow=true;group.add(mesh);group.userData.owned.push(geo);
}
