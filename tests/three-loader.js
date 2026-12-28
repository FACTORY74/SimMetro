import {registerHooks} from 'node:module';
// Use the same vendored Three.js modules as the browser import map.
export const hooks=registerHooks({resolve(specifier,context,next){
 const file={'three':'build/three.webgpu.js','three/webgpu':'build/three.webgpu.js','three/tsl':'build/three.tsl.js'}[specifier]
  ??(specifier.startsWith('three/addons/')?specifier.replace('three/addons/','examples/jsm/'):null);
 if(!file)return next(specifier,context);
 return {shortCircuit:true,url:new URL('../src/vendor/three-0.188.0/'+file,import.meta.url).href};
}});
