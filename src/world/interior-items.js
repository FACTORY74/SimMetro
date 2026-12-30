// Dimensions match the existing commercial furniture generators.
import {validSofaOptions} from './sofa.js';

export const interiorItems={
 'interior-rug':['Rug',1.9,2.65,'rug'],
 'interior-bedside-table':['Bedside table',0.54,0.49,'bedside table'],
 'interior-table-lamp':['Table lamp',0.25,0.25,'lamp'],
 'interior-drawers':['Chest of drawers',1.32,0.48,'drawers'],
 'interior-coffee-table':['Coffee table',0.67,1.17,'coffee table'],
 'interior-tv-stand':['Television stand',0.5,1.5,'television stand'],
 'interior-cooker':['Cooker',0.65,0.62,'cooker'],
 'interior-monitor':['Monitor',0.91,0.22,'monitor'],
 'interior-screen':['Presentation screen',1.65,0.08,'screen'],
 'interior-ceiling-light':['Ceiling light',1.25,0.32,'ceiling light'],
 'interior-growing-bench':['Growing bench',0.86,2,'Growing bench'],
 'interior-supply':['Stock shelving',2,0.54,'supply'],
 'interior-pallet':['Loaded pallet',1.35,1.12,'pallet'],
 'interior-plant-floor':['Houseplant - floor',.48,.48,'plant'],
 'interior-plant-table':['Houseplant - table',.19,.19,'plant'],
 'interior-plant-sill':['Houseplant - windowsill',.115,.115,'plant'],
 'interior-chair':['Chair',.48,.48,'chair'],
 'interior-waste-paper-bin':['Waste paper bin',.32,.32,'waste paper bin'],
 'interior-desk':['Desk',1.35,.72,'desk'],
 'interior-table':['Table',1.5,.9,'table'],
 'interior-sofa':['Sofa',.9,2.1,'sofa'],
 'interior-shelf':['Bookshelf',.48,1.6,'shelf'],
 'interior-toilet':['Toilet',.48,.76,'toilet'],
 'interior-sink':['Sink',.66,.52,'sink'],
 'interior-prep':['Kitchen unit',2,.7,'prep'],
 'interior-counter':['Counter',2.4,.72,'counter'],
 'interior-reception':['Reception desk',2.4,.8,'reception'],
 'interior-rack':['Warehouse rack',1.2,3,'rack'],
 'interior-conveyor':['Conveyor',4,1.04,'conveyor'],
 'interior-machine':['Machine',2.35,2,'machine'],
 'interior-workbench':['Workbench',1.85,1,'bench'],
 'interior-locker':['Lockers',.6,2.5,'locker'],
 'interior-gondola':['Shop shelving',1.8,.8,'gondola'],
 'interior-chiller':['Chiller',1.8,.8,'chiller'],
 'interior-security-gates':['Shop security gates',1.44,.52,'security gates'],
 'interior-checkout':['Checkout',1.8,.9,'checkout'],
 'interior-display':['Display',1.4,.8,'display'],
 'interior-rail':['Clothes rail',1.5,.6,'rail'],
 'interior-mirror':['Mirror',.8,.1,'mirror'],
 'interior-lamp':['Lamp display',.7,.7,'lampStand'],
 'interior-bed':['Bed',2,1.48,'bed'],
 'interior-wardrobe':['Wardrobe',.7,1.2,'wardrobe'],
 'interior-bath':['Bath',.8,1.77,'bath'],
 'interior-fridge':['Fridge',.7,.71,'fridge']
};
export const isInteriorItem=kind=>Object.hasOwn(interiorItems,kind);

export function interiorItemKey(item){
 const [x,y,z]=item.keyPosition??item.boxes[0];
 return [item.level,item.type,x,y,z].join('|');
}

// Older edited living-room rugs were saved as one plain box. Recognise the
// original geometry even if the owner has renamed the object.
export function isRug(record){
 if(record?.kind==='interior-rug')return true;
 if(record?.kind!=='interior-custom'||record.interiorPieces?.length!==1)return false;
 const [,,,w,h,d,colour]=record.interiorPieces[0];
 return w===1.9&&h===.035&&d===2.65&&colour===0xb57a5d;
}
export const isHouseplant=kind=>interiorItems[kind]?.[3]==='plant';
export const defaultPotColour='#b76241';

