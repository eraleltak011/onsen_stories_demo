import {residentFlags,residentLines} from './resident-lines.js';
export const RESIDENT_DIALOGUE_KEY='konetsuchi.dialogue.v1';
const scenes=Object.values(residentLines).flat();
const memoryKey=(speaker,id)=>speaker+':'+id;
const pairs=x=>x&&typeof x==='object'&&!Array.isArray(x)?Object.entries(x):[];
const accepted=(key,value)=>Object.hasOwn(residentFlags,key)&&residentFlags[key].includes(value);
export function createResidentDialogue(storage){
 let saved;
 try{saved=JSON.parse(storage?.getItem(RESIDENT_DIALOGUE_KEY)||'{}');}catch{saved={};}
 const flags=Object.fromEntries(pairs(saved?.flags).filter(([k,v])=>accepted(k,v)));
 const keys=new Set(Object.entries(residentLines).flatMap(([speaker,list])=>list.map(s=>memoryKey(speaker,s.id))));
 const seen=Object.fromEntries(pairs(saved?.seen).filter(([k,v])=>keys.has(k)&&Number.isSafeInteger(v)&&v>0));
 const save=()=>{try{storage?.setItem(RESIDENT_DIALOGUE_KEY,JSON.stringify({flags,seen}));}catch{}};
 function select(context,{record=true}={}){
  const {speaker,tone,season,first,story}=context;
  const count=s=>seen[memoryKey(speaker,s.id)]??0;
  const set=(Object.hasOwn(residentLines,speaker)?residentLines[speaker]:[]).filter(({when={}})=>
   (when.tone===undefined||when.tone===tone)&&
   (when.season===undefined||when.season===season)&&
   (when.first===undefined||when.first===first)&&
   (when.story===undefined||when.story===story)&&
   pairs(when.flags).every(([k,v])=>(flags[k]??null)===v));
  const scene=set.filter(s=>!s.when?.unseen||count(s)===0)
   .sort((a,b)=>b.priority-a.priority||count(a)-count(b))[0]??null;
  if(!scene)return null;
  if(record){const id=memoryKey(speaker,scene.id);seen[id]=Math.min(1e6,count(scene)+1);save();}
  return scene;
 }
 return {
  select,
  answer(scene,id){
   if(!scenes.includes(scene))return null;
   const answer=scene.choices?.find(c=>c.id===id);
   if(!answer)return null;
   for(const [k,v] of pairs(answer.set))if(accepted(k,v))flags[k]=v;
   save();return answer.line;
  },
  flag(id){return Object.hasOwn(flags,id)?flags[id]:null;}
 };
}

// UI session is deliberately separate from saved flags and the quest sessions.
export function mountResidentDialogue(host,line,store){
 const doc=host.ownerDocument,actions=doc.createElement('div');
 actions.className='resident-dialogue-choices';actions.hidden=true;
 actions.setAttribute('role','group');actions.setAttribute('aria-label','会話の選択肢');
 host.prepend(actions);
 let context=null,scene=null,fallback=null,answered=false;
 function render(){
  if(!context)return;
  line.textContent=scene?.line??fallback();
  actions.replaceChildren();
  for(const choice of scene?.choices??[]){
   const b=doc.createElement('button');b.type='button';b.textContent=choice.label;
   b.addEventListener('click',()=>{
    const reply=store.answer(scene,choice.id);
    if(!reply)return;
    line.textContent=reply;answered=true;actions.hidden=true;actions.replaceChildren();
    const dismiss=host.closest('#cast-chat,#folk-chat')?.querySelector('#cast-close,#folk-close');
    dismiss?.focus({preventScroll:true});
   });
   actions.append(b);
  }
  actions.hidden=!actions.childElementCount;
 }
 return {
  open(next,defaultText){context=next;fallback=defaultText;answered=false;scene=store.select(next);render();},
  refresh(next){
   if(!context||answered)return;
   // A one-off greeting should not be consumed again by a display toggle.
   // The next greeting reselects; the currently open authored line stays put.
   context={...context,...next};
   if(!scene)line.textContent=fallback();
  },
  interrupt(){context=null;scene=null;actions.hidden=true;actions.replaceChildren();}
 };
}
