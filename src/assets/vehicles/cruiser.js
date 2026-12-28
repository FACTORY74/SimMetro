import {tinted} from '../../rendering/tinted.js';
import * as T from 'three';
import {harbourPlans} from '../../world/harbour-plans.js';
import {palette} from './harbour12-mesh.js';
import {surfaceDetails} from './harbour12.js';
import {createGlazingFade} from '../shared/glazing.js';

const cube=new T.BoxGeometry(),tube=new T.CylinderGeometry(1,1,1,10);
const wheel=new T.TorusGeometry(.2,.023,6,24);
const paints=[palette[0],[.055,.16,.15],[.14,.17,.23],[.26,.055,.038]];
const surfaces=new Map();

// Bake fittings into indexed batches, keeping the glass independent.
function batch(plan,seed,layer){
 const vertices=[],colors=[],indices=[],ids=[],contacts=[];
 const paint=paints[Math.abs(Math.trunc(seed))%paints.length];
 function vertex(x,y,z,id){
  vertices.push(x,y,z);ids.push(id);
  colors.push(...(id===0?paint:palette[id]));
 }
 function quad(a,b,c,d,id){
  const n=ids.length;
  for(const point of [a,b,c,d])vertex(...point,id);
  indices.push(n,n+1,n+2,n,n+2,n+3);
 }
 const p=new T.Vector3();
 function add(shape,id,center,scale,rotation){
  const start=ids.length,pos=shape.attributes.position;
  for(let i=0;i<pos.count;i++){
   p.fromBufferAttribute(pos,i).multiply(scale);
   if(rotation)p.applyQuaternion(rotation);
   p.add(center);
   vertex(p.x,p.y,p.z,id);
  }
  for(const index of shape.index.array)indices.push(start+index);
 }
 function box(id,x,y,z,w,h,d){
  add(cube,id,new T.Vector3(x,y,z),new T.Vector3(w,h,d));
 }
 function rod(a,b,r=.026,id=8){
  const from=new T.Vector3(...a),to=new T.Vector3(...b),axis=to.clone().sub(from);
  const scale=new T.Vector3(r,axis.length(),r);
  add(tube,id,from.lerp(to,.5),scale,new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize()));
 }
 function finish(){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const key=plan.length+layer;
  if(!surfaces.has(key))surfaces.set(key,{length:plan.length,contacts});
  const glass=layer==='glass';
  const material=glass?tinted(new T.MeshPhongNodeMaterial({shininess:76})):
   surfaceDetails(g,surfaces.get(key),ids);
  const object=new T.Mesh(g,material);
  object.userData.owned=glass?[g,material]:[g];
  object.userData.noShadow=glass;
  return object;
 }
 return {box,quad,rod,add,contacts,finish};
}

function hull({sections,length,draft},{quad,rod,box}){
 const bands=[[1.15,1],[1.04,.995],[.98,.991],[.19,.935],[.09,.921],[-.1,.89],[-draft*.72,.62],[-draft,.22]];
 const rings=bands.map(([y,scale])=>sections.map(([z,x])=>[x*scale,y,z*(.91+.09*scale)]));
 const mirror=([x,y,z])=>[-x,y,z];
 for(let j=0;j<rings.length;j++){
  const row=rings[j],below=rings[j+1];
  for(let i=1;i<row.length;i++){
   const a=row[i-1],b=row[i];
   if(!j)quad(a,mirror(a),mirror(b),b,3);
   if(!below){quad(a,b,mirror(b),mirror(a),0);continue;}
   const c=below[i],d=below[i-1],id=[2,8,0,1,0,0,0][j];
   quad(a,b,c,d,id);quad(mirror(b),mirror(a),mirror(d),mirror(c),id);
  }
  if(below){
   const a=row[0],b=below[0],c=row.at(-1),d=below.at(-1);
   quad(mirror(a),a,b,mirror(b),2);
   quad(c,mirror(c),mirror(d),d,2);
  }
 }
 for(const side of [-1,1]){
  // Stainless lifelines follow the sheer, with a centre boarding gap aft.
  let last;
  for(const [width,,z] of rings[0]){
   const x=side*width*.98;
   if(last){
    const [lx,lz]=last,n=Math.ceil((z-lz)/1.55);
    for(let i=0;i<n;i++){
     const px=lx+(x-lx)*i/n,pz=lz+(z-lz)*i/n;
     rod([px,1.14,pz],[px,2.03,pz]);
    }
    for(const y of [1.58,2.03])rod([lx,y,lz],[x,y,z],y===2.03?.032:.016);
   }
   last=[x,z];
  }
  const end=-length/2;
  rod([side*.78,1.14,end],[side*.78,2.03,end]);
  rod([side*.78,2.03,end],[side*sections[0][1]*.98,2.03,end]);
  for(let z=end+2.8;z<length*.16;z+=1.42){
   const x=side*sections[2][1]*.966;
   box(8,x,.62,z,.11,.34,.82);
   box(7,x+side*.057,.62,z,.014,.26,.73);
  }
 }
 rod([0,1.12,length/2],[0,2.04,length/2],.045);
}

