import {rng} from '../../world/world.js';

export function furnitureRandom({x,z,level},seed){
 return rng((seed|0)^Math.imul(Math.round(x*100)|0,73856093)^
  Math.imul(Math.round(z*100)|0,19349663)^Math.imul(level+1,83492791));
}
