import {surfaceMaterial} from '../../rendering/finishes.js';

import * as T from 'three';
import {rng} from '../../world/world.js';

const materials=new Map();
const trim=0xd5d7ca,iron=0x3b4649,glass=0x98b5bd;
const sides=[-1,1];

// Building parts use metre-based UVs. One repeating greyscale map per
// finish preserves the size of bricks and ribs across seeds and dimensions.
export function hallMaterial(kind){
 if(materials.has(kind))return materials.get(kind);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
 const ctx=canvas.getContext('2d'),random=rng(315);
 ctx.fillStyle='#bdbdbd';ctx.fillRect(0,0,256,256);
 if(kind==='brick'){
  for(let row=0;row<16;row++)for(let col=-1;col<8;col++){
   const light=77+random()*22;
   ctx.fillStyle='hsl(0,0%,'+light+'%)';
   ctx.fillRect(col*32+(row%2)*16,16*row,30.7,14.4);
  }
 }else if(kind==='slate'||kind==='stone'){
  const rows=kind==='stone'?8:12;
  ctx.fillStyle='#575452';ctx.fillRect(0,0,256,256);
  for(let j=0;j<rows;j++)for(let i=-1;i<8;i++){
   const x=i*32+j%2*16,y=j*256/rows;
   ctx.fillStyle='hsl(0,0%,'+(76+random()*22)+'%)';
   ctx.fillRect(x,y,31,256/rows-1.6);
   ctx.fillStyle='rgba(30,25,18,.19)';ctx.fillRect(x,y,31,2);
  }
 }else if(kind==='render'){
  ctx.fillStyle='#f7f7f7';ctx.fillRect(0,0,256,256);
  ctx.fillStyle='rgba(83,72,64,.13)';
  for(let i=0;i<16000;i++)ctx.fillRect(random()*256,random()*256,1,1);
 }else if(kind!=='felt'){
  const rib=ctx.createLinearGradient(0,0,32,0);
  for(const [t,colour] of [[0,'#aaa'],[.12,'#999'],[.22,'#fff'],[.76,'#eee'],[.9,'#bbb'],[1,'#aaa']])rib.addColorStop(t,colour);
  ctx.fillStyle=rib;ctx.fillRect(0,0,32,256);
  for(let i=1;i<8;i++)ctx.drawImage(canvas,0,0,32,256,i*32,0,32,256);
 }
 if(kind==='roof'||kind==='felt'){
  // Several scales of dirt and streaking, generated once for every roof.
  for(let i=0;i<2400;i++){
   const x=random()*256,y=random()*256,r=1+random()*6;
   ctx.fillStyle=random()<.7?'rgba(64,52,36,.09)':'rgba(255,250,225,.13)';
   ctx.fillRect(x,y,r,r*(kind==='roof'?4:1));
  }
 }
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
 map.repeat.set(...({render:[1,1],stone:[.39,.61],slate:[.45,.5],brick:[.55,.8],metal:[.45,1],roof:[.56,.16],felt:[.21,.21]})[kind]);
 const material=surfaceMaterial(kind,map,true);
 materials.set(kind,material);return material;
}