function structures(plan,{box,rod},glass){
 const {aft,front,c,stair,length}=plan,mid=(aft+front)/2,span=front-aft;
 const bays=Math.ceil(span/1.72);
 box(2,0,3.19,mid,c*2+.36,.18,span+.14);
 box(3,0,3.30,mid,c*2+.24,.04,span);
 for(const s of [-1,1]){
  const x=c*s;
  box(2,x,1.51,mid,.13,.74,span);
  box(0,x,3.035,mid,.16,.14,span);
  for(let i=0;i<bays;i++){
   const z=aft+i*span/bays;
   box(2,x,2.42,z,.15,1.1,.105);
   glass.box(7,x,2.42,z+span/bays/2,.048,1.10,span/bays-.09);
  }
  const w=c-.62;
  glass.box(7,s*(.62+w/2),2.14,aft,w,1.94,.055);
  box(2,s*.62,2.13,aft,.1,1.97,.115);
  box(2,x,2.42,front,.15,1.1,.12);
  box(2,x,3.48,mid,.14,.33,span);
  for(let i=0;i<=bays;i++){
   const z=aft+i*span/bays;
   rod([x,3.63,z],[x,4.21,z]);
  }
  rod([x,4.21,aft],[x,4.21,front],.036);
  box(2,s*c*.5,1.61,front,c-.08,.94,.12);
  glass.box(7,s*c*.5,2.59,front,c-.06,1.02,.055);
 }
 box(2,0,2.13,front,.105,1.96,.14);
 box(0,0,3.56,front,c*2,.49,.15);
 glass.box(7,0,4.065,front,c*2,.54,.065);
 rod([-c,4.34,front],[c,4.34,front],.036);
 const gap=-stair+.52;
 rod([gap,3.31,aft],[gap,4.21,aft]);
 for(const y of [3.79,4.21])rod([gap,y,aft],[c,y,aft]);
 for(let i=0;i<11;i++){
  const z=aft-2.68+(i+.5)*2.68/11;
  box(3,-stair,1.15+(i+1)*2.17/11-.055,z,.95,.11,.24);
 }
 for(const x of [-stair-.48,-stair+.48]){
  for(const h of [-.03,.88])rod([x,1.15+h,aft-2.68],[x,3.32+h,aft],h<0?.065:.034);
  for(const t of [0,.5,1]){
   const z=aft-2.68+t*2.68,y=1.15+2.17*t;
   rod([x,y,z],[x,y+.88,z]);
  }
 }
 // Swept hardtop and radar arch. The 24 also covers the upper lounge.
 const rear=length===24?aft+1.45:front-4.65;
 for(const s of [-1,1]){
  for(const z of [rear+.24,front-1.1]){
   rod([s*(c-.12),3.34,z],[s*(c-.35),5.58,z+.53],.094,2);
  }
  box(s>0?1:9,s*(c-.14),5.6,front-.3,.15,.12,.26);
 }
 const canopy=(front+rear)/2;
 box(0,0,5.52,canopy,c*2-.28,.11,front-rear);
 box(2,0,5.64,canopy,c*2-.18,.14,front-rear+.14);
 rod([0,5.71,canopy],[0,6.49,canopy+.32],.12,2);
 box(2,0,6.51,canopy+.32,1.84,.14,.24);
 rod([.35,5.69,canopy],[.35,6.98,canopy],.02);
 rod([-.58,5.71,canopy-.5],[-.58,6.14,canopy-.5],.31,2);
}

