import {hash,noise,rng} from './world.js';
import {roadSurface} from './roads.js';

export const treeSpecies=['oak','willow','conifer','birch'];
const crownRadius={oak:4.2,willow:4.1,conifer:2.35,birch:2.1};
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
  radius:width*crownRadius[species],yaw:random()*Math.PI*2,tint:.86+.28*random()};
}

// Match the two triangles used by the renderer, even where the continuous
// height function curves away from the coarser mesh on a hillside.
export function meshHeight(vertices,n,step,x,z){
 const u=x/step,v=z/step,i=Math.min(n-1,Math.floor(u)),j=Math.min(n-1,Math.floor(v));
 const a=u-i,b=v-j,k=3*(j*(n+1)+i)+1;
 const nw=vertices[k],ne=vertices[k+3],sw=vertices[k+3*(n+1)],se=vertices[k+3*(n+2)];
 return a+b<=1?nw+(ne-nw)*a+(sw-nw)*b:se+(sw-se)*(1-a)+(ne-se)*(1-b);
}

function speciesAt(x,z,p,roll){
 if(p&&p.water>0&&p.depth>=-5&&roll<.82)return 'willow';
 const upland=p&&p.height>115;
 const pine=roll<(upland ? .85:.08+.48*noise(x,z,110,79));
 return pine?'conifer':roll>.79?'birch':'oak';
}

// Global 8 m cells keep neighbouring trees apart and preserve their identity
// when a tile splits into four higher detail children.
export function treesForTile(tile,roads,landscape,removedTrees){
 const trees=[];
 for(let x0=tile.x;x0<tile.x+tile.size;x0+=8)for(let z0=tile.z;z0<tile.z+tile.size;z0+=8){
  const i=x0/8,j=z0/8,id=`tree:${i}:${j}`,x=x0+2+4*hash(i,j,92),z=z0+2+4*hash(i,j,93);
  if(removedTrees?.has(id))continue;
  const p=landscape?.sample(x,z);
  if(p){
   if(p.kind!=='grass'||p.slope>.46||landscape.roadNetwork?.distance(x,z)<1.2)continue;
   const bank=p.water>0&&p.depth>=-5;
   const cover=noise(x,z,75,54);
   const density=bank ? .82:Math.min(.58,.018+Math.max(0,cover-.48)*1.6);
   if(hash(i,j,94)>=density)continue;
  }else if(Math.abs(x)<=500&&Math.abs(z)<=500||hash(i,j,94)>=.375||roadSurface(roads,x,z))continue;
  const species=speciesAt(x,z,p,hash(i,j,95));
  const seed=Math.floor(hash(i,j,96)*2**32),form=treeForm(seed,species);
  if(landscape?.places?.some(point=>Math.hypot(x-point.x,z-point.z)<form.radius+1))continue;
  trees.push({id,x,z,seed,...form});
 }
 return trees;
}
