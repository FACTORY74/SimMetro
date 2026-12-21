import {rng} from './world.js';

// A model uses one vertex-coloured triangle stream for wood and foliage.
// Local Y=0 is the soil line. Root flares extend below it on sloping ground.
export function treeMesh(species,variant=0,distant=false){
 const positions=[],colors=[],random=rng(7201+variant*397);
 const tau=2*Math.PI,cos=Math.cos,sin=Math.sin;
 const birch=species==='birch',willow=species==='willow',pine=species==='conifer';
 const bark=birch?0xe4decb:willow?0x655137:pine?0x794c33:0x674635;
 const leaf=birch?[0x779e35,0x92b749,0xb2c958]:willow?[0x598637,0x80a438,0xa2bd49]:
  pine?[0x1d503c,0x29674c,0x428354]:[0x35662b,0x498434,0x6a9c3e];
 function face(a,b,c,color){
  positions.push(...a,...b,...c);colors.push(color);
 }
 function join(bottom,top,color){
  for(let i=0;i<bottom.length;i++){
   const next=(i+1)%bottom.length;
   if(bottom[i]!==bottom[next])face(bottom[i],top[i],bottom[next],color);
   if(top[i]!==top[next])face(top[i],top[next],bottom[next],color);
  }
 }
 function ring(n,point){return Array.from({length:n},(_,i)=>point(tau*i/n,i));}
 function limb(a,b,r0,r1,n=5,color=bark){
  // Orient the two end rings perpendicular to the limb.
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
  const turn=Math.atan2(dz,dx),tilt=Math.atan2(Math.hypot(dx,dz),dy);
  const section=(p,r)=>ring(n,t=>{
   const u=r*cos(t),v=r*sin(t);
   return [p[0]+u*cos(tilt)*cos(turn)-v*sin(turn),p[1]-u*sin(tilt),p[2]+u*cos(tilt)*sin(turn)+v*cos(turn)];
  });
  join(section(a,r0),section(b,r1),color);
 }
 const diameter=birch ? .35:pine ? .61:willow ? .85:.96;
 const fork=birch?4.2:pine?3.4:willow?2.85:2.65;
 const foot=[0,-.54,0],base=[0,.47,0],joint=[0,fork,0];
 const top=[0,pine?11.7:birch?9.1:6.7,0];
 if(distant){
  limb(foot,top,diameter*.58,.11,5);
 }else{
  limb(foot,base,diameter*.82,diameter*.49,8);
  limb(base,joint,diameter*.49,diameter*.37,8);
  limb(joint,top,diameter*.37,.07,8);
  for(let i=0;i<5;i++){
   const a=tau*i/5+.32*random();
   limb([0,.77,0],[diameter*cos(a),-.24,diameter*sin(a)],diameter*.34,.07,5);
  }
  if(birch)for(let i=0;i<11;i++){
   const y=.55+i*.32,a=i*2.4,r=.175-.01*y;
   limb([r*cos(a),y,r*sin(a)],[r*cos(a+.9),y+.06,r*sin(a+.9)],.036,.013,4,0x514635);
  }
 }
 const trunkTriangles=colors.length;
 // Uneven rings create broad, overlapping leaf clusters with darker undersides.
 function cluster(x,y,z,w,h,d,tone){
  const n=distant?5:7,phase=random()*tau;
  const layer=(dy,r,shift)=>ring(n,a=>{
   const size=r*(.82+random()*.31);
   return [x+w*size*cos(a+phase+shift),y+h*(dy+(random()-.5)*.27),z+d*size*sin(a+phase+shift)];
  });
  const lower=layer(-.31,1,0),upper=layer(.46,.87,.34);
  join(Array(n).fill([x,y-h*.9,z]),lower,leaf[0]);
  join(lower,upper,leaf[tone]);
  join(upper,Array(n).fill([x+.14*w,y+h,z]),leaf[Math.min(tone+1,2)]);
 }

 if(pine){
  // Overlapping skirts with a jagged fringe and a recessed dark underside.
  const tiers=distant?5:7,n=distant?8:16;
  for(let i=0;i<tiers;i++){
   const f=i/(tiers-1),y=2+7.9*f,r=2.32-1.52*f,phase=i*2.4+random();
   const rim=ring(n,(a,k)=>{
    const l=r*(k%2 ? .78:1)*(.93+.14*random());
    return [l*cos(a+phase),y+(k%2 ? .22:-.2)-random()*.28,l*sin(a+phase)];
   });
   join(Array(n).fill([0,y+.18,0]),rim,leaf[0]);
   const tip=Array(n).fill([0,y+3.9-1.05*f,0]);
   if(distant)join(rim,tip,leaf[i===tiers-1?2:1]);
   else{
    const shoulder=ring(n,a=>[.58*r*cos(a+phase+.09),y+1.36+random()*.26,.58*r*sin(a+phase+.09)]);
    join(rim,shoulder,leaf[i<2?0:1]);join(shoulder,tip,leaf[i>=4?2:1]);
   }
  }
 }else if(willow){
  cluster(0,6.2,0,2.85,1.8,2.82,1);
  const count=distant?6:9;
  for(let i=0;i<count;i++){
   const a=tau*i/count,l=2.38+random()*.42,y=5.35+random()*.8;
   const elbow=[1.26*cos(a),y-.66,1.26*sin(a)],end=[l*cos(a),y,l*sin(a)];
   if(!distant){
    limb(joint,elbow,.225,.14);limb(elbow,end,.15,.069);
   }
   cluster(...end,1.32,1.32,1.32,i%3===0?2:1);
   const strands=distant?2:4;
   for(let j=0;j<strands;j++){
    const t=a+(j-(strands-1)/2)*(distant ? .42:.165),r=l+.5+random()*.45;
    const w=distant ? .95:.27+random()*.31,low=.78+random()*2.15;
    const bend=ring(5,b=>[r*cos(t)+w*cos(b),y-1.38,(r*sin(t))+w*sin(b)]);
    const start=Array(5).fill([(l-.15)*cos(t),y+.45,(l-.15)*sin(t)]);
    const sway=.22*random()-.11;
    const tip=Array(5).fill([(r+.18)*cos(t+sway),low,(r+.18)*sin(t+sway)]);
    if(distant)join(tip,bend,leaf[j%2]);
    else{
     const fringe=ring(5,b=>[(r+.24)*cos(t)+w*.51*cos(b),low+.56,(r+.24)*sin(t)+w*.51*sin(b)]);
     join(tip,fringe,leaf[1]);join(fringe,bend,leaf[j%2]);
    }
    join(bend,start,leaf[1+i%2]);
   }
  }
 }else{
  const count=distant?5:birch?8:10;
  for(let i=0;i<count;i++){
   const a=i*2.4+random()*.43,f=i/count;
   const l=(birch?1.23:2.57)*(1-.38*f)*(.88+.24*random());
   const y=(birch?5.6:4.7)+(birch?3.8:2.63)*f+random()*.42;
   const end=[l*cos(a),y,l*sin(a)],elbow=[.61*end[0],y-1.26,.61*end[2]];
   if(distant)limb(joint,end,diameter*.18,.05,3);
   else{
    const r=diameter*(.22-.09*f);
    limb([0,fork-.48+f*2.85,0],elbow,r,r*.66);
    limb(elbow,end,r*.7,.047);
   }
   const w=(birch?1.06:1.87)*(distant?1.25:.9+random()*.22);
   cluster(...end,w,birch?1.69:1.65,w,i%4===0?2:1);
  }
  cluster(0,birch?9.12:7.47,0,birch?1.27:2.36,birch?1.98:1.85,birch?1.38:2.21,1);
 }
 return {positions,colors,trunkTriangles};
}
