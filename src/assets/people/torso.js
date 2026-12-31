// Torso part: shirt or jacket, both arms and hands.
import {colour,ring,bind,blend} from './skin-mesh.js';

// Rows from hem to neckline: height relative to the chest joint, half width, front, back (in body heights).
const builds={
 male:[[-.236,.096,.064,.068],[-.168,.089,.058,.056],[-.1,.096,.064,.058],[-.038,.116,.078,.066],[.004,.122,.068,.064],[.029,.108,.052,.056],[.043,.045,.038,.042]],
 female:[[-.236,.098,.063,.074],[-.155,.074,.049,.048],[-.092,.082,.053,.049],[-.042,.092,.074,.052],[.002,.098,.055,.052],[.027,.089,.043,.046],[.041,.038,.032,.036]],
 neutral:[[-.236,.097,.064,.071],[-.162,.081,.053,.052],[-.096,.089,.058,.053],[-.04,.104,.072,.059],[.003,.11,.061,.058],[.028,.098,.047,.051],[.042,.041,.035,.039]]
};

export function buildTorso(mesh,rig,look,skinHex,detail){
 const {h,joints,bones,gender}=rig,n=[12,9,6][detail],{style}=look;
 const shirt=colour(look.colour),accent=colour(look.accent),skin=colour(skinHex);
 const loose=(style==='jumper'?1.09:style==='jacket'?1.07:1)*look.fit;
 const chestY=joints.chest.y,spineY=joints.spine.y;
 const skinAt=y=>y>=chestY-h*.02?bind(bones.chest):y>=spineY?blend(bones.spine,bones.chest,(y-spineY)/(chestY-h*.02-spineY)):
  blend(bones.hips,bones.spine,Math.max(0,1-(spineY-y)/(h*.11)));
 const table=detail<2?builds[gender]:builds[gender].filter((_,i)=>i!==1&&i!==5);
 // Paired fabric ridges above the belt, skinned to the same joints as the waist.
 const rows=detail===0?[table[0],[-.218,.097,.065,.068],[-.208,.094,.061,.064],...table.slice(1)]:table;
 const loops=rows.map(([rise,width,front,back],i)=>{
  const y=chestY+rise*h,neck=i===rows.length-1,fit=neck?1:i?loose:Math.max(1,loose);
  const loop=ring(n,[0,y,0],width*h*fit,front*h*fit,back*h*fit,skinAt(y),{square:.81,wrinkle:detail<2&&i&&!neck?.02:0});
  // Break up the straight waist with a shallow diagonal fold above the hem.
  if(detail<2)for(const {p} of loop){
   if(i===0)p[1]-=h*.006*(1-Math.abs(p[0])/(width*h*fit));
   if(i===(detail===0?3:1))p[1]+=p[0]*.18-h*.018;
   if(neck&&p[2]>0)p[1]-=p[2]*.22;
  }
  return loop;
 });
 // An open jacket is the front-most segments in a second colour, widening towards the neck.
 const front=(row,i)=>style==='jacket'&&(i===0||i===n-1)?accent:
  style==='polo'&&row>=rows.length-2&&(i===0||i===n-1)?skin:shirt;
 mesh.loft(loops,front,{start:true,end:true,endPaint:colour(skinHex,.85)});

 if(detail<2){
  const collar=(width,y,depth)=>{
   const loop=ring(n,[0,y,0],width*h,depth*h,depth*h*1.1,bind(bones.chest));
   for(const {p} of loop)p[1]-=Math.max(0,p[2])*.22;
   return loop;
  };
  const [rise,width]=builds[gender].at(-1),top=chestY+rise*h;
  mesh.loft([loops.at(-1),collar(width*.98,top+h*(style==='polo'||style==='jacket'?.013:.006),.036)],
   colour(look.colour,.78));
 }

 const sleeve={tee:.49,polo:.54,vest:0,'long-sleeve':2,jumper:2,jacket:2}[style];
 for(const side of ['left','right']){
  const sign=side==='left'?-1:1;
  const shoulder=joints[`${side}UpperArm`],elbow=joints[`${side}LowerArm`],wrist=joints[`${side}Hand`];
  const upper=bones[`${side}UpperArm`],lower=bones[`${side}LowerArm`],hand=bones[`${side}Hand`];
  const male={male:1.04,female:.88,neutral:.98}[gender],segments=[8,6,5][detail];
  // position along the arm (0 shoulder, 1 elbow, 2 wrist), radius, skinning
  const arm=[[.02,.035,blend(bones.chest,upper,.55)],[.22,.0355,bind(upper)],[.6,.031,bind(upper)],[.9,.0255,blend(upper,lower,.2)],
   [1.06,.0255,blend(upper,lower,.6)],[1.32,.0305,bind(lower)],[1.74,.0235,bind(lower)],[2,.018,blend(lower,hand,.4)]];
  const point=t=>{
   const [a,b,u]=t<=1?[shoulder,elbow,t]:[elbow,wrist,t-1];
   return [a.x+(b.x-a.x)*u,a.y+(b.y-a.y)*u,a.z+(b.z-a.z)*u];
  };
  const loop=([t,radius,skinning],grow=0)=>{
   const [x,y,z]=point(t),r=(radius*male+grow)*h;
   const section=ring(segments,[x,y,z],r*.95,r,r,skinning,{wrinkle:grow&&detail<2?.025:0});
   if(t<.9)for(const {p} of section)p[1]+=(p[0]-x)*sign*.32*Math.min(1,t*2);
   return section;
  };
  const stations=detail<2?arm:arm.filter((_,i)=>[0,1,3,4,7].includes(i));
  // A rounded shoulder that starts inside the chest, so no seam or notch shows.
  const dome=(inset,rise,width,depth,skinning)=>ring(segments,[shoulder.x-sign*h*inset,shoulder.y+h*rise,0],
   h*width*male,h*depth*male,h*depth*male,skinning);
  const top=[dome(.045,.029,.018,.029,bind(bones.chest)),dome(.012,.022,.028,.035,blend(bones.chest,upper,.35))];
  if(sleeve===0){
   mesh.loft([...top,...stations.map(s=>loop(s))],skin,{start:true});
  }else{
   const covered=stations.filter(s=>s[0]<sleeve),grow=style==='jumper'||style==='jacket'?.0075:.0035;
   const last=stations.findIndex(s=>s[0]>=sleeve);
   const edge=sleeve<2?[sleeve,.036,bind(upper)]:arm.at(-1);
   mesh.loft([...top,...covered.map(s=>loop(s,grow)),loop(edge,grow)],shirt,{start:true,end:true,endPaint:colour(look.colour,.6)});
   if(sleeve<2)mesh.loft([loop([sleeve-.08,.029,edge[2]]),...stations.slice(last).map(s=>loop(s))],skin);
   else if(detail<2)mesh.loft([loop([1.88,.0235,bind(lower)],.006),loop([2,.022,blend(lower,hand,.4)],.006)],colour(look.colour,.8));
  }
  if(rig.gripping)buildGrip(mesh,wrist,sign,bind(hand),skin);
  else buildHand(mesh,{h,elbow,wrist,sign,bone:bind(hand),skin,male,detail});
 }
}

