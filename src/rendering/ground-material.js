import * as THREE from 'three';
import {parallaxShader} from './parallax.js';
import {createLandSplat,splatShader} from './land-splat.js';
import {groundDetail,groundNoiseShader,cliffShader} from './ground-detail.js';

// All streamed leaves share the same maps. The live origin restores absolute
// coordinates after a rebase, including the vertical shift during flight.
export function createGroundMaterial(renderer,origin,land,edits){
  const splat=createLandSplat(land,edits);
  const detail=groundDetail();
  function groundTexture(data,colorSpace = THREE.NoColorSpace) {
    const texture = new THREE.DataTexture(data,detail.size,detail.size);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true; texture.anisotropy = Math.min(8,renderer.capabilities.getMaxAnisotropy());
    texture.colorSpace = colorSpace; texture.needsUpdate = true;
    return texture;
  }
  const material=new THREE.MeshStandardMaterial({
    vertexColors:true,side:THREE.DoubleSide,roughness:1,
    map:groundTexture(detail.color,THREE.SRGBColorSpace),
    bumpMap:groundTexture(detail.height),bumpScale:.055
  });
  const cliffMap=groundTexture(detail.rock,THREE.SRGBColorSpace);
  const seabedMap=groundTexture(detail.seabedColor,THREE.SRGBColorSpace);
  const seabedBumpMap=groundTexture(detail.seabedHeight);
  const sandMap=groundTexture(detail.sandColor,THREE.SRGBColorSpace);
  const sandBumpMap=groundTexture(detail.sandHeight);
  material.userData.parallaxDepth=0; // Custom projections below handle relief.
  material.userData.refreshPaint=splat.refresh;
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,splat.uniforms);
    shader.uniforms.cliffMap={value:cliffMap};
    shader.uniforms.groundOrigin={value:origin};
    shader.uniforms.seabedMap={value:seabedMap};shader.uniforms.seabedBumpMap={value:seabedBumpMap};
    shader.uniforms.sandMap={value:sandMap};shader.uniforms.sandBumpMap={value:sandBumpMap};
    shader.vertexShader=shader.vertexShader.replace('#include <common>',
      '#include <common>\nvarying vec3 terrainNormal; attribute float landMask,sandMask; varying float coverMask,sandMaskValue; uniform vec3 groundOrigin;\nvarying vec2 groundPosition;\nvarying float groundHeight;')
      .replace('#include <begin_vertex>',
        '#include <begin_vertex>\nterrainNormal=mat3(modelMatrix)*normal;coverMask=landMask;sandMaskValue=sandMask;vec4 groundWorld=modelMatrix*vec4(position,1.0);\ngroundPosition=groundWorld.xz+groundOrigin.xz;\ngroundHeight=groundWorld.y+groundOrigin.y;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+groundNoiseShader+parallaxShader('groundSampleGrad')+splatShader+cliffShader+
      '\nvarying float groundHeight;\nuniform sampler2D seabedMap;\nuniform sampler2D seabedBumpMap;\nuniform sampler2D sandMap;\nuniform sampler2D sandBumpMap;')
      .replace('#include <map_fragment>','')
      .replace('#include <color_fragment>',`#include <color_fragment>
        diffuseColor.rgb=splat(diffuseColor.rgb,groundPosition,mineral);
        vec2 groundUv=groundPosition/8.0;
        float dry=max(smoothstep(-.3,1.4,groundHeight),coverMask);
        mineral=mix(1.,mineral,dry);
        grassDetail*=dry;
        sandDetail*=dry;
        vec2 ray=reliefRay(vViewPosition);
        vec2 dx=dFdx(groundUv),dy=dFdy(groundUv);
        vec4 red=vec4(1.,0.,0.,0.);
        seabedShift=reliefOffset(seabedBumpMap,red,groundUv,dx,dy,ray*.016*mineral);
        grassShift=reliefOffset(bumpMap,red,groundUv,dx,dy,ray*.012*grassDetail);
        vec3 stone=groundSampleGrad(seabedMap,groundUv+seabedShift,dx,dy).rgb;
        vec3 blades=groundSampleGrad(map,groundUv+grassShift,dx,dy).rgb;
        vec3 sand=vec3(.49);
        sandShift=vec2(0.);
        if(sandDetail>.001){
          sandShift=reliefOffset(sandBumpMap,red,groundUv,dx,dy,ray*.008*sandDetail);
          sand=groundSampleGrad(sandMap,groundUv+sandShift,dx,dy).rgb;
        }
        diffuseColor.rgb*=vec3(.49)*(1.-mineral-grassDetail-sandDetail)+stone*mineral+blades*grassDetail+sand*sandDetail;
        diffuseColor.rgb=cliffColour(diffuseColor.rgb,vec3(groundPosition.x,groundHeight,groundPosition.y),ray);`+
        '\ndiffuseColor.rgb*=.88+.2*groundNoise(groundPosition*.025)+.1*groundNoise(groundPosition*.22);')
      .replace('#include <bumpmap_pars_fragment>',THREE.ShaderChunk.bumpmap_pars_fragment
        .replaceAll('vBumpMapUv','groundPosition/8.0').replaceAll('texture2D( bumpMap,','groundRelief(')
        .replace('return vec2( dBx, dBy );',`return mix(vec2(dBx,dBy),
          vec2(dFdx(cliffHeight),dFdy(cliffHeight))/max(vec2(.01),
            vec2(length(dFdx(vViewPosition)),length(dFdy(vViewPosition)))),cliffWeight);`)
        .replace('uniform float bumpScale;',`uniform float bumpScale;
          vec2 seabedShift,grassShift,sandShift;
          vec4 groundRelief(vec2 uv){
            vec2 dx=dFdx(uv),dy=dFdy(uv);
            vec4 value=groundSample(seabedBumpMap,uv+seabedShift)*mineral+groundSample(bumpMap,uv+grassShift)*grassDetail;
            if(sandDetail>.001)value+=groundSampleGrad(sandBumpMap,uv+sandShift,dx,dy)*sandDetail;
            return value;
          }`));
  };
  material.customProgramCacheKey=()=> 'simmetro-streamed-ground-v7';
  return material;
}
