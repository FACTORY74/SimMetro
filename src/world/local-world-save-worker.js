self.onmessage=async({data:{endpoint,options}})=>{
 try{
  const response=await fetch(endpoint,options);
  self.postMessage({ok:response.ok,status:response.status,body:await response.text()});
 }catch(error){
  self.postMessage({error:error.message});
 }
};
