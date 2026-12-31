import {coachwork} from '../../rendering/finishes.js';
import * as T from 'three';
import {batch} from './vehicle-mesh.js';
import {bakedVehicleGeometry} from './baked-mesh.js';
import {truckMesh} from './truck-mesh.js';
import {wheelMotion} from './wheel-motion.js';
import {defaultLightTruckColour,lightTruckFootprint} from '../../world/light-truck.js';

const dark=new T.MeshPhongMaterial({color:0x303638,side:T.DoubleSide});
const rubber=new T.MeshPhongMaterial({color:0x25282a,side:T.DoubleSide});
const metal=new T.MeshPhongMaterial({color:0x9ca5a7,side:T.DoubleSide,shininess:40});
const windows=new T.MeshPhongMaterial({color:0x344653,side:T.DoubleSide,shininess:35});
const clear=new T.MeshPhongMaterial({color:0xa8bec6,side:T.DoubleSide,transparent:true,opacity:.16,depthWrite:false,shininess:35});
const headMaterial=new T.MeshLambertMaterial({color:0xe9f0e9});
const tailMaterial=new T.MeshLambertMaterial({color:0xa42c29});
const headGeometry=new T.CircleGeometry(.12,20),tailGeometry=new T.BoxGeometry(.14,.23,.035);
const steeringGeometry=new T.TorusGeometry(.18,.022,8,24);
const geometry={
 body:bakedVehicleGeometry(truckMesh.body),glass:bakedVehicleGeometry(truckMesh.glass),
 trim:bakedVehicleGeometry(truckMesh.trim),grille:bakedVehicleGeometry(truckMesh.grille),
 wheels:truckMesh.wheels.map(wheel=>({tyre:bakedVehicleGeometry(wheel.tyre),rim:bakedVehicleGeometry(wheel.rim)}))
};
const cabin=batch();
cabin.box(0,1.23,1.05,1.78,.18,.4,0x303638);
for(const x of [-.43,.43]){
 cabin.box(x,.95,.18,.55,.13,.55,0x484c49);
 cabin.box(x,1.25,-.08,.55,.65,.12,0x484c49);
}
const cabinMesh=cabin.mesh();

export function lightTruck(seed,colour=defaultLightTruckColour){
 const group=new T.Group();
 const paint=coachwork({color:colour});
 const trimPaint=dark.clone();
 trimPaint.color.setHex([0x303636,0x394954,0x484741,0x242b2e][(seed>>>0)%4]);
 const body=new T.Mesh(geometry.body,paint),trim=new T.Mesh(geometry.trim,trimPaint),glass=new T.Mesh(geometry.glass,windows);
 glass.name='truck-windows';glass.userData.noShadow=true;
 group.add(body,trim,glass,new T.Mesh(geometry.grille,dark),cabinMesh.clone());
 group.userData.owned=[paint,trimPaint];
 const front=truckMesh.wheels.filter(wheel=>wheel.position[2]>0);
 const rear=truckMesh.wheels.filter(wheel=>wheel.position[2]<0);
 const axle=wheels=>wheels.reduce((sum,wheel)=>sum+wheel.position[2],0)/wheels.length;
 const frontAxle=axle(front),rearAxle=axle(rear);
 const wheels=truckMesh.wheels.map((spec,i)=>{
  const wheel=new T.Group();
  wheel.position.set(spec.position[0],truckMesh.radius,spec.position[2]>0?frontAxle:rearAxle);
  wheel.add(new T.Mesh(geometry.wheels[i].tyre,rubber),new T.Mesh(geometry.wheels[i].rim,metal));
  group.add(wheel);return wheel;
 });
 const steering=new T.Group();
 steering.position.set(.43,1.48,1.03);steering.rotation.x=-.3;
 steering.add(new T.Mesh(steeringGeometry,dark));group.add(steering);
 const heads=[],tails=[];
 for(const side of [-1,1]){
  const head=new T.Mesh(headGeometry,headMaterial),tail=new T.Mesh(tailGeometry,tailMaterial);
  head.position.set(side*.94,1.1,3.015);
  tail.position.set(side,1.08,-3.067);
  group.add(head,tail);heads.push(head);tails.push(tail);
 }
 group.userData.lamps={heads,tails,x:.94,y:1.1,z:3.04};
 return {
  group,
  driver:{
   ...wheelMotion(wheels,truckMesh.radius,frontAxle),
   steering,rimRadius:.18,
   seat:new T.Vector3(.43,1.9,.36),wheelbase:frontAxle-rearAxle,
   setOccupied(active){glass.material=active?clear:windows;},
   setSteering(angle){steering.rotation.z=-angle*3;this.steerWheels(angle);}
  },
  colliders:[{x:0,z:0,...lightTruckFootprint}]
 };
}
