import {wet,cloudLight,reflection} from './climate.js';
import {positionViewDirection,normalView,mix,materialColor,positionLocal,materialReference,vec4,mx_noise_float,fwidth,smoothstep} from 'three/tsl';
import {Vector2} from 'three';

// Share one shader graph across streamed tiles. Only the texture and
// absolute origin differ, so a new tile doesn't need a new node graph.
const point=positionLocal.xz.add(materialReference('userData.roadOffset','vec2'));
const fine=smoothstep(.035,.23,fwidth(point).length()).oneMinus();
const mottling=mx_noise_float(point.mul(.38));
const patches=mx_noise_float(point.mul(.094)).add(mottling.mul(.32));
const chips=mx_noise_float(point.mul(25)).mul(.31).mul(fine);
const fracture=mx_noise_float(point.mul(.71)).add(chips.mul(.14)).abs();
const cracks=smoothstep(.005,.032,fracture).oneMinus().mul(fine).mul(smoothstep(.06,.36,patches));
const slabs=point.mul(1.25).fract().sub(.5).abs();
const earth=smoothstep(.038,.14,materialColor.r.sub(materialColor.b));
const joint=smoothstep(.474,.5,slabs.x.max(slabs.y)).mul(fine).mul(smoothstep(.21,.4,materialColor.g));
const patina=mottling.mul(.19).add(chips).add(1).sub(cracks.mul(.48).add(joint.mul(.35)).mul(earth.oneMinus()));
const pool=smoothstep(.21,.45,patches).mul(wet).mul(earth.oneMinus());
const sheen=wet.mul(.26).add(pool.mul(.72));
const grazing=normalView.dot(positionViewDirection).abs().oneMinus().pow(3);
const roadColour=vec4(materialColor.rgb.mul(patina).mul(cloudLight(point)).mul(sheen.mul(-.52).add(1)),materialColor.a.mul(chips.mul(1.1).add(mottling.mul(.32)).add(1)).clamp());

export function textureRoad(material,tile){
 material.userData.roadOffset=new Vector2(tile.x,tile.z);
 material.colorNode=roadColour;
 material.roughnessNode=mix(.94,.085,sheen);
 material.emissiveNode=reflection().mul(sheen).mul(grazing.mul(.53).add(.035));
}
