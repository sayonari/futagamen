# 素材づくり（ブラウザ版）

使う人の ROM から，下画面で使う地図・絵・データを，ブラウザの中だけで作る仕組み．Android 版（`docs/ONDEVICE_BUILD.md`）と同じ `games/<id>/build.py` と `capture_*.py` を，書きかえずに動かす．ROM も出来た素材も外へ送らない．

## 使い方
```js
import { build, buildKey, builds } from "./builder/index.js";
const key = await buildKey("zelda");                       // 「CRC/build」．FutaGen.buildKey と同じ．素材づくりの無いゲームは null
if (key && !await FutaGen.hasGen("zelda", key)) {
  const ac = new AbortController();                        // ac.abort() で中断．済んだ手順は残り，次は続きから始まる
  const r = await build("zelda", romBytes, p => show(p.phase, p.percent), { signal: ac.signal });
  await FutaGen.putGen("zelda", r.buildKey, r.files);      // r.files は { "assets/….png": Uint8Array, … }
}
```
- `onProgress` に届く物：`{ id, phase, step, steps, name, frames, total, percent }`．`phase` は `start`（準備）→ `capture`（撮影）→ `build`（仕上げ）→ `done`．`percent` は，前もって測ったコマ数（`game.json` の `frames`）から出すので正確．ゲームの途中で戻ることはない
- 失敗は `BuildError`．`code` は `crc`（対応していない版の ROM），`header`（ROM の頭が中身と合わない），`unknown`（素材づくりの無いゲーム），`network`（部品を読めない），`script`（手順の途中の失敗．`log` に詳しい記録），`empty`（何も出来なかった），`crash`（作業場が止まった）．中断は `AbortError`
- 続けて呼べば1本ずつ順番に作る．2本同時に作りたいときは `new Builder()` を2つ作る（メモリも2倍）
- 使い終わって 20 秒たつと作業場（Worker）を閉じてメモリを返す．すぐ返したいときは `shared().close()`．撮影は CPU を1つ使い切るので，**遊んでいる間は中断しておく**のがよい
- 置き場所を変えるときは `new Builder({ core, pyodide, scripts, builds, runner, worker })`．初期値は `../core/mesen.js`（wasm は同じ場所）と，このフォルダの中

確認ページ：`node web/builder/test/server.mjs` を動かして `http://127.0.0.1:8123/web/builder/` を開き，ROM を選ぶ．

## 仕組み
| 物 | 役目 |
|---|---|
| `index.js` | 画面側の口．ROM の照合，順番待ち，中断 |
| `worker.js` | 作業場（module worker）．Pyodide とコアを動かす．手順ごとにコアを新しく作る（Android 版で手順ごとにプロセスを分けるのと同じ） |
| `py/webbuild.py` | 手順を1つ動かし，前の手順の部品を忘れさせ，出来た物を集める（`ondevice.py` に当たる） |
| `py/nesrun.py` | `tools/nesrun.py` と同じ使い方の `Nes`．中身はブラウザのコアにつなぐ |
| `py/webctypes.py` | smb3・kirby・waiwai・waiwai2 の部品が使う `ctypes` のうち，コアのメモリに触る分の代わり |
| `tools/fetch_pyodide.py` | `vendor/pyodide/` を作る |
| `tools/pack.py` | `packs/scripts.json`（要るスクリプトだけ）と `packs/builds.json`（一覧と版）を作る |
| `test/` | 確認用．公開物には入れない |

- **行き来を減らす工夫**：`run(n)` は 1 回の呼び出しで，コアの中で n コマ進める．画面と本体 RAM は，読まれたときに 1 回だけ写して使い回す．値は「Python 側の置き場所の番地」を渡して JS に直接書いてもらい，変換をはさまない
- **途中からの再開**：手順が済むたびに `.cache/<id>/` の中身を IndexedDB（`futagamen-builder`）に1件で書く．目印（CRC/build）が違えば使わない．出来上がったら消す．手順の途中からは再開しない
- **ROM のファイル名を変えない**：セーブステートの頭に ROM のファイル名が入る．rockman4・6 の撮影は状態の中を決まった位置で読むので，`game.json` の `rom` の名前で渡さないとずれて失敗する
- 作業場は続けて使い回し，メモリが 300MB を超えたら，その1本が終わった所で捨てて作り直す（WebAssembly のメモリは縮まないため）

