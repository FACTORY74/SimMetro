import {alderney} from '../world/alderney.js';
import {configureSurface} from '../world/terrain-surface.js';
import {terrainBuffers} from '../rendering/terrain-buffers.js';
import {polygonLayers} from '../world/quays.js';
import {waterBuffers} from '../rendering/water-buffers.js';
import {workerRoads} from '../rendering/road-buffers.js';
import {terrainJob,subdivisions} from './terrain-grid.js';

let airfield,quays=[];
configureSurface(alderney,()=>airfield,()=>quays);
self.onmessage=({data})=>{
 if(data.roads)alderney.roadEditor.setRoads(data.roads);
 if(data.edits)alderney.terrainEdits.load(data.edits);
 if(data.structures)({airfield,quays}=data.structures);
 const grid=terrainJob(data.tile,alderney);
 const surface=alderney.terrainSurface;
 const buffers=terrainBuffers(data.tile,surface,surface.height,grid,polygonLayers(quays).quays);
 const roads=workerRoads(data.tile,subdivisions,buffers,alderney.roadNetwork);
 const water=waterBuffers(data.tile,buffers);
 // Cut roads reuse the terrain index buffer. Transfer shared storage once.
 const arrays=[...Object.values(buffers),...Object.values(roads??{}),...Object.values(water??{})];
 const transfer=new Set(arrays.filter(ArrayBuffer.isView).map(a=>a.buffer));
 self.postMessage({buffers,roads,water,trees:grid.trees},[...transfer]);
};
