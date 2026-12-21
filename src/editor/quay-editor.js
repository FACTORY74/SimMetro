import {createFeatureHandles} from '../rendering/features.js';
import {createFillOutline} from '../rendering/fill-outline.js';
import {requireQuays,quayAt,quayEdgeEffects} from '../world/quays.js';

export function createQuayEditor({$,scene,get,getAirfield,set,limit,beforeDraw}){
 let active=false,selected=null,pointIndex=0,draft=null,moving=null,origin={x:0,y:0,z:0};
 const current=()=>get().find(q=>q.id===selected);
 const level=()=>Number($('quay-elevation').value)||current()?.elevation||1.2;
 const handles=createFeatureHandles(level),outline=createFillOutline(level),waterOutline=createFillOutline(level,0x52ffff),
  neutralOutline=createFillOutline(level,0xb9c0c4),edgeOutline=createFillOutline(()=>level()+.15,0xff8a45);
 const views=[handles,outline,waterOutline,neutralOutline,edgeOutline];
 const effectNames={none:'No outside effect',blend:'Blend land',dredge:'Wall + dredge'};
 function withEffects(quay,edgeEffects){
  const {waterfront,...rest}=quay;
  return {...rest,edgeEffects};
 }
 scene.add(...views.map(view=>view.group));
 const message=text=>{$('message').textContent=text;};
 const number=id=>{if($(id).value==='')throw Error('Enter all numeric quay values.');return Number($(id).value);};
 function settings(){
  return {name:$('quay-name').value.trim(),elevation:number('quay-elevation'),dredgeDepth:number('quay-depth'),dredgeWidth:number('quay-width')};
 }
 function preview(){
  const q=current(),points=moving?.points??draft??q?.points??[];
  handles.update(active&&!draft&&q?{points}:null,`p${pointIndex}`);
  if(q&&!draft){
   const segments={blend:[],dredge:[],none:[]},effects=quayEdgeEffects(q);
   points.forEach((p,i)=>segments[effects[i]].push(p,points[(i+1)%points.length]));
   outline.update(segments.blend,true);waterOutline.update(segments.dredge,true);neutralOutline.update(segments.none,true);
  }else{outline.update([]);waterOutline.update([]);neutralOutline.update(points.length?[...points,points[0]]:[]);}
  edgeOutline.update(q&&!draft?[points[pointIndex],points[(pointIndex+1)%points.length]]:[]);
  for(const view of views){view.rebase(origin);view.group.visible=active;}
 }
 function pointFields(){
  const q=current(),p=q?.points[pointIndex];
  $('quay-x').value=p?p.x.toFixed(2):'';$('quay-z').value=p?p.z.toFixed(2):'';
  $('quay-edge-effect').value=q?quayEdgeEffects(q)[pointIndex]:'none';
  $('quay-edge-effect').disabled=!q;
 }
 function refresh(){
  const q=current(),list=$('quay-list'),points=$('quay-point');
  list.replaceChildren(new Option('Choose a quay',''));
  for(const quay of get())list.add(new Option(quay.name,quay.id));
  list.value=selected??'';
  points.replaceChildren(new Option(q?'Choose a corner / outgoing edge':'Select a quay first',''));
  const effects=q?quayEdgeEffects(q):[];
  q?.points.forEach((p,i)=>points.add(new Option(`Edge ${i+1} to ${(i+1)%q.points.length+1}: ${effectNames[effects[i]]}`,String(i))));
  points.value=q?String(pointIndex):'';
  const count=effect=>effects.filter(e=>e===effect).length;
  $('quay-selection').textContent=q?`${q.name} - ${count('blend')} blend / ${count('dredge')} dredge / ${count('none')} neutral edges`:'No quay selected';
  $('quay-edge-hint').textContent=q
   ?count('dredge')===q.points.length?'Every edge dredges. Clear all edge effects, then set Blend land on the land-side and Wall + dredge on the sea-side.'
    :'Yellow = Blend land; cyan = Wall + dredge; grey = No outside effect. Selected edge = orange. Choose an effect, then Apply.'
   :'New edges have no outside effect. After drawing, set Blend land on the land-side and Wall + dredge on the sea-side.';
  $('quay-clear-effects').disabled=!q;
  pointFields();preview();
 }
 function select(id){
  selected=id;pointIndex=0;moving=null;
  const q=current();
  if(q){
   $('quay-name').value=q.name;$('quay-elevation').value=q.elevation;
   $('quay-depth').value=q.dredgeDepth;$('quay-width').value=q.dredgeWidth;
  }
  refresh();
 }
 function cancel(){
  draft=null;moving=null;$('quay-draw').disabled=false;
  $('quay-finish').disabled=$('quay-cancel').disabled=true;$('quay-status').textContent='';preview();
 }
 function commit(next){
  requireQuays(next,limit,getAirfield());set(next);refresh();
 }
 function movePoint(point){
  const q=current();if(!q)throw Error('Select a quay first.');
  commit(get().map(s=>s===q?{...s,points:s.points.map((p,i)=>i===pointIndex?point:p)}:s));
 }
 $('quay-draw').onclick=()=>{
  beforeDraw();cancel();select(null);$('quay-name').value='';draft=[];
  $('quay-draw').disabled=true;$('quay-cancel').disabled=false;
  $('quay-status').textContent='Click at least three quay corners, then Finish. Edges start with no outside effect; set their effects after saving.';preview();
 };
 $('quay-finish').onclick=()=>{
  if(!draft)return;
  try{
   const config=settings();let id=`quay-${Date.now()}`,suffix=0;
   while(get().some(q=>q.id===id))id=`quay-${Date.now()}-${++suffix}`;
   commit([...get(),{id,...config,name:config.name||`Quay ${get().length+1}`,points:draft,edgeEffects:draft.map(()=>'none')}]);
   cancel();select(id);message('Apron saved without outside terrain effects. Select each edge, choose Blend land, Wall + dredge or No outside effect, then Apply.');
  }catch(error){message(error.message);}
 };
 $('quay-cancel').onclick=()=>{cancel();message('Quay drawing cancelled.');};
 $('quay-list').onchange=e=>{cancel();select(e.target.value||null);};
 $('quay-point').onchange=e=>{if(e.target.value!==''){pointIndex=Number(e.target.value);pointFields();preview();}};
 $('quay-apply').onclick=()=>{
  try{
   const q=current();if(!q)throw Error('Select a quay first.');
   commit(get().map(s=>s===q?{...withEffects(s,quayEdgeEffects(s).map((effect,i)=>i===pointIndex?$('quay-edge-effect').value:effect)),...settings()}:s));
   message('Quay settings saved; terrain and walls updated.');
  }catch(error){message(error.message);}
 };
 $('quay-clear-effects').onclick=()=>{
  try{
   const q=current();if(!q)throw Error('Select a quay first.');
   commit(get().map(s=>s===q?withEffects(s,s.points.map(()=>'none')):s));
   message('All outside edge effects removed; apron retained. Set Blend land or Wall + dredge only where needed.');
  }catch(error){message(error.message);}
 };
 $('quay-move').onclick=()=>{
  try{movePoint({x:number('quay-x'),z:number('quay-z')});message('Quay corner moved.');}
  catch(error){message(error.message);}
 };
 $('quay-delete').onclick=()=>{
  try{
   if(!current())throw Error('Select a quay first.');
   commit(get().filter(q=>q.id!==selected));select(null);message('Quay deleted; underlying terrain edits restored.');
  }catch(error){message(error.message);}
 };
 $('quay-elevation').addEventListener('input',preview);
 return {
  refresh(){cancel();select(null);},
  setActive(value){active=value;if(!value)cancel();preview();},
  cancel,
  escape(){if(!draft&&!moving)return false;cancel();return true;},
  rebase(next){origin={...next};preview();},
  mouseDown(ray,hit){
   if(!active)return;
   if(draft){
    if(!hit){message('Choose a point on visible terrain.');return;}
    const point={x:hit.point.x+origin.x,z:hit.point.z+origin.z};
    if(Math.abs(point.x)>limit||Math.abs(point.z)>limit||draft.length>=64){message('Keep at most 64 corners inside the editing bounds.');return;}
    if(draft.some(p=>Math.hypot(p.x-point.x,p.z-point.z)<.1)){message('Choose a distinct corner.');return;}
    draft.push(point);preview();$('quay-status').textContent=`${draft.length} corners.`;
    $('quay-finish').disabled=draft.length<3;return;
   }
   const marker=ray.intersectObjects(handles.group.children)[0];
   if(marker&&hit){
    pointIndex=Number(marker.object.userData.featurePoint.slice(1));pointFields();preview();
    const p=current().points[pointIndex];
    moving={points:current().points.map(p=>({...p})),x:p.x-hit.point.x-origin.x,z:p.z-hit.point.z-origin.z};return;
   }
   select(hit?quayAt(get(),hit.point.x+origin.x,hit.point.z+origin.z)?.id??null:null);
  },
  mouseMove(hit){
   if(!moving)return false;
   if(hit){moving.points[pointIndex]={x:hit.point.x+origin.x+moving.x,z:hit.point.z+origin.z+moving.z};preview();}
   return true;
  },
  mouseUp(){
   if(!moving)return;
   const point=moving.points[pointIndex];moving=null;
   try{movePoint(point);message('Quay corner moved.');}
   catch(error){message(error.message);preview();}
  }
 };
}
