import {partitionFloor} from './plan-geometry.js';

export function retailFloor(g,id){
 const {bay,door,finish}=partitionFloor(g);
 let sales;
 if(id==='market'){
  sales=bay('sales',-6,3,-5,5,'Groceries');
  const stock=bay('stock',3,6,-5,-1,'Stockroom');
  const staff=bay('break',3,6,-1,2.5,'Staff');
  const wc=bay('wc',3,6,2.5,5,'WC');
  door(sales,stock,1.5);
  door(sales,staff,1.15);
  door(staff,wc,1.05,4);
  g.windows.push({level:0,side:'front',centre:2,width:1.5},
   {level:0,side:'front',centre:4.5,width:1.25,wet:true});
 }else if(id==='boutique'){
  sales=bay('sales',-6,6,-2.2,5,'Sales floor');
  for(let i=0;i<2;i++){
   const booth=bay('fitting',-6+i*2,-4+i*2,-5,-2.2,'Fitting '+(i+1));
   door(sales,booth,1.05);
  }
  const stock=bay('stock',-2,1.4,-5,-2.2,'Stockroom');
  const staff=bay('break',1.4,4,-5,-2.2,'Staff');
  const wc=bay('wc',4,6,-5,-2.2,'WC');
  door(sales,stock,1.35);
  door(sales,staff,1.1);
  door(sales,wc,1.05);
 }else{
  sales=bay('sales',-6,6,-.5,5,'Showroom');
  const gallery=bay('gallery',-1.5,6,-5,-.5,'Lighting');
  const stock=bay('stock',-6,-1.5,-5,-2.75,'Stockroom');
  const staff=bay('break',-6,-3.5,-2.75,-.5,'Staff');
  const wc=bay('wc',-3.5,-1.5,-2.75,-.5,'WC');
  door(sales,gallery,4.8);
  door(gallery,stock,1.25);
  door(sales,staff,1.1);
  door(sales,wc,1.05);
  g.windows.push({level:0,side:'right',centre:gallery.z,width:2.6});
 }
 finish();
 g.windows.push({level:0,side:'front',centre:-3.5,width:4.1});
 if(id!=='market')g.windows.push({level:0,side:'front',centre:3.5,width:4.1});
 return sales;
}

// Separate the staff entrance from the wide openings on the goods route.
// In the cross-dock layout goods enter from the back of the building.
export function warehouseFloor(g,id){
 const {bay,door,finish}=partitionFloor(g);
 const office=bay('office',-5,-1.7,3,9);
 const lobby=bay('lobby',-1.7,1.7,3,9);
 const staff=bay('break',1.7,5,3,6.6,'Staff');
 const wc=bay('wc',1.7,5,6.6,9,'WC');
 const dispatch=bay('dispatch',5,12,3,9);
 door(lobby,office);
 door(lobby,staff);
 door(lobby,wc);
 const rear=id==='cross-dock';
 const receiving=bay('receiving',-12,-5,rear?-9:3,rear?-3:9,'Goods in');
 if(id==='pallet-store'){
  const storage=bay('storage',-12,12,-9,-1,'Pallet storage');
  const staging=bay('staging',-12,-4,-1,3);
  const picking=bay('picking',-4,4,-1,3);
  const packing=bay('packing',4,12,-1,3);
  door(lobby,picking,1.8);
  door(receiving,staging,3.6);
  door(staging,storage,3.6,-8.5);
  door(storage,picking,3.4);
  door(picking,packing,2.8);
  door(packing,dispatch,3.6);
 }else if(id==='fulfilment'){
  const storage=bay('storage',-12,-5,-9,3,'Reserve');
  const picking=bay('picking',-5,5,-9,3,'Order picking');
  const packing=bay('packing',5,12,-9,3,'Pack & label');
  door(lobby,picking,1.8);
  door(receiving,storage,3.6);
  door(storage,picking,2.8,-7.2);
  door(picking,packing,2.8,-7.2);
  door(packing,dispatch,3.6);
 }else{
  const returns=bay('returns',-5,3,-9,-3);
  const storage=bay('storage',3,12,-9,-3,'Short stay');
  const sorting=bay('sorting',-12,12,-3,3,'Sorting');
  const packing=bay('packing',-12,-5,3,9,'Repack');
  door(lobby,sorting,1.8);
  door(receiving,sorting,3.6);
  door(sorting,returns,3);
  door(sorting,storage,3.4);
  door(sorting,packing,3.4);
  door(sorting,dispatch,3.6);
 }
 finish();
 for(const r of g.rooms){
  if(r.z1===-9&&r!==receiving){
   const count=Math.ceil(r.w/6);
   for(let i=0;i<count;i++)g.windows.push({level:0,side:'back',high:true,
    centre:r.x1+(i+.5)*r.w/count,width:r.w/count-1.4});
  }
  if(r.x1===-12||r.x2===12){
   const count=Math.ceil(r.d/6);
   for(let i=0;i<count;i++)g.windows.push({level:0,side:r.x1===-12?'left':'right',high:true,
    centre:r.z1+(i+.5)*r.d/count,width:r.d/count-1.4});
  }
 }
 g.windows.push({level:0,side:'front',centre:office.x,width:2.2},
  {level:0,side:'front',centre:wc.x,width:1.3,wet:true});
 if(rear)g.windows.push({level:0,side:'front',centre:-8.5,width:4.8,high:true});
 return lobby;
}
