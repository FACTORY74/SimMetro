import {housePlans,buildHousePlan} from '../world/house-plans.js';
import {commercialPlans,buildCommercialPlan} from '../world/commercial-plans.js';
import {windowOpening} from '../world/building-windows.js';
import {hallPlans,defaultHall,validHall} from '../world/hall-plans.js';

import {greenhousePlans,defaultGreenhouse,validGreenhouse} from '../world/greenhouse.js';

import {shedPlans,shedMaterials,defaultShed,validShed,shedDoorsOpen,setShedDoorCollision} from '../world/garden-shed.js';

export const shedSettings=$=>({width:$('shed-width').valueAsNumber,length:$('shed-length').valueAsNumber,material:$('shed-material').value});
const greenhouseFields=Object.keys(defaultGreenhouse);
export const greenhouseDimensions=$=>Object.fromEntries(greenhouseFields.map(key=>[key,$('greenhouse-'+key).valueAsNumber]));
const hallFields=['width','length','floors'];
export const hallDimensions=$=>Object.fromEntries(hallFields.map(key=>[key,$('hall-'+key).valueAsNumber]));

const equipment={
 checkout:'#ac5c3f',supply:'#acb8c5',gondola:'#679791',chiller:'#82b4ce',rail:'#987b95',display:'#d7aa74',lampStand:'#d7aa74',
 machine:'#547a7a',conveyor:'#c77839',rack:'#a9b7c2',pallet:'#ce9c63',bench:'#9fb9b6',locker:'#849aa5'};
const label=p=>p.beds?p.beds+'-bed '+p.name:p.name;

