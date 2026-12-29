import {tinted} from '../../rendering/tinted.js';
import {batch} from './vehicle-mesh.js';
import {wheelMotion} from './wheel-motion.js';
import {f40Paint} from '../../world/f40-paint.js';
import {f40Performance} from '../../world/driving.js';
import * as T from 'three';

// Local coordinates are metres, with the nose towards +Z. The two axles
// sit at different distances from the ends of the body.
const front=1.17,rear=-1.28,signs=[-1,1];
const red=0xe51e17,shade=0x971712,black=0x131619,rubber=0x202124,grey=0x41474a,
 silver=0xc1c7ca,white=0xf7fcff,amber=0xff9416,glass=0x243947;
const coat=tinted(new T.MeshPhongNodeMaterial({side:T.DoubleSide,shininess:48,specular:0x353535}));
const glazing=new T.MeshPhongMaterial({color:glass,side:T.DoubleSide,specular:0x8597a3,shininess:24});
const clear=new T.MeshPhongMaterial({color:0xaecbd4,transparent:true,opacity:.085,depthWrite:false,side:T.DoubleSide});
// Cross sections traced from the side and three-quarter references.
// Z, half width, shoulder height, bonnet / engine cover height.
const stations=[
 [-2.17,.915,.825,.85],[-2.07,.967,.84,.865],[-1.7,.99,.852,.862],
 [-1.28,.993,.857,.85],[-.94,.966,.847,.84],[-.56,.92,.821,.81],
 [0,.906,.795,.79],[.58,.922,.785,.773],[.86,.945,.798,.764],
 [1.18,.963,.806,.743],[1.45,.949,.766,.699],[1.68,.927,.696,.635],
 [1.91,.883,.593,.551],[2.09,.81,.491,.486],[2.17,.686,.44,.453]
];
function section(z){
 const i=stations.findIndex(s=>s[0]>=z);
 if(i<=0)return i===0?stations[0]:stations.at(-1);
 const a=stations[i-1],b=stations[i],t=(z-a[0])/(b[0]-a[0]);
 return a.map((v,j)=>v+t*(b[j]-v));
}
function deck(s,u,z,lift=0){
 const [,w,h,m]=section(z);
 return [s*w*u,m+(h-m)*Math.pow(u,3)+lift,z];
}
function shell(body,details,{paint,shade}){
 const zs=new Set([...stations.map(a=>a[0]),-.78,.91]);
 for(let i=0;i<100;i++)zs.add(-2.17+i*.0434);
 for(const axle of [rear,front])for(let i=0;i<=36;i++)zs.add(axle+.385*Math.cos(Math.PI*i/36));
 const rows=[...zs].sort((a,b)=>a-b).map(z=>{
  const [,w,h]=section(z),dz=Math.min(Math.abs(z-front),Math.abs(z-rear));
  const bottom=dz<=.385 ? .342+Math.sqrt(Math.max(0,.385**2-dz**2)):.105;
  return {z,w,h,bottom};
 });
 for(const s of signs){
  body.strip(rows.map(({z})=>[.91,.965].map(u=>deck(s,u,z))),paint);
  for(const panel of [rows.filter(p=>p.z<=-.78),rows.filter(p=>p.z>=.91)]){
   body.strip(panel.map(({z})=>[0,.25,.54,.71,.82,.91].map(u=>deck(s,u,z))),paint);
  }
  details.box(s*.813,.711,.018,.104,.14,1.77,black);
  body.strip(rows.map(({z,w,h})=>[deck(s,.965,z),[s*w,h-.035,z],[s*(w+.004),h-.074,z]]),paint);
  body.strip(rows.map(({z,w,h,bottom})=>[[s*(w+.004),h-.074,z],[s*w,bottom,z]]),paint);
  body.strip(rows.map(({z,w,bottom})=>[[s*w,bottom,z],[s*(w-.037),bottom+.006,z]]),shade);
  details.strip(rows.map(({z,w,bottom})=>[[s*(w-.037),bottom+.006,z],[s*.57,bottom,z]]),black);
  // The black waist strip stops at the wheel openings.
  for(const [i,a] of rows.entries()){
   const b=rows[i+1];if(!b||Math.max(a.bottom,b.bottom)>.39)continue;
   const edge=(p,y)=>[s*(p.w+.008),y,p.z];
   details.quad(edge(a,.377),edge(a,.396),edge(b,.396),edge(b,.377),black);
  }
  body.box(s*.909,.137,-.055,.077,.091,1.68,paint);
  for(const z of [-2.17,2.17]){
   const [,w]=section(z);
   const end=[0,.25,.54,.71,.82,.91,.965,1].map(u=>[[s*w*u,.105,z],deck(s,u,z)]);
   body.strip(end,paint);
   details.box(s*w/2,.386,z, w,.021,.024,black);
  }
 }
 details.box(0,.113,0,1.22,.05,4.22,black);
 details.box(0,.39,-.055,1.78,.52,1.68,black);
 for(const z of [rear,front])details.box(0,.361,z,1.38,.47,.79,black);
}

