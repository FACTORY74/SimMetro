import {coachwork} from '../../rendering/finishes.js';
import * as T from 'three';
import {bakedVehicleGeometry} from './baked-mesh.js';
import {jeepMesh} from './jeep-mesh.js';
import {wheelMotion} from './wheel-motion.js';

const bodyMaterials=new Map();
const material=(color,options={})=>new T.MeshPhongMaterial({color,side:T.DoubleSide,...options});
const metal=material(0xa6ada9),trim=material(0x68706e),dark=material(0x2a2d2c);
const seats=material(0x534b40),indicators=material(0xffa32d);
const windows=material(0x344653,{shininess:35});
const clear=material(0xa8bec6,{transparent:true,opacity:.16,depthWrite:false,shininess:35});
const heads=new T.MeshLambertMaterial({color:0xe9f0e9,side:T.DoubleSide});
const tails=new T.MeshLambertMaterial({color:0xa42c29,side:T.DoubleSide});
const geometry=Object.fromEntries(['body','metal','trim','dark','seats','indicators','glass','heads','tails','steering',
 'wheel0','wheel1','wheel2','wheel3'].map(key=>[key,bakedVehicleGeometry(jeepMesh[key])]));

export function jeep(paint){
 if(!bodyMaterials.has(paint))bodyMaterials.set(paint,coachwork({color:paint}));
 const group=new T.Group();
 const glass=new T.Mesh(geometry.glass,windows);
 glass.name='jeep-windows';glass.userData.noShadow=true;
 const head=new T.Mesh(geometry.heads,heads),tail=new T.Mesh(geometry.tails,tails);
 group.add(new T.Mesh(geometry.body,bodyMaterials.get(paint)),new T.Mesh(geometry.metal,metal),
  new T.Mesh(geometry.trim,trim),new T.Mesh(geometry.dark,dark),new T.Mesh(geometry.seats,seats),
  new T.Mesh(geometry.indicators,indicators),glass,head,tail);
 const wheels=jeepMesh.wheelPositions.map((position,i)=>{
  const wheel=new T.Mesh(geometry[`wheel${i}`],dark);
  wheel.position.fromArray(position);group.add(wheel);return wheel;
 });
 const steering=new T.Mesh(geometry.steering,dark);
 steering.position.fromArray(jeepMesh.steeringPosition);
 steering.rotation.x=jeepMesh.steeringAngle;
 group.add(steering);
 const frontAxle=jeepMesh.wheelPositions[0][2],rearAxle=jeepMesh.wheelPositions[2][2];
 group.userData.lamps={heads:[head],tails:[tail],x:.7,y:1,z:2.16};
 group.userData.driver={
  ...wheelMotion(wheels,jeepMesh.radius,frontAxle),
  steering,rimRadius:.19,seat:new T.Vector3(.49,1.75,-.25),wheelbase:frontAxle-rearAxle,
  setOccupied(active){glass.material=active?clear:windows;},
  setSteering(angle){steering.rotation.z=-angle*3;this.steerWheels(angle);}
 };
 return group;
}
