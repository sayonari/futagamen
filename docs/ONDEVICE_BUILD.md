# 端末の中で素材を作る仕組み

*English summary: the app contains Python, NumPy and Pillow (through Chaquopy) and runs the same `build.py` / `capture_*.py` as on a Mac, using the user's own ROM. Each step runs in its own process (`:build`) because the core can exist only once per process. Rules for scripts: list the steps in `game.json`; one `Nes()` per step; read and write only inside `.cache/<id>/`; no network, no browser, no absolute paths; no random or time-dependent behavior; do not name a file after a standard Python module; do not use `ImageFont`.*

## 流れ

1. `tools/pack_app.py` が，下画面のプログラムと番地の表を `dist/app/packs/` に集める．組み立てのときに，素材づくりのスクリプトが `scripts.zip` として APK に入る
2. 使う人が ROM のフォルダを選ぶ．アプリは中身の CRC32 でゲームを見分ける
3. 一覧を開いている間に，素材がまだのゲームを 1 本ずつ作る（`Builder.java`）．短い手順のもの，最近遊んだものが先
4. 手順ごとに別のプロセス（`BuildService.java`）を立て，`ondevice.py` がスクリプトを動かし，終わったらプロセスごと消す．コアが途中で落ちても，アプリの本体は巻き込まれない
5. 全部済んだら `build.py` で仕上げ，できた `assets/` だけを取っておく．ROM の写しは消す

途中で止めても，済んだ手順は残る．次はその続きから始める．スクリプトか ROM が変わると，最初から作り直す．

## スクリプトの決まり

1. **手順は `game.json` に書く**：`"steps": ["capture_levels.py", "capture_items.py"]`．引数は空白で区切る．`frames` は，手順全部で動かすコマ数の合計（進みの表示に使う）
2. `build.py` から撮影を呼ばない．端末の中では子のプロセスを起こせない
3. 1 つの手順で `Nes()` は 1 つだけ
4. 読み書きは `.cache/<id>/` の中だけ．前の手順が作ったもの以外を読まない．手で作った保存状態に頼らず，電源投入から始める
5. 通信，ブラウザ，絶対パスを使わない．場所は `nesrun.ROOT` から決める
6. 乱数は種を固定し，時計を見ない．コマ数が毎回同じになること
7. 素材に要る撮影と，試験や説明のための撮影を分ける
8. Python の標準の部品と同じ名前のファイルを作らない（`dis.py` など）．`ImageFont` を使わない
9. 手順の終わりに，中身がまともかの検査を入れる（例：18 枚の絵がすべて違うこと）

確かめ方：`.cache/<id>/` を消してから `python3 tools/make.py <id>` が通ること．

## 版

Chaquopy 17.2.0，Python 3.13，numpy 1.26.2，Pillow 11.0.0．Mac の側は numpy 2.2.6，Pillow 11.2.1 で，できる素材の画素が同じになることを確かめてある．PNG のバイト列は同じにならないので，比べるときは画素で比べる．
作る時間は，仮想端末で，多くが 1〜2 秒，撮影のあるもので平均 3 分ほど，いちばん長いもので約 20 分．**実機では測っていない．**
