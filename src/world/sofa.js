import {rng} from './world.js';

export const defaultSofaSeats=2;
const seatCounts=[1,2,3];
const colourways=[
 ['Oatmeal',0xb9a991,0xd1c2a8,0x75563a],
 ['Sage',0x718476,0x8c9b8c,0x554d3e],
 ['Denim',0x405e73,0x58788b,0x493a30],
 ['Terracotta',0x985e4d,0xb47762,0x513b30],
 ['Olive',0x686b48,0x858762,0x50452f],
 ['Charcoal',0x454746,0x626361,0x343432],
 ['Rose',0x956f78,0xb18a91,0x5d453d],
 ['Ochre',0xa17d43,0xc09c5d,0x5d4934]
];
const styles=[
 {name:'Classic',backHeight:.68,armHeight:.62,armWidth:.24,legs:true,tufted:false},
 {name:'Mid-century',backHeight:.57,armHeight:.53,armWidth:.15,legs:true,tufted:false},
 {name:'Contemporary',backHeight:.58,armHeight:.57,armWidth:.19,legs:false,tufted:false},
 {name:'Tufted',backHeight:.72,armHeight:.64,armWidth:.23,legs:true,tufted:true}
];

export function sofaSettings(record={}){
 return {
  sofaSeats:record.sofaSeats??defaultSofaSeats,
  sofaColourSeed:record.sofaColourSeed??record.seed??0,
  sofaStyleSeed:record.sofaStyleSeed??record.seed??0
 };
}

export function validSofaOptions(record){
 const hasOptions=['sofaSeats','sofaColourSeed','sofaStyleSeed'].some(key=>record[key]!==undefined);
 if(hasOptions&&record.kind!=='interior-sofa')return false;
 return (record.sofaSeats===undefined||seatCounts.includes(record.sofaSeats))&&
  ['sofaColourSeed','sofaStyleSeed'].every(key=>record[key]===undefined||
   Number.isSafeInteger(record[key])&&record[key]>=0&&record[key]<=2147483647);
}

export function sofaDesign(colourSeed,styleSeed){
 const colour=colourways[Math.floor(rng(colourSeed)()*colourways.length)];
 const style=styles[Math.floor(rng(styleSeed)()*styles.length)];
 return {colour:{name:colour[0],upholstery:colour[1],cushion:colour[2],feet:colour[3]},style};
}

export const sofaSeatSpacing=.64;
export const sofaSeatLength=seats=>.72+.65*seats;
