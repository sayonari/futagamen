# ジム・パワー（games/jimpower）調査メモ

対象 ROM：`roms/jimpower.nes`（Jim_Power_-_The_Lost_Dimension_PD_2021）（マッパー 4，PRG 256KB / CHR 256KB，NES 2.0 ヘッダ，ヘッダを除いた CRC32 = BC45F99E）．
起動して確かめた：PIKO のロゴ →「UNLOCKED!」→ タイトル「JIM POWER THE LOST DIMENSION」．1993 年に開発中止になったファミコン版を，Piko Interactive が 2021 年に完成させて出した横スクロールのアクション．
タイトルで START → 難しさ（NORMAL／HARD．左右）→ START で「LEVEL 1-1 FORGOTTEN PATH」から始まる．画面上部に POW（4 マス），SCORE，GUN（4 マス）．
**敵・とげに 1 回当たるとすぐ GAME OVER**（CONTINUE／END．CONTINUE すると得点 0 から）で，残機の表示は無い．

## 画面
- プレイ：得点（大きく），自己ベストとの差，この挑戦の時間，挑戦した回数，やられた回数
- きろく：記録帳（1 回の挑戦を 1 ゲームとして，得点・ミス・時間を残す）
- 書き込みはしない

## 番地表（CPU RAM．実測）
| 番地 | 内容 | 確かめ方 |
|---|---|---|
| $041A〜$041F | 得点 6 桁（上の桁から．1 バイト 1 桁） | 画面の 000010→20→30，000031，000072 と一致 |
| $046A | プレイ中＝1（タイトル・LEVEL の表示・GAME OVER では 0．やられている最中は 1） | 5 場面で値を比べた |
| $0004 | 生きている＝1（やられた瞬間に 0） | 同上．やられ中 0 |

## 確かめたこと
- `python3 games/jimpower/play_shots.py a n0 500`（プレイ中：得点 31 が上画面と一致），`b n0 1700`（とげでやられて GAME OVER → 記録帳に 1 件：72 点，ミス 1）
- 確認用の場面 n0（NORMAL で始めた直後）：`tools/explore.py jimpower … --save s0` でタイトルまで進め，左（NORMAL）→ START

## 未検証・できなかったこと
- **面（LEVEL）の番号，POW・GUN の残り，体力の番地は決められなかった**．自動操作では 1-1 の途中までしか進めず，POW・GUN が変わる場面を作れなかった．候補：$0455／$0456（プレイ中 4，やられ中 2，GAME OVER 0）は未確認のため使っていない
- 残機：画面に表示が無く，1 回で GAME OVER になることだけ確認（NORMAL・HARD とも）
- 実機（RG DDS）では未検証

## 出典
- 番地は自前の実測
