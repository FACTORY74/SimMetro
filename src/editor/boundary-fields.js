import {boundaryStyles,boundaryDesign,edgingStyles} from '../world/boundary-design.js';

export function boundaryControls($,commit){
 const seed=$('boundary-seed'),finish=$('boundary-finish');
 const channels=[['boundary-body','objectColour'],['boundary-accent','accentColour']];
 const edging=$('bed-edging');
 const option=s=>new Option(s[0].toUpperCase()+s.slice(1),s);
 edging.replaceChildren(...edgingStyles.map(option));
 let kind;
 function read(f){
  if(!boundaryStyles(f.kind))return f;
  f.seed=seed.valueAsNumber;
  if(f.kind==='flower-bed')f.edging=edging.value;
  if(finish.value)f.finish=finish.value;else delete f.finish;
  for(const [id,key] of channels){
   if($(id+'-lock').checked)f[key]=$(id).value;else delete f[key];
  }
  return f;
 }
 function refresh(){
  const design=boundaryDesign(read({kind}));
  const wall=kind.endsWith('wall');
  $('boundary-body-label').textContent=wall?'Masonry':'Foliage';
  $('boundary-accent-label').textContent=wall?'Coping':(kind==='flower-bed'||design.finish==='flowering')?'Flowers':'New growth';
  for(const [id,key] of channels)$(id).value=design[key];
 }
 function show(type,feature){
  kind=type;
  const styles=boundaryStyles(kind);
  $('boundary-options').hidden=!styles;
  if(!styles)return;
  $('bed-edging-row').hidden=kind!=='flower-bed';
  $('boundary-finish-label').textContent=kind==='flower-bed'?'Planting':'Finish';
  edging.value=feature?.edging??'stone';
  finish.replaceChildren(new Option('From seed',''),...styles.map(option));
  finish.value=feature?.finish??'';
  seed.value=feature?.seed??1;
  for(const [id,key] of channels){
   $(id+'-lock').checked=!!feature?.[key];
   if(feature?.[key])$(id).value=feature[key];
  }
  refresh();
 }
 function change(){
  if(!seed.value||!seed.validity.valid)seed.value=1;
  refresh();commit();
 }
 edging.onchange=seed.onchange=finish.onchange=change;
 for(const [id] of channels){
  $(id).onchange=()=>{$(id+'-lock').checked=true;change();};
  $(id+'-lock').onchange=change;
 }
 $('boundary-reroll').onclick=()=>{seed.value=Math.floor(Math.random()*2147483647);change();};
 $('boundary-reset').onclick=()=>{
  for(const [id] of channels)$(id+'-lock').checked=false;
  change();
 };
 return {show,read};
}
