# 下画面の足し方

[English](ADD_GAME.en.md)

ROM を書き換えずに，動いているゲームのメモリを読み書きして，下画面に地図・状態・便利な機能を出します．
手本：`games/smb/`（素材づくりと書き込みのある例），`games/yoshicookie/`（素材が少ない例）．

## 1. 用意

```sh
python3 -m pip install -r requirements.txt
core/build_mac.sh                       # 解析用のコア（macOS）
cp /path/to/your.nes roms/<id>.nes      # 自分で用意した ROM．git には入らない
```

ROM，ROM から取り出した絵やデータ，市販ソフトの画面は，リポジトリに入れません（[CONTRIBUTING.ja.md](../CONTRIBUTING.ja.md)）．

## 2. ファイル

```
games/<id>/game.json      { "id", "title", "rom": "<id>.nes", "crc", "profileId", "themeId", "steps", "frames" }
games/<id>/profile.json   読むメモリの番地の表
games/<id>/theme/         index.html，style.css，app.js，theme.json，en.js（英語の辞書．あれば）
games/<id>/build.py       def build(g, theme, rom): 素材を theme/assets/ に作る（素材が要るときだけ）
games/<id>/capture_*.py   ゲームを動かして絵を撮る手順（要るときだけ）
games/<id>/NOTES.md       番地の表，確かめ方，できなかったこと，出典
```

- `crc`：iNES の頭 16 バイトを除いた CRC32（8 けたの大文字）．`python3 -c "import zlib,sys;print('%08X'%zlib.crc32(open(sys.argv[1],'rb').read()[16:]))" your.nes`
- `profileId`：英大文字の短い名前．`theme.json` の `targetProfileId` と同じにする
- 一覧に出す紹介文は `docs/status.json` に 1 件足す（`highlight`，`features`，`caveats`，`writes`）

### profile.json

```json
{ "id": "MYGAME", "name": "My Game (Japan)", "platform": "NES", "gameIds": ["01234567"],
  "dataPoints": [ { "id": "lives", "type": "u8", "size": 1, "addresses": { "default": "0x075A" } } ],
  "extPoints":  [ { "id": "gold", "type": "u16_le", "size": 2, "addresses": { "default": "0x6010" } },
                  { "id": "pal", "type": "bytes", "size": 16, "addresses": { "default": "0x13F00" } } ] }
```

- `dataPoints`：本体の RAM（`0x0000`〜`0x07FF`）
- `extPoints`：それより上．カートリッジの RAM（`0x6000`〜`0x7FFF`），いま見えている ROM（`0x8000`〜），PPU 側（`0x10000` を足した番地．絵 `0x10000`〜，画面の並び `0x12000`〜，色 `0x13F00`〜）
- 型：`u8`，`u16_le`，`u16_be`，`bytes`（数値の配列で届く）

## 3. 番地を探す

```python
import sys; sys.path.insert(0, "tools")
from nesrun import Nes
nes = Nes(game="<id>")                       # 1 プロセスに 1 つだけ
nes.run(120); nes.press("start", 5, 30)      # a b start select up down left right
nes.hold("right", "b"); nes.run(60); nes.pad = 0
before = nes.ram                             # 2KB の numpy 配列（写し）
nes.poke(0x75A, 9)                           # RAM に書く
nes.peek(0x6000, 64); nes.wpoke(0x6010, 1)   # 全メモリの読み書き
nes.vpeek(0x3F00, 32); nes.vpoke(0x3F00, 1)  # PPU 側
st = nes.save_state(); nes.load_state(st)
nes.screenshot(".cache/<id>/a.png", 2)
```

状態を保存 → 1 つだけ変えて動かす → メモリの差を取る，のくり返しです．見つけたら，値を書いて画面が変わることを確かめます．Web の番地表は手がかりに使えますが，版が違えば番地も違います．**使う番地は，必ず動かして確かめてください．**

```sh
python3 tools/explore.py <id> out.png "w:120 start:5 w:60 a:5 right:30" [--load 名前] [--save 名前]   # 操作して，各段の画面を並べる
python3 tools/dis.py <id> <PRG 内の位置> <CPU の番地> <行数>                                         # 逆アセンブル
```

## 4. 下画面を書く

`lib/ds.js` が土台です．先頭の説明に部品の一覧があります．

