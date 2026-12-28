// Turns a person's seeds into a description of each swappable part. Pure data, no rendering.
export const skinTones=Object.freeze(['#f6cfae','#eeb98f','#e0a878','#c98d62','#ad724b','#8d5a3b','#6e442d','#503123']);
export const partSeeds=Object.freeze(['headSeed','bodySeed','legsSeed','shoesSeed']);
export const hairStyles=Object.freeze(['tousled','crop','swept','bob','long','bun','ponytail','afro','bald']);
export const torsoStyles=Object.freeze(['tee','long-sleeve','polo','jumper','vest','jacket']);
export const legStyles=Object.freeze(['straight','slim','cargo','shorts','skirt']);
export const shoeStyles=Object.freeze(['sneaker','trainer','boot','formal']);

const hairColours=['#2b1c14','#4a2e1f','#6b4128','#8a5a32','#b98a4c','#e0bd79','#1b1718','#8e3f22','#9b9691'];
const eyeColours=['#2a1a12','#4b2f1c','#2f4a63','#41563a'];
const shirtColours=['#4f7168','#3d5270','#9a4c43','#d8d2c4','#2f3136','#c89b45','#6d5b7d','#5f7f9e','#a8b09a','#b3685a','#e8e6e1','#355c4a'];
const trouserColours=['#4a4444','#2e3138','#8d7852','#5d6b7e','#3b4a63','#6c6a62','#6f4a42','#b5a78a','#26272b','#59604a'];
const shoeColours=[['#c9a77c','#efe6d6'],['#4b505c','#c8c8c8'],['#6b6a45','#2d2b24'],['#2a2523','#1c1917'],['#8c4f36','#e6dccb'],['#e5e3de','#b9443c'],['#33415c','#eeeae0']];

export function seededRandom(seed,salt){
 let state=(Math.imul(Math.trunc(seed)>>>0,0x9e3779b1)^salt)>>>0;
 return ()=>{
  state=(state+0x6d2b79f5)>>>0;
  let t=Math.imul(state^state>>>15,1|state);
  t^=t+Math.imul(t^t>>>7,61|t);
  return ((t^t>>>14)>>>0)/4294967296;
 };
}
const pick=(random,items)=>items[Math.floor(random()*items.length)];
const between=(random,low,high)=>low+random()*(high-low);

function head(random,gender){
 const styles={male:['tousled','tousled','crop','crop','swept','afro','bald','bob'],
  female:['bob','bob','long','long','bun','bun','ponytail','ponytail','swept','afro','tousled'],
  neutral:hairStyles}[gender];
 return {hair:pick(random,styles),hairColour:pick(random,hairColours),eyeColour:pick(random,eyeColours),
  width:between(random,.93,1.07),jaw:between(random,.88,1.12),nose:between(random,.8,1.25),
  brow:between(random,.8,1.3),beard:gender==='male'&&random()<.22};
}
function torso(random,gender){
 const style=pick(random,gender==='male'?['tee','tee','long-sleeve','polo','jumper','jacket','vest']:torsoStyles);
 const colour=pick(random,shirtColours);
 return {style,colour,accent:pick(random,shirtColours.filter(c=>c!==colour)),fit:between(random,.95,1.07)};
}
function legs(random,gender){
 const style=pick(random,gender==='male'?['straight','straight','slim','cargo','shorts']:
  gender==='female'?['straight','slim','slim','shorts','skirt','skirt','cargo']:legStyles);
 return {style,colour:pick(random,trouserColours),fit:between(random,.95,1.08)};
}
function shoes(random){
 const [colour,trim]=pick(random,shoeColours);
 return {style:pick(random,shoeStyles),colour,trim};
}

export function personAppearance(options={},seed=0){
 const gender=options.gender??'neutral';
 const stream=(key,salt)=>seededRandom(options[key]??seed,options[key]===undefined?salt^0x55aa:salt);
 return {gender,
  skin:options.skinColour??pick(seededRandom(seed,0x51c1),skinTones),
  head:head(stream('headSeed',0x1ead),gender),
  torso:torso(stream('bodySeed',0xb0d1),gender),
  legs:legs(stream('legsSeed',0x1e65),gender),
  shoes:shoes(stream('shoesSeed',0x5e0e))};
}
