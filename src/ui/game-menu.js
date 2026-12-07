import {mountDialogueWindow} from './dialogue-window.js';

export function mountGameMenu({doc,gameState,debug=false,onOpen=()=>{}}){
 const $=s=>doc.querySelector(s),opener=$('#game-menu-open'),dialog=$('#game-menu'),content=$('#game-menu-content'),title=$('#game-menu-title');
 const money=$('#game-menu-money'),inventory=$('#game-menu-inventory');
 const detailFor={people:'#people',errands:'#errand-book'};
 function refresh(){
  money.textContent=gameState.wallet.yen.toLocaleString('ja-JP')+' 円';inventory.replaceChildren();
  const list=gameState.inventory.list();
  if(!list.length){const p=doc.createElement('p');p.textContent='持ち物はまだありません。';inventory.append(p);}
  for(const {item,count} of list){const row=doc.createElement('article'),heading=doc.createElement('strong'),note=doc.createElement('p');
   heading.textContent=item.name+' × '+count;note.textContent=item.note;row.append(heading,note);inventory.append(row);}
 }
 gameState.subscribe(refresh);refresh();
 function switchPanel(name){
  for(const p of content.querySelectorAll('[data-panel]'))p.hidden=p.dataset.panel!==name;
  for(const b of dialog.querySelectorAll('[data-menu-tab]'))b.setAttribute('aria-pressed',String(b.dataset.menuTab===name));
  title.textContent=({inventory:'持ち物',wallet:'お金',settings:'設定'})[name]??'おしながき';
 }
 opener.addEventListener('click',()=>{onOpen();switchPanel('inventory');dialog.showModal();});
 $('#game-menu-close').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',e=>{
  const b=e.target.closest('[data-menu-tab]');if(!b)return;const name=b.dataset.menuTab;
  if(detailFor[name]){dialog.close();const target=$(detailFor[name]);target.open=true;target.querySelector('summary').focus({preventScroll:true});target.scrollIntoView({block:'start'});return;}
  switchPanel(name);
 });
 for(const b of dialog.querySelectorAll('[data-proxy]'))b.addEventListener('click',()=>$(b.dataset.proxy)?.click());
 const conversation=mountDialogueWindow(doc.body);
 const debugButton=$('#game-debug-open'),debugDialog=$('#game-debug');
 if(debug){
  debugButton.hidden=false;const stateText=$('#debug-state'),wallet=$('#debug-yen'),status=$('#debug-status');
  // Reparent existing controls so their listeners and state are preserved.
  const controls=$('#debug-existing');
  for(const id of ['test-card','scale-check','control-presets','townfolk-parts','overview-toggle'])controls.append($('#'+id));
  const update=()=>{stateText.value=JSON.stringify(gameState.snapshot(),null,2);wallet.value=String(gameState.wallet.yen);};
  gameState.subscribe(update);update();
  debugButton.addEventListener('click',()=>{onOpen();update();status.textContent='';debugDialog.showModal();});
  $('#game-debug-close').addEventListener('click',()=>debugDialog.close());
  $('#debug-apply').addEventListener('click',()=>{try{const value=JSON.parse(stateText.value);if(!value||Array.isArray(value)||typeof value!=='object')throw Error('JSONはオブジェクトにしてください');gameState.load(value);status.textContent='読み込みました。';}catch(e){status.textContent='読み込めません：'+e.message;}});
  $('#debug-wallet-set').addEventListener('click',()=>{const n=Number(wallet.value);if(wallet.value.trim()===''||!Number.isSafeInteger(n)||n<0||n>999999){status.textContent='0〜999999の整数を入力してください。';return;}gameState.wallet.set(n,'debug');status.textContent='所持金を設定しました。';});
  $('#debug-reset').addEventListener('click',()=>{if(!doc.defaultView.confirm('ゲーム状態を初期化しますか？'))return;gameState.reset();status.textContent='ゲーム状態を初期化しました。';});
  $('#debug-dialogue').addEventListener('click',()=>{debugDialog.close();let step=0;const scenes=[{speaker:{id:'keeper',name:'番台のおじいさん'},text:'おかえり。今日はどこへ行く？',choices:[{id:'bath',label:'お風呂へ'},{id:'town',label:'町を歩く'}],end:false},{speaker:null,text:'湯屋の向こうから、やさしい音が聞こえた。',choices:[],end:true}];conversation.open({get current(){return scenes[step];},get done(){return step>=scenes.length;},next(){step++;},choose(){step++;}});});
 }else{
  // Keep dynamic hidden state on each control; their parent stays hidden.
  const hidden=$('#debug-existing');hidden.hidden=true;
  for(const id of ['test-card','scale-check','control-presets','townfolk-parts','overview-toggle'])hidden.append($('#'+id));
 }
 return {refresh,conversation};
}
