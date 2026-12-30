import {serviceSite} from './buildings/service-site.js';
import {isServiceSite} from '../world/service-sites.js';
import {batch} from './vehicles/vehicle-mesh.js';
import {wheelMotion} from './vehicles/wheel-motion.js';
import {tinted} from '../rendering/tinted.js';
import {hatchback} from './vehicles/hatchback.js';
import {roadster} from './vehicles/roadster.js';
import {saloon} from './vehicles/saloon.js';
import {positionLocal,normalView,positionViewDirection,materialOpacity,smoothstep} from 'three/tsl';
import {f40} from './vehicles/f40.js';
import {forklift} from './vehicles/forklift.js';
import {lightTruck} from './vehicles/light-truck.js';
import {jeep} from './vehicles/jeep.js';
import {van} from './vehicles/van.js';
import {vanSeedColour} from '../world/van.js';
import * as T from 'three';import {rng} from '../world/world.js';
import {plannedCommercial} from './buildings/commercial.js';
import {gardenStructure} from './outdoor/garden-structures.js';
import {fitDoors} from './buildings/doors.js';
import {garage} from './buildings/garage.js';
import {gardenShed} from './buildings/garden-shed.js';
import {greenhouse} from './buildings/greenhouse.js';
import {isCommercialPlan} from '../world/commercial-plans.js';
import {cruiser} from './vehicles/cruiser.js';
import {harbour12} from './vehicles/harbour12.js';
import {airbus} from './vehicles/airbus.js';
import {cessna} from './vehicles/aircraft.js';
import {house} from './buildings/house.js';
import {tree} from './outdoor/trees.js';
import {person} from './people/person.js';
import {industrial} from './outdoor/industrial.js';
import {golfItems} from '../world/golf.js';
import {golfItem} from './outdoor/golf.js';
import {football} from './outdoor/football.js';
import {isIndustrial} from '../world/industrial.js';
import {isInteriorItem,isRug} from '../world/interior-items.js';
import {interiorItem,customInteriorItem} from './indoor/interior-items.js';
export {house,tree};
const mats=new Map();export function material(c){if(!mats.has(c))mats.set(c,new T.MeshLambertMaterial({color:c}));return mats.get(c);}
export const sharedBox=new T.BoxGeometry(1,1,1);
function box(g,x,y,z,w,h,d,c){let m=new T.Mesh(sharedBox,material(c));m.position.set(x,y,z);m.scale.set(w,h,d);g.add(m);return m;}
function mesh(g,geo,c,x,y,z){let m=new T.Mesh(geo,material(c));m.position.set(x,y,z);g.add(m);return m;}
// A faceted shell built from transverse sections. Unlike a scaled box this gives
// vehicles a readable bonnet, shoulder line, tapered ends and sloping glass while
// remaining cheap enough to generate for traffic.
function sectionShell(sections){
 let positions=[],indices=[];
 for(let s of sections)positions.push(-s.lower,s.bottom,s.z,s.lower,s.bottom,s.z,-s.upper,s.top,s.z,s.upper,s.top,s.z);
 let quad=(a,b,c,d)=>indices.push(a,b,d,a,d,c);
 for(let i=0;i<sections.length-1;i++){
  let a=i*4,b=a+4;quad(a,b,a+2,b+2);quad(a+1,a+3,b+1,b+3);quad(a+2,b+2,a+3,b+3);quad(a,b,a+1,b+1);
 }
 quad(0,2,1,3);let e=(sections.length-1)*4;quad(e,e+1,e+2,e+3);
 let geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
}
function shell(g,sections,c){let geometry=sectionShell(sections),m=mesh(g,geometry,c,0,0,0);(g.userData.owned??=[]).push(geometry);return m;}
const leaf=new T.IcosahedronGeometry(1,0),wheel=new T.CylinderGeometry(.34,.34,.23,12);
const wheelArch=new T.TorusGeometry(.4,.055,6,12,Math.PI);
const steeringRing=new T.TorusGeometry(.14,.02,6,20);
const drivingGlass=new T.MeshPhongMaterial({color:0xb6d5de,transparent:true,opacity:.12,depthWrite:false,shininess:80});
const lampHead=new T.MeshLambertMaterial({color:0xb8b8a8,emissive:0xffd78a,emissiveIntensity:0}),beamGeometry=new T.CylinderGeometry(.03,3.8,3.85,20,1,true);
const beamMaterial=new T.MeshBasicNodeMaterial({
 color:0xffdfa6,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending
});
const beamEdge=normalView.dot(positionViewDirection).abs().pow(.7);
beamMaterial.opacityNode=materialOpacity.mul(beamEdge).mul(smoothstep(-1.925,-1.232,positionLocal.y));
export function setStreetlightBrightness(value){lampHead.emissiveIntensity=value*1.5;beamMaterial.opacity=.055*value;}
const vehiclePaint=[0x487e92,0xb55242,0xddd1af,0x536157,0x263e50,0xc3c5bf,0x9b784b];
function legacyVehicle(kind,seed){
 let r=rng(seed),g=new T.Group(),paint=vehiclePaint[Math.floor(r()*vehiclePaint.length)],glass=0x304b56,trim=0x303638,chrome=0xb3b6b1;
 let spec={
  saloon:{w:1.86,l:4.45,roof:1.62,roofL:1.95,roofZ:-.05,ground:.35},
  hatchback:{w:1.82,l:4.1,roof:1.65,roofL:2.05,roofZ:-.22,ground:.35},
  'sports-car':{w:1.94,l:4.25,roof:1.34,roofL:1.62,roofZ:-.02,ground:.3},
  van:{w:2.02,l:5.25,roof:2.38,roofL:2.25,roofZ:-.55,ground:.38},
  '4x4-truck':{w:2.08,l:4.85,roof:2.05,roofL:2.1,roofZ:-.2,ground:.52},
  lorry:{w:2.5,l:6.7,roof:3.1,roofL:4.15,roofZ:-.75,ground:.46}
 }[kind];
 if(!spec)throw Error(`Unknown vehicle type: ${kind}`);
 let {w,l,roof,roofL,roofZ,ground}=spec,front=l/2-.22,rear=-l/2+.22,commercial=kind==='van',lorry=kind==='lorry',offroad=kind==='4x4-truck',sport=kind==='sports-car';
 let shoulder=ground+(sport?.54:offroad?.72:.64),bodyBottom=ground+.08,half=w/2;
 shell(g,[
  {z:-l/2,bottom:bodyBottom+.08,top:shoulder-.12,lower:half*.72,upper:half*.68},
  {z:rear-.2,bottom:bodyBottom,top:shoulder,lower:half*.91,upper:half*.94},
  {z:-l*.18,bottom:bodyBottom,top:shoulder+.09,lower:half,upper:half*.98},
  {z:l*.22,bottom:bodyBottom,top:shoulder+.08,lower:half,upper:half*.97},
  {z:front-.18,bottom:bodyBottom,top:shoulder-.04,lower:half*.94,upper:half*.89},
  {z:l/2,bottom:bodyBottom+.1,top:shoulder-.18,lower:half*.76,upper:half*.69}
 ],paint);
 box(g,0,ground+.68,front-.62,w*.91,.14,1.04,paint);
 box(g,0,ground+.66,rear+.54,w*.87,.14,.95,paint);
 if(commercial){
  box(g,0,ground+1.05,-.36,w*.96,1.25,2.7,paint);
  box(g,0,ground+1.9,-.36,w*.93,.12,2.58,paint);
  box(g,0,ground+1.35,rear-.025,w*.7,.78,.045,glass);
  box(g,0,ground+.83,rear-.04,w*.78,.045,.055,trim);
  for(let x of [-.49,.49])box(g,x,ground+1.47,rear-.055,.035,.68,.05,trim);
  for(let side of [-1,1]){
   box(g,side*(w/2+.012),ground+1.3,-.48,.025,.78,1.3,glass);
   box(g,side*(w/2+.016),ground+.89,-.48,.035,.035,1.4,trim);
   box(g,side*(w/2+.04),ground+1.42,.78,.18,.12,.32,glass);
   box(g,side*(w/2+.045),ground+.73,-.5,.04,.055,1.5,trim);
   box(g,side*(w/2+.012),ground+1.46,1.17,.025,.52,.62,glass);
   box(g,side*(w/2+.05),ground+1.52,1.42,.18,.13,.28,glass);
  }
  let windshield=box(g,0,ground+1.48,front-.55,w*.76,.66,.055,glass);
  windshield.rotation.x=-.24;
  box(g,0,ground+.91,front-.11,w*.82,.12,.2,trim);
 }else if(lorry){
  let cargoLength=roofL,cargoZ=rear+cargoLength/2,cabZ=front-1.05;
  box(g,0,ground+1.85,cargoZ,w*.96,2.25,cargoLength,paint);
  box(g,0,ground+3.02,cargoZ,w*.98,.12,cargoLength+.08,trim);
  box(g,0,ground+1.8,rear-.025,w*.88,2.0,.055,0x596568);
  box(g,0,ground+1.8,rear-.065,.045,2.0,.055,chrome);
  for(let side of [-1,1]){
   box(g,side*(w/2+.015),ground+1.82,cargoZ,.035,.08,cargoLength-.2,trim);
   for(let y of [ground+1.1,ground+2.5])box(g,side*(w/2+.025),y,cargoZ,.04,.045,cargoLength-.18,chrome);
   box(g,side*(w*.44+.015),ground+1.9,cabZ,.035,.64,.78,glass);
   box(g,side*(w*.44+.035),ground+1.9,cabZ+.24,.055,.07,.07,chrome);
   box(g,side*(w/2+.12),ground+1.95,front-.48,.22,.11,.3,glass);
   box(g,side*(w/2+.05),ground+.61,cabZ-.06,.1,.12,1.3,trim);
  }
  box(g,0,ground+1.45,cabZ,w*.88,1.35,1.65,paint);
  box(g,0,ground+2.18,cabZ,w*.8,.12,1.42,paint);
  let windshield=box(g,0,ground+1.92,front-.34,w*.72,.68,.055,glass);
  windshield.rotation.x=-.18;
  box(g,0,ground+.93,front-.16,w*.84,.13,.25,trim);
 }else{
  let cabinBase=ground+.75,glassBottom=shoulder+.035,cabinFront=roofZ+roofL*.52,cabinRear=roofZ-roofL*.52,roofHalf=w*(sport?.31:.36);
  // The cabin is bodywork first, with separate glazing below. This leaves solid
  // A/B/C pillars instead of reading as one oversized dark glass block.
  shell(g,[
   {z:cabinRear,bottom:glassBottom,top:glassBottom+.04,lower:w*.34,upper:w*.31},
   {z:roofZ-roofL*.31,bottom:glassBottom,top:ground+roof-.03,lower:w*.4,upper:roofHalf},
   {z:roofZ+roofL*.28,bottom:glassBottom,top:ground+roof-.03,lower:w*.4,upper:roofHalf},
   {z:cabinFront,bottom:glassBottom,top:glassBottom+.04,lower:w*.34,upper:w*.3}
  ],paint);
  let roofMesh=box(g,0,ground+roof,roofZ,w*.76,.13,roofL*.77,paint);
  if(sport)roofMesh.rotation.x=.025;
  for(let side of [-1,1]){
   let x=side*(w*.414);
   box(g,x,ground+roof*.72,roofZ,.045,.07,roofL*.88,paint);
   let frontWindow=box(g,x,cabinBase+roof*.37,roofZ+roofL*.2,.04,roof*.38,roofL*.32,glass);
   let rearWindow=box(g,x,cabinBase+roof*.35,roofZ-roofL*.22,.04,roof*.34,roofL*.25,glass);
   frontWindow.rotation.z=side*.035;rearWindow.rotation.z=side*.035;
   for(let z of [-.62,.55])box(g,x+side*.012,ground+.75,z,.035,.045,.1,chrome);
   box(g,side*(w*.5+.09),ground+roof*.55,roofZ+roofL*.25,.2,.1,.25,glass);
  }
  let windshield=box(g,0,cabinBase+roof*.38,roofZ+roofL*.48,w*.68,roof*.42,.055,glass);
  windshield.rotation.x=-.38;
  let backlight=box(g,0,cabinBase+roof*.35,roofZ-roofL*.48,w*.65,roof*.34,.055,glass);
  backlight.rotation.x=.42;
  if(kind==='hatchback'){
   let hatch=box(g,0,ground+roof*.72,rear+.1,w*.62,.055,.78,glass);
   hatch.rotation.x=.58;
   box(g,0,ground+1.17,rear+.08,w*.7,.045,.07,trim);
  }
  for(let x of [-w*.2,w*.2]){
   box(g,x,ground+.81,roofZ+.22,.47,.12,.58,0x403b34);
   box(g,x,ground+.99,roofZ+.16,.39,.2,.08,0x353a3a);
  }
  box(g,0,ground+.91,roofZ+roofL*.4,w*.68,.12,.16,0x353a3a);
 }
 let wheelRadius=offroad?.43:lorry?.46:commercial?.39:.35,wheelZ=lorry?[front*.65,rear*.85,rear*.43]:[front*.65,rear*.65];
 for(let side of [-1,1])for(let z of wheelZ){
  let x=side*(w/2-.035),tire=mesh(g,wheel,0x242729,x,ground+wheelRadius,z);
  let wheelScale=offroad?1.18:lorry?1.35:1;
  tire.scale.set(wheelScale,wheelScale,1);tire.rotation.z=Math.PI/2;
  let rim=mesh(g,wheel,offroad?0x777e7a:0x9a9d99,x+side*.095,ground+wheelRadius,z);
  rim.scale.set(.57,.57,.72);rim.rotation.z=Math.PI/2;
  mesh(g,leaf,0x33393a,x+side*.13,ground+wheelRadius,z).scale.set(.13,.13,.09);
  // Five inset spokes give a legible wheel at close range without a texture.
  for(let spoke=0;spoke<5;spoke++){
   let part=box(g,x+side*.145,ground+wheelRadius,z,.045,wheelRadius*.18,wheelRadius*1.05,chrome);
   part.rotation.x=spoke*Math.PI/5;
  }
  let hub=mesh(g,wheel,trim,x+side*.17,ground+wheelRadius,z);hub.scale.set(.2,.2,.4);hub.rotation.z=Math.PI/2;
  box(g,side*(w/2+.015),ground+.38,z,.035,.18,.58,offroad?0x424845:paint);
  let arch=mesh(g,wheelArch,paint,side*(w/2+.025),ground+wheelRadius,z);
  arch.rotation.y=Math.PI/2;arch.scale.set(wheelScale,wheelScale,1);
 }
 box(g,0,ground+.43,front+.13,w*.72,.19,.12,trim);
 box(g,0,ground+.43,rear-.12,w*.75,.18,.12,trim);
 box(g,0,ground+.72,front+.12,w*.32,.23,.055,trim);
 box(g,0,ground+.72,front+.16,w*.15,.15,.06,chrome);
 for(let y of [ground+.68,ground+.75,ground+.82])box(g,0,y,front+.19,w*.2,.025,.025,chrome);
 for(let x of [-w*.36,w*.36]){
  box(g,x,ground+.78,front+.15,.3,.2,.08,0xffe8b0);
  box(g,x,ground+.72,rear-.16,.32,.2,.08,0xb4312d);
  box(g,x,ground+.77,front+.2,.14,.09,.04,0xffffff);
 }
 box(g,0,ground+.57,front+.17,w*.24,.08,.035,0x26383d);
 box(g,0,ground+.57,rear-.18,w*.25,.07,.035,0xe5ddd0);
 for(let side of [-1,1])for(let z of lorry?[front-1.4]:[-.42,.58]){
  box(g,side*(w/2+.012),ground+.68,z,.025,.34,.035,trim);
  box(g,side*(w/2+.025),ground+.83,z+.15,.04,.045,.12,chrome);
 }
 if(sport){
  box(g,0,ground+1.02,rear-.35,w*.82,.09,.22,trim);
  box(g,0,ground+.82,front-.06,w*.7,.13,.18,0x4a4b49);
  for(let x of [-.73,.73])box(g,x,ground+.57,-.3,.14,.1,.46,trim);
 }else if(offroad){
  // Layered utility-vehicle bodywork: inset bonnet, upright fascia, detailed
  // grille, framed lamps and protective lower bars are the strongest reference cues.
  box(g,0,ground+1.02,front-.46,w*.82,.12,1.05,paint);
  for(let x of [-w*.31,w*.31])box(g,x,ground+1.105,front-.46,.035,.025,.82,chrome);
  box(g,0,ground+.84,front+.14,w*.78,.42,.08,0x485052);
  for(let y of [ground+.68,ground+.78,ground+.88,ground+.98])box(g,0,y,front+.205,w*.52,.035,.035,chrome);
  for(let x of [-w*.31,w*.31]){
   box(g,x,ground+.87,front+.21,.38,.31,.045,trim);
   box(g,x,ground+.87,front+.235,.24,.2,.035,0xffe2a2);
  }
  for(let x of [-w*.45,w*.45])box(g,x,ground+.68,front+.245,.055,.7,.055,trim);
  box(g,0,ground+.43,front+.28,w*.92,.085,.085,trim);
  box(g,0,ground+.57,front+.3,w*.75,.055,.055,chrome);
  // Doors, handles and sill form a consistent side hierarchy.
  for(let side of [-1,1]){
   let sx=side*(w/2+.038);
   for(let z of [-.5,.58]){
    box(g,sx,ground+1.04,z,.03,.72,.035,paint);
    box(g,sx+side*.012,ground+1.36,z+.25,.035,.055,.28,trim);
   }
   box(g,sx+side*.025,ground+.58,.05,.07,.12,2.35,trim);
   box(g,sx+side*.045,ground+.48,.05,.1,.07,2.15,chrome);
   box(g,side*(w/2+.11),ground+1.5,.72,.18,.13,.32,trim);
  }
  box(g,0,ground+.77,rear+.5,w*.72,.12,.98,0x363c39);
  for(let side of [-1,1])box(g,side*(w*.43),ground+.91,rear+.5,.12,.35,1.02,paint);
  box(g,0,ground+.9,rear+.02,w*.88,.34,.12,paint);
  for(let z of [-.82,.82])box(g,0,ground+roof+.14,z,w*.88,.09,.09,trim);
  for(let x of [-.78,.78])box(g,x,ground+roof+.14,0,.09,.09,1.75,trim);
  for(let z of [-.55,-.18,.18,.55])box(g,0,ground+roof+.205,z,w*.72,.035,.055,chrome);
  box(g,0,ground+.85,front+.25,w*.95,.16,.12,trim);
  box(g,0,ground+.56,rear-.2,.24,.14,.35,trim);
 }else if(kind==='saloon'){
  box(g,0,ground+1.18,rear+.45,w*.72,.07,.22,paint);
 }
 return g;
}

