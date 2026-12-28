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
@@RESULT@@
