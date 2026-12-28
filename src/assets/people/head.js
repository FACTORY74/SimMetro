// Head part: neck, skull, face and hair.
import {colour,ring,bind,blend,vertex} from './skin-mesh.js';

// Rows from chin to crown: height, half width, front and back depth, in head heights.
const skull=[[0,.15,.37,-.08],[.1,.29,.41,.04],[.26,.39,.42,.21],[.44,.43,.41,.37],
 [.62,.44,.42,.46],[.78,.44,.41,.47],[.91,.36,.33,.4],[1,.17,.15,.23]];
// Hair line height at the front, side and back, then thickness, lift and raggedness.
const hairShapes={
 tousled:{front:.8,side:.55,back:.2,thick:.11,lift:.14,rough:.09},
 crop:{front:.82,side:.58,back:.28,thick:.05,lift:.04,rough:.02},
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
 const {h,joints,bones}=rig,n=[12,8,6][detail],size=h*.156;
 const origin=joints.head.y-h*.067,z=joints.head.z+h*.003,skinPaint=colour(skinHex),hair=colour(look.hairColour);
 const head=bind(bones.head),widthAt=y=>look.width*(y<.3?look.jaw:1);
 const at=(x,y,depth)=>vertex(x*size,origin+y*size,z+depth*size,head);

 const neckWidth=h*({male:.034,female:.028,neutral:.031}[rig.gender]),base=joints.neck.y-h*.028;
 const neckZ=joints.neck.z-h*.002;
 mesh.loft([
  ring(n,[0,base,neckZ],neckWidth*1.2,neckWidth*1.05,neckWidth*1.1,blend(bones.chest,bones.neck,.5)),
  ring(n,[0,joints.neck.y,neckZ],neckWidth,neckWidth*.95,neckWidth,bind(bones.neck)),
  ring(n,[0,origin+size*.24,neckZ],neckWidth*.98,neckWidth*.95,neckWidth,head)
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
  const [first,...rest]=[[-1,-.55],[0,-1],[1,-.55],[1,.55],[0,1],[-1,.55]].map(([u,v])=>onFace(x+u*w,y+v*height,out));
  for(let i=1;i<rest.length;i++)mesh.triangle(first,rest[i-1],rest[i],paint);
 };
 if(detail<2){
  for(const side of [-1,1]){
   patch(side*.16,.5,.048,.074,colour(look.eyeColour,.45),.02);
   patch(side*.16+.016,.535,.014,.018,colour('#f4efe6'),.026);
   // Heavy brows carry the expression, rising slightly towards the temples.
   const inner=side*.065,outer=side*.285,brow=colour(look.hairColour,.6),thick=.05*look.brow;
   const quad=[onFace(inner,.615,.028),onFace(outer,.635,.026),onFace(outer*.96,.635+thick*.7,.026),onFace(inner,.618+thick,.028)];
   if(side<0)quad.reverse();
   mesh.triangle(quad[0],quad[1],quad[2],brow);mesh.triangle(quad[0],quad[2],quad[3],brow);
   const ear=(x,r)=>ring(6,[side*x*size*look.width,origin+.46*size,z-.01*size],.045*size,r*size,r*size,head);
   mesh.loft([ear(.415,.11),ear(.495,.095)],colour(skinHex,.9),{end:true});
  }
  // Nose: a four-sided wedge from the bridge to a protruding tip.
  const bridge=onFace(0,.57,.004),tip=at(0,.35,surface(0,.35)+.11*look.nose),under=onFace(0,.29,.004);
  const left=onFace(-.075*look.nose,.335,.004),right=onFace(.075*look.nose,.335,.004),shade=colour(skinHex,.93);
  mesh.triangle(bridge,left,tip,shade);mesh.triangle(bridge,tip,right,skinPaint);
  mesh.triangle(left,under,tip,colour(skinHex,.82));mesh.triangle(tip,under,right,colour(skinHex,.82));
  if(detail===0){
   // A slight smile: corners sit a little above the middle of the lips.
   const lip=colour(skinHex,.55),corner=[onFace(-.13,.205),onFace(.13,.215)];
   const low=onFace(0,.155),top=onFace(0,.188);
   mesh.triangle(corner[0],low,top,lip);mesh.triangle(top,low,corner[1],lip);
  }
 }
 buildHair(mesh,{n:[14,10,7][detail],rows:[5,4,3][detail],size,origin,z,head,bones,hair,look,widthAt});
}

function buildHair(mesh,{n,rows,size,origin,z,head,bones,hair,look,widthAt}){
 const shape=hairShapes[look.hair];
 if(!shape)return;
 // Long hair falls behind the face, so the hairline rises quickly in front of the ears.
 const lineAt=cos=>cos>.1?shape.side+(shape.front-shape.side)*Math.min(1,(cos-.1)/.35):
  shape.side+(shape.back-shape.side)*Math.min(1,(.1-cos)/.9);
 const noise=(i,row)=>Math.sin(i*7.31+row*3.77+shape.thick*91);
 // A point over the skull. Hair below the jaw hangs straight and follows the neck.
 const strand=(i,y,thick,row)=>{
  const angle=i/n*Math.PI*2,sin=Math.sin(angle),cos=Math.cos(angle);
  const [,width,front,back]=profile(Math.max(.34,y));
  const bump=1+shape.rough*noise(i,row),out=thick*bump;
  const height=y+(y>.85?shape.lift*(y-.85)/.15:0)+shape.rough*.5*noise(i+3,row);
  const fringe=look.hair==='swept'&&cos>.6&&y<.95?sin*.06:0;
  return vertex((width*widthAt(y)+out)*Math.sign(sin)*Math.abs(sin)**.85*size,origin+(height+fringe)*size,
   // Hanging hair stays clear of the shoulders and back.
   z+(((cos>=0?front:back)+out)*Math.sign(cos)*Math.abs(cos)**.85-(y<.1?(.1-y)*.22:0))*size,
   y<0?blend(bones.head,bones.neck,Math.min(1,-y*1.4)):head);
 };
 const loops=Array.from({length:rows},(_,row)=>Array.from({length:n},(_,i)=>{
  const low=lineAt(Math.cos(i/n*Math.PI*2));
  // Fixed upper rows follow the dome of the skull however far the hair hangs.
  const upper=[[low,.87,1.01],[low,.8,.93,1.01],[low,(low+.78)/2,.78,.93,1.01]][rows-3];
  const y=Math.max(low+row*.012,upper[row]);
  return strand(i,y,shape.thick*(row?1:.6),row);
 }));
 // A rim tucked against the head hides the inside of the shell.
 loops.unshift(Array.from({length:n},(_,i)=>strand(i,lineAt(Math.cos(i/n*Math.PI*2))+.02,-.02,0)));
 mesh.loft(loops,hair,{end:true});
 const tuft=(centre,radius,depth)=>{
  const sides=n>10?8:6;
  mesh.loft([[-1,.35],[-.45,.85],[.2,1],[.75,.7],[1,.25]].map(([y,r])=>
   ring(sides,[0,origin+(centre[0]+y*radius)*size,z+centre[1]*size],radius*r*size,depth*r*size,depth*r*size,head,{wrinkle:.12})),
   hair,{start:true,end:true});
 };
 if(look.hair==='tousled'&&n>7){
  // Chunky locks sweeping up and across the forehead.
  for(const [x,y,depth,dx,dy,r] of [[-.25,.92,.31,-.15,.19,.19],[0,.96,.37,.2,.2,.22],[.27,.91,.28,.22,.07,.18],
   [-.08,1.01,.04,.14,.19,.23],[.2,.98,-.14,.2,.1,.2],[-.25,.93,-.18,-.15,.12,.19]]){
   mesh.loft([[0,1],[.55,.7],[1,.08]].map(([t,taper])=>
    ring(5,[(x+dx*t)*size,origin+(y+dy*t)*size,z+(depth+t*.06)*size],r*taper*size,r*taper*size,r*taper*size,head,{wrinkle:.1})),
    hair,{start:true,end:true});
  }
 }
 if(look.hair==='bun')tuft([1.02,-.3],.2,.21);
 if(look.hair==='ponytail'){
  tuft([.72,-.49],.13,.13);
  mesh.loft([[.72,-.5,.1],[.45,-.66,.14],[.1,-.62,.11],[-.22,-.55,.04]].map(([y,depth,r],i)=>
   ring(6,[0,origin+y*size,z+depth*size],r*size,r*size*.8,r*size*.8,i>1?blend(bones.head,bones.neck,.5):head,{wrinkle:.1})),
   hair,{end:true});
 }
}
