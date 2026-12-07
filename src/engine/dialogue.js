// Dialogue engine. Conversations are data (see src/engine/talk-scripts.js):
//
// library = {
//   speakers: { [id]: {name, portrait, greeting:[{when, text}], bye} },
//   topics:   [ {id, speaker, when, label, start, nodes:{[nodeId]: node}} ],
// }
// node = {text, speaker?, do?:[effect], choices?:[choice], next?, fail?}
// choice = {id, label, to, when?, enable?, do?:[effect]}
//
// Talking to a speaker opens with the first greeting whose `when` holds, and
// offers every topic of that speaker whose `when` holds as a choice. The UI
// only renders `current` and calls next() / choose(id): conditions, effects
// (flags, money, items) and text substitution all happen here.
//
// Conditions (`when`, `enable`): undefined is true; otherwise one of
//   {flag:name}               flag is set (true, a number, a string)
//   {flag:name, is:value}     flag equals value (absent flag reads as `missing`)
//   {flag:name, gte:n} {flag:name, lt:n}   numeric flag (absent = 0)
//   {item:id, count?:n}       holds at least n (default 1)
//   {yen:{gte:n}} {yen:{lt:n}}
//   {tone:'day'|'night'} {room:id} {season:name}   from the talk context
//   {all:[...]} {any:[...]} {not:cond}
// Effects (`do`), applied together in one gameState.batch:
//   {set:name, value?:true} {clear:name} {add:name, by?:1}
//   {give:id, count?:1} {take:id, count?:1} {earn:n} {spend:n} {buy:id}
//   add `soft:true` to ignore that effect failing (e.g. giving an item twice)
// If a non-soft effect fails, nothing changes and the node's `fail` node is
// shown instead (or the node is shown without its effects when there is none).
// Text may contain {name} (speaker), {yen} and {item:id} (count held).
import {itemById} from './items.js';
const MISSING=Symbol('missing');
const condKeys=new Set(['flag','is','gte','lt','item','count','yen','tone','room','season','all','any','not']);
export function check(cond,ctx){
 if(cond==null)return true;
 const {state}=ctx;
 if(cond.all)return cond.all.every(c=>check(c,ctx));
 if(cond.any)return cond.any.some(c=>check(c,ctx));
 if(cond.not)return !check(cond.not,ctx);
 if(cond.flag!==undefined){
  if('is' in cond)return state.flags.get(cond.flag,MISSING)===cond.is;
  if('gte' in cond||'lt' in cond){
   const v=state.flags.get(cond.flag,0);if(typeof v!=='number')return false;
   return (!('gte' in cond)||v>=cond.gte)&&(!('lt' in cond)||v<cond.lt);
  }
  return state.flags.has(cond.flag);
 }
 if(cond.item!==undefined)return state.inventory.count(cond.item)>=(cond.count??1);
 if(cond.yen!==undefined){
  const y=state.wallet.yen;
  return (!('gte' in cond.yen)||y>=cond.yen.gte)&&(!('lt' in cond.yen)||y<cond.yen.lt);
 }
 if(cond.tone!==undefined)return (ctx.tone??'day')===cond.tone;
 if(cond.room!==undefined)return ctx.room===cond.room;
 if(cond.season!==undefined)return ctx.season===cond.season;
 throw new TypeError('unknown condition '+JSON.stringify(cond));
}
function runEffect(e,state){
 if(e.set!==undefined){state.flags.set(e.set,e.value??true);return true;}
 if(e.clear!==undefined){state.flags.clear(e.clear);return true;}
 if(e.add!==undefined){
  const v=state.flags.get(e.add,0);if(typeof v!=='number')return false;
  state.flags.set(e.add,v+(e.by??1));return true;
 }
 if(e.give!==undefined)return state.inventory.add(e.give,e.count??1);
 if(e.take!==undefined)return state.inventory.remove(e.take,e.count??1);
 if(e.earn!==undefined)return state.wallet.earn(e.earn,'talk');
 if(e.spend!==undefined)return state.wallet.spend(e.spend,'talk');
 if(e.buy!==undefined)return state.purchase(e.buy).ok;
 throw new TypeError('unknown effect '+JSON.stringify(e));
}
// Applies effects as one change. Returns false (and changes nothing) when a
// non-soft effect fails.
export function apply(effects,state){
 if(!effects?.length)return true;
 return state.batch(()=>effects.every(e=>runEffect(e,state)||!!e.soft))!==false;
}
export function fill(text,{state,speaker}){
 return String(text??'').replace(/\{(name|yen|item:([a-z0-9-]+))\}/g,(m,key,id)=>{
  if(key==='name')return speaker?.name??'';
  if(key==='yen')return state.wallet.yen.toLocaleString('ja-JP');
  return String(state.inventory.count(id));
 });
}
export function startDialogue(speakerId,ctx,library){
 const who=library.speakers?.[speakerId];
 if(!who)return null;
 if(!ctx?.state)throw new TypeError('startDialogue needs ctx.state');
 const self={id:speakerId,name:who.name,portrait:who.portrait??null};
 const topics=()=>(library.topics??[]).filter(t=>t.speaker===speakerId&&check(t.when,ctx));
 let topic=null,node=null,done=false,current=null;
 function speakerOf(n){
  if(n.speaker===null||n.speaker==='narrator')return null;
  if(n.speaker&&n.speaker!==speakerId){const o=library.speakers[n.speaker];return o?{id:n.speaker,name:o.name,portrait:o.portrait??null}:null;}
  return self;
 }
 function show(n,{effects=true}={}){
  if(effects&&n.do?.length&&!apply(n.do,ctx.state)&&n.fail){
   return show(topic.nodes[n.fail]);
  }
  node=n;
  const speaker=speakerOf(n);
  const choices=(n.choices??[]).filter(c=>check(c.when,ctx)).map(c=>({id:c.id,label:fill(c.label,{state:ctx.state,speaker}),disabled:!check(c.enable,ctx)}));
  current={speaker,text:fill(n.text,{state:ctx.state,speaker}),choices,end:!choices.length&&!n.next};
  return current;
 }
 function greet(){
  topic=null;
  const line=(who.greeting??[]).find(g=>check(g.when,ctx));
  const offers=topics().map(t=>({id:t.id,label:t.label,to:'@topic'}));
  return show({text:line?.text??'',do:who.onTalk,choices:offers});
 }
 function goto(target){
  if(!target||target==='@end'){done=true;current=null;return null;}
  if(target==='@greet')return greet();
  const n=topic?.nodes?.[target];
  if(!n)throw new Error('missing node '+target+' in '+(topic?.id??speakerId));
  return show(n);
 }
 greet();
 return {
  get current(){return current;},
  get done(){return done;},
  get topic(){return topic?.id??null;},
  next(){
   if(done)return null;
   if(current?.choices.length)return current;
   return goto(node.next??'@end');
  },
  choose(id){
   if(done)return false;
   const c=current?.choices.find(x=>x.id===id&&!x.disabled);
   if(!c)return false;
   const raw=(node.choices??[]).find(x=>x.id===id);
   if(raw?.to==='@topic'){
    topic=topics().find(t=>t.id===id)??null;
    if(!topic)return false;
    goto(topic.start);return true;
   }
   if(raw?.do?.length&&!apply(raw.do,ctx.state))return false;
   goto(raw?.to??'@end');return true;
  }
 };
}
// Catches typos in script data before they reach a player (used by tests).
export function validateLibrary(library){
 const errors=[];
 const cond=(c,where)=>{
  if(c==null)return;
  if(typeof c!=='object'){errors.push(where+': condition is not an object');return;}
  for(const k of Object.keys(c))if(!condKeys.has(k))errors.push(where+': unknown condition key '+k);
  for(const sub of [...(c.all??[]),...(c.any??[]),...(c.not?[c.not]:[])])cond(sub,where);
  if(c.item!==undefined&&!itemById(c.item))errors.push(where+': unknown item '+c.item);
 };
 const effs=(list,where)=>{
  for(const e of list??[]){
   const ks=Object.keys(e).filter(k=>!['value','by','count','soft'].includes(k));
   if(ks.length!==1||!['set','clear','add','give','take','earn','spend','buy'].includes(ks[0]))errors.push(where+': bad effect '+JSON.stringify(e));
   for(const k of ['give','take','buy'])if(e[k]!==undefined&&!itemById(e[k]))errors.push(where+': unknown item '+e[k]);
  }
 };
 for(const [id,s] of Object.entries(library.speakers??{})){
  if(!s.name)errors.push('speaker '+id+': no name');
  (s.greeting??[]).forEach((g,i)=>cond(g.when,'speaker '+id+' greeting '+i));
  effs(s.onTalk,'speaker '+id+' onTalk');
 }
 const seen=new Set();
 for(const t of library.topics??[]){
  const where='topic '+t.id;
  if(seen.has(t.id+'@'+t.speaker))errors.push(where+': duplicate for '+t.speaker);seen.add(t.id+'@'+t.speaker);
  if(!library.speakers?.[t.speaker])errors.push(where+': unknown speaker '+t.speaker);
  if(!t.nodes?.[t.start])errors.push(where+': missing start node '+t.start);
  cond(t.when,where);
  for(const [nid,n] of Object.entries(t.nodes??{})){
   const at=where+'/'+nid;
   effs(n.do,at);
   for(const target of [n.next,n.fail])if(target&&!target.startsWith('@')&&!t.nodes[target])errors.push(at+': missing node '+target);
   for(const c of n.choices??[]){
    cond(c.when,at+' choice '+c.id);cond(c.enable,at+' choice '+c.id);effs(c.do,at+' choice '+c.id);
    if(c.to&&!c.to.startsWith('@')&&!t.nodes[c.to])errors.push(at+' choice '+c.id+': missing node '+c.to);
   }
  }
 }
 return errors;
}
