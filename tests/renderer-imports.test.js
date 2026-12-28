import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalServer} from '../scripts/local-server.js';

test('renderer imports stay on the game origin and work under /world/',async t=>{
 const server=createLocalServer();
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>server.close());
 const base=new URL(`http://127.0.0.1:${server.address().port}/`);
 const html=await (await fetch(base)).text();
 const {imports}=JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);
 assert.equal(imports.three,imports['three/webgpu']);
 const hosted=new URL('world/',base);
 for(const path of [imports.three,imports['three/tsl'],
  imports['three/addons/']+'pipelines/MeshletDrawingPipeline.js',
  imports['three/addons/']+'tsl/display/GTAONode.js']){
  assert.ok(new URL(path,hosted).href.startsWith(hosted.href),path);
  const response=await fetch(new URL(path,base),{method:'HEAD'});
  assert.equal(response.status,200,path);
  assert.match(response.headers.get('content-type'),/javascript/);
 }
});
