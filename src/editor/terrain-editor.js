import * as T from 'three';

import {covers,finishes,materials} from '../world/land-use.js';

const hints={
 paint:'Drag to paint cover. Strength controls coverage. Restore removes paint. Water bed changes texture only.',
 smooth:'Drag to soften bumps and hollows. Hold still for more smoothing.',
 raise:'Drag to raise the ground. Hold still to build height.',
 lower:'Drag to lower the ground. Hold still to dig deeper.',
 level:'Press at the height you want, then drag or hold to level towards it. Lower Strength for a gentler blend.'
};

export function createTerrainEditor({$,canvas,scene,camera,origin,tiles,height,edits,landUse,protectedAt,preview,commit}){
 const enabled=$('terrain-enabled'),toolbar=$('terrain-toolbar'),slider=$('terrain-radius'),strengthSlider=$('terrain-strength');
 const picker=$('terrain-cover');
 for(const c of covers){
  const children=finishes.filter(f=>f.parent===c.code);
  if(!children.length){picker.add(new Option(c.label,c.code));continue;}
  const group=document.createElement('optgroup');
  group.label=c.label;
  group.append(new Option(c.label,c.code),...children.map(f=>new Option(f.label,f.code)));
  picker.append(group);
 }
 picker.add(new Option('Restore reference',0));
 picker.onchange=()=>{finish();tool='paint';sync();picker.blur();};
 const tools=[...toolbar.querySelectorAll('[data-sculpt]')];
 const undo=$('terrain-undo'),redo=$('terrain-redo'),hint=$('terrain-hint');
 const ray=new T.Raycaster(),pointer=new T.Vector2();
 let active=false,tool='raise',radius=Number(slider.value),strength=Number(strengthSlider.value)/100,inside=false,painting=false;
 let last=null,hover=null,elapsed=0,dirty=true;
 const cameraMatrix=new T.Matrix4();

 // The footprint follows the ground. Draw the rim on top of vegetation
 // so the tool remains visible even over grass and shallow water.
 const segments=96,geometry=new T.RingGeometry(.96,1,segments);
 const rim=new T.Mesh(geometry,new T.MeshBasicMaterial({color:0x55ffff,side:T.DoubleSide,
  transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));
 rim.frustumCulled=false;rim.renderOrder=100;rim.visible=false;scene.add(rim);
 function show(point){
  rim.visible=!!point;
  if(!point)return;
  const positions=geometry.attributes.position;
  for(let i=0;i<=segments;i++){
   const a=i*Math.PI*2/segments;
   for(let j=0;j<2;j++){
    const r=radius-(j?0:Math.max(.15,.028*radius));
    const x=point.x+r*Math.cos(a),z=point.z+r*Math.sin(a);
    positions.setXYZ(i+j*(segments+1),x-origin.x,height(x,z)+.08-origin.y,z-origin.z);
   }
  }
  positions.needsUpdate=true;
  rim.material.color.setHex(protectedAt(point.x,point.z)?0xffb45c:painting?0xffffff:0x52ffff);
 }
 function pick(){
  if(!inside)return null;
  ray.setFromCamera(pointer,camera);
  const hit=ray.intersectObjects(Array.from(tiles.values(),entry=>entry.g.children[0]),false)
   .find(h=>h.faceIndex<h.object.userData.surfaceFaces);
  if(!hit)return null;
  return {x:hit.point.x+origin.x,z:hit.point.z+origin.z};
 }
 function sync(){
  toolbar.hidden=!active||!enabled.checked;
  document.body.classList.toggle('terrain-active',!toolbar.hidden);
  for(const b of tools)b.setAttribute('aria-pressed',String(b.dataset.sculpt===tool));
  $('paint-swatch').style.fill=materials.find(c=>c.code===Number(picker.value))?.color??'none';
  $('level-help').hidden=tool!=='level';
  undo.disabled=!edits.canUndo;redo.disabled=!edits.canRedo;
  hint.textContent=enabled.checked?hints[tool]:'Terrain editing paused. Enable it to use the brush.';
  if(toolbar.hidden){inside=false;hover=null;show(null);}
 }
 function finish(cancel=false){
  if(!painting)return;
  // A quick drag can end between preview frames. Apply its last segment
  // before recording the stroke, without adding a second dab on a click.
  if(!cancel&&inside){
   const end=dirty?pick():hover;
   if(end&&end!==last)paint(end,Math.max(.15,elapsed*4));
   if(!painting)return;
  }
  painting=false;last=null;
  const bounds=edits.finish(cancel);
  if(bounds)commit(bounds,!cancel);
  sync();dirty=true;
 }
 function paint(p,amount){
  if(!p){last=null;return;}
  const from=last??p,dist=Math.hypot(p.x-from.x,p.z-from.z);
  const count=Math.max(1,Math.ceil(dist/(radius*.32)));
  // Break discontinuous jumps (e.g. teleporting during a stroke).
  const steps=dist>Math.max(200,8*radius)?1:count;
  let changed=false;
  try{
   for(let i=1;i<=steps;i++){
    const x=from.x+(p.x-from.x)*i/steps,z=from.z+(p.z-from.z)*i/steps;
    if(edits.stamp(x,z,radius,amount/Math.min(steps,3),protectedAt,strength))changed=true;
   }
  }catch(error){
   finish(true);hint.textContent=error.message;return;
  }
  if(changed){
   const pad=radius+2;
   preview({painting:tool==='paint',minX:Math.min(from.x,p.x)-pad,maxX:Math.max(from.x,p.x)+pad,
    minZ:Math.min(from.z,p.z)-pad,maxZ:Math.max(from.z,p.z)+pad});
  }
  last=p;
 }
 function move(event){
  const rect=canvas.getBoundingClientRect();
  pointer.set((event.clientX-rect.left)*2/rect.width-1,1-(event.clientY-rect.top)*2/rect.height);
  inside=true;dirty=true;
 }
 canvas.addEventListener('mousemove',event=>{if(!toolbar.hidden)move(event);});
 canvas.addEventListener('mouseleave',()=>{inside=false;hover=null;last=null;show(null);});
 function down(event){
  if(toolbar.hidden||painting)return;
  move(event);hover=pick();
  if(!hover)return;
  if(protectedAt(hover.x,hover.z)){
   hint.textContent='Airfields and quays are protected. Edit the structure to change its height.';return;
  }
  const target=height(hover.x,hover.z);
  edits.begin(tool,tool==='paint'?Number(picker.value):target);painting=true;elapsed=0;
  hint.textContent=tool==='level'?'Levelling to '+target.toFixed(2)+' m':hints[tool];
  paint(hover,.35);show(hover);dirty=false;cameraMatrix.copy(camera.matrixWorld);
 }
 function update(dt){
  if(toolbar.hidden||!inside)return;
  const moved=dirty||!cameraMatrix.equals(camera.matrixWorld);
  if(moved){
   cameraMatrix.copy(camera.matrixWorld);dirty=false;hover=pick();
  }
  if(painting){
   elapsed+=dt;
   if(elapsed>=.07&&(tool!=='level'||hover!==last||strength<1)){
    paint(hover,elapsed*4);elapsed=0;show(hover);
   }
  }
  if(moved)show(hover);
  if(moved&&hover&&!painting){
   const label=landUse.materialAt(hover.x,hover.z)?.label??'Unclassified';
   hint.textContent=protectedAt(hover.x,hover.z)?'Airfields and quays are protected.':
    hints[tool]+' '+label+' / '+height(hover.x,hover.z).toFixed(2)+' m';
  }
 }
 function history(back){
  if(painting){finish(true);return;}
  const bounds=back?edits.undo():edits.redo();
  if(bounds)commit(bounds,true);
  sync();dirty=true;
 }
 for(const b of tools)b.onclick=()=>{tool=b.dataset.sculpt;sync();b.blur();};
 slider.oninput=()=>{radius=Number(slider.value);$('terrain-size').textContent=radius+' m';dirty=true;};
 slider.onchange=()=>slider.blur();
 strengthSlider.oninput=()=>{strength=Number(strengthSlider.value)/100;$('terrain-strength-value').textContent=strengthSlider.value+'%';};
 strengthSlider.onchange=()=>strengthSlider.blur();
 enabled.onchange=()=>{finish();sync();enabled.blur();};
 undo.onclick=()=>history(true);redo.onclick=()=>history(false);
 return {
  down,finish,update,
  setActive(value){finish();active=value;sync();},
  reset(){finish(true);sync();dirty=true;},
  key(event){
   if(!active)return false;
   if(event.code==='Escape'){
    if(event.repeat)return true;
    if(painting)finish(true);
    else{enabled.checked=false;sync();}
    return true;
   }
   if((event.ctrlKey||event.metaKey)&&['KeyZ','KeyY'].includes(event.code)){
    history(event.code==='KeyZ'&&!event.shiftKey);return true;
   }
   return event.code==='Delete';
  }
 };
}
