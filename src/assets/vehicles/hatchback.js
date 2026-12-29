import {tinted} from '../../rendering/tinted.js';
﻿import * as T from 'three';
import {batch} from './vehicle-mesh.js';
import {wheelMotion} from './wheel-motion.js';

const finish=tinted(new T.MeshPhongNodeMaterial({side:T.DoubleSide,shininess:35,specular:0x444b50}));
const tint=new T.MeshPhongMaterial({color:0x223746,specular:0x819bad,shininess:24,side:T.DoubleSide});
const clear=new T.MeshPhongMaterial({color:0xb4dcec,transparent:true,opacity:.065,depthWrite:false,side:T.DoubleSide});
const black=0x141a20,trim=0x303940,chrome=0xc5cbd0,red=0xd42125,white=0xf6fbff;
const sides=[-1,1],axles=[-1.31,1.27],radius=.317;
const mix=(a,b,t)=>a+(b-a)*t;
const span=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));

// Longitudinal stations: Z, body half width, shoulder height, inner edge
// of shoulder, belt height, roof half width and roof edge height.
const stations=[
 [-1.97,.706,.859,.61,.89,.61,.89],
 [-1.91,.794,.878,.695,.935,.695,.935],
 [-1.82,.853,.888,.747,.97,.747,.97],
 [-1.72,.878,.892,.777,.972,.714,1.132],
 [-1.56,.891,.897,.795,.964,.674,1.353],
 [-1.45,.898,.9,.802,.957,.653,1.425],
 [-1.32,.9,.9,.808,.951,.65,1.45],
 [-1.15,.895,.896,.815,.942,.657,1.463],
 [-.92,.887,.891,.819,.93,.668,1.473],
 [-.75,.882,.888,.821,.921,.674,1.477],
 [-.34,.878,.88,.822,.901,.68,1.474],
 [-.23,.878,.878,.822,.896,.68,1.47],
 [.04,.88,.874,.82,.884,.674,1.446],
 [.17,.882,.871,.818,.88,.677,1.395],
 [.26,.885,.869,.816,.878,.69,1.347],
 [.51,.89,.86,.81,.875,.724,1.19],
 [.79,.895,.851,.804,.87,.766,.995],
 [.88,.897,.846,.801,.868,.784,.934],
 [.97,.899,.841,.795,.864,.795,.864],
 [1.27,.901,.819,.775,.832,.775,.832],
 [1.58,.886,.781,.734,.784,.734,.784],
 [1.79,.845,.737,.685,.735,.685,.735],
 [1.92,.776,.703,.61,.695,.61,.695],
 [2.01,.641,.663,.515,.66,.515,.66]
];
function section(z){
 const i=stations.findIndex(row=>row[0]>=z);
 if(i<=0)return i===0?stations[0]:stations.at(-1);
 const a=stations[i-1],b=stations[i];
 return a.map((v,j)=>mix(v,b[j],(z-a[0])/(b[0]-a[0])));
}
function arch(z){
 const delta=Math.min(...axles.map(a=>Math.abs(z-a)));
 if(delta>.37)return .155;
 return radius+Math.sqrt(Math.max(0,.37**2-delta**2));
}
function sideWidth(w,y){
 return w-.052*Math.max(0,1-y/.5)+.009*Math.exp(-(((y-.72)/.09)**2));
}
function shell(body,glass,paint){
 const zs=stations.map(r=>r[0]);
 for(const axle of axles){
  zs.push(axle-.371,axle+.371,...span(12,t=>axle-.37*Math.cos(Math.PI*t)));
 }
 const rows=[...new Set(zs.map(z=>Number(z.toFixed(7))))].sort((a,b)=>a-b).map(section);
 for(const s of sides){
  const panels=rows.map(([z,w,h,b,y])=>{
   const bottom=arch(z),edge=sideWidth(w,bottom);
   const pt=t=>{const v=mix(bottom,h,t);return [s*sideWidth(w,v),v,z];};
   return [[s*.6,bottom,z],[s*edge,bottom,z],pt(.12),pt(.47),pt(.76),pt(.9),
    [s*(w-.012),h,z],[s*b,y,z]];
  });
  for(const [end,k] of [[-1,0],[1,panels.length-1]]){
   const row=panels[k],z=row[1][2],x=row[6][0];
   const corner=[[x*.965,.155,z],[x*1.01,.219,z+end*.044],[x*1.015,.378,z+end*.049],
    [x*1.01,.48,z+end*.029],[x,row[6][1]-.066,z+end*.018],row[6]];
   body.strip([row.slice(1,7),corner],paint);
  }
  body.strip(panels.map(p=>p.slice(0,2)),black);
  body.strip(panels.map(p=>p.slice(1,-1)),paint);
  body.strip(panels.map(p=>p.slice(-2)),paint);
  for(const axle of axles){
   const opening=span(12,t=>{
    const z=axle-.37*Math.cos(t*Math.PI),y=radius+.37*Math.sin(t*Math.PI);
    const x=sideWidth(section(z)[1],y);
    return [[s*(x+.003),y-.005,z],[s*(x+.017),y+.008,z],[s*(x+.004),y+.035,z]];
   });
   body.strip(opening,paint);
   body.strip(opening.map(([p])=>[p,[s*.6,p[1],p[2]]]),black);
   body.box(s*.59,.39,axle,.06,.55,.75,black);
  }
  // The glazing and pillars use the same rails as the painted flanks.
  for(let i=1;i<stations.length;i++){
   const pair=stations.slice(i-1,i+1),z=pair[0][0];
   if(z< -1.82||z>=.97)continue;
   const pane=z>=-1.45&&z<-.34||z>=-.23&&z<.79;
   const rails=pair.map(([,w,h,b,y,r,top],j)=>{
    const height=top-y,station=pair[j][0];
    return [0,.044,.068,.857,.887,1].map(t=>[s*(mix(b,r,t)+.018*Math.sin(Math.PI*t)),y+t*height,station+(station===-1.45?.18:station===-1.32?.105:0)*t*(t===1?0:1)]);
   });
   if(!pane){
    body.strip(rails,z===-.34?black:paint);
   }else{
    if(z===-1.15)body.beam(rails[0][2],rails[0][3],.029,black);
    body.strip(rails.map(r=>r.slice(0,2)),black);
    body.strip(rails.map(r=>r.slice(1,3)),chrome);
    glass.strip(rails.map(r=>r.slice(2,4)),white);
    body.strip(rails.map(r=>r.slice(3,5)),black);
    body.strip(rails.map(r=>r.slice(4)),paint);
   }
  }
  // Door shut lines and the crease above the rocker panel.
  for(const [start,end] of [[.78,.78],[-.27,-.32],[-.84,-1.14]]){
   const line=span(12,t=>{
    const z=mix(start,end,t),y=mix(.195,section(z)[2],t);
    return [s*(sideWidth(section(z)[1],y)+.003),y,z];
   }).filter(([,y,z])=>y>=arch(z));
   for(let i=1;i<line.length;i++)body.beam(line[i-1],line[i],.011,black);
  }
  for(const z of [-.973,-.086]){
   const x=section(z)[1],y=section(z)[2]-.083;
   body.box(s*(x+.005),y,z,.019,.035,.166,black);
   body.box(s*(x+.016),y+.008,z,.026,.026,.153,chrome);
  }
  body.box(s*.852,.182,-.02,.038,.057,1.842,trim);
  body.strip([-.93,-.27,.89].map(z=>{
   const x=section(z)[1];
   return [[s*(x-.018),.251,z],[s*(x-.009),.269,z],[s*(x-.017),.291,z]];
  }),paint);
  body.beam([s*.813,.918,.685],[s*.958,.996,.596],.047,black);
  body.part(mirror,[s*.959,1.014,.584],[.107,.055,.074],paint);
  body.box(s*.963,1.013,.531,.146,.061,.014,trim);
 }
 const screen=[];
 // A shallow transverse crown continues from the bonnet over both screens.
 for(let i=1;i<stations.length;i++){
  const pair=stations.slice(i-1,i+1),z=pair[0][0];
  const roof=pair.map(([z,,,,,w,y])=>[-1,-.91,-.66,-.42,-.2,0,.2,.42,.66,.91,1].map(u=>{
   const ridge=z>=1.27&&z<=1.92&&Math.abs(u)===.66?.019:0;
   return [u*w,y+(1-u*u)*(z>.97?.029:.043)+ridge,z];
  }));
  if(z>=.17&&z<.97||z>=-1.82&&z< -1.45){
   if(!screen.length)screen.push(roof[0].slice(1,-1));
   screen.push(roof[1].slice(1,-1));
   if(pair[1][0]===.97||pair[1][0]===-1.45){glass.strip(screen,white);screen.length=0;}
   for(const k of [0,9])body.strip(roof.map(r=>r.slice(k,k+2)),paint);
  }else body.strip(roof,paint);
 }
 body.box(0,.165,0,1.21,.06,3.73,black);
}
const mirror=new T.SphereGeometry(1,10,6);
function ends(body,paint,heads,tails){
 for(const s of sides){
  const front=s===1,z=front?2.01:-1.97;
  const [,w,h,b,y]=section(z);
  const edge=[-w+.012,-b,...span(10,t=>(2*t-1)*b).slice(1,-1),b,w-.012];
  body.strip(edge.map(x=>{
   const u=Math.abs(x)/b,top=u>1?h:y+(1-u*u)*(front?.029:.043);
   return [[x*.965,.155,z],[x*1.01,.219,z+s*.044],[x*1.015,.378,z+s*.049],
    [x*1.01,.48,z+s*.029],[x,top-.066,z+s*.018],[x,top,z]];
  }),paint);
 }
 body.quad([-.523,.225,2.061],[.523,.225,2.061],[.425,.435,2.055],[-.425,.435,2.055],black);
 for(let i=0;i<4;i++)body.box(0,.258+i*.042,2.064,.946-.04*i,.012,.008,trim);
 body.quad([-.38,.528,2.04],[.38,.528,2.04],[.465,.645,2.037],[-.465,.645,2.037],black);
 body.box(0,.626,2.043,.86,.013,.014,chrome);
 body.disc(0,.597,2.051,.047,.015,chrome);
 body.disc(0,.597,2.06,.033,.008,trim);
 body.box(0,.438,2.066,.433,.107,.024,black);
 body.box(0,.438,2.081,.411,.091,.009,white);
 body.box(0,.447,-2.028,.455,.126,.02,trim);
 body.box(0,.447,-2.041,.422,.103,.009,0xf7bd2d);
 body.box(0,.634,-2.007,.63,.028,.024,chrome);
 body.disc(0,.755,-2.003,.043,.017,chrome);
 body.box(0,.22,-2.018,1.27,.085,.041,trim);
 body.beam([-.255,1.086,-1.793],[.31,1.095,-1.793],.019,black);
 body.beam([0,.985,-1.853],[.25,1.095,-1.793],.019,black);
 body.strip(span(10,t=>{
  const u=2*t-1,y=1.443+.045*(1-u*u);
  return [[u*.656,y,-1.566],[u*.656,y+.024,-1.561],[u*.65,y+.037,-1.407],[u*.65,y-.02,-1.41]];
 }),paint);
 body.box(0,1.496,-1.567,.46,.022,.01,red);
 for(const s of sides){
  const light=(profile,c,lo,hi,extra,target=body)=>target.strip(profile.map(([x,y,z,h])=>
   [lo,hi].map(t=>[s*(x+extra),y+t*h,z+Math.sign(z)*extra])),c);
  const head=[[.36,.556,2.042,.084],[.615,.535,2.041,.119],[.78,.59,1.936,.104],[.86,.685,1.792,.054],[.887,.745,1.64,.012]];
  light(head,black,0,1,0);
  light(head,0xbdd3df,.22,.84,.004,heads);
  light(head,white,.64,.84,.007,heads);
  light(head.slice(2),0xff9e21,.12,.34,.007);
  const tail=[[.29,.747,-2.002,.088],[.524,.703,-2.003,.157],[.727,.72,-1.99,.155],[.824,.747,-1.93,.131],[.888,.828,-1.75,.058],[.902,.861,-1.61,.013]];
  light(tail,0xa7121a,0,1,0);
  light(tail,0xff3031,.62,.92,.005,tails);
  light(tail.slice(1,4),white,.26,.45,.006);
  const hatch=[[.544,.881,-1.994],[.558,.664,-2.001],[.474,.567,-2.005],[.445,.349,-2.024],[.37,.331,-2.024],[0,.331,-2.024]];
  for(let i=1;i<hatch.length;i++){
   const point=([x,y,z])=>[s*x,y,z];
   body.beam(point(hatch[i-1]),point(hatch[i]),.009,black);
  }
  body.box(s*.506,.291,-2.034,.158,.029,.017,red);
  body.box(s*.56,.314,2.062,.093,.073,.012,black);
  body.box(s*.56,.319,2.07,.061,.029,.012,white);
 }
}