## 作り直し方
```
python3 web/builder/tools/fetch_pyodide.py    # Pyodide の版を変えたときだけ（約 337MB を一時的に取る）
python3 web/builder/tools/pack.py             # games/ か tools/ を直したら毎回
```
どちらの出力（`vendor/`，`packs/`）も git には入れない．`pack.py` は `build.py` と `steps` から import をたどって要る物だけを選び，注釈と説明文を落とし，`tools/publish.py` の検査表（手元のパス・名前・内輪の語など）に当たる物があれば止まる．`pack_app.py` の `entry()["build"]` をそのまま版に使うので，Android 版と同じときに作り直しになる．**`py/` かコアを直して結果が変わるときは，この版は変わらない**ので注意．

## 版と使用条件
| 物 | 版 | 使用条件 | 出どころ |
|---|---|---|---|
| Pyodide | 314.0.8（Python 3.14.2） | MPL-2.0．Python 本体は PSF | https://github.com/pyodide/pyodide/releases/tag/314.0.8 の `pyodide-314.0.8.tar.bz2` |
| numpy | 2.4.6 | BSD-3-Clause ほか | 同じ配布物の中の wheel |
| Pillow | 12.2.0 | MIT-CMU | 同じ配布物の中の wheel |
| コア（Mesen） | `core/fetch.sh` の版 | GPLv3 | `core/build_web.sh` で作る |

- 取り出したファイルは無改変．例外は `pyodide-lock.json` だけで，使う 2 つの記述に縮めた．中身の印（SHA-256）は `tools/pyodide.sha256.json`．numpy と Pillow の印は配布物の一覧の値と，そのほかは npm の `pyodide@314.0.8` の中身とも一致することを確かめた
- 使用条件の文とソースの場所は `vendor/pyodide/LICENSES.txt`（公開物に一緒に入る）．アプリの「ライセンス」の画面にも足すこと

## 正しさの確かめ方
```
node web/builder/test/run.mjs <出力先> all                  # ヘッドレス Chrome（作業用の別プロファイル）で作る．ID を並べれば選べる．odd / even で半分ずつ
python3 web/builder/test/compare.py <出力先> [比べる dist/themes] [--md 表.md]
```
`node web/builder/test/flow.cjs [chromium|webkit|firefox]` は，間違った ROM，中断，再開，確認ページの試験．

### 結果（2026-12-28，Mac，Chrome 159）
- **Playwright の Firefox で時間を測らないこと**．WebAssembly の最適化の段が動かず，コアが8倍ほど遅い（pop で 1 コマ 8.1 ミリ秒．本物の Firefox 162 は 1.1 ミリ秒で Chrome と同じ）．秒数は `web/test/firefox.cjs 10 <id>` で見る（2026-12-31）
- 素材づくりのある **89 本すべてで，絵は全画素，データはバイト単位で Mac と一致**．コマ数も `game.json` の値とすべて同じ
- うち goonies と dq3 は，手元の `dist/` とは一部の絵が違う（goonies は地図 5 枚，dq3 は `world_tiles.png` 87 画素と `world_small.png` 7 画素）．空の `.cache` から Mac で作り直した物とは一致したので，古いのは `dist/` の側．下の表では，この 2 本だけ作り直した物と比べている
- 動作の試験は Chrome，WebKit 26.6，Firefox 137（どちらも Playwright の物）で合格．全数の比べは Chrome だけ．実際の Safari・スマートフォンでは試していない

