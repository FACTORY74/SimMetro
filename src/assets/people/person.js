// Procedural person: seeded modular parts skinned to the walking skeleton, one draw call each.
import * as T from 'three';
import {personDimensions,createPersonState,stepPerson,footBasis} from '../../world/person.js';
import {personAppearance} from '../../world/person-appearance.js';
import {createSkinMesh} from './skin-mesh.js';
import {buildHead} from './head.js';
import {buildTorso} from './torso.js';
import {buildLegs} from './legs.js';
import {buildShoes} from './shoes.js';

const material=new T.MeshPhongMaterial({vertexColors:true,specular:0x111111,shininess:8});
export const personLodDistances=Object.freeze([0,22,55]);
const parents={hips:null,spine:'hips',chest:'spine',neck:'chest',head:'neck',
 leftUpperLeg:'hips',leftLowerLeg:'leftUpperLeg',leftFoot:'leftLowerLeg',
 rightUpperLeg:'hips',rightLowerLeg:'rightUpperLeg',rightFoot:'rightLowerLeg',
 leftUpperArm:'chest',leftLowerArm:'leftUpperArm',leftHand:'leftLowerArm',
 rightUpperArm:'chest',rightLowerArm:'rightUpperArm',rightHand:'rightLowerArm'};
const ends={hips:'spine',spine:'chest',chest:'neck',neck:'head',
 leftUpperLeg:'leftLowerLeg',leftLowerLeg:'leftFoot',rightUpperLeg:'rightLowerLeg',rightLowerLeg:'rightFoot',
 leftUpperArm:'leftLowerArm',leftLowerArm:'leftHand',rightUpperArm:'rightLowerArm',rightLowerArm:'rightHand'};
const vector=p=>new T.Vector3(p.x,p.y,p.z),up=new T.Vector3(0,1,0),down=new T.Vector3(0,-1,0);

export function person(options,seed=0){
 const dimensions=personDimensions(options),h=dimensions.height,group=new T.Group(),bones={};
 for(const [name,parent] of Object.entries(parents)){
  const bone=new T.Bone();bone.name=name;bones[name]=bone;
  (parent?bones[parent]:group).add(bone);
 }
 const skeleton=new T.Skeleton(Object.values(bones));
 function applyPose(pose){
  const orientations={};
  for(const [name,parent] of Object.entries(parents)){
   const bone=bones[name],position=vector(pose.joints[name]),end=ends[name];
   let rotation=new T.Quaternion();
   // Limbs are measured from straight down: measured from up, a hanging limb
   // is nearly opposite the reference and its twist flickers between frames.
   if(end)rotation.setFromUnitVectors(/Leg|Arm/.test(name)?down:up,vector(pose.joints[end]).sub(position).normalize());
   else if(name.endsWith('Hand'))rotation.copy(orientations[parent]);
   else if(name.endsWith('Foot')){
    const foot=pose.feet[name.startsWith('left')?'left':'right'],c=Math.cos(pose.yaw),s=Math.sin(pose.yaw);
    const normal={x:c*foot.normal.x-s*foot.normal.z,y:foot.normal.y,z:s*foot.normal.x+c*foot.normal.z};
    const basis=footBasis(normal,foot.yaw-pose.yaw);
    rotation.setFromRotationMatrix(new T.Matrix4().makeBasis(vector(basis.right),vector(basis.up),vector(basis.forward)));
   }
   if(parent){
    const inverse=orientations[parent].clone().invert();
    bone.position.copy(position.sub(vector(pose.joints[parent])).applyQuaternion(inverse));
    bone.quaternion.copy(inverse.multiply(rotation));
   }else{bone.position.copy(position);bone.quaternion.copy(rotation);}
   orientations[name]=rotation;
  }
  group.updateMatrixWorld(true);skeleton.update();
 }
 const restRecord={x:0,z:0,yaw:0,person:{...dimensions,pose:'stand'}};
 const rest=stepPerson(createPersonState(restRecord),restRecord,0,()=>({height:0,walkable:true}));
 applyPose(rest);
 skeleton.calculateInverses();

 const appearance=personAppearance(options,seed);
 const rig={h,dimensions,gender:dimensions.gender,joints:rest.joints,
  bones:Object.fromEntries(Object.keys(parents).map((name,i)=>[name,i]))};
 // Generous fixed bounds cover every pose, so culling never re-skins vertices.
 const bounds=new T.Sphere(new T.Vector3(0,h*.5,0),h*.85);
 const lod=new T.LOD(),identity=new T.Matrix4(),geometries=[];
 personLodDistances.forEach((distance,detail)=>{
  const parts=createSkinMesh();
  buildHead(parts,rig,appearance.head,appearance.skin,detail);
  const headCount=parts.vertexCount;
  buildTorso(parts,rig,appearance.torso,appearance.skin,detail);
  buildLegs(parts,rig,appearance.legs,appearance.skin,detail);
  buildShoes(parts,rig,appearance.shoes,detail);
  const geometry=parts.geometry(),mesh=new T.SkinnedMesh(geometry,material);
  geometry.userData.headCount=headCount;
  geometry.boundingSphere=bounds.clone();mesh.boundingSphere=bounds.clone();
  mesh.name=`person-lod${detail}`;mesh.bind(skeleton,identity);
  geometries.push(geometry);lod.addLevel(mesh,distance);
 });
 group.add(lod);
 group.userData.owned=[...geometries,skeleton];
 function showHead(visible){
  for(const geometry of geometries)geometry.setDrawRange(visible?0:geometry.userData.headCount,Infinity);
 }
 return {group,colliders:[],character:{dimensions,appearance,bones,skeleton,applyPose,showHead}};
}
