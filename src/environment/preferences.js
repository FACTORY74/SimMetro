export function bindEnvironmentPreferences({weather,automaticTime,time,status},environment,scope,getStorage=()=>localStorage){
 const key='simmetro-environment-v1:'+scope;
 const choices=new Set([...weather.options].map(option=>option.value));
 function valid(value){
  return value&&choices.has(value.weather)&&typeof value.automaticTime==='boolean'&&
   Number.isFinite(value.time)&&value.time>=0&&value.time<=23.9;
 }
 function save(){
  const value={weather:weather.value,automaticTime:automaticTime.checked,time:Number(time.value)};
  try{
   if(!valid(value))throw Error('Invalid environment settings.');
   getStorage().setItem(key,JSON.stringify(value));
   status.textContent='';
  }catch(error){status.textContent=`Could not save environment settings: ${error.message}`;}
 }
 try{
  const raw=getStorage().getItem(key);
  if(raw!==null){
   const value=JSON.parse(raw);
   if(!valid(value))throw Error('Invalid saved environment settings.');
   weather.value=value.weather;automaticTime.checked=value.automaticTime;time.value=String(value.time);
   environment.setWeather(value.weather);environment.setTime(value.time);environment.setAutomaticTime(value.automaticTime);
  }
 }catch(error){status.textContent=`Could not restore environment settings: ${error.message}`;}
 weather.onchange=()=>{environment.setWeather(weather.value);save();};
 automaticTime.onchange=()=>{environment.setAutomaticTime(automaticTime.checked);save();};
 time.oninput=()=>{
  environment.setTime(Number(time.value));automaticTime.checked=false;environment.setAutomaticTime(false);
 };
 time.onchange=save;
}
