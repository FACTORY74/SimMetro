import test from 'node:test';
import assert from 'node:assert/strict';
import {smoothTileEdgeNormals} from '../src/rendering/terrain-normals.js';

test('adjacent terrain tiles share smooth surface normals along their edges',()=>{
 const n=4,height=(x,z)=>.01*x*x+.2*z;
 const left=new Float32Array((n+1)*(n+1)*3).fill(7),right=left.slice();
 smoothTileEdgeNormals(left,{x:0,z:0,size:64},n,height);
 smoothTileEdgeNormals(right,{x:64,z:0,size:64},n,height);
 for(let j=0;j<=n;j++){
  let a=3*(j*(n+1)+n),b=3*j*(n+1);
  assert.deepEqual([...left.slice(a,a+3)],[...right.slice(b,b+3)]);
  assert.ok(Math.abs(Math.hypot(...left.slice(a,a+3))-1)<1e-6);
 }
 assert.deepEqual([...left.slice(3*(n+2),3*(n+2)+3)],[7,7,7],'interior normals remain unchanged');
});
