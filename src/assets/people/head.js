// Head part: neck, skull, face and hair.
import {colour,ring,bind,blend,vertex} from './skin-mesh.js';

// Rows from chin to crown: height, half width, front and back depth, in head heights.
const skull=[[0,.16,.34,-.14],[.085,.29,.397,-.04],[.255,.385,.415,.23],[.44,.425,.42,.39],
 [.62,.44,.42,.46],[.78,.44,.41,.47],[.91,.36,.33,.4],[1,.17,.15,.23]];
// Hair line height at the front, side and back, then thickness, lift and raggedness.
const hairShapes={
 tousled:{front:.8,side:.55,back:.2,thick:.11,lift:.14,rough:.09},
 crop:{front:.795,side:.58,back:.216,thick:.063,lift:.06,rough:.024},
 swept:{front:.82,side:.38,back:.14,thick:.12,lift:.12,rough:.05},
 bob:{front:.77,side:.08,back:.02,thick:.13,lift:.07,rough:.04},
 long:{front:.79,side:-.4,back:-.65,thick:.12,lift:.06,rough:.035},
 bun:{front:.81,side:.48,back:.18,thick:.08,lift:.05,rough:.035},
 ponytail:{front:.81,side:.46,back:.2,thick:.085,lift:.06,rough:.04},
 afro:{front:.79,side:.42,back:.18,thick:.27,lift:.22,rough:.09}
};
function profile(y){
 const upper=skull.findIndex(row=>row[0]>=y);
 if(upper<=0)return skull[upper<0?skull.length-1:0];
 const a=skull[upper-1],b=skull[upper],t=(y-a[0])/(b[0]-a[0]);
 return a.map((v,i)=>v+(b[i]-v)*t);
}

