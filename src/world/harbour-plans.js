// Distances in metres. u increases to starboard, v towards the bow.
function cruiser(length,beam,draft){
 const half=length/2,b=beam/2,c=b-.72,aft=3.8-half,front=length*.235;
 const stair=b-.92,helm=front-1.65;
 const sections=[[-half,b*.83],[1-half,b*.95],[2-half,b], [half*.36,b],
  [half*.55,b*.94],[half*.73,b*.76],[half*.88,b*.48],[half*.97,b*.19],[half,.055]];
 const furniture=[];
 function add(type,u,v,w,d,level='cabin'){
  furniture.push({type,u,v,w,d,level});
 }
 add('sofa',-b+.58,1.97-half,.75,2.42,'aft');
 add('sunpad',0,front+1.6,2,2.1,'aft');
 for(const side of [-1,1]){
  add('sofa',side*(c-.49),aft+2.1,.77,3.2);
  add('sofa',side*(c-.4),aft+2.45,.73,2.8,'upper');
 }
 add('table',-.66,aft+2.1,.6,1.25);
 add('counter',c-.45,aft+5,.68,1.95);
 add('counter',-c+.45,aft+5,.68,1.95);
 add('berth',-c+1,front-1.36,1.72,2.2);
 if(length===24){
  add('sofa',-c+.5,aft+7.95,.8,2.65);
  add('table',-c+1.5,aft+7.95,.8,1.8);
  add('counter',c-.48,aft+8,.72,2.8);
  add('sofa',-c+.42,aft+6.35,.75,3,'upper');
  add('counter',c-.48,aft+6.35,.72,2.8,'upper');
 }
 add('console',.52,helm+.84,1.42,.63,'upper');
 for(const u of [.52,-.74])add('chair',u,helm,.61,.66,'upper');
 return {name:'Harbour '+length,length,beam,draft,sections,furniture,c,aft,front,stair,helm,
  stern:{u:0,v:.54-half,h:1.15},bridge:{u:0,v:helm-.8,h:3.32}};
}
export const harbourPlans={
 harbour12:{name:'Harbour 12',length:12,beam:4.1,draft:.82},
 harbour18:cruiser(18,5.35,1.06),
 harbour24:cruiser(24,6.45,1.32)
};

export function halfBeam(plan,v){
 const s=plan.sections;
 for(let i=1;i<s.length;i++){
  const [a,x]=s[i-1],[b,y]=s[i];
  if(v<=b)return x+(y-x)*(v-a)/(b-a);
 }
 return 0;
}

export function cruiserFloor({u,v,h},plan){
 const {c,stair,aft,front,furniture,length}=plan,a=Math.abs(u);
 const onStairs=Math.abs(u-stair)<.37;
 if(v<.21-length/2||a>halfBeam(plan,v)-.19)return null;
 if(onStairs&&v>=aft-2.68&&v<aft)return 1.15+2.17*(v-aft+2.68)/2.68;
 const upper=h>3;
 if(upper){
  if(v<aft+(onStairs?0:.2)||v>front-.18||a>c-.08&&!(onStairs&&v<aft+1))return null;
 }else{
  if(v<aft&&v>=aft-2.68&&Math.abs(u-stair)<.62)return null;
  if(v>=aft-.16&&v<=front+.16){
   if(Math.abs(a-c)<.19||v>=front-.16&&a<c)return null;
   if(v<aft+.16&&a<c&&a>.48)return null;
  }
 }
 for(const item of furniture){
  if((item.level==='upper')!==upper)continue;
  if(Math.abs(item.u-u)<item.w/2+.14&&Math.abs(item.v-v)<item.d/2+.14)return null;
 }
 return upper?3.32:v>aft&&v<front&&a<c?1.19:1.15;
}
