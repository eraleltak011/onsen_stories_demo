# ゲームエンジンと画面の約束事

中の仕組み（エンジン）と画面（UI）を別々に作るための約束事です。
**エンジン側：Claude**（`src/engine/`）、**画面側：Codex**（メニュー・デバッグメニュー・会話ウィンドウ・持ち物画面）を想定しています。

この資料に書いた関数と変更通知の形は、両方の合意なしに変えません。追加はOKです。

## 担当とファイル

| 担当 | ファイル | 中身 |
|---|---|---|
| エンジン（Claude） | `src/engine/*` | 状態管理、アイテム一覧、会話の仕組み（予定） |
| 画面（Codex） | `index.html`、`style.css`、`src/ui/*`（新設）、メニュー関係の CSS | 右上メニュー、デバッグメニュー、持ち物・お金の画面、会話ウィンドウ |
| 両方 | `src/main.js` | **つなぎ込みの最小限だけ**。大きな処理は各自のファイルに置き、main.js からは呼ぶだけにする |

- PR は小さく分けて、こまめに main を取り込む
- 画面側は保存データ（localStorage）を直接読み書きしない。必ず下の `gameState` を通す

## 状態管理：`gameState`

`src/main.js` で1つだけ作ります。

```js
import {createGameState} from './engine/game-state.js';
const gameState=createGameState({storage:localStorage});
```

保存先は `localStorage` の `konetsuchi.save.v1`（JSON）です。変更のたびに自動保存します。

### フラグ（ストーリーの進み具合など）

```js
gameState.flags.get(name, fallback)   // 値。なければ fallback
gameState.flags.has(name)             // 立っているか（false は「立っていない」扱い）
gameState.flags.set(name, value=true) // 変わったら true
gameState.flags.clear(name)           // 消したら true
gameState.flags.all()                 // {名前: 値} のコピー（デバッグ表示用）
```

- 名前：小文字英数字を `.` か `-` でつなぐ（例：`story.lost-mitten.step`、`home.coat`）。それ以外は例外になる
- 値：`true/false`、数値、200文字までの文字列
- 先頭の区切りで分類する：

| 先頭 | 用途 | 例 |
|---|---|---|
| `story.` | 本筋・短編の進み具合 | `story.lost-mitten.step` = 0〜3（予定） |
| `home.` | 自宅 | `home.coat` = `'teal'`、`home.pocket-money` = true |
| `met.` | 人物に会った | `met.keeper` = true（予定） |
| `talk.` | 会話の既読・分岐 | `talk.keeper.intro` = true（予定） |
| `debug.` | デバッグ用。本番の分岐には使わない | |

### お金

```js
gameState.wallet.yen              // 所持金（0〜999,999 の整数）
gameState.wallet.canAfford(n)
gameState.wallet.earn(n, reason)  // 増やす。上限で頭打ち
gameState.wallet.spend(n, reason) // 足りなければ false（減らない）
gameState.wallet.set(n, reason)   // デバッグメニュー専用：所持金をそのまま変える
```

`n` は1以上の整数です。それ以外は何もせず `false` を返します。

### 持ち物

```js
gameState.inventory.list()        // [{id, count, item}]。item はアイテム一覧の中身
gameState.inventory.count(id)
gameState.inventory.has(id, n=1)
gameState.inventory.room(id)      // あと何個持てるか
gameState.inventory.add(id, n=1)  // 一覧にない、持ちきれない → false
gameState.inventory.remove(id, n=1)
```

### 買い物

```js
gameState.purchase(id, {price, count=1})
// → {ok:true, spent} か {ok:false, reason}
// reason: 'yen'（お金が足りない） 'full'（持ちきれない）
//         'not-for-sale'（売り物ではない） 'unknown'（一覧にない）
//         'invalid-count'（個数が1以上の整数ではない）
```

支払いと受け取りは必ず一緒に起きます。片方だけ起きることはありません。`price` を省くとアイテム一覧の値段を使います。

### まとめて変える

```js
gameState.batch(() => { ...いくつかの変更... })
```

- 保存は最後に1回、変更の通知も最後にまとめて送る
- 中で例外が起きたり `false` を返したりしたら、その batch の変更はすべて元に戻る

