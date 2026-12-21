import test from 'node:test';
import assert from 'node:assert/strict';
import {createTerrainPatchPicker} from '../src/editor/terrain-patch-picker.js';

class Element{
 constructor(){this.children=[];this.attributes={};this.dataset={};this.listeners={};this.disabled=false;}
 append(...children){this.children.push(...children);}
 replaceChildren(...children){this.children=children;}
 setAttribute(name,value){this.attributes[name]=value;}
 addEventListener(name,listener){this.listeners[name]=listener;}
 blur(){}
 scrollBy(){}
}

test('TerrainPatch picker switches categories, starts the chosen item and clears drawing highlights',()=>{
 const previousDocument=globalThis.document,previousObserver=globalThis.MutationObserver;
 const classes=new Set(),elements={};
 globalThis.document={createElement:()=>new Element(),body:{classList:{toggle(name,on){if(on)classes.add(name);else classes.delete(name);}}}};
 globalThis.MutationObserver=class{constructor(callback){this.callback=callback;}observe(element){element.changed=this.callback;}};
 const $=id=>elements[id]??=(new Element());
 const options=(id,values)=>{$(id).options=values.map(value=>({value,text:value}));$(id).value=values[0];};
 options('road-type',['residential','distributor','unclassified','service','track','pedestrian','footway','path','steps','mapped']);
 options('airfield-kind',['runway','taxiway','apron']);
 options('patch-kind',['patch-sand','patch-gravel','patch-tarmac','patch-parking','patch-concrete','patch-loading','patch-oil']);
 $('terrain-patch-tool').value='roads';
 let picker,started;
 const controls={roads:['road-type','road-draw'],airfield:['airfield-kind','airfield-draw'],patches:['patch-kind','feature-draw']};
 try{
  picker=createTerrainPatchPicker({$,thumbnail:()=>'',setCategory(category){
   $('terrain-patch-tool').value=category;picker.setActive(true);
  },draw(category,value){
   started=[category,value];const [select,button]=controls[category];$(select).value=value;$(button).disabled=true;
  }});
  picker.setActive(true);
  assert.equal($('terrain-patch-picker').hidden,false);
  assert.ok(classes.has('terrain-patches-active'));
  assert.deepEqual($('patch-carousel').children.map(button=>button.dataset.patch),
   ['residential','distributor','unclassified','service','track','pedestrian','footway','path','steps']);
  $('patch-carousel').children[4].onclick();
  assert.deepEqual(started,['roads','track']);
  $('patch-categories').children[1].onclick();
  assert.deepEqual($('patch-carousel').children.map(button=>button.dataset.patch),['runway','taxiway','apron']);
  $('patch-carousel').children[1].onclick();
  assert.deepEqual(started,['airfield','taxiway']);
  assert.equal($('patch-carousel').children[1].attributes['aria-pressed'],'true');
  $('airfield-draw').disabled=false;$('airfield-draw').changed();
  assert.equal($('patch-carousel').children[1].attributes['aria-pressed'],'false');
  $('patch-categories').children[2].onclick();
  $('patch-carousel').children[2].onclick();
  assert.deepEqual(started,['patches','patch-tarmac']);
  assert.equal($('patch-carousel').children[2].attributes['aria-pressed'],'true');
  $('patch-carousel').children[3].onclick();
  assert.deepEqual(started,['patches','patch-parking']);
  picker.setActive(false);
  assert.equal($('terrain-patch-picker').hidden,true);
  assert.equal(classes.has('terrain-patches-active'),false);
 }finally{
  globalThis.document=previousDocument;globalThis.MutationObserver=previousObserver;
 }
});
