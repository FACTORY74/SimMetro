import * as T from 'three';
import {containerColliders,industrialSpec} from '../world/industrial.js';

const dark=0x283138,metal=0x89969e,light=0xd7ddda,red=0xc43d26,yellow=0xf5ae20,concrete=0xb6b5a9;
const sides=[-1,1],up=new T.Vector3(0,1,0);
const cube=new T.BoxGeometry(),tube=new T.CylinderGeometry(1,1,1,24);
const finish=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const baseMaterial=new T.MeshLambertMaterial({color:0x999b93});
const vec=a=>new T.Vector3(...a);

// Bake small parts into one coloured mesh per rigid assembly.
function assembly(){
 const positions=[],colours=[],p=new T.Vector3(),paint=new T.Color();
 let frame=new T.Matrix4();
 function part(geo,x,y,z,w,h,d,c,q=new T.Quaternion()){
  const matrix=new T.Matrix4().compose(new T.Vector3(x,y,z),q,new T.Vector3(w,h,d)).premultiply(frame);
  const attr=geo.attributes.position;paint.set(c);
  for(let i=0;i<(geo.index?.count??attr.count);i++){
   p.fromBufferAttribute(attr,geo.index?geo.index.getX(i):i).applyMatrix4(matrix);
   positions.push(p.x,p.y,p.z);colours.push(paint.r,paint.g,paint.b);
  }
 }
 function box(x,y,z,w,h,d,c){part(cube,x,y,z,w,h,d,c);}
 function cylinder(x,y,z,r,h,c,top=r){
  if(top===r)part(tube,x,y,z,r,h,r,c);
  else part(new T.CylinderGeometry(top,r,h,24),x,y,z,1,1,1,c);
 }
 function beam(a,b,w,c,d=w){
  const start=vec(a),delta=vec(b).sub(start),mid=start.addScaledVector(delta,.5);
  part(cube,mid.x,mid.y,mid.z,w,delta.length(),d,c,new T.Quaternion().setFromUnitVectors(up,delta.normalize()));
 }
 function local(x,y,z,rx,ry,rz,build){
  const old=frame;
  frame=old.clone().multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz)).setPosition(x,y,z));
  build();frame=old;
 }
 function profile(points,depth,z,c){
  const outline=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
  const geo=new T.ExtrudeGeometry(outline,{depth,bevelEnabled:false});
  part(geo,0,0,z-depth/2,1,1,1,c);
 }
 function mesh(){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colours,3));geo.computeVertexNormals();
  const m=new T.Mesh(geo,finish);m.userData.owned=[geo];return m;
 }
 return {box,cylinder,beam,local,mesh,profile};
}
function containerDoor(w,d,h,paint,side){
 const door=assembly(),center=-side*w/4,trim=new T.Color(paint).multiplyScalar(.64).getHex();
 door.box(center,h/2,.035,w/2-.035,h-.1,.07,paint);
 for(let i=0;i<5;i++)door.box(center+(i-2)*.12,h/2,.078,.026,h-.22,.02,trim);
 const handle=-side*(w/4-.18);
 door.box(handle,h/2,.11,.045,h-.3,.045,light);
 for(const y of [.35,h/2,h-.35])door.box(handle,y,.14,.12,.06,.055,metal);
 door.box(handle+side*.09,.86,.16,.23,.04,.05,light);
 const leaf=door.mesh(),pivot=new T.Group();
 leaf.castShadow=true;leaf.receiveShadow=true;
 pivot.position.set(side*w/2,0,d/2+.015);
 pivot.userData.openAngle=side*Math.PI/2;
 pivot.add(leaf);
 return pivot;
}
function containerInterior({w,d,h,paint}){
 const interior=assembly(),trim=new T.Color(paint).multiplyScalar(.64).getHex();
 const boards=Math.ceil((w-.2)/.13),boardWidth=(w-.2)/boards;
 for(let i=0;i<boards;i++){
  const x=-(w-.2)/2+(i+.5)*boardWidth;
  interior.box(x,.13,0,boardWidth-.012,.035,d-.18,i%2?0x806c4f:0x927c5d);
 }
 for(const side of sides)for(let i=1;i<Math.ceil(d/.32);i++){
  const z=-d/2+i*.32;
  interior.box(side*(w/2-.19),h/2,z,.05,h-.25,.045,trim);
 }
 interior.box(0,h/2,-d/2+.16,w-.2,h-.2,.05,paint);
 interior.box(0,h-.12,0,w-.2,.04,d-.2,trim);
 const group=new T.Group(),mesh=interior.mesh();
 mesh.receiveShadow=true;group.add(mesh);
 return group;
}
function container({box},{w,d,h,paint},group,record,colliders){
 const trim=new T.Color(paint).multiplyScalar(.64).getHex();
 for(const side of sides)box(side*(w/2-.05),h/2,0,.1,h-.1,d-.14,paint);
 box(0,.05,0,w-.1,.1,d-.14,paint);
 box(0,h-.05,0,w-.1,.1,d-.14,paint);
 box(0,h/2,-d/2+.06,w-.1,h-.1,.12,paint);
 const count=Math.round(d/.29);
 for(const s of sides){
  for(let i=1;i<count;i++)box(s*(w/2-.053),h/2,d*(i/count-.5),.062,h-.24,.13,paint);
  for(const y of [.07,h-.07])box(s*(w/2-.052),y,0,.104,.14,d,trim);
  for(const t of sides){
   box(s*(w/2-.075),h/2,t*(d/2-.075),.15,h,.15,trim);
   for(const y of [.07,h-.07])box(s*(w/2-.076),y,t*(d/2-.076),.154,.145,.154,dark);
  }
 }
 for(let i=1;i<count;i++)box(0,h-.044,d*(i/count-.5),w-.3,.05,.14,paint);
 for(let i=-3;i<=3;i++)box(i*.29,h/2,-d/2+.065,.15,h-.23,.07,paint);
 const doors=sides.map(side=>containerDoor(w,d,h,paint,side));
 for(const door of doors)group.add(door);
 function setDoorsOpen(opened){
  for(const door of doors)door.rotation.y=opened?door.userData.openAngle:0;
  colliders.splice(0,colliders.length,...containerColliders(opened,w,d));
 }
 setDoorsOpen(record.doorsOpen===true);
 return {setDoorsOpen,interior:()=>containerInterior({w,d,h,paint}),shelterHeight:h};
}
function rail({box,local,profile}){
 box(0,.09,0,3.66,.18,.61,0x96968c);
 local(0,0,0,0,Math.PI/2,0,()=>profile([
  [-.305,.18],[-.105,.48],[-.105,.82],[.105,.82],[.105,.48],[.305,.18]
 ],3.66,0,concrete));
 for(const s of sides)for(const x of [-1.48,1.48]){
  box(x,.66,s*.11,.32,.18,.02,dark);
  box(x,.66,s*.124,.26,.123,.015,yellow);
 }
 for(const x of [-.8,.8])box(x,.045,0,.27,.09,.615,dark);
}
function tower({box,beam,cylinder,local}){
 const corner=(i,j)=>{const r=1.52-i*.121;return [j%4<2?r:-r,i*2.1,j%4===0||j%4===3?r:-r];};
 for(let j=0;j<4;j++){
  const [x,,z]=corner(0,j);
  box(x,.18,z,.56,.36,.56,concrete);
  for(let i=0;i<10;i++){
   const c=i>=6&&i%2?red:light;
   beam(corner(i,j),corner(i+1,j),.118,c);
   beam(corner(i,j),corner(i,j+1),.067,metal);
   beam(corner(i,j),corner(i+1,j+1),.063,c);
   beam(corner(i,j+1),corner(i+1,j),.063,c);
  }
 }
 cylinder(0,21.45,0,.12,5,metal);
 cylinder(0,24,0,.13,.22,red);
 for(let i=0;i<3;i++)local(0,0,0,0,i*Math.PI*2/3,0,()=>{
  for(const y of [20.75,22.1]){
   box(0,y,.78,.09,.09,1.56,metal);box(0,y,1.5,1.8,.085,.1,metal);
  }
  for(const x of [-.75,0,.75]){
   box(x,21.45,1.63,.34,2.13,.22,light);
   box(x,20.35,1.63,.29,.1,.15,dark);
  }
  box(0,18.2,.8,.12,.16,1.6,metal);
  local(0,18.2,1.46,Math.PI/2,0,0,()=>cylinder(0,0,0,.45,.35,light,.55));
 });
 box(0,.87,1.24,1.1,1.74,.6,metal);
 for(let i=0;i<6;i++)box(0,1+i*.075,1.55,.8,.03,.03,dark);
}
function tank({box,beam,cylinder}){
 cylinder(0,2.5,0,1.95,5,light);
 cylinder(0,5.21,0,2,.42,metal,.34);
 for(const y of [.12,1.65,3.3,4.95])cylinder(0,y,0,1.985,.085,metal);
 cylinder(0,4.48,0,1.96,.33,red);
 cylinder(0,5.46,0,.37,.12,dark);
 for(const x of [-.26,.26])box(x,2.91,2.08,.05,5.82,.05,dark);
 for(let i=1;i<=18;i++)box(0,i*.29,2.08,.52,.035,.05,metal);
 for(let i=0;i<16;i++){
  const point=(j,y)=>[1.91*Math.cos(j*Math.PI/8),y,1.91*Math.sin(j*Math.PI/8)];
  beam(point(i,5),point(i,5.83),.042,dark);
  for(const y of [5.43,5.83])beam(point(i,y),point(i+1,y),.038,yellow);
 }
 box(1.08,.54,1.72,.19,.21,.77,dark);
 cylinder(1.08,.76,1.99,.04,.35,metal);
 cylinder(1.08,.94,1.99,.16,.044,red);
}
function barrel({box,cylinder},{paint,band,label}){
 cylinder(0,.445,0,.285,.88,paint);
 cylinder(0,.45,0,.288,.29,band);
 for(const y of [.02,.285,.61,.88])cylinder(0,y,0,.297,.035,dark);
 cylinder(.16,.91,0,.047,.025,metal);
 box(0,.45,.29,.13,.13,.01,label);
}
function skip({box,beam,local,profile}){
 const ochre=0xda831b;
 box(0,.095,0,2.28,.19,1.64,0x725132);
 for(const s of sides){
  profile([[-1.11,.09],[1.11,.09],[1.75,1.32],[-1.75,1.32]],.09,s*.81,ochre);
  beam([s*1.1,.08,0],[s*1.73,1.31,0],.1,ochre,1.65);
  box(0,1.32,s*.81,3.55,.115,.13,yellow);
  box(s*1.7,1.32,0,.15,.115,1.62,yellow);
  for(const x of [-.94,0,.94]){
   box(x,.67,s*.87,.08,1.21,.06,0xb86812);
   if(x)box(x,1,s*.94,.13,.13,.19,dark);
  }
  for(const x of [-1.32,1.32])local(x,1.05,s*.861,0,0,.55,()=>box(0,0,0,.16,.32,.02,light));
 }
}
function bin({box,cylinder,local},wheelie){
 const w=wheelie?.56:1.63,d=wheelie?.69:.88,h=wheelie?1:1.12;
 const paint=wheelie?0x364b42:0x357061;
 box(0,h/2+.06,0,w-.05,h-.12,d-.06,paint);
 for(const s of sides){
  for(const t of sides)box(s*(w/2-.04),h*.58,t*(d/2-.02),.055,h*.78,.045,paint);
  if(!wheelie)box(s*.82,.68,0,.11,.17,.67,dark);
  for(const t of wheelie?[-1]:sides)local(s*(w/2-.06),.105,t*(d/2-.1),0,0,Math.PI/2,()=>{
   cylinder(0,0,0,.105,.095,dark);cylinder(0,0,0,.052,.106,metal);
  });
 }
 if(wheelie)box(0,.07,.22,.41,.14,.06,paint);
 box(0,h-.05,0,w,.1,d,paint);
 const lid=wheelie?0x4c9650:dark;
 box(0,h+.041,0,w+.04,.09,d+.045,lid);
 for(let i=-2;i<=2;i++)box(i*w*.19,h+.1,0,.032,.035,d*.83,lid);
 box(0,h+.06,-d*.52,w*.91,.056,.074,dark);
 box(0,.72,d/2-.021,.28,.18,.023,light);
 box(0,.73,d/2-.007,.2,.038,.012,paint);
}
function crate({box,beam}){
 box(0,.4,0,.72,.72,.72,0x865532);
 for(let i=0;i<6;i++){
  const c=i%2?0xc49962:0xb78955,t=(i-2.5)*.118;
  box(t,.76,0,.113,.045,.72,c);
  for(const s of sides){
   box(t,.4,s*.36,.113,.7,.024,c);
   box(s*.36,.4,t,.024,.7,.113,c);
  }
 }
 for(const s of sides){
  for(const t of sides){
   box(0,.4+t*.35,s*.375,.8,.1,.052,0xe1b678);
   box(s*.375,.4+t*.35,0,.052,.1,.7,0xe1b678);
   box(t*.35,.4,s*.37,.09,.6,.053,0xd2a569);
  }
  beam([-.3,.1,s*.385],[.3,.7,s*.385],.085,0xdfb374,.03);
  beam([s*.385,.1,-.31],[s*.385,.7,.31],.03,0xdfb374,.085);
 }
}
function solar({box,beam,local}){
 for(const x of [-1.7,1.7]){
  for(const s of sides){
   const h=1.55-s*.51;
   box(x,h/2,s*1.1,.11,h,.11,metal);
   box(x,.09,s*1.1,.37,.18,.37,concrete);
  }
  beam([x,.2,1.1],[x,2.02,-1.1],.07,metal);
 }
 local(0,1.68,0,.436,0,0,()=>{
  for(const z of [-1.2,1.2])box(0,-.105,z,4.5,.12,.1,metal);
  for(let i=0;i<4;i++)for(const s of sides){
   const x=(i-1.5)*1.16,z=s*1.02;
   box(x,0,z,1.14,.085,2.01,light);
   box(x,.048,z,1.09,.018,1.95,0x142f55);
   for(let j=-2;j<=2;j++)box(x+j*.18,.06,z,.007,.006,1.94,0x7091ad);
   for(let j=-5;j<=5;j++)box(x,.06,z+j*.162,1.08,.006,.007,0x7091ad);
  }
 });
 box(-1.7,.94,.97,.45,.58,.24,light);
}
function turbine({box,cylinder},group){
 cylinder(0,9.9,0,.87,19.8,light,.44);
 cylinder(0,.18,0,1.18,.36,metal);
 box(0,1.42,.81,.78,2.12,.12,metal);
 const nacelle=assembly(),head=new T.Group();
 nacelle.box(0,20,-.36,1.65,1.48,3.5,light);
 nacelle.box(0,20.08,-.39,1.67,.19,3.48,0x34768e);
 nacelle.cylinder(0,20.87,-1.41,.105,.25,red);
 nacelle.local(0,20,1.6,Math.PI/2,0,0,()=>nacelle.cylinder(0,0,0,.55,.92,metal));
 const rotor=assembly();
 rotor.local(0,0,.22,Math.PI/2,0,0,()=>rotor.cylinder(0,0,0,.88,1.34,light,.19));
 for(let i=0;i<3;i++)rotor.local(0,0,0,0,0,i*Math.PI*2/3,()=>{
  rotor.profile([[-.18,.45],[-.54,2.2],[.24,9.42],[.45,9.42],[.32,2],[.18,.45]],.16,0,light);
  rotor.beam([.345,9.4,0],[.38,9.75,0],.2,red,.16);
 });
 const blades=rotor.mesh();blades.position.set(0,20,2.04);head.add(nacelle.mesh(),blades);group.add(head);
 return {head,blades};
}
const builders={
 'k-rail':rail,'cell-tower':tower,'fuel-tank':tank,
 barrel,skip,dumpster:a=>bin(a,false),'wheelie-bin':a=>bin(a,true),crate,'solar-array':solar
};
export function industrial(record){
 const spec=industrialSpec(record),{w,d,pad}=spec,group=new T.Group(),body=assembly();
 const result={group,w,d,colliders:[{x:0,z:0,w,d}]};
 if(record.kind==='wind-turbine'){
  const {head,blades}=turbine(body,group),direction=new T.Vector3(),rotation=new T.Quaternion();
  blades.rotation.z=record.seed%6;
  result.spin=(dt,wind)=>{
   const speed=Math.hypot(wind.windX,wind.windZ);
   if(speed>0){
    group.getWorldQuaternion(rotation).invert();
    direction.set(-wind.windX,0,-wind.windZ).applyQuaternion(rotation);
    head.rotation.y=Math.atan2(direction.x,direction.z);
   }
   blades.rotation.z=(blades.rotation.z+dt*Math.min(2,speed*.21))%(2*Math.PI);
  };
 }else if(record.kind==='iso-container')Object.assign(result,container(body,spec,group,record,result.colliders));
 else builders[record.kind](body,spec);
 group.add(body.mesh());
 if(pad){
  const slab=new T.Mesh(cube,baseMaterial);slab.scale.set(w,1,d);
  group.add(slab);result.foundation=slab;
 }
 return result;
}
