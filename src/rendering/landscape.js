import {attribute,uniform,materialColor,uv as textureUV,mix,smoothstep,sin,vec3} from 'three/tsl';
import * as T from 'three';
import {hash,noise} from '../world/world.js';
import {createWaterMotion,rippleMetres,rippleValue} from './water-motion.js';

const colors={
 grass:0x849854,sand:0xe8cc91,gravel:0xa39982,rock:0x857c70,
 sea:0x877e68,freshwater:0x766c4f,concrete:0xb4b3a7
};
const heath=new T.Color(0x96944e),meadow=new T.Color(0x58814c),wet=new T.Color(0x987f58);
export function paintGround(color,p,x,z){
 color.set(colors[p.kind]);
 if(p.kind==='grass')color.lerp(meadow,noise(x,z,68,90)).lerp(heath,noise(x,z,27,71)*.48);
 if(p.kind==='sand')color.lerp(wet,Math.max(0,1-p.height/.95));
 const scale=p.kind==='rock' ? .62+.48*hash(Math.floor(x/3),Math.floor(z/3),56):.9+.16*noise(x,z,5,73);
 color.multiplyScalar(scale);
}

// Tiling ripples in absolute world metres keep the surface continuous across
// tile boundaries and floating-origin changes. The mesh itself stays level.
function rippleMap(){
 const n=128,data=new Uint8Array(n*n*4),tau=2*Math.PI;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const u=i*tau/n,v=j*tau/n;
  const value=rippleValue(u,v);
  data.set([value,value,value,255],(j*n+i)*4);
 }
 const map=new T.DataTexture(data,n,n);
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
 map.generateMipmaps=true;map.needsUpdate=true;
 return map;
}
const waterMotion=createWaterMotion(),shoreTime=uniform(0);
let waterMaterial;
export function moveWater(dt,wind,eye){
 if(!waterMaterial)return;
 waterMotion.update(dt,wind,eye);
 const m=waterMotion.state;
 waterMaterial.map.matrix.set(m.alongX,m.alongZ,m.offsetX,m.acrossX,m.acrossZ,m.offsetY,0,0,1);
 shoreTime.value=m.time;
}

const ocean=new T.Color(0x185a78),shallows=new T.Color(0x40b6b5),lake=new T.Color(0x286560);
export function addWater(group,t,n,samples,indices,positions){
 if(!samples.some(p=>p.depth>0))return;
 if(!waterMaterial){
  const map=rippleMap();map.matrixAutoUpdate=false;
  waterMaterial=new T.MeshPhongNodeMaterial({map,vertexColors:true,shininess:62,specular:0x516870});
  const depth=attribute('waterDepth','float'),p=textureUV().mul(rippleMetres);
  const wash=sin(depth.mul(18).sub(shoreTime.mul(1.2)).add(p.x.sin()).add(p.y.sin()));
  const foam=smoothstep(-.05,0,depth).mul(smoothstep(0,.34,depth).oneMinus()).mul(wash.mul(.25).add(.5));
  waterMaterial.colorNode=mix(materialColor.rgb,vec3(4,2,1.7),foam);
 }
 const xyz=[],rgb=[],uv=[],depth=[],faces=[],c=new T.Color();
 for(let k=0;k<samples.length;k++){
  const p=samples[k],x=positions?positions[k*3]:k%(n+1)*t.size/n,z=positions?positions[k*3+2]:Math.floor(k/(n+1))*t.size/n;
  xyz.push(x,p.water,z);
  uv.push((t.x+x)/rippleMetres,(t.z+z)/rippleMetres);
  depth.push(p.depth);
  c.copy(p.water>0?lake:ocean).lerp(shallows,.8*Math.max(0,1-Math.max(0,p.depth)/4));
  rgb.push(c.r,c.g,c.b);
 }
 for(let i=0;i<indices.length;i+=3){
  const a=indices[i],b=indices[i+1],c=indices[i+2];
  if(samples[a].depth>0||samples[b].depth>0||samples[c].depth>0)faces.push(a,b,c);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geo.setAttribute('waterDepth',new T.Float32BufferAttribute(depth,1));
 geo.setIndex(faces);geo.computeVertexNormals();
 const mesh=new T.Mesh(geo,waterMaterial);
 mesh.receiveShadow=true;group.add(mesh);group.userData.owned.push(geo);
}
