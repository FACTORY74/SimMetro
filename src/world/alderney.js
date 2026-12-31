import {createLandUse} from './land-use.js';
import {createTerrainEdits} from './terrain-edits.js';
import {west,north,width,elevations} from './alderney-dem.js';
import {channel,landscape,pond,seaLevel} from './landscape.js';
import {noise} from './world.js';
import {snapshot} from './alderney-osm.js';
import {origin,coordinates,project,initialIslandWorld,islandFile,validIslandWorld,islandRoadLimit} from './alderney-world.js';
import {compileRoads} from './road-vectors.js';
import {indexRoads} from './osm-roads.js';
export {origin,coordinates,project};

let network;
function roadNetwork(){
 if(!network){
  const initial=initialIslandWorld();
  network=indexRoads(compileRoads(initial.points,initial.ways));
 }
 return network;
}
const u0=(origin.lon+3)*3600-west,v0=(50-origin.lat)*3600-north;
function grid(i){
 // The source flattens sea pixels to zero. Give them a shallow synthetic bed.
 return elevations[i]>0?elevations[i]*.1:-4;
}
export function elevation(x,z){
 const u=u0+x*3600/72100,v=v0+z*3600/111220;
 if(u<0||v<0||u>=width-1||v>=elevations.length/width-1)return -4;
 const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*width+i;
 return (1-b)*((1-a)*grid(k)+a*grid(k+1))+b*((1-a)*grid(k+width)+a*grid(k+width+1));
}

// Approximate Bonne Terre with a widened stream for visibility on a 2 m mesh.
// The impoundment has a level surface. The outlet descends to the north coast.
const stream=channel([
 [-860,-1600,0,-32],[-802,-1600,0,6],[-762,-1608,1,4],
 [-690,-1612,5,3.5],[-575,-1620,10,3.5],[-476,-1627,15,4],
 [-399,-1650,22,4],[-345,-1672,26,5],[-319,-1681,27,13],
 [-296,-1685,27,16],[-273,-1688,27,5],[-203,-1686,34,3.5],
 [-120,-1670,41,3.5],[-65,-1678,46,3.5],[22,-1700,55,-32]
],1.35,32);

function naturalField(x,z){
 const base=elevation(x,z);
 // Small-scale relief breaks up the grid without displacing the coastline far.
 const land=base+(noise(x,z,12,32)-.5)*.66+(noise(x,z,4,5)-.5)*.16;
 if(x>1280&&x<1510&&z< -970&&z> -1200){
  const lake=pond(x,z,1406,-1087,54,32,6.4,land);
  if(lake)return lake;
 }
 if(x< -1500&&x> -1820){
  const reach=stream(x,z,land);
  if(reach)return reach;
 }
 // Narrow causeways and the breakwater disappear in the 30 m elevation grid.
 // Give them a low dry crest with sloping sides, keeping open sea unchanged.
 if(land<.55){
  const edge=roadNetwork().distance(x,z);
  if(edge<6)return {height:Math.max(land,.55-Math.max(0,edge-1.6)*1.2),water:seaLevel};
 }
 return {height:land,water:seaLevel};
}

const terrainEdits=createTerrainEdits((x,z)=>naturalField(x,z).height);
function field(x,z){
 const p=naturalField(x,z);
 p.height+=terrainEdits.offset(x,z);
 return p;
}

export const alderney=landscape('alderney','Alderney',field,[
 {label:'Braye beach',x:103,z:-776,yaw:-1.03,pitch:-.14},
 {label:'Airport apron',x:-1581,z:660,yaw:1.235,pitch:.075},
 {label:'Victoria Street',...project(49.7143278,-2.205176),yaw:-.55,pitch:-.13},
 {label:'Braye harbour',...project(49.7232432,-2.2028195),yaw:.25,pitch:-.12},
 {label:'Harbour 12 mooring',x:-441,z:-1200,yaw:-Math.PI/2,pitch:-.09},
 {label:'South cliffs',x:-700,z:861,yaw:-2.28,pitch:-.35},
 {label:'Longis Pond',x:1468,z:-1087,yaw:1.57,pitch:-.13},
 {label:'Bonne Terre stream',x:-1678,z:-195,yaw:.55,pitch:-.25},
 {label:'Mill pond',x:-1663,z:-300,yaw:1.2,pitch:-.24},
 {label:'Brands Hatch Indy',x:1181,z:-1383,yaw:-2.45,pitch:-.1},
 {label:'Golf course - first tee',x:1049,z:-300,yaw:-1.298,pitch:-.12},
 {label:'Coastal footpath',x:-175,z:-759,yaw:-1.49,pitch:-.11},
 {label:'Industrial estate',x:-518,z:-996,yaw:.32,pitch:.03},
 {label:'Island origin',x:0,z:0,yaw:0,pitch:-.1}
]);
alderney.terrainEdits=terrainEdits;
alderney.landUse=createLandUse(project,terrainEdits);
alderney.coordinates=coordinates;
Object.defineProperty(alderney,'roadNetwork',{enumerable:true,get:roadNetwork});
alderney.roadEditor={
 initial:initialIslandWorld,serialize:islandFile,valid:validIslandWorld,limit:islandRoadLimit,
 buildingSource:()=>import('./alderney-buildings.js'),
 setRoads(roads){network=indexRoads(roads);}
};
alderney.revision='alderney-traffic-'+snapshot;
// A walkway over a stream follows the water surface without filling the river.
alderney.groundAt=(x,z)=>{
 const p=field(x,z);
 return p.height<p.water+.14&&roadNetwork().distance(x,z)<=0?p.water+.14:p.height;
};
const naturalAccess=alderney.walkable;
alderney.walkable=(x,z)=>naturalAccess(x,z)||roadNetwork().distance(x,z)<=0;
