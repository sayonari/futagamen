/* アイスクライマー 2画面目 ―― 山の案内板
 *  のぼる … いまの山の全体図（8階ぶん．上の画面より先まで見える）：残っているブロック・穴・流れる床・雲，自分の場所．つぎの階のようす，シロクマが来るまでの秒，この山で取った物
 *  山えらび … 32 の山の図つき一覧．タイトル画面で「ここから」にさわると，その山から始められる
 *  きろく・山べつ … 記録帳（rec.js）
 * 書き込みは1つだけ：タイトル画面（$55=0）のときに $59（山の番号−1）へ1バイト．番地は games/iceclimber/NOTES.md
 */
(function () {
  "use strict";
  var TABS = [["のぼる", "popo"], ["山えらび", "nana"], ["きろく", "bird"], ["山べつ", "topi"]], tab = +(DS.q.get("tab") || 0), pick = -1;
  var A_MT = 0x59, stages = []; for (var n = 0; n < 32; n++) stages.push({ k: n, name: "山" + (n + 1) });
  var save = REC.init({ key: "iceclimber_ds", stages: stages }), cnt = { ice: 0, veg: 0, bird: 0, brick: 0 }, wasPlay = false, msg = "", msgT = 0, livesKeep = 0, topFloor = 1, bearMax = 70, rn = 0;
  RV.theme({ card: "#ffffff", line: "#4a90e0", ink: "#163a6a", sub: "#5a7aa0", accent: "#e0407a", dark: "#1a58b8", hi: "#ffe23c", pageInk: "#163a6a" });

  function score(V) { return (REC.bcd(V.sc0) * 10000 + REC.bcd(V.sc1) * 100 + REC.bcd(V.sc2)) * 10; }
  function on(V) { return V.demo === 0 && V.mode !== 0; }
  function atTitle(V) { return V.demo === 0 && V.mode === 0; }
  function floorOf(V, y) { if (V.mode >= 2 && V.mode <= 4) return 9; return Math.max(1, (V.scroll - 3) + Math.round((0xC0 - Math.min(y, 0xC0)) / 48)); }
  function floor(V) { return floorOf(V, V.py); }
  function lives(V) { if (V.lives !== 0x80) livesKeep = V.lives > 127 ? V.lives - 256 : V.lives; return livesKeep; }   // 0 の次は $FF…，$80 はゲームオーバーの印
  function say(s) { msg = s; msgT = 45; }
  function bear(V) { return (V.bt + (V.bt2 ? 255 : 0)) * 11 / 60; }                      // $3D は 11 コマで 1 へる．$2C が残っていれば，そのあと 255 からもう1回
  function update(V) {
    var o = on(V), s0 = REC.sess, ord0 = s0 ? s0.order : -1; if (o && V.mode === 1 && rn++ % 6 === 0) N.read({ bgBank: 0x1000 });
    REC.feed({ on: o, score: score(V), order: V.mt, stage: V.mt, name: "山" + (V.mt + 1), lives: lives(V), keep: true });
    var s = REC.sess;
    if (o && s && V.mode >= 1 && V.mode <= 3) { if (s.order !== ord0 || !wasPlay) { topFloor = 1; } cnt = { ice: V.ice, veg: V.veg, bird: V.bird, brick: V.brick }; var f = floor(V); if (f > topFloor && f <= 12) topFloor = f; bearMax = wasPlay ? Math.max(bearMax, bear(V)) : Math.max(5, bear(V)); wasPlay = true; }
    else if (wasPlay) {                       // 山が終わった（集計画面へ）．数は集計中に減っていくので，直前の値を記録に足す
      wasPlay = false; REC.add("brick", cnt.brick); REC.add("veg", cnt.veg); REC.add("bird", cnt.bird); REC.add("ice", cnt.ice); REC.max("brick1", cnt.brick); REC.max("veg1", cnt.veg); if (topFloor > 8) REC.add("bonus"); }
  }

  // ---- 絵 ----
  function page() { K.draw(K.cache("page", 320, 240, function (g) {
    var b = g.createLinearGradient(0, 0, 0, 240); b.addColorStop(0, "#5cb8ff"); b.addColorStop(1, "#dff4ff"); g.fillStyle = b; g.fillRect(0, 0, 320, 240);
    [[60, 90, 150, "#a8d4f4"], [210, 60, 190, "#8cc4ee"], [300, 100, 120, "#b8def8"]].forEach(function (m) { g.fillStyle = m[3]; g.beginPath(); g.moveTo(m[0] - m[2] / 2, 214); g.lineTo(m[0], m[1]); g.lineTo(m[0] + m[2] / 2, 214); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(m[0], m[1]); g.lineTo(m[0] - m[2] * 0.13, m[1] + 30); g.lineTo(m[0] - m[2] * 0.05, m[1] + 24); g.lineTo(m[0] + m[2] * 0.02, m[1] + 34); g.lineTo(m[0] + m[2] * 0.12, m[1] + 28); g.fill(); });
    for (var i = 0, q = 5; i < 60; i++) { q = (q * 1103 + 377) % 65521; g.fillStyle = "rgba(255,255,255,.9)"; g.beginPath(); g.arc(q % 320, (q >> 4) % 214, 0.8 + i % 3 * 0.6, 0, 7); g.fill(); }
  }), 0, 0); }
  var ZONE = [["#5cc84a", "#2c8a2a", "#d8ffc0"], ["#e08a3a", "#9a4c14", "#ffe0b0"], ["#6ab8ff", "#2468c0", "#e8f8ff"]];
  function zone(f) { return ZONE[f <= 2 ? 0 : f <= 5 ? 1 : 2]; }
  function cellOf(V, live, mt, r, c) { if (live) { var v = V.mapr[r * 24 + c]; return v > 127 ? "_" : v === 0 ? "=" : v === 3 ? "3" : v === 4 ? "4" : "#"; } return ICE.rows[mt][r][c]; }
  // 山の図．X,Y＝左上，W＝幅，H＝1階の高さ．live＝いまのゲームの床（こわした所も反映）
  function mountain(g, V, live, mt, X, Y, W, H, t) {
    var cw = W / 24, r, c, base = Y + 8 * H, k = live ? V.kd : ICE.kind[mt], th = Math.max(2, H * 0.24);
    for (r = 0; r < 8; r++) {                 // 岩はだ
      var z = zone(r + 1), y0 = base - r * H, ins = r * W * 0.012, wd = W * 0.115; g.fillStyle = z[1];
      [[X - 4 + ins, 1], [X + W + 4 - ins, -1]].forEach(function (s) { g.beginPath(); g.moveTo(s[0] - s[1] * 6, y0); g.lineTo(s[0] + s[1] * wd, y0); g.lineTo(s[0] + s[1] * wd * 0.62, y0 - H * 0.55); g.lineTo(s[0] + s[1] * wd * 0.45, y0 - H); g.lineTo(s[0] - s[1] * 6, y0 - H); g.fill(); });
    }
    for (r = 0; r < 8; r++) {
      z = zone(r + 1); var y = base - r * H, kd = k[r], flow = kd === 0xD3 || kd === 0x8F ? 1 : kd === 0xCD || kd === 0x8C ? -1 : 0;
      for (c = 0; c < 24; c++) { var v = cellOf(V, live, mt, r, c), x = X + c * cw; if (v === "_") continue; if (v === "4") { g.fillStyle = z[1]; g.fillRect(x, y - 0.5, cw + 0.2, H - th + 1); g.fillStyle = z[2]; g.fillRect(x, y - 0.5, cw * 0.25, H - th + 1); v = "3"; }
        g.fillStyle = flow && v !== "3" ? "#ffd84a" : v === "#" ? z[0] : z[1]; g.fillRect(x, y, cw + 0.2, th); if (v === "#") { g.fillStyle = z[2]; g.fillRect(x, y, cw - 0.4, th * 0.3); g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(x + cw - 0.6, y, 0.6, th); } else if (v === "3") { g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(x, y, cw, th * 0.22); } }
      if (flow) { g.fillStyle = "#c04a00"; for (c = 0; c < 6; c++) { var q = X + W * 0.1 + ((c * 4 + (t * 0.35 * flow + 400)) % 24) / 24 * W * 0.8, cc = Math.floor((q - X) / cw); if (cellOf(V, live, mt, r, Math.max(0, Math.min(23, cc))) === "_") continue; g.beginPath(); g.moveTo(q - flow * 2, y); g.lineTo(q + flow * 2.5, y + th / 2); g.lineTo(q - flow * 2, y + th); g.fill(); } }
      if (kd === 1) for (c = 0; c < 2; c++) { q = X + W * (0.3 + 0.36 * c) + Math.sin(t * 0.05 + r + c * 2) * W * 0.12; g.fillStyle = "#fff"; [[0, 1], [-0.032, 0.75], [0.032, 0.75]].forEach(function (p) { g.beginPath(); g.arc(q + p[0] * W, y + th / 2, th * 0.8 * p[1], 0, 7); g.fill(); }); }
    }
  }
  var MX = 14, MY = 42, MW = 132, MH = 20.3;
  function mapX(x) { return MX + (x - 32) / 192 * MW; }
  function mapY(V, y) { if (V.mode === 2 || V.mode === 3) return MY + 2 - Math.max(-6, Math.min(22, (0xB0 - y) / 6)); return MY + 8 * MH - ((V.scroll - 4) + (0xD0 - y) / 48) * MH; }      // y＝人の足もと
  function bigMap(V) {
    var g = DS.g, t = DS.tick, f = floor(V), i; K.box(3, 3, 154, 209, 8, "#0c2350", "#fff", 2); g.save(); K.path(g, 5, 5, 150, 205, 6); g.clip();
    var b = g.createLinearGradient(0, 5, 0, 210); b.addColorStop(0, "#1a3a8a"); b.addColorStop(1, "#4a8ad8"); g.fillStyle = b; g.fillRect(5, 5, 150, 205);
    g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(5, mapY(V, 224), 150, mapY(V, 0) - mapY(V, 224)); 
    K.t("ボーナス", 80, 8, 9, f > 8 ? "#ffe23c" : "#a8ccff", { a: "c", w: 60 }); K.spr("bird", 30 + (t * 0.9 % 100), 13, 0.8, { c: 1 }); for (i = 0; i < 4; i++) { g.fillStyle = "#fff"; var cx = 34 + i * 31 + Math.sin(t * 0.06 + i) * 5, cy = 25 + (i & 1) * 7; g.beginPath(); g.arc(cx, cy, 3.6, 0, 7); g.arc(cx - 5, cy + 1, 2.6, 0, 7); g.arc(cx + 5, cy + 1, 2.6, 0, 7); g.fill(); }
    mountain(g, V, !!V.mapr && V.mode === 1, V.mt, MX, MY, MW, MH, t); for (i = 1; i <= 8; i++) K.t("" + i, 8, MY + 8 * MH - i * MH + 4, 11, i === f ? "#ffe23c" : "#fff", { o: "#0c2350", ow: 2.5 });
    if (V.oam) { var seen = 0; for (i = 24; i < 58; i++) { var o = i * 4, y = V.oam[o], tl = V.oam[o + 1]; if (y >= 0xE8 || i % 4 && !(i % 4 === 2 && i >= 34 && i < 46)) continue; var bird = tl >= 0xE4 && tl < 0xF0, topi = tl >= 0xA0 && tl < 0xB0; if (!bird && !topi) continue; K.spr(bird ? "bird" : "topi", mapX(V.oam[o + 3]), mapY(V, y + (bird ? 8 : 20)) - 4, 0.7, { c: 1 }); if (++seen > 8) break; } }
    var gap = hole(V, f); if (gap !== null && f < 9 && f >= 1) K.arrow(g, MX + gap / 24 * MW, MY + 8 * MH - f * MH + 11 + Math.sin(t * 0.4) * 2, -1.57, 5, "#ffe23c");
    if (V.nlives < 128 && V.nst && V.ny < 0xE0) K.spr("nana", mapX(V.nx + 8), mapY(V, V.ny + 14) - 7, 0.72, { c: 1 }); if (V.py < 0xE0) { g.fillStyle = "rgba(255,240,120," + (0.35 + (t >> 1 & 3) * 0.08) + ")"; g.beginPath(); g.arc(mapX(V.px + 8), mapY(V, V.py + 14) - 7, 10, 0, 7); g.fill(); K.spr("popo", mapX(V.px + 8), mapY(V, V.py + 14) - 7, 0.78, { c: 1 }); }
    g.restore();
  }
  function hole(V, f) { if (f < 1 || f > 8 || !V.mapr || V.mapr.length < f * 24 + 24) return null; var x = (V.px + 8 - 32) / 8, best = null; for (var c = 1; c < 23; c++) if (cellOf(V, 1, V.mt, f, c) === "_") { var d = Math.abs(c + 0.5 - x); if (best === null || d < best[0]) best = [d, c + 0.5]; } return best && best[1]; }
  function next(V, f) {                       // つぎの階のようす
    if (f > 8) return ["野菜を 取って てっぺんへ", "コンドルの足に つかまると 大きなボーナス", "bird"]; if (f === 8) return ["この上は ボーナス", "ハンマーは おいていく．雲を のりついで 上へ", "bird"];
    var k = V.kd ? V.kd[f] : 0, h = 0, hard = 0, c; for (c = 0; c < 24; c++) { var v = cellOf(V, !!V.mapr, V.mt, f, c); if (v === "_") h++; if (v === "=" || v === "3") hard++; }
    if (k === 1) return ["つぎは 雲の階", "雲は 下から すりぬけて 乗れる", "popo"]; if (k >= 0x80) return ["つぎの床は " + (k === 0xD3 || k === 0x8F ? "右" : "左") + "へ 流れる", "流れる床は ハンマーで こわせない", "popo"];
    if (h > 3) return ["穴から 上へ 行ける", "まわりの ブロックを ひろげると 安全", "popo"]; return ["ハンマーで 穴を あけよう", hard > 8 ? "濃い色の所は こわせない" : "3つぶんくらい あけると とび乗りやすい", "popo"];
  }
  function drawPlay(V) {
    bigMap(V); var X = 162, W = 155, f = floor(V), s = REC.sess, a = next(V, f), i, live = V.mode === 1, bt = bear(V), rec = REC.stageRec(V.mt);
    RV.card(X, 3, W, 40, "#1a58b8", "#fff", 1.8); K.t("山", X + 8, 8, 11, "#bfe0ff"); K.t("" + (V.mt + 1), X + 22, 6, 25, "#fff"); K.t(V.demo ? "デモ中" : V.mode === 5 ? "山へ むかう" : V.mode === 4 ? "集計中" : f > 8 ? "ボーナス" : f + "階", X + W - 10, 9, 22, "#ffe23c", { a: "r", w: 82 });
    RV.card(X, 48, W, 56, "#fffbe0", "#ffb02a", 1.8); K.t(a[0], X + 9, 53, 13.5, "#b04a00", { w: W - 18 }); K.p(a[1], X + 9, 71, W - 18, 30, 11.5, "#5a4420", { lh: 1.25 });
    var safe = V.scroll >= 9 || f > 8, hot = live && !safe && bt < 12, bon = V.mode === 2, tm = REC.bcd(V.tm); RV.card(X, 109, W, 34, hot ? (DS.tick >> 1 & 1 ? "#ffd8d8" : "#fff") : "#fff", hot ? "#e02a4a" : "#4a90e0"); K.t(bon ? "のこり時間" : safe ? "もう シロクマは 来ない" : V.bear || bt <= 0 ? "シロクマが 来た！" : "シロクマが 来るまで", X + 8, 114, 11, "#5a7aa0", { w: safe ? W - 16 : 92 }); if (bon) { K.t(tm + " 秒", X + W - 8, 111, 17, tm < 10 ? "#e02a4a" : "#163a6a", { a: "r", w: 60 }); K.bar(X + 8, 131, W - 16, 7, tm / 40, tm < 10 ? "#e02a4a" : "#ffb02a", "#dce8f4"); } else if (!safe) { K.t(live ? Math.ceil(bt) + " 秒" : "-", X + W - 8, 112, 15, hot ? "#e02a4a" : "#163a6a", { a: "r", w: 44 }); K.bar(X + 8, 131, W - 16, 7, bt / bearMax, hot ? "#e02a4a" : "#5ab4ff", "#dce8f4"); }
    RV.card(X, 148, W, 38); [["鳥", cnt.bird, "#e0407a"], ["氷", cnt.ice, "#2a8ae0"], ["野菜", cnt.veg, "#2a9a3a"], ["ブロック", cnt.brick, "#c86a1a"]].forEach(function (q, i) { var x = X + 20 + i * 38; K.t(q[0], x, 152, 9.5, "#5a7aa0", { a: "c", w: 36 }); K.t("" + q[1], x, 164, 17, q[1] ? q[2] : "#b8c8d8", { a: "c" }); });
    RV.card(X, 191, W, 21); for (i = 0; i < Math.min(4, Math.max(0, lives(V))); i++) K.spr("popo", X + 6 + i * 12, 191, 0.78); K.t(on(V) ? REC.time(REC.stageTime()) : "-", X + 100, 195, 12, "#163a6a", { a: "r", w: 44 }); K.t("最速 " + REC.time(rec.t), X + W - 6, 196, 10, "#e0407a", { a: "r", w: 46 });
  }
  function drawTitle(V) {
    var g = DS.g, t = DS.tick, mt = V.mt & 31; K.box(3, 3, 154, 209, 8, "#0c2350", "#fff", 2); g.save(); K.path(g, 5, 5, 150, 205, 6); g.clip(); var b = g.createLinearGradient(0, 5, 0, 210); b.addColorStop(0, "#1a3a8a"); b.addColorStop(1, "#4a8ad8"); g.fillStyle = b; g.fillRect(5, 5, 150, 205); mountain(g, V, false, mt, MX, MY, MW, MH, t);
    var q = t * 0.8 % 180; K.spr("popo", 20 + (q % 60) * 2, MY + 8 * MH - Math.floor(q / 60) * MH - 9 - Math.abs(Math.sin(t * 0.5)) * 3, 0.8, { c: 1, flip: Math.floor(q / 60) & 1 }); K.spr("bird", 150 - (t * 1.4 % 160), 22, 1.1, { c: 1 }); g.restore();
    RV.card(162, 3, 155, 74, "#1a58b8", "#fff", 2); K.t("つぎに のぼる山", 172, 9, 12, "#bfe0ff", { w: 130 }); K.t("" + (mt + 1), 172, 25, 40, "#fff", { o: "#0c2350", ow: 4 }); info(mt, 236, 32, "#fff");
    K.btn("tab:1", 164, 83, 151, 29, "山を えらぶ", "#ff8a2a", "#fff", 15); RV.card(162, 119, 155, 44); K.t("じぶんの最高", 171, 124, 10.5, "#5a7aa0", { w: 90 }); K.t("" + save.hi, 308, 136, 20, "#163a6a", { a: "r", w: 136 }); RV.card(162, 168, 155, 44); K.t("クリアした山", 171, 173, 10.5, "#5a7aa0", { w: 90 }); var c = 0; for (var i = 0; i < 32; i++) if (REC.stageRec(i).c) c++; K.t(c + " / 32", 308, 184, 20, "#e0407a", { a: "r", w: 136 });
  }
  function info(mt, x, y, col) { var k = ICE.kind[mt], cl = 0, fl = 0; k.forEach(function (v) { if (v === 1) cl++; else if (v) fl++; }); K.t("雲の階 " + cl, x, y, 12, col, { w: 312 - x }); K.t("流れる床 " + fl, x, y + 17, 12, col, { w: 312 - x }); }
  function drawPick(V) {
    var t = atTitle(V), sel = pick >= 0 ? pick : V.mt & 31, g = DS.g; for (var i = 0; i < 32; i++) { var x = 3 + i % 8 * 24.4, y = 3 + (i / 8 | 0) * 42.5, r = REC.stageRec(i), on = i === sel; K.box(x, y, 22.6, 40, 5, on ? "#ffe23c" : r.c ? "#d8ffd0" : "#fff", on ? "#e0407a" : "#4a90e0", on ? 2.4 : 1.2); K.t("" + (i + 1), x + 11.3, y + 5, 14, "#163a6a", { a: "c" }); K.t(r.c ? "★" : r.n ? "・" : "", x + 11.3, y + 22, 13, "#ff9a1a", { a: "c" }); DS.hit("mt:" + i, x - 1, y - 1, 24.5, 42.5); }
    K.box(200, 3, 117, 134, 7, "#0c2350", "#fff", 2); g.save(); K.path(g, 202, 5, 113, 130, 5); g.clip(); g.fillStyle = "#2a5ab0"; g.fillRect(202, 5, 113, 130); mountain(g, V, false, sel, 209, 12, 99, 14.8, DS.tick); g.restore();
    var R = REC.stageRec(sel); RV.card(200, 142, 117, 70); K.t("山" + (sel + 1), 208, 146, 16, "#163a6a", { w: 46 }); info(sel, 258, 146, "#5a7aa0"); K.t("最速 " + REC.time(R.t), 208, 183, 12, "#e0407a", { w: 60 }); K.t("クリア " + R.c, 208, 197, 11, "#2a9a3a", { w: 60 });
    K.btn("go", 5, 178, 189, 32, t ? "この山から はじめる" : "題名の画面で えらべる", t ? "#ff8a2a" : "#8aa4c0", "#fff", 15);
    if (msgT > 0) { K.box(30, 84, 260, 34, 9, "#fffbe0", "#ff8a2a", 2.5); K.t(msg, 160, 93, 14, "#b04a00", { a: "c", w: 244 }); }
  }

  DS.dbg = function () { var V = DS.V; return { floor: floor(V), bear: bear(V), next: next(V, floor(V)), hole: hole(V, floor(V)), cnt: cnt, save: save, sess: REC.sess }; };
  DS.start({
    assets: { font: "assets/font.png", art: "assets/art.png" }, font: { rows: ["0123456789"], daku: "none" },
    init: function (V) { var d = { lives: 0, demo: 0, mode: 0, mt: 0, py: 0xC0, scroll: 4, ice: 0, veg: 0, bird: 0, brick: 0, sc0: 0, sc1: 0, sc2: 0, px: 60, nx: 0, ny: 0xF0, nlives: 255, bt: 0, bt2: 0, bear: 0, cl0: 0, cl1: 0, st: 0, loop: 0, pst: 0, nst: 0, tm: 0 }; for (var k in d) if (!(k in V)) V[k] = d[k]; },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--; K.begin(); page(); if (tab === 0) { if (V.mode === 0) drawTitle(V); else drawPlay(V); } else if (tab === 1) drawPick(V);
      else if (tab === 2) RV.summary([["ブロック", save.x.brick || 0], ["1山で", save.x.brick1 || 0], ["野菜", save.x.veg || 0], ["鳥", save.x.bird || 0, "bird"], ["ボーナス面", save.x.bonus || 0]]); else RV.stages(on(V) ? V.mt : -1, stages);
      K.tabs(TABS, tab, { bg: "#1a58b8", on: "#fff", onT: "#e0407a", off: "#3a80d8", offT: "#fff", line: "#bfe0ff" });
    },
    tap: function (id) {
      if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); pick = -1; }
      else if (id.indexOf("mt:") === 0) pick = +id.slice(3);
      else if (id === "go") { var V = DS.V, n = pick >= 0 ? pick : V.mt & 31; if (!atTitle(V)) return say("題名の画面で つかえます"); DS.write(A_MT, n); say("山" + (n + 1) + " に しました．スタート！"); }
      else RV.tap(id);
    }
  });
})();
