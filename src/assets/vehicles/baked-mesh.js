import * as T from 'three';

export function bakedVehicleGeometry(part){
 const raw=atob(part.data),bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
 const view=new DataView(bytes.buffer),positions=new Float32Array(part.count*3),normals=new Int8Array(part.count*3);
 const stride=part.uv?13:9,uvs=part.uv?new Uint16Array(part.count*2):null;
 for(let i=0;i<part.count;i++)for(let j=0;j<3;j++){
  positions[i*3+j]=view.getInt16(i*stride+j*2,true)/1000;
  normals[i*3+j]=view.getInt8(i*stride+6+j);
 }
 if(uvs)for(let i=0;i<part.count;i++)for(let j=0;j<2;j++)uvs[i*2+j]=view.getUint16(i*stride+9+j*2,true);
 const start=part.count*stride,indices=new Uint16Array((bytes.length-start)/2);
 for(let i=0;i<indices.length;i++)indices[i]=view.getUint16(start+i*2,true);
 const mesh=new T.BufferGeometry();
 mesh.setAttribute('position',new T.BufferAttribute(positions,3));
 mesh.setAttribute('normal',new T.BufferAttribute(normals,3,true));
 if(uvs)mesh.setAttribute('uv',new T.BufferAttribute(uvs,2,true));
 mesh.setIndex(new T.BufferAttribute(indices,1));
 return mesh;
}
