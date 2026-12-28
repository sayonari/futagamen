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
    if (S) { save.slots[i] = old; save.out++; flash = i; flashT = 14; say(AB[a].n + "に なった！" + (old ? "（" + AB[old.a].n + "を しまった）" : "")); }
    else put(had, V.cnt, "");
    resv = null; cand = null; dropInfo = null; persist();
    chk = { a: a, had: had, n: 8, before: before }; if (S) { save.seen[a] = 1; }
  }
  function stepExt(V) {
    if (!resv) return;
    if (resv.t === "give" && !save.slots[resv.i] || resv.t === "store" && V.abil === NONE) { resv = null; return; }
    if (canNow(V)) doNow(V);
    else if (!inGame(V) || --resv.n <= 0) { resv = null; say("いまは つかえませんでした"); }
  }

  // ---- タッチ ----
  function refuse(V) {
    if (!inGame(V)) return "いまは つかえません（ゲーム中だけ）";
    if ((V.fb & 0x80) !== 0 && !DS.ext) return "演出のあいだは つかえません";
    if (V.abil === 0x18) return "スターロッドのあいだは つかえません";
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
      say(AB[S.a].n + "に 入れかえた！（" + AB[old.a].n + "を しまった）");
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

  // ---- 描画 ----
  function card(a, x, y, s, dim) {
    var g = DS.g, idx = a === NONE || a >= AB.length ? 25 : a;
    g.drawImage(DS.img.cards, idx * 32, 0, 32, 40, x, y, 32 * s, 40 * s);
    if (dim) { g.fillStyle = "rgba(0,0,0," + dim + ")"; g.fillRect(x, y, 32 * s, 40 * s); }
  }
  function score(V) { return ((V.sc0 | (V.sc1 << 8) | (V.sc2 << 16)) * 10); }
  function header(V) {
    DS.rect(0, 0, W, 20, "#000");
    if (!inGame(V) && V.mode !== 7) { DS.text("KIRBY", 6, 8, "p"); DS.sys("ゲームを始めると表示されます", 60, 5, 10, "g"); return; }
    var sn = stageNo(V), st = sn ? "-" + sn : "";
    DS.text("LEVEL" + save.lv + st, 4, 8, "y");
    // 体力（1目盛り＝8）
    var max = Math.max(1, (V.hpmax + 1) >> 3), hp = V.hp >= 0x80 ? 0 : (V.hp + 1) >> 3;
    for (var i = 0; i < max && i < 8; i++) { DS.rect(76 + i * 9, 7, 7, 10, "#fff"); DS.rect(77 + i * 9, 8, 5, 8, i < hp ? (hp <= 2 ? "r" : "p") : "#000"); }
    DS.text("×" + DS.pad(V.lives, 2, "0"), 152, 8, "w");
    DS.text(DS.pad(score(V), 7, "0"), 184, 8, "w");
    if (V.inv > 0 && V.inv < 0x80 && (DS.tick & 2)) DS.text("★", 244, 8, "y");
    if (V.mode === 7) DS.text("PAUSE", 272, 8, "c");
  }
  function drawStock(V) {
    DS.rect(0, 20, W, H - 20 - DS.TAB_H, "#100818");
    var on = inGame(V) || V.mode === 7, a = V.abil, has = on && a < AB.length, info = has ? AB[a] : null;
    // 今の能力
    DS.frame(4, 22, 312, 76, "p", "#000");
    card(on ? a : NONE, 10, 28, 1.5, 0);
    DS.hit("store", 4, 22, 64, 76);
    if (info) {
      DS.text(info.n, 66, 36, "y");
      if (info.c) DS.text("のこり" + V.cnt, 66 + DS.textW(info.n) + 10, 36, V.cnt <= 1 ? "r" : "w");
      DS.sysWrap(info.d, 66, 48, 176, 10, "w", 12);
    } else {
      DS.text("ノーマル", 66, 36, "w");
      DS.sysWrap(on ? "B で吸いこみ，下で飲みこむ．能力を持つ敵を飲みこむとコピーできる．" : "", 66, 48, 176, 10, "g", 12);
    }
    var st = resv && resv.t === "store";
    DS.button("store", 248, 68, 62, 24, "", st && (DS.tick & 4), has ? "w" : "g");
    DS.ctext(st ? "よやく" : "しまう", 279, 78, st ? "y" : has ? "w" : "g");
    // ストック3つ
    for (var i = 0; i < NSLOT; i++) {
      var S = save.slots[i], x = 4 + i * 105, y = 100, rs = resv && resv.t === "give" && resv.i === i;
      DS.frame(x, y, 102, 88, rs ? ((DS.tick & 4) ? "y" : "o") : (flash === i && flashT > 0 && (flashT & 2)) ? "y" : "c", "#000820");
      DS.text("" + (i + 1), x + 7, y + 7, "c");
      if (S) {
        card(S.a, x + 18, y + 6, 1.5, 0);
        DS.ctext(AB[S.a].n, x + 51, y + 75, rs ? "y" : "w");
        if (AB[S.a].c) DS.text("×" + S.c, x + 72, y + 30, "w");
        if (rs) DS.text("よやく", x + 68, y + 48 + 8, "y");
      } else DS.sys("あき", x + 51, y + 36, 10, "g", "center");
      DS.hit("slot:" + i, x, y, 102, 88);
    }
    if (flashT > 0) flashT--;
    // ひとこと
    var line = msgT > 0 ? msg : hint(V);
    DS.sysWrap(line, 6, 190, 308, 10, msgT > 0 ? "y" : "g", 11);
  }
  function hint(V) {
    if (!inGame(V)) return "コピー能力を3つまで しまっておけます．";
    if (DS.ext) return V.abil !== NONE ? "ストックをタッチすると その場で入れかえ．「しまう」か セレクトで ストックに入ります．" : "ストックをタッチすると その場で その能力になります．";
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
  function drawDoors(V) {
    var F = DS.ext && fileView ? fileOf(V, fileView) : null, real = V; if (DS.ext && fileView && !F) fileView = 0;
    if (F) { V = F; V.mode = 0; V.hp = 0xFF; }
    DS.rect(0, 20, W, H - 20 - DS.TAB_H, "#000");
    var done = 0, total = 0, g = DS.g;
    for (var l = 0; l < 7; l++) {
      var L = LEVELS[l], y = 22 + l * 23, cur = save.lv === l + 1 && inGame(V), cl = V["cl" + (l + 1)] | 0, sw = V["sw" + (l + 1)] | 0, bs = V["bs" + (l + 1)] | 0;
      var open = (V.prog | 0) >= l || cl || cur;
      if (cur) DS.rect(0, y, W, 22, "#202040");
      DS.text("" + (l + 1), 4, y + 11, cur ? "y" : open ? "w" : "g");
      DS.text(L.n, 16, y + 11, cur ? "y" : open ? "w" : "g");
      for (var s = 1; s <= L.s; s++) {
        var x = 122 + (s - 1) * 24, ok = bit(cl, s - 1), here = cur && stageNo(V) === s;
        total++; if (ok) done++;
        DS.rect(x, y + 3, 20, 16, here && (DS.tick & 4) ? "y" : ok ? "n" : open ? "w" : "g");
        DS.rect(x + 1, y + 4, 18, 14, ok ? "#0a5010" : "#000");
        DS.text("" + s, x + 3, y + 7, ok ? "w" : open ? "g" : "d");
        // 大きなスイッチ：押したら黄色．ある扉（資料による）は枠だけ
        if (bit(sw, s - 1)) { DS.rect(x + 12, y + 6, 6, 6, "y"); DS.rect(x + 13, y + 11, 4, 3, "o"); }
        else if (L.sw.indexOf(s) >= 0) { g.strokeStyle = "#808080"; g.lineWidth = 1; g.strokeRect(x + 12.5, y + 6.5, 5, 5); }
      }
      var bx = 122 + 6 * 24 + 4, bok = (bs & 0x80) !== 0;
      total++; if (bok) done++;
      DS.rect(bx, y + 3, 44, 16, bok ? "r" : open ? "w" : "g"); DS.rect(bx + 1, y + 4, 42, 14, bok ? "#601008" : "#000");
      DS.text("BOSS", bx + 6, y + 7, bok ? "w" : open ? "g" : "d");
    }
    var y2 = 22 + 7 * 23, fin = (V.prog | 0) >= 8;
    DS.text("8", 4, y2 + 9, (V.prog | 0) >= 7 ? "w" : "g"); DS.sys("夢の泉（最後の戦い）", 16, y2 + 6, 10, (V.prog | 0) >= 7 ? "w" : "g");
    DS.text(fin ? "CLEAR" : "", 150, y2 + 9, "y");
    if (DS.ext) { DS.sys("たっせい", 256, y2 + 6, 9, "g"); DS.rtext(F ? F.pct : percent(V), 305, y2 + 9, "c"); DS.sys("%", 306, y2 + 6, 10, "c"); } else DS.rtext(done + "/" + total, 314, y2 + 9, "c");
    if (!DS.ext) { DS.sys("緑＝クリア　黄＝スイッチを押した　□＝スイッチのある扉", 4, y2 + 19, 8, "g"); return; }
    DS.sys("緑＝クリア 黄＝スイッチ済 □＝あり", 4, y2 + 19, 8, "g");
    for (var n = 0; n <= 3; n++) {
      var Q = n ? fileOf(real, n) : null, fx = 148 + n * 43, on = fileView === n;
      if (on) DS.rect(fx - 2, y2 + 16, 42, 13, "#303060");
      DS.sys(n ? n + ":" + (Q ? Q.pct + "%" : "なし") : "いま", fx + 19, y2 + 18, 9, on ? "y" : Q || !n ? "w" : "g", "center"); DS.hit("file:" + n, fx - 2, y2 + 12, 43, 18);
    }
  }
  function drawBook(V) {
    DS.rect(0, 20, W, H - 20 - DS.TAB_H, "#000");
    var n = 0, a;
    for (a = 0; a < 25; a++) {
      var x = 7 + (a % 9) * 34, y = 23 + ((a / 9) | 0) * 42, seen = !!save.seen[a];
      if (seen) n++;
      card(a, x, y, 1, seen ? 0 : 0.82);
      if (!seen) DS.text("?", x + 12, y + 16, "g");
      if (pick === a) { DS.g.strokeStyle = (DS.tick & 4) ? "#f8d878" : "#fff"; DS.g.lineWidth = 2; DS.g.strokeRect(x - 1, y - 1, 34, 42); }
      DS.hit("book:" + a, x, y, 34, 42);
    }
    DS.text("あつめた", 250, 120, "c"); DS.text(n + "/25", 266, 132, "w");
    DS.frame(4, 150, 312, 62, "w");
    if (pick >= 0 && save.seen[pick]) {
      DS.text(AB[pick].n, 12, 164, "y");
      DS.sysWrap(AB[pick].d, 12, 176, 296, 10, "w", 12);
    } else if (pick >= 0) { DS.sys("まだ手に入れていない能力です．", 12, 162, 10, "g"); }
    else DS.sys("カードをタッチすると説明が出ます．", 12, 162, 10, "g");
  }

  DS.dbg = function () { return { chk: chk, stage: stageNo(DS.V), pct: percent(DS.V), files: DS.ext ? [1, 2, 3].map(function (n) { return fileOf(DS.V, n); }) : null, slots: save.slots, resv: resv, msg: msg, cand: cand, ourPend: ourPend, lv: save.lv, cur: save.cur, rooms: save.rooms, seen: save.seen }; };
  DS.start({
    assets: { font: "assets/font.png", cards: "assets/cards.png" },
    font: { rows: ["0123456789:×％〜・…", "ABCDEFGHIJKLMNOP", "QRSTUVWXYZ！？「」。、", "あいうえおかきくけこさしすせそた", "ちつてとなにぬねのはひふへほまみ",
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
      DS.tabs(TABS, tab);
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
