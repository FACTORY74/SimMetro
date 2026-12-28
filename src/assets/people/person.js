import * as T from 'three';
import {personDimensions,createPersonState,stepPerson,footBasis} from '../../world/person.js';

const outline=new T.Shape();
outline.moveTo(-.4,-.4);outline.lineTo(.4,-.4);outline.lineTo(.4,.4);outline.lineTo(-.4,.4);outline.closePath();
const shellGeometry=new T.ExtrudeGeometry(outline,{depth:.8,bevelEnabled:true,bevelThickness:.1,bevelSize:.1,bevelSegments:1});
shellGeometry.translate(0,0,-.4);
const jointGeometry=new T.SphereGeometry(1,12,8);
const shellMaterial=new T.MeshPhongMaterial({color:0xc9d2d3,specular:0x555f60,shininess:45}),
 jointMaterial=new T.MeshPhongMaterial({color:0x879697,specular:0x606d6d,shininess:55});
const parents={hips:null,spine:'hips',chest:'spine',neck:'chest',head:'neck',
 leftUpperLeg:'hips',leftLowerLeg:'leftUpperLeg',leftFoot:'leftLowerLeg',
 rightUpperLeg:'hips',rightLowerLeg:'rightUpperLeg',rightFoot:'rightLowerLeg',
 leftUpperArm:'chest',leftLowerArm:'leftUpperArm',leftHand:'leftLowerArm',
 rightUpperArm:'chest',rightLowerArm:'rightUpperArm',rightHand:'rightLowerArm'};
const ends={hips:'spine',spine:'chest',chest:'neck',neck:'head',
 leftUpperLeg:'leftLowerLeg',leftLowerLeg:'leftFoot',rightUpperLeg:'rightLowerLeg',rightLowerLeg:'rightFoot',
 leftUpperArm:'leftLowerArm',leftLowerArm:'leftHand',rightUpperArm:'rightLowerArm',rightLowerArm:'rightHand'};
const vector=p=>new T.Vector3(p.x,p.y,p.z),up=new T.Vector3(0,1,0);

export function person(options){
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
   if(end)rotation.setFromUnitVectors(up,vector(pose.joints[end]).sub(position).normalize());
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
 function part(bone,name,geometry,material,x,y,z,sx,sy,sz){
  const mesh=new T.Mesh(geometry,material);mesh.name=name;mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);bones[bone].add(mesh);
 }
 part('hips','pelvis',shellGeometry,shellMaterial,0,h*.01,0,dimensions.hips*1.08,h*.09,h*.13);
 part('hips','abdomen',shellGeometry,shellMaterial,0,h*.115,0,dimensions.hips*.98,h*.15,h*.14);
 part('hips','chestShell',shellGeometry,shellMaterial,0,h*.245,0,dimensions.shoulders*.9,h*.17,h*.15);
 part('neck','neckJoint',jointGeometry,jointMaterial,0,h*.005,0,h*.027,h*.027,h*.027);
 part('head','head',shellGeometry,shellMaterial,0,0,0,h*.15,h*.14,h*.125);
 for(const side of ['left','right']){
  const sign=side==='left'?-1:1;
  part('head',`${side}Ear`,jointGeometry,shellMaterial,sign*h*.076,0,0,h*.018,h*.025,h*.025);
  for(const [limb,width,depth,radius,inset] of [
   ['UpperArm',.075,.068,.032,.025],['LowerArm',.063,.058,.027,.023],
   ['UpperLeg',.105,.09,.037,.032],['LowerLeg',.085,.078,.033,.029]
  ]){
   const name=side+limb,size=vector(rest.joints[name]).distanceTo(vector(rest.joints[ends[name]]));
   part(name,`${name}Joint`,jointGeometry,jointMaterial,0,0,0,h*radius,h*radius,h*radius);
   part(name,`${name}Shell`,shellGeometry,shellMaterial,0,size/2,0,h*width,size-2*h*inset,h*depth);
   if(limb==='LowerArm')part(name,`${side}Palm`,shellGeometry,shellMaterial,0,size+h*.025,0,h*.055,h*.065,h*.043);
  }
  part(`${side}Hand`,`${side}WristJoint`,jointGeometry,jointMaterial,0,0,0,h*.022,h*.022,h*.022);
  part(`${side}Foot`,`${side}AnkleJoint`,jointGeometry,jointMaterial,0,0,0,h*.026,h*.026,h*.026);
  part(`${side}Foot`,`${side}FootShell`,shellGeometry,shellMaterial,0,-dimensions.ankle/2,dimensions.footLength/2,
   dimensions.footWidth,dimensions.ankle,dimensions.footLength);
 }
 group.updateMatrixWorld(true);skeleton.calculateInverses();
 return {group,colliders:[],character:{dimensions,bones,skeleton,applyPose}};
}
