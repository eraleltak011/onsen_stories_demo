import test from 'node:test';
import assert from 'node:assert/strict';
import {mountDialogueWindow} from '../src/ui/dialogue-window.js';
function element(tag){return {tag,children:[],listeners:{},hidden:false,open:false,append(...nodes){this.children.push(...nodes);},replaceChildren(){this.children=[];},setAttribute(){},removeAttribute(){},addEventListener(type,fn){this.listeners[type]=fn;},showModal(){this.open=true;},close(){this.open=false;this.listeners.close?.();},click(){this.listeners.click?.();}};}
const host={ownerDocument:{createElement:element},append(node){this.dialog=node;}};
test('dialogue displays speaker and choices, follows the engine, and closes on end',()=>{
 const ui=mountDialogueWindow(host);let step=0,selected;
 const scenes=[{speaker:{name:'番台'},text:'こんにちは',choices:[{id:'yes',label:'はい'},{id:'no',label:'いいえ',disabled:true}]},{speaker:null,text:'湯気が立つ。',choices:[],end:true}];
 ui.open({get current(){return scenes[step];},get done(){return step>=scenes.length;},choose(id){selected=id;step++;},next(){step++;}});
 const [portrait,speaker,text,choices]=host.dialog.children;
 assert(host.dialog.open);assert.equal(speaker.textContent,'番台');assert.equal(text.textContent,'こんにちは');assert(portrait.hidden);assert(choices.children[1].disabled);
 choices.children[0].click();assert.equal(selected,'yes');assert.equal(speaker.textContent,'');assert.equal(text.textContent,'湯気が立つ。');
 choices.children[0].click();assert.equal(host.dialog.open,false);
});
test('an already finished conversation does not open',()=>{
 const ui=mountDialogueWindow(host);ui.open({done:true,current:null});assert.equal(host.dialog.open,false);
});
