import {attribute,materialColor} from 'three/tsl';

// Multiplies vertex colours into the material colour, preserving maps.
export function tinted(material){
 material.colorNode=materialColor.mul(attribute('color','vec3'));
 return material;
}
