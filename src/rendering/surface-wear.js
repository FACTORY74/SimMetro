import {periodicNoise} from './ground-detail.js';

// Four seamless channels. Broad staining, rain trails, chipped paint and
// wood grain share a single lookup. Sample at metre scale in object space.
export function wearPixels(size=256){
 const data=new Uint8Array(size*size*4);
 const byte=v=>Math.round(255*Math.max(0,Math.min(1,v)));
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x/size,v=y/size,i=4*(y*size+x);
  const broad=periodicNoise(u,v,4,71),fleck=periodicNoise(u,v,96,31);
  const mottle=periodicNoise(u,v,18,14);
  const streak=periodicNoise(u*16,v,5,47)*.68+periodicNoise(u*5,v,9,61)*.32;
  const scratch=periodicNoise(u,v*12,13,99);
  const grain=Math.sin(Math.PI*2*(v*35+broad*2+mottle*.32));
  data[i]=byte(.56*broad+.27*mottle+.17*fleck);
  data[i+1]=byte(streak);
  data[i+2]=byte((.41*fleck+.42*mottle+.17*scratch-.67)*8);
  data[i+3]=byte(.44*scratch+.3*broad+.13*grain+.13*fleck+.07);
 }
 return data;
}
