import * as T from 'three';

export function createFillOutline(height,color=0xffe26b){
 let group=new T.Group(),material=new T.LineBasicMaterial({color}),markers=new T.MeshBasicMaterial({color}),sphere=new T.SphereGeometry(.7,8,6);
 return {
  group,
  update(points,segments=false){
   for(let child of [...group.children]){if(child.isLine)child.geometry.dispose();group.remove(child);}
   if(!points.length)return;
   let values=[];
   for(let p of points){values.push(p.x,height(p.x,p.z)+.8,p.z);let m=new T.Mesh(sphere,markers);m.position.set(p.x,height(p.x,p.z)+.8,p.z);group.add(m);}
   if(points.length>1){let geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(values,3));group.add(segments?new T.LineSegments(geometry,material):new T.Line(geometry,material));}
  },
  rebase(origin){group.position.set(-origin.x,-origin.y,-origin.z);}
 };
}
