// Shop fixtures are drawn in their own long axis so that wall shelves and
// free-standing units can use the same stock and trim details.
const cream=0xf5ecdb,steel=0x344851,oak=0xb68459;
const stock=[0xdca350,0x688c89,0xbb6856,0xe2d7ae,0x597498];

export function shopFixture(type,put,along,w,d,accent){
 const length=Math.max(w,d),depth=Math.min(w,d);
 switch(type){
  case 'supply':
  case 'gondola':
  case 'chiller':{
   const chilled=type==='chiller',rows=type==='gondola'?3:4;
   const count=Math.floor(length/.44),spacing=length/count;
   along(0,.1,0,length,.2,depth,accent);
   for(const s of [-1,1])along(s*(length/2-.04),rows*.21+.12,0,.08,rows*.42+.24,depth,steel);
   for(let i=0;i<rows;i++){
    const y=.23+i*.42;
    along(0,y,0,length,.065,depth,cream);
    for(let j=0;j<count;j++){
     const h=.2+((j+i)%3)*.045,u=(j+.5-count/2)*spacing;
     along(u,y+.035+h/2,0,spacing*.72,h,depth-.15,stock[(j+2*i)%stock.length]);
     along(u,y+.14,0,spacing*.46,.08,depth-.13,cream);
    }
   }
   if(chilled){
    put(0,1,-d/2+.04,w,2,.08,steel);
    put(0,1.97,0,w,.18,d,accent);
    for(let i=0;i<6;i++)put((i-2.5)*w/6,1.04,d/2-.02,.05,1.78,.04,steel);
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
    const u=s*w*.23;
    if(type==='lampStand'){
     put(u,.92,0,.31,.1,.31,accent);
     put(u,1.21,0,.05,.53,.05,steel);
     put(u,1.49,0,.48,.32,.45,s<0?cream:0xefbd77);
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
    along(u,.92,0,.13,.72,depth-.18,stock[i%5]);
   }
   break;
  }
  case 'mirror':
   put(0,1.14,0,w,1.98,d,oak);
   put(0,1.14,.04,w-.1,1.88,.025,0xa9c6ce);
   break;
 }
}
