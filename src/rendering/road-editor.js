import * as T from 'three';
import {wayPoints} from '../world/road-vectors.js';
import {sampleRoadCurve} from '../world/roads.js';

export function createRoadEditor(data,height){
 let group=new T.Group(),network=new T.Group(),selection=new T.Group(),handles=new T.Group(),way=null,index=0,active=null;
 let networkMat=new T.LineBasicMaterial({color:0x5bc4ee}),selectedMat=new T.LineBasicMaterial({color:0xffe26b}),sphere=new T.SphereGeometry(.9,10,6),handleMaterial=new T.MeshBasicMaterial({color:0xffffff}),normal=new T.Color(0x73ddf6),chosen=new T.Color(0xffd050),handleMesh=null,handleIndices=new Map(),previousActive=null;
 group.add(network,selection,handles);
 function clear(container){for(let child of [...container.children]){child.geometry.dispose();container.remove(child);}}
 function positionHandle(id){
  let i=handleIndices.get(id);if(i===undefined)return;
  let p=data.points[id],matrix=new T.Matrix4().makeTranslation(p.x,height(p.x,p.z)+1,p.z);
  handleMesh.setMatrixAt(i,matrix);
 }
 function refreshHandles(){
  if(handleMesh){handles.remove(handleMesh);handleMesh.dispose();}
  let ids=new Set();
  for(let road of data.ways){for(let id of road.nodes)ids.add(id);for(let segment of road.segments)if(segment.kind==='quadratic')ids.add(segment.control);}
  let list=[...ids];handleIndices=new Map(list.map((id,i)=>[id,i]));previousActive=null;
  handleMesh=new T.InstancedMesh(sphere,handleMaterial,list.length);handleMesh.userData.pointIds=list;
  for(let id of list){positionHandle(id);handleMesh.setColorAt(handleIndices.get(id),normal);}
  handleMesh.instanceMatrix.needsUpdate=true;handleMesh.computeBoundingSphere();handles.add(handleMesh);
 }
 function line(container,points,material,y){
  let a=[];
  for(let i=1;i<points.length;i++){
   let p=points[i-1],q=points[i],steps=Math.max(1,Math.ceil(Math.hypot(q.x-p.x,q.z-p.z)/2));
   for(let j=i===1?0:1;j<=steps;j++){let t=j/steps,x=p.x+(q.x-p.x)*t,z=p.z+(q.z-p.z)*t;a.push(x,height(x,z)+y,z);}
  }
  let geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(a,3));container.add(new T.Line(geometry,material));
 }
 function refresh(){
  clear(selection);
  if(previousActive!==null&&handleIndices.has(previousActive))handleMesh.setColorAt(handleIndices.get(previousActive),normal);
  if(active!==null&&handleIndices.has(active)){positionHandle(active);handleMesh.setColorAt(handleIndices.get(active),chosen);handleMesh.instanceMatrix.needsUpdate=true;handleMesh.computeBoundingSphere();}
  if(handleMesh?.instanceColor)handleMesh.instanceColor.needsUpdate=true;previousActive=active;
  if(!way)return;
  line(selection,wayPoints(way,data.points),networkMat,.7);
  let s=way.segments[index],a=data.points[way.nodes[index]],b=data.points[way.nodes[index+1]];
  line(selection,s.kind==='quadratic'?sampleRoadCurve(a,data.points[s.control],b):[a,b],selectedMat,.8);
 }
 function refreshNetwork(){
  clear(network);
  let values=[];
  for(let road of data.roads)for(let s of road.segments){
   let steps=Math.max(1,Math.ceil(s.span/2));
   for(let i=0;i<steps;i++)for(let j=0;j<2;j++){let t=(i+j)/steps,x=s.a.x+s.dx*t,z=s.a.z+s.dz*t;values.push(x,height(x,z)+.55,z);}
  }
  let geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(values,3));network.add(new T.LineSegments(geometry,networkMat));
  refreshHandles();refresh();
 }
 refreshNetwork();
 return {
  group,handles,
  select(selectedWay,segment=0,pointId=null){way=selectedWay;index=segment;active=pointId;refresh();},
  refresh,refreshNetwork,
  rebase(origin){group.position.set(-origin.x,-origin.y,-origin.z);},
  dispose(){clear(network);clear(selection);if(handleMesh)handleMesh.dispose();handles.clear();sphere.dispose();networkMat.dispose();selectedMat.dispose();handleMaterial.dispose();}
 };
}
