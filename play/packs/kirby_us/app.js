/* 星のカービィ 夢の泉の物語 2画面目
 *  ストック … コピー能力を3つまでしまっておける．今の能力の名前・使い方，体力，残機，得点，レベルと扉
 *  とびら   … レベルごとの扉（ステージ）の一覧とクリア・スイッチ・ボスの達成状況
 *  ずかん   … これまでに手に入れたコピー能力の一覧（タッチで説明）
 *
 * ストックのしくみ（くわしくは NOTES.md）
 *  全メモリが読み書きできる環境（DS.ext）では，タッチした瞬間に能力が替わる／しまえる．カービィの動きの脚本（$6000〜 側）を
 *  「形（$05E0）を見て始め直す所」（PRG バンク $14 の $A0A3．扉をくぐったあとゲーム自身が通る所）へ戻し，新しい能力・形・回数と同じコマに書く．
 *  従来の環境では，次のように場面ごとに使い分ける．
 *  カービィの動きを決めている中身は $6000〜 側にあって下画面からは書けない．書けるのは次の3か所だけなので，場面ごとに使い分ける．
 *   (1) $05E3（今の能力）… 「汎用の形」（$05E0＝2）の能力どうしなら，書き換えるだけでその場で入れ替わる
 *   (2) $05E2/$05E8（口の中の敵の能力・回数）… すっぴんのときに書いておくと，次に何かを飲み込んだときその能力になる
 *   (3) $05EA〜$05EC（部屋に入るとき渡す能力）… 書いておくと，次に扉をくぐったときその能力（または すっぴん）になる
 *  しまう側は，セレクトで外した能力を下画面が受け取る（すぐ）か，(3) で次の扉のときにしまう．
 */
