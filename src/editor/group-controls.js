import {generateObjectGroup,groupLabels,groupFootprint} from '../world/object-groups.js';
import {drawTerrainPatches} from '../rendering/terrain-patches.js';

export function createGroupControls($){
 const asset=$('kind'),tab=document.createElement('optgroup');
 tab.label='Object groups';
 for(const [key,label] of Object.entries(groupLabels))tab.append(new Option(label,'group:'+key));
 asset.append(tab);
 const fields=['angle','seed','density','condition','spacing'],saved=$('group-saved');
 const store='simmetro-yard-presets-v1';
 let presets=[];
 try{
  const data=JSON.parse(localStorage.getItem(store));
  if(Array.isArray(data))presets=data.filter(p=>p&&Object.hasOwn(groupLabels,p.kind)&&fields.every(f=>Number.isFinite(p[f])));
 }catch{/* Browser storage can be disabled. Built-in groups still work. */}
 function options(){
  saved.replaceChildren(new Option('Load preset',''),...presets.map((p,i)=>new Option(p.name,String(i))));
  saved.hidden=!presets.length;
 }
 options();
 const values=()=>Object.fromEntries(fields.map(f=>[f,Number($('group-'+f).value)]));
 function plan(anchor={}){
  const {angle,seed,density,condition,spacing}=values();
  if(!['angle','seed'].every(f=>$('group-'+f).value&&$('group-'+f).checkValidity())){
   $('group-summary').textContent='Enter a rotation and a positive whole seed.';return null;
  }
  return generateObjectGroup(asset.value.split(':')[1],{...anchor,yaw:$('group-wall').checked?0:angle*Math.PI/180,seed,density,condition,spacing});
 }
 function preview(){
  const active=asset.value.startsWith('group:');
  $('group-options').hidden=!active;
  if(!active)return;
  $('group-angle').disabled=$('group-rotate').disabled=$('group-wall').checked;
  const result=plan();
  if(!result)return;
  const {features,records}=result,ctx=$('group-plan').getContext('2d');
  ctx.fillStyle='#1b3036';ctx.fillRect(0,0,320,180);
  const half=Math.max(...records.map(r=>{
   const {w,d}=groupFootprint(r);
   return Math.hypot(r.x,r.z)+Math.hypot(w,d)/2;
  }),...features.flatMap(f=>f.points.map(p=>Math.hypot(p.x,p.z))));
  const scale=82/half;
  ctx.save();ctx.translate(160,90);ctx.scale(scale,scale);
  ctx.save();ctx.translate(-12,-12);
  drawTerrainPatches(ctx,features,{x:-12,z:-12,size:24},1);
  ctx.restore();
  for(const r of records){
   const {w,d}=groupFootprint(r);
   ctx.save();ctx.translate(r.x,r.z);ctx.rotate(-r.yaw);
   ctx.fillStyle='#82c6c3';ctx.fillRect(-w/2,-d/2,w,d);
   ctx.strokeStyle='#132227';ctx.lineWidth=.6/scale;ctx.strokeRect(-w/2,-d/2,w,d);
   ctx.restore();
  }
  ctx.restore();
  ctx.fillStyle='#ffcb65';ctx.fillRect(154,89,12,2);ctx.fillRect(159,84,2,12);
  $('group-summary').textContent=records.length+' objects · '+features.length+' patches · '+(320/scale).toFixed(1)+' m view';
  $('group-condition').parentElement.hidden=!['group:waste','group:maintenance'].includes(asset.value);
 }
 asset.addEventListener('change',preview);
 $('group-wall').onchange=preview;
 for(const field of fields)$('group-'+field).oninput=preview;
 $('group-reroll').onclick=()=>{$('group-seed').value=1+Math.floor(Math.random()*2147483647);preview();};
 $('group-rotate').onclick=()=>{$('group-angle').value=(values().angle+90)%360;preview();};
 $('group-save').onclick=()=>{
  if(!plan())return;
  const kind=asset.value.split(':')[1],name=prompt('Preset name',groupLabels[kind])?.trim();
  if(!name)return;
  const next=[...presets.filter(p=>p.name!==name),{kind,name,wall:$('group-wall').checked,...values()}];
  try{localStorage.setItem(store,JSON.stringify(next));presets=next;options();}
  catch{$('message').textContent='Could not save the preset in this browser.';}
 };
 saved.onchange=()=>{
  const p=presets[saved.value];
  if(!p)return;
  for(const f of fields)$('group-'+f).value=p[f];
  $('group-wall').checked=!!p.wall;
  asset.value='group:'+p.kind;asset.dispatchEvent(new Event('change'));saved.value='';
 };
 return {plan};
}
