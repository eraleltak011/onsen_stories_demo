// Add a scene here without changing movement, quests or the dialogue UI.
// Highest-priority matching tier wins; scenes at the same tier take turns.
export const residentFlags={tea:['strong','light']};
export const residentLines={
 keeper:[
  {id:'welcome',priority:60,when:{first:true},line:'初めてなら、脱いだ靴の向きだけそろえとけ。帰るとき、自分が楽だからな。'},
  {id:'yuzu',priority:45,when:{season:'yuzu'},line:'柚子は浮かんでるやつを眺めるんだぞ。しぼったら今日は風呂じゃなくて鍋になる。'},
  {id:'mitten',priority:35,when:{story:'returned',unseen:true},line:'青木さんから礼を言われたよ。落とし物ってのは、戻ってからが意外と長い話になるな。'},
  {id:'tea-night-strong',priority:25,when:{tone:'night',flags:{tea:'strong'}},line:'まだ湯気が残ってるな。茶は濃いめだったな。覚えとるよ。'},
  {id:'tea-night-light',priority:25,when:{tone:'night',flags:{tea:'light'}},line:'遅くまでおつかれさん。薄めの茶、冷めないようにしといたぞ。'},
  {id:'tea-question',priority:20,when:{flags:{tea:null}},line:'湯上がりの茶、濃いめと薄め、どっちが好きだ？',choices:[
   {id:'strong',label:'濃いめが好き',set:{tea:'strong'},line:'おう。湯上がりでもちゃんと茶の味がするやつな。'},
   {id:'light',label:'薄めが好き',set:{tea:'light'},line:'薄めな。長湯のあとなら、それくらいがちょうどいい。'}
  ]},
  {id:'day-window',priority:10,when:{tone:'day'},line:'昼は障子の影が縁側まで伸びる。時計を見るより正確だぞ。……たぶんな。'},
  {id:'day-shoes',priority:10,when:{tone:'day'},line:'その靴箱の二段目、開けると木の匂いが残ってる。新しいのに替える気がしなくてな。'},
  {id:'night-bell',priority:10,when:{tone:'night'},line:'夜の呼び鈴はよく響く。用なら小さく鳴らせ。大きく鳴らさなくても聞こえる。'},
 ],
 grocer:[
  {id:'thanks',priority:50,when:{story:'returned',unseen:true},line:'手袋、青木さんに届いたんだってね。今日は両手で自転車のハンドル握って帰れるね。'},
  {id:'tea-strong',priority:30,when:{flags:{tea:'strong'},unseen:true},line:'番台さん、濃いめに出す茶葉を買い足してったよ。誰かに出すんだって、張り切ってた。'},
  {id:'tea-light',priority:30,when:{flags:{tea:'light'},unseen:true},line:'番台さんが、薄く出しても香りが残るお茶を探してたよ。誰かさん用かしら。'},
  {id:'bread',priority:10,when:{tone:'day'},line:'丸パン、袋に入れる前がいちばんいい匂い。こっそり売り場に出てくる理由、それなの。'},
  {id:'milk',priority:10,when:{tone:'day'},line:'牛乳がいちばん冷えてるのは奥。手前のほうが取りやすいけど、今日は奥がおすすめ。'},
  {id:'paper-bag',priority:10,when:{tone:'night'},line:'夜は紙袋の音までよく聞こえるね。もう一軒、向こうの灯りが消えたよ。'}
 ],
 stationer:[
  {id:'mitten',priority:40,when:{story:'returned',unseen:true},line:'あの手袋、今は紐でつないでます。落としてから気づく工夫って、ありますね。'},
  {id:'connections',priority:10,when:{tone:'day'},line:'駅ビルへ直行できます。改札より右の通路のほう。切符はいりませんよ。'},
  {id:'last-bus',priority:10,when:{tone:'night'},line:'夜のバスは停留所の灯りが目印です。乗ってから窓を見ると、湯屋の煙突がよく見えます。'}
 ],
 tama:[
  {id:'bread-smell',priority:10,when:{tone:'day'},line:'袋からパンの匂いがして、帰る途中で一個食べちゃいそう。'},
  {id:'day-shortcut',priority:10,when:{tone:'day'},line:'急がない日は、ちょっと遠回り。買ったパンがつぶれない道ってのもあるからね。'},
  {id:'night-lights',priority:10,when:{tone:'night'},line:'暗い道でも、湯屋の窓のところだけはほっとするね。'}
 ]
};
