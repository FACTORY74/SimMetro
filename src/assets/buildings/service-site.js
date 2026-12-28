import * as T from 'three';
import {cube} from './building-parts.js';
import {sitePlan} from './service-plan.js';
import {underSiteRoof,siteBevel,fitSiteBevel,padClearance} from '../../world/service-sites.js';

const tube=new T.CylinderGeometry(1,1,1,32);
const finish=new T.MeshLambertMaterial();
const pavement=new T.MeshLambertMaterial({color:0x797d7c});

export function serviceSite(kind,seed,buildingSign){
 const {w,d,parts,colliders,signs,roofs,doors}=sitePlan(kind,seed);
 const group=new T.Group(),pose=new T.Object3D(),colour=new T.Color();
 const foundation=new T.Mesh(cube,pavement);
 foundation.scale.set(w,.23,d);
 foundation.position.y=-.115;
 group.add(foundation);
 let fitAccess;
 if(siteBevel(kind)){
  const geometry=new T.BufferGeometry(),edge=new T.Mesh(geometry,pavement);
  edge.userData.owned=[geometry];
  edge.receiveShadow=true;
  edge.onBeforeRender=()=>{}; // The edge is refitted when the site moves.
  fitAccess=(record,top,surface)=>{
   const {positions,indices,height}=fitSiteBevel(record,w,d,top,surface);
   if(!geometry.index){
    geometry.setIndex(indices);
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    group.add(edge);
   }else{
    geometry.attributes.position.set(positions);
    geometry.attributes.position.needsUpdate=true;
   }
   geometry.computeVertexNormals();
   geometry.computeBoundingBox();
   geometry.computeBoundingSphere();
   return height;
  };
 }
 for(const geometry of [cube,tube]){
  const batch=parts.filter(p=>p.axis?geometry===tube:geometry===cube);
  if(!batch.length)continue;
  const mesh=new T.InstancedMesh(geometry,finish,batch.length);
  batch.forEach((p,i)=>{
   pose.position.set(p.x,p.y,p.z);
   pose.scale.set(p.w,p.h,p.d);
   pose.rotation.set(p.axis==='z'?Math.PI/2:0,p.angle??0,p.axis==='x'?Math.PI/2:0);
   pose.updateMatrix();
   mesh.setMatrixAt(i,pose.matrix);
   mesh.setColorAt(i,colour.setHex(p.colour));
  });
  group.add(mesh);
 }
 for(const {text,x,y,z,width} of signs)buildingSign(group,text,width,y,z,x);
 return {group,w,d,foundation,colliders,doors,serviceSite:true,fitAccess,clearance:fitAccess?padClearance:undefined,
  sheltered:(record,eye,base)=>underSiteRoof(roofs,record,eye,base)};
}
