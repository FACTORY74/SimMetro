import {smoothTileEdgeNormals} from '../rendering/terrain-normals.js';
import {treesForTile} from '../world/trees.js';

export const subdivisions=32;
export const kinds=['grass','sand','gravel','rock','sea','freshwater','concrete'];

// Transfer numeric buffers instead of cloning over a thousand sample objects.
// Keep double precision until quay clipping and shoreline comparisons finish.
export function terrainGrid(tile,surface){
 const n=subdivisions,count=(n+1)**2,step=tile.size/n;
 const positions=new Float64Array(3*count),water=new Float64Array(count),kind=new Uint8Array(count);
 for(let j=0,k=0;j<=n;j++)for(let i=0;i<=n;i++,k++){
  const p=surface.sample(tile.x+i*step,tile.z+j*step);
  positions[3*k]=i*step;positions[3*k+1]=p.height;positions[3*k+2]=j*step;
  water[k]=p.water;kind[k]=kinds.indexOf(p.kind);
 }
 const edges=new Float32Array(count*3);
 smoothTileEdgeNormals(edges,tile,n,surface.height);
 return {positions,water,kind,edges};
}

export function terrainJob(tile,landscape){
 const grid=terrainGrid(tile,landscape.terrainSurface);
 if(tile.size<=128)grid.trees=treesForTile(tile,[],landscape);
 return grid;
}