function fittings(plan,batch,inside){
 const {box,rod,add,contacts}=batch;
 for(const {type,u,v:z,w,d,level} of plan.furniture){
  if((level==='cabin')!==inside)continue;
  const x=-u,y=inside?1.19:level==='upper'?3.32:1.15;
  contacts.push([y,x-w/2,z-d/2,x+w/2,z+d/2]);
  if(type==='sofa'){
   box(5,x,y+.16,z,w-.08,.32,d-.09);
   const count=Math.ceil(d/.8);
   for(let i=0;i<count;i++){
    const pos=z-d/2+(i+.5)*d/count;
    box(6,x,y+.41,pos,w,.18,d/count-.016);
    box(6,x+Math.sign(x)*(w/2-.1),y+.72,pos,.18,.46,d/count-.022);
   }
   for(const s of [-1,1])box(9,x,y+.6,z+s*(d/2-.11),w*.6,.21,.18);
  }else if(type==='table'){
   rod([x,y,z],[x,y+.59,z],.1);
   box(3,x,y+.62,z,w,.08,d);
  }else if(type==='counter'){
   box(3,x,y+.45,z,w-.06,.9,d-.05);
   box(5,x,y+.94,z,w,.08,d);
   for(let i=-1;i<=1;i++)box(8,x-Math.sign(x)*(w/2-.02),y+.8,z+i*d*.32,.05,.036,.25);
   box(8,x,y+.995,z,.41,.035,.53);
  }else if(type==='sunpad'||type==='berth'){
   const base=inside ? .32 : .06;
   box(3,x,y+base/2,z,w-.08,base,d-.08);
   box(6,x,y+base+.11,z,w,.22,d);
   box(9,x,y+base+.236,z-d*.21,w-.02,.034,d*.56);
   for(const s of [-1,1])box(6,x+s*w*.24,y+base+.29,z+d*.35,w*.43,.15,.45);
  }else if(type==='chair'){
   rod([x,y,z],[x,y+.54,z],.095);
   box(6,x,y+.61,z,w,.16,d);
   box(6,x,y+.95,z-.26,w-.035,.54,.13);
  }else if(type==='console'){
   box(0,x,y+.46,z,w,.92,d);
   box(5,x,y+.97,z,w+.06,.1,d+.05);
   for(const s of [-1,1]){
    box(5,x+s*.34,y+1.13,z,.53,.34,.1);
    box(7,x+s*.34,y+1.13,z-.06,.47,.28,.03);
   }
   rod([x,y+.79,z-.3],[x,y+.79,z-.49],.045);
   add(wheel,5,new T.Vector3(x,y+.79,z-.49),new T.Vector3(1,1,1));
   for(let i=0;i<3;i++){
    const angle=i*Math.PI*2/3;
    rod([x,y+.79,z-.49],[x+.2*Math.cos(angle),y+.79+.2*Math.sin(angle),z-.49],.013);
   }
  }
 }
}

const exteriors=new Map();
function exterior(plan,seed){
 const shell=batch(plan,seed,'shell'),glass=batch(plan,seed,'glass');
 hull(plan,shell);
 structures(plan,shell,glass);
 fittings(plan,shell,false);
 return {body:shell.finish(),panes:glass.finish()};
}

export function cruiser(kind,seed){
 const plan=harbourPlans[kind],{beam:w,length:d,front,aft,c,helm}=plan;
 // Two hull lengths and four paint colours bound the cache.
 const key=kind+':'+Math.abs(Math.trunc(seed))%paints.length;
 if(!exteriors.has(key))exteriors.set(key,exterior(plan,seed));
 const {body,panes}=exteriors.get(key);
 const group=new T.Group(),windows=new T.Mesh(panes.geometry,panes.material.clone());
 windows.userData.owned=[windows.material];
 windows.userData.noShadow=true;
 group.add(new T.Mesh(body.geometry,body.material),windows);
 const setInteriorVisible=createGlazingFade(windows,.42);
 function interior(){
  const cabin=batch(plan,seed,'cabin');
  cabin.box(4,0,1.17,(front+aft)/2,2*c-.15,.04,front-aft-.02);
  fittings(plan,cabin,true);
  const room=cabin.finish();
  return room;
 }
 return {group,interior,setInteriorVisible,boat:plan,w,d,colliders:[{x:0,z:0,w,d}],
  driver:{seat:new T.Vector3(-.52,4.86,helm+.04)}};
}
