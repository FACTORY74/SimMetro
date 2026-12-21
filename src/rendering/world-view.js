import * as T from 'three';
import {prepareSurfaceDetails} from './surface-detail.js';

export async function createWorldView(renderer,scene,camera){
 renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.05;
 if(matchMedia('(pointer: coarse)').matches)return {
  render(){prepareSurfaceDetails(scene);renderer.render(scene,camera);},
  resize:(width,height)=>renderer.setSize(width,height)
 };
 const [{EffectComposer},{RenderPass},{GTAOPass},{OutputPass}]=await Promise.all([
  import('https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/postprocessing/EffectComposer.js'),
  import('https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/postprocessing/RenderPass.js'),
  import('https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/postprocessing/GTAOPass.js'),
  import('https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/postprocessing/OutputPass.js')
 ]);
 const size=renderer.getDrawingBufferSize(new T.Vector2());
 const target=new T.WebGLRenderTarget(size.x,size.y,{type:T.HalfFloatType,samples:4});
 const composer=new EffectComposer(renderer,target),ao=new GTAOPass(scene,camera);
 // The override normal pass must discard the same faded fragments as the colour pass.
 ao.normalMaterial.dispose();
 ao.normalMaterial=new T.ShaderMaterial({
  uniforms:{...T.UniformsUtils.clone(T.ShaderLib.normal.uniforms),lodRange:{value:new T.Vector2(0,1)},
   lodInstanced:{value:0},lodPixelScale:{value:new T.Vector2(1,1)}},
  vertexShader:T.ShaderLib.normal.vertexShader.replace('#include <common>',`#include <common>
   varying vec2 vLodRange;
   #ifdef USE_INSTANCING
    attribute vec2 instanceLodRange;
   #endif`).replace('#include <begin_vertex>',`#include <begin_vertex>
   vLodRange=vec2(0.0,1.0);
   #ifdef USE_INSTANCING
    vLodRange=instanceLodRange;
   #endif`),
  fragmentShader:`#include <common>
   #include <alphahash_pars_fragment>
   uniform vec2 lodRange;
   uniform float lodInstanced;
   uniform vec2 lodPixelScale;
   varying vec2 vLodRange;
   `+T.ShaderLib.normal.fragmentShader.replace(
   'vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );',
   `vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
    #include <alphahash_fragment>
    vec2 range=mix(lodRange,vLodRange,lodInstanced);
    float lodNoise=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy*lodPixelScale),vec2(0.06711056,0.00583715))));
    if(lodNoise<range.x||lodNoise>=range.y)discard;`),
  blending:T.NoBlending,toneMapped:false,alphaHash:true
 });
 ao.normalMaterial.defaultAttributeValues.instanceLodRange=[0,1];
 const normalSize=new T.Vector2();
 ao.normalMaterial.onBeforeRender=(renderer,scene,camera,geometry,object,group)=>{
  const material=Array.isArray(object.material)?object.material[group.materialIndex]:object.material;
  ao.normalMaterial.uniforms.opacity.value=material.alphaHash?material.opacity:1;
  const range=material.userData.lodRange;
  ao.normalMaterial.uniforms.lodRange.value.set(range?.x??0,range?.y??1);
  ao.normalMaterial.uniforms.lodInstanced.value=object.userData.lodInstanced?1:0;
  const target=renderer.getRenderTarget();
  renderer.getDrawingBufferSize(normalSize);
  ao.normalMaterial.uniforms.lodPixelScale.value.set(target?normalSize.x/target.width:1,target?normalSize.y/target.height:1);
  ao.normalMaterial.uniformsNeedUpdate=true;
 };
 const resizeAO=ao.setSize.bind(ao),renderAO=ao.render.bind(ao);
 ao.setSize=(width,height)=>resizeAO(Math.ceil(width/2),Math.ceil(height/2));
 ao.updateGtaoMaterial({radius:.8,thickness:.5,samples:8,distanceFallOff:1});
 ao.updatePdMaterial({radius:4,samples:8});
 ao.blendIntensity=.75;
 // Glass and weather must not become solid occluders in the normal/depth pass.
 ao.render=(...args)=>{
  const hidden=[],shadowUpdate=renderer.shadowMap.autoUpdate;
  scene.traverseVisible(object=>{
   if(object.isMesh&&(Array.isArray(object.material)?object.material:[object.material]).some(material=>material.transparent)){
    hidden.push(object);object.visible=false;
   }
  });
  renderer.shadowMap.autoUpdate=false;
  try{renderAO(...args);}
  finally{
   renderer.shadowMap.autoUpdate=shadowUpdate;
   for(const object of hidden)object.visible=true;
  }
 };
 composer.addPass(new RenderPass(scene,camera));
 composer.addPass(ao);
 composer.addPass(new OutputPass());
 composer.setSize(size.x/renderer.getPixelRatio(),size.y/renderer.getPixelRatio());
 renderer.info.autoReset=false;
 return {
  render(){prepareSurfaceDetails(scene);renderer.info.reset();composer.render();},
  resize(width,height){renderer.setSize(width,height);composer.setSize(width,height);}
 };
}
