import {alderney} from '../world/alderney.js';
import {configureSurface} from '../world/terrain-surface.js';
import {treeCell} from './vegetation-cells.js';

let airfield,quays=[];
configureSurface(alderney,()=>airfield,()=>quays);
self.onmessage=({data})=>{
 if(data.roads)alderney.roadEditor.setRoads(data.roads);
 if(data.edits)alderney.terrainEdits.load(data.edits);
 if(data.structures)({airfield,quays}=data.structures);
 const height=alderney.terrainSurface.height;
 self.postMessage({version:data.version,cells:data.keys.map(key=>[key,treeCell(key,alderney,[],height)])});
};