export function buildHead(mesh,rig,look,skinHex,detail){
 const {h,joints,bones}=rig,n=[12,8,6][detail],size=h*.143;
 const origin=joints.head.y-h*.052,z=joints.head.z+h*.009,skinPaint=colour(skinHex),hair=colour(look.hairColour);
 const head=bind(bones.head),widthAt=y=>look.width*(y<.3?look.jaw:1);
 const at=(x,y,depth)=>vertex(x*size,origin+y*size,z+depth*size,head);

 const neckWidth=h*({male:.031,female:.026,neutral:.029}[rig.gender]),base=joints.neck.y-h*.028;
 const neckZ=joints.neck.z-h*.002;
 mesh.loft([
  ring(n,[0,base,neckZ],neckWidth*1.2,neckWidth*1.05,neckWidth*1.1,blend(bones.chest,bones.neck,.5)),
  ring(n,[0,joints.neck.y,neckZ],neckWidth,neckWidth*.95,neckWidth,bind(bones.neck)),
  ring(n,[0,origin+size*.27,z],neckWidth*.99,neckWidth,neckWidth*1.06,head)
 ],colour(skinHex,.93));

 const rows=detail<2?skull:skull.filter((_,i)=>[0,2,4,6,7].includes(i));
 mesh.loft(rows.map(([y,width,front,back])=>ring(n,[0,origin+y*size,z],width*widthAt(y)*size,front*size,back*size,head,{square:.85})),
  row=>look.beard&&rows[row][0]<.25?colour(look.hairColour,1.15):skinPaint,{start:true,end:true});

 // Height of the faceted skull surface in front of a point, so features sit on it.
 const surface=(x,y)=>{
  const [,width,front]=profile(y),loop=ring(n,[0,0,0],width*widthAt(y),front,front,head,{square:.85});
  for(let i=0;i<n;i++){
   const a=loop[i].p,b=loop[(i+1)%n].p;
   if(a[2]>0&&x>=Math.min(a[0],b[0])&&x<=Math.max(a[0],b[0])&&a[0]!==b[0])return a[2]+(b[2]-a[2])*(x-a[0])/(b[0]-a[0]);
  }
  return front;
 };
 const onFace=(x,y,out=.012)=>at(x,y,surface(x,y)+out);
 const patch=(x,y,w,height,paint,out)=>{
  const [first,...rest]=[[-1,-.64],[-.55,-1],[.55,-1],[1,-.64],[1,.74],[.64,1],[-.64,1],[-1,.74]].map(([u,v])=>onFace(x+u*w,y+v*height,out));
  for(let i=1;i<rest.length;i++)mesh.triangle(first,rest[i-1],rest[i],paint);
 };
 if(detail<2){
  for(const side of [-1,1]){
   if(detail===0){
    patch(side*.166,.485,.067,.043,colour(0xece4d7),.013);
    patch(side*.166,.485,.034,.044,colour(look.eyeColour,.63),.022);
    patch(side*.166,.485,.018,.03,colour(0x231e1c),.028);
    patch(side*.166-.01,.499,.009,.009,colour(0xffffff),.033);
   }else patch(side*.166,.485,.043,.055,colour(look.eyeColour,.31),.016);
   // Follow the temple's changing depth so a straight brow can't disappear into it.
   const brow=colour(look.hairColour,.54),thick=.058*look.brow;
   const strip=[[.073,.592,.95],[.191,.61,1],[.238,.611,.92],[.292,.6,.14]]
    .map(([x,y,t])=>[onFace(side*x,y,.018),onFace(side*x,y+thick*t,.018)]);
   if(side<0)strip.reverse();
   for(let i=1;i<strip.length;i++){
    const [a,b]=strip[i-1],[c,d]=strip[i];
    mesh.triangle(a,c,b,brow);mesh.triangle(b,c,d,brow);
   }
   // Vertical section in the YZ plane. The broad top tilts back, while
   // the lobe narrows and tucks closer to the cheek.
   const outline=[[.13,-.025],[.1,.047],[.025,.065],[-.065,.045],
    [-.12,.015],[-.105,-.034],[-.028,-.073],[.079,-.084]];
   const ear=(x,scale)=>outline.map(([up,depth])=>at(
    side*(x+scale*(up*.09-depth*.15))*look.width,.45+up*scale,-.015+depth*scale));
   const loops=[ear(.375,.86),ear(.477,1),ear(.505,.76)];
   if(detail===0)loops.push(ear(.465,.48));
   const shades=[colour(skinHex,.88),skinPaint,colour(skinHex,.81)];
   mesh.loft(loops,row=>shades[row],{end:true,endPaint:colour(skinHex,detail===0?.68:.92)});
  }
  // Nose: a four-sided wedge from the bridge to a protruding tip.
  const bridge=onFace(0,.54,.004),tip=at(0,.324,surface(0,.324)+.088*look.nose),under=onFace(0,.276,.004);
  const left=onFace(-.067*look.nose,.32,.004),right=onFace(.067*look.nose,.32,.004),shade=colour(skinHex,.97);
  mesh.triangle(bridge,left,tip,shade);mesh.triangle(bridge,tip,right,skinPaint);
  mesh.triangle(left,under,tip,colour(skinHex,.82));mesh.triangle(tip,under,right,colour(skinHex,.82));
  if(detail===0){
   // A slight smile: corners sit a little above the middle of the lips.
   const lip=colour(skinHex,.43),low=onFace(0,.169),top=onFace(0,.19);
   for(const s of [-1,1]){
    const a=onFace(.093*s,.181),b=onFace(.093*s,.197),tip=onFace(.145*s,.213);
    if(s>0){mesh.triangle(low,a,b,lip);mesh.triangle(low,b,top,lip);mesh.triangle(a,tip,b,lip);}
    else{mesh.triangle(low,b,a,lip);mesh.triangle(low,top,b,lip);mesh.triangle(a,b,tip,lip);}
   }
  }
 }
 buildHair(mesh,{n:[14,10,7][detail],rows:[5,4,3][detail],size,origin,z,head,bones,hair,look,widthAt});
}

