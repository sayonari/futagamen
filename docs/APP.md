# アプリの中の作り

*(English summary: how the Java side and the HTML screens talk to each other. The app's own screens are plain HTML in `android/app/src/main/assets/ui/`; they call `window.app.*` and receive `window.onApp(event, json)`. Lower screens for games use `lib/ds.js` instead; see [ADD_GAME.en.md](ADD_GAME.en.md).)*

- エミュレータは Mesen（libretro 版・GPLv3）に，全メモリの読み書きの口（`core/ds_ext.inc`）を足したもの．アプリ全体を GPLv3 以降で公開する
- 画面が 2 つあれば，ゲームと下画面を 1 つずつに出す．1 つなら分けて出す（設定で入れかえられる）
- 通信の権限を持たない．外部の JS・CSS・フォントを読み込まない

## 守ること

- 市販ソフトの ROM，ROM から取り出した絵・文字・音・表は，**配布物にもリポジトリにも入れない**．使う人が自分の ROM を入れ，端末の中で素材を作る
- 会社名・本体名・作品名をアプリ名に使わない．対応ソフトの説明として作品名を書く
- 同梱する自作ゲームは，絵・音・文・プログラムのすべてを自作する

## アプリの画面が使う口 `window.app`

すべて同期で，複雑な値は JSON の文字列．

| 呼び方 | 動き |
|---|---|
| `app.list()` | ゲームの一覧（JSON） |
| `app.select(id)` | 選んでいるゲームが変わったことを伝える |
| `app.launch(id)` / `app.resume(id)` | 最初から／前回の続きから |
| `app.pickRoms()` | ROM のフォルダを選ぶ画面を出す |
| `app.fav(id, bool)` | お気に入り |
| `app.settings()` / `app.set(key, value)` | 設定の JSON ／変更（値は文字列） |
| `app.states()` | 保存の一覧 `[{slot, time, shot}]`（0 は自動保存） |
| `app.saveState(slot)` / `app.loadState(slot)` / `app.reset()` / `app.fast(bool)` / `app.quit()` / `app.closeMenu()` | 遊んでいる間の操作 |
| `app.buzz(ms)` / `app.licenses()` | ふるわせる／ライセンスの全文 |

アプリから画面へは `window.onApp(event, json)`．`"list"`（一覧が変わった），`"key"`（ボタン．`up down left right a b x y start select l r`），`"build"`（素材づくりの進み `{id, done, total, text}`），`"state"`，`"select"`（上画面へ，選んだゲーム）．

`ui/top.html` は上画面，`ui/menu.html` は一覧，`ui/pause.html` は遊んでいる間のメニュー，`ui/any.html` は専用の下画面が無いときの共通の画面．細かいことは `ui/README.md`．
