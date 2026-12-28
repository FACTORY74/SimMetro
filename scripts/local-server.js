import http from 'node:http';
import {mkdir,readFile,rename,unlink,writeFile} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {initialIslandWorld,validIslandManifest,validIslandWorld,tileWorld,worldForChunkSave} from '../src/world/alderney-world.js';
import {mergeObjectChunks,objectChunkFilename,splitObjectChunks,validObjectChunk} from '../src/world/object-chunks.js';

const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const limit=20*1024*1024;
const hash=data=>createHash('sha256').update(data).digest('hex');
function canonicalWorld(world){
 const {manifest,chunks}=splitObjectChunks(world);
 return {manifest,chunks,world:mergeObjectChunks(manifest,chunks)};
}
const json=(response,status,value)=>{
 response.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
 response.end(JSON.stringify(value));
};

export function createLocalServer(worldPath=path.join(root,'alderney-world.json')){
 let writes=Promise.resolve();
 const chunksPath=path.join(path.dirname(worldPath),path.basename(worldPath,'.json')+'-chunks');
 const server=http.createServer(async(req,res)=>{
  const address=server.address(),host=`127.0.0.1:${address.port}`;
  if(req.headers.host!==host){json(res,403,{error:'Invalid host.'});return;}
  const url=new URL(req.url,`http://${host}`);
  if(url.pathname==='/api/alderney'){
   const target=worldPath,validate=validIslandWorld;
   let usingDefault=false;
   async function currentFile(){
    try{return await readFile(target);}
    catch(error){
     if(error.code!=='ENOENT')throw error;
     usingDefault=true;
     return Buffer.from(JSON.stringify(initialIslandWorld(),null,2)+'\n');
    }
   }
   async function loadWorld(data){
    let world=JSON.parse(data);
    if(Array.isArray(world.objectChunks)){
     if(!validIslandManifest(world))throw Error('Project world manifest is invalid.');
     const chunks=new Map();
     for(const key of world.objectChunks){
      const filename=world.objectChunkFiles?.[key]??objectChunkFilename(key);
      const contents=await readFile(path.join(chunksPath,filename));
      const expectedHash=filename.match(/\.([a-f0-9]{64})\.json$/)?.[1];
      if(expectedHash&&hash(contents)!==expectedHash)throw Error(`Object chunk ${key} failed its content hash.`);
      const chunk=JSON.parse(contents.toString('utf8'));
      if(!validObjectChunk(key,chunk))throw Error(`Object chunk ${key} is invalid.`);
      chunks.set(key,chunk);
     }
     world=mergeObjectChunks(world,chunks);
    }
    if(!validate(world))throw Error('Project world is invalid.');
    return world;
   }
   if(req.method==='GET'){
    try{
     let data=await currentFile(),stored=JSON.parse(data),world=canonicalWorld(tileWorld(await loadWorld(data))).world;
     let resultWorld=url.searchParams.get('manifest')==='1'&&Array.isArray(stored.objectChunks)
      ?{...stored,records:[],features:[]}:world;
     json(res,200,{world:resultWorld,revision:hash(JSON.stringify(world)),usingDefault});
    }catch(error){console.error('Cannot load project world:',error);json(res,500,{error:'Cannot load project world. Check the server console.'});}
    return;
   }
   if(req.method!=='PUT'){json(res,405,{error:'Method not allowed.'});return;}
   if(req.headers.origin!==`http://${host}`||req.headers['x-simmetro-local']!=='1'||req.headers['content-type']!=='application/json'){
    json(res,403,{error:'Invalid save request.'});return;
   }
   let bodyChunks=[],size=0;
   try{
    for await(const chunk of req){size+=chunk.length;if(size<=limit)bodyChunks.push(chunk);}
    if(size>limit){json(res,413,{error:'World exceeds the 20 MB limit.'});return;}
    let input=JSON.parse(Buffer.concat(bodyChunks).toString('utf8'));
    if(typeof input.revision!=='string'||!/^[a-f0-9]{64}$/.test(input.revision)||!validate(input.world)){
     json(res,400,{error:'Invalid world or revision.'});return;
    }
    input.world=worldForChunkSave(input.world);
    if(!validate(input.world)){
     json(res,400,{error:'Rounding positions to millimetres would invalidate a feature or support.'});return;
    }
    let {manifest,chunks:objectChunks,world:canonical}=canonicalWorld(input.world);
    if([...objectChunks].some(([key,chunk])=>!validObjectChunk(key,chunk))){json(res,400,{error:'Invalid object chunk.'});return;}
    let chunkWrites=[];
    manifest.objectChunkFiles={};
    for(const [key,chunk] of objectChunks){
     const contents=Buffer.from(JSON.stringify(chunk,null,2)+'\n'),filename=objectChunkFilename(key,hash(contents));
     manifest.objectChunkFiles[key]=filename;chunkWrites.push({filename,contents});
    }
    let data=Buffer.from(JSON.stringify(manifest,null,2)+'\n');
    let operation=writes.then(async()=>{
     let current=await currentFile(),currentWorld=canonicalWorld(tileWorld(await loadWorld(current))).world;
     let currentRevision=hash(JSON.stringify(currentWorld)),newRevision=hash(JSON.stringify(canonical));
     if(currentRevision===newRevision)return {revision:currentRevision};
     if(currentRevision!==input.revision)return {conflict:true};
     await mkdir(chunksPath,{recursive:true});
     for(const {filename,contents} of chunkWrites){
      let chunkPath=path.join(chunksPath,filename),temporary=`${chunkPath}.${randomUUID()}.tmp`;
      try{
       const existing=await readFile(chunkPath);
       if(existing.equals(contents))continue;
       throw Error('Object chunk revision collision.');
      }catch(error){if(error.code!=='ENOENT')throw error;}
      try{await writeFile(temporary,contents,{flag:'wx'});await rename(temporary,chunkPath);}
      catch(error){try{await unlink(temporary);}catch(cleanupError){if(cleanupError.code!=='ENOENT')console.error('Cannot remove temporary object chunk:',cleanupError);}throw error;}
     }
     let temporary=`${target}.${randomUUID()}.tmp`;
     try{await writeFile(temporary,data,{flag:'wx'});await rename(temporary,target);}
     catch(error){try{await unlink(temporary);}catch(cleanupError){if(cleanupError.code!=='ENOENT')console.error('Cannot remove temporary world file:',cleanupError);}throw error;}
     return {revision:newRevision};
    });
    writes=operation.catch(error=>{console.error('Cannot save project world:',error);});
    let result=await operation;
    if(result.conflict)json(res,409,{error:'The project file changed elsewhere. Export a copy before abandoning edits if you want to keep them'});
    else json(res,200,result);
   }catch(error){console.error('Local world save failed:',error);json(res,error instanceof SyntaxError?400:500,{error:error instanceof SyntaxError?'Invalid JSON.':'Cannot save project world. Check the server console.'});}
   return;
  }
  if(url.pathname.startsWith('/api/alderney/chunks/')){
   if(req.method!=='GET'&&req.method!=='HEAD'){json(res,405,{error:'Method not allowed.'});return;}
   const filename=url.pathname.slice('/api/alderney/chunks/'.length);
   if(!/^-?\d+_-?\d+(?:\.[a-f0-9]{64})?\.json$/.test(filename)){json(res,400,{error:'Invalid chunk filename.'});return;}
   try{
    const data=await readFile(path.join(chunksPath,filename));
    res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
    res.end(req.method==='HEAD'?undefined:data);
   }catch(error){
    if(error.code==='ENOENT')json(res,404,{error:'Object chunk not found.'});
    else{console.error('Cannot load object chunk:',error);json(res,500,{error:'Cannot load object chunk. Check the server console.'});}
   }
   return;
  }
  if(url.pathname.startsWith('/api/')){json(res,404,{error:'Not found.'});return;}
  if(req.method!=='GET'&&req.method!=='HEAD'){json(res,405,{error:'Method not allowed.'});return;}
  let pathname=url.pathname==='/'?'/index.html':url.pathname;
  let isSource=pathname.startsWith('/src/');
  if(pathname!=='/index.html'&&pathname!=='/style.css'&&!isSource){json(res,404,{error:'Not found.'});return;}
  let decoded;
  try{decoded=decodeURIComponent(pathname);}catch{json(res,400,{error:'Invalid path.'});return;}
  let file=path.resolve(root,'.'+decoded),assetRoot=path.join(root,'src'),relative=path.relative(assetRoot,file);
  if(isSource&&(relative.startsWith('..')||path.isAbsolute(relative)||path.extname(file)!=='.js')){json(res,403,{error:'Invalid path.'});return;}
  try{
   let data=await readFile(file),type=path.extname(file)==='.js'?'text/javascript':path.extname(file)==='.css'?'text/css':'text/html';
   if(type==='text/html')data=Buffer.from(data.toString('utf8').replace('data-world-mode="shared"','data-world-mode="local"'));
   res.writeHead(200,{'Content-Type':`${type}; charset=utf-8`,'Cache-Control':'no-store'});
   res.end(req.method==='HEAD'?undefined:data);
  }catch(error){if(error.code!=='ENOENT')console.error('Cannot read local asset:',error);json(res,404,{error:'Not found.'});}
 });
 return server;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const server=createLocalServer();
 server.on('error',error=>{console.error('Local world server failed:',error);process.exitCode=1;});
 server.listen(8001,'127.0.0.1',()=>console.log('SimMetro: http://127.0.0.1:8001/'));
}
