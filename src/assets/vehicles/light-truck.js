import * as T from 'three';
import {batch} from './vehicle-mesh.js';
import {defaultLightTruckColour,lightTruckBody} from '../../world/light-truck.js';

const dark=0x20272a,trim=0x3c4447,metal=0xa9b1b1,glassColour=0x293d48;
const windows=new T.MeshPhongMaterial({color:glassColour,specular:0x849ca8,shininess:30,side:T.DoubleSide});
const clear=new T.MeshPhongMaterial({color:0xc2dce4,transparent:true,opacity:.08,depthWrite:false,side:T.DoubleSide});
const wheelGeometry=new T.CylinderGeometry(.37,.37,.24,24);
const hubGeometry=new T.CylinderGeometry(.2,.2,.255,24);
const rubber=new T.MeshLambertMaterial({color:0x202426});
const wheelMetal=new T.MeshLambertMaterial({color:0x899192});
const steeringGeometry=new T.TorusGeometry(.18,.022,8,24);
const steeringMaterial=new T.MeshLambertMaterial({color:dark});
const archGeometry=new T.TorusGeometry(.425,.025,8,24,Math.PI);
const wheelDetails=new Map();

function wheelDetail(side){
 if(wheelDetails.has(side))return wheelDetails.get(side).clone();
 const detail=batch();
 for(let i=0;i<5;i++){
  const angle=i*Math.PI*2/5;
  detail.disc(side*.14,Math.cos(angle)*.12,Math.sin(angle)*.12,.025,.025,dark,'x');
 }
 detail.disc(side*.145,0,0,.065,.028,trim,'x');
 const mesh=detail.mesh();wheelDetails.set(side,mesh);
 return mesh.clone();
}

function cab(body,detail,panes,heads,tails,paint){
 const zs=new Set([-.36,.4,1.2,2.42,2.75,3.02]);
 for(let i=0;i<=24;i++)zs.add(1.88+.43*Math.cos(Math.PI*i/24));
 const rows=[...zs].sort((a,b)=>a-b).map(z=>{
  const taper=Math.max(0,(z-2.42)/.6),distance=Math.abs(z-1.88);
  return {z,w:.99-.1*taper,top:.99-.11*taper,
   bottom:distance<.43?.37+Math.sqrt(.43**2-distance**2):.28};
 });
 for(const side of [-1,1])body.strip(rows.map(p=>[
  [side*p.w,p.bottom,p.z],[side*p.w,p.top,p.z]
 ]),paint);
 body.strip(rows.map(p=>[[-p.w,p.top,p.z],[p.w,p.top,p.z]]),paint);
 body.quad([-.89,.28,3.02],[.89,.28,3.02],[.89,.88,3.02],[-.89,.88,3.02],paint);
 body.strip([
  [[-.98,.99,2.3],[-.89,.88,3.02]],
  [[-.98,1.14,2.04],[-.89,.99,2.71]],
  [[.98,1.14,2.04],[.89,.99,2.71]],
  [[.98,.99,2.3],[.89,.88,3.02]]
 ],paint);
 body.box(0,2.3,.57,1.78,.12,1.48,paint);
 body.box(0,1.19,-.13,1.91,.32,.14,paint);
 body.box(0,2.23,-.13,1.78,.19,.14,paint);
 for(const side of [-1,1]){
  body.beam([side*.94,1.09,-.08],[side*.88,2.3,-.08],.12,paint);
  body.beam([side*.94,1.11,2.08],[side*.88,2.3,1.29],.12,paint);
  body.beam([side*.95,1.09,.58],[side*.88,2.3,.58],.065,paint);
  panes.quad([side*.944,1.17,-.01],[side*.89,2.21,-.01],
   [side*.89,2.21,.52],[side*.944,1.17,.52],glassColour);
  panes.quad([side*.944,1.17,.64],[side*.89,2.21,.64],
   [side*.89,2.21,1.22],[side*.944,1.17,1.98],glassColour);
  detail.box(side*.99,.88,.53,.026,.025,1.18,dark);
  detail.box(side*.994,.79,-.08,.025,.62,.025,dark);
  detail.box(side*.994,.95,.04,.035,.045,.23,dark);
  detail.box(side*1.08,1.14,1.67,.24,.18,.22,dark);
  detail.box(side*.99,.42,.48,.05,.12,1.18,trim);
 }
 panes.quad([-.88,1.19,2.095],[.88,1.19,2.095],
  [.81,2.22,1.29],[-.81,2.22,1.29],glassColour);
 panes.quad([-.67,1.36,-.205],[.67,1.36,-.205],
  [.67,2.1,-.205],[-.67,2.1,-.205],glassColour);
 detail.box(0,.47,3.025,1.72,.23,.18,dark);
 detail.quad([-.62,.56,3.13],[.62,.56,3.13],[.48,.88,3.13],[-.48,.88,3.13],dark);
 for(const [y,w] of [[.61,1.17],[.68,1.1],[.75,1.03],[.82,.96]])
  detail.box(0,y,3.145,w,.024,.02,metal);
 detail.box(0,.33,3.05,1.7,.1,.18,trim);
 for(const x of [-.68,.68]){
  const side=Math.sign(x);
  heads.quad([side*.5,.81,3.08],[side*.87,.77,3.045],[side*.88,1.02,3.01],[side*.52,.96,3.07],0xffe6aa);
  detail.box(x,.94,3.085,.12,.055,.025,0xe68c25);
  tails.box(x,.61,-3.04,.22,.25,.07,0xbc2822);
 }
 detail.beam([-.7,1.2,2.12],[-.03,1.22,2.13],.025,dark);
 detail.beam([.08,1.2,2.12],[.72,1.22,2.13],.025,dark);
 for(const x of [-.43,.43])detail.box(x,1.04,2.46,.3,.025,.26,trim);
}

