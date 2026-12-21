export function transformFromKeys(record,keys,dt,yaw){
 let forward=Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown'));
 let side=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'));
 let turn=Number(keys.has('BracketRight'))-Number(keys.has('BracketLeft'));
 if(!forward&&!side&&!turn)return null;
 let length=Math.hypot(forward,side)||1,speed=(keys.has('ShiftLeft')||keys.has('ShiftRight')?8:2)*dt;
 return {...record,x:record.x+(side*Math.cos(yaw)-forward*Math.sin(yaw))*speed/length,z:record.z+(-side*Math.sin(yaw)-forward*Math.cos(yaw))*speed/length,yaw:record.yaw+turn*Math.PI/2*dt};
}
