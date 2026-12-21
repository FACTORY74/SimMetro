import {partitionFloor} from './plan-geometry.js';

// A shared staff entrance separates the two loading bays. Shutters stay
// closed, with wide internal openings for the route from goods in to dispatch.
export function factoryFloor(g,id){
 const {rooms,windows}=g;
 const {bay,door,finish}=partitionFloor(g);
 const receiving=bay('receiving',-11,-5,4,10,'Goods in');
 const office=bay('office',-5,-1.6,4,10);
 const lobby=bay('lobby',-1.6,1.6,4,10);
 const lockers=bay('lockers',1.6,5,4,7);
 const wc=bay('wc',1.6,5,7,10,'WC');
 const dispatch=bay('dispatch',5,11,4,10);
 door(lobby,office);
 door(lobby,lockers);
 door(lobby,wc);
 if(id==='assembly'){
  const hall=bay('assembly',-11,11,-5.5,4);
  const parts=bay('parts',-11,-4,-10,-5.5);
  const staff=bay('break',-4,2,-10,-5.5,'Canteen');
  const qc=bay('inspection',2,11,-10,-5.5);
  door(receiving,hall,3.4);
  door(lobby,hall,2);
  door(hall,dispatch,3.4);
  door(hall,parts,2.6);
  door(hall,staff);
  door(hall,qc,2.4);
 }else if(id==='machining'){
  const hall=bay('machining',-5,5,-10,4);
  const tools=bay('tooling',-11,-5,-4,4,'Tool room');
  const staff=bay('break',-11,-5,-10,-4,'Canteen');
  const qc=bay('inspection',5,11,-10,-4);
  const packing=bay('packing',5,11,-4,4);
  door(receiving,tools,3.4);
  door(tools,hall,3);
  door(lobby,hall,2);
  door(hall,staff);
  door(hall,qc,2.6);
  door(qc,packing,2.6);
  door(packing,dispatch,3.4);
 }else{
  const sorting=bay('sorting',-11,5,-3,4);
  const packing=bay('packing',-11,5,-10,-3);
  const staff=bay('break',5,11,-10,-6.5,'Canteen');
  const qc=bay('inspection',5,11,-6.5,4);
  door(receiving,sorting,3.4);
  door(lobby,sorting,2);
  door(sorting,packing,3.2,-8);
  door(packing,staff);
  door(packing,qc,2.6);
  door(qc,dispatch,3.4);
 }

 finish();
 for(const a of rooms){
  if(a.z1===-10)windows.push({level:0,side:'back',centre:a.x,width:a.w-1.6,high:a.type!=='break'});
  if(a.x1===-11||a.x2===11){
   const side=a.x1===-11?'left':'right';
   const count=Math.ceil(a.d/6);
   for(let i=0;i<count;i++)windows.push({level:0,side,centre:a.z1+(i+.5)*a.d/count,width:a.d/count-1,high:a.type!=='break'});
  }
 }
 windows.push({level:0,side:'front',centre:office.x,width:2.3},
  {level:0,side:'front',centre:wc.x,width:1.6,wet:true});
 return lobby;
}
