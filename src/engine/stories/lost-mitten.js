// 短編「青い片手袋」. Progress lives in the flag story.lost-mitten.step (0–3);
// the mitten itself is the key item blue-mitten while it is being carried.
export const STEP_FLAG='story.lost-mitten.step';
export const ITEM='blue-mitten';
export const beats=Object.freeze([
 {id:'take',actor:'keeper',room:'entry',name:'番台で忘れものを預かる',button:'青い手袋を預かる',hint:'銭湯内 → 玄関・番台。番台さんに声をかけよう。',line:'「休憩所に片方だけ落ちてた。親指だけ黄色い糸で繕ってある。県道の三浦さん、見覚えがあるかもしれん」'},
 {id:'trace',actor:'grocer',room:'market',name:'スーパーの三浦さんに聞く',button:'青い手袋について聞く',hint:'番台から県道へ出て、緑のひさしのミニスーパーへ。',line:'「黄色い糸なら、駅員の青木さんよ。さっき丸パンを買ったとき、片方だけ手袋してた。湯屋前のバスで中央駅に行けるよ」'},
 {id:'return',actor:'stationer',room:'station',name:'中央駅の青木さんに届ける',button:'手袋を届ける',hint:'県道の湯屋前バス停で時刻表を開いて乗車。車内の降り口から中央駅へ。',line:'「母が編んだ手袋です。親指だけ黄色で直してくれて……ああ、これで自転車に乗って帰れます。ありがとう」'}
]);
export const QUESTION='「青い手袋ですか。見せてもらえるかな。親指のところ、何色の糸で繕ってあった？」';
export const WRONG='「その色じゃないですね。親指、何色だったか覚えていますか？」';
export const ANSWERS=Object.freeze([{id:'yellow',label:'黄色'},{id:'white',label:'白'}]);
// Step i is offered by its actor, in its room, while the story is on step i
// (a missing flag is step 0).
const onStep=i=>i===0?{any:[{not:{flag:STEP_FLAG}},{flag:STEP_FLAG,is:0}]}:{flag:STEP_FLAG,is:i};
const at=(i,extra)=>({id:'lost-mitten',speaker:beats[i].actor,label:beats[i].button,when:{all:[{room:beats[i].room},onStep(i)]},...extra});
const answers=ANSWERS.map(a=>({id:a.id,label:a.label,to:a.id==='yellow'?'thanks':'wrong'}));
export const topics=Object.freeze([
 at(0,{start:'take',nodes:{take:{text:beats[0].line,do:[{set:STEP_FLAG,value:1},{give:ITEM,soft:true}]}}}),
 at(1,{start:'trace',nodes:{trace:{text:beats[1].line,do:[{set:STEP_FLAG,value:2}]}}}),
 at(2,{start:'ask',nodes:{
  ask:{text:QUESTION,choices:answers},
  wrong:{text:WRONG,choices:answers},
  thanks:{text:beats[2].line,do:[{set:STEP_FLAG,value:3},{take:ITEM,soft:true}]}
 }})
]);
