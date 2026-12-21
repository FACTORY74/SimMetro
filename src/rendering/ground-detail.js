import {hash} from '../world/world.js';

export function periodicNoise(u,v,cells,seed) {
  const x=u*cells,y=v*cells,ix=Math.floor(x),iy=Math.floor(y);
  const smooth=t=>t*t*(3-2*t),fx=smooth(x-ix),fy=smooth(y-iy);
  const sample=(a,b)=>hash((a%cells+cells)%cells,(b%cells+cells)%cells,seed);
  return (sample(ix,iy)*(1-fx)+sample(ix+1,iy)*fx)*(1-fy)+
    (sample(ix,iy+1)*(1-fx)+sample(ix+1,iy+1)*fx)*fy;
}

// Tileable fractured rock. Warp the joints and compress the vertical
// spacing to form irregular beds. RGB is sRGB and alpha stores relief.
function rockPixel(out,index,u,v,grain){
  const fine=periodicNoise(u,v,48,205),warp=periodicNoise(u,v,6,206);
  const x=u*6+1.05*periodicNoise(u,v,5,207)+.14*fine+.65*Math.sin(2*Math.PI*v);
  const y=v*11+1.6*warp+.35*periodicNoise(u,v,21,208)+.12*grain;
  let first=Infinity,second=Infinity,block=0;
  for(let j=Math.floor(y)-1;j<=Math.floor(y)+1;j++){
    for(let i=Math.floor(x)-1;i<=Math.floor(x)+1;i++){
      const a=(i+6)%6,b=(j+11)%11;
      const dx=i+.15+.7*hash(a,b,200)-x,dy=j+.15+.7*hash(a,b,201)-y;
      const d=dx*dx+dy*dy;
      if(d<first){second=first;first=d;block=hash(a,b,202);}
      else second=Math.min(second,d);
    }
  }
  const gap=Math.sqrt(second)-Math.sqrt(first);
  const faults=periodicNoise(u,v,4,209);
  const crack=Math.exp(-gap*23)*faults,edge=Math.exp(-gap*6);
  const bed=v+u*.25+.05*warp+.007*fine;
  const layer=Math.abs(periodicNoise(u,bed*4,12,204)-.5);
  const ridge=Math.abs(periodicNoise(u,bed*4,24,210)-.5);
  const shade=84+23*block+40*fine+51*grain+67*layer+43*ridge-82*crack-17*edge-28*faults;
  const rust=warp*block;
  const relief=92+29*block+49*fine+36*grain+86*layer+66*ridge-91*crack-31*edge;
  const byte=n=>Math.max(0,Math.min(255,Math.round(n)));
  out.set([byte(shade+22*rust),byte(shade-5),byte(shade-9-25*rust),byte(relief)],index);
}

export function groundDetail() {
  const size=256,color=new Uint8Array(size*size*4),height=new Uint8Array(color.length);
  const rock=new Uint8Array(color.length);
  const seabedColor=new Uint8Array(color.length),seabedHeight=new Uint8Array(color.length);
  const sandColor=new Uint8Array(color.length),sandHeight=new Uint8Array(color.length);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
    const u=x/size,v=y/size,patch=periodicNoise(u,v,4,71);
    const blades=periodicNoise(u,v,32,73),grain=periodicNoise(u,v,96,90);
    const shade=Math.round(110+145*(patch*.2+blades*.35+grain*.45));
    const bump=Math.round(255*(blades*.6+grain*.4)),index=(y*size+x)*4;
    rockPixel(rock,index,u,v,grain);
    color.set([shade,shade,shade,255],index);height.set([bump,bump,bump,255],index);
    const stones=periodicNoise(u,v,24,112),silt=periodicNoise(u,v,96,113);
    const bedShade=Math.round(150+65*silt-50*stones),relief=Math.round(235*stones**3+20*silt);
    seabedColor.set([bedShade,bedShade,bedShade,255],index);seabedHeight.set([relief,relief,relief,255],index);
    const sandPatch=periodicNoise(u,v,4,301),sandGrain=periodicNoise(u,v,96,302);
    const sandCoarse=periodicNoise(u,v,32,303),sandFine=periodicNoise(u,v,128,304);
    const speck=hash(x,y,305);
    const sandShade=Math.round(138+22*sandPatch+25*sandCoarse+42*sandGrain+12*sandFine+12*speck);
    const sandRelief=Math.round(28+22*sandPatch+60*sandCoarse+100*sandGrain+30*sandFine+15*speck);
    sandColor.set([sandShade,sandShade,sandShade,255],index);
    sandHeight.set([sandRelief,sandRelief,sandRelief,255],index);
  }

  return {size,color,height,seabedColor,seabedHeight,sandColor,sandHeight,rock};
}

