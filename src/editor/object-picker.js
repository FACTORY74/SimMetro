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

export function createObjectPicker({$,place,cancel}){
 const picker=$('object-picker'),categories=$('object-categories'),carousel=$('object-carousel'),asset=$('kind');
 const groups=[...asset.querySelectorAll('optgroup')],cards=new Map(),tabs=[];
 const thumbnails=new Map();
 let category=0,pending=false,renderer;
 function thumbnail(value){
  if(thumbnails.has(value))return thumbnails.get(value);
  if(!renderer){
   renderer=new T.WebGLRenderer({alpha:true,antialias:true});
   renderer.setSize(160,96);renderer.setPixelRatio(1);
  }
  const [kind,layout]=value.split(':'),group=kind==='group'?groupThumbnail(layout):generate(kind,1,layout).group;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,160/96,.01,1000);
  scene.add(new T.HemisphereLight(0xffffff,0x82978c,2));
  const light=new T.DirectionalLight(0xffffff,3);light.position.set(3,6,5);scene.add(light,group);
  try{
   const bounds=new T.Box3().setFromObject(group.userData.selection||group),centre=bounds.getCenter(new T.Vector3());
   const radius=bounds.getSize(new T.Vector3()).length()/2;
   const distance=radius/Math.sin(T.MathUtils.degToRad(camera.fov/2))*1.12;
   camera.position.copy(centre).add(new T.Vector3(1,.65,1.3).normalize().multiplyScalar(distance));
   camera.far=Math.max(1000,distance*3);camera.updateProjectionMatrix();camera.lookAt(centre);
   renderer.render(scene,camera);
   const image=renderer.domElement.toDataURL();
   thumbnails.set(value,image);return image;
  }finally{
   group.traverse(object=>{for(const resource of object.userData.owned??[])resource.dispose();});
   renderer.renderLists.dispose();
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
  for(const option of groups[index].querySelectorAll('option')){
   const button=document.createElement('button'),image=document.createElement('img'),label=document.createElement('span');
   button.type='button';button.dataset.asset=option.value;button.title=option.text;
   image.alt='';image.width=160;image.height=96;image.draggable=false;
   image.src=thumbnail(option.value);label.textContent=option.text;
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
