import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {validIslandManifest,validIslandWorld} from '../src/world/alderney-world.js';
import {mergeObjectChunks,objectChunkFilename,validObjectChunk} from '../src/world/object-chunks.js';
import {generateTown} from '../src/world/town-generator.js';

const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));

export async function generateTownFile(worldPath,outputPath,seed=1){
 let world=JSON.parse(await readFile(worldPath,'utf8'));
 if(Array.isArray(world.objectChunks)){
  if(!validIslandManifest(world))throw Error('World manifest is invalid.');
  const folder=path.join(path.dirname(worldPath),path.basename(worldPath,'.json')+'-chunks'),chunks=new Map();
  for(const key of world.objectChunks){
   const filename=world.objectChunkFiles?.[key]??objectChunkFilename(key);
   const contents=await readFile(path.join(folder,filename));
   const expected=filename.match(/\.([a-f0-9]{64})\.json$/)?.[1];
   if(expected&&createHash('sha256').update(contents).digest('hex')!==expected)throw Error('Object chunk failed its content hash: '+key);
   const chunk=JSON.parse(contents.toString('utf8'));
   if(!validObjectChunk(key,chunk))throw Error('Object chunk is invalid: '+key);
   chunks.set(key,chunk);
  }
  world=mergeObjectChunks(world,chunks);
 }
 if(!validIslandWorld(world))throw Error('World file is invalid or is not the current Alderney world format.');
 const town=generateTown(world.records,seed);
 await writeFile(outputPath,JSON.stringify(town,null,2)+'\n',{flag:'wx'});
 return town;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const [worldArg,outputArg,seedArg,...extra]=process.argv.slice(2);
 try{
  if(extra.length||seedArg!==undefined&&!/^\d+$/.test(seedArg))throw Error('Usage: npm run generate:town -- [world.json] [output.json] [seed]');
  const worldPath=path.resolve(worldArg??path.join(root,'alderney-world.json'));
  const outputPath=path.resolve(outputArg??path.join(root,'alderney-town.json'));
  const town=await generateTownFile(worldPath,outputPath,seedArg===undefined?1:Number(seedArg));
  const employed=town.residents.filter(person=>person.workplaceId!==null).length;
  console.log(`Generated ${town.residents.length} residents in ${town.households.length} households, with ${town.workplaces.length} workplaces, ${employed} assigned jobs and ${town.residents.length-employed} unassigned residents: ${outputPath}`);
  if(!town.workplaces.length)console.warn('No workplaces found; all residents are unassigned.');
 }catch(error){console.error('Town generation failed:',error.message);process.exitCode=1;}
}
