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
| `rewind.js` | 巻き戻しの控え（Worker が使う） |
| `rec.js` | 録画（上下2画面と音を1本の動画に） |
| `saves.js` | .sav・.srm の取り込みと書き出し，控え |
| `manifest.webmanifest` `icon-*.png` | ホーム画面に追加．絵は `icon.svg` を直したら `node web/icons.cjs` で作り直す |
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

## スマホを下画面に（試験版）
棚の上と遊んでいる間の帯の「スマホを下画面に」から使います．パソコン向けの画面だけに出し，Chrome・Edge 以外では，使えない理由を出します．`phonehost.js` は押したときに読みます．

| ファイル | 役目 |
|---|---|
| `p2p.js` | 2台を直接つなぐ（WebRTC のデータ通信．STUN・TURN・合図のサーバーは使わない）．手順は先頭の説明 |
| `phonehost.js` | パソコン側：QR，〔許す〕，置き場の入れかえ，値と素材の送り出し，届いた操作の検査（`permit`） |
| `phone.html` `phone.js` | スマホ側：`link.js` から見た「親の窓」．下画面のプログラムはそのまま使う |
| `qr.js` `phone.css` | QR を作る（自前．外の部品なし），見た目 |

- **つなぎ方**：QR（合言葉・PC の指紋・口の番号，約 240 文字）をスマホが読むだけ．スマホの指紋 32 バイトは，PC の 14 個の口のうち「どれをたたいたか」を 31 本の接続で表して伝え，PC が `getStats()` で読む
- **QR の入れかえ**：番地の名前（〈乱数〉.local）は，ページごとに1度だけ告知され，2分で忘れられる．券ごとに見えない iframe を作って新しい名前を告知させ，75 秒ごとに QR を替える（前の QR も 40 秒は生かす）．つなぎ直しの券も 45 秒ごとに替える
- **弱い所**：ICE の名前と合言葉（ufrag / pwd）を SDP の中で書きかえている．Chrome はこの書きかえをやめると予告している．断られたら，返事の文字（51〜91 文字．QR にもなる）をパソコンに入れる道に自動で切りかわる（ひとりでのつなぎ直しは効かなくなる）．通信がまるごと使えなくても，ほかの機能には響かない
- **守り**：QR は1回だけ．両方の指紋を合言葉で確かめ，同じ4けたの番号を見て〔許す〕を押すまで，何も送らず，何も受け付けない．許したあとも，下画面の口にある操作だけを，形・範囲・多さを調べて通す．スマホは，素材の絵の印と「値だけの表」の形を調べ，プログラムは受け取らない
- **送る物**：値の違い（1秒に約 7〜21 KB），下画面のメモ，素材（`link_<id>` の名前で置き，終わると消す）．ROM のファイル・保存データ・ゲームの画面は送らない．下画面が `DS.read` で ROM の表を読むゲームでは，その部分だけは渡る（1分に 16MB まで）
- **置き場の入れかえ**：つないだまま，ゲームを止めずに，パソコンとスマホの間で移せる．メモは，受け取ってから開き直すので引き継がれる
- **切れたとき**：前もって渡した券2枚でひとりでにつなぎ直す．10 秒で下画面をパソコンに戻し，3 分であきらめる
- **録画**：下画面がスマホにある間に録りはじめると，上の画面だけの正方形の動画．途中で移したときは，下の半分にその旨を出す
- **スマホが読む量**：`sw.js?phone=1` で登録すると，前もっての読み込みをしない．コアも ROM も読まない（はじめは圧縮前で約 360 KB と，ゲームごとの下画面）
- 試験：`node web/test/phone.cjs [webkit|chrome] [id …] [--long]`．家の中で実物を試すときは，`node web/test/serve.cjs 8147` のあと，パソコンで `http://localhost:8147/futagamen/play/?host=http://〈パソコンの番地〉:8147` を開く（http なので，スマホでは素材の要らないゲームと共通の下画面だけ）