export function setupBuildingPreview($){
 const layout=$('house-plan'),asset=$('kind'),levels=$('plan-levels');
 const kinds=new Map([['house',housePlans]]);
 for(const p of commercialPlans){
  if(!kinds.has(p.kind))kinds.set(p.kind,[]);
  kinds.get(p.kind).push(p);
 }
 const industrial=document.createElement('optgroup');
 industrial.label='Industrial buildings';
 asset.querySelector('optgroup').after(industrial);
 industrial.append(...['warehouse','factory'].map(kind=>asset.querySelector('[value="'+kind+'"]')));
 for(const [kind,plans] of kinds){
  const generic=asset.querySelector('[value="'+kind+'"]');
  const prefix={house:'',office:'Office · ',cafe:'Café · ',factory:'Factory · ',retail:'Shop · ',warehouse:'Warehouse · '}[kind];
  generic.after(...plans.map(p=>new Option(prefix+label(p),kind+':'+p.id)));
 }
 let level=0,kind;
 industrial.append(new Option('Industrial hall from seed','industrial-hall'));
 for(const p of hallPlans)industrial.append(new Option(p.name,p.kind+':'+p.id));
 kinds.set('industrial-hall',hallPlans);
 const greenhouses=document.createElement('optgroup');
 greenhouses.label='Greenhouses';
 industrial.after(greenhouses);
 greenhouses.append(new Option('Greenhouse from seed','greenhouse'),
  ...greenhousePlans.map(p=>new Option(p.name,'greenhouse:'+p.id)));
 kinds.set('greenhouse',greenhousePlans);
 kinds.set('garage',[]);
 kinds.set('garden-shed',shedPlans);
 for(const [id,name] of Object.entries(shedMaterials))$('shed-material').append(new Option(name,id));
 $('shed-material').value=defaultShed.material;
 const metres=feet=>Math.round(feet*30.48)/100;
 const sizes=[[5,4],[6,4],[7,5],[8,6],[8,8],[10,6],[10,8],[12,8],[12,10],[16,8]];
 const size=$('shed-size');
 for(const [w,d] of sizes)size.append(new Option(w+' ? '+d,[metres(w),metres(d)].join(',')));
 function setShed(s){
  $('shed-width').value=s.width;$('shed-length').value=s.length;$('shed-material').value=s.material;
  size.value=[s.width,s.length].join(',');
  if(size.selectedIndex<0)size.value='';
 }
 size.onchange=()=>{
  if(!size.value)return;
  const [width,length]=size.value.split(',').map(Number);
  setShed({width,length,material:$('shed-material').value});refresh();
 };
 for(const field of ['width','length'])$('shed-'+field).oninput=()=>{
  size.value='';refresh();
 };
 function setGreenhouse(dimensions){
  for(const key of greenhouseFields)$('greenhouse-'+key).value=dimensions[key];
 }
 for(const key of greenhouseFields)$('greenhouse-'+key).oninput=()=>{if(kind==='greenhouse')refresh();};
 $('greenhouse-home').onclick=()=>{setGreenhouse(defaultGreenhouse);refresh();};
 $('greenhouse-commercial').onclick=()=>{setGreenhouse({width:12,length:30,height:5});refresh();};
 function refresh(){
  const seed=Number($('seed').value),id=layout.value||undefined;
  const shed=kind==='garden-shed'?shedSettings($):undefined;
  if(shed&&!validShed(shed)){
   $('plan-caption').textContent='Choose width 1.5?6 m and length 1.2?10 m.';
   $('plan-preview').replaceChildren();levels.replaceChildren();return;
  }
  const hall=kind==='industrial-hall'?hallDimensions($):undefined;
  const greenhouse=kind==='greenhouse'?greenhouseDimensions($):undefined;
  if(greenhouse&&!validGreenhouse(greenhouse)){
   $('plan-caption').textContent='Choose width 2-48 m, length 2-96 m and height 2.3-12 m.';
   $('plan-preview').replaceChildren();levels.replaceChildren();return;
  }
  if(hall&&!validHall(hall)){
   $('plan-caption').textContent='Choose a width of 8–64 m, length of 8–96 m and 1–6 whole floors.';
   $('plan-preview').replaceChildren();levels.replaceChildren();return;
  }
  const plan=kind==='house'?buildHousePlan(seed,id):buildCommercialPlan(kind,seed,id,shed??greenhouse??hall);
  if(shed)setShedDoorCollision(plan,$('shed-doors-open').checked);
  level=Math.min(level,plan.levels-1);
  $('plan-caption').textContent=label(plan)+' · '+plan.w+' × '+plan.d+' m';
  levels.hidden=plan.levels===1;
  levels.replaceChildren();
  for(let i=0;i<plan.levels;i++){
   const button=document.createElement('button');
   button.type='button';
   button.textContent=i===0?'Ground':kind==='house'?'Upstairs':'Floor '+i;
   button.setAttribute('aria-pressed',String(i===level));
   button.onclick=()=>{level=i;refresh();levels.children[i].focus();};
   levels.append(button);
  }
  $('plan-preview').replaceChildren(drawPlan(plan,level));
 }
 $('shed-doors-open').onchange=refresh;
 layout.onchange=refresh;
 for(const key of hallFields)$('hall-'+key).oninput=()=>{if(kind==='industrial-hall')refresh();};
 $('shed-reroll').onclick=$('hall-reroll').onclick=()=>{
  $('seed').value=1+Math.floor(Math.random()*2147483647);
  $('seed').dispatchEvent(new Event('input',{bubbles:true}));
 };
 $('seed').oninput=()=>{if(kinds.has(kind)&&(!layout.value||kind==='garden-shed'||kind==='office'||kind==='industrial-hall'||kind==='greenhouse'))refresh();};
 return record=>{
  kind=record?.kind;
  $('shed-options').hidden=kind!=='garden-shed';
  if(kind==='garden-shed'){
   setShed(record.shed??defaultShed);
   $('shed-doors-open').checked=shedDoorsOpen(record);
  }
  $('greenhouse-options').hidden=kind!=='greenhouse';
  if(kind==='greenhouse')setGreenhouse(record.greenhouse??defaultGreenhouse);
  $('hall-options').hidden=kind!=='industrial-hall';
  if(kind==='industrial-hall'){
   for(const key of hallFields)$('hall-'+key).value=(record.hall??defaultHall)[key];
  }
  $('house-options').hidden=!kinds.has(kind);
  $('office-seed-help').hidden=kind!=='office';
  if(!kinds.has(kind))return;
  layout.replaceChildren(new Option('From seed',''),...kinds.get(kind).map(p=>new Option(label(p),p.id)));
  layout.value=record.housePlan??record.commercialPlan??'';
  level=0;
  refresh();
 };
}

