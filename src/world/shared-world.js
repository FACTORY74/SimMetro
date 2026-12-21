async function revisionOf(text){
 if(!globalThis.crypto?.subtle)throw Error('Web Crypto is unavailable. Open this site using HTTPS in a current browser.');
 let bytes=new TextEncoder().encode(text),digest=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
}

export async function loadSharedWorld(endpoint='./alderney-world.json'){
 let response;
 try{response=await fetch(endpoint,{cache:'no-cache'});}
 catch(error){throw Error(`Cannot load the published world: ${error.message}`);}
 if(!response.ok)throw Error(`Cannot load the published world (HTTP ${response.status}).`);
 let text=await response.text();
 let world;
 try{world=JSON.parse(text);}catch{throw Error('The published world is not valid JSON.');}
 return {world,revision:await revisionOf(text)};
}

