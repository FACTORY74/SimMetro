import * as T from 'three';
import {wheelMotion} from './wheel-motion.js';

const cube=new T.BoxGeometry(1,1,1);
const tyre=new T.CylinderGeometry(.3,.3,.2,16);
const rim=new T.CylinderGeometry(.15,.15,.21,16);
const steeringRing=new T.TorusGeometry(.18,.025,8,24);
const colours={
 body:new T.MeshLambertMaterial({color:0xe6a923}),
 dark:new T.MeshLambertMaterial({color:0x303739}),
 rubber:new T.MeshLambertMaterial({color:0x202426}),
 steel:new T.MeshLambertMaterial({color:0x87908d}),
 seat:new T.MeshLambertMaterial({color:0x363b3b}),
 lamp:new T.MeshLambertMaterial({color:0xffe6a3}),
 tail:new T.MeshLambertMaterial({color:0xb33227})
};
function box(group,material,x,y,z,w,h,d){
 const mesh=new T.Mesh(cube,material);
 mesh.position.set(x,y,z);mesh.scale.set(w,h,d);group.add(mesh);
 return mesh;
}

export function forklift(){
 const group=new T.Group(),{body,dark,rubber,steel,seat,lamp,tail}=colours;
 box(group,body,0,.49,-.48,1.3,.55,2.1);
 box(group,body,0,.79,-1.18,1.26,.48,.65);
 box(group,dark,0,.73,-1.52,.94,.25,.04);
 for(const x of [-.3,-.15,0,.15,.3])box(group,steel,x,.73,-1.545,.025,.18,.025);
 box(group,dark,0,.79,-.08,1.14,.12,.95);
 box(group,dark,0,.37,.45,1.3,.45,.18);
 for(const x of [-.6,.6]){
  for(const z of [-1.17,.54])box(group,dark,x,1.48,z,.09,1.55,.09);
  box(group,dark,x,2.24,-.31,.1,.1,1.8);
 }
 box(group,dark,0,2.24,-1.16,1.3,.1,.1);
 box(group,dark,0,2.24,.53,1.3,.1,.1);
 for(const z of [-.78,-.31,.16])box(group,dark,0,2.26,z,1.22,.045,.045);
 box(group,lamp,.53,2.34,-1.12,.13,.13,.13);
 box(group,seat,0,1.03,-.57,.6,.16,.58);
 const back=box(group,seat,0,1.35,-.84,.6,.58,.13);
 back.rotation.x=-.13;
 box(group,dark,0,1.07,.15,1.04,.22,.28);
 box(group,steel,-.35,1.2,.19,.15,.06,.12);
 box(group,steel,.35,1.2,.19,.15,.06,.12);
 const column=box(group,dark,0,1.22,.15,.07,.45,.07);
 column.rotation.x=-.35;
 const steering=new T.Group();
 steering.position.set(0,1.42,.09);steering.rotation.x=-.35;
 steering.add(new T.Mesh(steeringRing,dark));
 box(steering,steel,0,0,0,.3,.025,.025);
 box(steering,steel,0,-.07,0,.025,.14,.025);
 group.add(steering);
 for(const x of [-.52,.52]){
  box(group,dark,x,1.24,.72,.14,2.35,.17);
  box(group,steel,x,1.24,.83,.045,2.2,.06);
  box(group,steel,x*.65,1.03,.73,.08,1.28,.08);
  box(group,dark,x*.65,.75,.73,.13,.7,.13);
  box(group,dark,x,.61,.96,.16,.85,.13);
  box(group,steel,x,.115,1.37,.13,.09,.96);
 }
 box(group,dark,0,.9,.91,1.18,.12,.14);
 box(group,dark,0,1.46,.91,1.18,.1,.14);
 box(group,steel,0,2.1,.72,.82,.08,.2);
 const wheels=[];
 for(const side of [-1,1])for(const z of [-1.04,.48]){
  const wheel=new T.Group();wheel.position.set(side*.66,.3,z);
  const tireMesh=new T.Mesh(tyre,rubber),rimMesh=new T.Mesh(rim,steel);
  tireMesh.rotation.z=Math.PI/2;rimMesh.rotation.z=Math.PI/2;
  rimMesh.position.x=side*.035;wheel.add(tireMesh,rimMesh);group.add(wheel);
  wheels.push(wheel);
 }
 const heads=[],tails=[];
 for(const x of [-.48,.48]){
  heads.push(box(group,lamp,x,1.8,.57,.17,.13,.06));
  tails.push(box(group,tail,x,.75,-1.52,.16,.12,.04));
 }
 group.userData.lamps={heads,tails,x:.48,y:1.8,z:.6};
 return {
  group,
  driver:{
   ...wheelMotion(wheels,.3,-1.04),
   steering,rimRadius:.18,
   seat:new T.Vector3(0,1.94,-.48),wheelbase:1.52,frontAxleOffset:.48,
   setOccupied(){},
   setSteering(angle){steering.rotation.z=-angle*3;this.steerWheels(-angle);}
  },
  colliders:[{x:0,z:0,w:1.92,d:3.72}]
 };
}
