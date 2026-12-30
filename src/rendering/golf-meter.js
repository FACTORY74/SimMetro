import {shotPower} from '../world/golf.js';
import {golfForecast} from '../world/golf-play.js';

export function createGolfMeter($,game,ground,surfaceAt){
 const panel=$('golf-meter'),bar=$('golf-power'),value=$('golf-percent'),mode=$('golf-mode'),distance=$('golf-distance');
 let forecast,source,direction,estimate,nextUpdate=0,result,expiry=0;
 return function update(now,yaw,playing,wind){
  const {charge,swing,last}=game;
  const shot=charge??(swing&&!swing.hit?swing:last);
  if(!playing||!shot||shot.finished&&shot.chip&&shot.carry===undefined){
   panel.hidden=true;source=null;return;
  }
  const {chip,entity}=shot,power=charge?shotPower(now-charge.now):shot.power;
  const complete=shot===last&&(chip?last.carry!==undefined:last.finished);
  if(complete&&result!==shot){result=shot;expiry=now+3500;}
  if(complete&&now>expiry){panel.hidden=true;return;}
  panel.hidden=false;
  const percent=Math.floor(power*100);
  bar.value=percent;value.textContent=percent+'%';
  mode.textContent=chip?'Lofted shot':'Putt';
  let metres,label;
  if(complete){
   const end=last.trail.at(-1);
   metres=chip?last.carry:Math.hypot(end.x-last.start.x,end.z-last.start.z);
   label=chip?'Actual carry':'Roll distance';
  }else{
   const aim=charge?yaw:shot.yaw;
   const start=charge?entity.renderPosition:shot.start;
   if(source!==start||now>=nextUpdate){
    if(source!==start||direction!==aim){
     forecast=golfForecast(start,aim,ground,surfaceAt);
     direction=aim;source=start;
    }
    estimate=forecast(chip,power,wind);
    nextUpdate=charge?now+40:Infinity;
   }
   metres=estimate;
   label=chip?'Est. carry':'Est. level roll';
  }
  distance.textContent=label+'  '+(metres===null?'--':metres.toFixed(1)+' m');
 };
}
