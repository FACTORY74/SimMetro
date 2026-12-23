import {attribute,materialColor} from 'three/tsl';

// The r188 meshlet pipeline supports custom attributes, but explicitly
// excludes the legacy vertexColors flag. Preserve maps and material tint.
export function tinted(material){
 material.colorNode=materialColor.mul(attribute('color','vec3'));
 return material;
}
