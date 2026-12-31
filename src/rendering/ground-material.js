import {wet,cloudLight,reflection,foliage} from './climate.js';
import * as T from 'three';
import {attribute,uniform,uniformArray,texture,textureLoad,positionWorld,normalWorldGeometry,
 vec2,vec3,vec4,ivec2,float,mix,smoothstep,fract,select,normalView,positionView,faceDirection} from 'three/tsl';
import {createLandSplat} from './land-splat.js';
import {groundDetail} from './ground-detail.js';

function groundHash(p){
 const q=fract(p.mul(vec2(.1031,.11369)));
 const r=q.add(q.dot(q.yx.add(19.19)));
 return fract(r.x.mul(r.y).mul(23.17));
}

function groundNoise(p){
 const cell=p.floor(),f=fract(p);
 const w=f.pow(3).mul(f.mul(f.mul(6).sub(15)).add(10));
 return mix(
  mix(groundHash(cell),groundHash(cell.add(vec2(1,0))),w.x),
  mix(groundHash(cell.add(vec2(0,1))),groundHash(cell.add(1)),w.x),w.y);
}

// Each corner of a triangular grid owns a fixed translation. Neighbouring
// triangles agree along shared edges. Use the original derivatives for mip
// selection so jumps in the random offsets never produce blurry grid lines.
function groundSampler(uv){
 const grid=uv.mul(2),cell=grid.floor(),f=fract(grid);
 const upper=f.x.add(f.y).greaterThan(1);
 const local=select(upper,f.oneMinus(),f);
 const w=smoothstep(0,1,vec3(local.x.add(local.y).oneMinus(),local));
 const weights=w.div(w.x.add(w.y).add(w.z));
 const dx=uv.dFdx(),dy=uv.dFdy();
 function translated(x,y){
  const corner=vec2(x,y);
  const p=cell.add(select(upper,corner.oneMinus(),corner));
  return uv.add(vec2(groundHash(p),groundHash(p.add(vec2(19.1,73.7)))).mul(32));
 }
 const a=translated(0,0),b=translated(1,0),c=translated(0,1);
 return map=>texture(map,a).grad(dx,dy).mul(weights.x)
  .add(texture(map,b).grad(dx,dy).mul(weights.y))
  .add(texture(map,c).grad(dx,dy).mul(weights.z));
}

// Derive the surface gradient from the blended alpha channel. This keeps
// relief aligned with colour without another set of three samples per layer.
function reliefNormal(height){
 const x=positionView.dFdx().normalize(),y=positionView.dFdy().normalize();
 const r1=y.cross(normalView),r2=normalView.cross(x);
 const det=x.dot(r1).mul(faceDirection);
 const gradient=r1.mul(height.dFdx()).add(r2.mul(height.dFdy()));
 return normalView.mul(det.abs()).sub(gradient.mul(det.sign())).normalize();
}

// The editor packs four 2 m paint cells into each RG32Uint texel.
// Interpolate premultiplied palette colours, never the packed indices.
function paintLayer(map,palette,point){
 const colours=uniformArray(palette);
 const grid=point.mul(.5).add(2048),cell=ivec2(grid.floor());
 const f=smoothstep(0,1,fract(grid));
 function sample(x,z){
  const p=cell.add(ivec2(x,z));
  const pair=textureLoad(map,ivec2(p.x.shiftRight(1),p.y.shiftRight(1))).element(p.y.bitAnd(1));
  const raw=pair.shiftRight(p.x.bitAnd(1).mul(16)).bitAnd(511);
  const index=raw.bitAnd(7).add(raw.shiftRight(5).bitAnd(8));
  const alpha=float(raw.shiftRight(3).bitAnd(31)).div(31);
  return vec4(colours.element(index).mul(alpha),alpha);
 }
 return mix(mix(sample(0,0),sample(1,0),f.x),mix(sample(0,1),sample(1,1),f.x),f.y);
}

