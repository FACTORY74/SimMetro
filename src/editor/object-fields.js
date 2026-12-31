// The editor's object property panel: fills the kind lists and moves values between records and inputs.
import {f40Paint} from '../world/f40-paint.js';
import {defaultLightTruckColour} from '../world/light-truck.js';
import {vanSeedColour} from '../world/van.js';
import {golfItems} from '../world/golf.js';
import {serviceSites} from '../world/service-sites.js';
import {personSettings} from '../world/person.js';
import {skinTones,partSeeds} from '../world/person-appearance.js';
import {barrelPaint,industrialItems,containerSizes,containerColours} from '../world/industrial.js';
import {treeTypes} from '../world/tree-types.js';
import {rugDesign,rugPixels,rugWidth,rugLength} from '../world/rug.js';
import {interiorItems,isRug,isInteriorItem,isHouseplant,defaultPotColour} from '../world/interior-items.js';
import {sofaSettings} from '../world/sofa.js';
import {stackable} from '../world/stacks.js';

const personInputs={height:'person-height',gender:'person-gender',skinColour:'person-skin',headSeed:'person-head',bodySeed:'person-body',legsSeed:'person-legs',shoesSeed:'person-shoes',pose:'person-pose',footpath:'person-footpath',walkDistance:'person-distance',walkSpeed:'person-speed',seatHeight:'person-seat'};
export const personValueError='Invalid person values: height 0.8-2.4 m, part seeds whole numbers from 0, route 2-20 m, speed 0.2-1.8 m/s, seat 0.1 m to 35% of height.';
export const sofaValueError='Invalid sofa values: choose 1, 2 or 3 seats and whole number colour and style seeds from 0 to 2147483647.';