### 時間
- 測ったとき，ほかの作業で Mac はひどく混んでいた（負荷の値 30〜180，10 コア）．時間は遅めに出ていて，同じゲームでも 1.5 倍ほど揺れる
- 準備（Pyodide の起動）は作業場を起こすたびに 2〜4 秒．表の 0.1 秒の物は，起きている作業場で続けて作ったときの値
- 89 本を1本ずつ全部作ると約 92 分（148 万コマ）．半分以上が joymech，f1race，dq4，rockman4，dq3 の 5 本
- **時間の 98〜99% はコアの中**（zelda と rockman1 で実測）．Python との行き来は 1〜2% なので，こちら側に縮める余地はほとんど無い．コアは Mac 用の約 2 倍の時間がかかる（1 コマ 3〜5.5 ミリ秒）
- コアの組み立てで関数の展開を増やす（`-inline-threshold=450`）と，Node では約 25% 速くなったが，Chrome では逆に 1〜4 割遅くなった．採用しない

「メモリ（仮想）」は Pyodide とコアの置き場所の合計（使い回しの作業場なので，前のゲームで膨らんだ分を含む）．「メモリ（実）」は Chrome の描画プロセス全部の合計の最大で，素の Chrome の分も含む．― は短すぎて測れなかった物．

| ゲーム | 比べた結果 | ファイル数 | 時間 | CPU 時間 | コマ数 | メモリ（仮想） | メモリ（実） |
|---|---|---|---|---|---|---|---|
| atlantis | 一致 | 3 | 6.9秒 | 6.5秒 | 1874 | 155MB | 661MB |
| balloonfight | 一致 | 1 | 0.1秒 | 0.1秒 | 0 | 179MB | ― |
| battlekid1 | 一致 | 2 | 0.1秒 | 0.1秒 | 0 | 179MB | ― |
| biodan | 一致 | 2 | 0.1秒 | 0.1秒 | 0 | 179MB | ― |
| challenger | 一致 | 5 | 41.2秒 | 38.9秒 | 10937 | 218MB | 555MB |
| chipdale2 | 一致 | 2 | 0.1秒 | 0.1秒 | 0 | 179MB | 611MB |
| cityconnection | 一致 | 1 | 0.1秒 | 0.1秒 | 0 | 179MB | ― |
| cluclu | 一致 | 2 | 0.1秒 | 0.1秒 | 0 | 179MB | ― |
| devilworld | 一致 | 4 | 0.1秒 | 0.2秒 | 0 | 179MB | ― |
| donkeykong | 一致 | 1 | 0.1秒 | 0.1秒 | 0 | 179MB | ― |
| donkeykong3 | 一致 | 1 | 0.1秒 | 0.1秒 | 0 | 179MB | ― |
| donkeykongjr | 一致 | 1 | 0.1秒 | 0.1秒 | 0 | 179MB | ― |
| dq1 | 一致 | 31 | 76.1秒 | 75.4秒 | 23186 | 213MB | 429MB |
| dq2 | 一致 | 125 | 6.7秒 | 6.5秒 | 0 | 307MB | 730MB |
| dq3 | 一致 | 4 | 400.0秒 | 388.1秒 | 136735 | 393MB | 568MB |
| dq4 | 一致 | 3 | 489.1秒 | 470.0秒 | 153412 | 296MB | 463MB |
| dracula | 一致 | 1 | 3.7秒 | 6.0秒 | 0 | 155MB | 599MB |
| dragonball | 一致 | 1 | 0.1秒 | 0.1秒 | 0 | 155MB | ― |
| dragonslair | 一致 | 2 | 0.2秒 | 0.3秒 | 0 | 155MB | ― |
| drmario | 一致 | 1 | 0.1秒 | 0.1秒 | 0 | 155MB | ― |
| druaga | 一致 | 2 | 0.1秒 | 0.2秒 | 0 | 155MB | ― |
| duckhunt | 一致 | 1 | 0.1秒 | 0.1秒 | 0 | 155MB | ― |
| ducktales2 | 一致 | 3 | 13.2秒 | 12.5秒 | 2940 | 155MB | 640MB |
| elrond | 一致 | 2 | 7.9秒 | 7.7秒 | 1910 | 155MB | 646MB |
| excitebike | 一致 | 7 | 86.1秒 | 87.4秒 | 20161 | 155MB | 860MB |
| f1race | 一致 | 3 | 857.7秒 | 831.1秒 | 200635 | 296MB | 482MB |
| faxanadu | 一致 | 1 | 0.1秒 | 0.1秒 | 0 | 155MB | ― |
| flappy | 一致 | 2 | 0.1秒 | 0.1秒 | 0 | 155MB | ― |
| golf | 一致 | 2 | 158.2秒 | 151.5秒 | 27428 | 155MB | 467MB |
| goonies | 一致 | 12 | 47.5秒 | 43.9秒 | 11222 | 179MB | 678MB |
| gradius | 一致 | 3 | 0.1秒 | 0.1秒 | 0 | 155MB | 607MB |
| hellokitty | 一致 | 3 | 0.1秒 | 0.2秒 | 0 | 155MB | ― |
| iceclimber | 一致 | 1 | 0.1秒 | 0.1秒 | 0 | 155MB | ― |
| ikki | 一致 | 4 | 0.2秒 | 0.3秒 | 0 | 155MB | ― |
| imagefight | 一致 | 3 | 0.1秒 | 0.1秒 | 0 | 155MB | ― |
| insectorx | 一致 | 3 | 0.2秒 | 0.2秒 | 0 | 155MB | 607MB |
| jajamarudai | 一致 | 3 | 0.1秒 | 0.1秒 | 0 | 155MB | ― |
| joymech | 一致 | 2 | 1026.1秒 | 1016.8秒 | 339147 | 155MB | 555MB |
| kage | 一致 | 2 | 0.1秒 | 0.1秒 | 0 | 155MB | ― |
| karateka | 一致 | 1 | 0.1秒 | 0.1秒 | 0 | 155MB | ― |
| keru | 一致 | 7 | 2.4秒 | 2.4秒 | 0 | 179MB | 634MB |
| kingkong2 | 一致 | 2 | 0.1秒 | 0.1秒 | 0 | 179MB | ― |
| kirby | 一致 | 2 | 76.0秒 | 74.8秒 | 18308 | 155MB | 788MB |
| lemmings | 一致 | 1 | 0.1秒 | 0.1秒 | 0 | 179MB | ― |
| machrider | 一致 | 1 | 0.1秒 | 0.1秒 | 0 | 179MB | ― |
| makaimura | 一致 | 2 | 5.6秒 | 5.4秒 | 1412 | 155MB | 653MB |
| mappyland | 一致 | 3 | 0.1秒 | 0.1秒 | 0 | 179MB | ― |
| mariobros | 一致 | 1 | 0.1秒 | 0.1秒 | 0 | 179MB | ― |
| mariobrosclassic | 一致 | 1 | 0.1秒 | 0.1秒 | 0 | 179MB | ― |
| mightybombjack | 一致 | 1 | 0.1秒 | 0.1秒 | 0 | 179MB | ― |
| mother | 一致 | 76 | 28.5秒 | 27.3秒 | 0 | 387MB | 817MB |
| nankyoku | 一致 | 3 | 3.4秒 | 3.8秒 | 0 | 155MB | 618MB |
| ninjakun2 | 一致 | 3 | 0.1秒 | 0.1秒 | 0 | 155MB | ― |
| ninjaryu1 | 一致 | 2 | 50.9秒 | 50.0秒 | 14680 | 155MB | 514MB |
| ninjaryu2 | 一致 | 3 | 49.5秒 | 47.6秒 | 12500 | 155MB | 431MB |
| ninjaryu3 | 一致 | 2 | 159.7秒 | 153.0秒 | 40500 | 155MB | 398MB |
| pinball | 一致 | 3 | 0.1秒 | 0.1秒 | 0 | 155MB | ― |
| portopia | 一致 | 2 | 0.1秒 | 0.1秒 | 0 | 155MB | ― |
| redarremer2 | 一致 | 3 | 0.1秒 | 0.1秒 | 0 | 155MB | 634MB |
| rockman1 | 一致 | 4 | 78.1秒 | 74.1秒 | 14417 | 155MB | 454MB |
| rockman2 | 一致 | 4 | 67.4秒 | 66.1秒 | 14898 | 155MB | 488MB |
| rockman3 | 一致 | 4 | 214.4秒 | 210.9秒 | 66385 | 213MB | 422MB |
| rockman4 | 一致 | 4 | 450.6秒 | 424.8秒 | 104882 | 179MB | 619MB |
| rockman5 | 一致 | 4 | 260.4秒 | 250.1秒 | 65489 | 155MB | 416MB |
| rockman6 | 一致 | 4 | 102.4秒 | 98.3秒 | 24683 | 155MB | 793MB |
| sanma | 一致 | 4 | 0.1秒 | 0.2秒 | 0 | 155MB | ― |
| seicross | 一致 | 3 | 0.1秒 | 0.1秒 | 0 | 155MB | ― |
| skydestroyer | 一致 | 3 | 0.1秒 | 0.1秒 | 0 | 155MB | ― |
| smb | 一致 | 35 | 270.5秒 | 264.3秒 | 71088 | 166MB | 413MB |
| smb3 | 一致 | 13 | 62.1秒 | 57.9秒 | 10899 | 155MB | 649MB |
| smbusa | 一致 | 2 | 12.3秒 | 11.8秒 | 3175 | 155MB | 640MB |
| spartanx | 一致 | 1 | 0.1秒 | 0.1秒 | 0 | 155MB | ― |
| taruruuto1 | 一致 | 2 | 0.1秒 | 0.2秒 | 0 | 155MB | ― |
| tennis | 一致 | 1 | 0.1秒 | 0.1秒 | 0 | 155MB | ― |
| tetris | 一致 | 1 | 0.1秒 | 0.1秒 | 0 | 155MB | 634MB |
| tetris2bombliss | 一致 | 1 | 8.3秒 | 7.9秒 | 2041 | 155MB | 652MB |
| tetris2usa | 一致 | 1 | 0.1秒 | 0.1秒 | 0 | 155MB | ― |
| tetrisflash | 一致 | 1 | 0.1秒 | 0.1秒 | 0 | 155MB | ― |
| tomato | 一致 | 2 | 0.1秒 | 0.1秒 | 0 | 155MB | ― |
| twinbee | 一致 | 1 | 0.1秒 | 0.1秒 | 0 | 155MB | ― |
| wagyan1 | 一致 | 3 | 23.7秒 | 22.0秒 | 5323 | 155MB | 642MB |
| wagyan2 | 一致 | 3 | 28.2秒 | 27.3秒 | 6600 | 155MB | 645MB |
| wagyan3 | 一致 | 3 | 151.6秒 | 149.7秒 | 36598 | 155MB | 493MB |
| waiwai | 一致 | 4 | 32.6秒 | 30.1秒 | 7121 | 155MB | 644MB |
| waiwai2 | 一致 | 3 | 26.1秒 | 24.8秒 | 6226 | 155MB | 645MB |
| xevious | 一致 | 1 | 0.1秒 | 0.1秒 | 0 | 155MB | ― |
| yoshicookie | 一致 | 1 | 0.1秒 | 0.1秒 | 0 | 155MB | ― |
| youkai | 一致 | 1 | 5.3秒 | 5.4秒 | 1050 | 155MB | 647MB |
| zelda | 一致 | 5 | 107.2秒 | 106.8秒 | 30398 | 213MB | 427MB |

