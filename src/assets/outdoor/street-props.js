import * as T from 'three';
import {cycle,pedalPosition} from '../../world/bicycle.js';
import {batch} from '../vehicles/vehicle-mesh.js';
import {rng} from '../../world/world.js';
import {propDesign} from '../../world/prop-design.js';
import {wearMap} from '../../rendering/finishes.js';
import {texture,vec2,positionLocal} from 'three/tsl';
import {tinted} from '../../rendering/tinted.js';

const finish=tinted(new T.MeshStandardNodeMaterial({side:T.DoubleSide,roughness:.76}));
// Object-local grain also follows the editor's rotated previews.
const p=positionLocal;
const grain=texture(wearMap(),vec2(p.x.add(p.z),p.y.add(p.z.mul(.45))).mul(1.42));
finish.colorNode=finish.colorNode.mul(grain.a.mul(.28).add(grain.r.mul(.19)).add(.76));
finish.roughnessNode=grain.r.mul(.31).add(.58);
const tau=2*Math.PI,sides=[-1,1],steel=0x909998,black=0x24292c;
const bud=new T.OctahedronGeometry(1),ball=new T.IcosahedronGeometry(1,0),ring=new T.TorusGeometry(.32,.027,6,28);
const tube=new T.CylinderGeometry(1,1,1,12),wire=new T.CylinderGeometry(1,1,1,5,1,true);
const shade=(paint,k)=>new T.Color(paint).multiplyScalar(k);
const pi=Math.PI;

