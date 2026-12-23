import * as T from 'three';
import {covers,materials} from '../world/land-use.js';

// Pack four 2 m samples into each RG32Uint texel. This keeps uploads local
// to the stroke and fits the full +/-4096 m editor domain in 2049 pixels.
const size=2049;
export function createLandSplat(land,edits){
 const {width,height,cells,corner,sx,sz}=land;
 const masks=[0,1].map(()=>{
  const mask=new T.DataTexture(new Uint8Array(width*height*4),width,height);
  mask.minFilter=mask.magFilter=T.LinearFilter;mask.needsUpdate=true;
  return mask;
 });
 const index=new Map(covers.map(({code},i)=>[code,i]));
 for(let i=0;i<cells.length;i++){
  const k=index.get(cells[i]);
  masks[k>>2].image.data[i*4+(k&3)]=255;
 }
 const data=new Uint32Array(size*size*2),paint=new T.DataTexture(data,size,size,T.RGIntegerFormat,T.UnsignedIntType);
 function set(x,z,v){
  const i=x/2+2048,j=z/2+2048;
  const k=2*((j>>1)*size+(i>>1))+(j&1),shift=16*(i&1);
  data[k]=(data[k]&~(65535<<shift))|(v<<shift);
 }
 function refresh(bounds){
  if(!bounds){
   data.fill(0);
   for(const row of edits.serializePaint())set(...row);
   paint.clearUpdateRanges();
  }else{
   const cell=n=>Math.max(0,Math.min(2048,Math.floor(n/4)+1024));
   const left=cell(bounds.minX),right=cell(bounds.maxX);
   for(let j=cell(bounds.minZ);j<=cell(bounds.maxZ);j++){
    for(let i=left;i<=right;i++){
     const x=i*4-4096,z=j*4-4096;
     for(let a=x;a<=x+2;a+=2)for(let b=z;b<=z+2;b+=2)set(a,b,edits.paintAt(a,b));
    }
    paint.addUpdateRange(2*(j*size+left),2*(right-left+1));
   }
  }
  paint.needsUpdate=true;
 }
 refresh();
 const uniforms={
  coverA:{value:masks[0]},coverB:{value:masks[1]},coverPaint:{value:paint},
  coverBounds:{value:new T.Vector4(corner.x,corner.z,width*sx,height*sz)},
  palette:{value:materials.map(c=>new T.Color(c.color))}
 };
 return {refresh,uniforms};
}
