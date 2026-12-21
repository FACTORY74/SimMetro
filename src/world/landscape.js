export const seaLevel=0;
const mix=(a,b,t)=>a+(b-a)*t;
function fade(a,b,v){
 const t=Math.max(0,Math.min(1,(v-a)/(b-a)));
 return t*t*(3-2*t);
}

// Each cross-section describes [southing, easting, water elevation, half width].
// Interpolate along Z so the river has a single level across both banks.
export function channel(sections,depth,bank){
 return (x,z,land)=>{
  if(z<sections[0][0]||z>sections.at(-1)[0])return null;
  let i=1;
  while(z>sections[i][0])i++;
  const a=sections[i-1],b=sections[i],t=(z-a[0])/(b[0]-a[0]);
  const ease=t*t*(3-2*t);
  const centre=mix(a[1],b[1],ease),width=mix(a[3],b[3],ease);
  const distance=Math.abs(x-centre)-width;
  if(distance>=bank)return null;
  const level=mix(a[2],b[2],t);
  const bankHeight=level+Math.max(-depth,distance*.38);
  // A river mouth must never build a ridge across an existing seabed.
  const bed=mix(Math.min(bankHeight,land),bankHeight,fade(0,2,level));
  const blend=fade(0,bank,distance);
  return {height:mix(bed,land,blend),water:mix(level,seaLevel,fade(bank*.5,bank,distance))};
 };
}

export function pond(x,z,cx,cz,rx,rz,level,land){
 const d=(Math.hypot((x-cx)/rx,(z-cz)/rz)-1)*Math.min(rx,rz);
 if(d>18)return null;
 return {height:mix(level+Math.max(-2,d*.21),land,fade(0,18,d)),water:mix(level,seaLevel,fade(9,18,d))};
}

// Both collision and rendering use the same field, including carved river beds.
export function landscape(id,name,field,places){
 function height(x,z){return field(x,z).height;}
 function sample(x,z){
  const {height:y,water}=field(x,z);
  const slope=Math.hypot(height(x+1,z)-height(x-1,z),height(x,z+1)-height(x,z-1))/2;
  const depth=water-y,coastal=water===seaLevel;
  const kind=depth>0?(coastal?'sea':'freshwater'):
   slope>.54||y>275?'rock':
   coastal&&y<5.2&&slope<.28?'sand':
   y-water<1.1?'gravel':'grass';
  return {height:y,water,depth,slope,kind};
 }
 function walkable(x,z){
  const p=sample(x,z);
  return p.depth<=.52&&p.slope<=.92;
 }
 return {id,name,field,height,sample,walkable,places,revision:id+'-1'};
}

