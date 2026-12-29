import {rng} from './world.js';

const colours=['#e8ddc1','#b52f35','#2768b5','#31845a','#d49a32','#d3d6d3','#34465c','#83573c'];

export function vanSeedColour(seed){
 return colours[Math.floor(rng(seed)()*colours.length)];
}

export function validVanOptions(record){
 return record.vanColour===undefined||
  record.kind==='van'&&typeof record.vanColour==='string'&&
   record.vanColour.length===7&&/^#[0-9a-f]{6}$/i.test(record.vanColour);
}