function makeWheel(){
 const w=batch();
 const polar=(x,r,t)=>[x,r*Math.cos(t),r*Math.sin(t)];
 const lathe=(profile,c)=>w.strip(span(20,t=>profile.map(([x,r])=>polar(x,r,t*Math.PI*2))),c);
 lathe([[-.105,0],[-.105,.291],[-.081,radius],[.079,radius],[.099,.299],[.109,.256],[.105,.218]],0x17191d);
 lathe([[.105,.218],[.112,.215],[.112,.197],[.094,.192]],chrome);
 lathe([[.094,.192],[.094,0]],trim);
 for(let i=0;i<5;i++)for(const s of sides){
  const a=i*2*Math.PI/5;
  w.quad(polar(.117,.048,a+s*.26-.23),polar(.117,.048,a+s*.26+.23),
   polar(.112,.2,a+s*.21+.065),polar(.112,.2,a+s*.21-.065),chrome);
 }
 lathe([[.118,0],[.118,.044],[.111,.055]],0x939da5);
 return w.mesh();
}

function cockpit(group){
 const dash=batch(),rim=batch();
 dash.box(0,.745,.632,1.58,.226,.516,trim);
 dash.box(0,.797,.365,1.56,.023,.025,chrome);
 for(const x of [-.621,.685]){
  dash.box(x,.786,.341,.152,.084,.038,black);
  for(const y of [.766,.786,.806])dash.box(x,y,.318,.134,.006,.013,trim);
 }
 dash.box(0,.752,.336,.32,.235,.04,black);
 dash.box(0,.763,.312,.273,.165,.014,0x365769);
 dash.box(.385,.86,.406,.486,.134,.17,black);
 for(const x of [.288,.482]){
  dash.disc(x,.869,.317,.078,.014,chrome);
  dash.disc(x,.869,.306,.071,.011,black);
  for(let i=0;i<=10;i++){
   const t=i*.435-.6;
   dash.box(x+.06*Math.cos(t),.869+.06*Math.sin(t),.298,.004,.008,.006,white,[0,0,t-Math.PI/2]);
  }
  dash.beam([x,.87,.299],[x+.03,.909,.299],.006,red);
 }
 for(const s of sides){
  dash.box(s*.386,.36,-.22,.48,.128,.485,trim);
  dash.box(s*.386,.74,-.512,.479,.625,.129,trim,[.14,0,0]);
  dash.box(s*.386,1.126,-.573,.258,.193,.116,black);
  dash.box(s*.791,.623,-.18,.06,.468,1.893,trim);
 }
 rim.part(steeringRing,[0,0,0],[1,1,1],black);
 rim.box(0,0,0,.318,.035,.03,trim);
 rim.box(0,-.078,0,.035,.162,.027,chrome);
 rim.box(0,0,0,.136,.095,.049,black);
 const wheel=rim.mesh();
 wheel.position.set(.385,.788,.245);
 group.add(dash.mesh(),wheel);
 return wheel;
}
const steeringRing=new T.TorusGeometry(.168,.016,6,24);

