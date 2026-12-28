import {readFile,mkdir,readdir,writeFile,rename,unlink} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {validIslandWorld,worldForChunkSave} from '../src/world/alderney-world.js';
import {mergeObjectChunks,objectChunkFilename,splitObjectChunks} from '../src/world/object-chunks.js';

const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const worldPath=path.join(root,'alderney-world.json');
const chunksPath=path.join(root,'alderney-world-chunks');

async function writeAtomic(file,data){
 const temporary=`${file}.${randomUUID()}.tmp`;
 try{await writeFile(temporary,data,{flag:'wx'});await rename(temporary,file);}
 catch(error){try{await unlink(temporary);}catch(cleanupError){if(cleanupError.code!=='ENOENT')throw cleanupError;}throw error;}
}

export async function buildObjectChunks(){
 let world=JSON.parse(await readFile(worldPath,'utf8'));
 if(Array.isArray(world.objectChunks)){
  const chunks=new Map();
  for(const key of world.objectChunks){
   const filename=world.objectChunkFiles?.[key]??objectChunkFilename(key);
   const chunk=JSON.parse(await readFile(path.join(chunksPath,filename),'utf8'));
   chunks.set(key,chunk);
  }
  world=mergeObjectChunks(world,chunks);
 }
 if(!validIslandWorld(world))throw Error('Invalid Alderney world.');
 world=worldForChunkSave(world);
 if(!validIslandWorld(world))throw Error('Rounding positions to millimetres would invalidate a feature or support.');
 const {manifest,chunks}=splitObjectChunks(world);
 await mkdir(chunksPath,{recursive:true});
 const objectChunkFiles={};
 for(const [key,chunk] of chunks){
  const contents=JSON.stringify(chunk,null,2)+'\n',revision=createHash('sha256').update(contents).digest('hex');
  const filename=objectChunkFilename(key,revision);
  objectChunkFiles[key]=filename;
  await writeAtomic(path.join(chunksPath,filename),contents);
 }
 manifest.objectChunkFiles=objectChunkFiles;
 await writeAtomic(worldPath,JSON.stringify(manifest,null,2)+'\n');
 const used=new Set(Object.values(objectChunkFiles));
 for(const name of await readdir(chunksPath)){
  if(/^(-?\d+)_(-?\d+)(?:\.[a-f0-9]{64})?\.json$/.test(name)&&!used.has(name))await unlink(path.join(chunksPath,name));
 }
 return {chunks:chunks.size,objects:[...chunks.values()].reduce((total,chunk)=>total+chunk.records.length,0)};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 try{console.log(JSON.stringify(await buildObjectChunks()));}
 catch(error){console.error('Cannot build object chunks:',error);process.exitCode=1;}
}
