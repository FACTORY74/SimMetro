import {paintValue} from './land-use.js';
// Displacements in centimetres on the same 2 m lattice as detail tiles.
// The source elevation model remains untouched. Empty worlds have no grid.
const spacing=2,limit=4096,stride=limit+1,maxPoints=250000;
const key=(i,j)=>(j+limit/2)*stride+i+limit/2;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));

export function validTerrainEdits(rows,paint=false){
 if(rows===undefined)return true;
 if(!Array.isArray(rows)||rows.length>maxPoints)return false;
 const seen=new Set();
 for(const row of rows){
  if(!Array.isArray(row)||row.length!==3||!row.every(Number.isInteger))return false;
  const [x,z,cm]=row;
  if(x%spacing||z%spacing||Math.abs(x)>limit||Math.abs(z)>limit||(paint?cm<8||cm>511||(cm&255)<8:!cm||Math.abs(cm)>100000))return false;
  const id=key(x/spacing,z/spacing);
  if(seen.has(id))return false;
  seen.add(id);
 }
 return true;
}

export function createTerrainEdits(baseHeight){
 const grid=new Map(),paint=new Map(),undo=[],redo=[];
 let stroke=null,revision=0;
 function load(rows=[],landUse=[]){
  if(!validTerrainEdits(rows)||!validTerrainEdits(landUse,true))throw Error('Invalid terrain edits.');
  grid.clear();paint.clear();
  for(const [x,z,v] of landUse)paint.set(key(x/spacing,z/spacing),v);
  undo.length=redo.length=0;stroke=null;
  for(const [x,z,cm] of rows)grid.set(key(x/spacing,z/spacing),cm);
  revision++;
 }
 function serialize(layer=grid){
  return Array.from(layer,([id,cm])=>[(id%stride)*spacing-limit,Math.floor(id/stride)*spacing-limit,cm]);
 }
 function value(i,j){
  if(Math.abs(i)>limit/spacing||Math.abs(j)>limit/spacing)return 0;
  return grid.get(key(i,j))??0;
 }
 function offset(x,z){
  if(!grid.size)return 0;
  const u=x/spacing,v=z/spacing,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
  if(!a&&!b)return value(i,j)/100;
  // Use the same diagonal as the terrain mesh, including negative tiles.
  return (a+b<=1?
   value(i,j)*(1-a-b)+value(i+1,j)*a+value(i,j+1)*b:
   value(i+1,j+1)*(a+b-1)+value(i+1,j)*(1-b)+value(i,j+1)*(1-a))/100;
 }
 function write(layer,id,v){if(v)layer.set(id,v);else layer.delete(id);}
 function paintAt(x,z){
  if(Math.abs(x)>limit||Math.abs(z)>limit)return 0;
  return paint.get(key(Math.round(x/spacing),Math.round(z/spacing)))??0;
 }
 function begin(tool,target){
  const painting=tool==='paint';
  stroke={tool,target,layer:painting?paint:grid,before:new Map(),bounds:{painting,minX:Infinity,minZ:Infinity,maxX:-Infinity,maxZ:-Infinity}};
 }
 // Snapshot the current surface plus a one-cell border so each point
 // reads the same pre-stroke neighbourhood, independent of scan order.
 function smoothingPass(x0,z0,x1,z1,protectedAt){
  const width=x1-x0+3;
  const heights=new Float64Array(width*(z1-z0+3));
  const index=(i,j)=>(j-z0+1)*width+i-x0+1;
  for(let j=z0-1;j<=z1+1;j++)for(let i=x0-1;i<=x1+1;i++){
   const x=i*spacing,z=j*spacing;
   heights[index(i,j)]=Math.abs(x)>limit||Math.abs(z)>limit||protectedAt?.(x,z)?
    NaN:baseHeight(x,z)*100+value(i,j);
  }
  // A 3x3 Gaussian kernel. Skip both sides of a pair at a protected
  // boundary so a straight incline stays straight even along the edge.
  const pairs=[1,width,width-1,width+1];
  return (i,j)=>{
   const k=index(i,j),centre=heights[k];
   let sum=0;
   for(const d of pairs){
    const diff=heights[k-d]+heights[k+d]-2*centre;
    if(Number.isFinite(diff))sum+=diff*(d===1||d===width?2:1);
   }
   return sum/16;
  };
 }
 function stamp(x,z,radius,amount,protectedAt,strength=1){
  const {tool,target,layer,before,bounds}=stroke;
  const min=n=>Math.ceil(Math.max(-limit,n-radius)/spacing);
  const max=n=>Math.floor(Math.min(limit,n+radius)/spacing);
  const x0=min(x),z0=min(z),x1=max(x),z1=max(z);
  if(x0>x1||z0>z1)return false;
  let changed=false;
  const passes=tool==='smooth'?Math.ceil(clamp(strength,1,3)):1;
  for(let pass=0;pass<passes;pass++){
   const smooth=tool==='smooth'?smoothingPass(x0,z0,x1,z1,protectedAt):null;
   for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
    const px=i*spacing,pz=j*spacing,d=Math.hypot(x-px,z-pz)/radius;
    if(d>=1||protectedAt?.(px,pz))continue;
    const id=key(i,j),old=layer.get(id)??0;
    const t=clamp((1-d)/(tool==='level'?.4:.82),0,1),weight=t*t*(3-2*t);
    let next;
    if(tool==='paint')next=paintValue(old,target,clamp(strength*weight,0,1));
    else{
     let delta;
     if(smooth)delta=smooth(i,j)*clamp(amount*1.6*clamp(strength-pass,0,1),0,1);
     else if(tool==='level')delta=((target-baseHeight(px,pz))*100-old)*clamp(strength,0,1);
     else delta=(tool==='raise'?1:-1)*amount*strength*100;
     next=clamp(Math.round(old+delta*weight),-100000,100000);
    }
    if(old===next)continue;
    if(!old&&next&&layer.size>=maxPoints)throw Error('Terrain edit limit reached. Undo a stroke to free space.');
    if(!before.has(id))before.set(id,old);
    write(layer,id,next);changed=true;
    bounds.minX=Math.min(bounds.minX,px-spacing);bounds.maxX=Math.max(bounds.maxX,px+spacing);
    bounds.minZ=Math.min(bounds.minZ,pz-spacing);bounds.maxZ=Math.max(bounds.maxZ,pz+spacing);
   }
  }
  return changed;
 }
 function finish(cancel=false){
  const entry=stroke;stroke=null;
  if(!entry?.before.size)return;
  if(cancel){
   for(const [id,cm] of entry.before)write(entry.layer,id,cm);
  }else{
   undo.push(entry);if(undo.length>32)undo.shift();redo.length=0;
  }
  revision++;return entry.bounds;
 }
 function swap(from,to){
  const entry=from.pop();if(!entry)return;
  for(const [id,cm] of entry.before){
   entry.before.set(id,entry.layer.get(id)??0);write(entry.layer,id,cm);
  }
  to.push(entry);revision++;return entry.bounds;
 }
 return {load,serialize:()=>serialize(),serializePaint:()=>serialize(paint),paintAt,offset,begin,stamp,finish,undo:()=>swap(undo,redo),redo:()=>swap(redo,undo),
  get canUndo(){return !!undo.length;},get canRedo(){return !!redo.length;},get revision(){return revision;}};
}