function cabin(body,trim,windows,{paint}){
 // Longitudinal stations of the canopy, including the tapered rear buttresses.
 const roof=[[-1.79,.74,.868],[-1.42,.714,.954],[-1.02,.681,1.056],
  [-.76,.653,1.134],[-.56,.642,1.172],[-.3,.636,1.185],
  [.03,.637,1.178],[.18,.655,1.15],[.43,.698,1.034],[.71,.765,.897],[.91,.818,.782]];
 const top=([z,w,h],s,u)=>[s*w*u,h+.022*(1-u*u),z+.044*(1-u*u)];
 for(const s of signs){
  for(const [i,p] of roof.entries()){
   const q=roof[i+1];if(!q)break;
   const surface=i>=7||i<=2?windows:body;
   surface.strip([p,q].map(row=>[0,.35,.68,.94].map(u=>top(row,s,u))),surface===windows?glass:paint);
   body.strip([p,q].map(row=>[top(row,s,.94),top(row,s,1)]),paint);
   const side=([z,w,h])=>{
    const base=deck(s,.946,z);
    return [[s*w,h,z],[s*(w+.018),h-.022,z],[base[0]*.975,base[1]+.039,z],base];
   };
   const a=side(p),b=side(q);
   if(i<2||i===9)body.strip([a,b],paint);
   else{
    body.quad(a[0],a[1],b[1],b[0],paint);
    windows.quad(a[1],a[2],b[2],b[1],glass);
    body.quad(a[2],a[3],b[3],b[2],paint);
    trim.beam(a[2],b[2],.015,black);
    if(i===2||i===4||i===8)trim.beam(a[1],a[2],i===4?.032:.021,black);
   }
  }
  for(let i=0;i<7;i++){
   const z=-1.68+i*.137,y=.87+(z+1.79)*.245;
   trim.box(s*.337,y+.028,z,.596,.021,.066,black,[-.24,0,0]);
  }
  body.beam([s*.647,1.143,.18],[s*.807,.793,.906],.045,paint);
  body.beam([s*.857,.8,.639],[s*1.009,.91,.591],.041,paint);
  body.box(s*1.025,.926,.596,.144,.08,.116,paint,[0,s*.2,0]);
  trim.box(s*1.025,.926,.537,.118,.057,.01,silver,[0,s*.2,0]);
 }
 trim.beam([-.64,.803,.913],[.64,.803,.913],.026,black);
 trim.beam([-.35,.811,.888],[.43,.837,.847],.018,black);
}

