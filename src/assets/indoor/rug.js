import * as T from 'three';
import {cube} from '../buildings/building-parts.js';
import {rugDesign,rugPixels,rugWidth,rugLength} from '../../world/rug.js';

// One textured slab keeps the weave flat at every zoom, including in the picker.
export function rugMesh(seed,[x,y,z,w,h,d],options={}){
 const design=rugDesign(seed);
 if(options.objectColour)design.light=parseInt(options.objectColour.slice(1),16);
 if(options.accentColour)design.dark=parseInt(options.accentColour.slice(1),16);
 const texture=new T.DataTexture(rugPixels(design),rugWidth,rugLength);
 texture.colorSpace=T.SRGBColorSpace;
 texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
 texture.generateMipmaps=true;texture.anisotropy=4;texture.needsUpdate=true;
 const material=new T.MeshLambertMaterial({map:texture});
 const mesh=new T.InstancedMesh(cube,material,1);
 mesh.setMatrixAt(0,new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z));
 mesh.userData.owned=[texture,material];
 return mesh;
}
