import * as T from 'three';
import {generate} from '../assets/assets.js';
import {generateObjectGroup} from '../world/object-groups.js';

function groupThumbnail(layout){
 const group=new T.Group();
 for(const item of generateObjectGroup(layout).records){
  const child=generate(item.kind,item.seed).group;
  child.position.set(item.x,0,item.z);child.rotation.y=item.yaw;
  group.add(child);
 }
 return group;
}

export function createObjectPicker({$,renderer:worldRenderer,place,cancel}){
 const picker=$('object-picker'),categories=$('object-categories'),carousel=$('object-carousel'),asset=$('kind');
 const groups=[...asset.querySelectorAll('optgroup')],cards=new Map(),tabs=[];
 const thumbnails=new Map();
 let category=0,pending=false,previews;
 // A small independent canvas avoids resizing the world and its depth
 // buffers for every card. Reuse the device, not the world's scene batches.
 function previewRenderer(){
  const device=worldRenderer.backend.device;
  const renderer=new T.WebGPURenderer({device,forceWebGL:!device,alpha:true,antialias:true});
  renderer.setSize(160,96);
  return renderer.init().then(()=>renderer);
 }
 function thumbnail(renderer,value){
  if(thumbnails.has(value))return thumbnails.get(value);

  const [kind,layout]=value.split(':');
  // The picker fits every model to the same frame. Show different foliage
  // and pot examples so the three plant sizes are easy to distinguish.
  const example={'interior-plant-floor':3,'interior-plant-table':0,'interior-plant-sill':2}[kind];
  const model=kind==='group'?{group:groupThumbnail(layout)}:example===undefined?generate(kind,1,layout):
   generate(kind,example,layout,undefined,undefined,{potSeed:example});
  const {group}=model;
  if(kind==='greenhouse'){
   group.add(model.interior());
   model.setInteriorVisible(1);
  }
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,160/96,.01,1000);
  scene.add(new T.HemisphereLight(0xffffff,0x82978c,2));
  const light=new T.DirectionalLight(0xffffff,3);light.position.set(3,6,5);scene.add(light,group);
  try{
   const bounds=new T.Box3().setFromObject(group.userData.selection||group),centre=bounds.getCenter(new T.Vector3());
   const radius=bounds.getSize(new T.Vector3()).length()/2;
   const distance=radius/Math.sin(T.MathUtils.degToRad(camera.fov/2))*1.12;
   const view=kind==='interior-rug'?new T.Vector3(.32,1,.025):new T.Vector3(1,.65,1.3);
   camera.position.copy(centre).add(view.normalize().multiplyScalar(distance*(kind==='interior-rug'?.72:1)));
   camera.far=Math.max(1000,distance*3);camera.updateProjectionMatrix();camera.lookAt(centre);
   renderer.render(scene,camera);
   const image=renderer.domElement.toDataURL();
   thumbnails.set(value,image);return image;
  }finally{
   group.traverse(object=>{
    for(const resource of object.userData.owned??[])resource.dispose();
    if(object.isInstancedMesh)object.dispose();
   });
  }
 }
 function sync(){
  for(const [value,button] of cards)button.setAttribute('aria-pressed',String(pending&&asset.value===value));
 }
 function show(index){
  category=index;
  for(let i=0;i<tabs.length;i++)tabs[i].setAttribute('aria-pressed',String(i===index));
  carousel.replaceChildren();cards.clear();
  carousel.setAttribute('aria-label',groups[index].label+' objects');
  previews??=previewRenderer();
  for(const option of groups[index].querySelectorAll('option')){
   const button=document.createElement('button'),image=document.createElement('img'),label=document.createElement('span');
   button.type='button';button.dataset.asset=option.value;button.title=option.text;
   image.alt='';image.width=160;image.height=96;image.draggable=false;
   label.textContent=option.text;
   previews.then(renderer=>{
    if(button.isConnected)image.src=thumbnail(renderer,option.value);
   }).catch(error=>console.warn('Preview unavailable',option.value,error));
   button.append(image,label);
   button.onclick=()=>{
    asset.value=option.value;asset.dispatchEvent(new Event('change'));
    place();button.blur();
   };
   cards.set(option.value,button);carousel.append(button);
  }
  carousel.scrollLeft=0;sync();
 }
 for(const [index,group] of groups.entries()){
  const button=document.createElement('button');
  button.type='button';button.textContent=group.label;button.setAttribute('aria-controls','object-carousel');
  button.onclick=()=>{cancel();show(index);button.blur();};
  tabs.push(button);categories.append(button);
 }
 function scroll(direction){
  carousel.scrollBy({left:direction*Math.max(150,carousel.clientWidth*.75),behavior:'smooth'});
 }
 $('object-previous').onclick=()=>scroll(-1);
 $('object-next').onclick=()=>scroll(1);
 asset.addEventListener('change',()=>{
  const index=groups.findIndex(group=>group.contains(asset.selectedOptions[0]));
  if(!picker.hidden&&index!==category)show(index);
  sync();
 });
 return {
  setActive(active){
   picker.hidden=!active;document.body.classList.toggle('objects-active',active);
   if(active)show(category);
  },
  setPlacement(value){pending=value;sync();}
 };
}
