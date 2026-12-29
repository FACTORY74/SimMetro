import {person} from '../assets/people/person.js';
import {createGait} from '../world/player-gait.js';
import {driverPose} from '../world/driver-pose.js';

export const TRAFFIC_DRIVER_RADIUS=120;

export function createTrafficDriver(seed){
 const look={height:1.75,gender:seed%2?'female':'male'};
 const {group,character}=person(look,seed),gait=createGait(look);
 group.name='traffic-driver';
 group.visible=false;
 return {
  group,
  sit(driver){
   const seat=driver.seat.clone();
   seat.y-=driver.trafficSeatDrop??0;
   const {root,pose}=driverPose(gait,{seat,steering:driver.steering,rimRadius:driver.rimRadius},.48);
   group.position.copy(root);
   character.applyPose(pose);
  }
 };
}

export function updateTrafficDriver(model,occupied,request){
 if(occupied&&!model.trafficDriver){
  const driver=request();
  if(!driver)return;
  model.trafficDriver=driver;
  model.group.add(driver.group);
 }
 const driver=model.trafficDriver;
 if(!driver||driver.group.visible===occupied)return;
 model.driver.setOccupied(occupied);
 driver.group.visible=occupied;
 if(occupied)driver.sit(model.driver);
}
