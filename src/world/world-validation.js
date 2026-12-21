import {validTerrainEdits} from './terrain-edits.js';
import {validRoadVectors} from './road-vectors.js';
import {validObjectRecords} from './objects.js';
import {validFeatures} from './features.js';
import {validAirfield} from './airfield.js';
import {validRemovedTrees} from './trees.js';
import {validQuays} from './quays.js';
import {validStacks} from './stacks.js';

function validPoints(points,limit){
 return !!points&&typeof points==='object'&&!Array.isArray(points)&&Object.keys(points).length<=50000&&
  Object.entries(points).every(([id,p])=>p&&p.id===id&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.abs(p.x)<=limit&&Math.abs(p.z)<=limit);
}

export function validWorldContents(a,limit=500){
 return a&&a.version===3&&(a.roadSimplification===undefined||a.roadSimplification===1)&&validPoints(a.points,limit)&&
  validTerrainEdits(a.terrainEdits)&&validTerrainEdits(a.landUseEdits,true)&&validObjectRecords(a.records)&&validStacks(a.records)&&validFeatures(a.features,limit)&&validAirfield(a.airfield,limit)&&validQuays(a.quays,limit,a.airfield)&&validRemovedTrees(a.removedTrees)&&validRoadVectors(a.points,a.ways);
}

export function validWorld(a){
 return validWorldContents(a)&&a.ways.every(w=>!w.osm)&&!a.landscape;
}
