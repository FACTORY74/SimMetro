import * as T from 'three';
import {parts} from './building-parts.js';

const steel=0x485055,dark=0x262c2f;

// Keep the slats at full pitch as the curtain rolls into the lintel.
// Only the leading slat needs to extend into the enclosed head box.
export function rollerShutter(leaf,width,height,paint){
 const panel=parts(leaf),count=Math.ceil(height/.115),pitch=height/count;
 panel.add(0,height/2,0,width-.012,height,.05,steel);
 panel.add(0,.045,0,width-.008,.09,.095,dark);
 panel.add(0,.052,.059,.3,.032,.035,steel);
 for(let i=0;i<count;i++)panel.add(0,(i+.5)*pitch,0,width-.018,pitch-.006,.076,paint);
 panel.finish();
 const mesh=leaf.children[0],matrix=new T.Matrix4();
 // Cache bounds for the full curtain before changing its instance count.
 mesh.computeBoundingSphere();
 return fraction=>{
  leaf.visible=fraction<1;
  leaf.position.y=height*fraction;
  const remaining=height-leaf.position.y;
  mesh.count=remaining>0?3+Math.ceil(remaining/pitch):0;
  if(!mesh.count)return;
  // Start the backing inside the bottom rail so their undersides never coincide.
  const inset=Math.min(.02,remaining/2);
  matrix.makeScale(width-.012,remaining-inset,.05).setPosition(0,(remaining+inset)/2,0);
  mesh.setMatrixAt(0,matrix);
  mesh.instanceMatrix.needsUpdate=true;
 };
}
