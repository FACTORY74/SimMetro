import {ShaderChunk} from 'three';

// Project a metre of relief onto the screen using the local surface basis.
// Applying UV derivatives afterwards also handles rotated and triplanar maps.
export function parallaxShader(fetch='textureGrad'){
 return `
 vec2 reliefRay(vec3 eye){
   vec3 dx=-dFdx(eye),dy=-dFdy(eye),axis=cross(dx,dy);
   float area=max(length(axis),1e-12);
   vec3 n=axis/area,v=normalize(eye);
   float fade=1.-smoothstep(7.,24.,length(eye));
   vec2 tangent=vec2(dot(v,cross(dy,n)),dot(v,cross(n,dx)))/area;
   return -tangent*fade/max(abs(dot(v,n)),.2);
 }
 vec2 reliefOffset(sampler2D heights,vec4 channel,vec2 uv,vec2 dx,vec2 dy,vec2 ray){
   float pixels=length(ray);
   if(pixels<.35)return vec2(0.);
   vec2 travel=(dx*ray.x+dy*ray.y)*smoothstep(.35,1.,pixels);
   float steps=clamp(ceil(pixels),5.,16.);
   float previous=0.;
   // March from the highest surface, then interpolate the first crossing.
   // Explicit gradients keep mip selection stable inside divergent loops.
   for(int i=0;i<=16;i++){
     float t=float(i)/steps;
     float gap=1.-dot(${fetch}(heights,uv+travel*t,dx,dy),channel)-t;
     if(gap<=0.)return travel*(t+gap/(steps*max(previous-gap,1e-6)));
     previous=gap;
   }
   return travel;
 }`;
}

export function applyParallax(shader,depth){
 const bump='#include <bumpmap_pars_fragment>',map='#include <map_fragment>';
 if(!shader.fragmentShader.includes(bump)||!shader.fragmentShader.includes(map))return;
 shader.uniforms.reliefDepth={value:depth};
 shader.fragmentShader=shader.fragmentShader
  .replace(bump,`uniform float reliefDepth;
    vec2 reliefUv;
    ${parallaxShader()}
    ${ShaderChunk.bumpmap_pars_fragment.replaceAll('vBumpMapUv','reliefUv')}`)
  .replace(map,`vec2 shift=reliefOffset(bumpMap,vec4(1.,0.,0.,0.),vBumpMapUv,
     dFdx(vBumpMapUv),dFdy(vBumpMapUv),reliefRay(vViewPosition)*reliefDepth);
    reliefUv=vBumpMapUv+shift;
    ${ShaderChunk.map_fragment.replaceAll('vMapUv','(vMapUv+shift)')}`);
}
