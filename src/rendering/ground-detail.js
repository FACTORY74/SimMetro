import {hash} from '../world/world.js';

export function periodicNoise(u,v,cells,seed) {
  const x=u*cells,y=v*cells,ix=Math.floor(x),iy=Math.floor(y);
  const smooth=t=>t*t*(3-2*t),fx=smooth(x-ix),fy=smooth(y-iy);
  const sample=(a,b)=>hash((a%cells+cells)%cells,(b%cells+cells)%cells,seed);
  return (sample(ix,iy)*(1-fx)+sample(ix+1,iy)*fx)*(1-fy)+
    (sample(ix,iy+1)*(1-fx)+sample(ix+1,iy+1)*fx)*fy;
}

// Tileable fractured rock. Warp the joints and compress the vertical
// spacing to form irregular beds. RGB is sRGB and alpha stores relief.
function rockPixel(out,index,u,v,grain){
  const fine=periodicNoise(u,v,48,205),warp=periodicNoise(u,v,6,206);
  const x=u*6+1.05*periodicNoise(u,v,5,207)+.14*fine+.65*Math.sin(2*Math.PI*v);
  const y=v*11+1.6*warp+.35*periodicNoise(u,v,21,208)+.12*grain;
  let first=Infinity,second=Infinity,block=0;
  for(let j=Math.floor(y)-1;j<=Math.floor(y)+1;j++){
    for(let i=Math.floor(x)-1;i<=Math.floor(x)+1;i++){
      const a=(i+6)%6,b=(j+11)%11;
      const dx=i+.15+.7*hash(a,b,200)-x,dy=j+.15+.7*hash(a,b,201)-y;
      const d=dx*dx+dy*dy;
      if(d<first){second=first;first=d;block=hash(a,b,202);}
      else second=Math.min(second,d);
    }
  }
  const gap=Math.sqrt(second)-Math.sqrt(first);
  const faults=periodicNoise(u,v,4,209);
  const crack=Math.exp(-gap*23)*faults,edge=Math.exp(-gap*6);
  const bed=v+u*.25+.05*warp+.007*fine;
  const layer=Math.abs(periodicNoise(u,bed*4,12,204)-.5);
  const ridge=Math.abs(periodicNoise(u,bed*4,24,210)-.5);
  const shade=84+23*block+40*fine+51*grain+67*layer+43*ridge-82*crack-17*edge-28*faults;
  const rust=warp*block;
  const relief=92+29*block+49*fine+36*grain+86*layer+66*ridge-91*crack-31*edge;
  const byte=n=>Math.max(0,Math.min(255,Math.round(n)));
  out.set([byte(shade+22*rust),byte(shade-5),byte(shade-9-25*rust),byte(relief)],index);
}

export function groundDetail() {
  const size=256,color=new Uint8Array(size*size*4),height=new Uint8Array(color.length);
  const rock=new Uint8Array(color.length);
  const seabedColor=new Uint8Array(color.length),seabedHeight=new Uint8Array(color.length);
  const sandColor=new Uint8Array(color.length),sandHeight=new Uint8Array(color.length);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
    const u=x/size,v=y/size,patch=periodicNoise(u,v,4,71);
    const blades=periodicNoise(u,v,32,73),grain=periodicNoise(u,v,96,90);
    const shade=Math.round(110+145*(patch*.2+blades*.35+grain*.45));
    const bump=Math.round(255*(blades*.6+grain*.4)),index=(y*size+x)*4;
    rockPixel(rock,index,u,v,grain);
    color.set([shade,shade,shade,255],index);height.set([bump,bump,bump,255],index);
    const stones=periodicNoise(u,v,24,112),silt=periodicNoise(u,v,96,113);
    const bedShade=Math.round(150+65*silt-50*stones),relief=Math.round(235*stones**3+20*silt);
    seabedColor.set([bedShade,bedShade,bedShade,255],index);seabedHeight.set([relief,relief,relief,255],index);
    const sandPatch=periodicNoise(u,v,4,301),sandGrain=periodicNoise(u,v,96,302);
    const sandCoarse=periodicNoise(u,v,32,303),sandFine=periodicNoise(u,v,128,304);
    const speck=hash(x,y,305);
    const sandShade=Math.round(138+22*sandPatch+25*sandCoarse+42*sandGrain+12*sandFine+12*speck);
    const sandRelief=Math.round(28+22*sandPatch+60*sandCoarse+100*sandGrain+30*sandFine+15*speck);
    sandColor.set([sandShade,sandShade,sandShade,255],index);
    sandHeight.set([sandRelief,sandRelief,sandRelief,255],index);
  }

  return {size,color,height,seabedColor,seabedHeight,sandColor,sandHeight,rock};
}
