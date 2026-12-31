import * as T from 'three';
import {wearPixels} from './surface-wear.js';
import {profile} from './quality.js';
import {positionGeometry,vec2,positionLocal,texture,normalView,positionViewDirection,mix,positionWorld,vec3,smoothstep,instanceIndex,float} from 'three/tsl';
import {wet,reflection,cloudLight,worldOffset,skyLight} from './climate.js';
import {tinted} from './tinted.js';

let wear;
export function wearMap(){
 if(!wear){
  wear=new T.DataTexture(wearPixels(),256,256);
  wear.wrapS=wear.wrapT=T.RepeatWrapping;
  wear.generateMipmaps=true;wear.magFilter=T.LinearFilter;
  wear.minFilter=T.LinearMipmapLinearFilter;wear.anisotropy=4;wear.needsUpdate=true;
 }
 return wear;
}
const props=new Map();
export function propMaterial(kind){
 if(props.has(kind))return props.get(kind);
 const timber=kind==='timber',concrete=kind==='concrete';
 const material=tinted(new T.MeshStandardNodeMaterial({
  side:T.DoubleSide,metalness:timber||concrete?0:.24,roughness:timber?.76:concrete?.92:.56
 }));
 const marks=texture(wearMap());
 const dirt=smoothstep(.04,.5,positionLocal.y.add(marks.r.mul(.22))).oneMinus();
 const streaks=marks.g.sub(.5).mul(.27).add(marks.r.mul(.37)).add(.81);
 const base=material.colorNode.rgb.mul(timber?marks.a.mul(.63).add(.68):streaks);
 const chips=marks.b.mul(concrete?.16:timber?.09:.49);
 const exposed=timber?vec3(.36,.19,.073):concrete?vec3(.17,.16,.14):vec3(.23,.175,.118);
 material.colorNode=mix(base,exposed,chips).mul(dirt.mul(-.43).add(1)).mul(wet.mul(-.18).add(1));
 material.bumpMap=wearMap();material.bumpScale=concrete?.014:.006;
 material.roughnessNode=marks.r.mul(.24).add(timber||concrete?.72:.41).sub(wet.mul(.2));
 if(!timber&&!concrete)material.emissiveNode=reflection().mul(.052);
 props.set(kind,material);return material;
}

const finishes={
 brick:[.91,0,.007],render:[.96,0,.004],stone:[.93,0,.017],slate:[.69,.02,.016],
 metal:[.49,.46,.018],roof:[.56,.32,.016],felt:[.94,0,.012],concrete:[.89,0,.011],
 timber:[.64,0,.009],tile:[.36,0,.006],carpet:[1,0,.012],plaster:[.93,0,.003]
};
export function surfaceMaterial(kind,map,exterior=false){
 const [roughness,metalness,bumpScale]=finishes[kind]??finishes.plaster;
 const material=tinted(new T.MeshStandardNodeMaterial({map,bumpMap:map,bumpScale,roughness,metalness,side:T.DoubleSide}));
 if(exterior){
  const point=positionWorld.xz.add(worldOffset);
  material.colorNode=material.colorNode.mul(cloudLight(point)).mul(wet.mul(-.18).add(1));
  material.roughnessNode=mix(roughness,roughness*.52,wet);
  if(profile.ao){
   // Continuous coordinates across window reveals and adjacent panels.
   const p=positionLocal;
   const wallUV=vec2(p.x.add(p.z),p.y.add(p.z.mul(.32))).mul(.34);
   const marks=texture(wearMap(),wallUV);
   const vertical=texture(wearMap(),vec2(p.x.add(p.z),p.y).mul(.21));
   const foot=smoothstep(.04,.72,p.y.add(marks.r.mul(.32))).oneMinus();
   const grime=marks.r.mul(.31).add(.85).mul(foot.mul(-.39).add(1));
   material.colorNode=material.colorNode.mul(grime).mul(vertical.g.mul(.17).add(.91));
  }
  material.emissiveNode=reflection().mul(wet.mul(.028).add(.015+metalness*.12));
 }
 return material;
}
const edge=normalView.dot(positionViewDirection).abs().oneMinus().pow(3);
export function coachwork(options={}){
 const material=new T.MeshStandardNodeMaterial({side:T.DoubleSide,metalness:.32,roughness:.27,...options});
 material.roughnessNode=mix(.29,.14,wet);
 material.emissiveNode=reflection().mul(edge.mul(.43).add(.073));
 return material;
}

export function gardenFinish(metal=false){
 const material=new T.MeshStandardNodeMaterial({roughness:metal?.46:.82,metalness:metal?.38:0});
 const p=positionLocal;
 const marks=texture(wearMap(),vec2(p.x.add(p.z),p.y).mul(.85));
 material.colorNode=vec3(metal?marks.g.mul(.31).add(.81):marks.a.mul(.62).add(.62));
 material.roughnessNode=marks.r.mul(.18).add(metal?.37:.7).sub(wet.mul(.19));
 return material;
}

export function windowGlass(){
 const material=new T.MeshPhongNodeMaterial({shininess:90,specular:0x617581});
 // A stable subset of panes stays lit when the interior is streamed out.
 const random=float(instanceIndex).mul(17.31).sin().mul(173.1).fract();
 const evening=smoothstep(.025,.19,skyLight.g).oneMinus();
 const lamp=vec3(1,.55,.21).mul(evening).mul(smoothstep(.61,.68,random));
 // Model closed blinds in the distant glazing only. Near panes reveal
 // the actual room, so this never obstructs the interior camera.
 const slats=positionGeometry.y.mul(95).sin().mul(.17).add(.83);
 const cover=smoothstep(.15,.19,random).mul(smoothstep(.48,.52,random).oneMinus());
 const fabric=vec3(.62,.51,.34).mul(cover).mul(slats).mul(skyLight);
 material.emissiveNode=reflection().mul(edge.mul(.46).add(.14)).add(lamp.mul(slats)).add(fabric);
 return material;
}
