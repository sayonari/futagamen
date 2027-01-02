/* ヨッシーのクッキー 2画面目（1人用のステージクリア型）
 *  PLAY  … ラウンド・ステージ・スピード・得点，クッキーの種類ごとの「盤面の枚数・メーター・消した枚数」，
 *          その種類で横 1 列／縦 1 列を作れるか，いちばんそろいかけている列
 *  BOARD … 盤面の写し．行・列ごとに「いちばん多い種類」と「あと何枚でそろうか」．あと 1 枚の列は点滅
 *  RECORD… 自己ベスト，ラウンドごとの到達ステージ，最近のゲーム
 * 書き込みは一切しない．
 */
(function () {
  "use strict";
  var W = 320, H = 240;
  var TABS = ["PLAY", "BOARD", "RECORD"], tab = +(DS.q.get("tab") || 0);
  // 種類の番号：盤面のタイル番号 $10＋2×番号．0=ハート 1=花 2=みどり 3=市松 4=リング 5=ヨッシー（何にでもなる）
  var NAME = ["ハート", "花", "みどり", "市松", "リング", "ヨッシー"], SPEED = ["", "LOW", "MED", "HI"];
  var MAIN = ["#f83830", "#f878a8", "#58d854", "#c87830", "#f8c070", "#58d854"];
  var COLS = 8;

  var save = DS.load("yoshicookie_ds", null) || {};
  (function (d) { for (var k in d) if (!(k in save)) save[k] = d[k]; })({ best: { score: 0 }, rd: {}, hist: [], games: 0, stages: 0, lines: [0, 0, 0, 0, 0] });
  var sess = null, an = null, msg = "", msgT = 0, dirty = false, saveT = 0, lastG = null;

  function say(s) { msg = s; msgT = 40; }
  function inGame(V) { return V.round >= 1 && V.round <= 99 && V.sd0 >= 0xD0 && V.sd0 <= 0xD9 && V.sd6 >= 0xD0 && V.sd6 <= 0xD9; }
  function playing(V) { return inGame(V) && V.stage >= 1 && V.stage <= 250; }
  function stageNo(V) { return ((V.stage - 1) % 10) + 1; }      // $78 は（ラウンド−1）×10＋ステージ
  function score(V) { var s = 0; for (var i = 0; i < 7; i++) s = s * 10 + ((V["sd" + i] - 0xD0) & 15); return s; }
  // 盤面：$0200〜 に 32 バイトで 1 行（クッキー 1 枚＝2×2 タイル，左上のタイル番号から種類を出す）．画面の行 r（上が 0）は $0200＋r×32，8 行ぶん．
  // 置かれている範囲は $03E4〜$03E7（上・下・左・右．タイル単位）．
  // 9 行目（$0300〜）に「上から来る行」が，$0340 から手前へ 4 バイトずつ「右から来る列」（下から順）が入っている
  function typeAt(f, o) { var t = f[o]; return t >= 0x10 && t <= 0x1B && !(t & 1) && f[o + 1] === t + 1 && f[o + 16] === t + 16 ? (t - 0x10) >> 1 : -1; }
  function typeAt4(f, o) { var t = f[o]; return t >= 0x10 && t <= 0x1B && !(t & 1) && f[o + 1] === t + 1 && f[o + 2] === t + 16 ? (t - 0x10) >> 1 : -1; }      // 4 バイト（左上・右上・左下・右下）の並び
  function gridOf(V) {
    var f = V.field; if (!f || f.length < 324) return null;
    var g = [];
    for (var r = 0; r < 9; r++) for (var c = 0; c < COLS; c++) g.push(typeAt(f, r * 32 + c * 2));
    return g;
  }
  function analyze(V) {
    var g = gridOf(V); an = null; if (!g) return;
    var r0 = V.bt >> 1, r1 = V.bb >> 1, c0 = V.bl >> 1, c1 = V.br >> 1, cnt = [0, 0, 0, 0, 0, 0], r, c, t, n = 0, f = V.field;
    if (!(r0 <= r1 && r1 <= 7 && c0 <= c1 && c1 <= 7) || !playing(V)) { r0 = 0; r1 = -1; c0 = 0; c1 = -1; }
    for (r = r0; r <= r1; r++) for (c = c0; c <= c1; c++) { t = g[r * COLS + c]; if (t >= 0) { n++; cnt[t]++; } }
    // これから来るクッキー：行（上から）と列（右から）
    var inRow = [], inCol = [];
    if (n) {
      for (c = c0; c <= c1; c++) inRow.push(g[8 * COLS + c]);
      for (r = 0; r <= r1 - r0 + 1; r++) inCol.unshift(typeAt4(f, 0x140 - 4 * r));
    }
    an = { g: g, n: n, cnt: cnt, r0: r0, r1: r1, c0: c0, c1: c1, R: n ? r1 - r0 + 1 : 0, C: n ? c1 - c0 + 1 : 0, rows: [], cols: [], best: null, inRow: inRow, inCol: inCol };
    if (!n) return;
    // 行・列ごとに，いちばん多い種類と「あと何枚でそろうか」．ヨッシーは何の種類にも数える．盤面にその種類が足りなければ「作れない」
    function line(cells, len) {
      var k = [0, 0, 0, 0, 0], y = 0, i, bt = -1, bn = -1;
      for (i = 0; i < cells.length; i++) { if (cells[i] === 5) y++; else if (cells[i] >= 0) k[cells[i]]++; }
      for (i = 0; i < 5; i++) if (cnt[i] + cnt[5] >= len && k[i] + y > bn) { bn = k[i] + y; bt = i; }
      return bt < 0 ? { type: -1, need: 99 } : { type: bt, need: len - bn };
    }
    for (r = r0; r <= r1; r++) { var cs = []; for (c = c0; c <= c1; c++) cs.push(g[r * COLS + c]); an.rows.push(line(cs, an.C)); }
    for (c = c0; c <= c1; c++) { var cs2 = []; for (r = r0; r <= r1; r++) cs2.push(g[r * COLS + c]); an.cols.push(line(cs2, an.R)); }
    var all = an.rows.map(function (l, i) { return { need: l.need, type: l.type, name: "横 " + (i + 1) + " 行目" }; })
      .concat(an.cols.map(function (l, i) { return { need: l.need, type: l.type, name: "縦 " + (i + 1) + " 列目" }; }));
    all.sort(function (a, b) { return a.need - b.need; });
    all = all.filter(function (l) { return l.need > 0 && l.need < 99; });       // あと 0 枚（そろっている）はゲームがすぐ消すので候補にしない
    an.best = all.length ? all[0] : null; an.near = all.filter(function (l) { return l.need === 1; }).length;
  }
  function newSess(V) { return { round: V.round, stage0: 0, stage: 0, abs: 0, score: 0, lines: 0, over: false }; }
  function finish() {
    if (!sess || sess.over) return;
    sess.over = true;
    if (sess.score === 0 && sess.lines === 0) return;
    save.games++;
    save.hist.unshift({ r: sess.round0 || sess.round, a: sess.stage0, r2: sess.round, b: sess.stage, s: sess.score, l: sess.lines });
    save.hist = save.hist.slice(0, 6);
    DS.save("yoshicookie_ds", save); dirty = false;
  }
  function update(V) {
    analyze(V);
    if (!inGame(V)) { finish(); lastG = null; return; }
    var sc = score(V), i;
    if (!sess || sess.over || sc < sess.score) { finish(); sess = newSess(V); lastG = null; }
    if (playing(V)) {
      if (sess.abs && V.stage === sess.abs + 1) {       // ステージクリア（10 面でラウンドが進む）
        save.stages++; var k = String(sess.round);
        if (!(save.rd[k] >= sess.stage)) save.rd[k] = sess.stage;
        say("ステージ " + sess.stage + " クリア！"); dirty = true;
      }
      if (!sess.abs) { sess.round0 = V.round; sess.stage0 = stageNo(V); }
      sess.abs = V.stage; sess.stage = stageNo(V); sess.round = V.round;
      // メーター（その種類の列を消した回数．ステージごとに 0 に戻る）が増えた分を数える
      var gv = [V.g0, V.g1, V.g2, V.g3, V.g4];
      if (lastG) for (i = 0; i < 5; i++) if (gv[i] > lastG[i] && gv[i] - lastG[i] <= 5) { sess.lines += gv[i] - lastG[i]; save.lines[i] += gv[i] - lastG[i]; dirty = true; }
      lastG = gv;
    }
    sess.score = sc;
    if (sc > save.best.score) { save.best.score = sc; dirty = true; }
    if (dirty && ++saveT >= 20) { saveT = 0; dirty = false; DS.save("yoshicookie_ds", save); }
  }
  DS.dbg = function () { return { sess: sess, an: an && { n: an.n, cnt: an.cnt, R: an.R, C: an.C, rows: an.rows, cols: an.cols, best: an.best, near: an.near, inRow: an.inRow, inCol: an.inCol }, msg: msgT > 0 ? msg : "" }; };

  // ---- 描画 ----
  // 種類を表す記号（自作の絵．ゲームの種類をハート・花・十字・市松・輪に見立て，四角を並べて描いたもの．原作の画素は写していない．s＝大きさ）
  function cookie(t, x, y, s) {
    var g = DS.g, u = s / 12, R = function (a, b, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x + a * u), Math.round(y + b * u), Math.max(1, Math.round(w * u)), Math.max(1, Math.round(h * u))); };
    if (t === 0) { R(1, 2, 4, 5, "#f83830"); R(7, 2, 4, 5, "#f83830"); R(2, 1, 2, 1, "#f83830"); R(8, 1, 2, 1, "#f83830"); R(1, 4, 10, 3, "#f83830"); R(2, 7, 8, 1, "#f83830"); R(3, 8, 6, 1, "#f83830"); R(4, 9, 4, 1, "#f83830"); R(5, 10, 2, 1, "#f83830"); R(2, 3, 2, 1, "#fff"); }
    else if (t === 1) { R(4, 0, 4, 12, "#f878a8"); R(0, 4, 12, 4, "#f878a8"); R(1, 1, 10, 10, "#f878a8"); R(1, 1, 2, 2, "#000"); R(9, 1, 2, 2, "#000"); R(1, 9, 2, 2, "#000"); R(9, 9, 2, 2, "#000"); R(4, 4, 4, 4, "#f8d038"); }
    else if (t === 2) { R(5, 0, 2, 12, "#58d854"); R(0, 5, 12, 2, "#58d854"); R(3, 2, 6, 8, "#58d854"); R(2, 3, 8, 6, "#58d854"); R(5, 5, 2, 2, "#f8f8a0"); }
    else if (t === 3) { R(1, 1, 10, 10, "#f8e0b0"); R(1, 1, 5, 5, "#a05010"); R(6, 6, 5, 5, "#a05010"); }
    else if (t === 4) { R(3, 1, 6, 10, "#f8c070"); R(1, 3, 10, 6, "#f8c070"); R(2, 2, 8, 8, "#f8c070"); R(5, 4, 2, 4, "#000"); R(4, 5, 4, 2, "#000"); }
    else if (t === 5) { R(5, 0, 2, 12, "#58d854"); R(0, 5, 12, 2, "#58d854"); R(2, 2, 8, 8, "#58d854"); R(4, 4, 4, 4, "#fff"); }      // どの種類にもなる印
  }
  function box(x, y, w, h, title, c) { DS.frame(x, y, w, h, c || "w"); DS.text(title, x + 8, y + 6, c || "w"); }

  function drawPlay(V) {
    var on = inGame(V), i;
    DS.frame(4, 4, 312, 34, "w");
    DS.text("ROUND " + DS.pad(on ? V.round : 0, 2, "0"), 12, 10, "w"); DS.text("STAGE " + (on && playing(V) ? DS.pad(stageNo(V), 2, "0") : "--"), 96, 10, "y");
    DS.text("SPEED " + (on ? SPEED[V.speed] || "-" : "-"), 180, 10, "o");
    DS.text("SCORE " + DS.pad(on ? score(V) : 0, 7, "0"), 12, 23, "w");
    if (an && an.n) DS.sys("盤面 縦" + an.R + "×横" + an.C + "（" + an.n + "枚）", 196, 21, 10, "c");
    else if (on && !playing(V)) DS.sys("つぎのステージへ", 196, 21, 10, "g");

    // 種類ごとの表
    DS.frame(4, 40, 312, 110, "w");
    DS.sys("盤面", 60, 44, 9, "g"); DS.sys("メーター（列を消した回数）", 96, 44, 9, "g"); DS.sys("消した", 216, 44, 9, "g"); DS.sys("作れる列", 262, 44, 9, "g");
    for (i = 0; i < 5; i++) {
      var y = 58 + i * 18, n = an ? an.cnt[i] : 0, gv = on ? Math.min(5, V["g" + i]) : 0, ck = on ? V["ck" + i] : 0;
      cookie(i, 12, y, 14); DS.sys(NAME[i], 30, y + 1, 9, "w");
      DS.text(DS.pad(n, 2), 66, y + 3, n ? "w" : "d");
      for (var k = 0; k < 5; k++) { DS.rect(98 + k * 20, y + 2, 17, 10, "#202020"); if (k < gv) DS.rect(99 + k * 20, y + 3, 15, 8, MAIN[i]); }
      DS.text(DS.pad(ck, 2), 222, y + 3, ck ? "w" : "d"); DS.sys("枚", 240, y + 1, 9, "g");
      if (an && an.n) {
        var y5 = an.cnt[5], canR = n + y5 >= an.C && n > 0, canC = n + y5 >= an.R && n > 0;
        DS.sys("横", 266, y + 1, 10, canR ? "y" : "d"); DS.sys("縦", 286, y + 1, 10, canC ? "y" : "d");
      }
    }
    // いちばん近い列
    DS.frame(4, 152, 312, 60, "w");
    if (msgT > 0) DS.sys(msg, 12, 160, 13, "y");
    else if (!on) DS.sys("ゲームをはじめてね", 12, 160, 12, "g");
    else if (!an) DS.sys("盤面のデータが届いていません", 12, 160, 11, "g");
    else if (!an.n || !an.best) DS.sys(playing(V) ? "クッキーを待っています" : "ステージクリア！", 12, 160, 12, "g");
    else {
      DS.sys("いちばんそろいかけ：", 12, 158, 10, "w"); DS.sys(an.best.name, 116, 158, 10, "y");
      cookie(an.best.type, 186, 156, 14); DS.sys("あと " + an.best.need + " 枚", 206, 157, 12, an.best.need <= 1 ? ((DS.tick >> 2) & 1 ? "y" : "w") : "w");
      DS.sys("あと 1 枚でそろう列", 12, 176, 10, "w"); DS.text(DS.pad(an.near, 2), 116, 178, an.near ? "y" : "d"); DS.sys("本", 136, 176, 10, "w");
      if (an.cnt[5]) { cookie(5, 170, 174, 14); DS.sys("ヨッシー " + an.cnt[5] + " 枚（どの種類にもなる）", 188, 176, 9, "n"); }
      DS.sys("「作れる列」＝盤面の枚数が 1 列ぶん足りている種類", 12, 194, 9, "g");
    }
  }

  function drawBoard(V) {
    var S = 22, bx = 8, by = 26, r, c, i;
    DS.frame(4, 4, 312, 208, "w");
    if (!an) return DS.sys("盤面のデータが届いていません", 160, 100, 11, "g", "center");
    if (!an.n) return DS.sys(inGame(V) ? "盤面にクッキーがありません" : "ゲームをはじめてね", 160, 100, 11, "g", "center");
    var g = an.g, blink = (DS.tick >> 2) & 1; if (an.R > 7 || an.C > 7) S = 20;
    DS.sys("行・列ごとの「あと何枚でそろうか」", 12, 8, 10, "y");
    for (r = an.r0; r <= an.r1; r++) {
      var y = by + (r - an.r0) * S, L = an.rows[r - an.r0];
      for (c = an.c0; c <= an.c1; c++) { var t = g[r * COLS + c], x = bx + (c - an.c0) * S; DS.rect(x, y, S - 1, S - 1, "#141414"); if (t >= 0) cookie(t, x + 2, y + 2, S - 5); }
      var rx = bx + an.C * S + 4;
      if (L.type >= 0) { cookie(L.type, rx, y + 4, 12); DS.text(String(L.need), rx + 16, y + 7, L.need <= 1 ? (blink ? "y" : "w") : L.need === 2 ? "w" : "g"); }
      else DS.text("-", rx + 4, y + 7, "d");
    }
    for (c = an.c0; c <= an.c1; c++) {
      var x2 = bx + (c - an.c0) * S, y2 = by + an.R * S + 3, L2 = an.cols[c - an.c0];
      if (L2.type >= 0) { cookie(L2.type, x2 + 1, y2, 12); DS.text(String(L2.need), x2 + 13, y2 + 3, L2.need <= 1 ? (blink ? "y" : "w") : L2.need === 2 ? "w" : "g"); }
      else DS.text("-", x2 + 6, y2 + 3, "d");
    }
    // カーソル
    var cr = (V.cy >> 1), cc = (V.cx >> 1);
    if (cr >= an.r0 && cr <= an.r1 && cc >= an.c0 && cc <= an.c1) { DS.g.strokeStyle = blink ? "#fff" : "#3cbcfc"; DS.g.lineWidth = 1; DS.g.strokeRect(bx + (cc - an.c0) * S + 0.5, by + (cr - an.r0) * S + 0.5, S - 2, S - 2); }
    // 右：説明と枚数
    var px = 232;
    DS.sys("枚数", px, 26, 9, "g");
    for (i = 0; i < 6; i++) { if (i === 5 && !an.cnt[5]) continue; cookie(i, px, 40 + i * 16, 12); DS.text(DS.pad(an.cnt[i], 2), px + 18, 42 + i * 16, an.cnt[i] ? "w" : "d"); DS.sys(an.cnt[i] + an.cnt[5] >= an.C && an.cnt[i] ? "横" : "", px + 40, 40 + i * 16, 9, "y"); DS.sys(an.cnt[i] + an.cnt[5] >= an.R && an.cnt[i] ? "縦" : "", px + 54, 40 + i * 16, 9, "y"); }
    // これから来るクッキー
    DS.sys("上から来る行", px - 4, 138, 9, "c");
    for (i = 0; i < an.inRow.length; i++) if (an.inRow[i] >= 0) cookie(an.inRow[i], px - 4 + i * 10, 150, 9);
    DS.sys("右から来る列(上から)", px - 4, 164, 9, "c");
    for (i = 0; i < an.inCol.length; i++) if (an.inCol[i] >= 0) cookie(an.inCol[i], px - 4 + i * 10, 176, 9);
    DS.sys("数字＝足りない枚数", px - 4, 192, 9, "g");
  }

  function drawRecord(V) {
    var i;
    DS.frame(4, 4, 150, 62, "w"); DS.sys("自己ベスト", 12, 8, 10, "y");
    DS.sys("得点", 12, 26, 10, "w"); DS.rtext(DS.pad(save.best.score, 7, "0"), 146, 28, "w");
    DS.sys("クリアしたステージ", 12, 44, 10, "w"); DS.rtext(String(save.stages), 130, 46, "w"); DS.sys("回", 134, 44, 9, "w");
    DS.frame(158, 4, 158, 62, "w"); DS.sys("消した列（種類ごと）", 166, 8, 10, "y");
    for (i = 0; i < 5; i++) { cookie(i, 166 + i * 30, 26, 12); DS.text(DS.pad(save.lines[i], 3), 162 + i * 30, 44, "w"); }
    DS.frame(4, 68, 312, 36, "w"); DS.sys("ラウンドごとのクリアした最高ステージ", 12, 72, 10, "y");
    var ks = Object.keys(save.rd).map(Number).sort(function (a, b) { return a - b; });
    if (!ks.length) DS.sys("まだクリアしていません", 220, 73, 9, "g");
    for (i = 0; i < Math.min(8, ks.length); i++) { DS.text("R" + DS.pad(ks[i], 2, "0"), 12 + i * 38, 88, "o"); DS.text(DS.pad(save.rd[ks[i]], 2), 12 + i * 38 + 22, 88, "w"); }
    DS.frame(4, 106, 312, 106, "w"); DS.sys("最近のゲーム", 12, 110, 10, "y");
    DS.sys("はじめ", 84, 110, 9, "g"); DS.sys("おわり", 132, 110, 9, "g"); DS.sys("得点", 204, 110, 9, "g"); DS.sys("列", 284, 110, 9, "g");
    if (!save.hist.length) DS.sys("まだ記録がありません", 160, 150, 10, "g", "center");
    for (i = 0; i < Math.min(6, save.hist.length); i++) {
      var e = save.hist[i], y = 126 + i * 14, best = e.s === save.best.score && e.s > 0;
      DS.text(String(i + 1), 12, y, "g"); DS.text(e.r + "-" + e.a, 84, y, "o"); DS.text(">", 116, y, "g"); DS.text((e.r2 || e.r) + "-" + e.b, 132, y, "w");
      DS.text(DS.pad(e.s, 7, "0"), 190, y, best ? "y" : "w"); DS.text(DS.pad(e.l, 3), 276, y, "c");
    }
  }

  DS.start({
    assets: { font: "assets/font.png" },
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ"], daku: "none" },
    init: function (V) {
      var d = { round: 0, stage: 0, speed: 2, cx: 0, cy: 0 }, i;
      for (var k in d) if (!(k in V)) V[k] = d[k];
      for (i = 0; i < 7; i++) if (!("sd" + i in V)) V["sd" + i] = 0;
      for (i = 0; i < 5; i++) { if (!("g" + i in V)) V["g" + i] = 0; if (!("ck" + i in V)) V["ck" + i] = 0; }
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      DS.rect(0, 0, W, H, "#000");
      [drawPlay, drawBoard, drawRecord][tab](V);
      DS.tabs(TABS, tab);
    },
    tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); }
  });
})();
