import {validDesign} from './prop-design.js';
import {golfItems} from './golf.js';
import {isServiceSite} from './service-sites.js';
import {treeSpecies,validRemovedTrees} from './trees.js';
import {commercialPlans,isCommercialPlan} from './commercial-plans.js';
import {shedPlans,validShed} from './garden-shed.js';
import {greenhousePlans,validGreenhouse} from './greenhouse.js';
import {hallPlans,validHall} from './hall-plans.js';
import {housePlans} from './house-plans.js';
import {validPerson} from './person.js';
import {isIndustrial,validContainerOptions,validSkipOptions} from './industrial.js';
import {validStacks} from './stacks.js';
import {validLightTruckOptions} from './light-truck.js';
import {validVanOptions} from './van.js';
import {isInteriorItem,validInteriorOptions} from './interior-items.js';

const doorKinds=new Set(['house','office','warehouse','factory','greenhouse','industrial-hall','retail','cafe',
 'harbour12','harbour18','harbour24','car-workshop','petrol-station','sewage-treatment','water-pumping-station','waste-disposal']);
function validOpenDoors({kind,openDoors}){
 return doorKinds.has(kind)&&Array.isArray(openDoors)&&openDoors.length<=256&&
  openDoors.every(i=>Number.isInteger(i)&&i>=0&&i<256)&&new Set(openDoors).size===openDoors.length;
}

export function validObjectRecords(records,limit=1_000_000){
 if(!Array.isArray(records)||records.length>limit)return false;
 let ids=new Set();
 for(let record of records){
  if(!record||typeof record.id!=='string'||ids.has(record.id)||!validDesign(record)||!validContainerOptions(record)||!validSkipOptions(record)||!validLightTruckOptions(record)||!validVanOptions(record)||!validInteriorOptions(record)||!isServiceSite(record.kind)&&!isCommercialPlan(record.kind)&&!isIndustrial(record.kind)&&!isInteriorItem(record.kind)&&!Object.hasOwn(golfItems,record.kind)&&!['interior-custom','person','house','tree','car','saloon','hatchback','sports-car','f40','forklift','light-truck','4x4-truck','cessna','a320','harbour12','harbour18','harbour24','bench','lamppost','litter-bin','football','postbox','road-sign','shrub','planter','picnic-table','gazebo','pergola','van','lorry','bicycle','pallet'].includes(record.kind)||
   record.name!==undefined&&(typeof record.name!=='string'||[...record.name].length>80)||
   record.openDoors!==undefined&&!validOpenDoors(record)||
   record.garageDoors!==undefined&&(record.kind!=='garage'||!Number.isInteger(record.garageDoors)||record.garageDoors<0||record.garageDoors>7)||
   record.shed!==undefined&&(record.kind!=='garden-shed'||!validShed(record.shed))||
   record.greenhouse!==undefined&&(record.kind!=='greenhouse'||!validGreenhouse(record.greenhouse))||
   record.hall!==undefined&&(record.kind!=='industrial-hall'||!validHall(record.hall))||
   ![record.x,record.z,record.yaw,record.seed].every(Number.isFinite)||Math.abs(record.x)>=1e12||Math.abs(record.z)>=1e12||
   record.supportId!==undefined&&(typeof record.supportId!=='string'||record.supportId===record.id)||
   record.floorLevel!==undefined&&(record.supportId===undefined||!Number.isInteger(record.floorLevel)||record.floorLevel<0)||
   record.supportSurface!==undefined&&(record.supportSurface!=='container-floor'||record.supportId===undefined||record.floorLevel!==undefined)||
   record.treeSpecies!==undefined&&(record.kind!=='tree'||!treeSpecies.includes(record.treeSpecies))||
   record.treeStyle!==undefined&&(record.kind!=='tree'||record.treeStyle!=='landscape')||
   record.housePlan!==undefined&&(record.kind!=='house'||!housePlans.some(p=>p.id===record.housePlan))||
   record.person!==undefined&&(record.kind!=='person'||!validPerson(record.person))||
   record.commercialPlan!==undefined&&!(record.kind==='garden-shed'?shedPlans:record.kind==='industrial-hall'?hallPlans:record.kind==='greenhouse'?greenhousePlans:commercialPlans).some(p=>p.kind===record.kind&&p.id===record.commercialPlan))return false;
  ids.add(record.id);
 }
 return true;
}

export function addWorldObject(records,record,...children){
 const additions=[record,...children],ids=new Set(additions.map(item=>item.id));
 if(!validObjectRecords(additions)||records.length+additions.length>1_000_000||
  records.some(existing=>ids.has(existing.id))||!validStacks([...records,...additions]))
  throw Error('Cannot add object: invalid object, support, or the one-million-object limit reached.');
 records.push(...additions);
}

export function defaultTreeObject(tree){
 return {id:`edited-${tree.id}`,kind:'tree',x:tree.x,z:tree.z,yaw:tree.yaw,seed:tree.seed,treeSpecies:tree.species,treeStyle:'landscape'};
}

export function addDefaultTreeObject(records,removedTrees,tree,changes={}){
 if(!validRemovedTrees([tree.id])||removedTrees.has(tree.id))throw Error('This default tree has already been cleared or edited.');
 if(removedTrees.size>=50000)throw Error('The world has reached the 50,000 edited or cleared default trees limit.');
 const record={...defaultTreeObject(tree),...changes},base=`edited-${tree.id}`;
 let suffix=0;record.id=base;
 while(records.some(r=>r.id===record.id))record.id=`${base}-${++suffix}`;
 addWorldObject(records,record);
 removedTrees.add(tree.id);
 return record;
}
