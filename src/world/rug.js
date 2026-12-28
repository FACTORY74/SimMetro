import {rng} from './world.js';

// Eight texels per 10 cm keeps the repeat square on a 1.9 x 2.65 m rug.
export const rugWidth=152,rugLength=212;
const yarns=[
 ['Oatmeal',0xd3c6ad],['Flax',0xb9ad95],['Pebble',0xb5afa5],['Clay',0xb68e79],
 ['Sage',0x9fa995],['Olive',0x95977d],['Moss',0x818d7e],['Denim',0x8295a5],
 ['Slate',0x75818b],['Smoke',0x96989b],['Heather',0xa99aa5],['Rosewood',0xb59591]
];
const patterns=['Stripes','Cross stripes','Pinstripes','Checks','Windowpane','Diamonds',
 'Herringbone','Basket weave','Trellis','Chevron','Dotted checks','Plain centre'];
const edges=['Bound','Double border','Inset border','Checked edge','Running stitch','Fine lines'];

export function rugDesign(seed){
 const random=rng(seed),pick=n=>Math.floor(random()*n);
 const [colour,light]=yarns[pick(yarns.length)];
 // Subtract the same amount from all three channels to keep the hue constant.
 const dark=light-(16+pick(10))*0x010101;
 const pattern=pick(patterns.length),edge=pick(edges.length);
 return {light,dark,pattern,edge,pitch:6+pick(12),line:1+pick(3),band:5+pick(7),invert:pick(2),
  name:[colour,patterns[pattern],edges[edge]].join(' / ')};
}

function motif(x,z,{pattern,pitch:p,line}){
 const i=Math.floor(x/p),j=Math.floor(z/p),u=x%p,v=z%p;
 switch(pattern){
  case 0:return u<p*.45;
  case 1:return v<p*.45;
  case 2:return u<line||v<line&&j%3===0;
  case 3:return (i+j)%2===0;
  case 4:return u<line||v<line;
  case 5:return Math.abs(u-p/2)+Math.abs(v-p/2)<p*.42;
  case 6:return ((i%2?p-u:u)+z)%(line*2+4)<line+2;
  case 7:return (i+j)%2?u%4<2:v%4<2;
  case 8:return (x+z)%p<line||Math.abs(x-z)%p<line;
  case 9:return (Math.abs(u-p/2)+z)%p<p*.44;
  case 10:return (i+j)%2===0&&Math.hypot(u-p/2,v-p/2)<p*.29;
  default:return false;
 }
}

function border(distance,along,{edge,band,line}){
 if(distance<2)return true;
 if(distance===band-1)return false;
 switch(edge){
  case 0:return false;
  case 1:return distance===band-2;
  case 2:return distance>=band/2;
  case 3:return (Math.floor(along/3)+Math.floor(distance/3))%2===0;
  case 4:return distance>=3&&distance<3+line&&along%7<4;
  default:return distance%3===1;
 }
}

export function rugPixels(design){
 const data=new Uint8Array(rugWidth*rugLength*4);
 const colours=[design.light,design.dark].map(c=>[c>>>16,c>>>8&255,c&255,255]);
 for(let z=0,k=0;z<rugLength;z++)for(let x=0;x<rugWidth;x++,k+=4){
  const u=Math.min(x,rugWidth-1-x),v=Math.min(z,rugLength-1-z),distance=Math.min(u,v);
  const ink=distance<design.band?border(distance,Math.max(u,v),design):
   motif(Math.abs(x+.5-rugWidth/2),Math.abs(z+.5-rugLength/2),design);
  data.set(colours[Number(ink)^design.invert],k);
 }
 return data;
}