会話の結果（「お金を払ってアイテムをもらい、フラグを立てる」など）はこれでまとめます。

### 変更の通知（画面の更新に使う）

```js
const off = gameState.subscribe((change, state) => { ... });
off(); // 通知をやめる
```

`change` は次のどれかです。

| type | 中身 |
|---|---|
| `'flag'` | `{name, value, previous}`（消したときは `value: undefined`） |
| `'wallet'` | `{yen, delta, reason}` |
| `'inventory'` | `{id, count, delta}` |
| `'load'` | デバッグの読み込み。全部描き直す |
| `'reset'` | デバッグのリセット。全部描き直す |

通知を受け取る側で例外が起きても、ゲームは止まりません（コンソールに出るだけです）。

### デバッグメニュー用

```js
gameState.snapshot()   // 今の保存内容のコピー {version, yen, items, flags}
gameState.load(obj)    // 書き出したものを読み込む。不正な値は捨てる
gameState.reset()      // 最初から
```

URL に `debug` があるとき（例：`?debug=1`）は、コンソールから `window.konetsuchi.state` と `window.konetsuchi.items` に触れます。デバッグメニューもこれを使って構いません。

## アイテム一覧：`src/engine/items.js`

```js
{id:'milk', name:'びんの牛乳', kind:'food', price:150, max:9, note:'…'}
```

| 項目 | 意味 |
|---|---|
| `id` | 保存に使う。**名前を変えない**（変えたいときは新しい id を作る） |
| `kind` | `'food'`、`'souvenir'`、`'key'`（物語のアイテム。売り物にしない） |
| `price` | 店の値段（円）。売り物でなければ `null`。今の値段は仮 |
| `max` | 持てる数 |

アイコン画像などの見た目は画面側で、`id` をキーにして持ってください（例：`src/ui/item-art.js`）。

## 会話の仕組み：`src/engine/dialogue.js`

会話はデータ（`src/engine/talk-scripts.js`）で書き、エンジンが条件の判定・結果の反映・文の差し込みをします。**画面側は `current` を表示して、`next()` か `choose(id)` を呼ぶだけです。**

```js
import {startDialogue} from './engine/dialogue.js';
import {TALK} from './engine/talk-scripts.js';

const talk = startDialogue('keeper', {state: gameState, room: activeRoom, tone, season}, TALK);
talk.current     // 今の場面（下の形）。終わったら null
talk.next()      // 選択肢がないときに進む。終わったら null
talk.choose(id)  // 選択肢を選ぶ。選べなければ false
talk.done        // 終わったら true
talk.topic       // 今の話題の id（あいさつ中は null）
```

- `startDialogue` は、知らない話し相手なら `null` を返す
- `season` は柚子湯の日なら `'yuzu'`、それ以外は `null`

### 場面の形

```js
{
  speaker: {id:'keeper', name:'番台のおじいさん', portrait:'./art/…'} | null, // null は地の文
  text: '靴は揃えとけよ。',            // {yen} などは埋めたあと
  choices: [ {id:'lost-mitten', label:'青い手袋を預かる', disabled:false} ],
  end: false                           // true なら、これが最後のページ
}
```

- `choices` が空なら「次へ」を表示して `next()` を呼ぶ。`end: true` なら「閉じる」でよい
- `disabled: true` の選択肢は、押せない状態で表示する（例：お金が足りない「買う」）
- 会話の最初は、その人のあいさつと話題の一覧（選択肢）

### 会話データの書き方

話し相手（`speakers`）と、話題（`topics`）の組み合わせで書きます。

```js
{
  speakers: { keeper: {name, portrait, greeting:[{when, text}], onTalk:[効果]} },
  topics: [{
    id:'lost-mitten', speaker:'keeper', label:'青い手袋を預かる', when:{条件},
    start:'take',
    nodes: {
      take: {text:'…', do:[効果], choices:[{id, label, to, when, enable, do}], next:'次の場面', fail:'失敗したときの場面'}
    }
  }]
}
```

