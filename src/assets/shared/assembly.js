import {propMaterial} from '../../rendering/finishes.js';
import {tinted} from '../../rendering/tinted.js';
import * as T from 'three';
const up=new T.Vector3(0,1,0);
const cube=new T.BoxGeometry(),tube=new T.CylinderGeometry(1,1,1,24);
const finish=tinted(new T.MeshLambertNodeMaterial({side:T.DoubleSide}));
const vec=a=>new T.Vector3(...a);

// Bake small parts into one coloured mesh per rigid assembly.
export function assembly(surface=null){
 const positions=[],colours=[],p=new T.Vector3(),paint=new T.Color();
 let frame=new T.Matrix4();
 function part(geo,x,y,z,w,h,d,c,q=new T.Quaternion()){
  const matrix=new T.Matrix4().compose(new T.Vector3(x,y,z),q,new T.Vector3(w,h,d)).premultiply(frame);
  const attr=geo.attributes.position;paint.set(c);
  for(let i=0;i<(geo.index?.count??attr.count);i++){
   p.fromBufferAttribute(attr,geo.index?geo.index.getX(i):i).applyMatrix4(matrix);
   positions.push(p.x,p.y,p.z);colours.push(paint.r,paint.g,paint.b);
  }
 }
 function box(x,y,z,w,h,d,c){part(cube,x,y,z,w,h,d,c);}
 function cylinder(x,y,z,r,h,c,top=r){
  if(top===r)part(tube,x,y,z,r,h,r,c);
  else part(new T.CylinderGeometry(top,r,h,24),x,y,z,1,1,1,c);
 }
 function beam(a,b,w,c,d=w){
  const start=vec(a),delta=vec(b).sub(start),mid=start.addScaledVector(delta,.5);
  part(cube,mid.x,mid.y,mid.z,w,delta.length(),d,c,new T.Quaternion().setFromUnitVectors(up,delta.normalize()));
 }
 function local(x,y,z,rx,ry,rz,build){
  const old=frame;
  frame=old.clone().multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz)).setPosition(x,y,z));
  build();frame=old;
 }
 function profile(points,depth,z,c){
  const outline=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
  const geo=new T.ExtrudeGeometry(outline,{depth,bevelEnabled:false});
  part(geo,0,0,z-depth/2,1,1,1,c);
 }
 function mesh(){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colours,3));geo.computeVertexNormals();
  if(surface){
   const uv=[],normal=geo.attributes.normal;
   // Project each triangle onto its dominant plane so mapping follows
   // rotating doors and the grain never stretches with the part dimensions.
   for(let i=0;i<positions.length;i+=3){
    const k=i/3,nx=Math.abs(normal.getX(k)),ny=Math.abs(normal.getY(k)),nz=Math.abs(normal.getZ(k));
    const horizontal=ny>Math.max(nx,nz);
    uv.push(positions[i+(!horizontal&&nx>nz?2:0)]*.78,positions[i+(horizontal?2:1)]*.78);
   }
   geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  }
  const m=new T.Mesh(geo,surface?propMaterial(surface):finish);m.userData.owned=[geo];return m;
 }
 return {part,box,cylinder,beam,local,mesh,profile};
}
