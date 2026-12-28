import test from 'node:test';
import assert from 'node:assert/strict';
import {createGlazingFade} from '../src/assets/shared/glazing.js';
import {createInteriorFade} from '../src/rendering/interior-fade.js';

class Channel {
 constructor(value){this.value=value;}
 clone(){return new Channel(this.value);}
 setScalar(value){this.value=value;return this;}
 copy(other){return this.setScalar(other.value);}
 lerp(other,t){return this.setScalar(this.value*(1-t)+other.value*t);}
 multiplyScalar(t){return this.setScalar(this.value*t);}
}

test('glazing leaves the opaque pipeline only while a real interior is visible',()=>{
 for(const opacity of [.09,.42]){
  const material={color:new Channel(.6),specular:new Channel(.7),transparent:false,depthWrite:true};
  const update=createGlazingFade({material},opacity);
  assert.equal(material.transparent,false);
  assert.equal(material.opacity,1);
  update(.5);
  assert.equal(material.transparent,true);
  assert.equal(material.depthWrite,false);
  assert.equal(material.needsUpdate,true);
  material.needsUpdate=false;
  update(1);
  assert.equal(material.needsUpdate,false);
  assert.ok(Math.abs(material.opacity-opacity)<1e-6);
  assert.equal(material.color.value,.6);
  update(0);
  assert.equal(material.depthWrite,true);
  assert.equal(material.transparent,false);
  assert.equal(material.needsUpdate,true);
  assert.equal(material.color.value,1);
 }
});

test('interiors restore their shared materials after fading and keep transparent materials separate',()=>{
 const opaque={opacity:1,transparent:false,alphaHash:false,clone(){return {...this};},dispose(){this.disposed=true;}};
 const glass={...opaque,transparent:true,opacity:.4};
 const originals=[opaque,glass,opaque];
 const mesh={isMesh:true,material:originals};
 const group={userData:{},traverse:visit=>visit(mesh)};
 const fade=createInteriorFade(group);
 fade(.5);
 const [wall,window,otherWall]=mesh.material;
 assert.equal(wall,otherWall);
 assert.equal(wall.alphaHash,true);
 assert.equal(window.alphaHash,false);
 assert.equal(window.opacity,.2);
 assert.equal(opaque.alphaHash,false);
 fade(1);
 assert.equal(wall.alphaHash,false);
 assert.equal(wall.opacity,1);
 fade(0);
 assert.equal(group.visible,false);
 fade.restore();
 assert.equal(mesh.material,originals);
 assert.equal(wall.disposed,true);
 assert.equal(opaque.disposed,undefined);
 assert.equal(group.visible,true);
});
