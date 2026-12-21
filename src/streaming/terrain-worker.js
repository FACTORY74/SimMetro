import {alderney} from '../world/alderney.js';
import {configureSurface} from '../world/terrain-surface.js';
import {terrainJob} from './terrain-grid.js';

let airfield,quays=[];
configureSurface(alderney,()=>airfield,()=>quays);
self.onmessage=({data})=>{
 if(data.roads)alderney.roadEditor.setRoads(data.roads);
 if(data.edits)alderney.terrainEdits.load(data.edits);
 if(data.structures)({airfield,quays}=data.structures);
 const grid=terrainJob(data.tile,alderney);
 self.postMessage(grid,[grid.positions.buffer,grid.water.buffer,grid.kind.buffer,grid.edges.buffer]);
};
