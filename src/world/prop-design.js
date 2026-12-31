import {rng} from './world.js';

const timber=[0xa46c3d,0xc28c54,0x885135,0x997351,0x9d593b];
const iron=[0x314343,0x304a3b,0x485768,0x413d37,0x22343a];
const leaf=[0x44723d,0x57803a,0x36644b,0x689040];
const bloom=[0xffb328,0xd74a71,0x9979e8,0xffeee0,0xed6140,0xb04489];
export const streetDesigns={
 planter:[timber.concat([0xbab6a5,0x486863,0xb46345]),bloom,'Trough','Flowers'],
 shrub:[leaf,bloom,'Leaves','Blossom'],
 bench:[timber,iron,'Slats','Frame'],
 'picnic-table':[timber,iron,'Boards','Supports'],
 'litter-bin':[iron.concat([0x406a58]),[0xd3a55d,0xc1c0ae,0x90aca9],'Body','Band'],
 postbox:[[0xb62826,0xc63729,0x9e2126],[0x273238,0x363331,0x1a2421],'Pillar','Base'],
 'road-sign':[[0x365d88,0x306a56,0x844c39],[0xf4f2da,0xeaece1],'Face','Arrow'],
 lamppost:[iron,[0x84928e,0x9c875e,0x6b777a],'Column','Trim'],
 bicycle:[[0xad3b36,0x277882,0x526eac,0xd5a33b,0x668d54],iron,'Frame','Saddle'],
 pallet:[timber,[0x74523c,0x866545,0x83583f],'Deck','Blocks']
};
export const plantings=['daisies','lavender','grasses','rosettes'];
export const planterStyles=['timber','terracotta','stone','metal'];
export const hex=value=>'#'+value.toString(16).padStart(6,'0');
export function propDesign(kind,seed=1,options={}){
 const [primary,secondary]=streetDesigns[kind];
 const random=rng(seed^0x52b23c);
 const pick=list=>list[Math.floor(random()*list.length)];
 const style=options.planterStyle??planterStyles[(seed>>>0)%4];
 const paint=kind==='planter'?({timber:pick(timber),stone:0xbab7aa,metal:pick(iron),terracotta:0xb86545})[style]:pick(primary);
 const planting=options.planting??plantings[((seed>>>0)+(seed>>>2))%4];
 const leafTone=pick(leaf);
 const foliage=options.foliageColour?parseInt(options.foliageColour.slice(1),16):leafTone;
 const accent=kind!=='planter'?pick(secondary):({daisies:pick(bloom),lavender:0xb598ef,grasses:0xe7ba64,rosettes:0xb14456})[planting];
 return {style,planting,foliage,paint:options.objectColour?parseInt(options.objectColour.slice(1),16):paint,
  accent:options.accentColour?parseInt(options.accentColour.slice(1),16):accent};
}
export function validDesign(record){
 for(const name of ['objectColour','accentColour','foliageColour']){
  const v=record[name];
  if(v!==undefined&&(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v)))return false;
 }
 if(record.kind!=='planter')return record.planterStyle===undefined&&record.planting===undefined&&record.foliageColour===undefined;
 return (record.planterStyle===undefined||planterStyles.includes(record.planterStyle))&&
  (record.planting===undefined||plantings.includes(record.planting));
}
