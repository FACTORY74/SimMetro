import {landscape} from './landscape.js';
import {createTerrainEdits} from './terrain-edits.js';
import {covers} from './land-use.js';
import {validWorldContents} from './world-validation.js';
import {compileRoads} from './road-vectors.js';
import {indexRoads} from './osm-roads.js';

const limit=4096,roads=[-100,-50,0,50,100];

export function initialTownWorld(){
 const points={},ways=[],records=[],features=[];
 function parking(id,x,roadZ,side,width,count=1){
  const near=roadZ+side*6,far=roadZ+side*11;
  const left=x-width/2,right=x+width/2;
  if(count>1)features.push({id:`lot:${id}`,kind:'patch-tarmac',points:[
   {x:left,z:near},{x:right,z:near},{x:right,z:far},{x:left,z:far}
  ]});
  for(let i=0;i<count;i++){
   const centre=left+width*(i+.5)/count,l=centre-1.25,r=centre+1.25;
   const points=side>0?[{x:l,z:near},{x:r,z:near},{x:r,z:far},{x:l,z:far}]:
    [{x:r,z:near},{x:l,z:near},{x:l,z:far},{x:r,z:far}];
   features.push({id:`parking:${id}${count>1?'/'+i:''}`,kind:'patch-parking',points});
  }
  features.push({id:`drive:${id}`,kind:'tarmac-drive',points:[
   {x:left,z:roadZ},{x:right,z:roadZ},{x:right,z:near},{x:left,z:near}
  ]});
 }
 for(const x of roads)for(const z of roads){
  const id=`${x},${z}`;points[id]={id,x,z};
 }
 for(const [axis,values] of [['x',roads],['z',roads]])for(const fixed of values){
  const nodes=roads.map(value=>axis==='x'?`${fixed},${value}`:`${value},${fixed}`);
  ways.push({id:`${axis}:${fixed}`,roadType:fixed===0?'distributor':'residential',nodes,
   segments:nodes.slice(1).map(()=>({kind:'line'}))});
 }
 let seed=1;
 for(let x=0;x<roads.length-1;x++)for(let z=0;z<roads.length-1;z++){
  for(const [dx,dz] of [[16,16],[16,34],[34,16],[34,34]]){
   const id=`house:${seed}`;
   const px=roads[x]+dx,side=dz===16?1:-1,roadZ=roads[z]+(side<0?50:0);
   records.push({id,kind:'house',x:px,z:roads[z]+dz,yaw:side>0?Math.PI:0,seed:seed++});
   parking(id,px+(dx===16?5.5:-5.5),roadZ,side,2.5);
  }
 }
 for(const [i,kind] of ['retail','cafe','office','warehouse'].entries()){
  const id=`business:${i}`,x=-75+i*50;
  records.push({id,kind,x,z:-125,yaw:0,seed:100+i});
  parking(id,x,-100,-1,20,4);
 }
 return {version:3,landscape:'starter-town',roadSimplification:1,points,ways,records,features};
}

export function validTownWorld(world){
 return world?.landscape==='starter-town'&&validWorldContents(world,limit)&&world.ways.every(way=>!way.osm);
}

const edits=createTerrainEdits(()=>12);
const field=(x,z)=>({height:12+edits.offset(x,z),water:0});
export const starterTown=landscape('starter-town','Starter town',field,[
 {label:'Town centre',x:0,z:18,yaw:0,pitch:-.1},
 {label:'High street',x:-75,z:-85,yaw:0,pitch:-.35}
]);
starterTown.terrainEdits=edits;
const grass=covers.find(cover=>cover.code===30);
starterTown.landUse={width:1,height:1,cells:new Uint8Array([30]),corner:{x:-4096,z:-4096},sx:8192,sz:8192,
 referenceAt:()=>30,at:()=>30,materialAt:()=>grass,paintedAt:()=>undefined};
const initial=initialTownWorld();
let network=indexRoads(compileRoads(initial.points,initial.ways));
Object.defineProperty(starterTown,'roadNetwork',{get:()=>network});
starterTown.roadEditor={
 initial:initialTownWorld,valid:validTownWorld,serialize:world=>world,limit,
 setRoads(ways){network=indexRoads(ways);}
};
