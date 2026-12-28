import {rippleMetres,rippleValue,waterSurfaceHeight} from './water-motion.js';

export function waterMaps(n=256){
 const ripples=new Uint8Array(n*n*4),normals=new Uint8Array(n*n*4),tau=2*Math.PI;
 // One border sample on each side permits centred differences at the seam.
 const stride=n+2,heights=new Float64Array(stride*stride);
 for(let j=-1;j<=n;j++)for(let i=-1;i<=n;i++)
  heights[(j+1)*stride+i+1]=waterSurfaceHeight(i/n,j/n);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const k=(j+1)*stride+i+1,offset=(j*n+i)*4;
  const value=rippleValue(i*tau/n,j*tau/n);
  ripples.set([value,value,value,255],offset);
  const x=(heights[k-1]-heights[k+1])*n/(2*rippleMetres);
  const y=(heights[k-stride]-heights[k+stride])*n/(2*rippleMetres);
  const length=Math.hypot(x,y,1);
  normals.set([Math.round((x/length*.5+.5)*255),Math.round((y/length*.5+.5)*255),
   Math.round((1/length*.5+.5)*255),Math.round(128+heights[k]*700)],offset);
 }
 return {n,ripples,normals};
}

export async function loadTextureMaps(){
 let worker,timer;
 try{
  worker=new Worker(new URL('../streaming/texture-worker.js',import.meta.url),{type:'module'});
  return await new Promise((resolve,reject)=>{
   worker.onmessage=({data})=>resolve(data);
   worker.onerror=worker.onmessageerror=reject;
   timer=setTimeout(reject,5000);
  });
 }catch{
  return {water:waterMaps(),interiors:{}};
 }finally{
  clearTimeout(timer);
  worker?.terminate();
 }
}
