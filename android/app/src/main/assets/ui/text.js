// 画面に出す文はすべてここ．[日本語, 英語]．{x} は差しこみ．
// アプリ名が決まったら appName を書きかえ，ui.js の LOGO（文字の図形）も合わせて直す．
var TEXT={
appName:['フタガメン','FUTAGAMEN'],
tagline:['いつものゲームに，もう一枚．','One more sheet for the games you know.'],
// 絞り込み
f_all:['すべて','All'],f_recent:['さいきん','Recent'],f_fav:['おきにいり','Favorites'],f_touch:['タッチ操作','Touch'],f_original:['すぐ遊べる','Ready to play'],f_norom:['ROMがまだ','No ROM'],
search:['さがす','Search'],sort:['ならべる','Sort'],settings:['設定','Settings'],
s_kana:['五十音の順','By name'],s_recent:['さいきん遊んだ順','Recently played'],s_played:['長く遊んだ順','Most played'],s_kind:['種類ごと','By kind'],s_sys:['機種ごと','By system'],
// 種類
act:['アクション','Action'],stg:['シューティング','Shooter'],puz:['パズル','Puzzle'],rpg:['ロールプレイング','Role-playing'],adv:['アドベンチャー','Adventure'],spo:['スポーツ','Sports'],fgt:['格闘','Fighting'],etc:['そのほか','Other'],
act_:['アク','ACT'],stg_:['撃つ','STG'],puz_:['解く','PUZ'],rpg_:['旅','RPG'],adv_:['読む','ADV'],spo_:['競う','SPT'],fgt_:['闘う','FGT'],etc_:['他','ETC'],
// ゲームの操作
resume:['つづきから','Continue'],launch:['はじめから','New game'],play:['あそぶ','Play'],fav:['おきにいり','Favorite'],needRom:['ROMを入れる','Add ROM'],
hintA:['決める','OK'],hintB:['もどる','Back'],hintStart:['はじめから','New game'],hintSelect:['ほかの操作','More'],hintLR:['しぼりこみ','Filter'],
restartQ:['はじめから遊びますか','Start a new game?'],restartT:['自動保存の「つづき」は，新しいゲームで上書きされます．自分で保存した枠は消えません．','The automatic save will be replaced by the new game. Slots you saved yourself are kept.'],
yesNew:['はじめから遊ぶ','Start new game'],cancel:['やめる','Cancel'],close:['とじる','Close'],back:['もどる','Back'],
// 紹介（上画面）
about:['このゲーム','About this game'],can:['2画面でできること','On the second screen'],cant:['まだできないこと','Not yet / good to know'],vers:['動く版：{v}','Works with: {v}'],playedT:['遊んだ時間','Time played'],lastT:['さいごに遊んだ日','Last played'],never:['まだ遊んでいません','Not played yet'],
touchOk:['下画面のタッチで操作できます','Touch controls on the lower screen'],original:['オリジナル作品','Original game'],guest:['ほかの作者の作品','By another author'],ab3:['作者：大学教員 西村良太／さよなりω．制作の中心は Claude Code です．このアプリは無料で，将来もお金を求めることはありません．','By Ryota Nishimura / Sayonari ω, built mainly with Claude Code. This app is free and will never ask for money.'],ab5:['配信や動画には，ご自由にお使いください．許可も連絡もいりません．市販のゲームを映すときは，そのゲームの会社の決まりに従ってください．','Feel free to use this app in streams and videos. No permission needed. When you show a commercial game, follow the rules of the company that owns it.'],ab4:['同梱の「ほかの作者の作品」には，お金もうけに使えない条件の物があります．このアプリやその一部を有料で配る人は，その作品を外してください．','Some included games by other authors are licensed for non-commercial use only. If you charge for this app or any part of it, remove those games first.'],ownCredit:['作：大学教員 西村良太／さよなりω（制作：Claude Code ほか AI）　GPLv3','By Ryota Nishimura / Sayonari ω (made with Claude Code and other AI). GPLv3'],noRomS:['ROM がまだ入っていません','ROM not added yet'],noRomT:['下画面の「ROMを入れる」から手順を見られます．','Choose “Add ROM” on the lower screen to see how.'],
noTheme:['下画面はまだありません．上画面だけで遊べます．','No lower screen yet. You can still play on the upper one.'],
min:['分','min'],hour:['時間','h'],today:['きょう','Today'],yesterday:['きのう','Yesterday'],daysAgo:['{n}日前','{n} days ago'],date:['{m}月{d}日','{m}/{d}'],
games:['{n}本','{n} games'],
// 空のとき
e_all:['まだ何もありません','Nothing here yet'],e_allT:['ROM の場所を選ぶと，対応するゲームがここに並びます．','Choose your ROM folder and supported games will line up here.'],
e_recent:['さいきん遊んだゲームはありません','No recent games'],e_recentT:['遊んだゲームが，新しい順にここへ並びます．','Games you play will line up here, newest first.'],
e_fav:['おきにいりはまだありません','No favorites yet'],e_favT:['ゲームを選んで「おきにいり」を押すと，背の角が折れて，ここに集まります．','Select a game and press Favorite. Its corner folds down and it gathers here.'],
e_touch:['タッチで操作できるゲームはありません','No touch games'],e_touchT:['ROM を入れると増えます．','Add ROMs to see more.'],
e_original:['同梱の作品はありません','No included games'],e_originalT:['この版には入っていません．','None are included in this version.'],
e_norom:['ROM は全部そろっています','Every ROM is here'],e_noromT:['足りないものはありません．','Nothing is missing.'],
showAll:['すべてを見る','Show all'],
// 検索
searchHint:['題名を，かなで入れてください','Type part of a title'],found:['{n}本','{n} found'],none:['見つかりません','No match'],del:['1字けす','Delete'],clear:['全部けす','Clear'],toAbc:['ABC 123','ABC 123'],toKana:['かな','かな'],
// ROM の案内
romT:['自分の ROM を入れる','Add your own ROM'],romFor:['「{t}」の ROM が見つかっていません','The ROM for “{t}” was not found'],
nes:['ファミコン','Famicom / NES'],sfc:['スーパーファミコン','Super Famicom / SNES'],gb:['ゲームボーイ','Game Boy'],
rom1:['自分で持っているカセットから ROM を吸い出す','Dump a ROM from a cartridge you own'],rom1s:['USB でパソコンにつなぐ読み取り機などを使います．拡張子は .nes（スーパーファミコンは .sfc .smc，ゲームボーイは .gb .gbc）です．市販ソフトの ROM は入っていません．','For example, use a cartridge reader that connects to your PC over USB. The file ends in .nes (.sfc or .smc for Super Famicom, .gb or .gbc for Game Boy). No commercial ROMs are included. Dedicated screens are matched to Japanese and many US versions.'],
rom2:['端末か SD カードのフォルダに入れる','Copy it to a folder on the device or SD card'],rom2s:['フォルダはどこでもかまいません．ファイル名もそのままで使えます．','Any folder will do, and any file name is fine.'],
rom3:['そのフォルダを，このアプリで選ぶ','Choose that folder in this app'],rom3s:['中身を調べて，対応するゲームを自動で見分けます．','The app checks the files and recognizes supported games.'],
pick:['ROM の場所を選ぶ','Choose ROM folder'],
// 最初の案内
w1:['ROM の場所を選ぶ','Choose your ROM folder'],w1s:['自分の ROM が入ったフォルダを選びます．中身を変えたり，外へ送ったりはしません．','Pick the folder with your own ROMs. Files are never changed or sent. Dedicated screens are matched to Japanese and many US versions; others get a general screen.'],
w2:['素材を作る','Prepare the sheets'],w2s:['地図や絵を，あなたの ROM からこの端末の中で作ります．','Maps and pictures are made from your ROMs, on this device.'],
w3:['遊ぶ','Play'],w3s:['棚から一本選ぶと，上の画面で開きます．','Pull one from the shelf and it opens on the upper screen.'],
later:['あとで','Later'],goShelf:['棚を見る','Go to the shelf'],
// 素材づくり
rebuild:['素材を作り直す','Prepare sheets again'],rebuildS:['作れなかったゲームを，もう一度試します','Retry games that could not be prepared'],again:['もう一度','Retry'],building:['素材を作っています','Preparing sheets'],buildNg:['「{t}」の素材を作れませんでした．共通の画面で遊べます','Could not prepare {t}. The common panel is available.'],buildDone:['素材ができました','All sheets are ready'],buildNote:['とじても，うしろで続けます．遊んでいる間は止まり，棚にもどると続きから作ります．','You can close this. Work continues in the background, pauses while you play, and resumes on the shelf.'],buildCount:['{d} / {t}','{d} / {t}'],
// 設定
c_pic:['画面','Screen'],c_pad:['ボタン','Buttons'],c_snd:['音と明るさ','Sound & light'],c_data:['データ','Data'],c_about:['このアプリ','About'],
swap:['ゲームを出す画面','Show the game on'],up:['上','Upper'],down:['下','Lower'],
shape:['画の形','Picture shape'],square:['正方形の画素','Square pixels'],tv:['4:3','4:3'],
look:['画の味','Picture look'],raw:['そのまま','Clean'],crt:['ブラウン管ふう','Tube TV'],
volume:['音量','Volume'],light:['下画面の明るさ','Lower screen brightness'],buzz:['振動','Vibration'],on:['あり','On'],off:['なし','Off'],
langT:['ことば / Language','Language / ことば'],romPlace:['ROM の場所','ROM folder'],choose:['選びなおす','Change'],log:['操作の記録','Input log'],logS:['不具合を調べるときに使います．自動では送りません．','Helps when tracking down a problem. It is never sent automatically.'],export:['書き出す','Export'],exported:['書き出しました','Exported'],guide:['はじめの案内','First steps'],see:['もう一度見る','Show again'],
padT:['変えたいボタンを選び，そのあと割り当てたいボタンを押します．','Select a button to change, then press the one you want to use.'],
k_a:['A','A'],k_b:['B','B'],k_select:['SELECT','SELECT'],k_start:['START','START'],k_up:['上','Up'],k_down:['下','Down'],k_left:['左','Left'],k_right:['右','Right'],k_menu:['メニューを開く','Open menu'],k_fast:['早送り','Fast forward'],
padReset:['はじめの割り当てに戻す','Restore defaults'],std:['標準','Default'],learn:['「{k}」にするボタンを押してください','Press the button to use for “{k}”'],learnS:['{n} 秒でやめます','Cancels in {n} s'],unavailable:['この版では使えません','Not available in this version'],
scan:['ROM を調べています','Checking files'],scanNone:['対応する ROM が見つかりませんでした','No supported ROMs were found'],scale:['画の大きさ','Picture size'],int:['くっきり','Sharp'],full_:['いっぱい','Fill'],
k_a2:['A（もう1つ）','A (second)'],k_b2:['B（もう1つ）','B (second)'],k_r:['早送り（押す間）','Fast forward (hold)'],k_rew:['巻き戻し（押す間）','Rewind (hold)'],noKey:['なし','None'],keyUsed:['そのボタンは「{k}」で使っています','That button is already used for “{k}”'],
rewT:['巻き戻し','Rewind'],rewS:['押している間，30 秒ほど前まで戻れます．はじめは L2．ファミコンとゲームボーイは L1 でも戻せます．','Hold to go back up to about 30 seconds. L2 by default. On NES and Game Boy, L1 also works.'],
ab1:['このアプリは自由なソフトウェアです．GNU General Public License バージョン 3（GPLv3）のもとで，だれでも使い，調べ，直し，配ることができます．保証はありません．','This app is free software. Under the GNU General Public License version 3 (GPLv3), anyone may use, study, change and share it. It comes with no warranty.'],
ab2:['ゲームソフトは入っていません．各作品の題名は，それぞれの権利者のものです．このアプリは，ゲーム会社の公式の製品ではありません．','No commercial games are included. Titles belong to their respective owners. This app is not an official product of any game company.'],
used:['使っているソフト','Software used'],u_mesen:['ゲームを動かす部分（libretro 版を改造）','Emulation core (modified libretro version)'],u_lib:['コアとアプリをつなぐ決まり','Interface between core and app'],license:['ライセンスの全文','Full license text'],version:['版','Version'],
// 中断メニュー
paused:['ひとやすみ','Paused'],cont:['つづける','Resume'],fast:['早送り','Fast forward'],reset:['はじめから','Restart'],quit:['棚へもどる','Back to shelf'],
rew:['巻き戻し','Rewind'],rewHold:['押している間','Hold'],rewNow:['{n} 秒 前','{n} s back'],rewLeft:['あと {n} 秒','{n} s left'],rewEnd:['ここまでです','The oldest point'],rewNone:['まだ戻れません','Nothing yet'],rewOffS:['設定で「なし」','Off in Settings'],rewDone:['ここから遊べます．「つづける」を押してください','Ready. Press Resume to play from here'],
save:['保存する','Save'],load:['読みこむ','Load'],auto:['自動','Auto'],empty:['あき','Empty'],saved:['保存しました','Saved'],
overQ:['枠 {n} に上書きしますか','Replace slot {n}?'],overT:['{d} の保存は消えます．','The save from {d} will be lost.'],over:['上書きする','Replace'],
loadQ:['{n} を読みこみますか','Load {n}?'],loadT:['いまの場面は消えます．残したいときは，先に保存してください．','Your current position will be lost. Save it first if you want to keep it.'],slotN:['枠 {n}','slot {n}'],autoN:['自動保存','the automatic save'],
resetQ:['はじめからやり直しますか','Restart the game?'],resetT:['本体のリセットと同じです．保存した枠は消えません．','This works like the reset button. Your saved slots are kept.'],
quitQ:['棚へもどりますか','Go back to the shelf?'],quitT:['いまの場面は自動で保存され，「つづきから」で戻れます．','Your position is saved automatically. Choose Continue to return.'],
// セーブデータ（カセットの電池で残る記録）の取り込みと書き出し
sv:['セーブデータ','Save data'],svS:['「{t}」の記録を，ほかの機器とやりとりします（.sav／.srm）','Move the save of “{t}” to or from other devices (.sav / .srm)'],svNoSel:['先に棚でゲームを選んでください','Choose a game on the shelf first'],svOpen:['ひらく','Open'],
svP:['ゲームの中でセーブした記録（カセットの電池で残る物）です．','The save made inside the game, kept by the cartridge battery.'],svNow:['いまの記録','Current save'],svLook:['調べています…','Checking…'],svNone:['まだありません','No save yet'],svNoBat:['このゲームには，電池で残る記録がありません','This cartridge has no battery save'],svBytes:['{n} バイト','{n} bytes'],svClock:['時計つき','with clock'],
svIn:['セーブデータを取り込む','Import save data'],svInS:['.sav か .srm．いまの記録は，先に控えます','.sav or .srm. Your current save is backed up first'],svOut:['セーブデータを書き出す','Export save data'],svOutS:['ほかのエミュレータでも読める形です','Other emulators can read it'],
svQ:['このセーブデータを取り込みますか','Import this save data?'],svT:['「{f}」を取り込みます．いまの記録（{d}）と「つづきから」は控えに残り，いつでも戻せます．保存した枠 1〜9 はそのままです．','“{f}” will be imported. Your current save ({d}) and the Continue point are kept as a backup you can restore. Slots 1–9 are not changed.'],svT0:['「{f}」を取り込みます．「つづきから」があれば控えに残します．保存した枠 1〜9 はそのままです．','“{f}” will be imported. Any Continue point is kept as a backup. Slots 1–9 are not changed.'],svNoClock:['このファイルに時計は入っていないので，時計はいまのまま進みます．','The file has no clock data, so the clock keeps its current time.'],svYes:['取り込む','Import'],
svBks:['控え','Backups'],svBksS:['取り込む前の記録です．新しい順に 9 つと，いちばん初めの 1 つを残します','Your saves from before each import: the 9 newest and the very first'],svBkOf:['記録：{d}','Save: {d}'],svBkNo:['記録なし','No save'],svBkCont:['つづきから','Continue'],svBack:['これに戻す','Restore'],svBackQ:['この控えに戻しますか','Restore this backup?'],svBackT:['{d} に取った控えに戻します．いまの記録も控えに残すので，やり直せます．','Restores the backup made {d}. Your current save is backed up too, so you can undo this.'],
sv_done:['取り込みました．「はじめから」で始め，ゲームの中の続きを選んでください','Imported. Start a new game and choose Continue in its own menu'],sv_back:['控えに戻しました','Backup restored'],sv_out:['書き出しました','Exported'],
sv_size:['大きさが合わないので，取り込みませんでした（このゲームは {want} バイト，選んだ物は {got} バイト）','Not imported: wrong size (this game uses {want} bytes, the file has {got})'],sv_kind:['取り込めるのは .sav と .srm です．「{file}」は取り込みませんでした','Only .sav and .srm can be imported. “{file}” was not imported'],sv_blank:['中身が空なので，取り込みませんでした','Not imported: the file is blank'],sv_none:['このゲームには，電池で残る記録がありません','This cartridge has no battery save'],sv_norom:['ROM を読めませんでした．ROM の場所を選び直してください','The ROM could not be read. Please choose the ROM folder again'],sv_read:['ファイルを読めないか，大きすぎます．取り込みませんでした','Not imported: the file cannot be read or is too large'],sv_write:['書き出せませんでした．空き容量と場所を確かめてください','Could not export. Check the location and free space'],sv_nospace:['空き容量が足りないので，何も変えませんでした','Not enough free space. Nothing was changed'],sv_empty:['まだ記録が無いので，書き出せません','There is no save to export yet'],sv_noback:['この控えは読めませんでした','This backup could not be read'],sv_nopick:['この端末にはファイルを選ぶ画面がありません','This device has no file picker'],
saveHint:['保存する枠を選んでください','Choose a slot to save in'],loadHint:['読みこむ枠を選んでください','Choose a slot to load']
};