// The vehicle palette is finite. Share the source geometry, keeping
// lamps, steering, glass visibility and cockpit ownership per vehicle.
const shells=new Map();
let sharedWheel;
function shellMeshes(paint){
 if(shells.has(paint))return shells.get(paint);
 const body=batch(),glass=batch();
 const heads=batch(),tails=batch();
 shell(body,glass,paint);ends(body,paint,heads,tails);
 const windows=glass.mesh(tint);
 windows.userData.noShadow=true;
 const head=heads.mesh(finish),tail=tails.mesh(finish);
 const meshes=[body.mesh(finish),windows,head,tail];
 shells.set(paint,meshes);
 return meshes;
}
export function hatchback(paint){
 const group=new T.Group();
 const [body,windows,head,tail]=shellMeshes(paint).map(mesh=>mesh.clone());
 group.add(body,windows,head,tail);
 group.userData.lamps={heads:[head],tails:[tail],x:.58,y:.61,z:2.06};
 const wheel=sharedWheel??=makeWheel(),wheels=[];
 for(const s of sides)for(const z of axles){
  const tyre=wheel.clone();
  tyre.scale.x=s;
  tyre.position.set(s*.776,radius,z);
  group.add(tyre);
  wheels.push(tyre);
 }
 const owned=group.userData.owned=[];
 let inside,steering;
 group.userData.driver={
  ...wheelMotion(wheels,radius,axles[1]),
  get steering(){return steering;},rimRadius:.168,
  seat:new T.Vector3(.385,1.26,-.276),wheelbase:axles[1]-axles[0],
  setOccupied(active){
   if(active&&!inside){
    inside=new T.Group();steering=cockpit(inside);
    owned.push(...inside.children.map(m=>m.geometry));group.add(inside);
   }
   if(inside)inside.visible=active;
   windows.material=active?clear:tint;
  },
  setSteering(angle){
   if(steering)steering.rotation.z=-angle*3;
   this.steerWheels(angle);
  }
 };
 return group;
}

