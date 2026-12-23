import {materialColor,positionLocal,materialReference,vec4,mx_noise_float,fwidth,smoothstep} from 'three/tsl';
import {Vector2} from 'three';

// Share one shader graph across streamed tiles. Only the texture and
// absolute origin differ, so a new tile doesn't need a new node graph.
const point=positionLocal.xz.add(materialReference('userData.roadOffset','vec2'));
const fine=smoothstep(.035,.23,fwidth(point).length()).oneMinus();
const weather=mx_noise_float(point.mul(.38)).mul(.2);
const chips=mx_noise_float(point.mul(17)).mul(.45).mul(fine);
const roadColour=vec4(materialColor.rgb.mul(weather.add(chips).add(1)),materialColor.a);

export function textureRoad(material,tile){
 material.userData.roadOffset=new Vector2(tile.x,tile.z);
 material.colorNode=roadColour;
}
