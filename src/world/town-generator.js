import {rng} from './world.js';
import {validObjectRecords} from './objects.js';

const firstNames=['Alex','Amelia','Ben','Charlie','Daisy','Elliot','Grace','Harry','Isla','Jamie','Jesse','Louise','Maya','Noah','Olivia','Sam','Sophie','Theo'];
const surnames=['Baker','Bell','Clarke','Davies','Evans','Foster','Green','Hill','Jones','Martin','Morgan','Palmer','Reed','Taylor','Walker','Wilson'];
const businesses={
 office:{name:'Office',role:'office worker',capacity:6,stock:{supplies:24}},
 warehouse:{name:'Warehouse',role:'warehouse worker',capacity:8,stock:{goods:120}},
 factory:{name:'Factory',role:'factory worker',capacity:10,stock:{materials:100,goods:30}},
 'industrial-hall':{name:'Workshop',role:'workshop worker',capacity:6,stock:{materials:60,goods:20}},
 retail:{name:'Shop',role:'shop worker',capacity:4,stock:{goods:80}},
 cafe:{name:'Cafe',role:'cafe worker',capacity:4,stock:{ingredients:60,meals:20}}
};
const compare=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
const pick=(random,items)=>items[Math.floor(random()*items.length)];

function recordSeed(seed,id){
 let value=seed|0;
 for(let i=0;i<id.length;i++)value=Math.imul(value^id.charCodeAt(i),16777619);
 return value;
}

// Generate identities and assignments, not moving agents or an economy.
// Each building's random stream is independent of the order of world records.
export function generateTown(records,seed=1){
 if(!validObjectRecords(records))throw Error('Town generation needs valid world object records.');
 if(!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)throw Error('Town seed must be an integer from 0 to 4294967295.');
 const homes=records.filter(record=>record.kind==='house').sort(compare);
 const buildings=records.filter(record=>Object.hasOwn(businesses,record.kind)).sort(compare);
 if(!homes.length)throw Error('Town generation needs at least one house.');
 const households=[],residents=[],workplaces=[];
 const homePositions=new Map(homes.map(home=>[home.id,home]));
 for(const home of homes){
  const random=rng(recordSeed(seed,home.id)),id='household:'+home.id;
  const household={id,homeId:home.id,residentIds:[],money:200+Math.floor(random()*601),inventory:{food:4+Math.floor(random()*9)}};
  const count=1+Math.floor(random()*4);
  for(let i=0;i<count;i++){
   const resident={id:id+':resident:'+i,name:pick(random,firstNames)+' '+pick(random,surnames),
    age:18+Math.floor(random()*58),householdId:id,workplaceId:null,occupation:null};
   household.residentIds.push(resident.id);residents.push(resident);
  }
  households.push(household);
 }
 for(const building of buildings){
  const spec=businesses[building.kind];
  workplaces.push({id:'workplace:'+building.id,buildingId:building.id,kind:building.kind,name:spec.name,
   capacity:spec.capacity,workerIds:[],money:2000,inventory:{...spec.stock}});
 }
 const available=residents.filter(person=>person.age<65);
 const residentHomes=new Map(households.map(home=>[home.id,homePositions.get(home.homeId)]));
 for(const workplace of workplaces){
  const building=buildings.find(item=>item.id===workplace.buildingId);
  available.sort((a,b)=>{
   const first=residentHomes.get(a.householdId),second=residentHomes.get(b.householdId);
   return Math.hypot(first.x-building.x,first.z-building.z)-Math.hypot(second.x-building.x,second.z-building.z)||compare(a,b);
  });
  for(const person of available.splice(0,workplace.capacity)){
   person.workplaceId=workplace.id;
   person.occupation=businesses[workplace.kind].role;
   workplace.workerIds.push(person.id);
  }
 }
 return {version:1,seed,clock:{day:0,minute:480},households,residents,workplaces};
}
