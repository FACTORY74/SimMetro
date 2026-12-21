import {objectChunkFilename,validObjectChunk} from './object-chunks.js';

async function revisionOf(text){
 if(!globalThis.crypto?.subtle)throw Error('Web Crypto is unavailable. Open this site using HTTPS in a current browser.');
 let bytes=new TextEncoder().encode(text),digest=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
}

export async function loadSharedWorld(endpoint='./alderney-world.json'){
 let response;
 try{response=await fetch(endpoint,{cache:'no-cache'});}
 catch(error){throw Error(`Cannot load the published world: ${error.message}`);}
 if(!response.ok)throw Error(`Cannot load the published world (HTTP ${response.status}).`);
 let text=await response.text();
 let world;
 try{world=JSON.parse(text);}catch{throw Error('The published world is not valid JSON.');}
 if(Array.isArray(world.objectChunks)){
  world.records=[];world.features=[];
 }
 return {world,revision:await revisionOf(text)};
}

export async function loadSharedObjectChunks(manifest,keys,folder='./alderney-world-chunks/'){
 const entries=await Promise.all(keys.map(async key=>{
  let response;
  const filename=manifest.objectChunkFiles?.[key]??objectChunkFilename(key);
  try{response=await fetch(folder+filename,{cache:'no-cache'});}
  catch(error){throw Error(`Cannot load object chunk ${key}: ${error.message}`);}
  if(!response.ok)throw Error(`Cannot load object chunk ${key} (HTTP ${response.status}).`);
  const text=await response.text();
  let chunk;
  try{chunk=JSON.parse(text);}catch{throw Error(`Object chunk ${key} is not valid JSON.`);}
  const expectedHash=filename.match(/\.([a-f0-9]{64})\.json$/)?.[1];
  if(expectedHash&&await revisionOf(text)!==expectedHash)throw Error(`Object chunk ${key} failed its content hash.`);
  if(!validObjectChunk(key,chunk))throw Error(`Object chunk ${key} failed validation.`);
  return [key,chunk];
 }));
 return new Map(entries);
}