- あいさつは `greeting` のうち、条件に合う最初の1つ
- 話題は、条件（`when`）に合うものだけが選択肢に出る
- 選択肢の `to` に `'@greet'` を書くとあいさつ（話題の一覧）に戻り、`'@end'` を書くと会話が終わる
- 場面の `speaker` に `'narrator'` を書くと地の文、別の話し相手の id を書くとその人のセリフ

**条件**（`when` と `enable`。書かなければ常に成立）

| 書き方 | 意味 |
|---|---|
| `{flag:'x'}` | フラグが立っている |
| `{flag:'x', is:値}` | フラグがその値（フラグがないときは不成立） |
| `{flag:'x', gte:n}`、`{flag:'x', lt:n}` | 数値のフラグ（ないときは0として比べる） |
| `{item:'milk', count:2}` | 2個以上持っている（`count` を省くと1個） |
| `{yen:{gte:150}}`、`{yen:{lt:150}}` | 所持金 |
| `{tone:'night'}`、`{room:'entry'}`、`{season:'yuzu'}` | 会話を始めたときの状況 |
| `{all:[…]}`、`{any:[…]}`、`{not:{…}}` | 組み合わせ |

**効果**（`do`。1つの場面・選択肢の効果は、まとめて反映される）

| 書き方 | 意味 |
|---|---|
| `{set:'x', value:値}`、`{clear:'x'}`、`{add:'x', by:1}` | フラグを立てる／消す／数値を増やす |
| `{give:'milk', count:1}`、`{take:'milk', count:1}` | アイテムを渡す／受け取る |
| `{earn:100}`、`{spend:100}` | お金を受け取る／払う |
| `{buy:'milk'}` | 店で買う（`gameState.purchase` と同じ） |

- 効果が1つでも失敗したら、その場面の効果はすべて取り消され、`fail` の場面を表示する（`fail` がなければ効果なしでその場面を表示）
- 失敗してもよい効果には `soft:true` を付ける（例：すでに持っているアイテムを渡す）

**文の差し込み**：`{name}`（話し相手の名前）、`{yen}`（所持金）、`{item:milk}`（持っている数）

書き間違いは `validateLibrary(TALK)` で見つかります。テスト（`tests/dialogue.test.mjs`）で毎回確認しています。

### 今の会話データ

| 中身 | 場所 |
|---|---|
| 店の人17人のあいさつ（柚子湯の日 → 夜 → 昼の順に選ぶ。話すと `met.<id>`） | `src/engine/talk-scripts.js`（`src/cast.js` から自動で作る） |
| 短編「青い片手袋」（番台 → スーパー → 中央駅。糸の色を答える選択肢つき） | `src/engine/stories/lost-mitten.js` |

今の吹き出し（`#cast-chat`）は、あいさつを `startDialogue` から取り、手袋の話は今のボタン（`#lost-tell`、`#lost-answer`）のまま `src/lost-and-found.js` 経由でエンジンを動かしています。会話ウィンドウができたら、`talk.current` をそのまま表示する形に置き換えられます。

## 今あるフラグ

| フラグ | 値 | 書くところ |
|---|---|---|
| `home.coat` | `'teal'`（ない＝山吹色） | `src/home-life.js` |
| `home.pocket-money` | `true` | `src/home-life.js` |
| `story.lost-mitten.step` | `0`〜`3`（ない＝0。3でクリア） | `src/engine/stories/lost-mitten.js` |
| `met.<id>` | `true`（例：`met.keeper`） | 会話を始めたとき（`src/engine/talk-scripts.js`） |

| アイテム | 持っている間 |
|---|---|
| `blue-mitten` | 手袋の話のステップ1〜2（番台で預かってから、中央駅で届けるまで） |

古い保存データは次のように引き継ぎます。

- `konetsuchi.home.v1`：最初の起動時に引き継ぐ
- `konetsuchi.lost-mitten.v1`：新しい保存データに `story.lost-mitten.step` がまだなければ、いつでも引き継ぐ（すでに新しい保存データがある人にも届く）

人物帖（`people.js`）・おつかい帳（`errands.js`）・写真（`fieldnotes.js`）は、まだそれぞれの保存データのままです。