function rod(b,a,c,r,paint,shape=wire){
 const p=new T.Vector3(...a),v=new T.Vector3(...c).sub(p);
 b.part(shape,p.addScaledVector(v,.5).toArray(),[r,v.length(),r],paint,
  new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()));
}
function plant(b,x,y,z,h,green,flower,rand){
 const lean=rand()*.16-.08;
 const point=(t,dx=0,dz=0)=>[x+t*lean+dx,y+t*h,z+dz];
 rod(b,point(0),point(1),.005,shade(green,.72));
 for(let i=0;i<9;i++){
  const a=i*2.4+x*7,t=.05+i*.069,r=(.06+rand()*.07)*(1-t*.4);
  const leaf=(u,v,l)=>point(l,r*(u*Math.cos(a)-v*Math.sin(a)),r*(u*Math.sin(a)+v*Math.cos(a)));
  const base=point(t),tip=leaf(1,0,t+.13),mid=leaf(.48,0,t+.2);
  for(const s of sides)b.quad(base,leaf(.46,s*.27,t+.14),tip,mid,shade(green,(.64+rand()*.55)*(1+t*.7)));
 }
 if(!flower)return;
 const petals=5+Math.floor(rand()*4),r=.054+rand()*.026;
 const tilt=rand()*.75-.38;
 for(let i=0;i<petals;i++){
  const a=i*tau/petals;
  const petal=(u,v)=>point(1+.086*u+tilt*Math.sin(a)*u*.5,r*(u*Math.cos(a)-v*Math.sin(a)),r*(u*Math.sin(a)+v*Math.cos(a)));
  b.quad(petal(.08,0),petal(.68,-.36),petal(1,0),petal(.68,.36),shade(flower,.84+rand()*.43));
 }
 b.part(bud,point(1.036),[.022,.017,.022],0xffc444);
}
function planter(b,{paint,accent,style,planting,foliage:green},rand){
 const growth=rng(Math.floor(rand()*4294967296));
 const wood=style==='timber',stone=style==='stone',iron=style==='metal';
 const h=stone?.38:iron?.46:.42,lip=stone?.06:.035;
 const edge=shade(paint,1.22),base=shade(paint,.56);
 for(const s of sides)b.box(s*.46,.037,0,.125,.074,.45,base);
 if(style!=='terracotta')b.box(0,.09,0,1.16,.07,.46,base);
 if(style==='terracotta'){
  // Splayed fired-clay trough with two raised beads and a recessed foot.
  for(const s of sides){
   b.quad([-.514,.08,s*.186],[.514,.08,s*.186],[.605,h,s*.256],[-.605,h,s*.256],paint);
   b.quad([s*.514,.08,-.186],[s*.514,.08,.186],[s*.605,h,.256],[s*.605,h,-.256],paint);
   for(const y of [.314,.346]){
    const t=(h-y)/.34;
    b.box(0,y,s*(.256-.07*t),1.21-.182*t,.014,.016,edge);
    b.box(s*(.605-.091*t),y,0,.014,.014,.512-.14*t,edge);
   }
  }
  b.box(0,.075,0,1.077,.065,.411,paint);
 }else if(stone){
  for(const s of sides){
   for(let i=0;i<5;i++)for(let j=0;j<2;j++){
    const count=j?4:5;
    if(i<count)b.box((i-(count-1)/2)*1.21/count,.157+j*.143,s*.229,1.21/count-.006,.138,.074,shade(paint,.77+rand()*.32));
   }
   b.box(s*.56,.22,0,.086,.28,.394,base);
  }
 }
 const rows=wood?3:iron?1:0;
 for(const s of sides){
  for(let j=0;j<rows;j++){
   const pitch=(h-.09)/rows,y=.09+(j+.5)*pitch;
   const c=shade(paint,.87+rand()*.24);
   b.box(0,y,s*.235,1.19,pitch-.004,.046,c);
   b.box(s*.575,y,0,.046,pitch-.004,.425,c);
  }
  b.box(0,h,s*(.275-lip/2),1.25,lip,lip,edge);
  b.box(s*(.625-lip/2),h,0,lip,lip,.55-2*lip,edge);
  if(iron){
   for(let i=-5;i<=5;i++)b.box(i*.09,h*.53,s*.262,.026,.27,.016,edge);
   b.box(s*.604,h*.65,0,.025,.027,.212,steel);
  }
  if(wood||iron)for(const t of sides){
   b.box(s*.55,h/2+.04,t*.259,.055,h-.08,.018,iron?edge:0x414a45);
   for(const y of [.14,h-.053])b.part(ball,[s*.55,y,t*.271],[.01,.01,.005],steel);
  }
 }
 b.box(0,h-.057,0,1.117,.057,.431,0x3f2d20);
 rand=growth;
 if(planting==='rosettes'){
  for(let i=0;i<9;i++){
   const x=(i%5-2)*.222+(i>=5?.11:0),z=i>=5?.105:-.087;
   const size=.12+rand()*.045;
   for(let j=0;j<24;j++){
    const a=j*2.4,f=j/24,r=size*(1-.62*f);
    const leaf=(u,v,y)=>[x+r*u*Math.cos(a)-v*Math.sin(a),h+y*size,z+r*u*Math.sin(a)+v*Math.cos(a)];
    const base=leaf(0,0,-.18),tip=leaf(1,0,.3+f*1.1),ridge=leaf(.54,0,.49+f*.41);
    for(const s of sides)b.quad(base,leaf(.56,s*.036,.18+f*.55),tip,ridge,
     new T.Color(green).lerp(new T.Color(accent),f*f).multiplyScalar(.73+rand()*.56));
   }
  }
  return;
 }
 if(planting==='grasses'||planting==='lavender'){
  const grass=planting==='grasses';
  for(let i=0;i<6;i++){
   const x=(i-2.5)*.18;
   for(let j=0;j<28;j++){
    const a=j*2.4,dx=Math.cos(a),dz=Math.sin(a);
    const l=.1+rand()*(grass?.27:.1),r=.05+rand()*.145;
    const blade=(t,w,y)=>[x+dx*t-dz*w,h+y,dz*t+dx*w];
    b.quad(blade(.015,-.011,-.048),blade(.015,.011,-.048),blade(r*.65,.008,l*.82),blade(r,0,l),shade(green,.55+rand()*.96));
   }
   for(let j=0;j<(grass?4:5);j++){
    const u=x+rand()*.135-.067,z=rand()*.25-.125,y=h+.225+rand()*.174;
    rod(b,[x,h-.05,z*.33],[u,y,z],.004,green);
    for(let k=0;k<3;k++){
     const r=(grass?.013:.025)*(1-.19*k);
     b.part(bud,[u,y+k*.03,z],[r,.025,r],shade(accent,.64+k*.24+rand()*.17));
    }
   }
  }
  return;
 }
 // Low trailing foliage softens the rim between flower stems.
 for(let i=0;i<18;i++){
  const x=(i%9-4)*.12,z=i<9?-.15:.15;
  b.part(ball,[x,h+.01+rand()*.03,z],[.114,.079,.094],shade(green,.53+rand()*.53),[rand(),rand(),rand()]);
 }
 const count=5+Math.floor(rand()*3);
 for(let i=0;i<count;i++)for(const s of sides){
  const x=((i+.5)/count-.5)*1.08+rand()*.042-.021;
  const height=.17+.22*rand()+.055*Math.cos(x*4);
  plant(b,x,h-.035,s*(.059+rand()*.073),height,green,shade(accent,.78+rand()*.45),rand);
 }
}
function shrub(b,{paint,accent},rand){
 const flowering=rand()>.35;
 b.part(ball,[0,.4,0],[.59,.38,.36],shade(paint,.52));
 for(let i=0;i<22;i++){
  const a=i*2.4,r=Math.sqrt((i+.5)/22),x=.61*r*Math.cos(a),z=.34*r*Math.sin(a);
  const y=.48+.38*(1-r)+rand()*.18;
  rod(b,[x*.36,0,z*.36],[x,y,z],.019,0x6b4932);
  b.part(ball,[x,y,z],[.24,.21+rand()*.104,.215],shade(paint,.61+rand()*.84),[a,0,0]);
  if(i%(flowering?2:5)===0)plant(b,x,y+.17,z,.15,paint,accent,rand);
 }
}
function bench(b,{paint,accent},rand){
 const n=4+Math.floor(rand()*3),arms=rand()>.32;
 for(let i=0;i<n;i++)b.box(0,.532,(i-(n-1)/2)*.53/n,1.7,.056,.53/n-.012,shade(paint,.87+.23*rand()));
 for(let j=0;j<3;j++)b.box(0,.681+j*.134,-.23-j*.023,1.7,.117,.043,shade(paint,.87+.25*rand()),[-.16,0,0]);
 for(const s of sides){
  const x=s*.65;
  b.box(x,.474,0,.064,.058,.51,accent);
  for(const t of sides){
   b.beam([x,.04,t*.215],[x,.47,t*.149],.065,accent);
   b.box(x,.022,t*.215,.133,.044,.12,accent);
  }
  b.beam([x,.48,-.23],[x,1,-.322],.045,accent);
  if(arms){
   b.box(s*.802,.76,-.008,.059,.044,.49,accent);
   b.beam([x,.48,.19],[s*.802,.76,.19],.035,accent);
   b.beam([x,.76,-.27],[s*.802,.76,-.22],.043,accent);
  }
  for(let j=0;j<3;j++)b.part(ball,[x,.681+j*.134,-.204-j*.023],[.012,.012,.006],steel);
 }
}
function picnic(b,{paint,accent},rand){
 for(let j=-2;j<=2;j++)b.box(0,.8,j*.16,1.7,.06,.148,shade(paint,.8+.35*rand()));
 for(const s of sides){
  b.box(s*.613,.413,0,.09,.083,1.55,accent);
  b.box(s*.613,.73,0,.087,.08,.79,accent);
  for(const t of sides){
   b.box(0,.482,s*.65+t*.077,1.7,.056,.143,shade(paint,.84+.27*rand()));
   b.beam([s*.61,.026,t*.598],[s*.61,.75,t*.208],.089,accent);
   b.part(ball,[s*.671,.418,t*.392],[.014,.021,.021],steel);
  }
  b.beam([0,.74,0],[s*.61,.43,0],.057,accent);
 }
}
function litter(b,{paint,accent},rand){
 const n=12+Math.floor(rand()*6);
 b.part(tube,[0,.437,0],[.216,.812,.216],black);
 for(let i=0;i<n;i++){
  const a=tau*i/n;
  b.box(.225*Math.sin(a),.446,.225*Math.cos(a),1.29/n,.72,.027,shade(paint,.83+rand()*.32),[0,a,0]);
 }
 for(const y of [.076,.817])b.part(tube,[0,y,0],[.248,.058,.248],accent);
 b.part(tube,[0,.849,0],[.195,.01,.195],0x10171b);
 for(const s of sides)b.box(s*.212,.936,0,.047,.215,.073,paint);
 b.part(tube,[0,1.06,0],[.268,.08,.268],paint);
 b.part(tube,[0,.035,0],[.226,.07,.226],black);
}
function post(b,{paint,accent},rand){
 const h=1.14+rand()*.06;
 b.part(tube,[0,h/2,0],[.225,h,.225],paint);
 for(const [y,r,d,c] of [[.105,.237,.21,accent],[.219,.233,.034,accent],[h,.239,.044,paint],[h+.05,.269,.061,paint],[h+.094,.197,.03,paint]])b.part(tube,[0,y,0],[r,d,r],c);
 b.box(0,.955,.23,.324,.116,.087,shade(paint,.76));
 b.box(0,.952,.277,.263,.044,.012,black);
 b.box(0,1.015,.259,.346,.023,.092,paint);
 b.box(0,.672,.223,.162,.228,.018,0xeee8d7);
 for(let i=0;i<6;i++)b.box(0,.745-i*.027,.234,i===0?.131:.098,.009,.005,black);
 b.part(ball,[.137,.48,.185],[.022,.026,.015],0xb59a5c);
}
function sign(b,{paint,accent},rand){
 rod(b,[0,0,0],[0,2.91,0],.042,steel,tube);
 b.box(0,2.65,.061,.85,.55,.037,accent);
 b.box(0,2.65,.083,.789,.484,.009,paint);
 const turn=rand()>.5?1:-1;
 b.box(0,2.65,.094,.51,.062,.012,accent);
 for(const s of sides){
  b.beam([turn*.1,2.65+s*.14,.096],[turn*.25,2.65,.096],.058,accent,.012);
  b.box(0,2.65+s*.188,-.012,.206,.047,.116,steel);
 }
}
function lamp(b,{paint,accent},rand){
 rod(b,[0,0,0],[0,4.1,0],.055,paint,tube);
 const h=.45+rand()*.4;
 b.part(tube,[0,h/2,0],[.085,h,.085],paint);
 for(const y of [.04,h,3.72,4.125])b.part(tube,[0,y,0],[y<1?.094:.067,.046,y<1?.094:.067],accent);
 rod(b,[0,4.105,0],[.68,4.105,0],.043,paint,tube);
 b.beam([0,3.73,0],[.416,4.1,0],.037,accent);
 b.box(.62,4.119,0,.412,.097,.305,paint);
 b.box(.62,4.077,0,.448,.035,.336,accent);
}
function bicycle(b,{paint,accent},rand){
 const rear=[-.65,.35,0],crank=[-.087,.308,0],seat=[-.19,.833,0],fork=[.482,.83,0];
 for(const [a,c] of [[rear,crank],[rear,seat],[seat,crank],[crank,fork],[fork,rand()<.5?seat:[-.14,.55,0]]])rod(b,a,c,.022,paint);
 rod(b,seat,[-.224,.936,0],.016,steel);
 b.part(ball,[cycle.saddleX,cycle.saddleY,0],[.135,.046,.091],accent);
 b.disc(-.087,.308,.061,.093,.024,accent);
 for(const s of sides)rod(b,[-.65,.35+s*.049,.074],[-.087,.308+s*.091,.074],.007,black);
 if(rand()>.5){
  b.box(-.63,.733,0,.42,.027,.198,accent);
  for(const s of sides)rod(b,[-.65,.35,s*.06],[-.789,.731,s*.082],.009,steel);
 }
}
function bicycleParts({paint,accent}){
 const wheel=batch(),bars=batch(),arm=batch(),pedal=batch();
 wheel.part(ring,[0,0,0],[1,1,1],black);
 wheel.disc(0,0,0,.052,.12,steel);
 for(let i=0;i<14;i++){
  const a=i*tau/14;
  rod(wheel,[0,0,0],[.299*Math.cos(a),.299*Math.sin(a),0],.004,steel);
 }
 const {barX,barY,crank}=cycle;
 const fork=[.482-barX,.83-barY,0];
 rod(bars,fork,[.65-barX,.35-barY,0],.022,paint);
 rod(bars,fork,[0,0,0],.016,steel);
 rod(bars,[0,0,-.28],[0,0,.28],.016,steel);
 for(const s of sides){
  rod(bars,[0,0,s*.169],[0,0,s*.28],.022,accent);
  rod(arm,[0,0,-s*.091],[s*crank,0,-s*.091],.016,steel);
  rod(arm,[s*crank,0,-s*.091],[s*crank,0,-s*cycle.pedalWidth],.01,steel);
 }
 pedal.box(0,0,0,.112,cycle.pedalTop*2,.09,black);
 return [wheel,bars,arm,pedal].map(part=>part.mesh(finish).geometry);
}
function attachBicycle(group,[wheel,bars,arm,pedal]){
 const moving=new T.Group(),steering=new T.Group(),assembly=new T.Group();
 group.add(moving);moving.add(steering);steering.add(assembly);
 steering.position.set(cycle.barX,cycle.barY,0);
 assembly.rotation.y=-pi/2;
 const part=(parent,geometry,x=0,y=0)=>{
  const mesh=new T.Mesh(geometry,finish);mesh.position.set(x,y,0);parent.add(mesh);return mesh;
 };
 part(assembly,bars);
 const front=part(assembly,wheel,.65-cycle.barX,.35-cycle.barY),rear=part(moving,wheel,-.65,.35);
 const crank=part(moving,arm,cycle.axleX,cycle.axleY);
 const pedals=sides.map(()=>part(moving,pedal));
 function rotate(phase){
  crank.rotation.z=-phase;
  sides.forEach((sign,i)=>pedals[i].position.copy(pedalPosition(sign,phase)));
 }
 rotate(0);steering.rotation.y=pi/2;
 const reach=1.75*.41;
 group.userData.driver={
  bicycle:true,orientation:pi/2,wheelbase:1.3,steering,pedals,
  setOccupied(occupied){if(occupied)group.userData.updatePropDetail(0);},
  seat:new T.Vector3(cycle.saddleX,cycle.saddleY,0),
  eye:new T.Vector3(cycle.saddleX+reach*Math.sin(cycle.lean),cycle.hipY+reach*Math.cos(cycle.lean)+.0525,0),
  setSteering(angle){steering.rotation.y=pi/2+angle;},
  rollWheels(previous,next){
   const delta=next.yaw-previous.yaw;
   const yaw=previous.yaw+Math.atan2(Math.sin(delta),Math.cos(delta))/2;
   const distance=(next.x-previous.x)*Math.cos(yaw)-(next.z-previous.z)*Math.sin(yaw);
   front.rotation.z=rear.rotation.z=(rear.rotation.z-distance/cycle.wheelRadius)%tau;
   rotate((-crank.rotation.z+distance*tau/cycle.development)%tau);
  }
 };
 return moving;
}
function pallet(b,{paint,accent},rand){
 for(const x of [-.49,0,.49]){
  b.box(x,.011,0,.142,.022,1,paint);
  for(const z of [-.425,0,.425])b.box(x,.062,z,.14,.08,.124,accent);
  b.box(x,.112,0,.137,.02,1,paint);
 }
 for(let i=-3;i<=3;i++)b.box(0,.136,i*.145,1.2,.028,.126,shade(paint,.76+.4*rand()));
}
const builders={planter,shrub,bench,'picnic-table':picnic,'litter-bin':litter,postbox:post,'road-sign':sign,lamppost:lamp,bicycle,pallet};
// Distant props keep the original garden budgets and seating heights.
function distant(b,kind,{paint,accent,foliage}){
 if(kind==='planter'){
  b.box(0,.22,0,1.25,.44,.55,paint);
  b.box(0,.5,0,1.1,.2,.4,foliage);
  for(const x of [-.35,0,.35])b.box(x,.655,0,.22,.105,.18,accent);
 }else if(kind==='shrub'){
  for(const x of [-.35,0,.35])b.part(ball,[x,.55,0],[.55,.65,.55],paint);
 }else if(kind==='bench'){
  b.box(0,.5,0,1.7,.12,.55,paint);b.box(0,.83,-.23,1.7,.42,.1,paint);
  for(const x of [-.65,.65])b.box(x,.23,0,.12,.46,.4,accent);
 }else if(kind==='picnic-table'){
  b.box(0,.78,0,1.7,.1,.8,paint);
  for(const z of [-.65,.65]){
   b.box(0,.46,z,1.7,.1,.3,paint);
   for(const x of [-.6,.6])b.box(x,.23,z,.09,.46,.09,accent);
  }
 }else if(kind==='bicycle'){
  for(const x of [-.65,.65])b.part(tube,[x,.35,0],[.34,.024,.34],black,[pi/2,0,0]);
  b.beam([-.65,.35,0],[.48,.83,0],.066,paint);
  b.box(-.16,.65,0,.06,.63,.07,accent);
 }
}
const cache=new Map();
const simplified=new Set(['planter','shrub','bench','picnic-table','bicycle']);
export function streetProp(kind,seed=1,options={}){
 const design=propDesign(kind,seed,options),key=[kind,seed,design.style,design.planting,design.foliage,design.paint,design.accent].join('/');
 let entry=cache.get(key);
 if(!entry){
  const builder=batch();
  builders[kind](builder,design,rng(seed));
  entry={near:builder.mesh(finish).geometry,refs:0};
  if(kind==='bicycle')entry.parts=bicycleParts(design);
  cache.set(key,entry);
 }
 entry.refs++;
 const mesh=new T.Mesh(entry.near,finish),group=new T.Group().add(mesh);
 const moving=entry.parts&&attachBicycle(group,entry.parts);
 if(simplified.has(kind))group.userData.updatePropDetail=distance=>{
  if(distance>55){
   if(!entry.far){
    const builder=batch();
    distant(builder,kind,design);
    entry.far=builder.mesh(finish).geometry;
   }
   mesh.geometry=entry.far;
  }else if(distance<46)mesh.geometry=entry.near;
  if(moving)moving.visible=mesh.geometry===entry.near;
 };
 // The editor and world can display the same seed at the same time.
 group.userData.owned=[{dispose(){
  if(--entry.refs===0){
   cache.delete(key);entry.near.dispose();entry.far?.dispose();
   entry.parts?.forEach(geometry=>geometry.dispose());
  }
 }}];
 return group;
}
