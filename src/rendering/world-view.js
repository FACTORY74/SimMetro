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
  uniforms:T.UniformsUtils.clone(T.ShaderLib.normal.uniforms),
  vertexShader:T.ShaderLib.normal.vertexShader,
  fragmentShader:'#include <common>\n#include <alphahash_pars_fragment>\n'+T.ShaderLib.normal.fragmentShader.replace(
   'vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );',
   'vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );\n#include <alphahash_fragment>'),
  blending:T.NoBlending,toneMapped:false,alphaHash:true
 });
 ao.normalMaterial.onBeforeRender=(renderer,scene,camera,geometry,object,group)=>{
  const material=Array.isArray(object.material)?object.material[group.materialIndex]:object.material;
  ao.normalMaterial.uniforms.opacity.value=material.alphaHash?material.opacity:1;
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
