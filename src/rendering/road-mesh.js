import * as T from 'three';
import {buildRoadGeometry} from '../world/road-geometry.js';

const materials={road:new T.MeshLambertMaterial({color:0x515657,side:T.DoubleSide}),pavement:new T.MeshLambertMaterial({color:0xa6a49a,side:T.DoubleSide}),marking:new T.MeshLambertMaterial({color:0xeee9cd,side:T.DoubleSide}),curb:new T.MeshLambertMaterial({color:0x89887f,side:T.DoubleSide})};
export function createRoadMesh(network,height,region=null,step=.5){
 let data=buildRoadGeometry(network,step,region),group=new T.Group(),ox=region?.minX||0,oz=region?.minZ||0,owned=[];
 for(let [type,offset] of [['road',.13],['pavement',.23],['marking',.14]]){
  let points=data[type],vertices=[];
  if(!points.length)continue;
  for(let i=0;i<points.length;i+=2){let x=points[i],z=points[i+1];vertices.push(x-ox,height(x,z)+offset,z-oz);}
  let geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();
  owned.push(geometry);let mesh=new T.Mesh(geometry,materials[type]);mesh.receiveShadow=true;mesh.renderOrder=2;group.add(mesh);
 }
 let vertices=[];
 for(let i=0;i<data.curb.length;i+=4){
  let [x,z,u,v]=data.curb.slice(i,i+4),a=height(x,z),b=height(u,v);
  vertices.push(x-ox,a+.13,z-oz,u-ox,b+.13,v-oz,x-ox,a+.23,z-oz,u-ox,b+.13,v-oz,u-ox,b+.23,v-oz,x-ox,a+.23,z-oz);
 }
 if(vertices.length){let geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();owned.push(geometry);let mesh=new T.Mesh(geometry,materials.curb);mesh.receiveShadow=true;mesh.renderOrder=2;group.add(mesh);}
 group.userData.owned=owned;
 return group;
}
