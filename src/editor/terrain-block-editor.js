import * as T from 'three';
import {createFeatureHandles} from '../rendering/features.js';
import {createFillOutline} from '../rendering/fill-outline.js';
import {terrainBlock,isTerrainBlock,quayAt} from '../world/quays.js';

export function createBlockEditor({$,scene,get,set,limit,beforeDraw}){
 const list=$('block-list'),height=$('block-height'),name=$('block-name'),finish=$('block-material');
 let active=false,selected=null,draft=null,drag=null,index=0,origin={x:0,y:0,z:0};
 const current=()=>get().find(item=>item.id===selected);
 const status=text=>{$('block-status').textContent=text;};
 const level=()=>height.valueAsNumber>=0?height.valueAsNumber:current()?.elevation??0;
 const handles=createFeatureHandles(level),outline=createFillOutline(level,0x65e4d1);
 const views=[outline,handles];
 scene.add(...views.map(v=>v.group));
 function preview(){
  const block=current(),points=draft??drag?.points??block?.points??[];
  outline.update(active&&points.length?[...points,points[0]]:[]);
  handles.update(active&&isTerrainBlock(block)?{points}:null,'p'+index);
  for(const v of views){
   v.rebase(origin);v.group.visible=active;
   for(const child of v.group.children){
    child.material.depthTest=false;child.material.depthWrite=false;child.renderOrder=v===handles?102:101;
    if(child.isMesh)child.scale.setScalar(v===handles?.56:.2);
   }
  }
 }
 function sync(){
  const q=current();
  $('block-draw').hidden=!!draft;list.disabled=!!draft;
  $('block-drawing').hidden=!draft;
  $('block-back').disabled=!draft?.length;
  $('block-finish').disabled=!draft||draft.length<3;
  $('block-apply').hidden=!q;
  $('block-apply').textContent=isTerrainBlock(q)?'Apply changes':'Convert quay to TerrainBlock';
  $('block-corners').hidden=!isTerrainBlock(q);
  if(draft)status(draft.length+' corners. Click at least three points, then Finish. Escape cancels.');
  else if(isTerrainBlock(q))status('Drag a corner or enter its coordinates below.');
  else if(q)status('Conversion keeps the footprint and top height and removes automatic grading and dredging.');
  else status('Leave Top blank for 1 m above the first point, or enter an absolute elevation.');
  const p=q?.points[index];
  if(p){
   $('block-point').value=String(index);
   $('block-x').value=p.x.toFixed(3);$('block-z').value=p.z.toFixed(3);
  }
  preview();
 }
 function select(id){
  selected=id;draft=drag=null;index=0;
  const q=current();
  list.replaceChildren(new Option('New block',''));
  for(const item of get())list.add(new Option((isTerrainBlock(item)?'':'Quay / ')+item.name,item.id));
  list.value=q?.id??'';
  name.value=q?.name??'';height.value=q?.elevation??'';finish.value=q?.material??'concrete';
  $('block-point').replaceChildren(...(q?.points??[]).map((p,i)=>new Option(String(i+1),String(i))));
  sync();
 }
 function save(points,existing=current()){
  try{
   if(!Number.isFinite(height.valueAsNumber))throw Error('Enter the top elevation.');
   const id=existing?.id??'block-'+(crypto.randomUUID?.()??Date.now());
   const block=terrainBlock({id,points,name:name.value.trim()||'Block '+(get().filter(isTerrainBlock).length+1),
    elevation:height.valueAsNumber,material:finish.value});
   const corner=index;
   set(existing?get().map(q=>q===existing?block:q):[...get(),block]);
   select(id);index=corner;sync();status('TerrainBlock saved.');
  }catch(error){preview();status(error.message);}
 }
 function move(point){
  const q=current();if(!isTerrainBlock(q))return;
  save(q.points.map((p,i)=>i===index?point:p),q);
 }
 function cancel(){if(draft)select(null);else{drag=null;sync();}}
 list.onchange=()=>select(list.value||null);
 height.oninput=preview;
 $('block-draw').onclick=()=>{
  beforeDraw();
  if(current()){
   const material=finish.value,top=height.value;
   select(null);finish.value=material;height.value=top;
  }
  draft=[];sync();
 };
 $('block-back').onclick=()=>{draft?.pop();sync();};
 $('block-cancel').onclick=cancel;
 $('block-finish').onclick=()=>{if(draft?.length>=3)save(draft);};
 $('block-apply').onclick=()=>{const q=current();if(q)save(q.points);};
 $('block-point').onchange=e=>{index=Number(e.target.value);sync();};
 $('block-move').onclick=()=>move({x:$('block-x').valueAsNumber,z:$('block-z').valueAsNumber});
 $('block-delete').onclick=()=>{
  if(!isTerrainBlock(current()))return;
  try{set(get().filter(q=>q.id!==selected));select(null);status('Block removed. Original ground restored.');}
  catch(error){status(error.message);}
 };
 function planePoint(ray,y){
  const p=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),origin.y-y),new T.Vector3());
  return p&&{x:p.x+origin.x,z:p.z+origin.z};
 }
 return {
  setActive(value){active=value;if(!value)cancel();else select(selected);preview();},
  refresh(){select(null);},
  rebase(next){origin={...next};preview();},
  escape(){if(!draft&&!drag)return false;cancel();return true;},
  mouseDown(ray,hit){
   if(draft){
    if(!hit){status('Click visible terrain or water.');return;}
    if(height.value==='')height.value=Math.max(1,hit.point.y+origin.y+1).toFixed(1);
    const p=planePoint(ray,level());
    if(!p||Math.abs(p.x)>limit||Math.abs(p.z)>limit){status('Look down from above the top height and stay inside the island editing area.');return;}
    if(draft.length>=64||draft.some(a=>Math.hypot(a.x-p.x,a.z-p.z)<.1)){status('Use up to 64 distinct corners. Finish to close the polygon.');return;}
    draft.push(p);sync();return;
   }
   const marker=ray.intersectObjects(handles.group.children)[0];
   if(marker&&isTerrainBlock(current())){
    index=Number(marker.object.userData.featurePoint.slice(1));
    const start=planePoint(ray,level()+.9);
    if(start)drag={start,points:current().points.slice()};
    sync();return;
   }
   select(hit?hit.object.userData.terrainBlock??quayAt(get(),hit.point.x+origin.x,hit.point.z+origin.z)?.id??null:null);
  },
  mouseMove(ray){
   if(!drag)return false;
   const p=planePoint(ray,level()+.9),a=current().points[index];
   if(p){drag.points[index]={x:a.x+p.x-drag.start.x,z:a.z+p.z-drag.start.z};preview();}
   return true;
  },
  mouseUp(){
   if(!drag)return;
   const p=drag.points[index];drag=null;
   if(p!==current().points[index])move(p);
  }
 };
}
