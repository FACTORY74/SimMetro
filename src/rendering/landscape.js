import {attribute,uniform,materialColor,uv as textureUV,mix,smoothstep,sin,vec2,vec3,texture,normalMap as mappedNormal} from 'three/tsl';
import * as T from 'three';
import {createWaterMotion,rippleMetres,waterDetailScale} from './water-motion.js';

// Tiling ripples in absolute world metres keep the surface continuous across
// tile boundaries and floating-origin changes. The mesh itself stays level.
function rippleMap({n,ripples:data}){
 const map=new T.DataTexture(data,n,n);
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
 map.generateMipmaps=true;map.needsUpdate=true;
 return map;
}
function surfaceNormalMap({n,normals:data}){
 const map=new T.DataTexture(data,n,n);
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
 map.generateMipmaps=true;map.anisotropy=4;map.matrixAutoUpdate=false;map.needsUpdate=true;
 return map;
}
const waterMotion=createWaterMotion(),shoreTime=uniform(0),waterUV=uniform(new T.Matrix3()),detailOffset=uniform(new T.Vector2());
const rippleOffset=uniform(new T.Vector2());
let waterMaterial;
export function moveWater(dt,wind,eye){
 if(!waterMaterial)return;
 waterMotion.update(dt,wind,eye);
 const m=waterMotion.state;
 waterMaterial.map.matrix.set(m.alongX,m.alongZ,m.offsetX,m.acrossX,m.acrossZ,m.offsetY,0,0,1);
 waterMaterial.normalMap.matrix.copy(waterMaterial.map.matrix);
 waterUV.value.set(m.alongX,m.alongZ,0,m.acrossX,m.acrossZ,0,0,0,1);
 rippleOffset.value.set(m.offsetX,m.offsetY);
 detailOffset.value.set(m.detailX,m.detailY);
 shoreTime.value=m.time;
}

export function prepareWater(maps){
 const map=rippleMap(maps);map.matrixAutoUpdate=false;
 const normalMap=surfaceNormalMap(maps);
 waterMaterial=new T.MeshPhongNodeMaterial({map,normalMap,normalScale:new T.Vector2(1.6,1.6),
  vertexColors:true,shininess:100,specular:0x354e58});
 const movingUV=waterUV.mul(vec3(textureUV(),1)).xy;
 const first=texture(normalMap,movingUV.add(rippleOffset));
 const second=texture(normalMap,vec2(movingUV.y.negate(),movingUV.x).mul(waterDetailScale).add(detailOffset));
 const surface=mix(first,second,.4);
 waterMaterial.normalNode=mappedNormal(surface.rgb,vec2(1.6));
 const depth=attribute('waterDepth','float'),p=textureUV().mul(rippleMetres);
 const wash=sin(depth.mul(18).sub(shoreTime.mul(1.2)).add(p.x.sin()).add(p.y.sin()));
 const foam=smoothstep(-.05,0,depth).mul(smoothstep(0,.34,depth).oneMinus())
  .mul(wash.mul(.25).add(.5)).mul(smoothstep(.38,.65,surface.a));
 waterMaterial.colorNode=mix(materialColor.rgb,vec3(.85,.94,.92),foam);
 return waterMaterial;
}

export function addWater(group,data){
 if(!data)return;
 const geo=new T.BufferGeometry();
 for(const [name,size] of [['position',3],['color',3],['normal',3],['uv',2],['waterDepth',1]])geo.setAttribute(name,new T.BufferAttribute(data[name],size));
 geo.setIndex(new T.BufferAttribute(data.index,1));
 const mesh=new T.Mesh(geo,waterMaterial);
 mesh.receiveShadow=true;group.add(mesh);group.userData.owned.push(geo);
}
