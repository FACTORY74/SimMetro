import * as T from 'three';
import {covers,materials} from '../world/land-use.js';

// Pack four 2 m samples into each RGBA texel. This keeps uploads local
// to the stroke and fits the full +/-4096 m editor domain in 2049 pixels.
const size=2049;
export function createLandSplat(land,edits){
 const {width,height,cells,corner,sx,sz}=land;
 const masks=[0,1].map(()=>{
  const mask=new T.DataTexture(new Uint8Array(width*height*4),width,height);
  mask.minFilter=mask.magFilter=T.LinearFilter;mask.needsUpdate=true;
  return mask;
 });
 const index=new Map(covers.map(({code},i)=>[code,i]));
 for(let i=0;i<cells.length;i++){
  const k=index.get(cells[i]);
  masks[k>>2].image.data[i*4+(k&3)]=255;
 }
 const data=new Uint16Array(size*size*4),paint=new T.DataTexture(data,size,size,T.RGBAIntegerFormat,T.UnsignedShortType);
 function set(x,z,v){
  const i=x/2+2048,j=z/2+2048;
  data[4*((j>>1)*size+(i>>1))+2*(j&1)+(i&1)]=v;
 }
 function refresh(bounds){
  if(!bounds){
   data.fill(0);
   for(const row of edits.serializePaint())set(...row);
   paint.clearUpdateRanges();
  }else{
   const cell=n=>Math.max(0,Math.min(2048,Math.floor(n/4)+1024));
   const left=cell(bounds.minX),right=cell(bounds.maxX);
   for(let j=cell(bounds.minZ);j<=cell(bounds.maxZ);j++){
    for(let i=left;i<=right;i++){
     const x=i*4-4096,z=j*4-4096;
     for(let a=x;a<=x+2;a+=2)for(let b=z;b<=z+2;b+=2)set(a,b,edits.paintAt(a,b));
    }
    paint.addUpdateRange(4*(j*size+left),4*(right-left+1));
   }
  }
  paint.needsUpdate=true;
 }
 refresh();
 const uniforms={
  coverA:{value:masks[0]},coverB:{value:masks[1]},coverPaint:{value:paint},
  coverBounds:{value:new T.Vector4(corner.x,corner.z,width*sx,height*sz)},
  palette:{value:materials.map(c=>new T.Color(c.color))}
 };
 return {refresh,uniforms};
}

