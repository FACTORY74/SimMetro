import * as T from 'three';

export function createGlazingFade(mesh,nearOpacity){
 const material=mesh.material,colour=material.color.clone(),specular=material.specular.clone(),white=new T.Color(0xffffff);
 material.transparent=true;material.depthWrite=false;
 const update=visibility=>{
  material.opacity=1-(1-nearOpacity)*visibility;
  material.color.copy(white).lerp(colour,visibility);
  material.specular.copy(specular).multiplyScalar(visibility);
 };
 update(0);
 return update;
}