export function createObjectFields({$,selectedRecord,recordById}){
 const treeChoices=Object.entries(treeTypes);
 $('kind').querySelector('[value="tree"]').after(...treeChoices.map(([id,{label}])=>new Option(label,'tree:'+id)));
 for(const [id,{label}] of treeChoices)$('tree-species').add(new Option(label,id));
 const golfGroup=document.createElement('optgroup');
 golfGroup.label='Golf course';
 for(const [kind,label] of Object.entries(golfItems))golfGroup.append(new Option(label,kind));
 $('kind').append(golfGroup);
 const serviceGroup=document.createElement('optgroup');
 serviceGroup.label='Utilities and transport';
 for(const [kind,[label]] of Object.entries(serviceSites))serviceGroup.append(new Option(label,kind));
 $('kind').append(serviceGroup);
 const industrialGroup=$('kind').querySelector('optgroup[label="Commercial and industrial"]');
 industrialGroup.replaceChildren(...Object.entries(industrialItems).map(([kind,[label]])=>new Option(label,kind)),new Option('Pallet','pallet'));
 const interiorGroup=document.createElement('optgroup');
 interiorGroup.label='Interiors';
 interiorGroup.replaceChildren(...Object.entries(interiorItems).map(([kind,[label]])=>new Option(label,kind)));
 $('kind').append(interiorGroup);
 for(const [size,[length,h]] of Object.entries(containerSizes))$('container-size').add(new Option(`${size} (${length} m, ${h} m high)`,size));
 $('container-size').value='20ft';
 for(const colour of Object.keys(containerColours))$('container-colour').add(new Option(colour[0].toUpperCase()+colour.slice(1),colour));
 function containerFields(r){
  const editing=r?.kind==='iso-container';
  $('container-options').hidden=!editing&&$('kind').value!=='iso-container';
  if(editing){
   $('container-size').value=r.containerSize??'20ft';
   $('container-colour').value=r.containerColour??'';
   $('container-doors-open').checked=r.doorsOpen===true;
  }
 }
 function applyContainerOptions(r){
  r.containerSize=$('container-size').value;
  if($('container-colour').value)r.containerColour=$('container-colour').value;
  else delete r.containerColour;
  r.doorsOpen=$('container-doors-open').checked;
 }
 $('kind').addEventListener('change',()=>containerFields(selectedRecord()));
 function lightTruckFields(r){
  const editing=r?.kind==='light-truck';
  $('light-truck-options').hidden=!editing&&$('kind').value!=='light-truck';
  if(editing)$('light-truck-colour').value=r.lightTruckColour??defaultLightTruckColour;
 }
 $('kind').addEventListener('change',()=>lightTruckFields(selectedRecord()));
 function vanFields(r){
  const editing=r?.kind==='van';
  $('van-options').hidden=!editing&&$('kind').value!=='van';
  if(editing)$('van-colour').value=r.vanColour??vanSeedColour(r.seed);
 }
 $('kind').addEventListener('change',()=>vanFields(selectedRecord()));
 function skipFields(r){
  $('skip-options').hidden=r?.kind!=='skip';
  if($('skip-options').hidden)return;
  $('seed').value=r.seed;
  $('skip-colour-seed').value=r.skipColourSeed??0;
 }
 function readSkipFields(r){
  r.seed=$('seed').valueAsNumber;
  r.skipColourSeed=$('skip-colour-seed').valueAsNumber;
 }
 function stackFields(r){
  $('stack-options').hidden=!stackable(r?.kind)&&!stackable($('kind').value);
  const support=r?.supportId===undefined?null:recordById(r.supportId);
  const floor=r?.floorLevel;
  $('stack-support').textContent=support?'Supported by '+support.kind+' / '+support.id+(r.supportSurface==='container-floor'?' · Container floor':floor===undefined?'':' · '+(floor?'Floor '+floor:'Ground floor')):'';
  $('stack-detach').textContent=floor===undefined?'Put on ground':'Detach to terrain';
  $('stack-detach').hidden=!support;
 }
 $('kind').addEventListener('change',()=>stackFields(selectedRecord()));
 let previousPersonHeight=personSettings().height;
 skinTones.forEach((tone,i)=>$('person-skin').add(new Option(`Tone ${i+1}`,tone)));
 $('person-randomise').onclick=()=>{
  const random=limit=>Math.floor(Math.random()*limit);
  for(const key of partSeeds)$(personInputs[key]).value=random(1e6);
  $('person-skin').value=skinTones[random(skinTones.length)];
 };
 function personControls(){
  // Blank optional inputs stay out of the record: looks follow its seed, walking its yaw.
  return Object.fromEntries(Object.entries(personInputs)
   .filter(([key,id])=>!(key==='skinColour'||key==='footpath'||partSeeds.includes(key))||$(id).value.trim()!=='')
   .map(([key,id])=>[key,['gender','pose','skinColour','footpath'].includes(key)?$(id).value.trim():Number($(id).value)]));
 }
 function personPoseFields(){
  const pose=$('person-pose').value;
  $('person-distance').disabled=pose!=='walk'||$('person-footpath').value.trim()!=='';
  $('person-footpath').disabled=pose!=='walk';$('person-speed').disabled=pose!=='walk';$('person-seat').disabled=pose!=='sit';
 }
 $('person-footpath').oninput=personPoseFields;
 function personFields(r){
  $('person-options').hidden=r?.kind!=='person'&&$('kind').value!=='person';
  if($('person-options').hidden)return;
  const p=personSettings(r?.kind==='person'?r.person:undefined);
  for(const [key,id] of Object.entries(personInputs))$(id).value=p[key]??'';
  // A saved tone outside the presets still has to survive Apply.
  if(p.skinColour&&$('person-skin').value!==p.skinColour){
   $('person-skin').add(new Option('Custom',p.skinColour));$('person-skin').value=p.skinColour;
  }
  previousPersonHeight=p.height;$('person-seat').max=p.height*.35;personPoseFields();
  $('person-status').textContent='';
 }
 $('kind').addEventListener('change',()=>personFields(selectedRecord()));
 $('person-pose').onchange=personPoseFields;
 $('person-height').onchange=()=>{
  const height=Number($('person-height').value);
  if(Number.isFinite(height)&&height>0){
   $('person-seat').value=Number($('person-seat').value)*height/previousPersonHeight;
   previousPersonHeight=height;$('person-seat').max=height*.35;
  }
 };
 function previewRug(){
  if($('rug-options').hidden)return;
  const design=rugDesign(Number($('seed').value));
  for(const [id,key] of [['object-colour','light'],['accent-colour','dark']]){
   if($(id+'-lock').checked)design[key]=parseInt($(id).value.slice(1),16);
  }
  const pixels=new Uint8ClampedArray(rugPixels(design).buffer);
  $('rug-preview').getContext('2d').putImageData(new ImageData(pixels,rugWidth,rugLength),0,0);
  $('rug-design').textContent=design.name;
 }
 function rugFields(record){
  $('rug-options').hidden=!isRug(record);
  if(isRug(record)){
   $('seed').value=record.seed;
   previewRug();
  }
 }
 $('seed').addEventListener('input',previewRug);
 $('design-options').addEventListener('input',previewRug);
 $('design-reset').addEventListener('click',()=>queueMicrotask(previewRug));
 $('rug-reroll').onclick=()=>{
  $('seed').value=Math.floor(Math.random()*2147483647);
  $('seed').dispatchEvent(new Event('input',{bubbles:true}));
 };
 function previewSeedPaint(){
  if($('seed-paint').hidden)return;
  const {name,paint}=selectedRecord()?.kind==='barrel'?barrelPaint(Number($('seed').value)):f40Paint(Number($('seed').value));
  $('seed-swatch').style.background='#'+paint.toString(16).padStart(6,'0');
  $('seed-colour').textContent=name;
 }
 $('seed').addEventListener('input',previewSeedPaint);
 function plantFields(r){
  $('plant-options').hidden=!isHouseplant(r?.kind);
  if($('plant-options').hidden)return;
  $('seed').value=r.seed;
  $('pot-seed').value=r.potSeed??0;
  $('pot-colour').value=r.potColour??defaultPotColour;
 }
 function readPlantFields(r){
  r.seed=$('seed').valueAsNumber;
  r.potSeed=$('pot-seed').valueAsNumber;
  r.potColour=$('pot-colour').value;
 }
 function sofaFields(r){
  const active=r?r.kind==='interior-sofa':$('kind').value==='interior-sofa';
  $('sofa-options').hidden=!active;
  $('object-seed-row').hidden=active;
  if(!active)return;
  const settings=sofaSettings(r??{});
  $('sofa-seats').value=String(settings.sofaSeats);
  $('sofa-colour-seed').value=settings.sofaColourSeed;
  $('sofa-style-seed').value=settings.sofaStyleSeed;
 }
 function readSofaFields(r){
  r.sofaSeats=Number($('sofa-seats').value);
  r.sofaColourSeed=$('sofa-colour-seed').valueAsNumber;
  r.sofaStyleSeed=$('sofa-style-seed').valueAsNumber;
 }
 $('kind').addEventListener('change',()=>sofaFields(selectedRecord()));
 function selectionFields(r){
  rugFields(r);
  skipFields(r);
  plantFields(r);
  for(const [field,key] of [['px','x'],['pz','z'],['yaw','yaw'],['seed','seed']])$(field).value=r?(key==='yaw'?r[key]*180/Math.PI:r[key]):'';
  $('object-name').value=r?.name??'';
  $('interior-copy').hidden=!r||r.kind!=='interior-custom'&&!isInteriorItem(r.kind);
  $('interior-elevation-row').hidden=$('interior-copy').hidden||r?.floorLevel===undefined;
  $('interior-elevation').value=r?.interiorElevation??0;
  $('interior-restore').hidden=!r?.removedInterior?.length;
  $('seed-paint').hidden=!['f40','barrel'].includes(r?.kind);
  previewSeedPaint();
  personFields(r);sofaFields(r);containerFields(r);lightTruckFields(r);vanFields(r);stackFields(r);
 }
 return {selectionFields,containerFields,applyContainerOptions,rugFields,skipFields,readSkipFields,plantFields,readPlantFields,sofaFields,readSofaFields,personControls};
}
