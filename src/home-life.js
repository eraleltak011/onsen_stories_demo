export const HOME_KEY='konetsuchi.home.v1';
export const POCKET_MONEY=500;
export const OUTERWEAR=Object.freeze({ochre:'山吹色の上着',teal:'青緑の上着'});

export function createHomeLife(storage){
 let saved;
 try{saved=JSON.parse(storage?.getItem(HOME_KEY)??'null');}catch{}
 const state={coat:saved?.coat==='teal'?'teal':'ochre',claimed:saved?.claimed===true,yen:0};
 if(state.claimed)state.yen=Number.isSafeInteger(saved?.yen)&&saved.yen>=0?saved.yen:POCKET_MONEY;
 const save=()=>{try{storage?.setItem(HOME_KEY,JSON.stringify(state));}catch{}};
 return {
  get coat(){return state.coat;},get yen(){return state.yen;},get claimed(){return state.claimed;},
  changeCoat(){state.coat=state.coat==='teal'?'ochre':'teal';save();return OUTERWEAR[state.coat];},
  takePocketMoney(){
   if(state.claimed)return 0;
   state.claimed=true;state.yen=POCKET_MONEY;save();return POCKET_MONEY;
  }
 };
}
const effects=Object.freeze({wardrobe:'着替える',desk:'机の引き出しを開ける',bed:'ひと休みする'});
export function homeActionLabel(mapId,spot,life){
 if(mapId!=='home'||!spot||!Object.hasOwn(effects,spot.id))return null;
 return spot.id==='desk'&&life.claimed?'机を調べる':effects[spot.id];
}
export function useHomeSpot(mapId,spot,life,tone){
 if(!homeActionLabel(mapId,spot,life))return null;
 if(spot.id==='wardrobe')return {message:life.changeCoat()+'に着替えた。'};
 if(spot.id==='desk')return {message:life.takePocketMoney()?'机の引き出しに残していた500円を、財布に入れた。':'引き出しには、町を描きかけた地図と短い鉛筆。'};
 if(tone==='night')return {tone:'day',message:'朝。窓から畳に、細い光が差しこんできた。'};
 return {tone:'night',message:'少し横になるつもりが、起きたら窓の外はもう夜だった。'};
}