// Second-generation road vehicles. These deliberately use a small number of
// coherent volumes: proportion and stance do more for realism than layers of
// unconnected trim. Local +Z is the front of every vehicle.
export function roadVehiclePaint(seed){return vehiclePaint[Math.floor(rng(seed)()*vehiclePaint.length)];}
// One shared buffer per chassis for the fixed, unpainted trim.
// Leave the cab, glass, lights and cockpit independently controllable.
const trimMeshes=new Map(),trimMaterial=tinted(new T.MeshLambertNodeMaterial());
function combineTrim(group,kind,paint,windows,lamps){
 const separate=new Set([...windows,...lamps.heads,...lamps.tails]);
 const parts=group.children.filter(m=>m.geometry===sharedBox&&m.material!==material(paint)&&!separate.has(m));
 if(!trimMeshes.has(kind)){
  const trim=batch();
  for(const m of parts)trim.part(m.geometry,m.position.toArray(),m.scale.toArray(),m.material.color,m.quaternion);
  trimMeshes.set(kind,trim.mesh(trimMaterial).geometry);
 }
 group.remove(...parts);
 group.add(new T.Mesh(trimMeshes.get(kind),trimMaterial));
}
// Batch tyre, rim, spokes and hub around the axle, sharing the mesh across cars.
const roadWheels=new Map();
function roadWheel(radius){
 if(!roadWheels.has(radius)){
  const w=batch(),ratio=radius/.34;
  w.part(wheel,[0,0,0],[ratio,1,ratio],0x17191a,[0,0,Math.PI/2]);
  w.part(wheel,[.105,0,0],[ratio*.6,.36,ratio*.6],0x66717a,[0,0,Math.PI/2]);
  for(let i=0;i<5;i++)w.box(.15,0,0,.025,radius*.103,radius*1.12,0xbac1c7,[i*Math.PI/5,0,0]);
  w.part(wheel,[.17,0,0],[.18,.22,.18],0x34393d,[0,0,Math.PI/2]);
  roadWheels.set(radius,w.mesh(trimMaterial));
 }
 return roadWheels.get(radius).clone();
}
function vehicle(kind,seed){
 let g=new T.Group(),paint=roadVehiclePaint(seed);
 if(kind==='saloon')return saloon(paint);
 if(kind==='hatchback')return hatchback(paint);
 if(kind==='sports-car')return roadster(paint);
 if(kind==='4x4-truck')return jeep(paint);
 let glass=0x233943,trim=0x252a2b,metal=0x9ba1a0,headlamp=0xffedbd,tail=0xa92e29;
 let s={
  saloon:{w:1.82,l:4.55,h:1.45,ride:.27,wheel:.34,axle:1.48,cRear:-1.12,cFront:.82,deck:.78},
  'sports-car':{w:1.88,l:4.28,h:1.24,ride:.23,wheel:.36,axle:1.43,cRear:-.88,cFront:.72,deck:.64},
  van:{w:2.02,l:5.18,h:2.18,ride:.34,wheel:.39,axle:1.72,cRear:-2.08,cFront:1.28,deck:.92},
  '4x4-truck':{w:1.98,l:4.72,h:1.88,ride:.42,wheel:.42,axle:1.5,cRear:-1.42,cFront:.86,deck:1.02},
  lorry:{w:2.42,l:6.65,h:3.0,ride:.42,wheel:.46,axle:2.12,cRear:-2.55,cFront:2.02,deck:1.08}
 }[kind];
 if(!s)throw Error(`Unknown vehicle type: ${kind}`);
 let half=s.w/2,front=s.l/2,rear=-front,bodyBottom=s.ride*.42,belt=s.deck;
 let commercial=kind==='van'||kind==='lorry',offroad=kind==='4x4-truck',sport=kind==='sports-car';

 // Tapered lower body with a continuous shoulder. The wheels intersect this
 // volume naturally, producing inset wheel openings rather than stuck-on arches.
 shell(g,[
  {z:rear,bottom:bodyBottom+.08,top:belt-.14,lower:half*.72,upper:half*.7},
  {z:rear+.28,bottom:bodyBottom,top:belt,lower:half*.91,upper:half*.94},
  {z:-s.l*.18,bottom:bodyBottom,top:belt+.035,lower:half,upper:half*.98},
  {z:s.l*.22,bottom:bodyBottom,top:belt+.03,lower:half,upper:half*.96},
  {z:front-.34,bottom:bodyBottom,top:belt-.07,lower:half*.94,upper:half*.87},
  {z:front,bottom:bodyBottom+.1,top:belt-.2,lower:half*.7,upper:half*.62}
 ],paint);

 // Cab/greenhouse: painted roof and pillars, individually inset windows.
 let roofHalf=half*(commercial?.82:offroad?.76:sport?.64:.7),roofY=s.h;
 const cabin=shell(g,[
  {z:s.cRear,bottom:belt-.01,top:belt+.07,lower:half*.79,upper:half*.7},
  {z:s.cRear+.24,bottom:belt,top:roofY-.05,lower:half*.82,upper:roofHalf},
  {z:s.cFront-.2,bottom:belt,top:roofY-.05,lower:half*.82,upper:roofHalf},
  {z:s.cFront,bottom:belt-.01,top:belt+.06,lower:half*.76,upper:roofHalf*.86}
 ],paint);
 box(g,0,roofY,s.cRear+(s.cFront-s.cRear)/2,roofHalf*2,.09,s.cFront-s.cRear-.22,paint);

 let cabinLength=s.cFront-s.cRear,windowY=belt+(roofY-belt)*.54,windowH=(roofY-belt)*.62;
 const windows=[],pane=(...args)=>{const m=box(g,...args,glass);m.userData.noShadow=true;windows.push(m);return m;};
 for(let side of [-1,1]){
  let x=side*(half*.815+.012),gap=.08,frontWindowZ=s.cFront-cabinLength*.27,rearWindowZ=s.cRear+cabinLength*.27;
  pane(x,windowY,frontWindowZ,.025,windowH,cabinLength*.38-gap);
  if(!sport)pane(x,windowY,rearWindowZ,.026,windowH*.96,cabinLength*.34-gap);
  // B-pillar, door cut lines, handles and a restrained sill.
  box(g,x+side*.012,windowY,(s.cFront+s.cRear)/2,.038,windowH+.06,.095,trim);
  for(let z of [s.cRear+.12,s.cFront-.08])box(g,side*(half+.012),belt-.28,z,.025,.55,.025,trim);
  for(let z of [rearWindowZ+.12,frontWindowZ+.12])box(g,side*(half+.03),belt-.08,z,.035,.045,.22,metal);
  box(g,side*(half+.025),bodyBottom+.14,0,.045,.09,s.l*.55,trim);
  // Compact mirror at the base of the A-pillar.
  box(g,side*(half+.105),belt+.16,s.cFront-.1,.18,.1,.22,trim);
 }
 let wind=pane(0,windowY,s.cFront+.012,roofHalf*1.62,windowH*.94,.035);wind.rotation.x=-.38;
 if(!commercial){let back=pane(0,windowY,s.cRear-.012,roofHalf*1.6,windowH*.88,.035);back.rotation.x=.38;}

 const cockpit=new T.Group(),seat=new T.Vector3(-s.w*.18,windowY,s.cFront-.65);
 g.add(cockpit);cockpit.visible=false;
 box(cockpit,0,windowY-.3,s.cFront-.16,roofHalf*1.85,.16,.28,trim);
 for(const side of [-1,1]){
  for(const z of [s.cFront,s.cRear]){
   const pillar=box(cockpit,side*roofHalf*.87,(belt+roofY)/2,z,.075,roofY-belt,.075,paint);
   pillar.rotation.x=z===s.cFront?-.38:.38;
  }
  const doorTop=windowY-windowH*.45,doorHeight=doorTop-belt+.2;
  box(cockpit,side*half*.8,doorTop-doorHeight/2,(s.cFront+s.cRear)/2,.08,doorHeight,cabinLength,trim);
 }
 const steering=new T.Group();steering.position.set(seat.x,windowY-.22,s.cFront-.37);cockpit.add(steering);
 mesh(steering,steeringRing,trim,0,0,0);
 box(steering,0,0,0,.24,.025,.035,metal);box(steering,0,-.055,0,.025,.13,.035,metal);
 const wheels=[];
 const axles=kind==='lorry'?[s.axle,-s.axle,-s.axle+.58]:[s.axle,-s.axle];
 for(const side of [-1,1])for(const z of axles){
  const tyre=roadWheel(s.wheel);
  tyre.scale.x=side;
  tyre.position.set(side*(half-.015),s.wheel,z);
  g.add(tyre);wheels.push(tyre);
 }
 g.userData.driver={
  ...wheelMotion(wheels,s.wheel,s.axle),
  seat,wheelbase:s.axle*2,steering,rimRadius:.14,
  setOccupied(active){cabin.visible=!active;cockpit.visible=active;for(const window of windows)window.material=active?drivingGlass:material(glass);},
  setSteering(angle){steering.rotation.z=-angle*3;this.steerWheels(angle);}
 };

 // Bonnet/deck surfaces follow the type's real-world packaging.
 if(!commercial){
  let hoodZ=(s.cFront+front)/2,hoodL=front-s.cFront-.12;
  let hood=box(g,0,belt+.035,hoodZ,half*1.58,.075,hoodL,paint);hood.rotation.x=sport?-.035:-.015;
  box(g,0,belt+.07,hoodZ,half*.62,.025,hoodL*.72,metal);
  let rearDeck=rear<s.cRear-.18?s.cRear-rear-.18:.15;
  if(rearDeck>.2)box(g,0,belt+.025,s.cRear-rearDeck/2,half*1.5,.07,rearDeck,paint);
 }

 // Front and rear equipment remains close to the body rather than floating.
 box(g,0,bodyBottom+.17,front+.025,s.w*.78,.14,.08,trim);
 box(g,0,bodyBottom+.17,rear-.025,s.w*.8,.13,.08,trim);
 box(g,0,belt-.2,front+.04,s.w*(offroad?.43:.3),.2,.04,trim);
 const lamps=g.userData.lamps={heads:[],tails:[],x:half*.32,y:belt-.08,z:front+.09};
 for(let x of [-lamps.x,lamps.x]){
  lamps.heads.push(box(g,x,lamps.y,front+.055,s.w*.2,.18,.045,headlamp));
  lamps.tails.push(box(g,x,belt-.1,rear-.055,s.w*.18,.17,.045,tail));
 }
 for(let y of [belt-.12,belt-.22,belt-.32])box(g,0,y,front+.065,s.w*(offroad?.38:.24),.025,.025,metal);
 if(offroad){
  // A clean utility stance: subtle roof rails and side steps, no oversized cage.
  for(let side of [-1,1])box(g,side*roofHalf*.78,roofY+.08,(s.cRear+s.cFront)/2,.055,.055,cabinLength*.82,trim);
  for(let side of [-1,1])box(g,side*(half+.07),bodyBottom+.08,0,.13,.07,s.l*.48,trim);
 }
 if(commercial){
  // Rear cargo panels and door split; still one coherent body volume.
  for(let side of [-1,1])box(g,side*(half+.016),belt+.28,s.cRear+.18,.026,.62,.035,paint);
  box(g,0,belt+.22,rear-.035,s.w*.72,.75,.035,paint);
  box(g,0,belt+.22,rear-.06,.035,.7,.04,trim);
 }
 combineTrim(g,kind,paint,windows,lamps);
 return g;
}
export function car(seed){let styles=['saloon','hatchback','sports-car','4x4-truck'],r=rng(seed);return vehicle(styles[Math.floor(r()*styles.length)],seed);}
// One draw per prop, with independent transforms for picking and editing.
// Only three fixed designs and 27 shrub colour combinations are cached.
const gardenMeshes=new Map(),gardenFinish=tinted(new T.MeshLambertNodeMaterial());
function gardenProp(key,build){
 if(!gardenMeshes.has(key)){
  const parts=batch();
  build(parts);
  gardenMeshes.set(key,parts.mesh(gardenFinish));
 }
 return new T.Group().add(gardenMeshes.get(key).clone());
}
export function bench(){
 return gardenProp('bench',b=>{
  b.box(0,.5,0,1.7,.12,.55,0xa18357);
  b.box(0,.83,-.23,1.7,.42,.10,0xa18357);
  for(const x of [-.65,.65])b.box(x,.23,0,.12,.46,.4,0x4a5151);
 });
}
export function crate(){return industrial({kind:'crate'}).group;}
function lamppost(){let g=new T.Group(),solid=new T.Group();g.add(solid);box(solid,0,2.1,0,.12,4.2,.12,0x60696a);box(solid,.32,4.1,0,.75,.1,.12,0x60696a);box(solid,.62,4.02,0,.3,.12,.25,0xffe6a4).material=lampHead;let beam=new T.Mesh(beamGeometry,beamMaterial);beam.position.set(.62,2.015,0);beam.visible=false;beam.userData.noShadow=true;beam.raycast=()=>{};g.add(beam);g.userData.beam=beam;g.userData.selection=solid;return g;}
function litterBin(){let g=new T.Group();box(g,0,.52,0,.5,1.04,.5,0x4d6359);box(g,0,1.07,0,.6,.1,.6,0x35443d);return g;}
function postbox(){let g=new T.Group();box(g,0,.6,0,.55,1.2,.48,0xb72d27);box(g,0,1.23,0,.63,.1,.56,0x8e231f);box(g,0,.95,.25,.3,.04,.02,0x242b2c);return g;}
function roadSign(){let g=new T.Group();box(g,0,1.5,0,.09,3,.09,0x777e7a);box(g,0,2.65,0,.85,.55,.08,0xe4e4dc);box(g,0,2.65,.05,.62,.32,.02,0x466c90);return g;}
function shrub(seed){
 const r=rng(seed),palette=[0x557848,0x65894c,0x486c48];
 const colours=Array.from({length:3},()=>palette[Math.floor(r()*3)]);
 return gardenProp(colours.join(','),b=>{
  colours.forEach((c,i)=>b.part(leaf,[(i-1)*.35,.55,0],[.55,.65,.55],c));
 });
}
function planter(){
 return gardenProp('planter',b=>{
  b.box(0,.22,0,1.25,.44,.55,0x9a7958);
  b.box(0,.5,0,1.1,.2,.4,0x527947);
  for(const x of [-.35,0,.35])b.box(x,.68,0,.15,.17,.15,0xe8c5a5);
 });
}
function picnicTable(){
 return gardenProp('picnic-table',b=>{
  b.box(0,.78,0,1.7,.1,.8,0x997855);
  for(const z of [-.65,.65]){
   b.box(0,.46,z,1.7,.1,.3,0x997855);
   for(const x of [-.6,.6])b.box(x,.23,z,.09,.46,.09,0x6b5945);
  }
 });
}
function bicycle(){let g=new T.Group();for(let x of [-.65,.65]){let m=mesh(g,wheel,0x303636,x,.36,0);m.rotation.x=Math.PI/2;m.scale.set(1,1,.35);}box(g,0,.65,0,1.25,.08,.08,0x537989);box(g,0,.95,0,.08,.65,.08,0x537989);return g;}
function pallet(){let g=new T.Group();for(let z of [-.35,0,.35])box(g,0,.15,z,1.2,.15,.2,0xa48660);for(let x of [-.45,.45])box(g,x,.06,0,.15,.12,1,0x806848);return g;}
function buildingSign(group,label,width,y,z,x=0){
 let canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
 let ctx=canvas.getContext('2d');if(!ctx)throw Error('Cannot create building sign.');
 ctx.fillStyle='#243b43';ctx.fillRect(0,0,512,128);ctx.fillStyle='#f4edd9';ctx.font='bold 72px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,256,66,470);
 let texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
 let geometry=new T.PlaneGeometry(width,width/4),signMaterial=new T.MeshBasicMaterial({map:texture}),sign=new T.Mesh(geometry,signMaterial);
 sign.position.set(x,y,z);group.add(sign);(group.userData.owned??=[]).push(geometry,signMaterial,texture);
}