function cargo(body,detail,panes,style,paint){
 detail.box(0,.51,-1.62,1.85,.22,2.95,dark);
 if(style==='flatbed'){
  detail.box(0,.79,-1.62,2.08,.16,2.94,metal);
  for(const x of [-1.01,1.01]){
   detail.box(x,.99,-1.62,.08,.35,2.94,metal);
   for(const z of [-2.9,-1.65,-.35])detail.box(x,1.03,z,.1,.4,.08,trim);
  }
  detail.box(0,.99,-3.05,2.08,.35,.08,metal);
  detail.box(0,1.35,-.18,2.08,1.14,.08,trim);
  for(const x of [-.7,-.35,0,.35,.7])detail.box(x,1.36,-.225,.035,1.02,.04,metal);
  return;
 }
 const box=style==='box',height=box?2.16:1.75,top=box?2.98:2.55;
 const bottom=top-height,centre=bottom+height/2,w=box?2.12:1.98;
 body.box(0,centre,-1.63,w,height,2.84,paint);
 for(const side of [-1,1]){
  const x=side*(w/2+.012);
  detail.box(x,centre,-1.63,.025,.035,2.73,box?metal:trim);
  detail.box(x,bottom+.04,-1.63,.035,.06,2.84,trim);
  if(box){
   for(const z of [-3.02,-.24])detail.box(x,centre,z,.035,height,.05,metal);
  }else{
   detail.box(x,centre,-1.28,.025,height-.15,.025,trim);
   detail.box(x,bottom+.39,-1.15,.035,.045,.27,dark);
   detail.box(x,top-.12,-1.62,.025,.035,2.5,trim);
  }
 }
 detail.box(0,centre,-3.065,.04,height-.1,.035,trim);
 for(const x of [-w*.42,w*.42]){
  detail.box(x,centre,-3.065,.045,height-.12,.04,metal);
  for(const y of [bottom+.32,top-.3])detail.box(x,y,-3.09,.13,.06,.035,metal);
 }
 if(!box)for(const x of [-.47,.47])
  panes.quad([x-.31,1.65,-3.09],[x+.31,1.65,-3.09],
   [x+.31,2.25,-3.09],[x-.31,2.25,-3.09],glassColour);
}

export function lightTruck(seed,colour=defaultLightTruckColour){
 const style=lightTruckBody(seed),paint=Number.parseInt(colour.slice(1),16);
 const group=new T.Group(),body=batch(),detail=batch(),panes=batch(),heads=batch(),tails=batch();
 cab(body,detail,panes,heads,tails,paint);
 cargo(body,detail,panes,style,paint);
 const shell=body.mesh(),parts=detail.mesh(),glass=panes.mesh(windows),head=heads.mesh(),tail=tails.mesh();
 glass.userData.noShadow=true;
 group.add(shell,parts,glass,head,tail);
 group.userData.owned=[shell.geometry,parts.geometry,glass.geometry,head.geometry,tail.geometry];
 group.userData.bodyStyle=style;
 group.userData.lamps={heads:[head],tails:[tail],x:.68,y:.91,z:3.08};
 const front=[];
 for(const side of [-1,1])for(const z of [-1.93,1.88]){
  const wheel=new T.Group(),tire=new T.Mesh(wheelGeometry,rubber),hub=new T.Mesh(hubGeometry,wheelMetal);
  wheel.position.set(side*.94,.37,z);tire.rotation.z=hub.rotation.z=Math.PI/2;
  hub.position.x=side*.015;wheel.add(tire,hub,wheelDetail(side));group.add(wheel);
  if(z>0){
   const arch=new T.Mesh(archGeometry,steeringMaterial);
   arch.position.set(side*.996,.37,z);arch.rotation.y=Math.PI/2;group.add(arch);
  }
  if(z>0)front.push(wheel);
 }
 const cockpit=new T.Group(),inside=batch();
 inside.box(0,1.15,1.26,1.65,.18,.4,dark);
 for(const x of [-.43,.43]){
  inside.box(x,.94,.13,.55,.13,.56,trim);
  inside.box(x,1.25,-.11,.55,.65,.12,trim);
 }
 const cabin=inside.mesh();cockpit.add(cabin);group.userData.owned.push(cabin.geometry);group.add(cockpit);
 const steering=new T.Group();steering.position.set(.43,1.42,1.05);steering.rotation.x=-.3;
 steering.add(new T.Mesh(steeringGeometry,steeringMaterial));cockpit.add(steering);
 return {
  group,
  driver:{
   seat:new T.Vector3(.43,1.62,.36),wheelbase:3.81,
   setOccupied(active){glass.material=active?clear:windows;},
   setSteering(angle){steering.rotation.z=-angle*3;for(const wheel of front)wheel.rotation.y=angle;}
  },
  colliders:[{x:0,z:0,w:2.5,d:6.32}]
 };
}
