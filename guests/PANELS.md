# 下画面を専用に作ると楽しそうな5本（案．まだ作っていない）

番地の確かさ：◎＝この ROM で値を読んで確かめた　○＝作者がこの ROM と一緒に公開した番地の表にある　△＝ソースの名前だけ．番地はこれから探す

どれも ROM は変えず，メモリの読み書きだけで作る．絵は自作する（作品から抜き出さない）．答えを見せる機能は，押したときだけにする．

## 1. Ghosts And Graves：墓地を指で触って解く
- 画面：大きな盤をそのまま下に出し，マスを触ると「幽霊→掘った印→空き」と替わる．行と列の残り数，隣り合ってはいけないマスの薄い色分け，仮置きの色（仮定を試して一度に戻せる），問題選びの一覧（世界 25×28 問の進み具合）
- 相性：十字キーでの移動がなくなり，紙のパズルの手軽さになる．700問あるので長く遊べる
- 番地 ◎：公開版のコミットを ca65 で組み立てると，公開 ROM と1バイトも違わない物ができた．よってラベルの番地はすべて使える．`LevelWidth` $37，`LevelHeight` $36，`CursorX/Y` $60/$61，`LevelBoard` $0600（正解つきの盤），`PlayerBoard` $066E（自分の盤），`CurrScreen` $7B，`TimerSeconds` $28，`TimerMinutes` $2A，記録は $6000〜
- やり方：盤へ直接書くと絵が替わらないおそれがあるので，カーソルの番地を書いてから A を押す形がよい

## 2. Lan Master：配線を触って回す
- 画面：12×12 の配線盤．部品を触ると回り，電気が通った線が光る．つながったパソコンの数，残り時間，面ごとの合言葉を自動で控える帳面
- 相性：もともと「マスを選んで回す」だけなので，指にいちばん合う．作る手間も小さい
- 番地 ◎（値は一部を確認）：`GAME_MAP` $0300（16×16 の並び．実際の盤と一致），`GAME_TIME` $D4，`GAME_LEVEL` $D7．○（ソースに番地が直に書かれている）：`GAME_CHECK` $0400（通電の印．中断中は別の用途に使われる），`GAME_CUR_DX/DY` $E4/$E3，`GAME_ROTATE_X/Y` $E0/$DF，`GAME_ONLINE` $D5，`GAME_CODE` $D9（4バイト）

## 3. Thwaite：花火を指で打ち上げる
- 画面：夜空の照準盤．触った所へ照準が飛んで花火が上がる．左右の発射台の残り弾，町の家の無事・被害，次の攻撃までの時間，1週間の進み
- 相性：原作がマウスに対応しているほど「狙った所を指す」遊びで，十字キーより指が断然楽しい
- 番地 △：`crosshairXHi/YHi`，`siloMissilesLeft`（2つ），`housesStanding`（12），`missileXHi/YHi`・`missileType`・`missileTarget`，`gameState`，`gameDay/gameHour`，`enemyMissilesLeft`．十字キーで照準を動かした前後の差で見つけられるはず
- 気をつけること：点滅の注意（warnJa）を先に出す．下画面は点滅させない

## 4. Annalog：機械の命令を指で書く
- 画面：左に「歩いた所の地図」（自動地図がそのまま使える），右に機械の命令表．最大16行の命令を部品のように並べ替え，いま動いている行が光る．前に書いた命令の控えと貼り付け
- 相性：遊びの芯が「小さな画面での命令書き」なので，下に広く出す効果がいちばん大きい．5本の中で最も作りがいがあり，手間も最大
- 番地 △：`Ram_Console_sProgram`（編集中の命令．1命令2バイト），`Zp_ConsoleInstNumber_u8`，`Zp_ConsoleFieldNumber_u8`，`Zp_ConsoleMachineIndex_u8`，`Ram_MachinePc_u8_arr`，`Ram_MachineRegA_u8_arr`，`Sram_LastSafe_eRoom`，`Ram_Minimap_u16_arr`．番地を出すにはソースの組み立てが要る（ソース付属の変換プログラムを動かすので，中身を読んでから）
- まず自動地図だけで出し，命令表は後から足すのがよい

## 5. Pwn Adventure Z：生き残りのかばん
- 画面：持ち物の一覧（触って持ち替え），作れる道具，歩いた画面のます目の地図（森・洞くつ・下水道），体力・お金・鍵の数，襲撃の残り時間
- 相性：原作は持ち物を開くたびに戦いが途切れる．下に常に出ると探索が続けやすい
- 番地 ○（作者が zip に入れた，この ROM の番地の表による．◎＝値も確認）：◎ `player_x/y` $DF/$E0，◎ `player_health` $E3，◎ `cur_screen_x/y` $BF/$C0，`inside` $C1，`inventory_count` $26，`inventory` $27〜，`equipped_weapon` $BB，`gold` $CF〜，`key_count` $03A5，`horde_active` $D5，`horde_timer` $D7，`overworld_visited` $03BB（88バイト），`mine_visited` $0413，`sewer_visited` $046B
- 気をつけること：素材は CC BY-NC-SA 4.0．原作の絵を下画面に使うと，その絵にも同じ条件（非営利・同じ条件での公開）が付くので，絵は自作する

## 次の候補
- FINes：魚1匹ずつの健康・空腹・年齢の帳面（`fish_health`，`fish_hunger`，`fish_owned_age`，`fish_type` …△．最大数ぶんの並び）．眺める道具として相性がよい
- Steel Fortress は「改変禁止」なので，専用の画面を作る前に作者の考えを確かめるのが安全．今回は選ばなかった