// Wrist-local palm over a horizontal grip, with fingers wrapping the front.
function buildGrip(mesh,wrist,sign,bone,skin){
 function section(x,y,z,w,r,angle=0){
  return Array.from({length:8},(_,i)=>{
   const a=i*Math.PI/4,t=r*Math.sin(a);
   return {p:[wrist.x+x+w*Math.cos(a),wrist.y+y+t*Math.cos(angle),wrist.z+z+t*Math.sin(angle)],skin:bone};
  });
 }
 const loft=loops=>mesh.loft(loops,skin,{start:true,end:true});
 loft([section(0,0,-.009,.03,.029),section(0,-.002,.036,.047,.022),section(0,-.008,.08,.047,.016)]);
 for(let i=0;i<4;i++){
  const x=(i-1.5)*.022;
  loft([section(x,-.006,.067,.012,.014),section(x,-.014,.094,.012,.013,.6),
   section(x,-.044,.108,.011,.012,1.57),section(x,-.069,.094,.01,.011,2.5),
   section(x,-.078,.076,.009,.009,3.14)]);
 }
 loft([section(-sign*.025,0,.018,.017,.017),section(-sign*.046,-.037,.04,.015,.014,1.4),
  section(-sign*.038,-.067,.062,.013,.012,2.6)]);
}

function buildHand(mesh,{h,elbow,wrist,sign,bone,skin,male,detail}){
 const dx=wrist.x-elbow.x,dy=wrist.y-elbow.y,dz=wrist.z-elbow.z,reach=Math.hypot(dx,dy,dz),grow=male*1.04;
 // Distances are along the forearm; palms face the thighs and relaxed fingers curl towards them.
 const along=(s,x=0,z=0)=>[wrist.x+dx/reach*s*h-sign*Math.max(0,s-.02)*h*.22+(x-sign*z*.26)*h*grow,
  wrist.y+dy/reach*s*h,wrist.z+dz/reach*s*h*.64+z*grow*h];
 const loop=(n,s,width,depth,x=0,z=0)=>ring(n,along(s,x,z),width*h*grow,depth*h*grow,depth*h*grow,bone,{square:.8});
 const palm=[[-.006,.0115,.0165],[.024,.0135,.0275],[.052,.0115,.028]];
 if(detail){
  const sections=[palm[0],palm[1],[.09,.006,.015]];
  mesh.loft(sections.map(([s,width,depth])=>loop(5,s,width,depth)),skin,{start:true,end:true});
  return;
 }
 mesh.loft(palm.map(([s,width,depth])=>loop(8,s,width,depth)),skin,{start:true,end:true});
 // Four fingers, the outer two shorter.
 for(const [z,length] of [[.0195,.04],[.0065,.048],[-.0065,.046],[-.019,.035]])
  mesh.loft([loop(4,.047,.0085,.0068,0,z),loop(4,.047+length*.6,.0075,.006,-sign*.002,z),
   loop(4,.047+length,.0052,.0045,-sign*.006,z)],skin,{end:true});
 mesh.loft([loop(5,.01,.0095,.0095,-sign*.002,.018),loop(5,.038,.0085,.0085,-sign*.005,.033),
  loop(5,.064,.0055,.0055,-sign*.009,.038)],skin,{start:true,end:true});
}
