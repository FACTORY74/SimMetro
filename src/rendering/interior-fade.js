import {prepareSurfaceDetails,clonePreparedMaterial} from './surface-detail.js';

export function createInteriorFade(group){
 const materials=new Map(),registered=new WeakMap();
 function fade(visibility){
  group.traverse(object=>{
   if(!object.isMesh||registered.has(object))return;
   prepareSurfaceDetails(object);
   const originals=Array.isArray(object.material)?object.material:[object.material];
   const faded=originals.map(source=>{
    if(!materials.has(source)){
     const material=clonePreparedMaterial(source);
     // Keep depth testing throughout the fade, including its endpoint.
     material.alphaHash=source.alphaHash||!source.transparent;
     const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
     material.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer);
      // Sky fill is unoccluded; shelter it indoors without dimming direct light.
      shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',
       '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= 0.3;\nreflectedLight.indirectSpecular *= 0.3;');
     };
     material.customProgramCacheKey=()=>key+'|indoor-fill-1';
     materials.set(source,material);
     (group.userData.owned??=[]).push(material);
    }
    return materials.get(source);
   });
   registered.set(object,object.material);
   object.material=Array.isArray(object.material)?faded:faded[0];
  });
  group.visible=visibility>0;
  for(const [source,material] of materials)material.opacity=source.opacity*visibility;
 }
 // A placed prop can be dragged outside while its mesh stays resident.
 // Restore shared outdoor materials and release only this fade's copies.
 fade.restore=()=>{
  group.traverse(object=>{
   if(registered.has(object))object.material=registered.get(object);
  });
  const copies=new Set(materials.values());
  group.userData.owned=(group.userData.owned??[]).filter(m=>!copies.has(m));
  for(const material of copies)material.dispose();
  group.visible=true;
 };
 return fade;
}
