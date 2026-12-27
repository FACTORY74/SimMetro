import {planGeometry} from './plan-geometry.js';
import {rng} from './world.js';
import {interiorItemKey} from './interior-items.js';

export const greenhousePlans=[
 {kind:'greenhouse',id:'glass',name:'Full glass'},
 {kind:'greenhouse',id:'brick',name:'Glass on brick'},
 {kind:'greenhouse',id:'tunnel',name:'Polytunnel'},
 {kind:'greenhouse',id:'span',name:'Multi-span glass'}
];
export const defaultGreenhouse={width:3,length:5,height:2.8};
export function validGreenhouse(g){
 return !!g&&Number.isFinite(g.width)&&g.width>=2&&g.width<=48&&
  Number.isFinite(g.length)&&g.length>=2&&g.length<=96&&
  Number.isFinite(g.height)&&g.height>=2.3&&g.height<=12;
}

export function buildGreenhousePlan(seed,id,dimensions=defaultGreenhouse){
 const spec=id===undefined?greenhousePlans[(seed>>>0)%4]:greenhousePlans.find(p=>p.id===id);
 if(!spec||!validGreenhouse(dimensions))throw Error('Invalid greenhouse dimensions or style.');
 const {width:w,length:d,height:rise}=dimensions,X=w/2,Z=d/2;
 const g=planGeometry(),room=g.room('growing',0,-X,X,-Z,Z,'Growing aisle');
 const entry=Math.min(1.8,Math.max(1,w*.32));
 g.wall(0,'x',Z,-X,X,true,[null,room,0,entry]);
 g.wall(0,'x',-Z,-X,X,true);
 for(const sign of [-1,1])g.wall(0,'z',sign*X,-Z,Z,true);
 const tunnel=spec.id==='tunnel',spans=spec.id==='span'?Math.max(2,Math.round(w/5)):1;
 const eaves=Math.max(2.04,rise-Math.min(rise*(tunnel?.55:.34),w/spans*(tunnel?.5:.28)));
 const roof=[];
 if(tunnel){
  for(let i=0;i<=16;i++){
   const a=Math.PI*i/16;
   roof.push([-X*Math.cos(a),eaves+(rise-eaves)*Math.sin(a)]);
  }
 }else for(let i=0;i<=spans*2;i++)roof.push([-X+i*X/spans,i%2?rise:eaves]);

 // Mirror the growing rows around a clear doorway. Leave cross aisles
 // between long runs so workers can change rows without retracing them.
 const furniture=[],rows=Math.max(1,Math.floor((X-entry/2-.08+1)/1.8));
 const available=X-entry/2-.08,benchWidth=Math.min(.86,available*.9);
 const pitch=rows===1?0:(available-benchWidth)/(rows-1);
 const runs=Math.ceil(d/12),run=(d-1.1*(runs-1)-Math.min(1.5,d*.38))/runs;
 const sections=Math.ceil(run/3),depth=run/sections;
 for(const sign of [-1,1])for(let i=0;i<rows;i++){
  const x=sign*(X-.08-benchWidth/2-i*pitch);
  for(let j=0;j<runs;j++)for(let k=0;k<sections;k++){
   const z=-Z+Math.min(.45,d*.12)+j*(run+1.1)+(k+.5)*depth;
   furniture.push({room:room.id,level:0,type:'Growing bench',x,z,w:benchWidth,d:depth-.025});
  }
 }
 const {rooms,walls,windows,connections}=g;
 return {...spec,w,d,rise,eaves,roof,rooms,walls,windows,connections,furniture,levels:1,flights:[]};
}

export function greenhouseItems(plan,seed,removed=[]){
 const hidden=new Set(removed),random=rng(seed),benches=[],plants=[];
 for(const {x,z,w,d,type} of plan.furniture){
  const boxes=[[x,.79,z,w,.06,d,0xb98c59],[x,.27,z,w-.06,.04,d-.06,0x926f47]];
  for(const a of [-1,1])for(const b of [-1,1])
   boxes.push([x+a*(w/2-.055),.38,z+b*(d/2-.065),.045,.76,.045,0x435952]);
  const bench={level:0,type,boxes,plants:[]},count=Math.max(2,Math.floor(d/.53));
  const visible=!hidden.has(interiorItemKey(bench));
  if(visible)benches.push(bench);
  for(let i=0;i<count;i++){
   const variant=Math.floor(random()*12),u=x+(w>.58?(i%2?1:-1)*.11:0),v=z+d*((i+.5)/count-.5);
   const plant={level:0,type:'Houseplant',keyPosition:[u,.82,v],
    plant:{kind:'interior-plant-table',seed:variant,potSeed:variant%3,potColour:['#bd6a46','#804938','#48605a'][variant%3]}};
   if(visible&&!hidden.has(interiorItemKey(plant))){plants.push(plant);bench.plants.push(plant);}
  }
 }
 return {benches,plants};
}
