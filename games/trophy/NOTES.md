# Trophy（games/trophy）調査メモ

対象 ROM：`roms/trophy.nes`（Trophy (W)）（マッパー 4，PRG 512KB / CHR 256KB，ヘッダを除いた CRC32 = F61F3B0A）．
起動して確かめた：物語の文（PLANET GEARUS 9 …）→ タイトル「TROPHY」（START GAME／CONTINUE GAME，COPYRIGHT (C) 2020 THE 6502 COLLECTIVE）．2020 年に出たファミコン用の新作で，ロックマンふうの横スクロールのアクション．
START GAME → 面えらび（4 つの絵）→「CARNIVAL ☠×3」→ 面が始まる．画面左上に体力の縦の棒．やられると「☠×2」…，×0 でやられると GAME OVER（CONTINUE／END／PASSWORD）．

## 画面
- プレイ：いまの面の名前（大きく），残機，この面でやられた回数とこの面の時間，合計のやられた回数，面ごとの回数の一覧
- めんべつ：面ごとの挑戦回数・ミス
- 書き込みはしない

## 番地表（CPU RAM．実測）
| 番地 | 内容 | 確かめ方 |
|---|---|---|
| $06A2 | 残機（タイトルでは 0．GAME OVER で $FF） | 画面の ☠×3 → ×2 → ×1 → ×0 と一致．GAME OVER で $FF，CONTINUE で 3 |
| $06A1 | 面の番号（0＝CARNIVAL，1＝QUARRY） | CARNIVAL で 0，GAME OVER のあと QUARRY に入ると 1（画面の面の名前と一致） |
| $06A0 | 面の中＝0・$FF 以外（CARNIVAL で 13，QUARRY で 12．タイトル・面えらびは 0，切りかえ中は $FF） | 起動から 1 コマずつ追った |

## 確かめたこと
- `python3 games/trophy/play_shots.py a s0 1000`（CARNIVAL で 2 回やられた時点：残機 1・やられた 2 が上画面の進み方と一致），`b s0 4720`（CARNIVAL で 4 回 → GAME OVER → QUARRY で 2 回：面べつの記録に CARNIVAL 4，QUARRY 2）
- 確認用の場面 s0（CARNIVAL の開始直後）：`tools/explore.py trophy boot.png "w:100 w:200 w:200 start:5 w:120 start:5 w:120 start:5 w:120 a:5 w:120 a:5 w:120 w:200 right:60 a:10 right:60 b:10 right:60 w:60" --save s0`

## 未検証・できなかったこと
- **体力の番地は見つけていない**．自動操作では穴に落ちてやられるばかりで，体力の棒が減る場面を作れなかった（$06A8 は 3→2→1 と動くが，増えたり戻ったりするので体力ではない．使っていない）
- **得点は無い**（画面に得点の表示が無いゲーム）．記録帳の得点の欄は使っていない
- 面の番号 2・3（面えらびの残り 2 つ）の名前は確認していない（下画面では STAGE 3／STAGE 4 と出る）
- 面クリアを見分ける番地は調べていない（「クリア」「最速クリア」の欄は 0 のまま）
- PASSWORD でつづきから始めた場合は未確認
- 実機（RG DDS）では未検証

## 出典
- 番地は自前の実測
