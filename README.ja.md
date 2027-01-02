# フタガメン（Futagamen）

[English](README.md)

**2画面の Android 携帯機のためのエミュレータです．ファミコン，スーパーファミコン，ゲームボーイ（カラーも）に対応しています．** 上の画面でゲームが動き，下の画面には，そのゲーム専用の画面が出ます．現在地つきの地図，敵の体力，タッチでの持ち物の入れかえ，記録などです．ROM は書き換えません．動いているゲームのメモリを読み書きして実現しています．

![『風待ちの砦』．上がゲーム，下が手描き風の気象図](images/kazemachi-play.png)

*このページの絵は，アプリに入っている自作ゲーム『風待ちの砦』『奈落の裏方』のものです．*

**[ホームページ](https://sayonari.github.io/futagamen/)**　**[ブラウザで遊ぶ](https://sayonari.github.io/futagamen/play/)**（Windows・Mac・Linux．何も入れずに，ゲームの窓と下画面の窓の2つに分けて遊べます．ファミコン，スーパーファミコン，ゲームボーイの全部が動きます）　**[APK をダウンロード](https://github.com/sayonari/futagamen/releases)**

## できること

- **247 本のゲームに，専用の下画面があります**（ファミコン 134，スーパーファミコン 57，ゲームボーイ 56．自作ゲームと，ほかの作者の作品は別に数えます）． 中身はゲームによって大きく違います．地図とタッチ操作がそろったものもあれば，数字がいくつか出るだけのものもあります．アプリの中の各ゲームの紹介に，できることと，まだできないことを書いてあります．
- **自作ゲームを 7 本**入れてあります．ROM を用意しなくても，すぐ遊べます．『[ドグラ・マグラ](https://sayonari.github.io/dogra-magra/)』（夢野久作の小説をまるごと遊ぶ，スーパーファミコンの RPG），『風待ちの砦』（防衛と射撃），『奈落の裏方』（舞台アクション），『ホリダシ』（掘って探す冒険），『ZANZO DRIVE』（横スクロールシューティング），『FamilyBird3』（羽ばたき），『七星セッション』（うまく弾くと楽器が増えていく音楽ゲーム）．
- **ほかの作者の同人ゲームを 25 本**（ファミコン 23，ゲームボーイ 2），再配布の許しを確かめたうえで，変更なしで入れてあります．そのうち11本には専用の下画面を付けました．ゲームボーイの2本は『Tobu Tobu Girl』と『Tobu Tobu Girl Deluxe』です．1本ごとに作者名と使用条件を表示します．[guests/CREDITS.md](guests/CREDITS.md)
- **そのほかの ROM**（`.nes`，`.sfc`，`.smc`，`.gb`，`.gbc`）も動きます．ファミコンでは，下には共通の画面が出て，**歩いた所がそのまま地図になります**．メモ，時計，ボタン，数値さがしもあります．地図は，スクロールするゲームや部屋を移るゲームに向きます．パズルには役立たず，背景が動く場面ではうまくできないことがあります．
- 途中保存，前回の続きから，電池保存，早送り，ボタンの割り当て，正方形の画素と 4:3 の切りかえ，日本語と英語．
- **通信の権限を持ちません．** どこにも何も送りません．

![『風待ちの砦』の 8 つの空と 4 体の大きな嵐](images/kazemachi-stages.png)

『奈落の裏方』は，上で役者が立ち回り，下で舞台の仕掛けを動かすゲームです．2 人で分担しても遊べます．

![『奈落の裏方』の上下の画面](images/naraku-duo.png)

![6 つの演目と大一番](images/naraku-stages.png)

## はじめに読んでください

- **市販ソフトの ROM は入っていません．** 自分で持っているカセットから，USB でパソコンにつなぐ読み取り機などを使って，ご自身で吸い出してください．ネットで配られている ROM は使わないでください．
- 市販ソフトの地図・絵・文字も入っていません．**あなたの ROM から，端末の中で作ります．**

## 配信・動画に使いたい方へ

**配信には，ご自由にお使いください！　まったく問題ありません．** 生配信，ゲーム実況，動画，切り抜き，記事，画面写真，どれも自由です．許可も連絡もいりません．収益があってもかまいません．入っている自作ゲーム 7 本も，絵と曲を含めて同じです．名前やリンクを書く決まりはありませんが，書いてもらえたらうれしいです．

市販のゲームを映すときは，そのゲームの権利を持つ会社の決まりに従ってください．ほかの作者の作品は，それぞれの条件（[guests/CREDITS.md](guests/CREDITS.md)）をご覧ください．

## 入れ方

1. Releases のページから APK をダウンロードし，端末で開きます．「提供元不明のアプリ」の許可を求められたら，そのときだけ許可します．
2. フタガメンを起動します．入っているゲームは，このまま遊べます．
3. 自分の ROM を足すときは，`.nes`，`.sfc`，`.smc`，`.gb`，`.gbc`（または，それらの入った `.zip`）を端末か SD カードの好きなフォルダに入れ，アプリでそのフォルダを選びます．ファイル名は何でもかまいません．中身（CRC32）で見分けます．決まった版だけに対応しているゲームもあります．
4. ゲームの一覧を開いている間に，地図や絵を 1 本ずつ作ります．多くは数秒，長いものは数分です（いちばん長いもので，仮想端末で約 20 分）．できるまでは共通の下画面で遊べます．遊んでいる間は止まり，一覧に戻ると続きから作ります．

## 対応機種

Android 11 以降，64 ビット ARM（`arm64-v8a`）．

| 機種 | 状態 |
|---|---|
| 画面を 2 つ付けた Android の仮想端末（1200×720 と 960×720，Android 16） | 開発中の確認はこれで行いました |
| Anbernic RG DDS | **実機（Android 16）で，起動と上下 2 画面の表示を確かめました**（0.3.0）．長く遊んだときの様子は確認中です |
| ほかの 2 画面 Android 機 | 2 つ目の画面が，アプリから Android の「ディスプレイ」として見えれば動く見込みです．未確認です |
| 1 画面のスマートフォン・タブレット | 画面を分けて使います．縦持ちは上下，横持ちは左右です |

実機で試した方は，機種名，Android の版，動いた所と動かなかった所を教えてもらえると助かります．

## 操作

| ボタン | 遊んでいるとき | 一覧 |
|---|---|---|
| 十字キー・スティック | 十字キー | 選ぶ |
| A，X | A | A：始める・続きから．X：さがす |
| B，Y | B | B：絞り込みを解く．Y：お気に入り |
| START／SELECT | START／SELECT | START：はじめから．SELECT：場所を移る |
| R | 押している間は早送り | 次の絞り込み |
| L | なし | 前の絞り込み |
| 戻る，パッドのホームボタン | メニュー（保存，読みこみ，リセット，やめる） | なし |

割り当ては設定で変えられます．キーボードも使えます（矢印，X＝A，Z＝B，Enter＝START，右 Shift＝SELECT，Esc＝メニュー）．

## よくある質問

**ゲームが見分けられない．** 版が違うか，中身が変わっている ROM です．その場合も共通の下画面で動きます．対応する CRC32（ファミコンは iNES の頭 16 バイト，スーパーファミコンは頭に付いた 512 バイトがあれば，それを除いたもの）は `games/<id>/game.json` にあります．

**下画面でズルができるのですか．** 読むだけのものが多くあります．武器をタッチで替えるなど，書き込みをするものもありますが，使わなければ何も起きません．

**ほかのエミュレータの保存データは使えますか．** 使えます（0.6.0 から．`.sav` と `.srm`）．取り込む前に，いまの記録を自動で控えます．

**RetroArch のコアとして使えますか．** 使えません．改造した Mesen，Supafaust，SameBoy を組み込んだ，独立したアプリです．

## 組み立て方

必要なもの：Python 3.10 以上，Python **3.13**（Chaquopy が組み立ての途中で使います），JDK 17 以上，Android SDK（platform 36，NDK `28.2.13676358`，CMake `3.31.6`）．macOS（Apple シリコン）で開発しました．Linux と Windows では試していません．

```sh
python3 -m pip install -r requirements.txt
export JAVA_HOME=/path/to/jdk
export ANDROID_HOME=/path/to/android-sdk
core/build_android.sh          # Mesen の決まった版を取得し，core/mesen.patch を当てて libmesen.so を作る
core/build_sfc.sh android      # スーパーファミコン（Supafaust）
core/build_gb.sh android       # ゲームボーイ（SameBoy）
tools/apk.sh debug             # android/app/build/outputs/apk/debug/app-debug.apk ができる
```

`python3.13` が `PATH` に無いときは，`android/gradle.properties` に `buildPython=/path/to/python3.13` を足してください．配布用の署名は [CONTRIBUTING.ja.md](CONTRIBUTING.ja.md#配布用の組み立て) にあります．

端末なしで，Mac で下画面を試すには：

```sh
core/build_mac.sh                     # スーパーファミコンは core/build_sfc.sh，ゲームボーイは core/build_gb.sh
cp /path/to/your.nes roms/smb.nes     # roms/<id>.nes という名前で置く（games/<id>/game.json を参照）
python3 tools/make.py smb             # 素材づくりの手順を動かし，dist/themes/… を作る
python3 tools/play.py smb             # http://localhost:8765/_play を開く
```

## ほかのゲームの下画面を足す

1 本のゲームは 1 つのフォルダです．メモリの番地の表，下画面を描く小さな JavaScript，必要なら ROM から絵を作る Python のスクリプトが入ります．**[docs/ADD_GAME.md](docs/ADD_GAME.md)** と [CONTRIBUTING.ja.md](CONTRIBUTING.ja.md) を見てください．

| フォルダ | 中身 |
|---|---|
| `android/` | アプリ（Java，少しの C++，アプリ自身の画面の HTML） |
| `web/` | ブラウザ版．`core/build_web.sh` と `core/build_web2.sh` のあと，`python3 web/builder/tools/fetch_pyodide.py` と `python3 web/build.py` |
| `guests/` | ほかの作者の作品．変更なしで，それぞれの使用条件つき |
| `core/` | Mesen，Supafaust，SameBoy を取得するスクリプトと，それぞれへの変更 |
| `lib/ds.js`，`lib/vram.js` | 下画面が使う部品．`vram.js` は，動いているゲームの絵をその場で写す部品 |
| `games/<id>/` | 対応ゲームごとのフォルダ．`NOTES.md` に番地と，その確かめ方 |
| `originals/` | 自作ゲーム（ソースつき．`dogra` だけは ROM と下画面のみで，GPL とは別の作品） |
| `tools/` | 組み立てと解析の道具 |

## 作り方について

**作者：大学教員 西村良太／さよなりω**．企画，方針，判断をしました．

**実際の作業は AI がしました．** 設計，プログラム，番地の調査，下画面，自作ゲーム（絵・曲・文），試験，文書の大半は，Anthropic の Claude（Claude Code）が作りました．OpenAI の Codex も，一部の下画面，下画面の英語辞書の多く，プログラムの点検を受け持ちました．エミュレータの中身は，人の手で書かれた [Mesen](https://github.com/SourMesen/Mesen)，[Supafaust](https://github.com/libretro/supafaust)，[SameBoy](https://github.com/LIJI32/SameBoy) です．番地は，エミュレータでゲームを動かし，画面と値を見比べて確かめました．多くは自動の試験で，全部のゲームを人が最後まで遊んだわけではありません．確かめていないことは，各 `NOTES.md` に「未検証」と書いてあります．まちがいが残っているはずです．見つけたら，Issue で教えてください．

## ライセンス

フタガメンは，**GNU 一般公衆利用許諾書（GPL）第3版，またはそれ以降の版**で公開するフリーソフトウェアです（[LICENSE](LICENSE)）．[Mesen](https://github.com/libretro/Mesen)（Copyright © 2014-2019 M. Bibaud，GPLv3），[Supafaust](https://github.com/libretro/supafaust)（Copyright © 2015-2021 Mednafen Team，GPL 第2版以降），[SameBoy](https://github.com/LIJI32/SameBoy)（Copyright © 2015-2026 Lior Halphon，Expat License）を，それぞれ改変したものを含みます．使っているものの一覧は [NOTICE](NOTICE)，全文は [`licenses.txt`](android/app/src/main/assets/licenses.txt) とアプリの設定画面にあります．

`profile.json`，`theme.json`，入口の `updateData` は，EmuLnk でも下画面を使えるように，EmuLnk のファイル形式に合わせてあります．EmuLnk のプログラムは含みません．

## 商標

**フタガメンは無料です．将来もお金を求めることはありません．** アプリ本体は GPLv3 です．`originals/dogra/`（『ドグラ・マグラ』）は GPL とは別の作品で，条件は同じ場所の `LICENSE` に書いてあります．`guests/` に入っているほかの作者の作品は，それぞれの使用条件による別の作品で，条件はアプリの中と `guests/CREDITS.md` に書いてあります．**このアプリやその一部を売る人は，非営利の条件が付いた作品（`"nc": true`）を必ず外してください**（外し方は `guests/README.md`）．収録された作品の作者の方で，外してほしいという場合は，Issue でお知らせください．すぐに外します．

ファンによる非公式のソフトウェアです．任天堂，ゲーム会社各社，Anbernic，Mesen，Supafaust，SameBoy，EmuLnk の作者とは関係がなく，承認も受けていません．作品名・製品名は各社の商標で，何に対応しているかを示すためだけに使っています．
