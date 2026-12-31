# フタガメン ブラウザ版

Windows / Mac / Linux のブラウザで，何も入れずに，ゲームの窓と下画面の窓に分けて遊べます．静的なファイルだけなので，GitHub Pages の `play/` にそのまま置けます（COOP/COEP は要りません．SharedArrayBuffer は使いません）．

## 組み立てと試し方
```sh
core/build_web.sh                      # ファミコンのコア（WebAssembly）．作ってあれば不要
core/build_web2.sh                     # スーパーファミコンとゲームボーイのコア
python3 web/builder/tools/fetch_pyodide.py   # 素材づくりの部品．無ければ「共通の下画面だけ」の版になる
python3 web/build.py                   # → .cache/web/ （検査に落ちたら終了コード 1）
node web/test/serve.cjs 8123           # → http://localhost:8123/futagamen/play/
```
- 前に書き出した物は消さず，`.cache/web-old-日時` に名前を変えて残します．要らなくなったら手で捨ててください
- 置くときは `.cache/web/` の中身を全部，同じ回の物でそろえます．`sw.js` に全ファイルの指紋があり，合わない物は取り込みません
- 市販ソフトの ROM と，ROM から作った絵は入れません．`build.py` の最後の検査で確かめます
- 言い換え・内向きの語の検査は `tools/publish.py` の `COMMON`・`HERE`・`PRIVATE` を読み取って使います

## ファイル
| `src/` | 役目 |
|---|---|
| `worker.js` | コアを動かす Worker．進む速さ，まとめ書き，値の受け渡し，自動の保存 |
| `worklet.js` | 音の出口（AudioWorklet）．Worker と直接つながる |
| `link.js` | 下画面のページのいちばん先に入り，`window.emulink` と，ゲームごとの `localStorage` を用意する |
| `play.js` | 遊ぶ画面．音，2つの窓，並べ方，始めと終わり，保存 |
| `main.js` `strings.js` `app.css` | 棚，紹介，設定，ひとやすみ．色と部品は Android 版の `ui/` と共通 |
| `credits.js` | 作者と権利の表示．文はここだけ |
| `lib.js` `store.js` | 台帳．IndexedDB，ZIP，書き出しファイル |
| `input.js` `video.js` | キーボード・パッド．WebGL2 の描画（無ければ 2D） |
| `gen.js` | 素材の入れ物（下に説明） |
| `builds.js` | 素材づくり（`builder/`）の順番待ち |
| `sw.js` | 通信なしで動かす係と，`t/<id>/…` の取り次ぎ（Service Worker） |
| `lower.html` `lower.js` | 下画面だけの窓 |

## 動き方の要点
- **速さ**：時計を基準に進め，音のたまり具合で最大 0.6% だけ速さを変えます．音は約 40ms ためます．途切れたら最大 75ms まで増やし，20 秒ごとに戻します
- **隠れた窓**：Worker・音・下画面は MessagePort で直接つながっているので，ゲームの窓が隠れて遅くなっても影響しません．両方の窓が見えなくなると止め，自動で保存します
- **値の受け渡し**は Android 版と同じです：6 コマごと（`interval`），`_ext`＝1，`extPoints` も届く．1回の `writes` は1通で送り，次のコマの頭でまとめて書く．ゲームが替わると MessagePort を閉じるので，前のゲームの書き込みは届きません
- **`peek` はその場で値を返します**：値の便と一緒に届いた写しから返します．`any.html` には `$0000〜$07FF` と `$6000〜$7FFF` をはじめから届けます．それ以外の範囲は，はじめて頼んだときだけ 0 が返り，次の便からは正しい値です（いま専用の下画面で `peek` を使うものはありません）
- **`DS.read`（`emulink.read`）** は，頼んだ範囲を1回だけ Worker に読ませ，答えが少しあとに届きます．スーパーファミコン・ゲームボーイの下画面はこれで VRAM などを読みます
- **機種**：コアは `core/mesen.js`（ファミコン），`core/sfc.js`（Supafaust），`core/gb.js`（SameBoy）．Worker は1本のゲームに1つなので，始めるときに要る方だけを読みます．スーパーファミコンの絵は，スレッドを使わない描き方（`supafaust_renderer`＝`st`）です．音はどの機種も 48000Hz でコアから受け取ります
- **`automap(full)`** は頼んだ分が次の呼び出しで返ります（1回遅れ）

