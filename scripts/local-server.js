import http from 'node:http';
import {readFile,rename,unlink,writeFile} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {initialIslandWorld,validIslandWorld,tileWorld} from '../src/world/alderney-world.js';

const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const limit=20*1024*1024;
const hash=data=>createHash('sha256').update(data).digest('hex');
const json=(response,status,value)=>{
 response.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
 response.end(JSON.stringify(value));
};

export function createLocalServer(worldPath=path.join(root,'alderney-world.json')){
 let writes=Promise.resolve();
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
   if(req.method==='GET'){
    try{
     let data=await currentFile(),world=JSON.parse(data);
     if(!validate(world))throw Error('Project world is invalid.');
     json(res,200,{world:tileWorld(world),revision:hash(data),usingDefault});
    }catch(error){console.error('Cannot load project world:',error);json(res,500,{error:'Cannot load project world. Check the server console.'});}
    return;
   }
   if(req.method!=='PUT'){json(res,405,{error:'Method not allowed.'});return;}
   if(req.headers.origin!==`http://${host}`||req.headers['x-simmetro-local']!=='1'||req.headers['content-type']!=='application/json'){
    json(res,403,{error:'Invalid save request.'});return;
   }
   let chunks=[],size=0;
   try{
    for await(const chunk of req){size+=chunk.length;if(size<=limit)chunks.push(chunk);}
    if(size>limit){json(res,413,{error:'World exceeds the 20 MB limit.'});return;}
    let input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(typeof input.revision!=='string'||!/^[a-f0-9]{64}$/.test(input.revision)||!validate(input.world)){
     json(res,400,{error:'Invalid world or revision.'});return;
    }
    input.world=tileWorld(input.world);
    let data=Buffer.from(JSON.stringify(input.world,null,2)+'\n');
    let operation=writes.then(async()=>{
     let current=await currentFile(),currentHash=hash(current),newHash=hash(data);
     if(currentHash===newHash)return {revision:currentHash};
     if(currentHash!==input.revision)return {conflict:true};
     let temporary=`${target}.${randomUUID()}.tmp`;
     try{await writeFile(temporary,data,{flag:'wx'});await rename(temporary,target);}
     catch(error){try{await unlink(temporary);}catch(cleanupError){if(cleanupError.code!=='ENOENT')console.error('Cannot remove temporary world file:',cleanupError);}throw error;}
     return {revision:newHash};
    });
    writes=operation.catch(error=>{console.error('Cannot save project world:',error);});
    let result=await operation;
    if(result.conflict)json(res,409,{error:'The project file changed elsewhere. Export your edits, then reload.'});
    else json(res,200,result);
   }catch(error){console.error('Local world save failed:',error);json(res,error instanceof SyntaxError?400:500,{error:error instanceof SyntaxError?'Invalid JSON.':'Cannot save project world. Check the server console.'});}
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
