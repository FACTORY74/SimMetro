import {coachwork} from '../../rendering/finishes.js';
import * as T from 'three';
import {saloonMesh} from './saloon-mesh.js';
import {wheelMotion} from './wheel-motion.js';
import {bakedVehicleGeometry} from './baked-mesh.js';

const radius=.319369*.95,axle=1.405440330505371*.95,centre=.07;
const bodyMaterials=new Map();
const glass=new T.MeshPhongMaterial({color:0x344653,side:T.DoubleSide,shininess:35});
const clearGlass=new T.MeshPhongMaterial({color:0x899ca5,side:T.DoubleSide,transparent:true,opacity:.2,depthWrite:false,shininess:35});
const tyreMaterial=new T.MeshPhongMaterial({color:0x23282b,side:T.DoubleSide,shininess:8});
const rimMaterial=new T.MeshPhongMaterial({color:0x8c979d,shininess:45});
const wheelMaterial=new T.MeshPhongMaterial({color:0x252a2d,side:T.DoubleSide,shininess:15});
const headMaterial=new T.MeshLambertMaterial({color:0xe9f0e9});
const tailMaterial=new T.MeshLambertMaterial({color:0xa42c29});
const lampGeometry=new T.BoxGeometry(.31,.14,.035);
const rimGeometry=new T.CylinderGeometry(.15,.15,.012,16);

const meshes={
 body:bakedVehicleGeometry(saloonMesh.body),windows:bakedVehicleGeometry(saloonMesh.windows),
 steering:bakedVehicleGeometry(saloonMesh.steering),wheels:saloonMesh.wheels.map(w=>bakedVehicleGeometry(w.mesh))
};
meshes.body.translate(0,0,centre);meshes.windows.translate(0,0,centre);

export function saloon(paint){
 if(!bodyMaterials.has(paint))bodyMaterials.set(paint,coachwork({color:paint}));
 const group=new T.Group();
 const body=new T.Mesh(meshes.body,bodyMaterials.get(paint));
 const windows=new T.Mesh(meshes.windows,glass);windows.userData.noShadow=true;
 group.add(body,windows);
 const wheels=saloonMesh.wheels.map((spec,i)=>{
  const wheel=new T.Mesh(meshes.wheels[i],tyreMaterial);
  wheel.position.fromArray(spec.position);
  // Give mirrored wheels exactly the same axle coordinate for steering.
  wheel.position.z=(wheel.position.z>0?axle:-axle)+centre;
  const rim=new T.Mesh(rimGeometry,rimMaterial);
  rim.position.x=Math.sign(wheel.position.x)*.142;
  rim.rotation.z=Math.PI/2;wheel.add(rim);
  group.add(wheel);return wheel;
 });
 const steering=new T.Mesh(meshes.steering,wheelMaterial);
 steering.position.set(.374525994*.95,.900162876*.95,.464212686*.95+centre);
 steering.rotation.x=.47576;group.add(steering);
 const heads=[],tails=[];
 for(const side of [-1,1]){
  const head=new T.Mesh(lampGeometry,headMaterial),tail=new T.Mesh(lampGeometry,tailMaterial);
  head.position.set(side*.61,.66,2.092+centre);
  tail.position.set(side*.61,.69,-2.274+centre);
  group.add(head,tail);heads.push(head);tails.push(tail);
 }
 group.userData.lamps={heads,tails,x:.61,y:.66,z:2.11+centre};
 group.userData.driver={
  ...wheelMotion(wheels,radius,axle+centre),
  seat:new T.Vector3(.356,1.22,-.14+centre),trafficSeatDrop:.1,steering,rimRadius:.17,wheelbase:axle*2,
  setOccupied(active){windows.material=active?clearGlass:glass;},
  setSteering(angle){steering.rotation.z=-angle*3;this.steerWheels(angle);}
 };
 return group;
}
