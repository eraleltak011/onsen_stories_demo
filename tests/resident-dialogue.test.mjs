import test from 'node:test';
import assert from 'node:assert/strict';
import {createResidentDialogue,RESIDENT_DIALOGUE_KEY} from '../src/resident-dialogue.js';
import {residentFlags,residentLines} from '../src/resident-lines.js';
const env=(speaker,fields={})=>({speaker,tone:'day',first:false,season:'regular',story:'open',...fields});
const shelf=(seed={})=>{
 const data=new Map(Object.entries(seed));
 return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
};
test('first greeting, special day and story scenes resolve independently of quest progress',()=>{
 const talk=createResidentDialogue(shelf());
 assert.equal(talk.select(env('keeper',{first:true})).id,'welcome');
 assert.equal(talk.select(env('keeper',{season:'yuzu'})).id,'yuzu');
 assert.equal(talk.select(env('keeper',{story:'returned'})).id,'mitten');
 assert.equal(talk.select(env('keeper',{story:'returned'})).id,'tea-question');
 assert.equal(talk.select(env('unknown')),null);
 assert.equal(talk.select(env('constructor')),null);
});
test('both tea choices persist across reload, affect another resident, and do not touch old saves',()=>{
 for(const choice of ['strong','light']){
  const data=shelf({'konetsuchi.lost-mitten.v1':'2','konetsuchi-people-met-v1':'["keeper"]'});
  const shop=createResidentDialogue(data),scene=shop.select(env('keeper'));
  assert.equal(shop.flag('tea'),null);
  assert.equal(shop.answer(scene,'no-such-option'),null);
  assert.match(shop.answer(scene,choice),choice==='strong'?/おう/:/薄め/);
  const later=createResidentDialogue(data);
  assert.equal(later.flag('tea'),choice);
  assert.equal(later.select(env('grocer')).id,'tea-'+choice);
  assert.notEqual(later.select(env('grocer')).id,'tea-'+choice);
  assert.equal(later.select(env('keeper',{tone:'night'})).id,'tea-night-'+choice);
  assert.equal(data.getItem('konetsuchi.lost-mitten.v1'),'2');
  assert.equal(data.getItem('konetsuchi-people-met-v1'),'["keeper"]');
 }
});
test('equal-priority lines rotate, and reviewing without recording does not mark a special as seen',()=>{
 const talk=createResidentDialogue(shelf());
 const peek=()=>talk.select(env('grocer',{story:'returned'}),{record:false}).id;
 assert.equal(peek(),'thanks');assert.equal(peek(),'thanks');
 assert.equal(talk.select(env('grocer',{story:'returned'})).id,'thanks');
 assert.deepEqual(Array.from({length:4},()=>talk.select(env('grocer')).id),['bread','milk','bread','milk']);
 assert.equal(talk.select(env('tama',{tone:'night'})).id,'night-lights');
});
test('unknown flags/invalid values are ignored, and external invalid data never removes existing progress',()=>{
 const d=shelf({[RESIDENT_DIALOGUE_KEY]:JSON.stringify({flags:{tea:'unknown',newFlag:'strong'},seen:{'keeper:welcome':-1}})});
 const talk=createResidentDialogue(d);
 assert.equal(talk.flag('newFlag'),null);assert.equal(talk.flag('tea'),null);
 assert.equal(talk.select(env('keeper',{first:true})).id,'welcome');
});
test('resident scripts have unique ids and choices only write declared values',()=>{
 for(const list of Object.values(residentLines)){
  assert.equal(new Set(list.map(s=>s.id)).size,list.length);
  for(const scene of list){
   assert.ok(scene.line);
   for(const c of scene.choices??[]){
    assert.ok(c.label&&c.line);
    for(const [k,v] of Object.entries(c.set??{}))assert.ok(residentFlags[k].includes(v));
   }
  }
 }
});