## 巻き戻し（rewind.js）
- 4 コマごとに保存状態を控えます．いちばん新しい物だけを丸ごと持ち，それより前は「1つ新しい物との違い」だけを，決まった大きさの輪（ファミコン・ゲームボーイ 3MB，スーパーファミコン 16MB，スマートフォンでは 8MB）にためます．30 秒か，輪が一周したところまで戻れます．この大きさは遊んでいる間に増えません
- 控える手間が続けて重い機械では，間隔を 6，8，…12 コマにあけます
- 押している間は，1秒に 30 個ずつ戻り（2倍速），控えから1コマだけ動かした絵を見せます．下画面・音・自動の保存は止めます．離すと，途中保存を読みこむのと同じ後始末（`jumped()`）をしてから続けます．下画面の記録（`rec.json`）は，途中保存と同じで，巻き戻りません
- 操作：キー E，パッド L・ZL（スーパーファミコンは ZL），帯のボタン，画面のボタン．どれも押している間だけ．設定の「音と画面のボタン」で切れます（切るとメモリも使いません）

## 録画（rec.js）
- 専用の描き場（パソコン 768×1344，スマートフォン 512×896．毎秒 30 枚）に，ゲーム，下画面，名前を縦に並べて `MediaRecorder` で書きます．形は MP4（H.264＋AAC）を先に，無ければ WebM．どちらも無いブラウザではボタンを出しません
- 1本 3 分まで．「ひとやすみ」と，窓が隠れている間は休みます．音は音量のつまみの手前から取るので，音を消していても入ります
- 共通の下画面（部品を並べたページ）は，毎秒 5 回，見た目を写しとって描きます．対応しているのは `any.html`・`sys.html` で使っている飾りだけです
- 「直前の 30 秒」は入れていません．いつも動画を作り続けることになり，途中から切り出すには2本を交互に録る必要があるためです

## セーブデータ（saves.js）
- 取り込む前に，選んだファイルを本物のコアに入れて，大きさと読めることを確かめます．合わなければ何も書きません
- いまの電池保存と「つづきから」は `bk_<時刻>_<元の名前>` に写し，読みなおして確かめてから入れかえます．新しい順に5つまで残します．取り込むと「つづきから」は外れます（残すと，古い電池保存を含む状態で上書きされるため）
- ゲームボーイの時計つき（MBC3）は，うしろに 48 バイト（u32×10＋時刻 u64）を付けて書き出し，48 か 44 バイトの付いた物と，付いていない物を読みます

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
- `data` の鍵は `<id>-<ROM の CRC>/<名前>`．名前は `game.*`（電池保存．`.old` は1世代前），`s0.st`〜`s9.st`（途中保存．0 は自動），`s?.png`，`automap.bin`，`rec.json`（下画面の記録），`bk_*`（取り込む前の控え）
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
| `node web/test/rewind_core.cjs` | 巻き戻しの控えを，コアだけで：戻った状態が同じか，メモリの上限 |
| `node web/test/rewind.cjs [chrome\|webkit]` | 巻き戻しをブラウザで：キー・パッド・帯・指，保存との組み合わせ，画面のボタンの重なり |
| `node web/test/rec.cjs [chrome\|webkit\|firefox] [--limit]` | 録画：できた動画の中身，休み，共有．`--limit` は 3 分の上限まで録る．要 ffmpeg |
| `python3 web/test/make_saves.py`，`node web/test/saves.cjs` | .sav・.srm：断る物，3機種の続き，時計，控え |
| `node web/test/pwa.cjs [前の版の場所]` | ホーム画面に追加，ノッチ，前の版からの入れかわり |
| `node web/test/credit.cjs` | 作者と権利の表示 |
| `node web/test/guests.cjs` | 同梱した ほかの作者の作品を1本ずつ始める |
| `bash web/test/all.sh` | 上のおもな物を1本ずつ順に流す |
