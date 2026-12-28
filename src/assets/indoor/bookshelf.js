import {furnitureRandom} from './furniture-random.js';

const oak=0xb68253,walnut=0x795139;
const colours=[0x8f4f3d,0x4f6f78,0x77719a,0xb29a55,0x9b5f67,0x66794f,0xf3ecdc,oak];

export function bookshelfKeyPosition({x,z,w,d,level},rise){
 return w>=d?[x,level*rise+1,z-(d/2-.04)]:[x-(w/2-.04),level*rise+1,z];
}

export function bookshelf(along,item,seed){
 const {w,d}=item,length=Math.max(w,d),depth=Math.min(w,d);
 for(const side of [-1,1])along(side*(length/2-.04),1,0,.08,2,depth,walnut);
 along(0,1,-depth/2+.02,length-.16,2,.04,walnut);
 for(let i=0;i<5;i++)along(0,.22+.43*i,.02,length-.16,.07,depth-.04,oak);

 const random=furnitureRandom(item,seed),end=length/2-.08;
 for(let i=0;i<4;i++){
  let cursor=-end;
  const shelfY=.22+.43*i+.035;
  while(cursor<end){
   if(random()<.12){cursor+=.08+random()*.12;continue;}
   const bw=.07+random()*.1,bh=.16+random()*.15,bd=.1+random()*.11;
   if(cursor+bw>end)break;
   const v=.02+(random()*2-1)*((depth-.04)/2-bd/2-.025);
   const colour=colours[Math.floor(random()*colours.length)];
   along(cursor+bw/2,shelfY+bh/2,v,bw,bh,bd,colour);
   cursor+=bw+.015+random()*.025;
  }
 }
}