function pitchedRoof(group,add,surface,plan,top){
 const {w,d,architecture:a}=plan,span=w/a.runs,half=span/2;
 const slope=Math.atan(a.pitch),peak=half*a.pitch,cos=Math.cos(slope);
 const random=rng(a.seed+87),faces=[],colours=[],uv=[];
 // Use continuous roof sheets with separate caps, glazing and seams. Wide
 // workshops repeat the same structural span to form a run of saw-like gables.
 for(let i=0;i<a.runs;i++){
  const centre=-w/2+(i+.5)*span;
  add(centre,top+peak+.16,0,.29,.12,d+.62,iron);
  for(const side of sides){
   const end=side*(d/2+.091),colour=new T.Color(a.steel?a.wall:a.accent);
   for(const [u,h] of [[-half,0],[half,0],[0,peak]]){
    faces.push(centre+u,top+h,end);uv.push(u,h);colours.push(colour.r,colour.g,colour.b);
   }
   // Roof-local distance from the ridge and height above the roof plane.
   function sheet(u,z,width,depth,lift,thickness,colour){
    add(centre+side*u,top+peak-u*a.pitch+lift,z,width/cos,thickness,depth,colour,-side*slope);
   }
   surface('roof',centre+side*half/2,top+peak/2+.055,0,(half+.12)/cos,.15,d+.44,a.roof,-side*slope);
   for(const sign of sides)sheet(half/2,sign*(d/2+.225),half+.19,.11,.035,.23,trim);
   for(let j=0;j<a.bays;j++){
    const depth=d/a.bays,z=-d/2+depth*(j+.5);
    for(let k=0;k<5;k++){
     sheet(half/2,z+depth*(k/5-.5),half,.027,.14,.024,random()<.25?trim:0x76797a);
    }
    if((j+a.rooflightOffset)%2===0||a.bays<3){
     sheet(half*.46,z,half*.45,depth*.42,.16,.055,iron);
     sheet(half*.46,z,half*.45-.17,depth*.42-.16,.2,.045,glass);
     sheet(half*.46,z,half*.45,.06,.238,.04,trim);
    }else if(random()<.42){
     sheet(half*.73,z,half*.25,depth*.28,.15,.035,0xb4afa2);
    }
   }
  }
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(faces,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3));
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geometry.computeVertexNormals();
 const material=hallMaterial('metal').clone();material.side=T.DoubleSide;
 group.add(new T.Mesh(geometry,material));group.userData.owned.push(geometry,material);
}

function flatRoof(add,surface,{w,d,architecture:a},top){
 surface('felt',0,top+.04,0,w,.12,d,a.roof);
 for(const s of sides){
  add(s*w/2,top+.23,0,.22,.5,d,a.wall);
  add(0,top+.23,s*d/2,w,.5,.22,a.wall);
  add(s*w/2,top+.51,0,.32,.08,d+.3,trim);
  add(0,top+.51,s*d/2,w+.32,.08,.32,trim);
 }
 for(let z=-d/2+1;z<d/2;z+=1.25)add(0,top+.108,z,w-.22,.018,.032,iron);
 // Ductwork, louvred extractors and raised glazing give the flat roof a
 // different silhouette from the steel sheds, even from above.
 for(let i=0;i<a.ventCount;i++){
  const z=(i+.5)*d/a.ventCount-d/2;
  add(-w*.28,top+.54,z,1.45,.9,1.5,0x777d7b);
  add(-w*.28,top+1.02,z,1.58,.12,1.66,trim);
  for(let j=0;j<5;j++)add(-w*.28,top+.31+j*.12,z+.76,1.26,.054,.04,iron);
  add(-w*.14,top+.37,z,w*.28,.52,.55,0xb5b9b5);
  add(w*.22,top+.24,z,w*.2,.28,1.7,iron);
  add(w*.22,top+.4,z,w*.2-.18,.09,1.5,glass);
 }
}

export function hallExterior(group,add,surface,plan){
 const {w,d,rise,levels,architecture:a}=plan,top=rise*levels,front=d/2;
 if(a.flat)flatRoof(add,surface,plan,top);
 else pitchedRoof(group,add,surface,plan,top);
 for(const side of sides){
  add(side*(w/2+.12),top-.02,0,.24,.23,d+.42,iron);
  for(let i=0;i<=a.bays;i++){
   const z=-front+i*d/a.bays;
   add(side*(w/2+.1),top/2,z,.15,top,.22,a.steel?a.accent:a.wall);
   if(i%4===0||i===a.bays)add(side*(w/2+.2),top/2,z,.1,top,.11,iron);
  }
  for(const end of sides)add(side*w/2,top/2,end*(front+.11),.3,top,.15,a.steel?a.accent:trim);
  add(side*1.22,2.72,front+.57,.065,.07,1.14,iron);
 }
 add(0,2.85,front+.6,2.85,.16,1.34,a.accent);
 const x=a.shutterX,width=a.shutterWidth;
 for(const side of sides)add(x+side*(width/2+.05),1.78,front+.16,.13,3.56,.2,trim);
 add(x,3.58,front+.24,width+.34,.32,.48,iron);

}
