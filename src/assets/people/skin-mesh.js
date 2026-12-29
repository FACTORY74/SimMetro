// Accumulates faceted, vertex-coloured, two-bone skinned triangles for one person.
import * as T from 'three';

export const colour=(hex,shade=1)=>new T.Color(hex).multiplyScalar(shade);
export const bind=bone=>[bone,1,0,0];
export const blend=(from,to,t)=>[from,1-t,to,t];
export const vertex=(x,y,z,skin)=>({p:[x,y,z],skin});

// A closed horizontal loop. Angle zero faces forwards (+Z); front and back depths differ.
export function ring(n,[x,y,z],halfWidth,front,back,skin,{square=1,wrinkle=0}={}){
 return Array.from({length:n},(_,i)=>{
  const angle=i/n*Math.PI*2,sin=Math.sin(angle),cos=Math.cos(angle);
  const shape=value=>Math.sign(value)*Math.abs(value)**square;
  // Deterministic unevenness breaks cloth into the facets of hand-cut low-poly models.
  const noise=wrinkle?1+wrinkle*Math.sin(i*12.9898+y*417.3+x*71.7):1;
  const jitter=wrinkle*halfWidth*.9*Math.sin(i*4.137+y*193.7+x*37.3);
  return vertex(x+halfWidth*shape(sin)*noise,y+jitter,z+(cos>=0?front:back)*shape(cos)*noise,
   typeof skin==='function'?skin(sin,cos):skin);
 });
}

export function createSkinMesh(){
 const position=[],tint=[],skinIndex=[],skinWeight=[];
 function triangle(a,b,c,paint){
  for(const {p,skin} of [a,b,c]){
   position.push(...p);tint.push(paint.r,paint.g,paint.b);
   skinIndex.push(skin[0],skin[2],0,0);skinWeight.push(skin[1],skin[3],0,0);
  }
 }
 const centre=loop=>vertex(...[0,1,2].map(k=>loop.reduce((sum,v)=>sum+v.p[k],0)/loop.length),loop[0].skin);
 // Joins equal-sized loops. Winding is derived from the loops, so any direction works.
 function loft(loops,paint,{start=false,end=false,endPaint}={}){
  const a=centre(loops[0]),b=centre(loops.at(-1)),axis=b.p.map((v,k)=>v-a.p[k]),first=loops[0];
  const normal=[0,0,0];
  for(let i=0;i<first.length;i++){
   const p=first[i].p,q=first[(i+1)%first.length].p;
   normal[0]+=(p[1]-q[1])*(p[2]+q[2]);normal[1]+=(p[2]-q[2])*(p[0]+q[0]);normal[2]+=(p[0]-q[0])*(p[1]+q[1]);
  }
  const flip=normal[0]*axis[0]+normal[1]*axis[1]+normal[2]*axis[2]<0;
  const face=(u,v,w,c)=>flip?triangle(u,w,v,c):triangle(u,v,w,c);
  for(let row=0;row<loops.length-1;row++){
   const low=loops[row],high=loops[row+1];
   for(let i=0;i<low.length;i++){
    // Painting by segment gives openings and panels without overlaid, clipping geometry.
    const j=(i+1)%low.length,c=typeof paint==='function'?paint(row,i):paint;
    if((i+row)%2){face(low[i],low[j],high[i],c);face(low[j],high[j],high[i],c);}
    else{face(low[i],low[j],high[j],c);face(low[i],high[j],high[i],c);}
   }
  }
  const cap=(loop,middle,c,reverse)=>{
   for(let i=0;i<loop.length;i++){
    const j=(i+1)%loop.length;
    if(reverse)face(middle,loop[j],loop[i],c);else face(middle,loop[i],loop[j],c);
   }
  };
  if(start)cap(first,a,typeof paint==='function'?paint(0):paint,true);
  if(end)cap(loops.at(-1),b,endPaint??(typeof paint==='function'?paint(loops.length-2):paint),false);
 }
 function geometry(){
  const result=new T.BufferGeometry();
  result.setAttribute('position',new T.Float32BufferAttribute(position,3));
  result.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  result.setAttribute('skinIndex',new T.Uint16BufferAttribute(skinIndex,4));
  result.setAttribute('skinWeight',new T.Float32BufferAttribute(skinWeight,4));
  result.computeVertexNormals();
  return result;
 }
 return {triangle,loft,geometry,get vertexCount(){return position.length/3;}};
}
