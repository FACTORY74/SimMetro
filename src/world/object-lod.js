import {industrialSpec} from './industrial.js';
import {windowOpening} from './building-windows.js';

// Pixel sizes, independent of world scale. A mast stays detailed longer
// than a barrel. Separate thresholds prevent chatter at a boundary.
export function objectLevel(pixels,previous=0){
 if(pixels<(previous===3?1.8:1.2))return 3;
 if(pixels<(previous>=2?16:12))return 2;
 if(pixels<(previous>=1?55:45))return 1;
 return 0;
}

// Bound the detail distances on high-DPI screens too, so even a large hall
// gets cheaper before the 380 m unload boundary. Zoom extends both ranges.
// Only real subpixel objects qualify for complete removal from the image.
export function distanceLevel(diameter,distance,focal,zoom,previous){
 const pixels=focal*diameter/Math.max(.01,distance);
 const level=objectLevel(pixels,previous);
 const metres=distance/zoom;
 const medium=Math.min(150,22+diameter*11),far=Math.min(320,80+diameter*35);
 if(metres>far*(previous>=2?.9:1))return Math.max(2,level);
 if(metres>medium*(previous>=1?.9:1))return Math.max(1,level);
 return level;
}

// Preserve the current mixture when a moving camera reverses or skips levels.
export function advanceObjectLod(state,target,dt){
 if(state.target!==target){
  state.start=state.weights.slice();
  state.target=target;
  state.elapsed=0;
 }
 state.elapsed=Math.min(.6,state.elapsed+Math.max(0,dt));
 const t=state.elapsed/.6;
 for(let i=0;i<4;i++)state.weights[i]=state.start[i]*(1-t)+(i===target?t:0);
 return state.weights;
}

const metal=0x838d90,black=0x303639,glass=0x324855,white=0xd9ddda,wood=0xac8254,yellow=0xe4a723;
const finishes={
 'tool-chest':[0xb73828,black],'utility-cabinet':[0x485c51,metal],transformer:[0x657776,black],
 'wheelie-bin':[0x36533f,0x27412e],dumpster:[0x357061,black],'litter-bin':[0x4d6359,black],
 crate:[wood,0xd6ab70],pallet:[wood,0xc7a378],postbox:[0xb72d27,0x8e231f],
 'timber-stack':[0xbf945b,0xd5ae78],'covered-load':[0x30687b,0x427e8c],
 'wheel-stop':[black,yellow],'k-rail':[0xa2a19b,0xc6c3bc],planter:[wood,0x527947]
};

