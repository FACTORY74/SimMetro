import * as T from 'three';
import {ballRadius} from '../../world/football.js';

// Truncate the icosahedron at each edge's thirds. The original vertices
// become black pentagons, and the triangles become white hexagons.
function leather(){
 const base=new T.IcosahedronGeometry(),vertices=base.attributes.position;
 const corners=new Map(),positions=[],colours=[];
 function triangle(a,b,c,colour,depth){
  if(depth){
   const mid=(u,v)=>u.clone().add(v).normalize();
   const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);
   triangle(a,ab,ca,colour,depth-1);triangle(ab,b,bc,colour,depth-1);
   triangle(ca,bc,c,colour,depth-1);triangle(ab,bc,ca,colour,depth-1);
   return;
  }
  for(const p of [a,b,c]){
   positions.push(p.x*ballRadius,p.y*ballRadius,p.z*ballRadius);
   colours.push(colour.r,colour.g,colour.b);
  }
 }
 function panel(points,paint){
  const centre=points.reduce((v,p)=>v.add(p),new T.Vector3()).normalize();
  const colour=new T.Color(paint);
  points.forEach((p,i)=>triangle(centre,p,points[(i+1)%points.length],colour,2));
 }
 for(let i=0;i<vertices.count;i+=3){
  const face=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(vertices,i+j));
  const hex=[];
  face.forEach((p,j)=>{
   const cut=q=>p.clone().lerp(q,1/3).normalize();
   const next=cut(face[(j+1)%3]),prev=cut(face[(j+2)%3]);
   hex.push(prev,next);
   const key=p.toArray().join();
   if(!corners.has(key))corners.set(key,{p,edges:[]});
   corners.get(key).edges.push(next);
  });
  panel(hex,0xf5f3eb);
 }
 for(const {p,edges} of corners.values()){
  const u=edges[0].clone().cross(p),v=p.clone().cross(u);
  const angle=q=>Math.atan2(q.dot(v),q.dot(u));
  panel(edges.sort((a,b)=>angle(a)-angle(b)),0x19202b);
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('normal',new T.Float32BufferAttribute(positions.map(n=>n/ballRadius),3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3));
 return geometry;
}
const material=new T.MeshLambertMaterial({vertexColors:true});
let geometry;
export function football(){
 const group=new T.Group(),ball=new T.Mesh(geometry??=leather(),material);
 ball.position.y=ballRadius;
 group.add(ball);
 return {group,ball,colliders:[]};
}
