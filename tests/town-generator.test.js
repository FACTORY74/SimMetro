import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,unlink,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {generateTown} from '../src/world/town-generator.js';
import {initialIslandWorld} from '../src/world/alderney-world.js';
import {splitObjectChunks} from '../src/world/object-chunks.js';
import {generateTownFile} from '../scripts/generate-town.js';

const record=(id,kind,x)=>({id,kind,x,z:0,yaw:0,seed:1});
const records=[record('home-a','house',0),record('home-b','house',10),record('shop','retail',5),record('yard','warehouse',20)];

test('town generation is seeded, order-independent and connects households and workplaces',()=>{
 const original=structuredClone(records),town=generateTown(records,42);
 assert.deepEqual(town,generateTown([...records].reverse(),42));
 assert.notDeepEqual(town,generateTown(records,43));
 assert.deepEqual(records,original);
 assert.deepEqual(town.clock,{day:0,minute:480});
 assert.equal(town.households.length,2);
 const people=new Map(town.residents.map(person=>[person.id,person]));
 assert.equal(people.size,town.residents.length);
 for(const home of town.households){
  assert.ok(records.some(item=>item.id===home.homeId&&item.kind==='house'));
  assert.ok(home.residentIds.length>=1&&home.residentIds.length<=4);
  for(const id of home.residentIds)assert.equal(people.get(id).householdId,home.id);
 }
 const assigned=new Set();
 for(const workplace of town.workplaces){
  assert.ok(workplace.workerIds.length<=workplace.capacity);
  assert.ok(records.some(item=>item.id===workplace.buildingId&&item.kind===workplace.kind));
  assert.ok(Object.values(workplace.inventory).every(value=>Number.isInteger(value)&&value>=0));
  for(const id of workplace.workerIds){
   assert.ok(!assigned.has(id));assigned.add(id);
   assert.equal(people.get(id).workplaceId,workplace.id);
   assert.ok(people.get(id).occupation);
  }
 }
 for(const person of town.residents)assert.equal(assigned.has(person.id),person.workplaceId!==null);
});

test('households without workplaces are valid and invalid input fails explicitly',()=>{
 const town=generateTown([record('home','house',0)]);
 assert.deepEqual(town.workplaces,[]);
 assert.ok(town.residents.every(person=>person.workplaceId===null&&person.occupation===null));
 assert.throws(()=>generateTown([record('shop','retail',0)]),/at least one house/);
 assert.throws(()=>generateTown(records,-1),/seed/);
 assert.throws(()=>generateTown([...records,records[0]]),/valid world object/);
});

test('generation loads chunked worlds, writes JSON and never overwrites an existing file',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'simmetro-town-'));
 const worldPath=path.join(dir,'world.json'),outputPath=path.join(dir,'town.json'),chunksDir=path.join(dir,'world-chunks');
 const {mkdir}=await import('node:fs/promises');
 const files=[];
 try{
  await mkdir(chunksDir);
  const {manifest,chunks}=splitObjectChunks({...initialIslandWorld(),records});
  await writeFile(worldPath,JSON.stringify(manifest));files.push(worldPath);
  for(const [key,chunk] of chunks){
   const filename=path.join(chunksDir,manifest.objectChunkFiles[key]);
   await writeFile(filename,JSON.stringify(chunk));files.push(filename);
  }
  const town=await generateTownFile(worldPath,outputPath,7);files.push(outputPath);
  assert.deepEqual(JSON.parse(await readFile(outputPath,'utf8')),town);
  await assert.rejects(generateTownFile(worldPath,outputPath,8),error=>error.code==='EEXIST');
  assert.deepEqual(JSON.parse(await readFile(outputPath,'utf8')),town);
 }finally{
  for(const file of files)await unlink(file);
  await rmdir(chunksDir);await rmdir(dir);
 }
});
