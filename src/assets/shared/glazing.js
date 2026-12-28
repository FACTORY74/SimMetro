export function createGlazingFade(mesh,nearOpacity){
 const material=mesh.material,colour=material.color.clone(),specular=material.specular.clone(),white=colour.clone().setScalar(1);

 const update=visibility=>{
  const transparent=visibility>0;
  if(material.transparent!==transparent){
   material.transparent=transparent;
   material.depthWrite=!transparent;
   material.needsUpdate=true;
  }
  material.opacity=1-(1-nearOpacity)*visibility;
  material.color.copy(white).lerp(colour,visibility);
  material.specular.copy(specular).multiplyScalar(visibility);
 };
 update(0);
 return update;
}
