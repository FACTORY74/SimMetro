import {rng} from './world.js';

export const officeSpecs={
 studio:{w:20,d:12,rise:3.8},
 suites:{w:18,d:16,rise:3.5},
 hub:{w:24,d:14,rise:3.4}
};
const salts={studio:17431,suites:38273,hub:91367};
const palettes=[
 [0xd6c6ab,0xb4804c,0x34434a],[0x535f68,0xd9dedb,0xa77245],
 [0x495253,0xc29861,0x273b40],[0xd8dcd8,0x557c7b,0x31464e],
 [0xba8067,0xe2d2b2,0x3c474c],[0xb9c2a8,0x73684c,0x303c36],
 [0x738b99,0xd1b183,0x293d54],[0xe2dace,0x8e6150,0x57534c]
];
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));

export function officeArchitecture(id,seed){
 const base=officeSpecs[id],random=rng((seed|0)^salts[id]);
 const integer=(lo,hi)=>lo+Math.floor(random()*(hi-lo+1));
 const w=base.w+2*integer(0,5),d=base.d+2*integer(0,4);
 const levels=id==='studio'?1:integer(2,id==='suites'?4:3);
 const floorBounds=[{x1:-w/2,x2:w/2,z1:-d/2,z2:d/2}];
 for(let level=1;level<levels;level++){
  const b=floorBounds[level-1];
  floorBounds.push({
   x1:Math.min(-6.5,b.x1+integer(0,4)/2),x2:Math.max(6.5,b.x2-integer(0,4)/2),
   z1:Math.min(-6.5,b.z1+integer(0,2)/2),z2:Math.max(4.5,b.z2-integer(2,5)/2)
  });
 }
 const scheme=palettes[integer(0,palettes.length-1)];
 function tint(colour){
  const brightness=.82+random()*.32,warmth=integer(-9,9);
  const channel=(shift,adjust)=>clamp(Math.round(((colour>>shift)&255)*brightness+adjust),0,255);
  return channel(16,warmth)*65536+channel(8,0)*256+channel(0,-warmth);
 }
 return {seed,w,d,rise:base.rise,levels,floorBounds,mirror:random()<.5,
  colours:{wall:tint(scheme[0]),accent:tint(scheme[1]),frame:tint(scheme[2])},
  canopyDepth:1+integer(0,5)/4,canopyWidth:id==='studio'?w*(.6+random()*.3):4.5+random()*2,
  roofLift:.4+random()*.8,bandHeight:.18+random()*.3,windowSpan:3+random()*3.5,
  glazingHeight:2.05+random()*.65};
}

