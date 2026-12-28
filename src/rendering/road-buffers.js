import * as T from '../vendor/three-0.188.0/build/three.core.js';
import {drawRoadSurface,roadTriangles} from './road-surface.js';

export function roadBuffers(tile,n,{water,verts,index,surfaceCount,cut},network,makeCanvas){
 const {x,z,size}=tile;
 const pixels=size===64?512:256,scale=pixels/size,gutter=4,pad=gutter/scale;
 const sections=network.sections(x-pad,z-pad,size+2*pad,size+2*pad);
 if(!sections.runs.length)return null;
 const sizePx=pixels+2*gutter;
 const canvas=makeCanvas(sizePx);
 drawRoadSurface(canvas,sections,x-pad,z-pad,scale);
 const indices=index.subarray(0,surfaceCount);
 const xyz=[],uv=[];
 for(let k=0;k<water.length;k++){
  const u=cut?verts[k*3]/size:k%(n+1)/n,v=cut?verts[k*3+2]/size:Math.floor(k/(n+1))/n,y=verts[k*3+1];
  xyz.push(u*size,Math.max(y,water[k]+.14),v*size);
  uv.push((gutter+u*pixels)/canvas.width,1-(gutter+v*pixels)/canvas.height);
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geometry.setIndex(new T.BufferAttribute(indices,1));geometry.computeVertexNormals();
 // Preserve the original shared terrain normals. Quay cuts use irregular
 // triangles and cannot use the regular grid index shortcut.
 if(!cut)geometry.setIndex(roadTriangles(sections.runs,tile,n,indices));
 return {canvas,position:geometry.attributes.position.array,normal:geometry.attributes.normal.array,uv:geometry.attributes.uv.array,index:geometry.index.array};
}

// Undefined asks the renderer to draw locally. Null means an empty tile.
export function workerRoads(tile,n,data,network){
 if(!network||typeof OffscreenCanvas==='undefined'||typeof Path2D==='undefined')return;
 const roads=roadBuffers(tile,n,data,network,size=>new OffscreenCanvas(size,size));
 if(!roads)return null;
 const {canvas,...buffers}=roads;
 const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
 return {...buffers,pixels};
}
