// The game's conversations, as data for src/engine/dialogue.js.
// Speakers come from the cast (one per room); their greeting is the seasonal
// line, else the night line at night, else the day line. Talking to someone
// sets met.<id>. Topics (stories, errands, shops) are listed below.
import {cast} from '../cast.js';
import {winterLine} from '../yuzu-season.js';
import {topics as lostMitten} from './stories/lost-mitten.js';
function speaker(who){
 const greeting=[];
 const winter=winterLine(true,who.id);
 if(winter)greeting.push({when:{season:'yuzu'},text:winter});
 if(who.nightLine)greeting.push({when:{tone:'night'},text:who.nightLine});
 greeting.push({text:who.line});
 return {name:who.name,portrait:who.art,greeting,onTalk:[{set:'met.'+who.id}]};
}
export const TALK=Object.freeze({
 speakers:Object.freeze(Object.fromEntries(Object.values(cast).map(who=>[who.id,speaker(who)]))),
 topics:Object.freeze([...lostMitten])
});
