import {readFileSync} from 'node:fs';
import {createTrafficSimulation} from './src/world/traffic.js';
import {generateTown} from './src/world/town-generator.js';
import {parkingVisitInputs,parkingBays,parkingBayOccupied} from './src/world/parking.js';
import {rectanglesOverlap} from './src/world/driving.js';
const read=p=>JSON.parse(readFileSync(p)),w=read('alderney-world.json'),chunks=Object.values(w.objectChunkFiles).map(f=>read('alderney-world-chunks/'+f));
const items=chunks.flatMap(c=>c.records),areas=chunks.flatMap(c=>c.features??[]),records=items.filter(r=>['house','office','warehouse','factory','industrial-hall','retail','cafe'].includes(r.kind)),parking=areas.filter(a=>a.kind==='patch-parking'&&a.buildingId),bays=parking.flatMap(parkingBays),parkingRecords=items.filter(r=>['car','saloon','hatchback','sports-car','f40','4x4-truck'].includes(r.kind)&&bays.some(b=>parkingBayOccupied(b,r))),parkingVisits=parkingVisitInputs(items,areas);
const sim=createTrafficSimulation(w.points,w.ways,{count:40,scaleToRoads:true,residentTown:{records,town:generateTown(records),parking,parkingRecords},parkingVisits});
const b=bays.find(b=>b.id==="feature-1798290881677-0/0/0");console.log(b,parkingRecords.filter(r=>parkingBayOccupied(b,r)),sim.vehicles.filter(c=>c.spot?.id===b.id).map(c=>c.id));
import {createResidentJourneyPlanner} from "./src/world/traffic-journeys.js";const p=createResidentJourneyPlanner(sim.graph,records,generateTown(records),parking,parkingVisits.features);console.log(bays.filter(a=>Math.hypot(a.x-b.x,a.z-b.z)<6).map(a=>a.id)); for(const c of sim.vehicles.filter(c=>c.parkingVisit?.lots?.includes(b.patchId))){let t=p.trip(c.place,b.patchId,c.spot?.id,b.id); console.log(c.id,c.place,t?.score,t?.destination.edge.id,t?.destination.along)}
