// Low detail massing built from record data alone, so it can appear long
// before the full model. Only static objects large enough to read at range.
import {foundation,height} from './world.js';
import {housePlanFor,houseColours,storey} from './house-plans.js';
import {isCommercialPlan,buildCommercialPlan} from './commercial-plans.js';
import {industrialSpec} from './industrial.js';
import {treeForm,treeCrown} from './trees.js';
import {shedFinishes} from './garden-shed.js';

const roofGrey=0x5d676b;
const commercialColours={
 office:0xc4c9c6,cafe:0xd9c3a3,retail:0xd2c2ad,factory:0xa9a7a0,warehouse:0x9aa3a8,
 'industrial-hall':0xa58d7d,garage:0xbdb7aa,'garden-shed':0x80654a,greenhouse:0xa9c4c2
};
// [width, height, depth, colour] for kinds whose plan has no useful massing.
const landmarks={
 'fuel-tank':[3.9,5.2,3.9,0xd6d9d6],
 'cell-tower':[1.6,23,1.6,0xb4b9ba]
};

function building(record,w,d,eaves,colour,roof,surface){
 const {x,z,yaw}=record,base=foundation(x,z,yaw,w,d,surface),bottom=base.top-base.depth;
 const parts=[{shape:'box',x,y:bottom,z,w,h:base.depth+eaves,d,yaw,colour}];
 if(roof)parts.push({shape:'gable',x,y:base.top+eaves,z,h:roof.rise,colour:roof.colour,
  w:roof.cross?d:w,d:roof.cross?w:d,yaw:roof.cross?yaw+Math.PI/2:yaw});
 return parts;
}

export function objectProxy(record,surface=height){
 const {kind,seed,x,z,yaw}=record;
 if(record.supportId!==undefined)return null;
 if(kind==='house'){
  const plan=housePlanFor(seed,record.housePlan),colours=houseColours(seed);
  const wall=record.objectColour?parseInt(record.objectColour.slice(1),16):(seed>>>0)%4===3?0xb67859:colours.wall;
  const tile=record.accentColour?parseInt(record.accentColour.slice(1),16):colours.tile;
  return building(record,plan.w,plan.d,plan.floors.length*storey,wall,
   {rise:plan.roof==='hip'?1.65:1.95,colour:tile,cross:plan.roof==='cross'},surface);
 }
 if(isCommercialPlan(kind)){
  const plan=buildCommercialPlan(kind,seed,record.commercialPlan,record.shed??record.greenhouse??record.hall);
  const eaves=plan.eaves??plan.rise*(plan.levels??1);
  const rise=plan.eaves===undefined?0:plan.rise-plan.eaves;
  const colour=kind==='garden-shed'?shedFinishes[plan.material][0]:
   kind!=='greenhouse'&&kind!=='garage'&&record.objectColour?parseInt(record.objectColour.slice(1),16):commercialColours[kind];
  return building(record,plan.w,plan.d,eaves,colour,rise>0&&{rise,colour:roofGrey},surface);
 }
 if(kind==='tree'){
  const form=treeForm(seed,record.treeSpecies,record.treeStyle!=='landscape'),crown=treeCrown(form);
  return [{shape:'crown',x,y:surface(x,z)+crown.bottom,z,w:crown.width,h:crown.height,d:crown.width,
   yaw:form.yaw,colour:crown.colour}];
 }
 let size=landmarks[kind];
 if(kind==='iso-container'){
  const spec=industrialSpec(record);
  size=[spec.w,spec.h,spec.d,spec.paint];
 }
 if(!size)return null;
 const [w,h,d,colour]=size;
 return [{shape:'box',x,y:surface(x,z),z,w,h,d,yaw,colour}];
}
