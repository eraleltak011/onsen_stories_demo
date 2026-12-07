import assert from 'node:assert/strict';
import test from 'node:test';
import {apply,check,fill,startDialogue,validateLibrary} from '../src/engine/dialogue.js';
import {createGameState,LEGACY_LOST_KEY,SAVE_KEY} from '../src/engine/game-state.js';
import {TALK} from '../src/engine/talk-scripts.js';
import {createLostStory} from '../src/lost-and-found.js';
import {cast} from '../src/cast.js';
const storage=(seed={})=>{const m=new Map(Object.entries(seed));return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),raw:m};};
// A small shop to exercise every part of the engine.
const LIB={
 speakers:{
  shop:{name:'しずさん',greeting:[{when:{tone:'night'},text:'もう閉めるよ。'},{text:'いらっしゃい。財布に{yen}円ね。'}],onTalk:[{set:'met.shop'}]},
  other:{name:'客',greeting:[{text:'…'}]}
 },
 topics:[
  {id:'milk',speaker:'shop',label:'牛乳をください',when:{not:{flag:'shop.closed'}},start:'offer',nodes:{
   offer:{text:'一本150円。',choices:[
    {id:'buy',label:'買う',to:'paid',enable:{yen:{gte:150}},do:[{buy:'milk'}]},
    {id:'beg',label:'まけて',to:'gift',when:{flag:'met.shop'}},
    {id:'back',label:'ほかの話',to:'@greet'},
    {id:'no',label:'やめる',to:'@end'}
   ]},
   paid:{text:'まいど。牛乳は{item:milk}本。',next:'aside'},
   aside:{text:'（瓶が冷たい）',speaker:'narrator'},
   gift:{text:'じゃあ、おまけ。',do:[{give:'milk'},{spend:999}],fail:'nope'},
   nope:{text:'やっぱりだめ。',speaker:'other'}
  }}
 ]
};
test('conditions read flags, items, money and the talk context',()=>{
 const state=createGameState(),ctx={state,room:'shop',tone:'night',season:'yuzu'};
 state.flags.set('step',2);state.flags.set('name','a');state.inventory.add('milk',2);state.wallet.earn(100);
 const yes=[undefined,{flag:'step'},{flag:'step',is:2},{flag:'step',gte:2},{flag:'step',lt:3},{not:{flag:'nope'}},{flag:'nope',lt:1},
  {item:'milk'},{item:'milk',count:2},{yen:{gte:100}},{yen:{lt:101}},{tone:'night'},{room:'shop'},{season:'yuzu'},
  {all:[{flag:'name',is:'a'},{not:{flag:'nope'}}]},{any:[{flag:'nope'},{item:'milk'}]}];
 const no=[{flag:'nope'},{flag:'nope',is:undefined},{flag:'step',is:'2'},{flag:'name',gte:0},{item:'milk',count:3},{item:'bread'},{yen:{gte:101}},{tone:'day'},{room:'bath'},{all:[{flag:'step'},{flag:'nope'}]}];
 for(const c of yes)assert.equal(check(c,ctx),true,JSON.stringify(c));
 for(const c of no)assert.equal(check(c,ctx),false,JSON.stringify(c));
 assert.equal(check({tone:'day'},{state}),true,'tone defaults to day');
 assert.throws(()=>check({flg:'x'},ctx),TypeError);
});
test('effects run together; one failure undoes all of them',()=>{
 const state=createGameState();
 assert.equal(apply([{set:'a'},{earn:50},{give:'bread'},{add:'count'},{add:'count',by:2}],state),true);
 assert.deepEqual(state.snapshot(),{version:1,yen:50,items:{bread:1},flags:{a:true,count:3}});
 assert.equal(apply([{set:'b'},{spend:999}],state),false);
 assert.equal(state.flags.has('b'),false);
 assert.equal(apply([{set:'c'},{take:'milk',soft:true}],state),true,'soft effect may fail');
 assert.equal(apply([{clear:'a'},{take:'bread'}],state),true);assert.equal(state.flags.has('a'),false);
});
test('text fills {name}, {yen} and {item:id}',()=>{
 const state=createGameState();state.wallet.earn(1200);state.inventory.add('milk',3);
 assert.equal(fill('{name}：{yen}円、牛乳{item:milk}本、{other}',{state,speaker:{name:'しず'}}),'しず：1,200円、牛乳3本、{other}');
});
test('a conversation: greeting, topic menu, a purchase, pages, back to the menu',()=>{
 const state=createGameState();state.wallet.earn(200);
 const t=startDialogue('shop',{state},LIB);
 assert.deepEqual(t.current,{speaker:{id:'shop',name:'しずさん',portrait:null},text:'いらっしゃい。財布に200円ね。',choices:[{id:'milk',label:'牛乳をください',disabled:false}],end:false});
 assert.equal(state.flags.has('met.shop'),true,'talking sets met');
 assert.equal(t.choose('nope'),false);
 assert.equal(t.choose('milk'),true);assert.equal(t.topic,'milk');
 assert.deepEqual(t.current.choices.map(c=>[c.id,c.disabled]),[['buy',false],['beg',false],['back',false],['no',false]]);
 assert.equal(t.choose('buy'),true);
 assert.equal(t.current.text,'まいど。牛乳は1本。');assert.equal(t.current.end,false);
 assert.equal(state.wallet.yen,50);
 t.next();assert.deepEqual([t.current.speaker,t.current.end],[null,true],'narration page, last one');
 t.next();assert.equal(t.done,true);assert.equal(t.current,null);assert.equal(t.next(),null);
 const again=startDialogue('shop',{state},LIB);again.choose('milk');
 assert.equal(again.current.choices.find(c=>c.id==='buy').disabled,true,'50 yen is not enough');
 assert.equal(again.choose('buy'),false,'a disabled choice cannot be chosen');
 again.choose('back');assert.equal(again.topic,null);assert.equal(again.current.text,'いらっしゃい。財布に50円ね。');
});
test('a failing node shows its fail node and changes nothing; night greeting; unknown speaker',()=>{
 const state=createGameState();
 const t=startDialogue('shop',{state,tone:'night'},LIB);
 assert.equal(t.current.text,'もう閉めるよ。');
 t.choose('milk');t.choose('beg');
 assert.equal(t.current.text,'やっぱりだめ。');assert.equal(t.current.speaker.name,'客');
 assert.equal(state.inventory.count('milk'),0);
 state.flags.set('shop.closed');
 assert.deepEqual(startDialogue('shop',{state},LIB).current.choices,[],'topic hidden by its condition');
 assert.equal(startDialogue('ghost',{state},LIB),null);
 assert.throws(()=>startDialogue('shop',{},LIB),TypeError);
});
test('the validator catches broken scripts; the game scripts are clean',()=>{
 assert.deepEqual(validateLibrary(TALK),[]);
 assert.deepEqual(validateLibrary(LIB),[]);
 const bad={speakers:{a:{name:'A'}},topics:[{id:'t',speaker:'b',start:'x',when:{flg:1},nodes:{s:{next:'gone',do:[{give:'ghost'}],choices:[{id:'c',to:'void',when:{item:'nope'}}]}}}]};
 const errors=validateLibrary(bad).join('\n');
 for(const part of ['unknown speaker b','missing start node x','unknown condition key flg','missing node gone','unknown item ghost','missing node void','unknown item nope'])assert.match(errors,new RegExp(part));
});
test('every cast member greets by day and by night, and the yuzu season line wins',()=>{
 const state=createGameState();
 for(const who of Object.values(cast)){
  assert.equal(startDialogue(who.id,{state,tone:'day'},TALK).current.text,who.line,who.id);
  if(who.nightLine)assert.equal(startDialogue(who.id,{state,tone:'night'},TALK).current.text,who.nightLine,who.id);
  assert.equal(state.flags.has('met.'+who.id),true);
 }
 const keeper=startDialogue('keeper',{state,season:'yuzu'},TALK).current.text;
 assert.notEqual(keeper,cast.entry.line,'seasonal line');
});
test('青い片手袋: the whole story through the engine, with the mitten carried',()=>{
 const state=createGameState(),talk=(who,room)=>startDialogue(who,{state,room},TALK);
 assert.deepEqual(talk('stationer','station').current.choices,[],'out of order: nothing to say yet');
 assert.deepEqual(talk('keeper','market').current.choices,[],'wrong room');
 let t=talk('keeper','entry');t.choose('lost-mitten');
 assert.equal(state.flags.get('story.lost-mitten.step'),1);assert.equal(state.inventory.has('blue-mitten'),true);
 assert.deepEqual(talk('keeper','entry').current.choices,[],'only once');
 t=talk('grocer','market');t.choose('lost-mitten');assert.equal(state.flags.get('story.lost-mitten.step'),2);
 t=talk('stationer','station');t.choose('lost-mitten');
 assert.deepEqual(t.current.choices.map(c=>c.id),['yellow','white']);
 t.choose('white');assert.match(t.current.text,/その色じゃない/);assert.equal(state.flags.get('story.lost-mitten.step'),2);
 t.choose('yellow');assert.match(t.current.text,/ありがとう/);assert.equal(t.current.end,true);
 assert.equal(state.flags.get('story.lost-mitten.step'),3);assert.equal(state.inventory.has('blue-mitten'),false,'handed back');
});
test('the chat-bubble wrapper keeps its old behaviour on top of the engine',()=>{
 const state=createGameState(),lost=createLostStory(state);
 assert.deepEqual(lost.advance({room:'station',actor:'stationer',answer:'yellow'}),{changed:false});
 assert.equal(lost.advance({room:'entry',actor:'keeper'}).changed,true);
 assert.equal(lost.advance({room:'market',actor:'grocer'}).changed,true);
 assert.deepEqual(lost.advance({room:'station',actor:'stationer'}),{changed:false,line:'「その色じゃないですね。親指、何色だったか覚えていますか？」'});
 assert.equal(lost.advance({room:'station',actor:'stationer',answer:'white'}).changed,false);
 const done=lost.advance({room:'station',actor:'stationer',answer:'yellow'});
 assert.equal(done.done,true);assert.match(done.line,/ありがとう/);
 assert.equal(lost.beat,null);
 lost.advance({room:'entry',actor:'keeper'});lost.reset();
 assert.equal(lost.step,0);assert.equal(state.inventory.has('blue-mitten'),false,'reset puts the mitten back');
});
test('old 青い片手袋 progress is folded in, even into an existing game save',()=>{
 const fresh=createGameState({storage:storage({[LEGACY_LOST_KEY]:'2'})});
 assert.equal(fresh.flags.get('story.lost-mitten.step'),2);assert.equal(fresh.inventory.has('blue-mitten'),true);
 const db=storage({[SAVE_KEY]:JSON.stringify({yen:300,flags:{'home.coat':'teal'}}),[LEGACY_LOST_KEY]:'3'});
 const s=createGameState({storage:db});
 assert.equal(s.flags.get('story.lost-mitten.step'),3);assert.equal(s.inventory.has('blue-mitten'),false,'finished: no mitten');
 assert.equal(s.wallet.yen,300);
 assert.equal(JSON.parse(db.raw.get(SAVE_KEY)).flags['story.lost-mitten.step'],3,'saved right away');
 s.flags.set('story.lost-mitten.step',0);
 assert.equal(createGameState({storage:db}).flags.get('story.lost-mitten.step'),0,'never folded twice');
 assert.equal(createGameState({storage:storage({[LEGACY_LOST_KEY]:'0'})}).flags.has('story.lost-mitten.step'),false);
});
