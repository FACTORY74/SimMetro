import {readFileSync} from 'node:fs';
import {createTrafficSimulation} from './src/world/traffic.js';
import {generateTown} from './src/world/town-generator.js';
import {parkingVisitInputs,parkingBays,parkingBayOccupied} from './src/world/parking.js';
import {rectanglesOverlap} from './src/world/driving.js';
const read=p=>JSON.parse(readFileSync(p)),w=read('alderney-world.json'),chunks=Object.values(w.objectChunkFiles).map(f=>read('alderney-world-chunks/'+f));
const items=chunks.flatMap(c=>c.records),areas=chunks.flatMap(c=>c.features??[]),records=items.filter(r=>['house','office','warehouse','factory','industrial-hall','retail','cafe'].includes(r.kind)),parking=areas.filter(a=>a.kind==='patch-parking'&&a.buildingId),bays=parking.flatMap(parkingBays),parkingRecords=items.filter(r=>['car','saloon','hatchback','sports-car','f40','4x4-truck'].includes(r.kind)&&bays.some(b=>parkingBayOccupied(b,r))),parkingVisits=parkingVisitInputs(items,areas);
const sim=createTrafficSimulation(w.points,w.ways,{count:40,scaleToRoads:true,residentTown:{records,town:generateTown(records),parking,parkingRecords},parkingVisits});
const v=sim.vehicles,seen=new Set(),hits=new Set(),counts={},id=c=>c.id.slice(8);
let max=0,active=0;
for(let i=1;i<=108000;i++){
sim.update(1/30);
for(let c of v){
c.wait=c.parked||c.speed>.1?0:(c.wait??0)+1;
if(c.wait===450) console.log("delay",i,c.id,c.edge.id,c.stopReason,c.blockedBy,c.next?.id);if(c.wait){counts[c.stopReason]=(counts[c.stopReason]??0)+1;if(c.wait>max)max=c.wait}
if(c.speed>.1)active++;
if(c.parked&&c.spot)seen.add(c.spot.id);
if(c.parked||Math.abs(c.x+585)>30||Math.abs(c.z+985)>25)continue;
for(const b of v)if(b!==c&&(!b.parked||b.visibleParked)&&Math.abs(c.x-b.x)<6&&Math.abs(c.z-b.z)<6&&rectanglesOverlap({...c,w:2.1,d:4.4},{...b,w:2.1,d:4.4})){
let msg=[c.edge.id,b.edge.id].join(' ');if(!hits.has(msg))console.log('overlap',i,c.id,b.id,msg);hits.add(msg);
}}
if(seen.size===23){console.log("covered",i);break;}if(i%3000===0) console.log(i,v.filter(c=>c.speed>.1).length,'moving',v.filter(c=>c.wait>450).length,'waiting',seen.size,'bays',max/30,active/i);
}
console.log(counts)
for(let c of v.filter(c=>c.wait>450))console.log(id(c),c.wait,c.edge.id,c.stopReason,c.blockedBy,c.phase)



console.log(parkingVisits.features.flatMap(parkingBays).filter(b=>!seen.has(b.id)).map(b=>b.id));
