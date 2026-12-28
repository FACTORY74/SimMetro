import {tinted} from '../../rendering/tinted.js';
import * as T from 'three';
const satin=tinted(new T.MeshPhongNodeMaterial({side:T.DoubleSide,shininess:16,specular:0x141414}));
const vec=a=>new T.Vector3(...a);
const cube=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(1,1,1,32);

// One buffer for each finish. The strips share vertices along the body
// contours, with separate normals at the panel creases.
export function batch(){
 const xyz=[],rgb=[],indices=[],colour=new T.Color();
 function vertex(p,c){
  colour.set(c);rgb.push(colour.r,colour.g,colour.b);xyz.push(...p);return xyz.length/3-1;
 }
 function strip(rows,c){
  const n=rows[0].length;
  for(const [i,row] of rows.entries())for(const [j,p] of row.entries()){
   const k=vertex(p,c);
   if(i&&j)indices.push(k-n-1,k-n,k,k-n-1,k,k-1);
  }
 }
 function quad(a,b,d,e,c){strip([[a,b],[e,d]],c);}
 function part(geo,position,scale,c,rotation){
  const q=rotation?.isQuaternion?rotation:new T.Quaternion().setFromEuler(new T.Euler(...(rotation??[0,0,0])));
  const matrix=new T.Matrix4().compose(vec(position),q,vec(scale)),p=new T.Vector3();
  const start=xyz.length/3,attr=geo.attributes.position;
  for(let i=0;i<attr.count;i++)vertex(p.fromBufferAttribute(attr,i).applyMatrix4(matrix).toArray(),c);
  if(geo.index)for(const i of geo.index.array)indices.push(start+i);
  else for(let i=0;i<attr.count;i++)indices.push(start+i);
 }
 function box(x,y,z,w,h,d,c,rotation){part(cube,[x,y,z],[w,h,d],c,rotation);}
 function beam(a,b,w,c){
  const delta=vec(b).sub(vec(a)),length=delta.length();
  part(cube,vec(a).addScaledVector(delta,.5).toArray(),[w,length,w],c,new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize()));
 }
 function disc(x,y,z,r,d,c,axis='z'){
  part(cylinder,[x,y,z],[r,d,r],c,axis==='z'?[Math.PI/2,0,0]:[0,0,Math.PI/2]);
 }
 function mesh(material=satin){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(indices);g.computeVertexNormals();
  return new T.Mesh(g,material);
 }
 return {quad,strip,part,box,beam,disc,mesh};
}