function trimPanels(body,trim,{paint,shade},heads,tails){
 for(const s of signs){
  const side=(z,y,lift=.01)=>[s*(section(z)[1]+lift),y,z];
  // Paired reverse scoops in the doors and lower sills.
  for(const [back,tip,lo,hi] of [[-.58,.35,.525,.738],[-.79,-.32,.192,.328]]){
   const mid=(hi+lo)/2;
   trim.quad(side(back,lo),side(back,hi),side(tip,mid+.023),side(tip,mid+.014),shade);
   trim.quad(side(back,lo,.012),side(back,hi,.012),side(back+.112,hi-.013,.014),side(back+.084,lo+.024,.014),black);
   trim.beam(side(back,hi,.015),side(tip,mid+.023,.015),.012,black);
  }
  for(const z of [-.46,.721])trim.beam(side(z,.764,.016),side(z,.186,.016),.009,shade);
  trim.beam(side(-.45,.182,.014),side(.721,.182,.014),.012,shade);
  trim.box(s*.954,.675,.885,.018,.096,.076,amber);
  for(let i=0;i<4;i++){
   const z=-2.034+i*.067;
   trim.beam(side(z,.461),side(z-.015,.678),.036,black);
  }
  trim.quad(deck(s,.767,-1.62,.012),deck(s,.93,-1.62,.012),deck(s,.931,-1.51,.014),deck(s,.889,-1.015,.012),black);
  const patch=(u,v,a,b,c,lift,target=trim)=>{
   const points=[];
   for(let i=0;i<=8;i++){
    const z=a+(b-a)*i/8;
    points.push([deck(s,u,z,lift),deck(s,v,z,lift)]);
   }
   target.strip(points,c);
  };
  patch(.57,.926,1.794,2.092,black,.009);
  patch(.598,.896,1.818,2.063,0x8b9da8,.015);
  for(const u of [.67,.82]){
   patch(u-.063,u+.063,1.85,2.018,white,.019,heads);
   patch(u-.045,u+.045,1.874,1.992,0xd4e0df,.024,heads);
  }
  patch(.577,.92,1.514,1.786,shade,.008);
  patch(.588,.91,1.526,1.774,paint,.012);
  trim.quad(deck(s,.28,1.281,.009),deck(s,.406,1.281,.009),deck(s,.349,1.559,.012),deck(s,.331,1.559,.012),black);
  for(let i=0;i<4;i++)patch(.812,.942,1.026+i*.063,1.06+i*.063,black,.011);
  trim.box(s*.829,.393,2.013,.032,.034,.145,amber,[0,-s*.38,0]);
  trim.box(s*.55,.271,2.18,.21,.117,.018,black);
  heads.box(s*.55,.276,2.192,.148,.064,.012,0xfbe4b7);
  // Tall blade endplates blend into the full-width rear deck.
  const profile=[[-2.17,.77],[-2.17,1.176],[-1.91,1.176],[-1.891,1.148],[-1.825,.927],[-1.784,.865],[-1.696,.829],[-1.696,.77]];
  const shape=new T.Shape(profile.map(([z,y])=>new T.Vector2(z,y)));
  body.part(new T.ExtrudeGeometry(shape,{depth:.061,bevelSegments:2,bevelSize:.009,bevelThickness:.008}),
   [s*.921+.03,0,0],[1,1,1],paint,[0,-Math.PI/2,0]);
  for(const x of [.505,.778]){
   trim.disc(s*x,.637,-2.193,.118,.052,black);
   const lens=x>.6?trim:tails;
   lens.disc(s*x,.637,-2.226,.098,.032,x>.6?0xff5517:0xf21a12);
   lens.disc(s*x,.637,-2.244,.049,.009,x>.6?0xffb63e:0xb31610);
  }
 }
 body.strip(Array.from({length:25},(_,i)=>{
  const x=(i-12)*.077,y=1.168+.014*(1-x*x);
  return [[x,y-.052,-1.9],[x,y-.008,-1.89],[x,y+.011,-2.014],[x,y,-2.174],[x,y-.042,-2.174],[x,y-.052,-1.9]];
 }),paint);
 trim.box(0,.642,-2.178,1.818,.345,.021,black);
 for(let i=0;i<10;i++)trim.box(0,.497+i*.032,-2.192,1.79,.006,.009,grey);
 trim.box(0,.618,-2.204,.41,.118,.017,0xe7e4d6);
 trim.box(0,.24,-2.18,.67,.176,.032,black);
 for(const x of [-.155,0,.155]){
  trim.disc(x,.237,-2.211,.065,.17,silver);
  trim.disc(x,.237,-2.301,.052,.012,black);
 }
 trim.box(0,.266,2.18,.816,.165,.036,black);
 for(let y=.205;y<.34;y+=.035)trim.box(0,y,2.201,.792,.008,.009,grey);
 trim.box(0,.112,2.172,1.394,.042,.088,black);
 trim.box(0,.492,2.098,.066,.012,.073,amber,[.36,0,0]);
}

function wheel(side,back){
 const w=batch(),width=back ? .323 : .254,face=width/2;
 w.disc(0,0,0,.329,width-.03,rubber,'x');
 for(const t of signs)w.part(new T.TorusGeometry(.296,.036,8,36),[t*(face-.029),0,0],[1,1,1],rubber,[0,Math.PI/2,0]);
 const disc=(offset,r,c)=>w.disc(side*(face+offset),0,0,r,.012,c,'x');
 disc(-.009,.246,silver);disc(.001,.213,black);disc(.009,.168,grey);
 const point=(r,a,x)=>[side*(face+x),Math.cos(a)*r,Math.sin(a)*r];
 for(let i=0;i<5;i++){
  const a=i*2*Math.PI/5;
  w.quad(point(.077,a-.64,.041),point(.077,a+.64,.041),point(.225,a+.142,.019),point(.225,a-.142,.019),silver);
  for(let j=0;j<4;j++)w.disc(...point(.228,a+j*Math.PI/10,.003),.006,.01,grey,'x');
 }
 disc(.038,.078,silver);disc(.048,.051,grey);disc(.057,.031,amber);
 return w.mesh();
}

