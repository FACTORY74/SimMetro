const groups=[
 {id:'roads',label:'Roads',select:'road-type',draw:'road-draw'},
 {id:'airfield',label:'Airfield',select:'airfield-kind',draw:'airfield-draw',items:['runway','taxiway','apron']},
 {id:'patches',label:'Surface patches',select:'patch-kind',draw:'feature-draw',items:['patch-sand','patch-gravel','patch-tarmac']}
];

export function createTerrainPatchPicker({$,setCategory,draw,thumbnail}){
 const picker=$('terrain-patch-picker'),carousel=$('patch-carousel'),categories=$('patch-categories'),tool=$('terrain-patch-tool');
 const tabs=new Map(),cards=new Map(),images=new Map();
 function sync(){
  const group=groups.find(entry=>entry.id===tool.value);
  for(const [id,button] of tabs)button.setAttribute('aria-pressed',String(id===group.id));
  for(const [value,button] of cards)button.setAttribute('aria-pressed',String($(group.draw).disabled&&$(group.select).value===value));
 }
 function show(){
  const group=groups.find(entry=>entry.id===tool.value);
  carousel.replaceChildren();cards.clear();carousel.setAttribute('aria-label',group.label+' TerrainPatch items');
  const items=group.items??[...$(group.select).options].filter(option=>option.value!=='mapped').map(option=>option.value);
  for(const value of items){
   const option=[...$(group.select).options].find(item=>item.value===value);
   const button=document.createElement('button'),image=document.createElement('img'),label=document.createElement('span');
   button.type='button';button.dataset.patch=value;button.title=option.text;
   image.alt='';image.width=160;image.height=96;image.draggable=false;
   if(!images.has(value))images.set(value,thumbnail(group.id,value));
   image.src=images.get(value);label.textContent=option.text;
   button.append(image,label);
   button.onclick=()=>{draw(group.id,value);sync();button.blur();};
   cards.set(value,button);carousel.append(button);
  }
  carousel.scrollLeft=0;sync();
 }
 for(const group of groups){
  const button=document.createElement('button');
  button.type='button';button.textContent=group.label;button.setAttribute('aria-controls','patch-carousel');
  button.onclick=()=>{setCategory(group.id);button.blur();};
  tabs.set(group.id,button);categories.append(button);
  $(group.select).addEventListener('change',sync);
  new MutationObserver(sync).observe($(group.draw),{attributes:true,attributeFilter:['disabled']});
 }
 function scroll(direction){
  carousel.scrollBy({left:direction*Math.max(150,carousel.clientWidth*.75),behavior:'smooth'});
 }
 $('patch-previous').onclick=()=>scroll(-1);
 $('patch-next').onclick=()=>scroll(1);
 return {
  setActive(active){
   picker.hidden=!active;document.body.classList.toggle('terrain-patches-active',active);
   if(active)show();
  }
 };
}
