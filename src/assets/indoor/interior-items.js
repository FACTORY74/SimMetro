import * as T from 'three';
import {parts} from '../buildings/building-parts.js';
import {furnish} from '../buildings/commercial.js';
import {interiorItems} from '../../world/interior-items.js';
import {lightFixtureMaterial} from './interior-batch.js';
import {repairCapturedShopShelves} from './shop.js';

import {houseplant} from './houseplant.js';

export function interiorItem(kind,seed=0,options={}){
 const [,w,d,type]=interiorItems[kind];
 if(type==='plant')return houseplant(w,seed,options,kind==='interior-plant-floor'?3:1);
 const group=new T.Group(),{add,finish}=parts(group);
 if(type==='bed'){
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
 return {group,colliders:[]};
}

export function customInteriorItem(pieces,light){
 const group=new T.Group(),{add,finish}=parts(group);
 for(const p of repairCapturedShopShelves(pieces))add(...p);
 finish();
 if(light)group.children[0].material=lightFixtureMaterial;
 return {group,colliders:[]};
}

