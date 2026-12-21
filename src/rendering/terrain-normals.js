export function smoothTileEdgeNormals(normals,tile,n,height,edges){
 const step=tile.size/n,sample=2;
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
  if(i!==0&&i!==n&&j!==0&&j!==n)continue;
  const offset=3*(j*(n+1)+i);
  if(edges){
   normals[offset]=edges[offset];normals[offset+1]=edges[offset+1];normals[offset+2]=edges[offset+2];
   continue;
  }
  const x=tile.x+i*step,z=tile.z+j*step;
  const dx=height(x-sample,z)-height(x+sample,z),dz=height(x,z-sample)-height(x,z+sample);
  const length=Math.hypot(dx,2*sample,dz);
  normals[offset]=dx/length;normals[offset+1]=2*sample/length;normals[offset+2]=dz/length;
 }
}