// Render-only primitives in the generator's local metres. These never take
// part in picking, collision, support rays or the saved world.
export function objectShapes(r,size,level){
 const {kind:k}=r,{w,h,d,plan,paint,roof}=size,mid=level===1,parts=[];
 const add=(colour,x,y,z,w,h,d,shape='box',rz=0,rx=0,ry=0)=>parts.push({colour,x,y,z,w,h,d,shape,rz,rx,ry});
 const body=(c,y,height,width=w,depth=d,shape)=>add(c,0,y,0,width,height,depth,shape);
 if(plan){
  const a=plan.architecture,base=size.base??0;
  if(plan.floorBounds){
   for(const [i,b] of plan.floorBounds.entries()){
    const thickness=plan.rise+(i?0:base),y=(i+1)*plan.rise;
    const x=(b.x1+b.x2)/2,z=(b.z1+b.z2)/2;
    add(paint,x,y-thickness/2,z,b.x2-b.x1,thickness,b.z2-b.z1);
    add(roof,x,y+.05,z,b.x2-b.x1+.15,.1,b.z2-b.z1+.15);
   }
  }else body(paint,(h-base)/2,h+base);
  if(k==='house'||k==='industrial-hall'&&!a.flat){
   const cross=plan.roof==='cross',runs=a?.runs??1,span=(cross?d:w)/runs;
   const rise=k==='house'?(plan.roof==='hip'?1.65:1.95):span*a.pitch/2;
   for(let i=0;i<runs;i++)add(roof,(i+.5-runs/2)*span,h+rise/2,0,span+.15,rise,(cross?w:d)+.3,'gable',0,0,cross?Math.PI/2:0);
  }else if(!plan.floorBounds)body(roof,h+.09,.18,w+.22,d+.22);
  if(mid){
   // Use the real window schedule for small facades. Large warehouses
   // keep a strip per elevation rather than hundreds of individual panes.
   if(plan.windows.length<=64||plan.floorBounds){
    for(const p of plan.windows){
     const o=windowOpening(plan,p);
     add(glass,o.x,o.y,o.z,o.side?.08:o.width,o.height,o.side?o.width:.08);
    }
   }else for(const s of [-1,1])for(let i=0;i<plan.levels;i++){
    const y=i*plan.rise+Math.min(2,plan.rise*.55);
    add(glass,0,y,s*d/2,w*.71,1.14,.06);
    add(glass,s*w/2,y,0,.06,1.14,d*.72);
   }
   add(black,0,1.2,d/2+.04,1.5,2.4,.12);
   if(k==='industrial-hall')add(a.accent,a.shutterX,1.75,d/2+.05,a.shutterWidth,3.5,.15);
  }
 }else if(size.vehicle){
  const tall=k==='lorry'||k==='van';
  body(paint,h*.36,h*.48);
  add(tall?paint:glass,0,h*.77,-d*.06,w*.88,h*.44,d*(tall?.8:.61),tall?'box':'cab');
  if(mid){
   const tyre=Math.min(w*.36,h*.49);
   for(const s of [-1,1])add(black,0,tyre/2,s*d*.32,tyre,w*1.01,tyre,'round',Math.PI/2);
   if(tall)add(glass,0,h*.73,d*.34,w*.86,h*.28,.06);
   else add(paint,0,h*.98,-d*.06,w*.76,h*.06,d*.36);
  }
  if(size.lamps)for(const s of [-1,1]){
   add(0xfff3cc,s*w*.28,h*.49,d*.5,w*.21,.2,.06,'light');
   add(0xff2412,s*w*.28,h*.49,-d*.5,w*.21,.2,.06,'light');
  }
 }else if(size.boat){
  body(0x3b5262,.52,1.45,w,d);
  add(white,0,1.77,-d*.08,w*.85,1.1,d*.76);
  if(mid)add(glass,0,2.68,-d*.13,w*.66,.86,d*.46);
 }else if(size.aircraft){
  const y=k==='a320'?3.5:1.4;
  body(white,y,d*.105,d*.105,d);
  body(white,y*.87,.22,w,d*.17);
  add(0x355478,0,y+d*.077,-d*.42,.22,d*.16,d*.14);
  if(mid)add(white,0,y,-d*.4,w*.36,.15,d*.08);
 }else if(k==='tree'||k==='shrub'){
  if(k==='tree')body(0x614934,h*.25,h*.5,w*.065,d*.065);
  body(0x45653c,h*.6,h*.8,w,d,'crown');
  if(mid)add(0x567747,w*.15,h*.68,d*.12,w*.69,h*.58,d*.72,'crown');
 }else if(k==='person'){
  body(0x364354,h*.43,h*.86,.46,.32);
  if(mid)body(0xbd906d,h*.92,h*.16,.25,.25);
 }else if(k==='barrel'||k==='fuel-tank'||k==='bollard'){
  const barrel=k==='barrel',c=barrel?industrialSpec(r):{paint:k==='bollard'?yellow:white,band:black};
  const width=barrel?.59:k==='bollard'?.2:4;
  body(c.paint,h*.5,h,width,width,'round');
  if(mid)body(c.band,h*.5,h*.27,width*1.02,width*1.02,'round');
 }else if(k==='skip'){
  body(0xd18a18,.69,1.32,3.5,1.67,'skip');
  if(mid)body(0x614421,1.35,.03,3.26,1.48);
 }else if(k==='iso-container'){
  const c=industrialSpec(r).paint;
  body(c,h/2,h);
  if(mid)for(const s of [-1,1])add(black,s*w*.32,h/2,d/2,.07,h*.93,.07);
 }else if(k==='wind-turbine'){
  body(white,10,20,1.12,1.12,'round');
  if(mid)add(white,0,20,0,1.7,1.6,3.5,'head');
  for(let i=0;i<3;i++){
   const a=i*Math.PI*2/3;
   add(white,-Math.sin(a)*5,Math.cos(a)*5,0,.55,9.35,.21,'blade',a);
  }
 }else if(k==='cell-tower'){
  for(const s of [-1,1])add(0xaa5544,s*.87,10,0,.26,21,.34,'box',s*.06);
  body(white,21,3,1.3,1.3);
  if(mid)for(let i=1;i<=6;i++)body(metal,i*3,.21,3-i*.3,1.2);
 }else if(k==='solar-array'){
  add(0x173557,0,1.68,0,4.64,.13,4.05,'box',0,.436);
  if(mid)for(const s of [-1,1])add(metal,s*1.7,.8,0,.14,1.6,.14);
 }else if(k==='lamppost'){
  body(metal,2.1,4.2,.13,.13);
  if(mid)add(0xffdfa0,.38,4.06,0,.84,.16,.22);
  add(0xffdfa0,.62,4.02,0,.38,.24,.32,'light');
 }else if(['road-sign','warning-sign','entry-sign'].includes(k)){
  body(metal,h*.45,h*.9,.1,.1);
  body(k==='warning-sign'?yellow:0x466c90,h-.28,w*.12+.43,w,.1);
 }else if(['storage-rack','security-panel','bike-rack'].includes(k)){
  for(const s of [-1,1])add(black,s*(w/2-.05),h/2,0,.1,h,.12);
  const n=mid?3:2;
  for(let i=0;i<n;i++)body(k==='storage-rack'?wood:metal,.09+i*(h-.18)/(n-1),.1);
 }else if(k==='bench'||k==='picnic-table'){
  body(wood,k==='bench'?.5:.78,.14,w,k==='bench'?.55:.8);
  body(black,.25,.5,w*.76,.35);
  if(k==='bench'&&mid)add(wood,0,.82,-.23,w,.42,.1);
 }else if(k==='bicycle'){
  body(0x537989,.65,.12,1.35,.12);
  for(const s of [-1,1])add(black,s*.65,.36,0,.64,.64,.09,'crown');
 }else if(k==='entry-steps'){
  body(0xa0a09b,.21,.42);
  if(mid)for(const s of [-1,1]){
   add(yellow,s*.87,1.32,0,.06,.06,d,'box',0,.4);
   for(const t of [-1,1])add(metal,s*.87,.85-t*.12,t*.56,.05,.94-t*.24,.05);
  }
 }else if(k==='pipe-stack'){
  for(let i=0;i<(mid?3:1);i++)add(metal,0,.48,(i-1)*(mid?.39:0),mid?.47:.82,w,mid?.47:1.1,'round',Math.PI/2);
 }else{
  const [c,top]=finishes[k]??[metal,black];
  body(c,h*.5,h);
  if(mid)body(top,h*.91,h*.19,w*1.02,d*1.02);
 }
 return parts;
}
