import {createGameState,LEGACY_LOST_KEY} from './engine/game-state.js';
import {startDialogue} from './engine/dialogue.js';
import {TALK} from './engine/talk-scripts.js';
import {ITEM,STEP_FLAG,WRONG,beats} from './engine/stories/lost-mitten.js';
export {beats};
// The old save key; it is folded into the game save once (see game-state.js).
export const LOST_KEY=LEGACY_LOST_KEY;
// 短編「青い片手袋」 for the current chat bubble. The story itself is a topic in
// the dialogue engine (src/engine/stories/lost-mitten.js); this keeps the old
// tell/answer buttons working on top of it until the dialogue window replaces them.
export function createLostStory(source,{library=TALK}={}){
 const state=source?.wallet&&source?.flags?source:createGameState({storage:source});
 const step=()=>{const v=state.flags.get(STEP_FLAG,0);return Number.isInteger(v)&&v>=0&&v<=beats.length?v:0;};
 return {
  get step(){return step();}, get beat(){return beats[step()]??null;},
  advance({room,actor,answer}={}){
   const before=step();
   const talk=startDialogue(actor,{state,room},library);
   if(!talk?.current.choices.some(c=>c.id==='lost-mitten'))return {changed:false};
   talk.choose('lost-mitten');
   if(talk.current?.choices.length&&!talk.choose(answer))return {changed:false,line:WRONG};
   const changed=step()>before;
   return {changed,line:talk.current?.text,done:changed&&step()===beats.length};
  },
  reset(){state.batch(()=>{state.flags.clear(STEP_FLAG);if(state.inventory.has(ITEM))state.inventory.remove(ITEM);});}
 };
}