function buildHair(mesh,{n,rows,size,origin,z,head,bones,hair,look,widthAt}){
 const shape=hairShapes[look.hair];
 if(!shape)return;
 // Long hair falls behind the face, so the hairline rises quickly in front of the ears.
 const flowing=['bob','long'].includes(look.hair),parted=flowing||['bun','ponytail','swept'].includes(look.hair);
 const sideHeight=flowing?shape.side:Math.max(.645,shape.side);
 const lineAt=cos=>cos>.1?sideHeight+(shape.front-sideHeight)*Math.min(1,(cos-.1)/.35):
  sideHeight+(shape.back-sideHeight)*Math.min(1,Math.max(0,-cos-.16)/.84);
 const noise=(i,row)=>Math.sin(i*7.31+row*3.77+shape.thick*91);
 // A point over the skull. Hair below the jaw hangs straight and follows the neck.
 const strand=(i,y,thick,row)=>{
  const angle=i/n*Math.PI*2,sin=Math.sin(angle),cos=Math.cos(angle);
  const [,width,front,back]=profile(Math.max(.34,y));
  const bump=1+shape.rough*noise(i,row);
  const volume=look.hair==='afro'?Math.max(.4,1-3.8*(y-.72)**2):1;
  const out=thick*bump*volume;
  const crown=Math.max(0,(y-.85)/.16);
  const height=y+shape.lift*crown+shape.rough*.37*noise(i+3,row)+crown*(sin*.028-cos*.02);
  const fringe=parted&&cos>.4?(.06*sin-.075*Math.abs(sin))*Math.max(0,(.95-y)/.2):0;
  const taper=flowing&&y<.42?1-.32*(.42-y):1;
  return vertex(((width*widthAt(y)+out)*taper*Math.sign(sin)*Math.abs(sin)**.85+.045*crown)*size,origin+(height+fringe)*size,
   // Hanging hair stays clear of the shoulders and back.
   z+(((cos>=0?front:back)+out)*Math.sign(cos)*Math.abs(cos)**.85-(y<.1?(.1-y)*.22:0)-.055*crown)*size,
   y<0?blend(bones.head,bones.neck,Math.min(1,-y*1.4)):head);
 };
 const loops=Array.from({length:rows},(_,row)=>Array.from({length:n},(_,i)=>{
  const low=lineAt(Math.cos(i/n*Math.PI*2));
  // Fixed upper rows follow the dome of the skull however far the hair hangs.
  const upper=[[low,.88,1.01],[low,.815,.934,1.01],[low,(low+.78)/2,.78,.925,1.01]][rows-3];
  const y=Math.max(low+(1.01-low)*row/(rows-1),upper[row]);
  return strand(i,y,shape.thick*(row?1:.6),row);
 }));
 // A rim tucked against the head hides the inside of the shell.
 loops.unshift(Array.from({length:n},(_,i)=>strand(i,lineAt(Math.cos(i/n*Math.PI*2))+.02,-.02,0)));
 if(look.hair==='afro'){
  // The rounded crown has its own volume above the scalp.
  loops.splice(2,loops.length-2,...[[.83,.68],[1.015,.62],[1.17,.49],[1.26,.306],[1.302,.117]]
   .map(([rise,r],row)=>Array.from({length:n},(_,i)=>{
    const a=(i+row*.32)*Math.PI*2/n,radius=r*(1+.064*noise(i,row));
    return vertex(Math.sin(a)*radius*look.width*size,origin+(rise+.025*noise(i+1,row))*size,
     z+(Math.cos(a)*radius-.075)*size,head);
   })));
 }
 // A darker underlayer at the nape and a few broad planes of lighter hair.
 const tones=[.76,.92,1,1.075].map(value=>hair.clone().multiplyScalar(value));
 mesh.loft(loops,(row,i)=>row===0?tones[0]:row===1&&look.hair==='crop'?tones[1]:
  tones[2+Math.round(noise(Math.floor(i/2),row)*.67)],{end:true,endPaint:hair});
 if(flowing){
  // The hanging ends are visible from inside in profile.
  for(let i=0;i<n;i++){
   const j=(i+1)%n;
   if(Math.cos((i+.5)*Math.PI*2/n)>.35)continue;
   const a=loops[0],b=loops[2];
   mesh.triangle(a[i],b[i],a[j],tones[0]);
   mesh.triangle(b[i],b[j],a[j],tones[0]);
  }
 }
 const tuft=(centre,radius,depth)=>{
  const sides=n>10?8:6;
  mesh.loft([[-1,.35],[-.45,.85],[.2,1],[.75,.7],[1,.25]].map(([y,r])=>
   ring(sides,[0,origin+(centre[0]+y*radius)*size,z+centre[1]*size],radius*r*size,depth*r*size,depth*r*size,head,{wrinkle:.12})),
   hair,{start:true,end:true});
 };
 // Sweep a diamond section perpendicular to each lock, so even a nearly
 // horizontal fringe has thickness. Stations are x, height, depth and radius.
 const lock=(path,shade=1)=>{
  const sections=path.map(([x,y,d,r],i)=>{
   const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];
   const dx=b[0]-a[0],dy=b[1]-a[1],k=r/Math.hypot(dx,dy);
   const point=(u,v)=>vertex((x-u*dy*k)*look.width*size,origin+(y+u*dx*k)*size,z+(d+v*r)*size,head);
   return [point(-1,0),point(0,1),point(1,0),point(0,-1)];
  });
  mesh.loft(sections,hair.clone().multiplyScalar(shade),{start:true,end:true});
 };
 if(n>7){
  const style=look.hair;
  if(style==='crop'){
   lock([[.224,.9,.276,.075],[.018,.876,.389,.094],[-.29,.753,.349,.012]],1.08);
   lock([[.138,.965,-.261,.083],[-.079,.872,-.411,.09],[-.283,.728,-.365,.013]],1.055);
  }
  if(style==='tousled'){
   lock([[.31,.92,.19,.105],[.06,1.01,.23,.165],[-.42,1.08,.13,.018]],1.06);
   lock([[.27,.91,.24,.1],[-.04,.952,.381,.14],[-.47,.86,.28,.022]],1.14);
   lock([[.21,.93,.31,.084],[-.082,.856,.412,.106],[-.36,.713,.342,.018]],.94);
   lock([[-.21,.92,.23,.115],[-.404,.78,.17,.13],[-.54,.65,.01,.018]],.91);
   lock([[.34,.83,.16,.094],[.29,1,.08,.133],[.068,1.226,0,.015]]);
  }
  if(['tousled','crop','swept','ponytail'].includes(style)){
   for(const s of [-1,1])lock([[s*.385,.8,.145,.091],[s*.424,.668,.139,.063],[s*.405,.498,.107,.012]],.9);
  }
  if(parted){
   lock([[.18,.956,.29,.083],[-.1,.89,.404,.136],[-.34,.73,.322,.106],[-.446,.54,.175,.021]],1.1);
   lock([[.127,.94,.34,.069],[.328,.831,.314,.106],[.425,.566,.156,.042]],.96);
  }
  if(flowing){
   const end=style==='bob'?.14:-.14;
   for(const s of [-1,1])lock([[s*.315,.86,.228,.091],[s*.442,.602,.18,.112],
    [s*.451,.34,.11,.097],[s*.366,end,.035,.032]],s<0?1.08:.96);
  }
  if(style==='bun'||style==='long'){
   for(const s of [-1,1])lock([[s*.37,.745,.24,.064],[s*.412,.475,.2,.067],
    [s*.377,.287,.252,.052],[s*.425,.08,.223,.012]],.91);
  }
 }
 if(look.hair==='bun')tuft([1.065,-.3],.235,.245);
 if(look.hair==='ponytail'){
  tuft([.72,-.49],.13,.13);
  mesh.loft([[.72,-.5,.1],[.45,-.66,.14],[.1,-.62,.11],[-.22,-.55,.04]].map(([y,depth,r],i)=>
   ring(6,[0,origin+y*size,z+depth*size],r*size,r*size*.8,r*size*.8,i>1?blend(bones.head,bones.neck,.5):head,{wrinkle:.1})),
   hair,{end:true});
 }
}
