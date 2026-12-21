import * as T from 'three';
import {rng} from '../world/world.js';
import {receiverPlaneShadows} from './shadow-filter.js';
import {applyParallax} from './parallax.js';

const prepared=new WeakSet();
const shadowChunk=receiverPlaneShadows(T.ShaderChunk.shadowmap_pars_fragment);
let grain;
function surfaceGrain(){
 if(grain)return grain;
 const size=128,random=rng(4917),pixels=new Uint8Array(size*size);
 for(let i=0;i<pixels.length;i++)pixels[i]=Math.round(random()*255);
 grain=new T.DataTexture(pixels,size,size,T.RedFormat);
 grain.wrapS=grain.wrapT=T.RepeatWrapping;
 grain.generateMipmaps=true;grain.minFilter=T.LinearMipmapLinearFilter;grain.magFilter=T.LinearFilter;
 grain.needsUpdate=true;
 return grain;
}

function prepare(material){
 if(prepared.has(material))return;
 prepared.add(material);
 if(material.transparent||!(material.isMeshLambertMaterial||material.isMeshPhongMaterial||material.isMeshStandardMaterial))return;
 const compile=material.onBeforeCompile,key=material.customProgramCacheKey(),textured=!!(material.map||material.normalMap||material.bumpMap);
 const depth=material.map&&material.bumpMap&&(material.userData.parallaxDepth??Math.min(.009,material.bumpScale));
 material.onBeforeCompile=function(shader,renderer){
  compile.call(this,shader,renderer);
  shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',shadowChunk);
  if(depth>0)applyParallax(shader,depth);
  if(textured)return;
  shader.uniforms.surfaceGrain={value:surfaceGrain()};
  shader.uniforms.surfaceStrength={value:material.shininess>60||material.metalness>.5?.5:1};
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSurfacePosition;\nvarying vec3 vSurfaceViewPosition;')
   .replace('#include <project_vertex>',`#include <project_vertex>
    // Sample the undeformed surface so grain follows transforms and skinning.
    vSurfacePosition=position;
    vSurfaceViewPosition=mvPosition.xyz;`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
   uniform sampler2D surfaceGrain;
   uniform float surfaceStrength;
   varying vec3 vSurfacePosition;
   varying vec3 vSurfaceViewPosition;
   vec3 grainNormal(vec3 position,vec3 n,float height){
    vec3 a=dFdx(position),b=dFdy(position),r1=cross(b,n),r2=cross(n,a);
    float determinant=dot(a,r1);
    vec3 gradient=dFdx(height)*r1+dFdy(height)*r2;
    return normalize(max(abs(determinant),1e-10)*n-sign(determinant)*gradient);
   }`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec3 surfaceNormal=abs(cross(dFdx(vSurfacePosition),dFdy(vSurfacePosition)));
    vec2 surfaceUv=surfaceNormal.y>max(surfaceNormal.x,surfaceNormal.z)?vSurfacePosition.xz:
     surfaceNormal.x>surfaceNormal.z?vSurfacePosition.zy:vSurfacePosition.xy;
    float surfaceNoise=texture2D(surfaceGrain,surfaceUv*0.5).r-0.5;
    diffuseColor.rgb*=1.0+surfaceStrength*surfaceNoise*0.18;
    float surfaceHeight=surfaceStrength*surfaceNoise*0.0012;
    normal=grainNormal(vSurfaceViewPosition,normal,surfaceHeight);`);
 };
 material.customProgramCacheKey=()=>key+'|receiver-plane-1'+(depth>0?'|pom-1':textured?'':'|surface-grain-5');
 material.needsUpdate=true;
}

export function prepareSurfaceDetails(scene){
 scene.traverseVisible(object=>{
  if(!object.isMesh||object.userData.noShadow)return;
  for(const material of Array.isArray(object.material)?object.material:[object.material])prepare(material);
 });
}

export function clonePreparedMaterial(source){
 const material=source.clone();
 material.onBeforeCompile=source.onBeforeCompile;
 material.customProgramCacheKey=source.customProgramCacheKey;
 if(prepared.has(source))prepared.add(material);
 return material;
}
