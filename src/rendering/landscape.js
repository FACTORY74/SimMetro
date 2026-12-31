import {reflection,wind,cloudLight} from './climate.js';
import {positionViewDirection,normalView,attribute,uniform,materialColor,uv as textureUV,mix,smoothstep,sin,vec2,vec3,texture,normalMap as mappedNormal} from 'three/tsl';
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
const wake=uniform(new T.Vector4()),heading=uniform(new T.Vector2());
let waterMaterial;
export function moveWater(dt,wind,eye,boat){
 wake.value.set(boat?.x??0,boat?.z??0,Math.min(1,Math.abs(boat?.speed??0)/4),(boat?.length??0)*.43);
 heading.value.set(Math.sin(boat?.yaw??0),Math.cos(boat?.yaw??0)).multiplyScalar(boat?.speed<0?-1:1);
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
  transparent:true,vertexColors:true,shininess:120,specular:0x354e58});
 const metres=textureUV().mul(rippleMetres);
 const warp=sin(metres.mul(.53).add(metres.yx.mul(.29))).mul(.035)
  .add(sin(metres.yx.mul(.16)).mul(.08));
 const movingUV=waterUV.mul(vec3(textureUV(),1)).xy.add(warp);
 const first=texture(normalMap,movingUV.add(rippleOffset));
 const second=texture(normalMap,vec2(movingUV.y.negate(),movingUV.x).mul(waterDetailScale).add(detailOffset));
 const surface=mix(first,second,.4);
 waterMaterial.normalNode=mappedNormal(surface.rgb,vec2(wind.length().mul(.21).add(.52)));
 const depth=attribute('waterDepth','float'),p=textureUV().mul(rippleMetres);
 const wash=sin(depth.mul(18).sub(shoreTime.mul(1.2)).add(p.x.sin()).add(p.y.sin()));
 const foam=smoothstep(-.05,0,depth).mul(smoothstep(0,.34,depth).oneMinus())
  .mul(wash.mul(.25).add(.5)).mul(smoothstep(.38,.65,surface.a));
 const delta=p.sub(wake.xy),aft=delta.dot(heading).negate().sub(wake.w);
 const side=delta.dot(vec2(heading.y,heading.x.negate())).abs();
 const trail=smoothstep(0,2,aft).mul(smoothstep(4,32,aft).oneMinus()).mul(wake.z);
 const crest=smoothstep(.2,1.5,side.sub(aft.mul(.31)).abs()).oneMinus();
 const spray=trail.mul(crest.add(smoothstep(0,3,side).oneMinus().mul(.42))).mul(surface.a);
 const froth=foam.max(spray).clamp();
 const fresnel=normalView.dot(positionViewDirection).abs().oneMinus().pow(4).mul(.52).add(.055);
 const base=mix(vec3(.045,.52,.43),materialColor.rgb,smoothstep(0,3,depth))
  .mul(sin(metres.x.mul(.12).add(metres.y.mul(.16))).mul(.066).add(.95));
 waterMaterial.colorNode=mix(base.mul(cloudLight(p)),vec3(.85,.94,.92),froth);
 waterMaterial.emissiveNode=reflection().mul(fresnel).mul(froth.oneMinus());
 waterMaterial.opacityNode=smoothstep(0,2.4,depth).mul(.55).add(.45).max(fresnel).max(froth);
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
