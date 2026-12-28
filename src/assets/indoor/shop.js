import {rng} from '../../world/world.js';

// Shop fixtures are drawn in their own long axis so that wall shelves and
// free-standing units can use the same stock and trim details.
const cream=0xf5ecdb,steel=0x344851,oak=0xb68459;
const stock=[0xdca350,0x688c89,0xbb6856,0xe2d7ae,0x597498];

// Older captured fixtures retain their original boxes instead of regenerating.
export function repairCapturedShopShelves(pieces){
 if(pieces.length<3)return pieces;
 const [base,left,right]=pieces,axis=base[3]>=base[5]?0:2,across=axis===0?2:0;
 const length=base[axis+3],depth=base[across+3],count=Math.floor(length/.44);
 const close=(a,b)=>Math.abs(a-b)<1e-6;
 if(!count||!close(base[4],.2)||!close(base[1],.1))return pieces;
 const rows=[3,4].find(n=>pieces.length===3+n*(1+2*count));
 if(!rows)return pieces;
 const top=rows*.42+.24;
 for(const [panel,sign] of [[left,-1],[right,1]]){
  if(panel[6]!==steel||!close(panel[axis],base[axis]+sign*(length/2-.04))||
   !close(panel[across],base[across])||!close(panel[axis+3],.08)||
   !close(panel[across+3],depth)||!close(panel[1],top/2)||!close(panel[4],top))return pieces;
 }
 const shelfIndices=[];
 for(let i=0;i<rows;i++){
  const index=3+i*(1+2*count),shelf=pieces[index];
  if(shelf[6]!==cream||!close(shelf[axis],base[axis])||!close(shelf[across],base[across])||
   !close(shelf[axis+3],length)||!close(shelf[across+3],depth)||
   !close(shelf[1],.23+i*.42)||!close(shelf[4],.065))return pieces;
  shelfIndices.push(index);
 }
 const repaired=pieces.slice();
 for(const index of [1,2]){
  repaired[index]=pieces[index].slice();
  repaired[index][1]=(top+.2)/2;
  repaired[index][4]=top-.2;
 }
 for(const index of shelfIndices){
  repaired[index]=pieces[index].slice();
  repaired[index][1]+=.0025;
  repaired[index][axis+3]-=.16;
 }
 return repaired;
}

export function shopFixture(type,put,along,w,d,accent,random=rng(0)){
 const length=Math.max(w,d),depth=Math.min(w,d);
 switch(type){
  case 'supply':
  case 'gondola':
  case 'chiller':{
   const chilled=type==='chiller',rows=type==='gondola'?3:4;
   const count=Math.max(1,Math.floor((length-.16)/.44)),spacing=(length-.16)/count;
   const rear=chilled?.08:0,innerDepth=depth-rear;
   along(0,.1,0,length,.2,depth,accent);
   const top=rows*.42+.24;
   for(const s of [-1,1])along(s*(length/2-.04),(top+.2)/2,0,.08,top-.2,depth,steel);
   for(let i=0;i<rows;i++){
    const y=.235+i*.42;
    along(0,y,rear/2,length-.16,.065,innerDepth,cream);
    for(let j=0;j<count;j++){
     if(random()<.18)continue;
     const h=.2+random()*.09,width=spacing*(.55+random()*.2);
     const u=(j+.5-count/2)*spacing+(random()-.5)*(spacing-width)*.65;
     const v=rear/2+(random()-.5)*.05;
     along(u,y+.0325+h/2,v,width,h,innerDepth-.15,stock[Math.floor(random()*stock.length)]);
     along(u,y+.13,v,width*.64,.08,innerDepth-.13,cream);
    }
   }
   if(chilled){
    along(0,(top+.2)/2,-depth/2+.04,length-.16,top-.2,.08,steel);
    along(0,top+.09,0,length-.16,.18,depth,accent);
    for(let i=0;i<6;i++)along((i-2.5)*(length-.16)/6,(top+.2)/2,depth/2+.02,.05,top-.2,.04,steel);
   }
   break;
  }
  case 'checkout':
   put(0,.49,0,w,.98,d,accent);
   put(0,1.02,0,w+.035,.08,d+.035,oak);
   along(-.46,1.09,0,.56,.06,.43,steel);
   along(-.46,1.25,0,.085,.32,.085,steel);
   along(-.46,1.45,0,.54,.33,.075,steel);
   along(-.46,1.45,0,.47,.26,.08,0x8ac4cf);
   along(.48,1.07,0,.6,.025,.42,steel);
   break;
  case 'display':
  case 'lampStand':
   put(0,.4,0,w-.18,.8,d-.18,oak);
   put(0,.83,0,w,.08,d,cream);
   for(const s of [-1,1]){
    const u=s*w*.25;
    if(type==='lampStand'){
     put(u,.92,0,.31,.1,.31,accent);
     put(u,1.21,0,.05,.53,.05,steel);
     put(u,1.49,0,Math.min(.48,w*.42),.32,.45,s<0?cream:0xefbd77);
    }else{
     for(let i=0;i<3;i++)put(u,.92+i*.105,0,w*.35,.1,d*.59,stock[i+(s+1)]);
    }
   }
   break;
  case 'rail':{
   for(const s of [-1,1]){
    along(s*(length/2-.08),.06,0,.15,.12,depth,steel);
    along(s*(length/2-.08),.82,0,.065,1.6,.065,steel);
   }
   along(0,1.64,0,length,.07,.07,steel);
   const n=Math.floor(length/.21);
   for(let i=0;i<n;i++){
    const u=(i+.5-n/2)*.2;
    along(u,1.53,0,.035,.22,.035,oak);
    along(u,1.36,0,.13,.18,depth-.05,stock[i%5]);
    along(u,.92,0,.13,.7,depth-.18,stock[i%5]);
   }
   break;
  }
  case 'mirror':
   put(0,1.14,0,w,1.98,d,oak);
   put(0,1.14,.04,w-.1,1.88,.025,0xa9c6ce);
   break;
 }
}
