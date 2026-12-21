import {rng} from './world.js';
import {industrialSpec,isIndustrial} from './industrial.js';
import {rectanglesOverlap} from './driving.js';
import {generateParking} from './parking.js';

export const groupLabels={
 waste:'Waste collection',loading:'Loading bay',entrance:'Staff entrance',
 maintenance:'Maintenance area',electrical:'Electrical installation',
 containers:'Container yard',parking:'Staff parking',storage:'Outdoor storage'
};

// Coordinates are metres relative to the clicked anchor. The working side
// faces +Z. Keep the front open for collection, delivery and maintenance.
export function generateObjectGroup(kind,{id='preview',x=0,z=0,yaw=0,seed=1,density=1,condition=.7,spacing=1}={}){
 const records=[],features=[],random=rng(seed),c=Math.cos(yaw),s=Math.sin(yaw);
 // Mirror the entire arrangement together. Independent jitter would break
 // fence joins, door clearance and the alignment of cars with their bays.
 const side=random()<.5?-1:1;
 const world=(u,v)=>({x:x+c*u+s*v,z:z-s*u+c*v});
 let slot=0;
 function add(kind,u,v,angle=0,optional=false){
  const key=slot++,choice=random(),paint=1+Math.floor(random()*100000);
  if(optional&&choice>density)return;
  records.push({kind,id:id+'-o'+key,...world(side*u*spacing,v*spacing),yaw:yaw+side*angle,seed:paint});
 }
 function patch(kind,u,v,w,d){
  const points=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>world(u*spacing+a*w/2,v*spacing+b*d/2));
  const feature={id:id+'-p'+features.length,kind:'patch-'+kind,points};
  features.push(feature);
  return feature;
 }
 function stain(u,v){
  if(condition>=1)return;
  // Even the smallest stain has to pass the editor's minimum polygon area.
  const w=2.1-.8*condition;
  const f=patch('oil',u,v,w,w*.7);
  // Irregular perimeter instead of a rectangular stain.
  f.points=Array.from({length:12},(_,i)=>{
   const a=i*Math.PI/6,r=w*(.4+.25*random());
   return world(side*u*spacing+Math.cos(a)*r,v*spacing+Math.sin(a)*r*.68);
  });
 }
 switch(kind){
  case 'waste':
   add('skip',-1,-.4);add('dumpster',2,-.8);
   add('wheelie-bin',1.45,.4);add('wheelie-bin',2.2,.4,0,true);
   add('pallet',-3.6,-.65,.12,true);stain(-.4,.9);break;
  case 'loading':
   patch('loading',0,0,3.6,7);add('van',0,.2);
   for(const side of [-1,1])add('bollard',side*2,-3);
   add('pallet',-2.8,-1.6);add('crate',-2.8,-.43,0,true);
   add('storage-rack',3,-1.5,Math.PI/2,true);break;
  case 'entrance':
   add('entry-steps',0,-.4);add('entry-sign',-2,-.75);
   add('litter-bin',1.55,-.6);add('lamppost',-3.1,-.8);
   add('planter',2.8,-.6,0,true);break;
  case 'maintenance':
   add('tool-chest',0,-.6);add('barrel',-1.2,-.55);add('barrel',-1.95,-.58,0,true);
   add('security-panel',-1.25,-1.4);add('security-panel',1.25,-1.4);
   add('covered-load',1.7,-.35,0,true);stain(-1,.35);break;
  case 'electrical':
   patch('concrete',0,0,5*spacing,4*spacing);
   add('transformer',-.85,0);add('utility-cabinet',1.38,-.3);
   for(const side of [-1,1]){
    add('security-panel',side*1.25,-1.94);
    add('security-panel',side*2.44,-.58,Math.PI/2);
   }
   add('warning-sign',1.75,1.48);break;
  case 'containers':
   for(const side of [-1,1])add('iso-container',side*2.25,-1);
   add('timber-stack',-4.55,-1,Math.PI/2);add('pipe-stack',4.6,-1,Math.PI/2,true);
   add('covered-load',0,-2,0,true);break;
  case 'parking':{
   const lot=patch('parking',0,0,10,5);
   for(const [i,bay] of generateParking(lot).entries()){
    // Bays stay a fixed size when the furniture spacing changes.
    const column=((bay.x-x)*c-(bay.z-z)*s)/spacing;
    add('wheel-stop',column,2.29/spacing);
    if(i!==2)add('hatchback',column,-.15/spacing,0,true);
   }
   add('bike-rack',6.55,1.55);add('bicycle',6.55,.4,0,true);
   break;
  }
  case 'storage':
   add('storage-rack',-2,-1.1);add('timber-stack',1.8,-1.1);
   add('pipe-stack',2,.6,0,true);add('covered-load',-2.6,.6);add('crate',-1.1,.6,0,true);break;
  default:throw Error('Unknown object group');
 }
 return {records,features};
}

const sizes={pallet:[1.2,1],van:[2.2,5.25],hatchback:[2.1,4.1],bicycle:[1.8,.5],
 'litter-bin':[.55,.55],lamppost:[.2,.2],planter:[1.25,.55]};
export function groupFootprint(record){
 const [w,d]=sizes[record.kind]??[.5,.5];
 const spec=isIndustrial(record.kind)?industrialSpec(record):{w,d};
 return {...record,w:spec.w,d:spec.d};
}
export function groupConflict(records,occupied){
 const planned=records.map(groupFootprint);
 for(const [i,item] of planned.entries()){
  if(occupied.some(other=>rectanglesOverlap(item,other))||
   planned.slice(0,i).some(other=>rectanglesOverlap(item,other)))return item;
 }
}

// Snap the back of the footprint to the closest point on a building face.
// The normal points out of the building. Keep everything in world metres so
// a floating-origin shift cannot change a saved arrangement.
export function alignToWall(plan,anchor,buildings,reach=4){
 let closest=null;
 for(const {r,w,d,plan:building} of buildings){
  if(!building||!w||!d)continue;
  for(let i=0;i<4;i++){
   const yaw=r.yaw+i*Math.PI/2,c=Math.cos(yaw),s=Math.sin(yaw);
   const half=(i%2?d:w)/2,front=(i%2?w:d)/2;
   const along=Math.max(-half,Math.min(half,(anchor.x-r.x)*c-(anchor.z-r.z)*s));
   const x=r.x+c*along+s*front,z=r.z-s*along+c*front;
   const distance=Math.hypot(anchor.x-x,anchor.z-z);
   if(distance<reach){closest={x,z,yaw,c,s};reach=distance;}
  }
 }
 if(!closest)return null;
 const {x,z,yaw,c,s}=closest;
 let back=0;
 for(const record of plan.records){
  const {w,d}=groupFootprint(record);
  back=Math.min(back,record.z-(Math.abs(Math.cos(record.yaw))*d+Math.abs(Math.sin(record.yaw))*w)/2);
 }
 for(const f of plan.features)for(const p of f.points)back=Math.min(back,p.z);
 function move(p){
  const u=p.x,v=p.z-back+.2;
  p.x=x+c*u+s*v;p.z=z-s*u+c*v;
 }
 for(const r of plan.records){move(r);r.yaw+=yaw;}
 for(const f of plan.features)f.points.forEach(move);
 return plan;
}
