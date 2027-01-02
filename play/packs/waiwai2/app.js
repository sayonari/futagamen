/* ワイワイワールド2 SOS!!パセリ城 2画面目
 *  リックル … 今の姿（リックル／変身したキャラ）と変身の残り時間，体力，残機，E，変身できる 3 人
 *              変身アイテムを取ると 3 人の絵が順に光る → 絵をタッチすると，そのキャラで光を止めておける（ロック）
 *  ワールド … ワールドの一覧（分かれ道を含む 12 個）と今いる所，行ったことのある所，やられた回数
 *  きろく   … キャラごとの変身した回数・変身していた時間など
 *
 * 書き込みは「ロック」だけ：ゲームが順に光らせている番号（$07E4＝1〜3）と，その進み具合（$07E8）を書く．
 * 変身そのもの（上を押しながら A）は本体の操作のまま．
 */
(function () {
  "use strict";
  var W = 320, H = 240, STAGE = 5;
  var TABS = ["リックル", "ワールド", "きろく"], tab = +(DS.q.get("tab") || 0);
  // キャラ（$07F0〜 に入る番号）
  var CH = [
    { n: "リックル", d: "スーパーロボット．変身アイテムを取って，上を押しながら A で 3 人のだれかに変身できる．" },
    { n: "ゴエモン", d: "「がんばれゴエモン」から．キセルで近くの敵をたたく．" },
    { n: "ウパ", d: "「バイオミラクル ぼくってウパ」から．ガラガラで攻撃する赤ちゃん．体が小さい．" },
    { n: "ビル", d: "「魂斗羅」から．銃をうつ．離れた敵に強い．" },
    { n: "フウマ", d: "「月風魔伝」から．剣で切る．" },
    { n: "シモン", d: "「悪魔城ドラキュラ」から．ムチで少し離れた敵をたたく．" }
  ];
  // ワールド（$07D7 の値の順）．n＝画面に出る番号，t＝題名（build.py が ROM の題名の画面から読む．無ければ番号だけ出す．英語のときは en.js の一言説明）
  var TITLES = (window.WAIWAI2 || {}).titles || [];
  var WORLDS = [1, 2, 3, 3, 4, 5, 6, 6, 7, 8, 8, 9].map(function (n) { return { n: n }; });
  function title(i) { return DS.lang === "ja" ? TITLES[i] || "ワールド " + WORLDS[i].n : "ワールドの説明" + (i + 1); }
  var save = DS.load("waiwai2_ds", { tf: [0, 0, 0, 0, 0, 0], time: [0, 0, 0, 0, 0, 0], deaths: 0, wdeath: {}, seen: {}, locks: 0, best: 0 });
  var prev = null, msg = "", msgT = 0, lock = -1, dirty = 0, holdT = 0;

  function persist() { DS.save("waiwai2_ds", save); }
  function say(s, t) { msg = s; msgT = t || 50; }
  function inGame(V) { return V.mode >= 2 && V.mode <= 5 && V.t0 !== 0; }
  function inStage(V) { return V.mode === STAGE && V.t0 !== 0; }
  function team(V, i) { var c = V["t" + i] | 0; return c >= 1 && c <= 5 ? c : 0; }
  function changed(V) { return inStage(V) && (V.flags & 4) !== 0 && V.timer > 0; }
  function curChar(V) { return changed(V) && V.slot < 3 ? team(V, V.slot) : 0; }

  function tapSlot(V, i) {
    if (!inStage(V)) { say("ステージの中で使えます"); return; }
    if (!team(V, i)) return;
    if (lock === i) { lock = -1; say("ロックを はずした"); return; }
    lock = i; holdT = 0; save.locks++; dirty += 50;
    say(V.roul ? CH[team(V, i)].n + "で止めた．上を押しながら A で変身" : CH[team(V, i)].n + "を予約．変身アイテムを取るとここで止まる", 70);
    hold(V);
  }
  // 光っている番号を lock の位置に保つ．進み具合（下位 3 ビットが 0 になると次へ進む）を 1 に戻してから番号を書く
  function hold(V) {
    if (lock < 0 || !inStage(V) || !V.roul || V.st !== 0) return;
    if (holdT > 0) holdT--;
    var want = lock + 1;
    if (V.hl !== want || ((V.rc & 7) >= 4 && holdT === 0) || (V.rc & 7) === 0) { DS.writes([[0x7E8, (V.rc & 0xF8) | 1], [0x7E4, want]]); holdT = 2; }
  }

  function update(V, first) {
    if (prev && inGame(V)) {
      var c = curChar(V);
      if (inStage(V)) { save.time[c]++; dirty++; }
      if (c && prev.c !== c) { save.tf[c]++; dirty += 50; if (lock >= 0 && V.slot === lock) lock = -1; say(CH[c].n + "に へんしん！"); }
      if (changed(V) && V.timer > save.best) save.best = V.timer;
      if (V.lives < prev.lives && prev.lives - V.lives === 1) { save.deaths++; save.wdeath[V.world] = (save.wdeath[V.world] || 0) + 1; dirty += 50; }
      if (V.world < WORLDS.length && !save.seen[V.world] && V.mode >= 3) { save.seen[V.world] = 1; dirty += 50; }
    }
    hold(V);
    if (dirty >= 50) { dirty = 0; persist(); }
    prev = { c: curChar(V), lives: V.lives };
  }

  // ---- 描画 ----
  function face(c, x, y, s, dim) {
    var g = DS.g;
    g.drawImage(DS.img.faces, c * 32, 0, 32, 32, x, y, 32 * s, 32 * s);
    if (dim) { g.fillStyle = "rgba(0,0,0," + dim + ")"; g.fillRect(x, y, 32 * s, 32 * s); }
  }
  function heart(x, y, v) {     // v：0 から，1 半分，2 いっぱい
    var g = DS.g, c = v ? "#f83800" : "#404040";
    g.fillStyle = c; g.fillRect(x + 1, y, 2, 1); g.fillRect(x + 4, y, 2, 1); g.fillRect(x, y + 1, 7, 2); g.fillRect(x + 1, y + 3, 5, 1); g.fillRect(x + 2, y + 4, 3, 1); g.fillRect(x + 3, y + 5, 1, 1);
    if (v === 1) { g.fillStyle = "#404040"; g.fillRect(x + 4, y, 2, 1); g.fillRect(x + 4, y + 1, 3, 2); g.fillRect(x + 4, y + 3, 2, 1); g.fillRect(x + 4, y + 4, 1, 1); }
  }
  function header(V) {
    DS.rect(0, 0, W, 20, "#000");
    if (!inGame(V)) { DS.text("ワイワイワールド2", 6, 9, "y"); DS.sys("ゲームを始めると表示されます", 150, 5, 10, "g"); return; }
    var w = WORLDS[V.world];
    DS.sys("WORLD " + (w ? w.n : "?"), 4, 4, 11, "y");
    for (var i = 0; i < 8; i++) heart(70 + i * 9, 7, Math.max(0, Math.min(2, V.hp - i * 2)));
    face(0, 150, 2, 0.5, 0); DS.text("×" + Math.max(0, V.lives - 1), 168, 9, "w");
    DS.sys("E", 204, 4, 11, "c"); DS.text("×" + V.ecnt, 214, 9, "w");
    if (changed(V)) { DS.sys("変身", 250, 4, 10, V.timer <= 10 && (DS.tick & 4) ? "r" : "y"); DS.text(DS.pad(V.timer, 2), 276, 9, V.timer <= 10 ? "r" : "w"); }
  }
  function drawMain(V) {
    DS.rect(0, 20, W, H - 20 - DS.TAB_H, "#001040");
    var on = inGame(V), c = on ? curChar(V) : 0, ch = changed(V);
    // 今の姿
    DS.frame(2, 22, 316, 84, ch ? "y" : "w", "#000");
    face(c, 10, 30, 2, 0);
    DS.text(CH[c].n, 84, 38, ch ? "y" : "w");
    if (ch) {
      var low = V.timer <= 10;
      DS.sys("のこり", 150, 30, 10, "w"); DS.sys("" + V.timer, 186, 24, 22, low && (DS.tick & 4) ? "r" : "y"); DS.sys("秒", 216, 34, 10, "w");
      DS.bar(84, 50, 226, 9, V.timer, 60, low ? "r" : "n");
      DS.sysWrap(msgT > 0 ? msg : CH[c].d + " ダメージを受けると時間が減る．", 84, 64, 226, 10, msgT > 0 ? "y" : "w", 12);
    } else DS.sysWrap(msgT > 0 ? msg : (on ? CH[0].d : "変身できる 3 人と残り時間を表示します．"), 84, 50, 226, 10, msgT > 0 ? "y" : "w", 12);
    // 変身できる 3 人
    var roul = inStage(V) && V.roul !== 0;
    DS.sys(roul ? "光っているキャラに変身できる：上を押しながら A" : "変身アイテムを取ると 3 人の絵が順に光る", 6, 109, 10, roul ? "y" : "g");
    for (var i = 0; i < 3; i++) {
      var t = on ? team(V, i) : 0, x = 2 + i * 106, y = 124, hl = roul && V.hl === i + 1, lk = lock === i, cur = ch && V.slot === i;
      DS.frame(x, y, 104, 88, hl ? ((DS.tick & 2) ? "y" : "o") : lk ? "c" : cur ? "n" : "w", hl ? "#403000" : "#000");
      if (t) {
        face(t, x + 8, y + 10, 1.5, cur ? 0.5 : 0);
        DS.text(CH[t].n, x + 60, y + 22, hl ? "y" : "w");
        if (lk) { DS.text("ロック", x + 60, y + 42, "c"); }
        else if (cur) DS.text("いま", x + 60, y + 42, "n");
        DS.sys(lk ? "タッチで はずす" : "タッチで止める", x + 52, y + 68, 9, lk ? "c" : "g", "center");
      } else DS.sys("—", x + 52, y + 36, 12, "g", "center");
      DS.hit("slot:" + i, x, y, 104, 88);
    }
  }
  function drawWorld(V) {
    DS.rect(0, 20, W, H - 20 - DS.TAB_H, "#000");
    var on = inGame(V), n = 0;
    for (var i = 0; i < WORLDS.length; i++) {
      var w = WORLDS[i], y = 22 + i * 15, cur = on && V.world === i, seen = !!save.seen[i], d = save.wdeath[i] || 0;
      if (seen) n++;
      if (cur) DS.rect(0, y, W, 14, "#203060");
      DS.rect(4, y + 3, 8, 8, seen ? "n" : "d"); DS.rect(5, y + 4, 6, 6, cur ? "y" : seen ? "#0a5010" : "#000");
      DS.sys("" + w.n, 18, y + 1, 10, cur ? "y" : seen ? "w" : "g");
      DS.sys(title(i), 30, y + 2, 9, cur ? "y" : seen ? "w" : "g");
      if (d) DS.sys("×" + d, 314, y + 2, 9, "r", "right");
    }
    DS.sys("行ったワールド " + n + "/12（3・6・8 は分かれ道）　赤＝やられた回数", 4, 203, 8, "g");
  }
  function time(n) { var s = Math.round(n / 10); return ((s / 60) | 0) + ":" + DS.pad(s % 60, 2, "0"); }
  function drawRecord(V) {
    DS.rect(0, 20, W, H - 20 - DS.TAB_H, "#000");
    DS.frame(2, 22, 316, 190, "w");
    DS.sys("変身した回数", 150, 27, 9, "y", "center"); DS.sys("その姿でいた時間", 250, 27, 9, "y", "center");
    for (var c = 0; c < 6; c++) {
      var y = 40 + c * 24, mine = inGame(V) && (c === 0 || team(V, 0) === c || team(V, 1) === c || team(V, 2) === c);
      face(c, 8, y, 0.625, mine ? 0 : 0.6);
      DS.text(CH[c].n, 34, y + 9, inGame(V) && curChar(V) === c ? "y" : mine ? "w" : "g");
      DS.sys(c ? "" + save.tf[c] : "—", 160, y + 4, 10, "w", "right");
      DS.sys(time(save.time[c]), 270, y + 4, 10, "w", "right");
    }
    DS.sys("やられた回数 " + save.deaths + "　　ロックを使った回数 " + save.locks, 8, 186, 9, "c");
    DS.button("reset", 262, 192, 52, 17, "", false, "g"); DS.sys("けす", 288, 195, 9, "g", "center");
  }

  var resetArm = 0;
  DS.dbg = function () { return { lock: lock, msg: msg, tf: save.tf, deaths: save.deaths, seen: save.seen }; };
  DS.start({
    assets: { font: "assets/font.png", faces: "assets/faces.png" },
    font: { rows: ["0123456789\u0000\u0000\u0000\u0000\u0000\u0000", "あいうえおかきくけこさしすせそた", "ちつてとなにぬねのはひふへほまみ", "むめもやゆよらりるれろわをん\u0000\u0000", "\u0000\u0000ー\u0000？！",
                   "アイウエオカキクケコサシスセソタ", "チツテトナニヌネノハヒフヘホマミ", "ムメモヤユヨラリルレロワヲン\u0000\u0000", "\u0000ッ"],
            daku: "above", dakuIdx: 131, handakuIdx: 130, alias: { "-": "ー", "!": "！", "?": "？" } },
    init: function (V) {
      var d = { mode: 0, world: 0, hp: 16, lives: 3, ecnt: 0, t0: 0, t1: 0, t2: 0, hl: 0, roul: 0, rc: 0, slot: 0, flags: 0, timer: 0, st: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
      ["tf", "time"].forEach(function (k) { if (!save[k] || save[k].length !== 6) save[k] = [0, 0, 0, 0, 0, 0]; });
      if (!save.wdeath) save.wdeath = {};
      if (!save.seen) save.seen = {};
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      [drawMain, drawWorld, drawRecord][tab](V);
      header(V);
      DS.tabs(TABS, tab);
    },
    tap: function (id) {
      var V = DS.V;
      if (!id) return;
      if (id !== "reset") resetArm = 0;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id.indexOf("slot:") === 0) tapSlot(V, +id.slice(5));
      else if (id === "reset" && ++resetArm >= 2) { save.tf = [0, 0, 0, 0, 0, 0]; save.time = [0, 0, 0, 0, 0, 0]; save.deaths = 0; save.wdeath = {}; save.locks = 0; persist(); resetArm = 0; }
    }
  });
})();
