import {profile,quality} from './quality.js';
import * as T from 'three/webgpu';
import {sunlight,sunVector} from './climate.js';
import {pass,mix,vec2,vec3,vec4,screenUV,screenSize,uniform,smoothstep} from 'three/tsl';
import {ao} from 'three/addons/tsl/display/GTAONode.js';

export async function createWorldView(scene,camera,showTimings){
 const mobile=matchMedia('(pointer: coarse)').matches;
 const renderer=new T.WebGPURenderer({antialias:true});
 await renderer.init();
 const webgpu=renderer.backend.isWebGPUBackend;
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFShadowMap;
 renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.05;
 let scale=1;
 function setResolution(next){
  scale=next;
  const ratio=Math.min(devicePixelRatio,profile.ratio)*scale;
  if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
 }
 setResolution(scale);
 renderer.setSize(innerWidth,innerHeight);
 // Reconstruct normals from the same depth used for opaque geometry.
 // No separate traversal or substitute material pass for ambient occlusion.
 const post=webgpu&&profile.ao?new T.RenderPipeline(renderer):null;
 const solarUV=uniform(new T.Vector2()),solarVisibility=uniform(0);
 const viewSun=new T.Vector3();
 if(post){
  const world=pass(scene,camera);
  const colour=world.getTextureNode();
  const ambient=ao(world.getTextureNode('depth'),null,camera);
  ambient.resolutionScale=quality==='ultra'?.75:.5;
  ambient.radius.value=.7;
  ambient.samples.value=profile.ao;
  // Gather only HDR highlights, before the renderer's output transform.
  let bloom=vec3(0);
  for(let i=0;i<8;i++){
   const angle=i*Math.PI/4,r=i%2?4:1.7;
   const offset=vec2(Math.cos(angle)*r,Math.sin(angle)*r).div(screenSize);
   bloom=bloom.add(colour.sample(screenUV.add(offset)).rgb.sub(1.05).max(0));
  }
  let light=colour.rgb.mul(mix(1,ambient.getTextureNode().r,.68)).add(bloom.mul(.022));
  if(quality==='ultra'){
   // Short radial depth samples occlude shafts behind trees and roofs.
   let clear=vec3(0);
   const depth=world.getTextureNode('depth');
   for(let i=1;i<=12;i++){
    const uv=mix(screenUV,solarUV,i/14);
    clear=clear.add(smoothstep(.99997,1,depth.sample(uv).r));
   }
   const falloff=screenUV.sub(solarUV).length().mul(2).negate().exp();
   light=light.add(clear.mul(falloff).mul(solarVisibility).mul(sunlight).mul(.0018));
  }
  post.outputNode=vec4(light,colour.a);
 }
 const timer=new T.GPUTimer(renderer);
 let pending=false,supported=showTimings,ms=null;
 function draw(){
  if(post&&quality==='ultra'){
   camera.updateMatrixWorld();
   viewSun.copy(sunVector.value).transformDirection(camera.matrixWorldInverse);
   solarVisibility.value=0;
   if(viewSun.z<-.01){
    viewSun.applyMatrix4(camera.projectionMatrix);
    solarUV.value.set(.5+.5*viewSun.x,.5-.5*viewSun.y);
    solarVisibility.value=1-T.MathUtils.smoothstep(Math.max(Math.abs(viewSun.x),Math.abs(viewSun.y)),.8,1.16);
   }
  }
  if(post)post.render();else renderer.render(scene,camera);
 }
 return {
  renderer,mobile,setResolution,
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
  resize(w,h){setResolution(scale);renderer.setSize(w,h);},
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
   return quality+' / '+(webgpu?'WebGPU / ':'WebGL compatibility / ')+renderer.info.render.triangles.toLocaleString()+' tris';
  },
  timings(){
   return ms===null?'':'\nGPU '+ms.toFixed(2)+' ms';
  }
 };
}
