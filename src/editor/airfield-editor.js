import {createFeatureHandles} from '../rendering/features.js';
import {createFillOutline} from '../rendering/fill-outline.js';
import {requireAirfield,surfaceDistance,runwayDesignation,runwayFrame} from '../world/airfield.js';

export function createAirfieldEditor({$,scene,height,get,set,limit,beforeDraw}){
 let active=false,selected=null,pointIndex=0,draft=null,moving=null,automaticElevation=false,origin={x:0,y:0,z:0};
 const level=(x,z)=>get()?.elevation??height(x,z),handles=createFeatureHandles(level),outline=createFillOutline(level);
 scene.add(handles.group,outline.group);handles.group.visible=outline.group.visible=false;
 const message=text=>{$('message').textContent=text;};
 const number=id=>{if($(id).value==='')throw Error('Enter all numeric airfield values.');return Number($(id).value);};
 const current=()=>get()?.surfaces.find(surface=>surface.id===selected);
 function settings(){
  return {elevation:number('airfield-elevation'),magneticVariation:number('airfield-variation')};
 }
 function surfaceSettings(kind){
  return {name:$('airfield-name').value.trim(),surface:$('airfield-material').value,
   ...(kind==='apron'?{}:{width:number('airfield-width')}),...(kind==='runway'?{priority:number('airfield-priority')}:{})};
 }
 function commit(next){
  requireAirfield(next,limit);set(next);refresh();
 }
 function preview(){
  const surface=current(),points=moving?.points??draft?.points??surface?.points??[];
  handles.update(active&&!draft&&surface?{points}:null,`p${pointIndex}`);
  const closed=(draft?.kind??surface?.kind)==='apron';
  outline.update(points.length&&closed?[...points,points[0]]:points);
  handles.rebase(origin);outline.rebase(origin);
  handles.group.visible=outline.group.visible=active;
 }
 function pointFields(){
  const p=current()?.points[pointIndex];
  $('airfield-x').value=p?p.x.toFixed(2):'';$('airfield-z').value=p?p.z.toFixed(2):'';
 }
 function select(id){
  selected=id;pointIndex=0;moving=null;
  const surface=current(),kind=surface?.kind??$('airfield-kind').value;
  if(surface){
   $('airfield-name').value=surface.name;$('airfield-material').value=surface.surface;
   $('airfield-width').value=surface.width??30;$('airfield-priority').value=surface.priority??0;
  }else $('airfield-name').value='';
  $('airfield-width').disabled=kind==='apron';$('airfield-priority').disabled=kind!=='runway';
  refresh();
 }
 function refresh(){
  const airfield=get(),surface=current(),list=$('airfield-list'),points=$('airfield-point');
  if(!surface)selected=null;
  list.replaceChildren(new Option('Choose a surface',''));
  for(const s of airfield?.surfaces??[])list.add(new Option(`${s.kind}: ${s.name}`,s.id));
  list.value=selected??'';
  $('airfield-selection').textContent=surface
   ?`${surface.name} (${surface.kind})`+(surface.kind==='runway'?` - ${runwayDesignation(surface,airfield.magneticVariation).join('/')} - ${Math.round(runwayFrame(surface).length)} m`:'')
   :'No airfield surface selected';
  points.replaceChildren(new Option(surface?'Choose a point':'Select a surface first',''));
  surface?.points.forEach((p,i)=>points.add(new Option(`Point ${i+1}`,String(i))));
  points.value=surface?String(pointIndex):'';pointFields();preview();
 }
 function cancel(){
  if(automaticElevation&&!get())$('airfield-elevation').value='';
  automaticElevation=false;
  draft=null;moving=null;$('airfield-draw').disabled=false;$('airfield-kind').disabled=false;
  $('airfield-finish').disabled=$('airfield-cancel').disabled=true;$('airfield-status').textContent='';preview();
 }
 function snap(point,exclude=-1){
  let best=2,result=point;
  for(const surface of get()?.surfaces??[])for(const [i,p] of surface.points.entries()){
   if(surface.id===selected&&i===exclude)continue;
   const distance=Math.hypot(p.x-point.x,p.z-point.z);
   if(distance<best){best=distance;result={x:p.x,z:p.z};}
  }
  return result;
 }
 function finish(){
  if(!draft)return;
  try{
   const airfield=get(),kind=draft.kind,config=surfaceSettings(kind);
   let id=`airfield-${Date.now()}`,suffix=0;while(airfield?.surfaces.some(s=>s.id===id))id=`airfield-${Date.now()}-${++suffix}`;
   const surface={id,kind,...config,name:config.name||`${kind[0].toUpperCase()+kind.slice(1)} ${(airfield?.surfaces.length??0)+1}`,points:draft.points};
   commit({...settings(),surfaces:[...(airfield?.surfaces??[]),surface]});
   cancel();select(id);message('Airfield surface saved; terrain graded to the shared elevation.');
  }catch(error){message(error.message);}
 }
 $('airfield-draw').onclick=()=>{
  beforeDraw();cancel();select(null);
  draft={kind:$('airfield-kind').value,points:[]};
  $('airfield-width').disabled=draft.kind==='apron';$('airfield-priority').disabled=draft.kind!=='runway';
  $('airfield-draw').disabled=$('airfield-kind').disabled=true;$('airfield-cancel').disabled=false;
  $('airfield-status').textContent=draft.kind==='runway'?'Click the two runway ends.':'Click path points or apron corners, then Finish.';
  preview();
 };
 $('airfield-kind').onchange=()=>{
  cancel();select(null);$('airfield-width').value=$('airfield-kind').value==='taxiway'?18:30;
 };
 $('airfield-elevation').addEventListener('input',()=>{automaticElevation=false;});
 $('airfield-finish').onclick=finish;
 $('airfield-cancel').onclick=()=>{cancel();message('Airfield drawing cancelled.');};
 $('airfield-list').onchange=e=>{cancel();select(e.target.value||null);};
 $('airfield-point').onchange=e=>{if(e.target.value!==''){pointIndex=Number(e.target.value);pointFields();preview();}};
 $('airfield-apply').onclick=()=>{
  try{
   const airfield=get(),surface=current();
   if(!airfield)throw Error('Draw an airfield surface first.');
   commit({...airfield,...settings(),surfaces:airfield.surfaces.map(s=>s===surface?{...s,...surfaceSettings(s.kind)}:s)});
   message('Airfield settings saved.');
  }catch(error){message(error.message);}
 };
 function movePoint(point){
  const airfield=get(),surface=current();
  if(!surface)throw Error('Select an airfield surface first.');
  const points=surface.points.map((p,i)=>i===pointIndex?snap(point,i):p);
  commit({...airfield,surfaces:airfield.surfaces.map(s=>s===surface?{...s,points}:s)});
 }
 $('airfield-move').onclick=()=>{
  try{movePoint({x:number('airfield-x'),z:number('airfield-z')});message('Airfield point moved.');}
  catch(error){message(error.message);}
 };
 $('airfield-delete').onclick=()=>{
  const airfield=get();
  if(!current()){message('Select an airfield surface first.');return;}
  commit({...airfield,surfaces:airfield.surfaces.filter(s=>s.id!==selected)});select(null);message('Surface deleted; natural terrain restored where no airfield remains.');
 };
 return {
  refresh(){
   cancel();selected=null;
   $('airfield-elevation').value=get()?.elevation??'';$('airfield-variation').value=get()?.magneticVariation??0;refresh();
  },
  setActive(value){active=value;if(!value)cancel();preview();},
  cancel,
  escape(){if(!draft&&!moving)return false;cancel();return true;},
  rebase(next){origin={...next};handles.rebase(origin);outline.rebase(origin);},
  mouseDown(ray,hit){
   if(!active)return;
   if(draft){
    if(!hit){message('Choose a point on visible terrain.');return;}
    const point=snap({x:hit.point.x+origin.x,z:hit.point.z+origin.z});
    if(Math.abs(point.x)>limit||Math.abs(point.z)>limit||draft.points.length>=128){message('Keep at most 128 points inside the editing bounds.');return;}
    if(draft.points.some(p=>Math.hypot(p.x-point.x,p.z-point.z)<1)){message('Choose a different point.');return;}
    if(!draft.points.length&&$('airfield-elevation').value===''){
     $('airfield-elevation').value=height(point.x,point.z).toFixed(1);automaticElevation=true;
    }
    if(draft.kind==='runway'&&draft.points.length===2)draft.points[1]=point;
    else draft.points.push(point);
    preview();
    $('airfield-status').textContent=`${draft.points.length} points.`;
    $('airfield-finish').disabled=draft.points.length<(draft.kind==='apron'?3:2);
    if(draft.kind==='runway'&&draft.points.length===2)finish();
    return;
   }
   const marker=ray.intersectObjects(handles.group.children)[0];
   if(marker&&hit){
    pointIndex=Number(marker.object.userData.featurePoint.slice(1));pointFields();preview();
    const p=current().points[pointIndex];
    moving={points:current().points.map(p=>({...p})),x:p.x-hit.point.x-origin.x,z:p.z-hit.point.z-origin.z};return;
   }
   const point=hit&&{x:hit.point.x+origin.x,z:hit.point.z+origin.z};
   const surface=point&&[...(get()?.surfaces??[])].reverse().find(s=>surfaceDistance(s,point.x,point.z)<.01);
   select(surface?.id??null);
  },
  mouseMove(hit){
   if(!moving)return false;
   if(hit){moving.points[pointIndex]={x:hit.point.x+origin.x+moving.x,z:hit.point.z+origin.z+moving.z};preview();}
   return true;
  },
  mouseUp(){
   if(!moving)return;
   const point=moving.points[pointIndex];moving=null;
   try{movePoint(point);message('Airfield point moved.');}
   catch(error){message(error.message);preview();}
  }
 };
}
