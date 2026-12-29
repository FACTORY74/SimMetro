import {hash} from './world.js';

export const TREE_EFFECT_RADIUS=180,BOAT_EFFECT_RADIUS=220,TURBINE_EFFECT_RADIUS=900,PERSON_EFFECT_RADIUS=180;
const fadeDistance=30;

export function effectWeight(eye,point,radius){
 const dx=eye.x-point.x,dy=eye.y-point.y,dz=eye.z-point.z;
 const squared=dx*dx+dy*dy+dz*dz;
 if(squared>=radius*radius)return 0;
 if(radius>=fadeDistance&&squared<=(radius-fadeDistance)**2)return 1;
 const distance=Math.sqrt(squared);
 return Math.max(0,Math.min(1,(radius-distance)/fadeDistance));
}

export function treeSwayAngle(speed,seconds,seed){
 const phase=hash(seed,74)*Math.PI*2;
 return Math.min(.075,speed*.006)*(.72+.22*Math.sin(seconds*1.1+phase)+.06*Math.sin(seconds*2.7+phase*.7));
}