export function commercialBuilding(kind,seed,layout,hall,options){
 const building=plannedCommercial(kind,seed,layout,hall,options);
 if(kind==='industrial-hall'){
  buildingSign(building.group,'UNIT '+String(1+(seed>>>0)%99).padStart(2,'0'),2.15,3.42,building.d/2+.2);
  return building;
 }
 const [label,width,y]={
  office:building.plan.id==='studio'?['STUDIO',1.6,2.65]:['OFFICES',2.96,3.04],cafe:['CAFE',2.16,3.04],factory:['FACTORY',5,4.6],
  retail:[{market:'MARKET',boutique:'BOUTIQUE',homewares:'HOMEWARES'}[building.plan.id],4,3.49],
  warehouse:['WAREHOUSE',5,4.18]
 }[kind];
 buildingSign(building.group,label,width,y,building.d/2+.22);
 return building;
}
export function generate(kind,seed,layout,treeStyle,personOptions,options={}){
 if(isServiceSite(kind))return fitDoors(serviceSite(kind,seed,buildingSign),options);
 if(Object.hasOwn(golfItems,kind))return golfItem(kind,seed);
 if(kind==='football')return football();
 if(isInteriorItem(kind))return interiorItem(kind,seed,options);
 if(kind==='interior-custom'&&isRug(options))return interiorItem('interior-rug',seed);
 if(kind==='interior-custom')return customInteriorItem(options.interiorPieces,options.interiorLight);
 if(isIndustrial(kind))return industrial({kind,seed,containerSize:options.containerSize,containerColour:options.containerColour,doorsOpen:options.doorsOpen,skipColourSeed:options.skipColourSeed});
 if(kind==='f40')return f40(seed);
 if(kind==='forklift')return forklift();
 if(kind==='light-truck')return lightTruck(seed,options.lightTruckColour);
 if(kind==='van')return van(options.vanColour??vanSeedColour(seed));
 if(kind==='person')return person(personOptions,seed);
 if(kind==='harbour12')return fitDoors(harbour12(),options);
 if(kind==='harbour18'||kind==='harbour24')return fitDoors(cruiser(kind,seed),options);
 if(kind==='a320')return airbus(seed);
 if(kind==='cessna')return cessna(seed);
 if(kind==='house')return fitDoors(house(seed,layout,options),options);
 if(kind==='gazebo'||kind==='pergola')return gardenStructure(kind,seed);
 if(kind==='garage')return garage(seed,options);
 if(kind==='garden-shed')return gardenShed(seed,layout,options);
 if(kind==='greenhouse')return fitDoors(greenhouse(seed,layout,options),options);
 if(isCommercialPlan(kind))return fitDoors(commercialBuilding(kind,seed,layout,options.hall,options),options);
 let generators={tree:s=>tree(s,layout,treeStyle),car,saloon:s=>vehicle('saloon',s),hatchback:s=>vehicle('hatchback',s),'sports-car':s=>vehicle('sports-car',s),'4x4-truck':s=>vehicle('4x4-truck',s),lorry:s=>vehicle('lorry',s),bench,lamppost,'litter-bin':litterBin,postbox,'road-sign':roadSign,shrub,planter,'picnic-table':picnicTable,bicycle,pallet},f=generators[kind];
 if(!f)throw Error(`Unknown object type: ${kind}`);
 let bounds={car:[2.1,4.45],saloon:[2.1,4.45],hatchback:[2.1,4.1],'sports-car':[2.2,4.25],'4x4-truck':[2.6,4.85],lorry:[2.5,6.7],lamppost:[.16,.16],postbox:[.55,.48],dumpster:[1.6,.85]},size=bounds[kind];
 const group=f(seed);
 if(kind==='tree'){
  const {trunk}=group.userData,diameter=2*trunk.radius;
  return {group,trunk,colliders:[{x:0,z:0,w:diameter,d:diameter}]};
 }
 return {group,driver:group.userData.driver,colliders:size?[{x:0,z:0,w:size[0],d:size[1]}]:[]};
}
