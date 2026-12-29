// Legs part: trousers, shorts or skirt, with the legs they leave bare.
import {colour,ring,bind,blend} from './skin-mesh.js';

export function buildLegs(mesh,rig,look,skinHex,detail){
 const {h,joints,bones,gender,dimensions}=rig,n=[8,7,5][detail],{style}=look;
 const cloth=colour(look.colour),skin=colour(skinHex),belt=colour(look.colour,.68);
 const hipY=joints.hips.y,hips=bind(bones.hips),female=gender==='female';
 const width=(female?.096:gender==='male'?.089:.092)*h;
 const wrinkle=detail<2?.028:0;
 const seat=(rise,w,front,back,skinning=hips)=>ring([14,9,6][detail],[0,hipY+rise*h,0],w,front*h,back*h,skinning,{square:.82,wrinkle});
 // The seat narrows towards the crotch, where the two legs take over its outline.
 mesh.loft([seat(-.049,width*.41,.033,.042),seat(-.019,width*1.02,.055,female?.065:.06),
  seat(.025,width*.99,.053,female?.059:.056),seat(.062,width*(female?.8:.9),.047,.049)],cloth,{start:true,end:true,endPaint:belt});
 if(detail<2)mesh.loft([seat(.048,width*(female?.86:.95),.051,.053),seat(.063,width*(female?.81:.91),.049,.051)],belt);

 const hem={shorts:.95,skirt:.06}[style]??2;
 const slim=style==='slim'?.92:style==='cargo'?1.09:1;
 for(const side of ['left','right']){
  const hip=joints[`${side}UpperLeg`],knee=joints[`${side}LowerLeg`],ankle=joints[`${side}Foot`];
  const upper=bones[`${side}UpperLeg`],lower=bones[`${side}LowerLeg`],sign=side==='left'?-1:1;
  // position along the leg (0 hip, 1 knee, 2 ankle), radius, skinning
  const leg=[[-.02,.036,blend(bones.hips,upper,.3)],[.22,.044,bind(upper)],[.58,.04,bind(upper)],[.9,.033,blend(upper,lower,.2)],
   [1.06,.0325,blend(upper,lower,.6)],[1.32,.0355,bind(lower)],[1.66,.027,bind(lower)],[1.92,.022,bind(lower)]];
  const point=t=>{
   const [a,b,u]=t<=1?[hip,knee,t]:[knee,ankle,t-1];
   return [a.x+(b.x-a.x)*u,a.y+(b.y-a.y)*u,a.z+(b.z-a.z)*u];
  };
  const loop=([t,radius,skinning],covered)=>{
   const r=(covered?Math.max(radius*slim*look.fit,t>1.5?(style==='slim'?.025:.031)*look.fit:0):radius*(female?.86:.9))*h;
   // Thighs tuck in at the top so they stay within the outline of the seat.
   const [x,y,z]=point(t),inward=-sign*h*(female?.007:.01)*Math.max(0,1-t);
   const section=ring(n,[x+inward,y,z],r*(female&&t<.4?.96:1),r*1.08,r*1.14,skinning,{square:covered?.77:.9,wrinkle:covered?wrinkle:0});
   // Fabric gathers above the kneecap and falls away behind the calf.
   if(covered&&detail<2)for(const {p} of section){
    if(t===.9)p[1]+=sign*(p[0]-x)*.27;
    if(t===1.06)p[2]+=Math.max(0,p[2]-z)*.12;
    if(t===1.32)p[2]-=h*.005;
   }
   return section;
  };
  const stations=detail<2?leg:leg.filter((_,i)=>[0,2,3,4,7].includes(i));
  if(style==='skirt'){
   mesh.loft(stations.filter(s=>s[0]>.15).map(s=>loop(s,false)),skin,{start:true});
   continue;
  }
  if(hem<2){
   const above=stations.filter(s=>s[0]<hem),edge=[hem,.037,blend(upper,lower,.15)];
   mesh.loft([...above.map(s=>loop(s,true)),loop(edge,true)],cloth,{start:true,end:true,endPaint:belt});
   if(detail<2)mesh.loft([loop([hem-.12,.042,bind(upper)],true),loop([hem,.0415,edge[2]],true)],colour(look.colour,.86));
   mesh.loft([loop([hem-.06,.033,edge[2]],false),...stations.filter(s=>s[0]>hem).map(s=>loop(s,false))],skin);
   continue;
  }
  mesh.loft(stations.map(s=>loop(s,true)),cloth,{start:true,end:true});
  // Turned-up ankle cuff sitting on the shoe.
  if(detail<2)mesh.loft([loop([1.8,.033,bind(lower)],true),loop([1.94,.032,bind(lower)],true)],colour(look.colour,.88));
  if(style==='cargo'&&detail<2){
   const pocket=t=>{const [x,y,z]=point(t);return ring(4,[x+sign*h*.04,y,z],h*.01,h*.025,h*.025,bind(upper),{square:.5});};
   mesh.loft([pocket(.45),pocket(.76)],colour(look.colour,.9),{start:true,end:true});
  }
 }
 if(style!=='skirt')return;
 // A flared tube whose sides swing with the thighs while its middle stays with the pelvis.
 const reach=Math.max(dimensions.thigh*.8,h*.17);
 mesh.loft([0,.35,.7,1].map(t=>{
  const flare=width*(1+t*.39)*Math.max(1,look.fit),follow=Math.min(1,t*3);
  return ring([16,10,6][detail],[0,hipY+h*.039-reach*t,0],flare,h*(.064+t*.041),h*(.066+t*.036),
   // Two influences only: the centre follows the average of both thighs, so it lifts when seated.
   sin=>!follow?hips:Math.abs(sin)<.25?blend(bones.leftUpperLeg,bones.rightUpperLeg,.5):
    blend(bones.hips,bones[`${sin<0?'left':'right'}UpperLeg`],follow),
   {square:.76,wrinkle});
 }).reverse(),cloth,{end:true,endPaint:belt});
}
