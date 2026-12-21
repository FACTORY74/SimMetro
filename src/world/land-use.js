import {raster,runs} from './alderney-cover.js';

// Order is part of the saved format. Low three bits select a material,
// bits 3-7 store coverage and bit 8 selects the specialty palette.
export const covers=[
 [10,'Woodland','#456338'],[20,'Shrubland','#77763d'],
 [30,'Grassland','#849854'],[40,'Cropland','#bdab60'],
 [50,'Built-up','#ac9f91'],[60,'Bare ground','#bfab85'],
 [80,'Water bed','#786e58'],[90,'Wetland','#596b43']
].map(([code,label,color])=>({code,label,color}));

export const finishes=[
 [501,50,'Tarmac','#494c50'],[502,50,'Concrete','#c4c2b9'],
 [503,50,'Hardpack','#a78965'],[301,30,'Wildflower','#719344'],
 [302,30,'Lawn','#539944'],[303,30,'Long grass','#a6a04d'],
 [601,60,'Gravel','#989388'],[602,60,'Sand','#ebd098']
].map(([code,parent,label,color])=>({code,parent,label,color}));
export const materials=[...covers,...finishes];
const materialIndex=value=>(value&7)+((value&256)>>5);
const coverage=value=>(value>>3)&31;

// A mown lawn is represented by the surface alone.
export function grassStyle(code){
 if(code===30)return 'grass';
 if(code===301)return 'flowers';
 if(code===303)return 'long';
 return null;
}

export function paintValue(old,code,weight){
 const index=materials.findIndex(c=>c.code===code);
 const alpha=coverage(old),previous=materialIndex(old);
 if(code===0){
  const remaining=Math.max(0,alpha-Math.round(31*weight));
  return remaining?(remaining<<3)|(old&263):0;
 }
 if(index<0)throw Error('Unknown land use');
 // Fade a different override out before replacing it at soft edges.
 if(alpha&&previous!==index&&weight<.5){
  const remaining=paintValue(old,0,weight);
  if(remaining)return remaining;
 }
 const start=previous===index?alpha:0;
 const next=Math.round(start+(31-start)*weight);
 return next?(next<<3)|(index&7)|((index&8)<<5):old;
}

export function createLandUse(project,edits){
 const {width,height,west,north,dx,dy}=raster;
 const corner=project(north,west),step=project(north+dy,west+dx);
 const sx=step.x-corner.x,sz=step.z-corner.z;
 const cells=new Uint8Array(width*height),data=atob(runs);
 let pos=0;
 for(let i=0;i<data.length;i+=3){
  const count=data.charCodeAt(i+1)*256+data.charCodeAt(i+2);
  cells.fill(data.charCodeAt(i),pos,pos+count);pos+=count;
 }
 function referenceAt(x,z){
  const i=Math.floor((x-corner.x)/sx),j=Math.floor((z-corner.z)/sz);
  return i>=0&&j>=0&&i<width&&j<height?cells[j*width+i]:0;
 }
 function paintedAt(x,z){
  const paint=edits.paintAt(x,z);
  return coverage(paint)>=16?materials[materialIndex(paint)]:undefined;
 }
 function materialAt(x,z){
  const override=paintedAt(x,z);
  if(override)return override;
  const code=referenceAt(x,z);
  return covers.find(c=>c.code===code);
 }
 function at(x,z){
  const material=materialAt(x,z);
  return material?.parent??material?.code??0;
 }
 return {width,height,corner,sx,sz,cells,referenceAt,at,materialAt,paintedAt};
}