export function officeFloor(g,id,level,architecture){
 const bounds=architecture.floorBounds[level],random=rng((architecture.seed|0)^salts[id]^Math.imul(level+1,7919));
 const {room,wall,windows}=g,{x1,x2,z1,z2}=bounds,rooms=[],links=[];
 const halfStep=(lo,hi)=>lo+Math.floor(random()*((hi-lo)*2+1))/2;
 const bay=(type,a,b,c,d,name)=>{
  const r=room(type,level,a,b,c,d,name);rooms.push(r);return r;
 };
 const link=(a,b,width=1.3,centre)=>links.push({a,b,width,centre});
 let entry;
 if(id==='studio'){
  const lobby=halfStep(3,3.5),front=z2-halfStep(4.5,5.5),back=front-2;
  const wcWidth=halfStep(3,4),breakWidth=halfStep(4,5),workEnd=x2-wcWidth-breakWidth;
  entry=bay('lobby',-lobby,lobby,front,z2,'Entrance lounge');
  const gallery=bay('hall',x1,x2,back,front,'Cross-gallery');
  const frontTypes=architecture.mirror?['meeting','reception']:['reception','meeting'];
  const reception=bay(frontTypes[0],x1,-lobby,front,z2);
  const meeting=bay(frontTypes[1],lobby,x2,front,z2);
  const work=[];
  if(random()<.55){
   const split=halfStep(x1+5,workEnd-5);
   work.push(bay('work',x1,split,z1,back,'Open studio'),
    bay(random()<.5?'private':'work',split,workEnd,z1,back));
  }else work.push(bay('work',x1,workEnd,z1,back,'Open studio'));
  const kitchen=bay('break',workEnd,x2-wcWidth,z1,back,'Kitchen / break');
  const wc=bay('wc',x2-wcWidth,x2,z1,back,'WC');
  link(entry,gallery,2.4,0);
  for(const r of [reception,meeting,...work,kitchen,wc])link(gallery,r,1.4,r.x);
 }else{
  const rear=z1+2.2;
  entry=bay(level?'landing':'lobby',-2,2,rear,z2,level?'Stair gallery':'Reception hall');
  const wc=bay('wc',-2,2,z1,rear,'WC');link(entry,wc,1.1,0);
  const wings=id==='suites'?(level?[['private','work'],['meeting','break']]:[['meeting','reception'],['work','private']])
   :level?[['work','meeting'],['work','break']]:[['work'],['break','meeting','reception']];
  if(id==='hub'&&!level&&random()<.5)wings[0].push('work');
  for(const types of wings)if(types.length===2&&random()<.5)types.reverse();
  if(architecture.mirror)wings.reverse();
  for(const [side,types] of wings.entries()){
   const cut=halfStep(Math.max(z1+4.5,-1.5),Math.min(z2-4.5,1.5));
   const cuts=types.length===1?[z1,z2]:types.length===2?[z1,cut,z2]:[z1,-2,2,z2];
   for(const [index,type] of types.entries()){
    const lo=cuts[index],hi=cuts[index+1];
    const r=bay(type,side?2:x1,side?x2:-2,lo,hi,
     type==='work'?(id==='hub'?'Project studio':'Team office'):type==='private'?'Private office':undefined);
    const overlap=Math.max(lo,rear),desired=hi===z2?Math.max(3,hi-3):hi<=1.5?Math.min(-2.9,(overlap+hi)/2):(overlap+hi)/2;
    const door=clamp(desired,overlap+.75,hi-.75);
    link(entry,r,type==='reception'?2:1.3,door);
   }
  }
 }
 for(const a of rooms)for(const b of rooms){
  const axis=a.x2===b.x1?'z':a.z2===b.z1?'x':null;
  if(!axis)continue;
  const lo=Math.max(a[axis+'1'],b[axis+'1']),hi=Math.min(a[axis+'2'],b[axis+'2']);
  if(hi<=lo)continue;
  const door=links.find(l=>l.a===a&&l.b===b||l.a===b&&l.b===a);
  wall(level,axis,axis==='z'?a.x2:a.z2,lo,hi,false,
   door?[a,b,door.centre??(lo+hi)/2,door.width]:null);
 }
 for(const r of rooms){
  for(const [side,touches,centre,length,at] of [
   ['front',r.z2===z2,r.x,r.w,z2],['back',r.z1===z1,r.x,r.w,z1],
   ['left',r.x1===x1,r.z,r.d,x1],['right',r.x2===x2,r.z,r.d,x2]
  ]){
   if(!touches||side==='front'&&!level&&r===entry)continue;
   const wet=r.type==='wc';
   const count=wet?1:Math.max(1,Math.floor(length/architecture.windowSpan));
   const span=(length-1)/count,width=wet?1.1:span-.3;
   for(let i=0;i<count;i++)windows.push({level,side,at,centre:centre+(i-(count-1)/2)*span,width,
    height:wet?.7:architecture.glazingHeight,y:wet?2.3:1.7,wet});
  }
 }
 return entry;
}

export function officeRoofs(bounds){
 return bounds.flatMap((b,level)=>{
  const next=bounds[level+1];
  const rectangles=next?[
   [b.x1,next.x1,b.z1,b.z2],[next.x2,b.x2,b.z1,b.z2],
   [next.x1,next.x2,b.z1,next.z1],[next.x1,next.x2,next.z2,b.z2]
  ]:[[b.x1,b.x2,b.z1,b.z2]];
  return rectangles.filter(([x1,x2,z1,z2])=>x2>x1&&z2>z1)
   .map(([x1,x2,z1,z2])=>({level,x:(x1+x2)/2,z:(z1+z2)/2,w:x2-x1,d:z2-z1}));
 });
}
