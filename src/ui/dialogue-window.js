// View adapter for the conversation contract; the engine owns progression.
export function mountDialogueWindow(host){
 const doc=host.ownerDocument,dialog=doc.createElement('dialog');dialog.className='game-dialogue';
 dialog.setAttribute('aria-label','会話');
 const portrait=doc.createElement('img'),speaker=doc.createElement('strong'),text=doc.createElement('p'),choices=doc.createElement('div'),close=doc.createElement('button');
 portrait.alt='';portrait.hidden=true;close.type='button';close.textContent='閉じる';
 dialog.append(portrait,speaker,text,choices,close);host.append(dialog);
 let talk=null;
 function render(){
  if(!talk||talk.done||!talk.current){dialog.close();return;}
  const scene=talk.current;speaker.textContent=scene.speaker?.name??'';text.textContent=scene.text??'';
  portrait.hidden=!scene.speaker?.portrait;if(!portrait.hidden)portrait.src=scene.speaker.portrait;else portrait.removeAttribute('src');
  choices.replaceChildren();
  const actions=scene.choices?.length?scene.choices:[{id:null,label:scene.end?'終わる':'次へ'}];
  for(const action of actions){const b=doc.createElement('button');b.type='button';b.textContent=action.label;b.disabled=!!action.disabled;
   b.addEventListener('click',()=>{if(action.id===null){if(scene.end){dialog.close();return;}talk.next();}else talk.choose(action.id);render();});choices.append(b);}
 }
 close.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{talk=null;});
 return {open(session){talk=session;render();if(talk&&!dialog.open)dialog.showModal();},close(){dialog.close();}};
}
