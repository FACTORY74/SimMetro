import {hash} from './world.js';

export const hedgeStyles=['clipped','natural','flowering'];
export const wallStyles=['brick','sandstone','slate'];
export const bedStyles=['daisies','mixed','lavender','tulips'];
export const edgingStyles=['stone','brick','timber','none'];
export function boundaryStyles(kind){
 if(kind==='flower-bed')return bedStyles;
 if(kind==='short-hedge'||kind==='tall-hedge')return hedgeStyles;
 if(kind==='low-wall'||kind==='high-wall')return wallStyles;
}
export function validBoundaryDesign(f){
 const styles=boundaryStyles(f.kind);
 if(f.edging!==undefined&&(f.kind!=='flower-bed'||!edgingStyles.includes(f.edging)))return false;
 if(f.finish!==undefined&&!styles?.includes(f.finish))return false;
 if(f.seed!==undefined&&(!Number.isInteger(f.seed)||f.seed<0||f.seed>2147483647))return false;
 return [f.objectColour,f.accentColour].every(v=>v===undefined||(typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)));
}
const palettes={
 daisies:[['#497632','#668a38'],['#fff8eb','#ffdc60','#ec95c1']],
 mixed:[['#547a33','#386642'],['#ed637c','#ffba46','#c788ed']],
 lavender:[['#597954','#62816b'],['#b18bee','#936edf','#d7baff']],
 tulips:[['#568542','#478053'],['#f04c45','#f498b4','#ffb729']],
 clipped:[['#487339','#365f38','#517632'],['#89ad50','#7caa61']],
 natural:[['#426134','#4d7238','#365837'],['#87ab4b','#799658']],
 flowering:[['#476838','#375d3c'],['#fff3cf','#ee8aa4','#c5a1ff']],
 brick:[['#b36143','#995043','#c87c55'],['#dbc7ac','#88776c']],
 sandstone:[['#cfb48a','#c4ae93','#bea383'],['#ead6b4','#ab8e6d']],
 slate:[['#68717c','#707575','#7b7772'],['#b4b8b2','#939993']]
};
export function boundaryDesign(f){
 const seed=f.seed??1,styles=boundaryStyles(f.kind),finish=f.finish??styles[seed%styles.length];
 const [body,accent]=palettes[finish];
 const pick=(list,i)=>list[Math.floor(hash(seed,i,83)*list.length)];
 return {seed,finish,objectColour:f.objectColour??pick(body,1),accentColour:f.accentColour??pick(accent,2)};
}
