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
  group.add(rugMesh(seed,[0,.0175,0,w,.035,d]));
  return {group,colliders:[]};
 }
 const wood=0x78543a,oak=0x966641,metal=0x39434a;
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
  add(0,.265,0,w,.18,d,0xf6efdd);
 }else if(type==='coffee table'){
  add(0,.2,0,w-.16,.38,d-.14,wood);
  add(0,.42,0,w,.08,d,oak);
 }else if(type==='television stand'){
  add(0,.41,0,w,.82,d,oak);
  add(0,1.15,0,.11,.79,d-.16,metal);
  add(.06,1.21,0,.018,.62,d-.24,0x243139);
 }else if(type==='cooker'){
  add(0,.45,0,w,.9,d,0xbfc1bc);
  add(0,.91,0,w,.03,d,metal);
  for(const i of [-1,1])for(const j of [-1,1])add(i*.15,.931,j*.14,.2,.014,.19,0x687277);
  add(0,.43,d/2,w-.09,.5,.025,metal);
  add(0,.7,d/2+.025,w-.1,.04,.05,0x656560);
 }else if(type==='monitor'){
  add(0,.02,0,.35,.04,d,metal);
  add(0,.115,0,.075,.2,.065,metal);
  add(0,.38,0,w,.48,.066,metal);
  add(0,.38,.034,w-.06,.42,.01,0x638192);
 }else if(type==='ceiling light'){
  add(0,.0375,0,w,.075,d,0xffecbe);
 }else if(type==='Growing bench'){
  add(0,.79,0,w,.06,d,0xb98c59);
  add(0,.27,0,w-.06,.04,d-.06,0x926f47);
  for(const a of [-1,1])for(const b of [-1,1])add(a*(w/2-.055),.38,b*(d/2-.065),.045,.76,.045,0x435952);
 }else if(type==='bed'){
  add(0,.23,0,w,.4,d,0x78543a);
  add(-w/2-.06,.54,0,.12,1,d+.08,0x78543a);
  add(0,.52,0,w,.18,d,0xf6efdd);
  add(.28,.655,0,w-.54,.09,d+.04,0x547884);
  add(-.7,.675,0,.36,.13,d-.16,0xf4ebd8);
 }else if(type==='wardrobe'){
  add(0,1.04,0,w,2.08,d,0x966641);
  for(const z of [-.3,.3])add(w/2+.02,1,z,.04,.19,.04,0x42494b);
 }else if(type==='bath'){
  add(0,.29,0,w,.58,d,0xf6efdd);
  add(0,.59,0,w-.18,.025,d-.21,0x96b7b9);
 }else if(type==='fridge'){
  add(0,1,0,w,2,d,0xdedcd4);
  add(w/2+.01,1.13,d*.3,.03,.35,.04,0x42494b);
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

