import test from 'node:test';
import assert from 'node:assert/strict';
import {hooks} from './three-loader.js';
import {rugDesign,rugPixels,rugWidth,rugLength} from '../src/world/rug.js';
import {interiorItems,interiorRecords,isRug} from '../src/world/interior-items.js';
import {validObjectRecords} from '../src/world/objects.js';
import {validStacks} from '../src/world/stacks.js';
import {splitObjectChunks,mergeObjectChunks} from '../src/world/object-chunks.js';

const T=await import('three');
const ctx=new Proxy({},{get:(t,k)=>t[k]??(()=>ctx)});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const {generate}=await import('../src/assets/assets.js');
const {dropTarget}=await import('../src/editor/stack.js');
hooks.deregister();

test('1,000 rug seeds give hundreds of distinct two-tone patterns even ignoring colours',t=>{
 const masks=new Set(),patterns=new Set(),edges=new Set();
 for(let seed=0;seed<1000;seed++){
  const design=rugDesign(seed),{light,dark,pattern,edge}=design;
  patterns.add(pattern);edges.add(edge);
  const delta=(light&255)-(dark&255);
  assert.ok(delta>=16&&delta<=25);
  assert.equal(light-dark,delta*0x010101);
  const data=rugPixels(design);
  const mask=Buffer.alloc(rugWidth*rugLength/8);
  let count=0;
  for(let i=0;i<data.length;i+=4){
   const rgb=data[i]*65536+data[i+1]*256+data[i+2];
   if(rgb===dark){
    mask[i>>5]|=1<<((i>>2)&7);
    count++;
   }else if(rgb!==light)assert.fail('Unexpected third colour');
  }
  assert.ok(count>0&&count<rugWidth*rugLength);
  masks.add(mask.toString('base64'));
 }
 t.diagnostic(masks.size+' distinct patterns');
 assert.ok(masks.size>700);
 assert.equal(patterns.size,12);
 assert.equal(edges.size,6);
});

test('every generated editable furnishing has a placeable model',()=>{
 const types=new Set();
 for(const kind of Object.keys(interiorItems)){
  const {group}=generate(kind,1);
  const b=new T.Box3().setFromObject(group);
  assert.ok(!b.isEmpty()&&Number.isFinite(b.min.y),kind);
  types.add(interiorItems[kind][3].toLowerCase());
  types.add(interiorItems[kind][0].toLowerCase());
 }
 types.add('houseplant');
 for(const kind of ['house','office','cafe','retail','warehouse','factory','industrial-hall','greenhouse','garden-shed','garage']){
  for(let seed=0;seed<6;seed++){
   const model=generate(kind,seed);
   model.interior().traverse(mesh=>{
    for(const item of mesh.userData.interiorDescriptors?.values()??[])
     assert.ok(types.has(item.type.toLowerCase()),kind+' missing '+item.type);
   });
  }
 }
});

test('a living room rug keeps its texture when selected, moved and reloaded',()=>{
 const home={id:'home',kind:'house',seed:36,x:5,z:2,yaw:1.2};
 const house=generate(home.kind,home.seed);
 let rug,item,key;
 house.interior().traverse(mesh=>{
  for(const id of mesh.userData.interiorItems??[]){
   const descriptor=mesh.userData.interiorDescriptors.get(id);
   if(descriptor.type==='rug'){rug=mesh;item=descriptor;key=id;}
  }
 });
 const [record]=interiorRecords(home,house.plan.rise,item,'rug1');
 assert.equal(record.kind,'interior-rug');
 assert.equal(record.seed,home.seed);
 home.removedInterior=[key];record.x+=.05;
 const records=[home,record],{manifest,chunks}=splitObjectChunks({records,features:[]});
 const saved=mergeObjectChunks(manifest,chunks).records;
 assert.ok(validObjectRecords(saved)&&validStacks(saved));
 const pixels=r=>generate(r.kind,r.seed,undefined,undefined,undefined,r).group.children[0].material.map.image.data;
 assert.deepEqual(pixels(saved[1]),rug.material.map.image.data);
 assert.notDeepEqual(pixels({...record,seed:55}),pixels(saved[1]));
 const edited=generate('house',home.seed,undefined,undefined,undefined,home);
 edited.interior().traverse(mesh=>assert.ok(!mesh.userData.interiorItems?.includes(key)));
 const old={kind:'interior-custom',seed:4,interiorPieces:[[0,.0175,0,1.9,.035,2.65,0xb57a5d]]};
 assert.ok(isRug(old));
 assert.deepEqual(pixels(old),rugPixels(rugDesign(4)));
});

test('ceiling lights attach above the room and rugs attach to the floor',()=>{
 const r={kind:'house',id:'building',seed:0,x:0,z:0,yaw:0},e={r,...generate('house',0)};
 const ray=new T.Raycaster(new T.Vector3(0,1.6,1),new T.Vector3(0,-1,0));
 const drop=kind=>dropTarget(ray,null,[e],kind);
 assert.equal(drop('interior-rug').floorLevel,0);
 assert.ok(drop('interior-ceiling-light').interiorElevation>2.5);
});