export const groundNoiseShader = `
varying vec2 groundPosition;
float groundHash(vec2 p) {
  vec2 q=fract(p*vec2(.1031,.11369));
  q+=dot(q,q.yx+19.19);
  return fract(q.x*q.y*23.17);
}
float groundNoise(vec2 p) {
  vec2 cell=floor(p),f=fract(p);
  f=f*f*f*(f*(f*6.0-15.0)+10.0);
  return mix(mix(groundHash(cell),groundHash(cell+vec2(1,0)),f.x),
    mix(groundHash(cell+vec2(0,1)),groundHash(cell+vec2(1,1)),f.x),f.y);
}
vec2 groundOffset(vec2 cell) {
  return vec2(groundHash(cell),groundHash(cell+vec2(19.1,73.7)))*32.0;
}
vec4 groundSampleGrad(sampler2D image,vec2 uv,vec2 dx,vec2 dy) {
  vec2 cell=floor(uv*2.0),f=fract(uv*2.0);
  vec2 a=cell,b=cell+vec2(1,0),c=cell+vec2(0,1);
  vec3 weights=vec3(1.0-f.x-f.y,f.x,f.y);
  if(f.x+f.y>1.0) {
    a=cell+vec2(1,1);b=cell+vec2(0,1);c=cell+vec2(1,0);
    weights=vec3(f.x+f.y-1.0,1.0-f.x,1.0-f.y);
  }
  weights=weights*weights*(3.0-2.0*weights);
  weights/=weights.x+weights.y+weights.z;
  // Fixed random translations keep each sample's scale and derivatives intact.
  return textureGrad(image,uv+groundOffset(a),dx,dy)*weights.x+
    textureGrad(image,uv+groundOffset(b),dx,dy)*weights.y+
    textureGrad(image,uv+groundOffset(c),dx,dy)*weights.z;
}
vec4 groundSample(sampler2D image,vec2 uv) {
  return groundSampleGrad(image,uv,dFdx(uv),dFdy(uv));
}
`;

export const cliffShader = `
uniform sampler2D cliffMap;
varying vec3 terrainNormal;
float cliffWeight,cliffHeight;

// Larger joints and beds cross the small rock detail. Work in metres on
// each projection so the two vertical faces share the same bedding height.
vec4 cliffFace(vec2 q,vec2 dx,vec2 dy,vec2 ray){
  q+=6.*reliefOffset(cliffMap,vec4(0.,0.,0.,1.),q/6.,dx/6.,dy/6.,ray);
  vec4 stone=groundSampleGrad(cliffMap,q/6.,dx/6.,dy/6.);
  float fine=stone.a-.55;
  float warp=groundNoise(q*vec2(.21,.12));
  float strata=q.y+.78*warp+.21*groundNoise(q*.85);
  float shelf=groundNoise(vec2(q.x*.088,strata*.31));
  float offset=smoothstep(.38,.61,shelf);
  float shear=q.x+.09*q.y+1.4*warp+.54*groundNoise(q*vec2(.64,.34))+.48*offset;
  vec2 axis=vec2(shear,strata);
  float joint=groundNoise(axis*vec2(.19,.048)+19.);
  float split=groundNoise(axis*vec2(.57,.135)+7.);
  float bed=groundNoise(vec2(q.x*.16,strata*.64));
  float bands=groundNoise(vec2(q.x*.29,strata*1.7));
  float cut=shear*.144+joint*.72+.125*split+.025*fine;
  float flank=abs(fract(cut)-.5)*2.;
  float cleft=abs(fract(shear*.373+.56*split+.13*bed)-.5)*2.;
  float ledge=min(1.,(1.-flank)*2.3);
  float bedding=smoothstep(.18,.69,bed+.15*bands+.17*fine);
  float face=groundNoise(axis*vec2(.12,.066)+67.);
  float relief=.92*ledge-.63*flank-.28*cleft+.29*bedding+.054*bands+1.7*face+.14*fine+.34*offset;
  float shade=(.35+.65*ledge)*(.62+.38*(1.-cleft))*(.55+.45*bedding)*(.73+.54*bands);
  shade*=.64+.57*offset+.13*split;
  vec3 tint=mix(vec3(.28,.4,.41),vec3(1.85,1.99,1.59),smoothstep(.22,.85,face));
  return vec4(stone.rgb*tint*shade,relief);
}

vec3 cliffColour(vec3 ground,vec3 world,vec2 ray) {
  vec3 n=abs(normalize(terrainNormal));
  // Blend from the natural rock threshold (rise/run .54) to 50 degrees.
  cliffWeight=(1.-smoothstep(.642788,.879905,n.y))*smoothstep(-.4,.35,world.y);
  cliffHeight=0.;
  vec3 dx=dFdx(world),dy=dFdy(world);
  if(cliffWeight<=0.)return ground;
  vec3 w=n*n;
  w*=w;
  w.y*=.4;
  w/=w.x+w.y+w.z;
  ray*=.04*cliffWeight;
  vec4 rock=cliffFace(world.zy,dx.zy,dy.zy,ray*smoothstep(.02,.25,w.x))*w.x
           +cliffFace(world.xz,dx.xz,dy.xz,ray*smoothstep(.02,.25,w.y))*w.y
           +cliffFace(world.xy,dx.xy,dy.xy,ray*smoothstep(.02,.25,w.z))*w.z;
  cliffHeight=(rock.a-1.5)*cliffWeight;
  return mix(ground,rock.rgb,cliffWeight);
}
`;