(function () {
  "use strict";
  var W = 320, H = 240, NONE = 0xFF, EE = 0xEE;
  var TABS = ["ストック", "とびら", "ずかん"], tab = +(DS.q.get("tab") || 0);
  // 能力：n＝名前，f＝持っているときの形（$05E0．2＝汎用），c＝使える回数（$0598），d＝使い方
  var AB = [
    { n: "ファイア", f: 2, d: "B を押しているあいだ口から火をふく．導火線に火をつけられる．" },
    { n: "スパーク", f: 2, d: "B を押しているあいだ体のまわりに電気をまとう．近づく敵に強い．" },
    { n: "カッター", f: 2, d: "B でブーメランを投げる．行って戻ってくるので2回当たる．" },
    { n: "ソード", f: 3, d: "B で剣を振る．空中や水の中でも振れる．" },
    { n: "バーニング", f: 2, d: "B で火の玉になって横へ突進する．突進中は敵をつらぬく．" },
    { n: "レーザー", f: 2, d: "B でまっすぐ飛ぶ光線をうつ．坂に当たるとはね返る．" },
    { n: "マイク", f: 2, c: 3, d: "B で大声．画面の中の敵をまとめて倒す．使えるのは3回まで．" },
    { n: "ホイール", f: 2, d: "B でタイヤになって走る．走っているあいだは体当たりで倒せる．反対を押すと向きを変える．" },
    { n: "ハンマー", f: 4, d: "B で大きなハンマーをたたきつける．クイを打ちこめる．" },
    { n: "パラソル", f: 5, d: "かさが頭の上を守る．B でたたく．落ちるときはゆっくり降りる．" },
    { n: "スリープ", f: 7, d: "ねむってしまい，しばらく動けない．ストックにはしまえない．" },
    { n: "ニードル", f: 2, d: "B を押しているあいだ全身からトゲを出す．" },
    { n: "アイス", f: 2, d: "B を押しているあいだ冷たい息をはく．こおった敵は押して飛ばせる．" },
    { n: "フリーズ", f: 2, d: "B を押しているあいだ体のまわりを凍らせる．こおった敵は押して飛ばせる．" },
    { n: "ハイジャンプ", f: 2, d: "B で真上へ大ジャンプ．とび上がるあいだは体当たりで倒せる．" },
    { n: "ビーム", f: 2, d: "B でムチのような光線を上から下へ振る．" },
    { n: "ストーン", f: 2, d: "B で石になって落ちる．石のあいだはダメージを受けない．もう一度 B で戻る．" },
    { n: "ボール", f: 2, d: "B でボールになってはね回る．A を押すと高くはねる．" },
    { n: "トルネード", f: 2, d: "B で竜巻になって飛び回る．回っているあいだはダメージを受けない．" },
    { n: "クラッシュ", f: 2, c: 1, d: "B で画面の中の敵をまとめて倒す．1回きり．" },
    { n: "ライト", f: 2, c: 1, d: "B で暗い部屋を明るくする．1回きり．" },
    { n: "バックドロップ", f: 2, d: "B で前の敵をつかみ，投げ落とす．" },
    { n: "スロウ", f: 2, d: "B で前の敵をつかみ，十字キーの向きへ投げ飛ばす．" },
    { n: "UFO", f: 0x0D, d: "空を自由に飛べる．B を押す長さで攻撃が変わる．ふつうはステージを出ると消える．" },
    { n: "スターロッド", f: 6, d: "B で星をうつ．最後の戦いで使う．ストックにはしまえない．" }
  ];
  var LEVELS = [
    { n: "ベジタブルバレー", s: 4, boss: "ウィスピーウッズ", sw: [] },
    { n: "アイスクリームアイランド", s: 5, boss: "ペイントローラー", sw: [] },
    { n: "バタービルディング", s: 6, boss: "Mr.シャイン Mr.ブライト", sw: [1, 6] },
    { n: "グレープガーデン", s: 6, boss: "クラッコ", sw: [1, 3, 6] },
    { n: "ヨーグルトヤード", s: 6, boss: "ヘビーモール", sw: [1, 4, 5, 6] },
    { n: "オレンジオーシャン", s: 6, boss: "メタナイト", sw: [1, 2, 3, 4, 5, 6] },
    { n: "レインボーリゾート", s: 6, boss: "デデデ大王", sw: [1, 6] }
  ];
  var NSLOT = 3;
  // 最初の部屋の番号 → 扉の番号（レベル:部屋）．1-1 と 1-2 は実測．ほかはクリアしたときに下画面が覚える
  var ROOMS = { "1:43": 1, "1:47": 2 };
  var save = DS.load("kirby_ds", { slots: [null, null, null], seen: {}, lv: 1, put: 0, out: 0, rooms: {}, cur: null });
  var prev = null, msg = "", msgT = 0, resv = null, ourPend = null, pendWait = 0, stable = 0;
  var cand = null;        // セレクトで外したらしい能力（数回ぶん様子を見てからしまう）
  var dropInfo = null;    // しまった直後に星を飲み込み直したら取り消すための控え
  var swapChk = null;     // その場の入れ替えが成り立ったかの確認
  var pick = +(DS.q.get("pick") || -1), flash = -1, flashT = 0, roomT = 99, leaving = false, lastCur = null;

  var chk = null, fileView = +(DS.q.get("file") || 0);        // ext：書いたとおりになったかの確認／「とびら」で見ている保存ファイル（0＝いまのゲーム）

  function persist() { DS.save("kirby_ds", save); }
  function say(s, t) { msg = s; msgT = t || 60; }
  function generic(a) { return a < AB.length && AB[a].f === 2; }
  function stockable(a) { return a < 0x18 && a !== 0x0A; }
  function count(a) { return AB[a].c || 0; }
  function inGame(V) { return V.mode === 1 && V.hp < 0x80; }
  // 演出中（能力を得る演出，マイク・クラッシュ・ライトの発動中）ではない
  function calm(V) { return inGame(V) && (V.fb & 0x80) === 0; }
  // 地面に立っている・歩いている（能力を使っている最中，空中，浮いているときは違う）
  function standing(V) { return calm(V) && (V.fb & 4) !== 0 && (V.sub === 0 || V.sub === 1); }
  function stageNo(V) {
    if (DS.ext) return V.hub < 2 && V.door < 6 ? V.door + 1 : 0;        // $0559＝入っている扉の番号
    if (!save.cur || V.hub >= 2) return 0;
    var k = save.cur.lv + ":" + save.cur.room;
    return ROOMS[k] || save.rooms[k] || 0;
  }
  function freeSlot() { for (var i = 0; i < NSLOT; i++) if (!save.slots[i]) return i; return -1; }
  function put(a, c, how) {
    var i = freeSlot();
    if (i < 0) { say(AB[a].n + "：ストックがいっぱいで しまえなかった"); return -1; }
    save.slots[i] = { a: a, c: c | 0 }; save.put++; flash = i; flashT = 14; persist();
    say(AB[a].n + "を しまった！" + (how || "")); return i;
  }
  function cancelPend(V) { if (ourPend !== null && V.pend === ourPend) { DS.write(0x5EA, EE); } }
  function clearResv(V, quiet) {
    if (!resv) return;
    var S = resv.t === "give" ? save.slots[resv.i] : null;
    if (S && V.abil === NONE && V.mouth === S.a) DS.write(0x5E2, NONE);      // 口の中へ書いた分を戻す
    cancelPend(V); resv = null;
    if (!quiet) say("よやくを とりけした");
  }

  // ---- ext：その場で能力を替える・しまう ----
  function formOf(a) { return a === NONE ? 0 : AB[a].f; }
  // いま書いてよいか：ゲーム中で，演出中・技の発動中（$05FB のビット7）でなく，部屋に入った直後でもなく，
  // 動きの処理が「何もしない」（$D786．扉に入る・ゴールなど，脚本が場面を進めている最中）でもない
  function canNow(V) { return calm(V) && roomT > 2 && V.thr < 32 && !(V.thi === 0xD7 && V.tlo === 0x86); }
  function giveWrites(V, a, c) {
    var t = V.thr, w = [[0x5E3, a], [0x5E0, formOf(a)], [0x598, c | 0],
      [0x627F, 0x86], [0x6291, 0xD7], [0x62A3, 0],                                        // 毎コマの動きの処理は，いったん「何もしない」に
      [0x6380 + t, 0xA3], [0x63A0 + t, 0xA0], [0x63C0 + t, 0x14], [0x6360 + t, 1]];      // 脚本を $14:$A0A3（形を見て始め直す所）から
    if (V.mouth !== NONE) w.push([0x5E2, NONE]);
    if (V.form === 1) w.push([0x5E7, 0], [0x5E8, 0]);                                     // 口の中の物は消える
    return w;
  }
  function doNow(V) {
    var S = resv.t === "give" ? save.slots[resv.i] : null, a = S ? S.a : NONE, had = V.abil, old = had !== NONE && stockable(had) ? { a: had, c: V.cnt } : null, i = resv.i, before = save.slots.slice();
    DS.writes(giveWrites(V, a, S ? S.c : 0));
    if (S) { save.slots[i] = old; save.out++; flash = i; flashT = 14; DK.kick("swap"); say(AB[a].n + "に なった！" + (old ? "（" + AB[old.a].n + "を しまった）" : "")); }
    else put(had, V.cnt, "");
    resv = null; cand = null; dropInfo = null; persist();
    chk = { a: a, had: had, n: 8, before: before }; if (S) { save.seen[a] = 1; }
  }
  function stepExt(V) {
    if (!resv) return;
    if (lastFight(V)) { resv = null; return; }
    if (resv.t === "give" && !save.slots[resv.i] || resv.t === "store" && V.abil === NONE) { resv = null; return; }
    if (canNow(V)) doNow(V);
    else if (!inGame(V) || --resv.n <= 0) { resv = null; say("いまは つかえませんでした"); }
  }

  // ---- タッチ ----
  // 最後の戦い（部屋 $0F〜$11）．はじめの 2 秒ほどは，まだ能力なしのままスターロッドを受け取る前なので，ここで替えると スターロッドが手に入らない．従来の環境では，手前のデデデ大王の部屋 $0E での「つぎの扉」の予約も同じになる
  function lastFight(V) { return V.abil === 0x18 || V.room >= 0x0F && V.room <= 0x11 || !DS.ext && V.room === 0x0E; }
  function refuse(V) {
    if (!inGame(V)) return "いまは つかえません（ゲーム中だけ）";
    if ((V.fb & 0x80) !== 0 && !DS.ext) return "演出のあいだは つかえません";
    if (lastFight(V)) return "スターロッドのあいだは つかえません";
    if (V.abil === 0x0A || V.form === 7) return "ねむっているあいだは つかえません";
    if (V.abil !== NONE && V.abil >= AB.length) return "いまは つかえません";
    return null;
  }
  function tapSlot(i, V) {
    var S = save.slots[i], no = refuse(V);
    if (resv && resv.t === "give" && resv.i === i) { clearResv(V); return; }
    if (!S) { tapStore(V); return; }
    if (no) { say(no); return; }
    if (DS.ext) { if (chk) return; if (V.abil === S.a && !AB[S.a].c) { say("もう " + AB[S.a].n + "を もっています"); return; } resv = { t: "give", i: i, n: 80 }; stepExt(V); return; }
    clearResv(V, true);
    if (V.abil === S.a) { say("もう " + AB[S.a].n + "を もっています"); return; }
    resv = { t: "give", i: i }; pendWait = 0;
    if (V.abil === NONE) say("よやく：敵を1ぴき飲みこむと " + AB[S.a].n + "に（扉でも）", 90);
    else if (generic(V.abil) && generic(S.a)) say(AB[S.a].n + "に 入れかえます…");
    else say("よやく：つぎの扉で " + AB[S.a].n + "と入れかえ（セレクトで外せば すぐ）", 90);
    step(V);
  }
  function tapStore(V) {
    var no = refuse(V);
    if (resv && resv.t === "store") { clearResv(V); return; }
    if (no) { say(no); return; }
    if (V.abil === NONE) { say("しまう能力を もっていません"); return; }
    if (!stockable(V.abil)) { say(AB[V.abil].n + "は しまえません"); return; }
    if (freeSlot() < 0) { say("ストックが いっぱいです"); return; }
    if (DS.ext) { if (chk) return; resv = { t: "store", n: 80 }; stepExt(V); return; }
    clearResv(V, true);
    resv = { t: "store" }; pendWait = 0;
    say("よやく：つぎの扉で しまいます（セレクトで外せば すぐ）", 90);
    step(V);
  }

  // ---- 毎回の処理 ----
  function wantPend(V) {
    if (!resv) return null;
    if (resv.t === "store") return [0, 0, NONE];
    var S = save.slots[resv.i];
    if (!S) return null;
    if (V.abil !== NONE && generic(V.abil) && generic(S.a)) return null;     // 汎用の形どうしは扉を待たず，その場で入れ替える
    return [S.c, AB[S.a].f, S.a];
  }
  function step(V) {
    if (resv && resv.t === "give" && !save.slots[resv.i]) resv = null;
    if (resv && resv.t === "store" && V.abil === NONE) resv = null;
    // 部屋に入るとき渡す能力（$05EA〜）．最後の $05EA で効く
    if (ourPend !== null && V.pend === EE) ourPend = null;
    var want = inGame(V) ? wantPend(V) : null;
    if (pendWait > 0) pendWait--;
    if (want) {
      if (V.pend !== want[2] && pendWait === 0) { DS.writes([[0x5EC, want[0]], [0x5EB, want[1]], [0x5EA, want[2]]]); ourPend = want[2]; pendWait = 5; }
    } else if (ourPend !== null && V.pend === ourPend && pendWait === 0) { DS.write(0x5EA, EE); pendWait = 5; }
    if (!resv || resv.t !== "give" || !inGame(V)) return;
    var S = save.slots[resv.i];
    if (V.abil === NONE) {
      // すっぴん：口の中の敵の能力として書いておく → 何かを飲み込むとこの能力になる
      if (calm(V) && (V.form === 0 || V.form === 1)) {
        var w = [];
        if (V.mcnt !== S.c) w.push([0x5E8, S.c]);
        if (V.mouth !== S.a) w.push([0x5E2, S.a]);
        if (w.length) DS.writes(w);
      }
    } else if (V.abil !== S.a && generic(V.abil) && generic(S.a) && standing(V) && V.form === 2 && stable >= 2) {
      // 汎用の形どうし：立っているときに，その場で入れ替える（能力を使っている最中に書くと，使い終わりの処理で消えることがある）
      var old = { a: V.abil, c: V.cnt };
      DS.writes([[0x598, S.c], [0x5E3, S.a]]);
      save.slots[resv.i] = old; save.out++; flash = resv.i; flashT = 14; persist();
      swapChk = { i: resv.i, S: S, A: old, n: 10 };
      resv = null; cancelPend(V);
      DK.kick("swap"); say(AB[S.a].n + "に 入れかえた！（" + AB[old.a].n + "を しまった）");
    }
  }
  function update(V, first) {
    var play = standing(V), i;
    if (DS.ext) { if (inGame(V) && V.lvl < 8 && save.lv !== V.lvl + 1) { save.lv = V.lvl + 1; persist(); } }
    else if (calm(V) && V.hub >= 2 && V.room < 8 && save.lv !== V.room + 1) { save.lv = V.room + 1; persist(); }
    if (prev) roomT = prev.room === V.room ? Math.min(99, roomT + 1) : 0;
    track(V);
    if (inGame(V) && V.abil < AB.length && !save.seen[V.abil]) { save.seen[V.abil] = 1; persist(); }
    stable = (prev && play && prev.play && prev.abil === V.abil && V.form === 2) ? stable + 1 : 0;
    if (dropInfo && --dropInfo.t <= 0) dropInfo = null;
    if (chk) {                                             // ext：書いたとおりの能力になったか．ならなければストックを元に戻す
      if (V.abil === chk.a) chk = null;
      else if (--chk.n <= 0) { save.slots = chk.before; persist(); chk = null; say("かえられなかったので もどした"); }
    }
    else if (prev && inGame(V) && prev.game && prev.abil !== V.abil) {
      if (V.abil === NONE) lost(V); else gained(V);
    }
    // セレクトで外したかどうか：体力が減らず，無敵時間も始まらなければ，しまう
    if (cand) {
      if (!inGame(V) || V.hp !== cand.hp || V.inv !== 0 || V.abil !== NONE) cand = null;
      else if (--cand.n <= 0) {
        i = put(cand.a, cand.c, "（セレクト）");
        if (i >= 0) dropInfo = { a: cand.a, i: i, t: 70 };
        cand = null;
      }
    }
    if (swapChk) {
      if (V.abil === swapChk.S.a) swapChk = null;
      else if (--swapChk.n <= 0) {
        // 入れ替えが効かなかった（書き込みと同時にダメージを受けたなど）→ ストックを元に戻す
        if (save.slots[swapChk.i] && save.slots[swapChk.i].a === swapChk.A.a) { save.slots[swapChk.i] = swapChk.S; persist(); say("入れかえできなかったので もどした"); }
        swapChk = null;
      }
    }
    if (DS.ext) stepExt(V); else step(V);
    prev = { abil: chk ? chk.a : V.abil, cnt: V.cnt, hp: V.hp, inv: V.inv, pend: V.pend, play: play, calm: calm(V), game: inGame(V), room: V.room, hub: V.hub, cl: clears(V) };
  }
  function clears(V) { var a = []; for (var l = 1; l <= 7; l++) a.push(V["cl" + l] | 0); return a; }
  // いま入っている扉を覚える：広場から出て最初の部屋の番号を控え，クリアの印が増えたら「この部屋＝この扉」と覚える
  function track(V) {
    if (!prev || !inGame(V) || !prev.game) return;
    if (prev.hub >= 2 && V.hub < 2) leaving = true;
    if (leaving && V.hub < 2 && V.room >= 8) { save.cur = { lv: save.lv, room: V.room }; lastCur = save.cur; leaving = false; persist(); }
    if (V.hub >= 2) leaving = false;
    var cl = clears(V), c = save.cur || lastCur;
    for (var l = 0; l < 7; l++) {
      var add = cl[l] & ~prev.cl[l];
      if (add && c && c.lv === l + 1) {
        for (var s = 0; s < 6; s++) if (add === (1 << s)) { save.rooms[c.lv + ":" + c.room] = s + 1; persist(); }
      }
    }
    if (V.hub >= 2 && prev.hub < 2 && save.cur) { lastCur = save.cur; save.cur = null; persist(); }
  }
  function lost(V) {
    var a = prev.abil;
    if (a >= AB.length) return;
    if (resv && resv.t === "store") {
      var viaDoor = prev.pend === NONE && V.pend === EE;      // 予約どおり，部屋に入るときに すっぴんになった
      resv = null;
      if (viaDoor) { if (stockable(a)) put(a, prev.cnt, "（扉）"); return; }
    }
    // セレクトで外したらしい：演出中でなく，部屋の切り替え直後でもなく，体力が減っていない
    if (prev.calm && calm(V) && roomT > 10 && V.hp === prev.hp && V.inv === 0 && prev.inv === 0 && stockable(a)) cand = { a: a, c: prev.cnt, hp: V.hp, n: 3 };
  }
  function gained(V) {
    var a = V.abil, S = resv && resv.t === "give" ? save.slots[resv.i] : null;
    if (S && S.a === a) {
      // 予約していた能力になった（飲み込み，または扉）．前の能力があればストックへ
      var old = (prev.abil !== NONE && prev.abil !== a && prev.abil < AB.length && stockable(prev.abil)) ? { a: prev.abil, c: prev.cnt } : null;
      save.slots[resv.i] = old; save.out++; flash = resv.i; flashT = 14; persist();
      if (V.mouth === a) DS.write(0x5E2, NONE);
      resv = null;
      say(AB[a].n + "に なった！" + (old ? "（" + AB[old.a].n + "を しまった）" : ""));
      return;
    }
    if (dropInfo && dropInfo.a === a && save.slots[dropInfo.i] && save.slots[dropInfo.i].a === a) {
      // 外した星を飲み込み直した → しまったのを取り消す（二重にならないように）
      save.slots[dropInfo.i] = null; save.put--; persist(); dropInfo = null; say(AB[a].n + "を とりもどした（ストックから出した）");
    }
  }

  // ---- 描画：夢の泉の星空と，絵本 ----
  var INK = "#4a1c58", SOFT = "#8c5c98", PINK = "#ff70a8", GOLD = "#ffd84c";
  function clip(x, y, w, h, fn) { var g = DS.g; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); fn(g); g.restore(); }
  // 折り返し：日本語は「，」「．」などが行の頭に来ないようにする（英語は共通の折り返し）
  function wrap(s, x, y, w, z, c, lh) {
    if (DS.tr(s) !== String(s)) return DS.sysWrap(s, x, y, w, z, c, lh); var L = [], l = ""; Array.from(String(s)).forEach(function (ch) { if (l && DS.sysW(l + ch, z) > w && !/[，．、。）」！？ーっッ]/.test(ch)) { L.push(l); l = ch.trim(); } else l += ch; }); if (l) L.push(l);
    L.forEach(function (t, i) { DS.sys(t, x, y + i * lh, z, c); }); return L.length;
  }
  function night() {
    DK.put("night", 0, 0, 320, 240, function (g, w, h) {
      g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#1a1a5e", "#3c2c8c", "#8c4cb0", "#f088b8"]); g.fillRect(0, 0, w, h); var R = DK.rnd(17), i;
      for (i = 0; i < 90; i++) { g.globalAlpha = 0.3 + R() * 0.7; g.fillStyle = ["#fff", "#ffe8a0", "#b8e0ff"][i % 3]; var s = R() < 0.15 ? 1.5 : 0.8; g.fillRect(R() * w, R() * 190, s, s); } g.globalAlpha = 1;
      // 泉：水の柱と，段になった水盤
      g.globalAlpha = 0.55; g.strokeStyle = "#c8f0ff"; g.lineCap = "round"; for (i = -4; i <= 4; i++) { if (!i) continue; g.lineWidth = 2.4; g.beginPath(); g.moveTo(160, 128); g.quadraticCurveTo(160 + i * 16, 86 + Math.abs(i) * 7, 160 + i * 30, 214); g.stroke(); } g.globalAlpha = 0.8; g.fillStyle = "#ffe9a8"; g.fillRect(156, 126, 8, 90); [[176, 60, 9], [200, 104, 11]].forEach(function (q) { g.fillStyle = "#ffd070"; g.beginPath(); g.ellipse(160, q[0], q[1], q[2], 0, 0, 6.3); g.fill(); g.fillStyle = "#7cd8ff"; g.beginPath(); g.ellipse(160, q[0] - 2, q[1] - 5, q[2] - 4, 0, 0, 6.3); g.fill(); }); g.globalAlpha = 1;
      // 雲
      [[20, 214, 1.3], [92, 222, 1], [240, 220, 1.1], [304, 212, 1.4]].forEach(function (q) { g.fillStyle = "rgba(255,240,250,.85)"; [[-22, 4, 13], [-6, -4, 17], [14, 0, 15], [30, 7, 11]].forEach(function (p) { g.beginPath(); g.arc(q[0] + p[0] * q[2], q[1] + p[1] * q[2], p[2] * q[2], 0, 6.3); g.fill(); }); });
    });
    for (var i = 0; i < 6; i++) if ((DS.tick + i * 13) % 60 < 14) DK.glint([26, 80, 142, 206, 262, 300][i], [34, 96, 28, 92, 30, 98][i], 5, "#fff");
  }
  function star(x, y, r, c, edge, rot) { if (edge) DK.star(x, y, r + 2.4, edge, rot); DK.star(x, y, r, c, rot); }
  // 絵本のページ
  function page(x, y, w, h, key, c, c2) { DK.card(x, y, w, h, { c: c || "#fffaf0", c2: c2 || "#ffe9d8", line: "#ff9cc4", lw: 1.6, r: 9, key: "pg" + (key || ""), more: function (g, w, h) { g.strokeStyle = "#ffd0e0"; g.lineWidth = 0.8; g.setLineDash([3, 2.4]); DK.rr(g, 4, 4, w - 8, h - 8, 6); g.stroke(); g.setLineDash([]); } }); }
  // 能力のカード：白いふち・まるい角・影．rot＝傾き，glow＝光
  function card(a, x, y, s, dim, o) {
    o = o || {}; var idx = a === NONE || a >= AB.length ? 25 : a, w = 32 * s, h = 40 * s, g = DS.g; g.save(); g.translate(x + w / 2, y + h / 2); if (o.rot) g.rotate(o.rot); if (o.z) g.scale(o.z, o.z);
    if (o.glow) { g.fillStyle = DK.rad(g, 0, 0, w * 0.3, w * 1.05, [o.glow, "rgba(255,255,255,0)"]); g.fillRect(-w * 1.1, -h, w * 2.2, h * 2); }
    if (DS.img.cards && DS.img.cards.width) { var k = "cd" + idx + "s" + s + (dim ? "d" : ""); g.drawImage(DK.tex(k, w + 12, h + 12, function (q) { q.save(); q.shadowColor = "rgba(40,0,60,.5)"; q.shadowBlur = 8; q.shadowOffsetY = 6; DK.rr(q, 6 - 2.4, 6 - 2.4, w + 4.8, h + 4.8, 5); q.fillStyle = dim ? "#c8b4d8" : "#ffffff"; q.fill(); q.restore(); q.save(); DK.rr(q, 6, 6, w, h, 3.4); q.clip(); q.imageSmoothingEnabled = false; if (dim) { q.fillStyle = "#9c84b4"; q.fillRect(6, 6, w, h); q.globalAlpha = 0.16; } q.drawImage(DS.img.cards, idx * 32, 0, 32, 40, 6, 6, w, h); q.restore(); }), -w / 2 - 6, -h / 2 - 6, w + 12, h + 12); } g.restore();
  }
  function hue(a) { return ["#ff6028", "#e0c818", "#58c878", "#5a96ff", "#ff8010", "#ff50aa", "#d878e8", "#c09678", "#e09040", "#ff7896", "#7882e8", "#6ed050", "#50c8f8", "#6eb4ff", "#46d8be", "#ffb818", "#a8a0ac", "#ff826e", "#8cb4d2", "#f03838", "#f0d440", "#d0a850", "#5abe96", "#aa6ef8", "#ffc83c"][a] || PINK; }
  function score(V) { return ((V.sc0 | (V.sc1 << 8) | (V.sc2 << 16)) * 10); }
  function header(V) {
    var g = DS.g; DK.put("hd", 0, 0, 320, 21, function (g, w) { g.fillStyle = DK.grad(g, 0, 0, 0, 20, ["#ff8cbc", "#e8508c"]); g.fillRect(0, 0, w, 19); g.fillStyle = "#fff0a0"; g.fillRect(0, 19, w, 1.4); }); var E = "#8c1c50";
    if (!inGame(V) && V.mode !== 7) { DK.txt("ゲームを始めると表示されます", 160, 4, 11, "#fff", "center", E); return; }
    var sn = stageNo(V); DK.txt("レベル", 5, 4.5, 9.5, "#fff", "left", E); DK.num(save.lv + (sn ? "-" + sn : ""), 38, 4.5, 1.33, "#fff4a0", { edge: E });
    var max = Math.max(1, (V.hpmax + 1) >> 3), hp = V.hp >= 0x80 ? 0 : (V.hp + 1) >> 3;
    for (var i = 0; i < max && i < 8; i++) { var x = 80 + i * 12.5, on = i < hp; DK.rr(g, x, 2.6, 10.6, 14, 5); g.fillStyle = "#fff"; g.fill(); DK.rr(g, x + 1.5, 4.1, 7.6, 11, 3.8); g.fillStyle = on ? (hp <= 2 && DS.tick % 10 < 5 ? "#ffe060" : "#ff3c7c") : "#8c3c68"; g.fill(); if (on) { g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.arc(x + 3.8, 6.6, 1.3, 0, 6.3); g.fill(); } }
    star(196, 10.2, 6.4, GOLD, E, DS.tick * 0.02); DK.num("×" + V.lives, 205, 4.5, 1.33, "#fff", { edge: E }); DK.num(DS.pad(score(V), 7, "0"), 316, 4.5, 1.33, "#fff", { al: "right", edge: E });
    if (V.mode === 7) DK.tag("ポーズ", 236, 2, { bg: "#5c3ca0", z: 9.5, w: 46 }); else if (V.inv > 0 && V.inv < 0x80 && (DS.tick & 2)) star(232, 10, 5, "#fff", null, 0);
  }
  function puff(id, x, y, w, h, s, on, c) {          // まるいボタン
    var g = DS.g, p = on ? 1.5 : 0; DK.rr(g, x + 1, y + 4, w, h, h / 2); g.fillStyle = "rgba(60,0,60,.35)"; g.fill(); DK.rr(g, x - 1.6, y - 1.6 + p, w + 3.2, h + 3.2, h / 2 + 2); g.fillStyle = "#fff"; g.fill(); DK.rr(g, x, y + p, w, h, h / 2); g.fillStyle = c[0]; g.fillStyle = DK.grad(g, 0, y, 0, y + h, c); g.fill(); DK.rr(g, x + 6, y + 2 + p, w - 12, h * 0.32, h / 4); g.fillStyle = "rgba(255,255,255,.4)"; g.fill(); DK.fitx(s, x + w / 2, y + h / 2 - 7.5 + p, 14, c[2] || "#fff", "center", w - 12, true); DS.hit(id, x - 4, y - 4, w + 8, h + 9);
  }
  function drawStock(V) {
    night(); var on = inGame(V) || V.mode === 7, a = V.abil, has = on && a < AB.length, info = has ? AB[a] : null, g = DS.g, t = DK.t("swap", 12), i;
    // いまの能力（絵本のページ）
    page(4, 24, 312, 70, "now"); var big = t >= 0; if (big) { clip(6, 26, 308, 66, function () { g.fillStyle = "rgba(255,240,120," + (0.8 - t * 0.7) + ")"; g.fillRect(6, 26, 308, 66); for (i = 0; i < 12; i++) { var q = i * 0.5236 + t; g.fillStyle = "rgba(255,170,210," + (0.8 - t * 0.7) + ")"; g.beginPath(); g.moveTo(38, 58); g.lineTo(38 + Math.cos(q) * 320, 58 + Math.sin(q) * 320); g.lineTo(38 + Math.cos(q + 0.26) * 320, 58 + Math.sin(q + 0.26) * 320); g.fill(); } }); }
    card(on ? a : NONE, 14, 29, 1.5, 0, { glow: has ? hue(a) + "88" : null, z: big ? 1 + Math.sin(t * 3.14) * 0.22 : 1 }); DS.hit("store", 4, 24, 64, 70);
    if (info) {
      DK.txt(info.n, 74, 28, 19, hue(a), "left", INK, 4); if (info.c) DK.fitx("のこり" + V.cnt, 80 + DK.fitw(info.n, 19), 35, 11, V.cnt <= 1 ? "#d02040" : INK, "left", 50, true); wrap(info.d, 74, 53, 164, 10, INK, 12.4);
    } else { DK.txt("ノーマル", 74, 28, 19, "#ff8cc0", "left", INK, 4); wrap(on ? "B で吸いこみ，下で飲みこむ．能力を持つ敵を飲みこむとコピーできる．" : "コピー能力を3つまで しまっておけます．", 74, 53, 164, 10, INK, 12.4); }
    var st = resv && resv.t === "store"; puff("store", 246, 62, 62, 24, st ? "よやく" : "しまう", st && (DS.tick & 4), has ? ["#58c0ff", "#2878d8"] : ["#c8b8d8", "#a090b4", "#f0e8f8"]);
    for (i = 0; i < 3; i++) { var fl = !!save.slots[i]; star(258 + i * 19, 42, 6.5, fl ? GOLD : "#e8d8ec", fl ? "#c87c10" : "#b89cc4", 0); }
    // ストック 3 つ
    for (i = 0; i < NSLOT; i++) {
      var S = save.slots[i], x = 4 + i * 105, y = 99, rs = resv && resv.t === "give" && resv.i === i, hot = flash === i && flashT > 0 && (flashT & 2), bob = S ? Math.sin(DS.tick * 0.13 + i * 2) * 1.4 : 0, c = S ? hue(S.a) : "#8c78c0";
      DK.rr(g, x + 2, y + 5, 101, 96, 14); g.fillStyle = "rgba(20,0,60,.4)"; g.fill(); DK.rr(g, x, y, 101, 96, 14); g.fillStyle = "#fff"; g.fill(); DK.rr(g, x + 2.4, y + 2.4, 96.2, 91.2, 12); g.fillStyle = S ? DK.grad(g, 0, y, 0, y + 96, [c, "#ffffff"]) : "rgba(70,50,130,.75)"; g.fill(); if (S) { g.fillStyle = "rgba(255,255,255,.30)"; g.fill(); }
      if (rs || hot) { g.strokeStyle = (DS.tick & 4) || hot ? "#ffe040" : "#ff9030"; g.lineWidth = 4; DK.rr(g, x, y, 101, 96, 14); g.stroke(); }
      if (S) {
        clip(x + 3, y + 3, 95, 90, function () { for (var q = 0; q < 5; q++) DK.star(x + 12 + (q * 37 % 80), y + 14 + (q * 53 % 66), 5 + q % 3 * 2, "rgba(255,255,255,.5)", q); });
        card(S.a, x + 23.5, y + 4 + bob, 1.7, 0, { rot: (i - 1) * 0.05 }); DK.rr(g, x + 7, y + 75, 87, 17, 8.5); g.fillStyle = INK; g.fill(); DK.fitx(AB[S.a].n, x + 50.5, y + 77, 12.5, "#fff", "center", 80, true);
        if (AB[S.a].c) { g.fillStyle = "#e82858"; g.beginPath(); g.arc(x + 85, y + 16, 10.5, 0, 6.3); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.6; g.stroke(); DK.num("×" + S.c, x + 85, y + 12, 1, "#fff", { al: "center" }); } if (rs) DK.tag("よやく", x + 30, y + 32, { bg: "#ff8020", z: 11, w: 44 });
      } else { g.setLineDash([4, 3.4]); g.strokeStyle = "#d8c8ff"; g.lineWidth = 1.6; DK.rr(g, x + 23, y + 6, 56, 68, 6); g.stroke(); g.setLineDash([]); star(x + 51, y + 38, 15, "rgba(216,200,255,.45)", null, 0); DK.fitx("あき", x + 50.5, y + 77, 12, "#e8dcff", "center", 80, true); }
      star(x + 13, y + 13, 9.5, GOLD, "#b86408", -0.15); DK.bold("" + (i + 1), x + 13, y + 7.6, 10, "#5c2400", "center"); DS.hit("slot:" + i, x, y, 102, 97);
    }
    if (flashT > 0) flashT--;
    var line = msgT > 0 ? msg : hint(V); DK.rr(g, 5, 197.5, 310, 15, 7.5); g.fillStyle = msgT > 0 ? "#fff27c" : "rgba(255,255,255,.92)"; g.fill(); DK.fitx(line, 160, 199.6, 10, msgT > 0 ? "#b01850" : INK, "center", 298, true);
  }
  function hint(V) {
    if (!inGame(V)) return "コピー能力を3つまで しまっておけます．";
    if (DS.ext && lastFight(V)) return "スターロッドのあいだは つかえません";
    if (DS.ext) return V.abil !== NONE ? "ストックを さわると その場で 入れかわる！" : "ストックを さわると その場で へんしん！";
    var S = resv && resv.t === "give" ? save.slots[resv.i] : null;
    if (S) return V.abil === NONE ? "よやく中：敵を1ぴき飲みこむか，扉をくぐると " + AB[S.a].n + "になります．" : "よやく中：つぎの扉で " + AB[S.a].n + "と入れかえます．セレクトで外せば，飲みこみでも．";
    if (resv && resv.t === "store") return "よやく中：つぎの扉で しまいます．セレクトで外せば すぐ しまえます．";
    if (V.abil !== NONE) return "セレクトで外した能力は ストックに入ります．ストックをタッチすると入れかえ．";
    return "ストックをタッチ → 敵を1ぴき飲みこむと その能力になります．";
  }
  function bit(v, n) { return (v >> n) & 1; }
  // ext：保存ファイル（$7915 から 38 バイト×3，間に控え）．0 合計，1 排他的論理和，2 達成した数（64 で 100%），10〜16 クリア，17 進み具合，18〜24 スイッチ，26〜32 ボス
  function fileOf(V, n) {
    var o = (n - 1) * 76, f = V.files, sum = 0, x = 0, any = 0, i; if (!f || f.length < 190) return null;
    for (i = 2; i < 38; i++) { sum = (sum + f[o + i]) & 255; x ^= f[o + i]; any |= f[o + i]; }
    if (!any || sum !== f[o] || x !== f[o + 1]) return null;
    var r = { pct: Math.floor(f[o + 2] * 100 / 64), prog: f[o + 17] };
    for (i = 0; i < 7; i++) { r["cl" + (i + 1)] = f[o + 10 + i]; r["sw" + (i + 1)] = f[o + 18 + i]; r["bs" + (i + 1)] = f[o + 26 + i]; }
    return r;
  }
  // ゲームと同じ数え方：扉 39＋スイッチ 17＋ボス 7＋最後の戦い 1＝64
  function percent(V) {
    var n = 0, l, b; for (l = 1; l <= 7; l++) { for (b = V["cl" + l] | 0; b; b >>= 1) n += b & 1; for (b = V["sw" + l] | 0; b; b >>= 1) n += b & 1; n += (V["bs" + l] | 0) >> 7; }
    return Math.floor((n + ((V.prog | 0) & 8 ? 1 : 0)) * 100 / 64);
  }
  function doorPic(x, y, w, h, c, k) { var g = DS.g; g.fillStyle = k; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, 3.1416, 0); g.lineTo(x + w, y + h); g.closePath(); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(x + 1.4, y + h); g.lineTo(x + 1.4, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2 - 1.4, 3.1416, 0); g.lineTo(x + w - 1.4, y + h); g.closePath(); g.fill(); }
  var LVC = ["#58b848", "#48b8e8", "#e8b030", "#a868d8", "#ff9058", "#3888d8", "#f06898"];
  function drawDoors(V) {
    var F = DS.ext && fileView ? fileOf(V, fileView) : null, real = V; if (DS.ext && fileView && !F) fileView = 0;
    if (F) { V = F; V.mode = 0; V.hp = 0xFF; }
    night(); page(4, 24, 312, 186, "door"); var done = 0, total = 0, g = DS.g;
    for (var l = 0; l < 7; l++) {
      var L = LEVELS[l], y = 28 + l * 21.4, cur = save.lv === l + 1 && inGame(V), cl = V["cl" + (l + 1)] | 0, sw = V["sw" + (l + 1)] | 0, bs = V["bs" + (l + 1)] | 0;
      var open = (V.prog | 0) >= l || cl || cur;
      DK.rr(g, 9, y, 302, 20, 6); g.fillStyle = cur ? "#ffe98c" : l & 1 ? "#fff0e4" : "#ffe4ee"; g.fill(); if (cur) { g.strokeStyle = "#ff8020"; g.lineWidth = 1.6; g.stroke(); }
      star(21, y + 10.5, 8.6, open ? LVC[l] : "#c8bcd0", "#fff", 0); DK.bold("" + (l + 1), 21, y + 5.4, 9.5, "#fff", "center"); DK.fitx(L.n, 34, y + 4.8, 10, open ? INK : "#b4a0bc", "left", 88, true);
      for (var s = 1; s <= L.s; s++) {
        var x = 128 + (s - 1) * 24, ok = bit(cl, s - 1), here = cur && stageNo(V) === s; total++; if (ok) done++;
        doorPic(x, y + 2, 18, 17, ok ? "#58c850" : open ? "#fff" : "#e0d4e4", here && (DS.tick & 4) ? "#ff3020" : ok ? "#2c7c28" : open ? "#b06090" : "#c4b0cc"); DK.bold("" + s, x + 9, y + 6, 9.5, ok ? "#fff" : open ? "#a04880" : "#b4a0bc", "center");
        if (bit(sw, s - 1)) { g.fillStyle = "#b86408"; g.beginPath(); g.arc(x + 18, y + 15.4, 4.2, 0, 6.3); g.fill(); g.fillStyle = GOLD; g.beginPath(); g.arc(x + 18, y + 15.4, 3, 0, 6.3); g.fill(); }
        else if (L.sw.indexOf(s) >= 0) { g.fillStyle = "#fff"; g.strokeStyle = "#a080a8"; g.lineWidth = 1; g.beginPath(); g.arc(x + 18, y + 15.4, 3.4, 0, 6.3); g.fill(); g.stroke(); }
      }
      var bok = (bs & 0x80) !== 0; total++; if (bok) done++; DK.rr(g, 274, y + 3, 34, 14, 7); g.fillStyle = bok ? "#e83048" : open ? "#fff" : "#e8dcec"; g.fill(); g.strokeStyle = bok ? "#8c1020" : "#c090b0"; g.lineWidth = 1.2; g.stroke(); DK.fitx("ボス", 291, y + 5, 9, bok ? "#fff" : open ? "#a04880" : "#b4a0bc", "center", 28, true);
    }
    var y2 = 178, fin = (V.prog | 0) >= 8, op = (V.prog | 0) >= 7; star(21, y2 + 6, 8, op ? GOLD : "#c8bcd0", "#fff", 0); DK.fitx("夢の泉（最後の戦い）", 34, y2 + 1, 10, op ? INK : "#b4a0bc", "left", 110, true); if (fin) DK.tag("クリア", 148, y2 - 1, { bg: "#e83048", z: 9.5, w: 40 });
    if (DS.ext) { DK.fitx("たっせい", 232, y2 + 1, 10, SOFT, "right", 40, true); DK.num(F ? F.pct : percent(V), 290, y2 - 2, 2, PINK, { al: "right", edge: INK }); DK.bold("%", 295, y2 + 1, 12, INK); } else { DK.num(done + "/" + total, 308, y2, 1.5, INK, { al: "right" }); }
    if (!DS.ext) { DK.fitx("緑＝クリア　黄＝スイッチを押した　○＝スイッチのある扉", 12, y2 + 18, 8.5, SOFT, "left", 290); return; }
    DK.fitx("緑＝クリア　黄＝スイッチ", 12, y2 + 18, 8.5, SOFT, "left", 118);
    for (var n = 0; n <= 3; n++) {
      var Q = n ? fileOf(real, n) : null, fx = 136 + n * 44, on = fileView === n; DK.rr(g, fx, y2 + 14, 41, 15, 7); g.fillStyle = on ? PINK : Q || !n ? "#ffd0e0" : "#ece0ee"; g.fill();
      DK.fitx(n ? n + ":" + (Q ? Q.pct + "%" : "なし") : "いま", fx + 20.5, y2 + 16.4, 9.5, on ? "#fff" : Q || !n ? INK : "#b4a0bc", "center", 37, true); DS.hit("file:" + n, fx - 1, y2 + 10, 43, 22);
    }
  }
  function drawBook(V) {                       // ずかん：開いた絵本
    night(); var n = 0, a, g = DS.g; page(4, 24, 112, 186, "bl"); page(116, 24, 200, 186, "br"); g.fillStyle = DK.grad(g, 106, 0, 126, 0, ["rgba(140,60,120,0)", "rgba(140,60,120,.35)", "rgba(140,60,120,0)"]); g.fillRect(106, 26, 20, 182);
    for (a = 0; a < 25; a++) {
      var x = 124 + (a % 5) * 37.4, y = 28 + ((a / 5) | 0) * 36, seen = !!save.seen[a]; if (seen) n++; card(a, x + 5.6, y + 2, 0.78, seen ? 0 : 1); if (!seen) DK.txt("？", x + 18, y + 9, 15, "#fff", "center", "#7c6498"); if (pick === a) { g.strokeStyle = (DS.tick & 4) ? "#ff8020" : "#ffe040"; g.lineWidth = 2.6; DK.rr(g, x + 3, y - 0.6, 30, 36, 4); g.stroke(); } DS.hit("book:" + a, x, y, 37.4, 36);
    }
    if (pick >= 0) { var ok = !!save.seen[pick]; card(pick, 32, 32, 1.75, ok ? 0 : 1, { glow: ok ? hue(pick) + "88" : null }); if (!ok) DK.txt("？", 60, 50, 34, "#fff", "center", "#7c6498", 4); DK.fitx(ok ? AB[pick].n : "？？？", 60, 109, 15, ok ? "#d02868" : SOFT, "center", 98, true); wrap(ok ? AB[pick].d : "まだ手に入れていない能力です．", 12, 130, 96, 10, INK, 12.4); }
    else { DK.txt("のうりょく", 60, 38, 15, PINK, "center", INK, 3.4); DK.txt("ずかん", 60, 57, 20, PINK, "center", INK, 4); DK.num(n, 62, 94, 3.33, "#d02868", { al: "right", edge: "#fff" }); DK.num("/25", 66, 106, 1.67, INK); wrap("カードをタッチすると説明が出ます．", 14, 146, 92, 10.5, INK, 13); star(60, 188, 11, GOLD, "#b86408", DS.tick * 0.03); }
  }

  DS.dbg = function () { return { chk: chk, stage: stageNo(DS.V), pct: percent(DS.V), files: DS.ext ? [1, 2, 3].map(function (n) { return fileOf(DS.V, n); }) : null, slots: save.slots, resv: resv, msg: msg, cand: cand, ourPend: ourPend, lv: save.lv, cur: save.cur, rooms: save.rooms, seen: save.seen }; };
  DS.start({
    assets: { font: "assets/font.png", cards: "assets/cards.png" },
    font: DS.tag === "us" ? { rows: ["0123456789:×%?!-", "ABCDEFGHIJKLMNOP", "QRSTUVWXYZ.,'~", "abcdefghijklmnop", "qrstuvwxyz"], daku: "none", alias: { "ー": "-", "％": "%", "！": "!", "？": "?", "〜": "~" } } : { rows: ["0123456789:×％〜・…", "ABCDEFGHIJKLMNOP", "QRSTUVWXYZ！？「」。、", "あいうえおかきくけこさしすせそた", "ちつてとなにぬねのはひふへほまみ",
                   "むめもやゆよらりるれろわをん\u0000\u0000", "ーっゃゅょッャュョァィゥェォぁぃ", "アイウエオカキクケコサシスセソタ", "チツテトナニヌネノハヒフヘホマミ", "ムメモヤユヨワンラリルレロぅぇぉ"],
            daku: "above", dakuIdx: 95, handakuIdx: 94, alias: { "-": "ー", "★": "・", "!": "！", "?": "？", "%": "％" } },
    init: function (V) {
      var d = { mode: 0, fb: 0, hub: 0, room: 0, hp: 47, hpmax: 47, lives: 4, sc0: 0, sc1: 0, sc2: 0, abil: NONE, form: 0, sub: 0, cnt: 0,
                mouth: NONE, mcnt: 0, pend: EE, inv: 0, prog: 0, thr: 0, lvl: 0, door: 0, tlo: 0, thi: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (!save.slots || save.slots.length !== NSLOT) save.slots = [null, null, null];
      if (!save.seen) save.seen = {};
      if (!save.rooms) save.rooms = {};
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      [drawStock, drawDoors, drawBook][tab](V);
      header(V);
      DK.tabs(TABS, tab, { bg: "#e87cb0", on: "#fffaf0", on2: "#ffe0ec", off: "#c04c8c", off2: "#8c3070", inkOn: "#c02068", inkOff: "#ffe8f4", line: "#fff", z: 13.5 });
    },
    tap: function (id) {
      var V = DS.V;
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id.indexOf("file:") === 0) fileView = +id.slice(5);
      else if (id === "store") tapStore(V);
      else if (id.indexOf("slot:") === 0) tapSlot(+id.slice(5), V);
      else if (id.indexOf("book:") === 0) pick = +id.slice(5);
    }
  });
})();
