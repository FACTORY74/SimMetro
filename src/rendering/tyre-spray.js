import * as T from 'three';
import {quality} from './quality.js';
import {wet} from './climate.js';

// One transient stream for moving vehicles. Positions are relative to the
// render origin so teleporting or rebasing cannot leave a trail across town.
export function createTyreSpray(scene){
 if(quality==='low')return ()=>{};
 const capacity=12*2*18,positions=new T.BufferAttribute(new Float32Array(capacity*6),3);
 positions.setUsage(T.DynamicDrawUsage);
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',positions);
 const mist=new T.LineSegments(geometry,new T.LineBasicMaterial({
  color:0xbad2de,transparent:true,depthWrite:false,opacity:.24
 }));
 mist.frustumCulled=false;mist.visible=false;
 scene.add(mist);
 const p=new T.Vector3();
 return (time,camera,traffic,driving)=>{
  mist.visible=false;
  if(wet.value<.17)return;
  let n=0;
  function emit(group,speed){
   if(!(Math.abs(speed)>2)||group.position.distanceToSquared(camera)>45*45||n>=capacity*2)return;
   const force=Math.min(1,Math.abs(speed)/13),sign=Math.sign(speed);
   const axle=(group.userData.driver?.wheelbase??2.7)*.5;
   for(const side of [-1,1])for(let i=0;i<18;i++){
    const t=(time*2.9+i*.618)%1;
    const x=side*(.72+t*(.22+.21*Math.sin(i*12)));
    const y=.07+t*(1-t)*force*(1.1+.8*Math.cos(i*9));
    const z=-sign*(axle+t*force*2);
    p.set(x,y,z).applyQuaternion(group.quaternion).add(group.position);
    positions.setXYZ(n++,p.x,p.y,p.z);
    p.set(x,y+.017,z-sign*.078).applyQuaternion(group.quaternion).add(group.position);
    positions.setXYZ(n++,p.x,p.y,p.z);
   }
  }
  if(driving&&!driving.entity.boat&&!driving.entity.aircraft)emit(driving.entity.group,driving.state.speed);
  for(const e of traffic)emit(e.group,e.spraySpeed);
  geometry.setDrawRange(0,n);mist.visible=n>0;
  mist.material.opacity=.32*wet.value;
  positions.needsUpdate=true;
 };
}
