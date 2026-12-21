import {rng} from '../world/world.js';

const radians=Math.PI/180,turn=2*Math.PI;
export const galacticPole=[-.198,.456,-.868];
// Rounded map origin. East is +X, north is -Z.
export const poleTilt=(49.7141-90)*radians;
const longitude=-2.19375;

// USNO approximate mean sidereal time, treating the simulation clock as GMT.
// https://aa.usno.navy.mil/faq/GAST
export function siderealAngle(midnightUTC,hours){
 const days=(midnightUTC-Date.UTC(2000,0,1,12))/86400000;
 const greenwich=6.697375+.065709824279*days+1.0027379*hours;
 return ((greenwich*15+longitude)%360)*radians;
}

// Approximate right ascension (hours) and declination (degrees) of the
// prominent stars. The optional third value is a warm/cool colour bias.
const constellations={
 orion:[[5.92,7.4,1],[5.42,6.3],[5.53,-.3],[5.60,-1.2],[5.68,-1.9],[5.24,-8.2],[5.80,-9.7],[5.59,-5.4]],
 ursaMajor:[[11.06,61.8],[11.03,56.4],[11.90,53.7],[12.26,57],[12.90,56],[13.40,54.9],[13.79,49.3]],
 ursaMinor:[[2.53,89.3],[17.54,86.6],[16.77,82],[15.73,77.8],[16.29,75.8],[15.35,71.8],[14.85,74.2]],
 cassiopeia:[[.15,59.1],[.68,56.5],[.95,60.7],[1.43,60.2],[1.91,63.7]],
 cygnus:[[20.69,45.3],[20.37,40.3],[19.51,28],[19.75,45.1],[20.77,34]],
 lyra:[[18.62,38.8],[18.75,37.6],[18.83,33.4],[18.98,32.7],[18.91,36.9]],
 aquila:[[19.85,8.9],[19.77,10.6],[19.92,6.4],[19.42,3.1],[19.10,13.9]],
 leo:[[10.14,12],[10.12,16.8],[10.33,19.8],[10.28,23.4],[9.88,26],[9.76,23.8],[11.24,20.5],[11.82,14.6],[11.24,15.4]],
 taurus:[[4.60,16.5,1],[4.48,15.9],[4.33,15.6],[4.38,17.5],[4.48,19.2],[5.44,28.6],[5.63,21.1]],
 gemini:[[7.58,31.9],[7.76,28,0.6],[7.34,22],[6.63,16.4],[6.38,22.5],[6.73,25.1],[7.07,20.6]],
 scorpius:[[16.49,-26.4,1],[16.35,-25.6],[16.09,-19.8],[16,-22.6],[15.98,-26.1],[16.84,-34.3],[16.86,-38],[16.91,-42.4],[17.2,-43.2],[17.62,-43],[17.71,-39],[17.56,-37]],
 pegasus:[[23.08,15.2],[23.06,28.1],[.14,29.1],[.22,15.2],[22.69,10.8],[21.74,9.9]],
 canisMajor:[[6.75,-16.7],[6.38,-18],[7.14,-26.4],[6.98,-29],[7.40,-29.3]]
};

// Each stroke follows the local star indices above. Branches share vertices.
const strokes={
 orion:[[0,1,2,3,4,0],[2,5,6,4],[3,7]],
 ursaMajor:[[3,0,1,2,3,4,5,6]],
 ursaMinor:[[0,1,2,3,4,5,6,3]],
 cassiopeia:[[0,1,2,3,4]],
 cygnus:[[0,1,2],[3,1,4]],
 lyra:[[0,1,2,3,4,1]],
 aquila:[[1,0,2],[4,3,0]],
 leo:[[5,4,3,2,1,0,8,7,6,2],[6,8]],
 taurus:[[5,4,3,2,1,0,6]],
 gemini:[[4,5,0,1,2,6,3],[5,6]],
 scorpius:[[2,3,4],[3,1,0,5,6,7,8,9,10,11]],
 pegasus:[[3,2,1,0,3],[0,4,5]],
 canisMajor:[[1,0,2,3],[2,4]]
};

// Illustrative positions along a tilted ecliptic, with distinct disc sizes and tints.
const planets=[
 [15,5,.55], // Mercury
 [48,8,.38], // Venus
 [108,6,1], // Mars
 [155,7,.47], // Jupiter
 [213,6,.65], // Saturn
 [273,4,-.35], // Uranus
 [320,4,-.9] // Neptune
];

export function createStarField(){
 const random=rng(314159),positions=[],styles=[];
 function add(angle,sine,size,light,tint){
  const radius=Math.sqrt(1-sine*sine);
  positions.push(radius*Math.sin(angle),sine,radius*Math.cos(angle));
  styles.push(size,light,tint);
 }
 for(let i=0;i<6200;i++){
  const strength=random()**4;
  add(turn*random(),2*random()-1,2.2+strength*1.8,.14+.42*strength,random()-.42);
 }
 // Concentrate finer stars along the same plane as the luminous band.
 const [x,y,z]=galacticPole;
 for(let i=0;i<24000;i++){
  const angle=turn*random(),sine=2*random()-1;
  const latitude=y*sine+Math.sqrt(1-sine*sine)*(x*Math.sin(angle)+z*Math.cos(angle));
  if(Math.abs(latitude)<.19*random())add(angle,sine,2.3,.12+.22*random(),random()-.5);
 }
 const links=[];
 for(const [name,group] of Object.entries(constellations)){
  const start=positions.length/3;
  for(const [hours,dec,tint=0] of group)add(hours*turn/24,Math.sin(dec*radians),4.8,.95,tint);
  for(const path of strokes[name]){
   for(let i=1;i<path.length;i++)links.push(start+path[i-1],start+path[i]);
  }
 }
 for(const [degrees,size,tint] of planets){
  const longitude=degrees*radians;
  add(Math.atan2(Math.sin(longitude)*.917,Math.cos(longitude)),.398*Math.sin(longitude),size,1.25,tint);
 }
 return {positions,styles,links};
}

export function skyVisibility(sunHeight,overcast){
 const t=Math.max(0,Math.min(1,(.06-sunHeight)/.36));
 return (1-overcast)*(.012+.988*t*t*(3-2*t));
}
