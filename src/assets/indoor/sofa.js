import * as T from 'three';
import {parts} from '../buildings/building-parts.js';
import {sofaDesign,sofaSeatLength,sofaSeatSpacing,sofaSettings} from '../../world/sofa.js';

const seatPadShape=new T.Shape();
seatPadShape.moveTo(-.32,-.5);
seatPadShape.lineTo(.32,-.5);
seatPadShape.quadraticCurveTo(.5,-.5,.5,-.32);
seatPadShape.lineTo(.5,.32);
seatPadShape.quadraticCurveTo(.5,.5,.32,.5);
seatPadShape.lineTo(-.32,.5);
seatPadShape.quadraticCurveTo(-.5,.5,-.5,.32);
seatPadShape.lineTo(-.5,-.32);
seatPadShape.quadraticCurveTo(-.5,-.5,-.32,-.5);
const seatPadGeometry=new T.ExtrudeGeometry(seatPadShape,{depth:1,bevelEnabled:false,curveSegments:3});
seatPadGeometry.translate(0,0,-.5);
const seatPadMaterial=new T.MeshLambertMaterial({color:0xffffff});

export function sofa(options={}){
 const settings=sofaSettings(options),seats=settings.sofaSeats;
 const {colour,style}=sofaDesign(settings.sofaColourSeed,settings.sofaStyleSeed);
 const length=sofaSeatLength(seats),group=new T.Group(),{add,finish}=parts(group);
 const legHeight=style.legs ? 0.17 : 0.09;
 const seatLength=Math.min(seats===1?0.78:0.58,(length-2*(style.armWidth+.02)-.04*(seats-1))/seats);
 add(0,.22,0,.82,.22,length-.04,colour.upholstery);
 if(!style.legs)add(0,legHeight/2,0,.78,legHeight,length-.11,colour.feet);
 else for(const x of [-1,1])for(const z of [-1,1])
  add(x*.29,legHeight/2,z*(length/2-.14),.07,legHeight,.07,colour.feet);
 add(.34,.77,0,.16,style.backHeight+.12,length-.35,colour.upholstery);
 for(let i=0;i<seats;i++){
  const z=(i-(seats-1)/2)*sofaSeatSpacing;
  add(.235,.77,z,.1,style.backHeight,seatLength,colour.upholstery);
  if(style.tufted)for(const y of [.68,.86,1.04])add(.178,y,z,.025,.035,.035,colour.feet);
 }
 for(const sign of [-1,1]){
  add(-.005,style.armHeight/2+legHeight,sign*(length/2-style.armWidth/2),.87,style.armHeight,style.armWidth,colour.upholstery);
  if(style.legs)add(0,legHeight/2,sign*(length/2-.14),.76,legHeight,.07,colour.feet);
 }
 finish();
 const pads=new T.InstancedMesh(seatPadGeometry,seatPadMaterial,seats),pose=new T.Object3D(),tint=new T.Color();
 for(let i=0;i<seats;i++){
  pose.position.set(-.045,.44,(i-(seats-1)/2)*sofaSeatSpacing);
  pose.scale.set(.58,.12,seatLength);pose.updateMatrix();
  pads.setMatrixAt(i,pose.matrix);pads.setColorAt(i,tint.setHex(colour.cushion));
 }
 pads.name='sofa-seat-cushions';
 pads.instanceMatrix.needsUpdate=true;pads.computeBoundingSphere();group.add(pads);
 group.userData.sofa={seats,colour:colour.name,style:style.name};
 return {group,colliders:[]};
}
