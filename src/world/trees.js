import {hash,noise,rng} from './world.js';
import {roadSurface} from './roads.js';
import {treeTypes} from './tree-types.js';

export const treeSpecies=Object.keys(treeTypes);
// The bottom section flares below the soil. Interpolate its radius at y=0
// so the solid trunk matches the mesh where it meets the ground.
export const trunkBase={bottom:-.54,top:.47,lowerRadius:.82,upperRadius:.49};
export function treeTrunk(form){
 const type=treeTypes[form.species],{bottom,top,lowerRadius,upperRadius}=trunkBase;
 const radius=(lowerRadius*top-upperRadius*bottom)/(top-bottom);
 return {radius:radius*type.diameter*form.width,height:type.top*form.height,bottom:bottom*form.height};
}
// Reseed appearance independently of cell IDs, land cover and placement.
export const worldTreeSeed=20261228;
const defaultTreeId=/^tree:(0|-?[1-9]\d{0,14}):(0|-?[1-9]\d{0,14})$/;

export function validRemovedTrees(ids){
 return ids===undefined||Array.isArray(ids)&&ids.length<=50000&&new Set(ids).size===ids.length&&
  ids.every(id=>typeof id==='string'&&defaultTreeId.test(id));
}

export function treeForm(seed,species,garden=false){
 const random=rng(seed);
 species??=treeSpecies[Math.floor(random()*treeSpecies.length)];
 const size=garden ? .59+.15*random():.72+.43*random();
 const width=size*(.86+.24*random());
 return {species,variant:Math.floor(random()*2),width,height:size*(.94+.15*random()),
  radius:width*treeTypes[species].radius,yaw:random()*Math.PI*2,tint:.86+.28*random()};
}

function speciesAt(x,z,p,roll,mix,seed){
 if(p&&p.water>0&&p.depth>=-5)return roll<.76?'willow':roll<.92?'poplar':'birch';
 // Evergreen stands dominate higher ground, with occasional birch.
 if(p?.height>115)return roll<.53?'conifer':roll<.86?'scots-pine':'birch';
 if(roll<.08+.48*noise(x,z,110,seed+1)){
  return mix<.55?'conifer':mix<.9?'scots-pine':'cypress';
 }
 // Neighbouring cells share a tendency towards beech or oak.
 if(mix<.035)return 'cherry';
 if(mix<.12)return 'poplar';
 if(mix<.29)return 'birch';
 if(mix<.48)return 'maple';
 return mix<.54+.35*noise(x,z,78,seed+2)?'beech':'oak';
}

// The massing of a distant tree, shared by scattered and placed trees.
export function treeCrown(form){
 const type=treeTypes[form.species],top=type.top*form.height,bottom=Math.min(type.fork*form.height*.7,top*.4);
 return {bottom,width:form.radius*1.7,height:top-bottom,colour:type.leaves[1]};
}

// Global 8 m cells keep neighbouring trees apart and preserve their identity
// when a tile splits into four higher detail children.
export function treesForTile(tile,roads,landscape,removedTrees,worldSeed=worldTreeSeed){
 const trees=[];
 for(let x0=tile.x;x0<tile.x+tile.size;x0+=8)for(let z0=tile.z;z0<tile.z+tile.size;z0+=8){
  const i=x0/8,j=z0/8,id=`tree:${i}:${j}`,x=x0+2+4*hash(i,j,92),z=z0+2+4*hash(i,j,93);
  if(removedTrees?.has(id))continue;
  const p=landscape?.sample(x,z);
  if(p){
   if(p.kind!=='grass'||p.slope>.46||landscape.roadNetwork?.surfaceDistance(x,z)<1.2)continue;
   const bank=p.water>0&&p.depth>=-5;
   const cover=noise(x,z,75,54);
   const density=bank ? .82:Math.min(.58,.018+Math.max(0,cover-.48)*1.6);
   if(hash(i,j,94)>=density)continue;
  }else if(Math.abs(x)<=500&&Math.abs(z)<=500||hash(i,j,94)>=.375||roadSurface(roads,x,z))continue;
  const species=speciesAt(x,z,p,hash(i,j,worldSeed),hash(i,j,worldSeed+3),worldSeed);
  const seed=Math.floor(hash(i,j,worldSeed+4)*2**32),form=treeForm(seed,species);
  if(landscape?.roadNetwork?.raceDistance?.(x,z)<form.radius+1)continue;
  if(landscape?.places?.some(point=>Math.hypot(x-point.x,z-point.z)<form.radius+1))continue;
  trees.push({id,x,z,seed,...form});
 }
 return trees;
}
