import * as T from '../vendor/three-0.188.0/build/three.core.js';
import {rippleMetres} from './water-motion.js';

const ocean=new T.Color(0x185a78),shallows=new T.Color(0x40b6b5),lake=new T.Color(0x286560);
export function waterBuffers(t,{water,verts,index,surfaceCount}){
 if(!water.some((y,k)=>y>verts[k*3+1]))return null;
 const xyz=[],rgb=[],uv=[],depth=[],faces=[],c=new T.Color();
 for(let k=0;k<water.length;k++){
  const x=verts[k*3],z=verts[k*3+2],d=water[k]-verts[k*3+1];
  xyz.push(x,water[k],z);
  uv.push((t.x+x)/rippleMetres,(t.z+z)/rippleMetres);
  depth.push(d);
  c.copy(water[k]>0?lake:ocean).lerp(shallows,.8*Math.max(0,1-Math.max(0,d)/4));
  rgb.push(c.r,c.g,c.b);
 }
 for(let i=0;i<surfaceCount;i+=3){
  const a=index[i],b=index[i+1],c=index[i+2];
  if(depth[a]>0||depth[b]>0||depth[c]>0)faces.push(a,b,c);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geo.setAttribute('waterDepth',new T.Float32BufferAttribute(depth,1));
 geo.setIndex(faces);geo.computeVertexNormals();
 return {position:geo.attributes.position.array,color:geo.attributes.color.array,
  uv:geo.attributes.uv.array,waterDepth:geo.attributes.waterDepth.array,
  normal:geo.attributes.normal.array,index:geo.index.array};
}
