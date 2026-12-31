import * as T from 'three';
import {rugMesh} from './rug.js';
import {parts} from '../buildings/building-parts.js';
import {furnish} from '../buildings/commercial.js';
import {interiorItems} from '../../world/interior-items.js';
import {lightFixtureMaterial} from './interior-batch.js';
import {repairCapturedShopShelves} from './shop.js';

import {houseplant} from './houseplant.js';
import {sofa} from './sofa.js';

const basket=new T.LatheGeometry([
 [0,0],[.113,0],[.12,.012],[.153,.316],[.16,.32],[.16,.332],
 [.154,.336],[.146,.332],[.146,.318],[.112,.02],[0,.02]
].map(([r,y])=>new T.Vector2(r,y)),24);
const basketLip=new T.TorusGeometry(.158,.009,6,24).rotateX(Math.PI/2);
const rim=new T.MeshLambertMaterial({color:0x929fa2});
const graphite=new T.MeshLambertMaterial({color:0x48565e});

function securityHoop(){
 const frame=new T.Shape();
 function outline(path,r){
  path.moveTo(-.12-r,.315-r);
  path.lineTo(-.12-r,1.45);
  path.absarc(-.12,1.45,r,Math.PI,Math.PI/2,true);
  path.absarc(.12,1.45,r,Math.PI/2,0,true);
  path.lineTo(.12+r,.315-r);
  path.closePath();
 }
 outline(frame,.115);
 const opening=new T.Path();
 outline(opening,.055);
 frame.holes.push(opening);
 return new T.ExtrudeGeometry(frame,{depth:.06,bevelEnabled:false,curveSegments:5})
  .translate(0,0,-.03).rotateY(Math.PI/2);
}
const hoop=securityHoop(),ivory=new T.MeshLambertMaterial({color:0xe2e6e5});

