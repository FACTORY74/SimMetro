import test from 'node:test';
import assert from 'node:assert/strict';
import {groundDetail} from '../src/rendering/ground-detail.js';

test('ground detail supplies visible albedo and relief without a repeating tile seam',()=>{
  const {size,color,height}=groundDetail();
  assert.equal(color.length,size*size*4);assert.equal(height.length,color.length);
  const shades=[],bumps=[];
  let edge=0,inside=0;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
    const index=(y*size+x)*4;shades.push(color[index]);bumps.push(height[index]);
    if(x)inside+=Math.abs(color[index]-color[index-4]);
    else edge+=Math.abs(color[index]-color[(y*size+size-1)*4]);
  }
  assert.ok(Math.max(...shades)-Math.min(...shades)>60,'ground markings must have visible contrast');
  assert.ok(Math.max(...bumps)-Math.min(...bumps)>120,'bump relief must not be a flat texture');
  assert.ok(edge/size<inside/(size*(size-1))*1.7,'wrapping must not introduce a border stripe');
});


test('cliff rock packs colour and relief with seamless wrapping on both axes',()=>{
  const {size,rock}=groundDetail();
  assert.equal(rock.length,size*size*4);
  for(const channel of [0,3]){
    let low=255,high=0;
    for(const horizontal of [true,false]){
      let seam=0,inside=0;
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        const at=(i,j)=>rock[4*(j*size+i)+channel];
        const value=at(x,y);
        low=Math.min(low,value);high=Math.max(high,value);
        const delta=Math.abs(value-(horizontal?at((x+1)%size,y):at(x,(y+1)%size)));
        if((horizontal?x:y)===size-1)seam+=delta;
        else inside+=delta;
      }
      assert.ok(seam*(size-1)<inside*1.5);
    }
    assert.ok(high-low>100);
  }
});

test('sand has distinct grain and relief without a visible wrapping seam',()=>{
  const {size,sandColor,sandHeight}=groundDetail();
  for(const [image,minimumRange] of [[sandColor,70],[sandHeight,150]]){
    assert.equal(image.length,size*size*4);
    let low=255,high=0;
    for(const horizontal of [true,false]){
      let seam=0,inside=0;
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        const at=(i,j)=>image[4*(j*size+i)];
        const value=at(x,y);
        low=Math.min(low,value);high=Math.max(high,value);
        const delta=Math.abs(value-(horizontal?at((x+1)%size,y):at(x,(y+1)%size)));
        if((horizontal?x:y)===size-1)seam+=delta;
        else inside+=delta;
      }
      assert.ok(seam*(size-1)<inside*1.5,'sand tiles blend at both edges');
    }
    assert.ok(high-low>minimumRange,'sand texture has visible variation');
  }
});

test('sand grain varies in both directions instead of forming parallel bands',()=>{
  const {size,sandColor}=groundDetail(),lag=8;
  let across=0,along=0;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const at=(i,j)=>sandColor[4*(j*size+i)];
    const value=at(x,y);
    across+=(value-at((x+lag)%size,y))**2;
    along+=(value-at(x,(y+lag)%size))**2;
  }
  assert.ok(across/along>.85&&across/along<1.18);
});