function interior(group){
 const dash=batch(),rim=batch();
 dash.box(0,.661,.67,1.68,.219,.56,black);
 dash.box(.369,.738,.507,.54,.159,.21,rubber);
 for(const x of [.216,.377,.538]){
  if(x!==.377)dash.beam([x,.74,.365],[x+.029,.774,.365],.006,red);
  dash.disc(x,.74,.394,.069,.025,silver);
  dash.disc(x,.74,.378,.063,.013,black);
  for(let i=-4;i<=4;i++){
   const a=i*.535;
   dash.box(x+Math.sin(a)*.053,.74+Math.cos(a)*.053,.369,.004,.012,.004,white,[0,0,-a]);
  }
 }
 for(const s of signs){
  dash.box(s*.37,.684,-.478,.47,.605,.124,shade,[-.18,0,0]);
  dash.box(s*.37,.932,-.54,.245,.21,.098,red);
 }
 rim.part(new T.TorusGeometry(.164,.015,9,36),[0,0,0],[1,1,1],black);
 rim.box(0,0,0,.32,.036,.022,grey);rim.box(0,-.075,0,.038,.16,.025,grey);
 rim.disc(0,0,-.022,.042,.035,black);rim.disc(0,0,-.044,.023,.008,amber);
 const steering=rim.mesh();steering.position.set(.37,.645,.281);
 const needle=batch();needle.box(0,.023,0,.006,.052,.007,red);
 const speedo=needle.mesh();speedo.position.set(.377,.74,.365);speedo.rotation.z=-2.14;
 group.add(dash.mesh(),steering,speedo);return {steering,speedo};
}

// Keep a template per paint finish. Moving parts are cloned for each driver.
const shells=new Map();
function shellMeshes(finish){
 if(shells.has(finish))return shells.get(finish);
 const group=new T.Group(),body=batch(),trim=batch(),windows=batch(),wheels=[];
 const heads=batch(),tails=batch();
 shell(body,trim,finish);cabin(body,trim,windows,finish);trimPanels(body,trim,finish,heads,tails);
 const panes=windows.mesh(glazing);panes.userData.noShadow=true;
 const head=heads.mesh(),tail=tails.mesh();
 group.add(body.mesh(coat),trim.mesh(),panes,head,tail);
 for(const s of signs)for(const axle of [front,rear]){
  const tyre=wheel(s,axle===rear);
  tyre.position.set(s*(axle===front ? .811 : .805),.332,axle);group.add(tyre);
  wheels.push(tyre);
 }
 const {steering,speedo}=interior(group);
 const template={group,panes,head,tail,steering,speedo,wheels};
 shells.set(finish,template);
 return template;
}
export function f40(seed){
 const template=shellMeshes(f40Paint(seed)),group=new T.Group();
 const copies=new Map();
 for(const mesh of template.group.children){
  const copy=mesh.clone();
  copies.set(mesh,copy);
  group.add(copy);
 }
 const panes=copies.get(template.panes),steering=copies.get(template.steering),speedo=copies.get(template.speedo);
 const wheels=template.wheels.map(mesh=>copies.get(mesh));
 group.userData.lamps={heads:[copies.get(template.head)],tails:[copies.get(template.tail)],x:.63,y:.55,z:2.21};
 const driver={
  ...wheelMotion(wheels,.332,front),
  steering,rimRadius:.164,
  seat:new T.Vector3(.37,1.02,-.19),wheelbase:front-rear,
  setOccupied(active){panes.material=active?clear:glazing;},
  setSteering(angle,speed=0){
   steering.rotation.z=-angle*3;
   speedo.rotation.z=4.28*Math.abs(speed)/f40Performance.topSpeed-2.14;
   this.steerWheels(angle);
  }
 };
 return {group,driver,colliders:[{x:0,z:0,w:2.07,d:4.5}]};
}