export function interiorItem(kind,seed=0,options={}){
 const [,w,d,type]=interiorItems[kind];
 if(type==='plant')return houseplant(w,seed,options,kind==='interior-plant-floor'?3:1);
 if(type==='sofa')return sofa({...options,seed});
 const group=new T.Group(),{add,finish}=parts(group);
 if(type==='waste paper bin'){
  group.add(new T.Mesh(basket,graphite));
  const lip=new T.Mesh(basketLip,rim);lip.position.y=.321;group.add(lip);
  return {group,colliders:[]};
 }
 if(type==='security gates'){
  const colliders=[],foot=.16;
  for(const x of [-(w-foot)/2,(w-foot)/2]){
   const panel=new T.Mesh(hoop,ivory);
   panel.position.x=x;
   group.add(panel);
   add(x,.035,0,foot,.07,d,0x30383e);
   add(x,.16,0,.105,.2,.47,0x77838b);
   add(x,.27,0,.11,.025,.475,0x30383e);
   add(x,.85,0,.055,.075,.36,0xb1bdc3);
   for(const z of [-.206,.206]){
    add(x,1.36,z,.065,.13,.065,0x30383e);
    add(x,1.39,z,.067,.035,.067,0x41dfaa);
   }
   colliders.push({x,z:0,w:foot,d});
  }
  finish();
  return {group,colliders};
 }
 if(type==='rug'){
  group.add(rugMesh(seed,[0,.0175,0,w,.035,d],options));
  return {group,colliders:[]};
 }
 const variant=(seed>>>0)%3;
 const wood=[0x78543a,0x643d30,0x866749][variant],oak=[0x966641,0xbb8960,0xb49972][variant],metal=0x39434a;
 const cloth=[0x547884,0x917064,0x66795b][variant];
 if(type==='bedside table'||type==='drawers'){
  const rows=type==='drawers'?3:2,height=rows===3?.74:.58;
  add(0,height/2,0,w,height,d,wood);
  add(0,height+.018,0,w+.035,.036,d+.025,oak);
  for(let i=0;i<rows;i++){
   const y=(i+.5)*height/rows;
   add(0,y,d/2,w-.04,height/rows-.016,.025,oak);
   add(0,y,d/2+.024,w*.24,.028,.032,metal);
  }
 }else if(type==='lamp'){
  add(0,.017,0,.18,.034,.18,metal);
  add(0,.12,0,.036,.21,.036,metal);
  for(let i=0;i<6;i++){
   const size=w-i*(.008+variant*.003);
   add(0,.195+i*.03,0,size,.031,size,i===0||i===5?oak:0xf6efdd);
  }
  add(0,.377,0,.034,.035,.034,metal);
 }else if(type==='coffee table'){
  for(const x of [-1,1])for(const z of [-1,1]){
   add(x*(w/2-.072),.19,z*(d/2-.08),.062,.38,.062,variant===1?metal:wood);
   add(x*(w/2-.072),.018,z*(d/2-.08),.069,.036,.069,metal);
  }
  if(variant!==1)add(0,.124,0,w-.12,.038,d-.14,wood);
  for(const side of [-1,1])add(side*(w/2-.071),.34,0,.039,.083,d-.12,wood);
  add(0,.42,0,w,.08,d,oak);
 }else if(type==='television stand'){
  add(0,.41,0,w-.06,.74,d-.05,wood);
  add(0,.805,0,w,.05,d,oak);
  for(const side of [-1,1]){
   add(w/2-.014,.41,side*.49,.035,.65,.45,oak);
   add(w/2+.011,.47,side*.331,.025,.127,.024,metal);
   for(const x of [-1,1])add(x*.176,.035,side*.65,.055,.07,.055,metal);
  }
  add(w/2-.01,.412,0,.021,.62,.5,metal);
  for(const y of [.23,.44,.65])add(w/2+.002,y,0,.035,.024,.52,oak);
  add(0,1.15,0,.11,.79,d-.16,metal);
  add(.06,1.21,0,.018,.62,d-.24,0x243139);
 }else if(type==='cooker'){
  add(0,.45,0,w,.9,d,0xbfc1bc);
  add(0,.91,0,w,.03,d,metal);
  for(const i of [-1,1])for(const j of [-1,1])add(i*.15,.931,j*.14,.2,.014,.19,0x687277);
  add(0,.43,d/2,w-.09,.5,.025,metal);
  add(0,.7,d/2+.025,w-.1,.04,.05,0x656560);
  add(0,.43,d/2+.016,w-.17,.36,.012,0x162731);
  for(const i of [-2,-1,0,1,2])add(i*.115,.814,d/2+.019,.061,.061,.039,metal);
  for(const s of [-1,1])add(0,.43+s*.12,d/2+.024,w-.2,.012,.008,0x52616a);
 }else if(type==='monitor'){
  add(0,.02,0,.35,.04,d,metal);
  add(0,.115,0,.075,.2,.065,metal);
  add(0,.38,0,w,.48,.066,metal);
  add(0,.38,.034,w-.06,.42,.01,0x263e52);
  add(.37,.153,.035,.019,.006,.005,0x60e3b2);
  for(let i=0;i<4;i++)add(-.34,.52-i*.058,.042,.07,.021,.006,cloth);
  add(0,.207,.042,w-.12,.024,.006,0x46607a);
 }else if(type==='screen'){
  add(0,1.5,0,w,.92,d,metal);
  add(0,1.5,d/2,w-.062,.841,.006,0xeeeae1);
  add(0,1.99,0,w+.025,.068,d+.021,metal);
  add(0,1.033,0,w+.012,.033,d+.015,oak);
 }else if(type==='toilet'){
  add(0,.169,-.062,w*.61,.338,d*.68,0xece9e4);
  add(0,.356,.067,w,.14,d-.165,0xf6f3ee);
  add(0,.449,.072,w-.016,.046,d-.185,0xcccac2);
  add(0,.68,-.26,w,.56,.2,0xece9e4);
  add(0,.966,-.26,w+.008,.034,.216,0xf6f3ee);
  add(.115,.989,-.257,.057,.013,.049,metal);
 }else if(type==='ceiling light'){
  for(const s of [-1,1])add(s*(w/2-.025),.04,0,.058,.083,d+.005,metal);
  add(0,.0375,0,w,.075,d,0xffecbe);
 }else if(type==='Growing bench'){
  add(0,.79,0,w,.06,d,0xb98c59);
  add(0,.27,0,w-.06,.04,d-.06,0x926f47);
  for(const a of [-1,1])for(const b of [-1,1])add(a*(w/2-.055),.38,b*(d/2-.065),.045,.76,.045,0x435952);
 }else if(type==='bed'){
  add(0,.23,0,w,.4,d,0x78543a);
  add(-w/2-.06,.54,0,.12,1,d+.08,0x78543a);
  add(0,.52,0,w,.18,d,0xf6efdd);
  add(.28,.655,0,w-.54,.09,d+.04,cloth);
  add(-.39,.709,0,.128,.035,d+.03,0xe8decc);
  for(let i=0;i<=variant;i++)add(.73-i*.07,.704,0,.036,.012,d+.05,0xe4cfb1);
  for(const s of [-1,1])add(.28,.518,s*(d/2+.021),w-.54,.283,.027,cloth);
  for(const s of [-1,1])add(-.7,.675,s*d*.222,.36,.13,d*.421,0xf4ebd8);
 }else if(type==='wardrobe'){
  add(0,1.04,0,w,2.08,d,0x966641);
  for(const side of [-1,1]){
   add(w/2+.012,1.05,side*d*.245,.024,1.92,d*.48,oak);
   for(const y of [.58,1.53])add(w/2+.026,y,side*d*.245,.012,.83,d*.39,wood);
   add(w/2+.047,1,side*.064,.04,.226,.025,metal);
  }
  add(0,2.06,0,w+.045,.047,d+.035,wood);
 }else if(type==='bath'){
  add(0,.29,0,w,.58,d,0xf6efdd);
  add(0,.586,0,w-.18,.019,d-.21,0x96b7b9);
  for(const side of [-1,1]){
   add(side*(w/2-.039),.598,0,.082,.041,d,0xf6efdd);
   add(0,.598,side*(d/2-.053),w-.08,.041,.107,0xf6efdd);
   add(side*.11,.658,-.819,.049,.081,.049,metal);
  }
  add(0,.677,-.818,.044,.15,.044,0x889296);
  add(0,.751,-.745,.044,.036,.189,0x889296);
 }else if(type==='fridge'){
  add(0,1,0,w,2,d,0xdedcd4);
  const split=[.66,1.41,.79][variant];
  for(const [lo,hi] of [[.055,split-.009],[split+.009,1.987]]){
   add(w/2+.015,(lo+hi)/2,0,.036,hi-lo,d-.021,0xe8e7dc);
   add(w/2+.051,(lo+hi)/2,d*.36,.041,Math.min(.45,(hi-lo)*.61),.032,metal);
  }
  for(let i=-3;i<=3;i++)add(w/2+.019,.028,i*.074,.033,.02,.055,metal);
 }else furnish(add,{type,x:0,z:0,w,d,level:0,facing:1},3,0x678478,seed);
 finish();
 if(type==='ceiling light')group.children[0].material=lightFixtureMaterial;
 return {group,colliders:[]};
}

export function customInteriorItem(pieces,light){
 const group=new T.Group(),{add,finish}=parts(group);
 for(const p of repairCapturedShopShelves(pieces))add(...p);
 finish();
 if(light)group.children[0].material=lightFixtureMaterial;
 return {group,colliders:[]};
}

