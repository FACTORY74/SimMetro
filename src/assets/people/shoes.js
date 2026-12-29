// Shoes part. Built heel-to-toe within the footprint used for ground contact.
import {colour,bind,vertex,ring} from './skin-mesh.js';

// position along the foot, half width (of the foot width), upper height (of the ankle height)
const lasts={
 sneaker:[[0,.42,1.15],[.08,.52,1.45],[.3,.55,1.55],[.5,.54,1.3],[.72,.6,1.02],[.9,.57,.84],[1,.42,.6]],
 trainer:[[0,.43,1.2],[.08,.53,1.52],[.3,.55,1.6],[.52,.54,1.26],[.74,.61,.96],[.92,.55,.8],[1,.4,.58]],
 boot:[[0,.46,1.95],[.08,.56,2.2],[.34,.57,2.2],[.52,.56,1.55],[.72,.61,1.16],[.9,.58,.98],[1,.44,.7]],
 formal:[[0,.38,1.05],[.08,.47,1.32],[.3,.49,1.34],[.52,.48,1.08],[.74,.52,.78],[.92,.45,.62],[1,.26,.45]]
};

export function buildShoes(mesh,rig,look,detail){
 const {joints,bones,dimensions}=rig,{ankle,footWidth,footLength}=dimensions;
 const upper=colour(look.colour),sole=colour(look.trim,.92),lace=colour(look.trim,look.style==='formal'?1.6:1.05);
 const toe=colour(look.colour,1.12);
 const last=lasts[look.style],stations=detail<2?last:[last[0],last[2],last[4],last[6]];
 for(const side of ['left','right']){
  const foot=joints[`${side}Foot`],skin=bind(bones[`${side}Foot`]),floor=foot.y-ankle;
  // The toe cap reaches forward of the ankle and the heel a little behind it.
  const at=(x,y,z)=>vertex(foot.x+x*footWidth*1.13,floor+y*ankle*1.32,foot.z+(z*1.04-.25)*footLength,skin);
  const thick=look.style==='formal'?.22:look.style==='boot'?.39:.31;
  mesh.loft(stations.map(([z,w])=>[at(-w,0,z),at(w,0,z),at(w*1.07,thick*.7,z),at(w*1.02,thick,z),
   at(-w*1.02,thick,z),at(-w*1.07,thick*.7,z)]),sole,{start:true,end:true});
  mesh.loft(stations.map(([z,w,top])=>[at(-w*.96,thick,z),at(w*.96,thick,z),at(w*.93,top*.72,z),at(w*.6,top,z),
   at(-w*.6,top,z),at(-w*.93,top*.72,z)]),(row)=>look.style!=='formal'&&row>=stations.length-3?toe:upper,
   {start:true,end:true,endPaint:toe});
  if(detail)continue;
  const height=z=>{
   const b=last.findIndex(s=>s[0]>=z),a=last[b-1],c=last[b],t=(z-a[0])/(c[0]-a[0]);
   return a[2]+(c[2]-a[2])*t;
  };
  // Padded collar round the ankle, then broad laces across the instep.
  const rim=y=>ring(8,[foot.x,floor+y*ankle*1.32,foot.z-footLength*.05],footWidth*.55,footLength*.2,footLength*.17,skin);
  mesh.loft([rim(last[1][2]*.86),rim(last[1][2]*1.02)],colour(look.colour,.8));
  for(const z of [.42,.565,.71]){
   const quad=[at(-.31,height(z)+.025,z),at(.31,height(z)+.025,z),at(.31,height(z+.066)+.025,z+.066),at(-.31,height(z+.066)+.025,z+.066)];
   mesh.triangle(quad[0],quad[2],quad[1],lace);mesh.triangle(quad[0],quad[3],quad[2],lace);
  }
 }
}