export function createGroundMaterial(origin,land,edits){
 const {refresh,uniforms}=createLandSplat(land,edits);
 const detail=groundDetail();
 function map(data,height){
  if(height)for(let i=0;i<data.length;i+=4)data[i+3]=height[i];
  const tex=new T.DataTexture(data,detail.size,detail.size);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.anisotropy=4;
  tex.colorSpace=T.SRGBColorSpace;
  tex.needsUpdate=true;
  return tex;
 }
 // Tile seams, road overlays and the CPU height sampler must agree. Let the
 // quadtree own this grid; leave vertexColors on for the regular drawing path.
 const material=new T.MeshStandardNodeMaterial({vertexColors:true,side:T.DoubleSide,roughness:1});
 material.userData.refreshPaint=refresh;
 const p=positionWorld.add(uniform(origin)),point=p.xz,uv=point.div(8);
 const bounds=uniform(uniforms.coverBounds.value),coverUV=point.sub(bounds.xy).div(bounds.zw);
 const a=texture(uniforms.coverA.value,coverUV),b=texture(uniforms.coverB.value,coverUV);
 const inside=coverUV.greaterThanEqual(vec2(0)).all().and(coverUV.lessThanEqual(vec2(1)).all());
 const mask=attribute('landMask','float').mul(float(inside));
 const palette=uniforms.palette.value,weights=[a.x,a.y,a.z,a.w,b.x,b.y,b.z,b.w];
 const base=attribute('baseTint','vec3');
 let tint=base;
 weights.forEach((weight,i)=>{
  if(i!==6)tint=tint.add(uniform(palette[i]).sub(base).mul(weight).mul(mask));
 });
 const fringe=vec2(groundNoise(point.mul(4)),groundNoise(point.mul(5).add(8))).sub(.5).mul(.21);
 const paint=paintLayer(uniforms.coverPaint.value,palette,point.add(fringe));
 tint=tint.mul(paint.a.oneMinus()).add(paint.rgb);
 const dry=smoothstep(-.3,1.4,p.y).max(mask);
 const mineral=b.x.add(b.y).mul(mask).max(dry.oneMinus());
 const sand=attribute('sandMask','float').mul(dry);
 const sample=groundSampler(uv);
 const grass=sample(map(detail.color,detail.height)),bed=sample(map(detail.seabedColor,detail.seabedHeight));
 const beach=sample(map(detail.sandColor,detail.sandHeight));
 const shortRange=smoothstep(.012,.078,point.fwidth().length()).oneMinus();
 const grit=groundNoise(point.mul(48)).sub(.5).mul(shortRange);
 const blades=groundNoise(point.mul(vec2(42,15))).sub(.5).mul(shortRange);
 const surface=mix(mix(grass.rgb.mul(blades.mul(.45).add(1)),bed.rgb,mineral),beach.rgb,sand)
  .mul(grit.mul(.38).add(1));
 const relief=mix(mix(grass.a.mul(.055),bed.a.mul(.04),mineral),beach.a.mul(.025),sand);
 const rock=map(detail.rock),slope=normalWorldGeometry.abs();
 const cliff=mix(groundSampler(p.zy.div(6))(rock),groundSampler(p.xy.div(6))(rock),slope.z);
 const steep=smoothstep(.4,.85,slope.y).oneMinus();
 const variation=groundNoise(point.mul(.025)).mul(.2).add(groundNoise(point.mul(.22)).mul(.1)).add(.88);
 const tidal=smoothstep(-.15,1.3,p.y).oneMinus();
 const moisture=wet.mul(.76).max(tidal);
 const strata=p.y.mul(9).add(groundNoise(point.mul(.17)).mul(5)).sin().mul(.075).add(1);
 const crop=a.w.mul(mask).mul(paint.a.oneMinus());
 const furrows=point.x.mul(6.3).add(point.y.mul(2)).sin().mul(.105).mul(crop)
  .mul(smoothstep(.12,.48,point.fwidth().length()).oneMinus()).add(1);
 const leafCover=a.x.add(a.y).add(a.z).add(a.w).mul(mask).mul(paint.a.oneMinus());
 const seasonal=mix(vec3(1),uniform(foliage),leafCover.mul(sand.max(steep).oneMinus()));
 const meadow=a.z.mul(mask).mul(paint.a.oneMinus());
 const colourShift=mix(vec3(.81,1.08,.94),vec3(1.24,1.12,.86),groundNoise(point.mul(.17)));
 const pasture=mix(vec3(1),colourShift,meadow);
 material.colorNode=tint.mul(pasture).mul(furrows).mul(seasonal).mul(mix(surface,cliff.rgb.mul(strata),steep))
  .mul(variation).mul(cloudLight(point)).mul(moisture.mul(-.31).add(1));
 material.roughnessNode=moisture.mul(-.51).add(.97);
 material.emissiveNode=reflection().mul(moisture).mul(sand.max(steep)).mul(.035);
 material.normalNode=reliefNormal(mix(relief,cliff.a.mul(.055),steep));
 return material;
}
