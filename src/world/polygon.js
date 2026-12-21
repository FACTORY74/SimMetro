function cross(a,b,c){return (b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);}
function properCross(a,b,c,d){let p=cross(a,b,c),q=cross(a,b,d),r=cross(c,d,a),s=cross(c,d,b);return p*q< -1e-8&&r*s< -1e-8;}
function onEdge(p,a,b){return Math.abs(cross(a,b,p))<1e-7&&p.x>=Math.min(a.x,b.x)-1e-7&&p.x<=Math.max(a.x,b.x)+1e-7&&p.z>=Math.min(a.z,b.z)-1e-7&&p.z<=Math.max(a.z,b.z)+1e-7;}
export function validPolygon(p,limit=4096){
 if(!Array.isArray(p)||p.length<3||p.length>1000||!p.every(a=>a&&Number.isFinite(a.x)&&Number.isFinite(a.z)&&Math.abs(a.x)<=limit&&Math.abs(a.z)<=limit))return false;
 let area=0;
 for(let i=0;i<p.length;i++){
  let a=p[i],b=p[(i+1)%p.length];area+=a.x*b.z-b.x*a.z;if(Math.hypot(a.x-b.x,a.z-b.z)<.1)return false;
  for(let j=i+1;j<p.length;j++)if(j!==i+1&&!(i===0&&j===p.length-1)){
   const c=p[j],d=p[(j+1)%p.length];
   if(properCross(a,b,c,d)||onEdge(a,c,d)||onEdge(b,c,d)||onEdge(c,a,b)||onEdge(d,a,b))return false;
  }
 }
 return Math.abs(area)>1;
}
