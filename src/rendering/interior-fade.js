export function createInteriorFade(group){
 const materials=new Map(),registered=new WeakMap();
 function fade(visibility){
  group.traverse(object=>{
   if(!object.isMesh||registered.has(object))return;

   const originals=Array.isArray(object.material)?object.material:[object.material];
   const faded=originals.map(source=>{
    if(!materials.has(source)){
     const material=source.clone();
     materials.set(source,material);
     (group.userData.owned??=[]).push(material);
    }
    return materials.get(source);
   });
   registered.set(object,object.material);
   object.material=Array.isArray(object.material)?faded:faded[0];
  });
  group.visible=visibility>0;
  for(const [source,material] of materials){
   material.opacity=source.opacity*visibility;
   // Only use the regular dithered draw during a transition. A fully
   // visible opaque interior can rejoin the meshlet pipeline.
   const hash=source.alphaHash||(!source.transparent&&visibility<1);
   if(material.alphaHash!==hash){material.alphaHash=hash;material.needsUpdate=true;}
  }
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
