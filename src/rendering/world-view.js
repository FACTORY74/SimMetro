import * as T from 'three/webgpu';
import {pass,mix,vec4} from 'three/tsl';
import {ao} from 'three/addons/tsl/display/GTAONode.js';
import {MeshletDrawingPipeline} from 'three/addons/pipelines/MeshletDrawingPipeline.js';

// Three's meshlet path normally submits every clustered object for GPU
// culling. Reject whole meshes first, using each pass's own camera. The
// GPU still handles occlusion and LOD within the surviving meshes.
class WorldDrawingPipeline extends MeshletDrawingPipeline{
 isCulled(object,camera){
  if(this._shadowPass&&!object.castShadow)return true;
  return T.StandardDrawingPipeline.prototype.isCulled.call(this,object,camera);
 }
}

export async function createWorldView(scene,camera,showTimings){
 const mobile=matchMedia('(pointer: coarse)').matches;
 const renderer=new T.WebGPURenderer({antialias:true});
 await renderer.init();
 const webgpu=renderer.backend.isWebGPUBackend;
 // New meshlet batches compile compute and draw pipelines mid-frame. Keep
 // that path available for comparison without interrupting ordinary travel.
 const pipeline=webgpu&&new URLSearchParams(location.search).has('meshlets')?new WorldDrawingPipeline({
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
 const post=webgpu&&!mobile?new T.RenderPipeline(renderer):null;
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
  prepareModel:pipeline?group=>pipeline.prepareAsync(group,camera):null,
  async prepare(){
   await renderer.compileAsync(scene,camera);
   // Warm the renderer's session cache with the real shadow and colour passes.
   // Include loaded meshes behind the camera (also used in the editor).
   // Avoid a full-scene upload on memory-constrained touch devices.
   if(webgpu&&!mobile){
    const culled=[];
    scene.traverseVisible(object=>{
     if(object.isMesh&&object.frustumCulled){
      culled.push(object);
      object.frustumCulled=false;
     }
    });
    try{draw();}finally{for(const object of culled)object.frustumCulled=true;}
   }
   draw();
   if(webgpu)await renderer.backend.device.queue.onSubmittedWorkDone();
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
    (webgpu?'WebGPU / ':'WebGL compatibility / ')+renderer.info.render.triangles.toLocaleString()+' tris';
  },
  timings(){
   const gpu=ms===null?'':'\nGPU '+ms.toFixed(2)+' ms';
   return gpu+(pipeline?'\n'+pipeline.info.triangles.toLocaleString()+' meshlet triangle slots / bias x'+pipeline.info.lodBias.toFixed(2):'');
  }
 };
}