## 素材の入れ物（gen.js）
使う人の ROM から作った地図や絵を，ブラウザの Cache Storage `futagamen-gen` に置きます．画面からも Worker からも同じように使えます．
```js
importScripts("…/gen.js");                 // または <script src="gen.js">，import "…/gen.js"．どれも self.FutaGen ができる
const key = FutaGen.buildKey(game, crc);   // game は packs/index.json の1件，crc は使う ROM の CRC32．"CRC/build"（Android 版と同じ）
await FutaGen.hasGen(id, key);             // この版の素材がそろっているか
await FutaGen.putGen(id, key, files);      // files＝{"assets/font.png": Uint8Array | ArrayBuffer | Blob | 文字列, …}（Map も可）
await FutaGen.removeGen(id); await FutaGen.listGen();
```
- `putGen` は前の素材を消し，全部書いてから最後に印を書きます．途中で止まったり容量が足りなかったりしたら，そろっていない扱いのままです
- Service Worker は `t/<id>/…` を，(1) この入れ物 (2) `packs/<id>/…` の順で返します．画面は `hasGen` が真のときだけ専用の下画面を開きます
- 書き終わると BroadcastChannel `futagamen-gen` に `{id, key, ok}` が流れ，遊んでいる最中ならその場で専用の下画面に替わります
- 道は下画面のページから見た場所です（`assets/…`）．`..` や先頭の `/` は受け付けません

## 保存
IndexedDB `futagamen`（`kv`＝設定と遊んだ記録，`roms`＝使う人の ROM，`data`＝保存データ）．
- `data` の鍵は `<id>-<ROM の CRC>/<名前>`．名前は `game.*`（電池保存．`.old` は1世代前），`s0.st`〜`s9.st`（途中保存．0 は自動），`s?.png`，`automap.bin`，`rec.json`（下画面の記録）
- どれも中身の CRC32 と自分の鍵を一緒に持ち，合わない物は読みません．途中保存の形は Android 版と同じ（`FTGMST2`）です
- 電池保存は 5 秒ごと（変わったときだけ），続きは 20 秒ごとと，止めたとき・隠れたときに書きます
- 書き出しは1つの `.futagamen` ファイルです．ROM は入りません

## ほかの作者の作品（guests/）
`guests/<名前>/game.json` に `id title rom crc author license` があり，ROM と，`LICENSE` か `licenseUrl` があれば同梱します．使う項目：`creditJa creditEn creditLong licenseUrl homeUrl sourceUrl nc nd`．下画面（`profile.json` と `theme/`）が無ければ共通の下画面で動きます．`games/` に同じ ROM があるときは，同梱の方だけを棚に出します．ゲームボーイの作品は `"system": "gb"` を書きます．入れてよい ROM は `tools/romkind.py` の `ALLOW` にある物だけです．

## 試験
Playwright（`playwright-core`）が要ります．場所は `PW=` で指定できます．画面は `.cache/webshot/` に残ります．
| 命令 | 内容 |
|---|---|
| `node web/test/run.cjs [chrome\|webkit\|firefox]` | 通し：自作3本，保存と続き，2つの窓，ROM，素材の入れ物，書き出し，通信なし |
| `node web/test/extra.cjs` | パッド，2人目，割り当て，タブの重なり，版の入れかわり，スマートフォンの形 |
| `node web/test/hide.cjs [秒]` | 窓をしまったときの速さ（画面つきの Chrome．作業用の別プロファイル） |
| `node web/test/firefox.cjs [秒] [id …]` | 本物の Firefox での速さと音．id を書くと，そのゲームの素材づくりの秒数と，遊んだときの速さ（Playwright の Firefox は WebAssembly が8倍ほど遅いので，`multi.cjs --firefox` の速さと秒数は当てにしない） |
| `node web/test/soak.cjs [等速の分] [早送りの分]` | 音の途切れの数と，メモリの漏れ |
| `node web/test/builds.cjs` | ROM を足す → 素材ができる → 専用の下画面 |
| `node web/test/multi.cjs [id …]` | スーパーファミコン・ゲームボーイを1本ずつ：ROM を足す → 素材 → 専用の下画面 → 速さ → 途中保存 → 続きから |
| `python3 core/web2_check.py` | ブラウザ用のコアが，Mac 用のコアと同じ絵・RAM になるか |
| `node web/test/credit.cjs` | 作者と権利の表示 |
| `node web/test/guests.cjs` | 同梱した ほかの作者の作品を1本ずつ始める |
| `bash web/test/all.sh` | 上のおもな物を1本ずつ順に流す |
