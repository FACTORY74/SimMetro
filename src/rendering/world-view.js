import * as T from 'three/webgpu';
import {pass,mix,vec4} from 'three/tsl';
import {ao} from 'three/addons/tsl/display/GTAONode.js';
import {MeshletDrawingPipeline} from 'three/addons/pipelines/MeshletDrawingPipeline.js';

export async function createWorldView(scene,camera,showTimings){
 const mobile=matchMedia('(pointer: coarse)').matches;
 const renderer=new T.WebGPURenderer({antialias:true});
 await renderer.init();
 const pipeline=renderer.backend.isWebGPUBackend?new MeshletDrawingPipeline({
  dag:true,occlusionCulling:true,lodThreshold:mobile?2:1,shadowLodThreshold:2
 }):null;
 if(pipeline)renderer.drawingPipeline=pipeline;
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFShadowMap;
 renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.05;
 renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1:1.5));
 renderer.setSize(innerWidth,innerHeight);
 // Reconstruct normals from the same depth used for opaque geometry.
 // No separate traversal or substitute material pass for ambient occlusion.
 const post=pipeline&&!mobile?new T.RenderPipeline(renderer):null;
 if(post){
  const world=pass(scene,camera);
  const colour=world.getTextureNode();
  const ambient=ao(world.getTextureNode('depth'),null,camera);
  ambient.resolutionScale=.5;
  ambient.radius.value=.7;
  ambient.samples.value=8;
  post.outputNode=vec4(colour.rgb.mul(mix(1,ambient.getTextureNode().r,.65)),colour.a);
 }
 const timer=new T.GPUTimer(renderer);
 let pending=false,supported=showTimings,ms=null;
 function draw(){
  if(post)post.render();else renderer.render(scene,camera);
 }
 return {
  renderer,
  prepareModel:group=>pipeline?.prepareAsync(group,camera),
  async prepare(){
   await renderer.compileAsync(scene,camera);
   // Warm the shadow, meshlet and AO passes before starting the game clock.
   draw();
   if(pipeline)await renderer.backend.device.queue.onSubmittedWorkDone();
  },
  resize:(w,h)=>renderer.setSize(w,h),
  render(){
   const measure=supported&&!pending;
   if(measure)timer.begin();
   draw();
   if(measure){
    pending=true;
    timer.end().then(result=>{
     if(!result)supported=false;
     else ms=ms===null?result.delta:.9*ms+.1*result.delta;
    }).catch(()=>{supported=false;}).finally(()=>{pending=false;});
   }
  },
  stats(){
   return pipeline?'WebGPU / '+pipeline.info.clusters.toLocaleString()+' meshlets':
    'WebGL compatibility / '+renderer.info.render.triangles.toLocaleString()+' tris';
  },
  timings(){
   const gpu=ms===null?'':'\nGPU '+ms.toFixed(2)+' ms';
   return gpu+(pipeline?'\n'+pipeline.info.triangles.toLocaleString()+' meshlet triangle slots / bias x'+pipeline.info.lodBias.toFixed(2):'');
  }
 };
}