export const splatShader=`
uniform sampler2D coverA,coverB;
uniform highp usampler2D coverPaint;
uniform vec4 coverBounds;
uniform vec3 palette[16];
varying float coverMask,sandMaskValue;
float mineral,grassDetail,sandDetail;
void dab(ivec2 p,float w,inout vec4 a,inout vec4 b,inout vec4 c,inout vec4 d){
 if(any(lessThan(p,ivec2(0)))||any(greaterThan(p,ivec2(4096))))return;
 uvec4 values=texelFetch(coverPaint,p/2,0);
 int v=int(values[(p.x%2)+2*(p.y%2)]);
 float strength=w*float((v>>3)&31)/31.0;
 if(v>=256){
  if(v%8<4)c[v%4]+=strength;
  else d[v%4]+=strength;
 }else if(v%8<4)a[v%4]+=strength;
 else b[v%4]+=strength;
}
vec3 splat(vec3 base,vec2 pos,out float grainMix){
 vec2 uv=(pos-coverBounds.xy)/coverBounds.zw;
 vec4 a=texture2D(coverA,uv),b=texture2D(coverB,uv);
 // Keep the simulated coastline, cliffs and concrete. Water pixels
 // over dry land use the original surface where DEM and cover disagree.
 float inside=step(0.,min(uv.x,uv.y))*step(max(uv.x,uv.y),1.);
 float mask=coverMask*inside;
 b.z=0.;
 float unclassified=max(0.,1.-dot(a+b,vec4(1.)));
 vec2 grid=pos*.5+2048.;
 ivec2 p=ivec2(floor(grid));
 vec2 f=smoothstep(vec2(0.),vec2(1.),fract(grid));
 vec4 pa=vec4(0.),pb=vec4(0.),c=vec4(0.),d=vec4(0.);
 dab(p,(1.-f.x)*(1.-f.y),pa,pb,c,d);
 dab(p+ivec2(1,0),f.x*(1.-f.y),pa,pb,c,d);
 dab(p+ivec2(0,1),(1.-f.x)*f.y,pa,pb,c,d);
 dab(p+ivec2(1),f.x*f.y,pa,pb,c,d);
 float unpainted=1.-dot(pa+pb+c+d,vec4(1.));
 float keep=mask*unpainted;
 a=a*keep+pa;b=b*keep+pb;
 sandDetail=sandMaskValue*unpainted+d.w;
 // Natural grass includes woodland, scrub, wetland and unmapped cover.
 grassDetail=a.x+a.y+a.z+.62*b.w+coverMask*unpainted*(1.-inside+inside*unclassified)+.8*c.w+.18*d.x+d.y;
 grainMix=dot(b,vec4(.85,1.,1.,.38))+dot(c.xyz,vec3(.72,.45,.9))+d.z;
 float leaf=groundNoise(pos*1.9),variation=groundNoise(pos*.16);
 float rows=sin(dot(pos,vec2(2.2,4.1))+variation*3.)*(1.-smoothstep(.3,1.2,fwidth(pos.x)+fwidth(pos.y)));
 vec3 tint=base*max(0.,1.-dot(a+b+c+d,vec4(1.)));
 tint+=a.x*palette[0]*(.61+.55*leaf+.23*variation)
      +a.y*palette[1]*(.68+.64*variation)
      +a.z*mix(palette[2],base,.25*coverMask)*(.85+.3*variation)
      +a.w*palette[3]*(.92+.16*variation+.09*rows)
      +b.x*palette[4]*(.91+.18*leaf)
      +b.y*palette[5]*(.74+.52*leaf)
      +b.z*palette[6]*(.78+.44*variation)
      +b.w*palette[7]*(.58+.84*groundNoise(pos*vec2(.23,.85)));
 // Specialty finishes in palette order. Fade fine patterns with distance.
 float footprint=length(fwidth(pos));
 if(dot(c+d,vec4(1.))>0.){
  float nearDetail=1.-smoothstep(.05,.32,footprint);
  float grit=(groundNoise(pos*12.)-.5)*nearDetail;
  vec2 joint=abs(fract(pos/4.+.5)-.5)*4.;
  float seam=1.-smoothstep(.008,.024+footprint,min(joint.x,joint.y));
  float blades=groundNoise(pos*vec2(5.,1.3)+variation*2.+leaf*.4);
  float stripe=smoothstep(-.35,.35,sin(dot(pos,vec2(1.4,.65))))-.5;
  tint+=c.x*palette[8]*(.94+.12*variation+.46*grit)
       +c.y*palette[9]*(.93+.14*leaf-.32*seam*nearDetail)
       +c.z*palette[10]*(.76+.3*variation+.18*leaf+.2*grit)
       +c.w*palette[11]*(.56+.66*leaf+.26*variation)
       +d.x*palette[12]*(.97+.06*variation+.34*stripe)
       +d.y*mix(vec3(.12,.19,.038),palette[13]*1.5,smoothstep(.21,.81,blades*.62+variation*.38))
       +d.z*palette[14]*(.74+.52*leaf+.95*grit)
       +d.w*palette[15]*(.96+.04*sin(pos.y*10.+leaf*3.)*nearDetail+.09*grit);
  if(c.w>0.){
   vec2 cell=floor(pos*4.);
   float cluster=groundNoise(pos*.63);
   tint+=c.w*smoothstep(.48,.8,cluster)*vec3(.10,.035,.07);
   vec2 centre=.2+.6*vec2(groundHash(cell),groundHash(cell+17.));
   float bloom=1.-smoothstep(.08,.26,length(fract(pos*4.)-centre));
   float hue=groundHash(cell+45.);
   vec3 petals=hue<.35?vec3(1.,.68,.08):hue<.7?vec3(.95,.94,.85):vec3(.75,.23,.62);
   tint+=c.w*nearDetail*bloom*step(.91-cluster*.54,groundHash(cell+8.))*petals*1.6;
  }
 }
 return tint;
}`;
