import * as T from 'three';
import {turbineProxyGeometry} from '../assets/outdoor/industrial.js';
import {foundation} from '../world/world.js';
import {TURBINE_EFFECT_RADIUS} from '../world/object-effects.js';

// Distant towers and rotors use two draws and share the close models' wind clock.
export function createTurbineView(scene,surface){
 const geometry=turbineProxyGeometry(),material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 const cells=new Map(),tower=new T.Matrix4(),rotor=new T.Matrix4(),turn=new T.Matrix4();
 let meshes=[],capacity=0,bases=new WeakMap(),yaw=null,phase=0;
 function reserve(count){
  if(count<=capacity)return;
  for(const mesh of meshes){scene.remove(mesh);mesh.dispose();}
  capacity=Math.max(16,count*2);
  meshes=[geometry.tower,geometry.blades].map(geo=>{
   const mesh=new T.InstancedMesh(geo,material,capacity);
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   mesh.frustumCulled=false;mesh.raycast=()=>{};
   scene.add(mesh);return mesh;
  });
 }
 function base(r){
  const {x,z,yaw}=r,old=bases.get(r);
  if(old&&old.x===x&&old.z===z&&old.yaw===yaw)return old.y;
  const y=foundation(x,z,yaw,3,3,surface).top;
  bases.set(r,{x,z,yaw,y});
  return y;
 }
 return {
  setCell(key,records){
   const turbines=records.filter(r=>r.kind==='wind-turbine');
   if(turbines.length)cells.set(key,turbines);else cells.delete(key);
  },
  removeCell(key){cells.delete(key);},
  clear(){cells.clear();},
  invalidateTerrain(){bases=new WeakMap();},
  update(dt,wind,eye,origin,resident,entities){
   const speed=Math.hypot(wind.windX,wind.windZ);
   if(speed>0)yaw=Math.atan2(-wind.windX,-wind.windZ);
   phase=(phase+dt*Math.min(2,speed*.21))%(2*Math.PI);
   const distant=[];
   function visit(r){
    const model=entities.get(r.id);
    if(model?.spin){model.spin(yaw,phase);return;}
    if((r.x-eye.x)**2+(r.z-eye.z)**2<TURBINE_EFFECT_RADIUS**2)distant.push(r);
   }
   for(const r of resident.values())visit(r);
   for(const records of cells.values())for(const r of records)if(!resident.has(r.id))visit(r);
   reserve(distant.length);
   for(const [i,r] of distant.entries()){
    tower.makeRotationY(yaw??r.yaw).setPosition(r.x-origin.x,base(r)-origin.y,r.z-origin.z);
    rotor.makeTranslation(0,20,2.04).multiply(turn.makeRotationZ(r.seed%6+phase)).premultiply(tower);
    meshes[0].setMatrixAt(i,tower);meshes[1].setMatrixAt(i,rotor);
   }
   for(const mesh of meshes){
    mesh.count=distant.length;mesh.visible=mesh.count>0;
    if(!mesh.visible)continue;
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.addUpdateRange(0,mesh.count*16);
    mesh.instanceMatrix.needsUpdate=true;
   }
  }
 };
}