function drawPlan(plan,level){
 function svg(tag,attrs){
  const element=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(attrs))element.setAttribute(key,value);
  return element;
 }
 const {w,d,industrial}=plan,ink='#213335';
 const root=svg('svg',{viewBox:[-w/2-.32,-d/2-.32,w+.64,d+(industrial?1.8:1.05)].join(' '),role:'img',
  'aria-label':label(plan)+(level?' floor '+level:' ground floor')});
 for(const r of plan.roofs??[])if(r.level===level-1){
  rect(r.x,r.z,r.w,r.d,'#d6ddd9');
  if(Math.min(r.w,r.d)>1.5)text(r.x,r.z,'Roof',.33);
 }
 function rect(x,z,width,height,fill){
  root.append(svg('rect',{x:x-width/2,y:z-height/2,width,height,fill}));
 }
 function text(x,y,name,size=.39){
  const t=svg('text',{x,y:y+size*.31,'text-anchor':'middle','font-size':size,fill:ink,'font-weight':600});
  t.textContent=name;root.append(t);
 }
 for(const r of plan.rooms.filter(r=>r.level===level)){
  const core=['hall','landing','lobby'].includes(r.type);
  const wet=['bathroom','utility','wc','store'].includes(r.type)||plan.kind==='cafe'&&r.type==='kitchen';
  const bay=industrial&&['receiving','dispatch'].includes(r.type);
  const colour=bay?'#f5e6cc':core?'#eee7d8':wet?'#cde5e4':r.type==='bedroom'?'#e5e7d6':'#fffdf7';
  rect(r.x,r.z,r.w,r.d,colour);
  if(plan.furniture){
   for(const item of plan.furniture)if(item.room===r.id){
    const colour=equipment[item.type]??(item.type==='counter'?'#ba7452':item.type==='chair'?'#a7c3bd':'#d6c6ad');
    rect(item.x,item.z,item.w,item.d,colour);
    if(item.type==='Growing bench'){
     const count=Math.max(2,Math.floor(item.d/.53));
     for(let i=0;i<count;i++)root.append(svg('circle',{cx:item.x,cy:item.z+item.d*((i+.5)/count-.5),r:.12,fill:'#45804d'}));
    }
    if(item.type==='conveyor'){
     const horizontal=item.w>item.d,length=Math.max(item.w,item.d);
     for(let i=-length/2+.32;i<length/2;i+=.5){
      rect(item.x+(horizontal?i:0),item.z+(horizontal?0:i),horizontal?.09:item.w-.21,horizontal?item.d-.21:.09,'#f7d4a6');
     }
    }
    if(item.type==='counter'||item.type==='checkout'){
     const name=svg('text',{x:item.x,y:item.z+.12,'font-size':.36,'font-weight':600,'text-anchor':'middle',
      fill:'#fff',transform:item.d>item.w?'rotate(-90 '+item.x+' '+item.z+')':''});
     name.textContent=item.type==='counter'?'Counter':'Till';root.append(name);
    }
   }
   const maxSize=industrial?.83:plan.kind==='retail'?.52:plan.kind==='office'?.55:.39;
   const size=Math.min(maxSize,(r.w-.22)/(r.name.length*.55+.55));
   const y=core?r.z2-1:r.type==='seating'?(plan.id==='bistro'?1.21:1.02):r.z;
   const width=Math.min(r.w-.18,(r.name.length*.55+.6)*size);
   rect(r.x,y,width,size*1.34,'#fffdf7');
   text(r.x,y,r.name,size);
  }else text(r.x,core?d/2-1:r.z,r.name,core||r.name.length>6?.33:.39);
 }
 for(const s of plan.flights)if(s.level===level||s.level+1===level){
  const step=(s.start-s.end)/s.count;
  rect(s.x,0,s.w,s.start-s.end,'#cfc3af');
  for(let i=0;i<=s.count;i++)rect(s.x,s.end+step*i,s.w,.032,ink);
  rect(s.x,0,s.w,.65,'#f6f3eb');
  text(s.x,0,s.level===level?'UP':'DN',plan.kind?.43:.32);
 }
 for(const b of plan.walls)if(b.level===level)rect(b.x,b.z,b.w,b.d,ink);
 for(const p of plan.windows)if(p.level===level){
 const {x,z,side}=windowOpening(plan,p);
 rect(x,z,side?.1:p.width,side?p.width:.1,'#a8d6e5');
 }
 if(industrial)for(const bay of plan.rooms.filter(r=>r.type==='receiving'||r.type==='dispatch'))
  rect(bay.x,Math.sign(bay.z)*d/2,4.35,.24,'#81939c');
 if(plan.kind==='garage'){
  for(const p of plan.connections)text(p.x,p.z+.39,p.z<0?'Rear':'Entry',.3);
 }else if(!level)text(0,d/2+(industrial?.78:.39),'↑ Entry',industrial?.8:plan.kind==='office'||plan.kind==='retail'?.5:.33);
 return root;
}
