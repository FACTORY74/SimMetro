import {streetDesigns,propDesign,hex} from '../world/prop-design.js';

export function designControls($){
 const channels=[['object-colour','objectColour'],['accent-colour','accentColour'],['foliage-colour','foliageColour']];
 const labels={person:['Top','Bottoms'],house:['Wall','Roof'],'interior-rug':['Yarn 1','Yarn 2']};
 let kind;
 function refresh(){
  const design=Object.hasOwn(streetDesigns,kind)?propDesign(kind,Number($('seed').value),{planterStyle:$('planter-style').value||undefined,planting:$('planting').value||undefined}):null;
  for(const [id,key] of channels){
   const primary=key==='objectColour',foliage=key==='foliageColour';
   $(id).classList.toggle('automatic',!design&&!$(id+'-lock').checked);
   if(!$(id+'-lock').checked)$(id).value=design?hex(foliage?design.foliage:primary?design.paint:design.accent):primary?'#987753':'#39555b';
   $(id+'-label').textContent=(foliage?'Foliage':design?streetDesigns[kind][primary?2:3]:
    labels[kind]?.[primary?0:1]??(primary?'Primary':'Accent'))+
    ($(id+'-lock').checked?'':' (auto)');
  }
 }
 function show(record){
  kind=record?.kind;
  $('design-options').hidden=!kind||kind==='group';
  for(const id of ['planter-style-row','planting-row','foliage-row'])$(id).hidden=kind!=='planter';
  $('planting').value=record?.planting??'';
  $('planter-style').value=record?.planterStyle??'';
  for(const [id,key] of channels){
   $(id+'-lock').checked=!!record?.[key];
   if(record?.[key])$(id).value=record[key];
  }
  refresh();
 }
 function read(record){
  for(const [id,key] of channels){
   if((key!=='foliageColour'||record.kind==='planter')&&$(id+'-lock').checked)record[key]=$(id).value;
   else delete record[key];
  }
  if(record.kind==='planter'&&$('planter-style').value)record.planterStyle=$('planter-style').value;
  else delete record.planterStyle;
  if(record.kind==='planter'&&$('planting').value)record.planting=$('planting').value;
  else delete record.planting;
  return record;
 }
 for(const [id] of channels){
  $(id).addEventListener('input',()=>{$(id+'-lock').checked=true;refresh();});
  $(id+'-lock').addEventListener('change',refresh);
 }
 $('design-reset').onclick=()=>{
  for(const [id] of channels)$(id+'-lock').checked=false;
  refresh();
 };
 $('design-reroll').onclick=()=>{
  $('seed').value=1+Math.floor(Math.random()*2147483646);
  if(kind==='interior-sofa')$('sofa-style-seed').value=$('seed').value;
  $('seed').dispatchEvent(new Event('input',{bubbles:true}));
 };
 $('seed').addEventListener('input',refresh);
 $('planter-style').addEventListener('change',refresh);
 $('planting').addEventListener('change',refresh);
 return {show,read};
}
