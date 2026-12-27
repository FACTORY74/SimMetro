import test from 'node:test';
import assert from 'node:assert/strict';
import {createLockedLook} from '../src/rendering/locked-look.js';

function session(){
 const canvas={},doc=new EventTarget();
 const input=createLockedLook(canvas,doc);
 function lock(element=canvas){
  doc.pointerLockElement=element;
  doc.dispatchEvent(new Event('pointerlockchange'));
 }
 lock();
 let view={yaw:1,pitch:.25};
 function frame(){
  view=input.frame(view.yaw,view.pitch)??view;
  return view;
 }
 return {doc,input,lock,frame};
}

test('Escape keeps the displayed pan while the browser releases the cursor',()=>{
 const {doc,input,lock,frame}=session();
 let requested=false;
 doc.exitPointerLock=()=>{requested=true;};
 input.move({movementX:40,movementY:20});
 input.move({movementX:60,movementY:30});
 const displayed=frame();
 assert.deepEqual(displayed,{yaw:.76,pitch:.13});
 input.move({movementX:-500,movementY:300});
 input.release();
 assert.ok(requested);
 input.move({movementX:600,movementY:-400});
 assert.equal(frame(),displayed);
 lock(null);
 lock();
 assert.equal(frame(),displayed);
 input.move({movementX:10,movementY:0});
 assert.equal(frame().yaw,displayed.yaw-.024);
});

test('browser-handled Escape drops pending movement even before pointerlockchange',()=>{
 const {doc,input,lock,frame}=session();
 input.move({movementX:120,movementY:900});
 const displayed=frame();
 assert.equal(displayed.pitch,-1.5);
 input.move({movementX:-800,movementY:-200});
 doc.pointerLockElement=null;
 assert.equal(frame(),displayed);
 lock(null);
 input.move({movementX:500,movementY:400});
 lock();
 assert.equal(frame(),displayed);
 input.move({movementX:200,movementY:0});
 lock(null);
 lock();
 assert.equal(frame(),displayed);
});
