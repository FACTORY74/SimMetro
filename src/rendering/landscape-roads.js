import * as T from 'three';
import {textureRoad} from './road-material.js';
import {drawRoadSurface,roadTriangles} from './road-surface.js';

// Rasterise once per streamed tile. Mapping the result to the terrain's own
// triangles keeps every bend on the surface at every level of detail.
export function addLandscapeRoads(group,tile,n,samples,indices,network,positions){
 const {x,z,size}=tile;
 const pixels=size===64?512:256,scale=pixels/size,gutter=4,pad=gutter/scale;
 const sections=network.sections(x-pad,z-pad,size+2*pad,size+2*pad);
 if(!sections.runs.length)return;
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=pixels+2*gutter;
 drawRoadSurface(canvas,sections,x-pad,z-pad,scale);
 const map=new T.CanvasTexture(canvas);
 map.colorSpace=T.SRGBColorSpace;
 map.anisotropy=4;
 const material=new T.MeshLambertNodeMaterial({
  map,alphaTest:.35,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
 });
 textureRoad(material,tile);
 const xyz=[],uv=[];
 for(let k=0;k<samples.length;k++){
  const u=positions?positions[k*3]/size:k%(n+1)/n,v=positions?positions[k*3+2]/size:Math.floor(k/(n+1))/n,p=samples[k];
  xyz.push(u*size,Math.max(p.height,p.water+.14),v*size);
  uv.push((gutter+u*pixels)/canvas.width,1-(gutter+v*pixels)/canvas.height);
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geometry.setIndex(indices);geometry.computeVertexNormals();
 // Preserve the original shared terrain normals. Quay cuts use irregular
 // triangles and cannot use the regular grid index shortcut.
 if(!positions)geometry.setIndex(roadTriangles(sections.runs,tile,n,indices));
 const mesh=new T.Mesh(geometry,material);
 mesh.receiveShadow=true;mesh.renderOrder=2;group.add(mesh);
 group.userData.owned.push(geometry,material,map);
}
