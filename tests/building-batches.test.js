import test from 'node:test';
import assert from 'node:assert/strict';
import './three-loader.js';

const T=await import('three');
const {parts}=await import('../src/assets/buildings/building-parts.js');
const {createBuildingBatches}=await import('../src/rendering/building-batches.js');

function building(scene,x){
 const root=new T.Group(),door=new T.Group();
 root.position.x=x;root.add(door);scene.add(root);
 const batch=parts(door);
 batch.add(1,1,0,2,2,1,0xff0000);
 batch.finish();
 return {root,door,source:door.children[0]};
}

test('spatial batches preserve instance transforms, colours, animation and picking',()=>{
 const scene=new T.Scene(),view=createBuildingBatches(scene),a=building(scene,10),b=building(scene,20);
 view.track(a.root);view.track(b.root);view.setActive(true);view.update(new T.Vector3());
 assert.equal(view.pending,2);
 assert.equal(view.step(),true);assert.equal(view.step(),true);assert.equal(view.step(),false);
 assert.equal(view.pending,0);
 const mesh=scene.children[0].children[0],matrix=new T.Matrix4(),colour=new T.Color();
 assert.equal(scene.children[0].children.length,1);
 assert.equal(mesh.count,2);
 assert.equal(a.source.visible,false);assert.equal(b.source.visible,false);
 mesh.getMatrixAt(0,matrix);assert.equal(matrix.elements[12],11);
 mesh.getMatrixAt(1,matrix);assert.equal(matrix.elements[12],21);
 mesh.getColorAt(0,colour);assert.equal(colour.getHex(),0xff0000);
 scene.updateMatrixWorld(true);
 const ray=new T.Raycaster(new T.Vector3(11,1,5),new T.Vector3(0,0,-1));
 assert.equal(ray.intersectObject(a.root,true)[0].object,a.source);

 const version=mesh.instanceMatrix.version;
 view.update(new T.Vector3());
 assert.equal(mesh.instanceMatrix.version,version);
 a.door.rotation.y=Math.PI/2;view.update(new T.Vector3());
 mesh.getMatrixAt(0,matrix);assert.ok(Math.abs(matrix.elements[14]+1)<1e-6);
 assert.ok(mesh.instanceMatrix.version>version);
 a.door.visible=false;view.update(new T.Vector3());
 mesh.getMatrixAt(0,matrix);assert.equal(matrix.getMaxScaleOnAxis(),0);
 a.door.visible=true;view.update(new T.Vector3());
 mesh.getMatrixAt(0,matrix);assert.ok(matrix.getMaxScaleOnAxis()>0);
 a.source.setMatrixAt(0,new T.Matrix4().makeTranslation(30,0,0));
 a.source.instanceMatrix.needsUpdate=true;
 a.source.setColorAt(0,new T.Color(0x00ff00));a.source.instanceColor.needsUpdate=true;
 view.update(new T.Vector3());
 mesh.getMatrixAt(0,matrix);assert.ok(Math.abs(matrix.elements[14]+30)<1e-6);
 mesh.getColorAt(0,colour);assert.equal(colour.getHex(),0x00ff00);
 assert.ok(mesh.boundingSphere.containsPoint(new T.Vector3(10,0,-30)));

 a.root.position.x-=64;b.root.position.x-=64;
 const beforeRebase=mesh.instanceMatrix.version;
 view.update(new T.Vector3(64,0,0));
 assert.equal(mesh.instanceMatrix.version,beforeRebase);
 assert.equal(scene.children[0].position.x,-64);
 view.untrack(a.root);
 mesh.getMatrixAt(0,matrix);assert.equal(matrix.getMaxScaleOnAxis(),0);
 view.setActive(false);
 assert.equal(b.source.visible,true);
 assert.equal(scene.children[0].children.length,0);
});

test('queued and removed buildings do not leave stale batches',()=>{
 const scene=new T.Scene(),view=createBuildingBatches(scene),a=building(scene,0),b=building(scene,400);
 view.track(a.root);view.track(b.root);view.setActive(true);view.update(new T.Vector3());
 view.untrack(a.root);
 assert.equal(view.step(),true);assert.equal(view.step(),false);
 assert.equal(a.source.visible,true);assert.equal(b.source.visible,false);
 view.untrack(b.root);
 assert.equal(b.source.visible,true);
 assert.equal(scene.children[0].children.length,0);
});

test('foundations retain their material, transform and picking when batched',()=>{
 const scene=new T.Scene(),view=createBuildingBatches(scene),geometry=new T.BoxGeometry();
 const material=new T.MeshLambertMaterial({color:0x998866}),roots=[];
 for(const x of [10,20]){
  const root=new T.Group(),foundation=new T.Mesh(geometry,material);
  root.position.x=x;foundation.position.y=-1;foundation.scale.set(4,2,4);
  root.add(foundation);scene.add(root);roots.push({root,foundation});view.track(root,foundation);
 }
 view.setActive(true);view.update(new T.Vector3());while(view.step());
 const mesh=scene.children[0].children[0],matrix=new T.Matrix4(),colour=new T.Color();
 assert.equal(mesh.material,material);assert.equal(mesh.count,2);
 mesh.getColorAt(0,colour);assert.equal(colour.getHex(),0xffffff);
 roots[0].foundation.scale.y=4;view.update(new T.Vector3());
 mesh.getMatrixAt(0,matrix);assert.equal(matrix.elements[5],4);
 scene.updateMatrixWorld(true);
 const ray=new T.Raycaster(new T.Vector3(10,4,0),new T.Vector3(0,-1,0));
 assert.equal(ray.intersectObject(roots[0].root,true)[0].object,roots[0].foundation);
 view.setActive(false);
 assert.ok(roots.every(({foundation})=>foundation.visible));
});
