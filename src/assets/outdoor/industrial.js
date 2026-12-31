import {assembly} from '../shared/assembly.js';
import * as T from 'three';
import {doorMotion} from '../../world/doors.js';
import {containerColliders,industrialSpec} from '../../world/industrial.js';
import {skipJunk} from './skip-junk.js';

const dark=0x283138,metal=0x89969e,light=0xd7ddda,red=0xc43d26,yellow=0xf5ae20,concrete=0xb6b5a9;
const sides=[-1,1],cube=new T.BoxGeometry();
const baseMaterial=new T.MeshLambertMaterial({color:0x999b93});
function containerDoor(w,d,h,paint,side){
 const door=assembly('paint'),center=-side*w/4,trim=new T.Color(paint).multiplyScalar(.64).getHex();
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
 const interior=assembly('timber'),trim=new T.Color(paint).multiplyScalar(.64).getHex();
 const boards=Math.ceil((w-.2)/.13),boardWidth=(w-.2)/boards;
 for(let i=0;i<boards;i++){
  const x=-(w-.2)/2+(i+.5)*boardWidth;
  interior.box(x,.13,0,boardWidth-.012,.035,d-.18,i%2?0x806c4f:0x927c5d);
 }
 for(const side of sides)for(let i=1;i<Math.ceil(d/.32);i++){
  const z=-d/2+i*.32;
  interior.box(side*(w/2-.19),h/2,z,.05,h-.25,.045,trim);
 }
 interior.box(0,h/2,-d/2+.16,w-.21,h-.18,.05,paint);
 interior.box(0,h-.12,0,w-.2,.05,d-.2,trim);
 const group=new T.Group(),mesh=interior.mesh();
 mesh.receiveShadow=true;group.add(mesh);
 return group;
}
function container({box},{w,d,h,paint},group,record,colliders){
 const trim=new T.Color(paint).multiplyScalar(.64).getHex();
 // Only the corner castings reach the full outside footprint. Recess the
 // posts, ribs and sheet in turn so they never share an exposed plane.
 const corner=.17,post=.14;
 for(const side of sides)box(side*(w/2-.085),h/2,0,.07,h-.16,d-.26,paint);
 const deckWidth=w-2*(corner+.01);
 box(0,.05,0,deckWidth,.1,d-.18,paint);
 box(0,h-.05,0,deckWidth,.1,d-.18,paint);
 box(0,h/2,-d/2+.095,w-.22,h-.15,.09,paint);
 const count=Math.round(d/.29);
 for(const s of sides){
  for(let i=1;i<count;i++)box(s*(w/2-.045),h/2,d*(i/count-.5),.04,h-.26,.13,paint);
  for(const y of [.085,h-.085])box(s*(w/2-.11),y,0,.18,.15,d-.16,trim);
  for(const t of sides){
   const x=s*(w-corner)/2,z=t*(d-corner)/2;
   box(x,h/2,z,post,h-.27,post,trim);
   for(const y of [.075,h-.075])box(x,y,z,corner,.15,corner,dark);
  }
 }
 for(let i=-3;i<=3;i++)box(i*.29,h/2,-d/2+.045,.15,h-.23,.04,paint);
 const doors=sides.map(side=>containerDoor(w,d,h,paint,side));
 for(const door of doors)group.add(door);
 let visible;
 const motion=doorMotion(record.doorsOpen===true,1.15,fraction=>{
  visible=fraction>0;
  for(const door of doors)door.rotation.y=door.userData.openAngle*fraction;
 },clear=>colliders.splice(0,colliders.length,...containerColliders(clear,w,d)));
 return {...motion,showContainerInterior:()=>visible,interior:()=>containerInterior({w,d,h,paint}),shelterHeight:h};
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
function skip(parts,{paint,filled,seed}){
 const {box,beam,local,profile}=parts;
 const trim=new T.Color(paint).multiplyScalar(.78).getHex();
 box(0,.095,0,2.28,.19,1.64,0x725132);
 for(const s of sides){
  profile([[-1.11,.09],[1.11,.09],[1.75,1.32],[-1.75,1.32]],.09,s*.81,paint);
  beam([s*1.1,.08,0],[s*1.73,1.31,0],.1,paint,1.65);
  box(0,1.32,s*.81,3.55,.115,.13,paint);
  box(s*1.7,1.32,0,.15,.115,1.62,paint);
  for(const x of [-.94,0,.94]){
   box(x,.67,s*.87,.08,1.21,.06,trim);
   if(x)box(x,1,s*.94,.13,.13,.19,dark);
  }
  for(const x of [-1.32,1.32])local(x,1.05,s*.861,0,0,.55,()=>box(0,0,0,.16,.32,.02,light));
 }
 if(filled)skipJunk(parts,seed);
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
 if(!wheelie){
  for(const s of sides){
   for(const x of [-.62,-.42,.42,.62])box(x,.585,s*(d/2-.022),.036,.74,.032,0x417d70);
   box(0,.18,s*(d/2-.022),1.49,.05,.036,0x264f48);
   box(s*.635,.91,d/2+.002,.13,.08,.012,0xe3b34e);
  }
 }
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
 const blades=turbineRotor();
 blades.position.set(0,20,2.04);head.add(nacelle.mesh(),blades);group.add(head);
 return {head,blades};
}
function turbineRotor(distant=false){
 const rotor=assembly();
 if(distant)rotor.box(0,0,.22,1.2,1.2,1.3,light);
 else rotor.local(0,0,.22,Math.PI/2,0,0,()=>rotor.cylinder(0,0,0,.88,1.34,light,.19));
 for(let i=0;i<3;i++)rotor.local(0,0,0,0,0,i*Math.PI*2/3,()=>{
  rotor.profile([[-.18,.45],[-.54,2.2],[.24,9.42],[.45,9.42],[.32,2],[.18,.45]],.16,0,light);
  rotor.beam([.345,9.4,0],[.38,9.75,0],.2,red,.16);
 });
 return rotor.mesh();
}

// At range the tower and nacelle can turn as one. Keep the blade profile
// and hub position identical to the close model.
export function turbineProxyGeometry(){
 const body=assembly();
 body.box(0,20,-.36,1.65,1.48,3.5,light);
 body.part(new T.CylinderGeometry(.44,.87,19.8,6),0,9.9,0,1,1,1,light);
 return {tower:body.mesh().geometry,blades:turbineRotor(true).geometry};
}
// Each prop uses one batched mesh. Local +Z is the public or working face.
const yard={
 'traffic-cone'({box,cylinder,part}){
  const orange=0xff510b;
  box(0,.026,0,.44,.052,.44,0x242628);
  cylinder(0,.063,0,.183,.022,orange,.17);
  // Continue the taper across the reflective sleeve without internal caps.
  const radius=y=>.17-(y-.074)*.2;
  for(const [bottom,top,colour] of [[.074,.31,orange],[.31,.53,0xf8f8ee],[.53,.75,orange]]){
   part(new T.CylinderGeometry(radius(top),radius(bottom),top-bottom,24,1,true),
    0,(top+bottom)/2,0,1,1,1,colour);
  }
  cylinder(0,.745,0,.036,.01,orange);
  cylinder(0,.75,0,.024,.001,dark);
 },
 bollard({cylinder},{seed}){
  cylinder(0,.045,0,.14,.09,dark);cylinder(0,.52,0,.092,1,yellow);
  for(const y of [.42,.76])cylinder(0,y,0,.094,.135,dark);
  cylinder(0,.95,0,.095,.06,light);
  cylinder(0,1.027,0,.091,.026,yellow,.067);
  if(seed%2)for(const y of [.21,.58])cylinder(0,y,0,.094,.028,light);
  for(const s of sides)for(const t of sides)cylinder(s*.08,.097,t*.08,.014,.019,metal);
 },
 'wheel-stop'({box,cylinder},{seed}){
  box(0,.065,0,1.65,.13,.18,dark);
  const count=seed%2?4:3;
  for(let i=0;i<count;i++)box((i-(count-1)/2)*1.6/count,.072,0,.21,.13,.184,yellow);
  for(const x of [-.76,.76])cylinder(x,.133,0,.024,.012,metal);
 },
 'bike-rack'({box,beam},{seed}){
  for(const s of sides)box(0,.04,s*.36,2.4,.08,.08,metal);
  const count=4+(seed>>>0)%3;
  for(let i=0;i<count;i++){
   const x=(i/(count-1)-.5)*2.16;
   for(const s of sides){
    beam([x,0,s*.36],[x,.72,s*.28],.045,light);
    box(x,.089,s*.354,.087,.044,.078,dark);
   }
   box(x,.72,0,.045,.045,.6,light);
  }
 },
 'tool-chest'({box,cylinder,local},{seed}){
  box(0,.52,0,1.06,.78,.55,red);box(0,.94,0,1.1,.07,.58,dark);
  const rows=4+(seed>>>0)%3,step=.69/rows;
  for(let i=0;i<rows;i++){
   const y=.18+step*(i+.5);
   box(0,y,.277,1,step-.008,.018,0xa33123);
   box(0,y+step*.22,.293,.91,.022,.021,light);
   box(.39,y-step*.14,.29,.117,.029,.01,dark);
  }
  for(const s of sides)for(const t of sides){
   box(s*.44,.135,t*.2,.037,.076,.092,metal);
   local(s*.44,.065,t*.2,0,0,Math.PI/2,()=>{
    cylinder(0,0,0,.065,.05,dark);cylinder(0,0,0,.031,.055,metal);
   });
  }
 },
 'utility-cabinet'({box},{seed}){
  box(0,.12,0,1.25,.24,.65,concrete);box(0,.94,0,1.2,1.45,.59,0x485c51);
  for(const s of sides){
   box(s*.29,.95,.3,.56,1.32,.03,0x607266);
   for(let i=0;i<5;i++)box(s*.29,1.25+i*.05,.32,.4,.021,.014,dark);
   box(s*.09,.94,.32,.03,.16,.02,light);
   for(const y of [.47,1.46])box(s*.559,y,.319,.031,.117,.027,metal);
   if(seed%2===0)for(let i=0;i<4;i++)box(s*.29,.4+i*.044,.321,.398,.016,.014,dark);
   box(s*.31,1.04,.322,.17,.099,.008,yellow);
   box(s*.31,1.04,.328,.111,.019,.006,dark);
  }
 },
 transformer({box,cylinder}){
  box(0,.1,0,2.2,.2,1.65,concrete);box(0,.88,0,1.85,1.36,1.12,0x526568);
  for(const s of sides)for(let i=-8;i<=8;i++)box(i*.1,.86,s*.65,.048,1.13,.26,metal);
  box(0,1.59,0,2,.09,1.32,dark);
  for(const x of [-.65,0,.65]){
   cylinder(x,1.87,0,.06,.49,metal);
   for(let j=0;j<4;j++)cylinder(x,1.71+j*.09,0,.115,.045,0x724637);
  }
 },
 'warning-sign'({box,beam}){
  box(0,.8,0,.065,1.6,.065,metal);box(0,1.48,.04,.58,.62,.04,dark);
  box(0,1.48,.065,.52,.56,.018,yellow);
  beam([.07,1.69,.08],[-.08,1.47,.08],.05,dark);
  box(0,1.48,.08,.19,.05,.05,dark);beam([.08,1.49,.08],[-.06,1.27,.08],.05,dark);
 },
 'security-panel'({box}){
  for(const s of sides)box(s*1.21,1,0,.08,2,.1,0x354a40);
  for(const y of [.22,1.78])box(0,y,0,2.43,.055,.055,0x354a40);
  for(let i=-11;i<=11;i++)box(i*.1,1,0,.025,1.95,.025,metal);
 },
 'entry-steps'({box,beam}){
  for(let i=0;i<4;i++)box(0,.08*(i+1),.5625-i*.375,1.9,.16*(i+1),.375,concrete);
  for(const s of sides){
   for(const t of sides)box(s*.87,.85-t*.24,t*.56,.045,.94,.045,metal);
   beam([s*.87,1.56,-.56],[s*.87,1.08,.56],.055,yellow);
  }
 },
 'entry-sign'({box,beam}){
  for(const s of sides)box(s*.55,.77,0,.06,1.54,.06,metal);
  box(0,1.5,0,1.35,.46,.08,0x245478);box(0,1.5,.05,.91,.064,.02,light);
  for(const s of sides)beam([.48,1.5,.05],[.26,1.5+s*.15,.05],.06,light);
 },
 'storage-rack'({box,beam}){
  for(const s of sides){
   for(const t of sides)box(s*1.45,1.35,t*.54,.09,2.7,.1,0x305476);
   beam([s*1.45,.2,-.54],[s*1.45,2.55,.54],.045,metal);
  }
  for(const y of [.18,1.31,2.44]){
   box(0,y,0,3,.08,1.19,0xa68255);
   for(const s of sides)box(0,y-.04,s*.56,3,.13,.08,0xd16c24);
  }
 },
 'timber-stack'({box}){
  for(let i=0;i<6;i++)for(let j=-2;j<=2;j++)box(0,.07+i*.14,j*.22,3.6,.133,.213,(i+j)%2?0xbf945b:0xd5ae78);
  for(const s of sides)box(s*1.18,.42,0,.048,.854,1.1,0x285857);
 },
 'pipe-stack'({local,cylinder,box}){
  for(const s of sides)box(s*1.1,.06,0,.16,.12,1.2,0x996c43);
  for(let i=0;i<3;i++)for(let j=0;j<4-i;j++){
   local(0,.27+i*.26,(j-1.5+i*.5)*.3,0,0,Math.PI/2,()=>{
    cylinder(0,0,0,.15,3.39,metal);cylinder(0,0,0,.126,3.4,dark);
   });
  }
 },
 'covered-load'({box,beam}){
  box(0,.08,0,1.6,.16,1.2,0x92734e);box(0,.65,0,1.55,1,1.15,0x30687b);
  for(const s of sides){
   box(s*.52,.66,0,.045,1.02,1.17,0xbba46a);
   beam([-.74,.23,s*.58],[.74,1.06,s*.58],.019,light);
  }
 }
};
const builders={
 ...yard,
 'k-rail':rail,'cell-tower':tower,'fuel-tank':tank,
 barrel,skip,dumpster:a=>bin(a,false),'wheelie-bin':a=>bin(a,true),crate,'solar-array':solar
};
export function industrial(record){
 const spec=industrialSpec(record),{w,d,pad}=spec,group=new T.Group();
 const finish=['timber-stack','crate','pallet'].includes(record.kind)?'timber':
  ['k-rail','wheel-stop'].includes(record.kind)?'concrete':'paint';
 const body=assembly(finish);
 spec.seed=record.seed??1;
 const result={group,w,d,colliders:[{x:0,z:0,w,d}]};
 if(record.kind==='wind-turbine'){
  const {head,blades}=turbine(body,group);
  result.rotor={head,blades};
  blades.rotation.z=spec.seed%6;
  result.spin=(yaw,phase)=>{
   // Wind direction is in world space. The tower can also rotate in the editor.
   head.rotation.y=yaw==null?0:yaw-group.rotation.y;
   blades.rotation.z=spec.seed%6+phase;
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
