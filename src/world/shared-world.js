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

// Content-hashed files never change, so the proxy prefetch and the detail
// stream can share one download. Keep text: callers mutate parsed records.
const chunkTexts=new Map(),chunkTextLimit=1024;

async function fetchChunkText(key,url){
 let response;
 try{response=await fetch(url,{cache:'no-cache'});}
 catch(error){throw Error(`Cannot load object chunk ${key}: ${error.message}`);}
 if(!response.ok)throw Error(`Cannot load object chunk ${key} (HTTP ${response.status}).`);
 return response.text();
}

export async function loadSharedObjectChunks(manifest,keys,folder='./alderney-world-chunks/'){
 const entries=await Promise.all(keys.map(async key=>{
  const filename=manifest.objectChunkFiles?.[key]??objectChunkFilename(key);
  const expectedHash=filename.match(/\.([a-f0-9]{64})\.json$/)?.[1],url=folder+filename;
  let pending=expectedHash&&chunkTexts.get(url);
  if(!pending){
   pending=fetchChunkText(key,url);
   if(expectedHash){
    chunkTexts.set(url,pending);
    if(chunkTexts.size>chunkTextLimit)chunkTexts.delete(chunkTexts.keys().next().value);
    pending.catch(()=>chunkTexts.delete(url));
   }
  }
  const text=await pending;
  let chunk;
  try{
   try{chunk=JSON.parse(text);}catch{throw Error(`Object chunk ${key} is not valid JSON.`);}
   if(expectedHash&&await revisionOf(text)!==expectedHash)throw Error(`Object chunk ${key} failed its content hash.`);
   if(!validObjectChunk(key,chunk))throw Error(`Object chunk ${key} failed validation.`);
  }catch(error){chunkTexts.delete(url);throw error;}
  return [key,chunk];
 }));
 return new Map(entries);
}

