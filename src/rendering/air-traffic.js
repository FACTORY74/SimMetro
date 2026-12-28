import * as T from 'three';
import {airbus} from '../assets/vehicles/airbus.js';
import {airPoint,passage,trailLifetime,trailMayBeVisible,SKY_EFFECT_RADIUS} from '../world/air-traffic.js';

const steps=120,columns=[-1,-.42,0,.42,1],density=[0,.48,1,.48,0];
function trail(side,material){
 const geometry=new T.BufferGeometry(),indices=[],count=(steps+1)*columns.length;
 const pos=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
 const rgba=new T.BufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage);
 for(let i=1;i<=steps;i++)for(let j=1;j<columns.length;j++){
  const k=i*columns.length+j,p=k-columns.length;
  indices.push(p-1,p,k,k,k-1,p-1);
 }
 geometry.setIndex(indices);geometry.setAttribute('position',pos);geometry.setAttribute('color',rgba);
 const mesh=new T.Mesh(geometry,material),sample={};
 mesh.frustumCulled=false;mesh.renderOrder=-2;
 function update(flight,eye,origin,wind,pixelAngle){
  // Face the strip towards the viewer, even when looking along the route.
  const vx=eye.x-flight.x,vy=eye.y-flight.altitude,vz=eye.z-flight.z;
  const nx=-flight.dz*vy,ny=flight.dz*vx-flight.dx*vz,nz=flight.dx*vy;
  const length=Math.hypot(nx,ny,nz)||1;
  for(let i=0;i<=steps;i++){
   const age=trailLifetime*i/steps;
   const {x,y,z,opacity}=airPoint(flight,age,side,wind,sample);
   const pixel=Math.hypot(eye.x-x,eye.y-y,eye.z-z)*pixelAngle;
   const width=Math.max(pixel*1.16,2+age*.38)*(1+.07*Math.sin((flight.time-age)*4));
   for(let j=0;j<columns.length;j++){
    const k=i*columns.length+j,d=columns[j]*width/length;
    pos.setXYZ(k,x-origin.x+d*nx,y-origin.y+d*ny,z-origin.z+d*nz);
    rgba.setXYZW(k,1,1,1,density[j]*opacity*Math.min(1,age*2));
   }
  }
  pos.needsUpdate=rgba.needsUpdate=true;
 }
 return {mesh,update};
}

export function createAirTraffic(scene){
 const vapour=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
  side:T.DoubleSide,fog:false,toneMapped:false});
 vapour.forceSinglePass=true;
 const slots=[0,1].map(slot=>{
  const {group,aircraft}=airbus(7420+slot,.25);
  aircraft.animate(3,{airborne:true,pitch:0,throttle:1},passage(0,slot).altitude);
  group.traverse(child=>{if(child.isMesh)child.material.fog=false;});
  const trails=[trail(-1,vapour),trail(1,vapour)];
  scene.add(group,...trails.map(t=>t.mesh));
  return {group,aircraft,trails};
 });
 let seconds=0;
 return function update(dt,eye,origin,state,pixelAngle){
  const {daylight}=state;
  seconds+=dt;
  const visibility=1-.72*state.rain;
  vapour.color.setRGB(.88,.936,1).multiplyScalar(.115+.885*daylight);
  vapour.opacity=(.22+.69*daylight)*visibility;
  for(const [i,{group,aircraft,trails}] of slots.entries()){
   const flight=passage(seconds,i),p=airPoint(flight,0,0,state);
   const distance=Math.hypot(eye.x-p.x,eye.y-p.y,eye.z-p.z);
   group.visible=p.opacity>0&&distance<SKY_EFFECT_RADIUS+100;
   group.position.set(p.x-origin.x,p.y-origin.y,p.z-origin.z);
   group.rotation.y=flight.yaw;
   if(group.visible)aircraft.animate(dt,{airborne:true,pitch:0,throttle:.8},flight.altitude);
   const showTrail=trailMayBeVisible(flight,eye,state);
   for(const t of trails){t.mesh.visible=showTrail;if(showTrail)t.update(flight,eye,origin,state,pixelAngle);}
  }
 };
}