export function validInteriorOptions(record){
 if(!validSofaOptions(record))return false;
 if(record.potSeed!==undefined&&(!isHouseplant(record.kind)||!Number.isSafeInteger(record.potSeed)))return false;
 if(record.potColour!==undefined&&(!isHouseplant(record.kind)||typeof record.potColour!=='string'||
  !/^#[0-9a-f]{6}$/i.test(record.potColour)))return false;
 if(record.removedInterior!==undefined&&(
  !['house','office','warehouse','factory','garden-shed','garage','greenhouse','industrial-hall','retail','cafe'].includes(record.kind)||
  !Array.isArray(record.removedInterior)||record.removedInterior.length>10000||
  new Set(record.removedInterior).size!==record.removedInterior.length||
  !record.removedInterior.every(id=>typeof id==='string'&&id.length>0&&id.length<=160&&
   !/[^a-zA-Z0-9 .|+\-]/.test(id))))return false;
 if(record.interiorPieces!==undefined){
  if(record.kind!=='interior-custom'||!Array.isArray(record.interiorPieces)||
   !record.interiorPieces.length||record.interiorPieces.length>2000)return false;
  for(const p of record.interiorPieces){
   if(!Array.isArray(p)||p.length!==7||!p.every(Number.isFinite)||
    p.slice(0,3).some(n=>Math.abs(n)>200)||p.slice(3,6).some(n=>n<=0||n>200)||
    !Number.isInteger(p[6])||p[6]<0||p[6]>0xffffff)return false;
  }
 }else if(record.kind==='interior-custom')return false;
 if(record.interiorLight!==undefined){
  const light=record.interiorLight;
  if(record.kind!=='interior-custom'||!light||typeof light!=='object'||Array.isArray(light)||
   !Number.isFinite(light.ceiling)||light.ceiling<=0||light.ceiling>200||
   typeof light.warm!=='boolean'||!Number.isFinite(light.offsetY)||Math.abs(light.offsetY)>200)return false;
 }
 return record.interiorElevation===undefined||(record.kind==='interior-custom'||isInteriorItem(record.kind))&&
  Number.isFinite(record.interiorElevation)&&Math.abs(record.interiorElevation)<=200;
}

// A growing bench and the pots still on it become one movable stack.
// A pot selected on its own keeps its procedural model and editor controls.
export function interiorRecords(building,rise,item,id){
 const c=Math.cos(building.yaw),s=Math.sin(building.yaw);
 const position=(x,z)=>({x:building.x+c*x+s*z,z:building.z-s*x+c*z,yaw:building.yaw});
 const floor={supportId:building.id,floorLevel:item.level};
 function plantRecord({plant,keyPosition:[x,y,z]},key,support){
  return {id:key,...plant,...position(x,z),...(support?{supportId:support}:{...floor,interiorElevation:y-.004})};
 }
 if(item.plant)return [plantRecord(item,id)];
 const captured=captureInteriorItem(item.boxes,item.level,rise);
 if(item.type==='rug')return [{id,kind:'interior-rug',seed:item.seed??building.seed,...floor,
  ...position(captured.x,captured.z),interiorElevation:captured.interiorElevation}];
 const record={id,kind:'interior-custom',name:item.type,...position(captured.x,captured.z),seed:0,
  ...floor,interiorPieces:captured.interiorPieces,interiorElevation:captured.interiorElevation,
  ...(item.light?{interiorLight:item.light}:{})};
 return [record,...(item.plants??[]).map((plant,i)=>plantRecord(plant,id+'-'+i,id))];
}

export function captureInteriorItem(boxes,level,rise){
 if(!boxes.length)throw Error('An interior item cannot be empty.');
 const minX=Math.min(...boxes.map(b=>b[0]-b[3]/2)),maxX=Math.max(...boxes.map(b=>b[0]+b[3]/2));
 const minY=Math.min(...boxes.map(b=>b[1]-b[4]/2));
 const minZ=Math.min(...boxes.map(b=>b[2]-b[5]/2)),maxZ=Math.max(...boxes.map(b=>b[2]+b[5]/2));
 const x=(minX+maxX)/2,z=(minZ+maxZ)/2;
 return {x,z,level,interiorElevation:minY-level*rise-(level?0:.004),
  interiorPieces:boxes.map(([u,y,v,w,h,d,c])=>[u-x,y-minY,v-z,w,h,d,c])};
}