```js
DS.start({
  assets: { font: "assets/font.png" },
  font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV"], daku: "none" },   // 8×8 の字を 16 列に並べた絵の，どこにどの字があるか
  init: function (V) {}, update: function (V, first) {},                      // update は値が届くたび（6 コマ＝約 0.1 秒ごと）
  draw: function (g, V, tick) { DS.text("LIVES " + V.lives, 8, 8, "w"); DS.button("add", 8, 24, 80, 20, "+1"); },
  tap: function (id, x, y) { if (id === "add") DS.write(0x75A, DS.V.lives + 1); }
});
```

| もの | 内容 |
|---|---|
| `DS.V.<id>` | 番地の表の値 |
| `DS.text` / `DS.sys` / `DS.sysWrap` | ゲームの字（素材の絵）／端末の字／端末の字で折り返し |
| `DS.hit(id, x, y, w, h)` | さわれる所を登録する．さわると `tap(id)` |
| `DS.tabs`，`DS.button`，`DS.bar`，`DS.frame`，`DS.rect` | よく使う部品 |
| `DS.load(key, 初期値)` / `DS.save(key, 値)` | 記録の保存 |
| `DS.writes([[番地, 値], …])` | 書き込み．**1 回の呼び出しは，同じコマの頭にまとめて入る** |
| `DS.ppu(番地)` | PPU 側に書くときの番地（絵に書けるのは CHR-RAM のゲームだけ） |
| `DS.press("a right", コマ数)` | ゲームのボタンを押す |
| `DS.buzz(ミリ秒)` | 端末をふるわせる |
| `DS.ext` | `extPoints`・`DS.ppu`・`DS.press` が使えるか．アプリと Mac の試し遊びでは `true` |

- 画面は 320×240 の座標で描き，端末に合わせて拡大されます
- 値の間隔を変えるには，`theme.json` に `"interval": コマ数`（1〜60）
- ROM とレジスタには書けません（無視されます）
- 値はとびとびに届くので，一瞬だけ立つ印は「前回との差」で判断します
- **書いてはいけない場面を考えてください．** 面の切りかえの途中などに書くと，ゲームが壊れることがあります．危ない場面では断る条件を作ります
- 外部の JS・CSS・フォントは使えません（アプリは通信しません）
- 素材がまだ無い状態でも，エラーで止まらないようにします

英語：日本語で書いた文は，`theme/en.js` の `window.DS_EN = {"日本語": "English"}` で差しかわります．`#` は数字，`{}` は任意の文字に当たります．

## 5. 素材を ROM から作る

`build.py` の `build(g, theme, rom)` で，`theme/assets/` に絵やデータを作ります．`gamelib.chr_tiles(rom)`（絵を 8×8 に），`gamelib.font_png(…)`（字の絵）があります．

ゲームを動かして撮る必要があるときは，手順を `capture_*.py` に分け，`game.json` の `steps` に順番に書きます．**同じスクリプトが，Mac でも端末の中でも動きます．** そのための決まりは [ONDEVICE_BUILD.md](ONDEVICE_BUILD.md) にあります．

## 6. 試す

```sh
python3 tools/make.py <id>                                     # dist/ に組み立てる
python3 tools/shot.py <id> out.png 'tab=0' '{"lives":3}'        # 仮の値で 1 枚描く（Chrome を使う）
python3 tools/shot.py <id> out.png 'tab=0' '[{"v":{"lives":3}},{"tap":[40,30]}]'   # 値とタッチを順に流す．書き込みも表示する
python3 tools/live.py <id> out.png - "start:5 w:200"            # 本物の値で，上下を並べて描く
python3 tools/play.py <id>                                      # http://localhost:8765/_play で遊ぶ
```

`tools/harness.js` は，下画面のプログラムを画面なしで動かす台です．エミュレータと交互に動かす自動試験が書けます（例：`games/tetris/test_hold.py`）．

## 7. 仕上がりの目安

1. 空の `.cache/<id>/` から `tools/make.py <id>` が通る
2. すべてのページを見て，崩れが無い
3. 使っている番地を，動かして確かめてある．確かめ方が `NOTES.md` にある
4. 書き込みは，動いているゲームで結果を見てある
5. 確かめていないことが `NOTES.md` と `caveats` に書いてある
