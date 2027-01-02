/* 音ゲーのスコア画面の見た目（数字の計算は score.js）．数字の形・配置・色は，すべてここで描く自作．動く物は，どれも値の変化に結び付いている
 *   var P = BOARD({ c: 色の表（BOARD.dark に上書き．明るい画面は light: true）, labels: キーの字を返す関数, names: 判定の名前（3 つでも 4 つでもよい） })
 *     P.live(g, V, D, 秒)   … 演奏中．V＝score.js の view()，D＝{demo: デモか（差と追い抜きを出さない）, name, flag, at 0〜1, dens[], clear 0〜1 か null}
 *     P.result(g, V, D, 秒) … 曲の終わり．D に {clear: true/false/null, was: 前の自己ベストの点 か null, gap: [差の推移] か null, gapName}
 *     P.reset()             … 曲の始め．P.busy … 描いたあと，まだ動いている物があれば true（false なら，値が変わるまで描かなくてよい）
 *     P.sm … 3 倍以外の大きさで描くとき true（字の絵をなめらかに縮める） */
window.BOARD = function (o) {
  "use strict";
  var K = window.DK, C = o.c, FACE = "'Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif", txts = {}, ntx = 0, P = {}, t = 0, S = {};
  var mk = function (w, h) { return K.mk(w * 3, h * 3); };
  // ---- 数字と段階の字：角を落とした太い線の字（10×16 のます）----
  var G = { "0": ["M2 0L8 0L10 2L10 14L8 16L2 16L0 14L0 2Z"], "1": ["M2 3L6 0L6 16"], "2": ["M0 2L2 0L8 0L10 2L10 7L0 13L0 16L10 16"], "3": ["M0 0L10 0L10 1L5 6.5L8 6.5L10 8.5L10 14L8 16L2 16L0 14"], "4": ["M8 16L8 0L7 0L0 10L0 11.5L10.5 11.5"], "5": ["M10 0L0.5 0L0.5 7L8 7L10 9L10 14L8 16L2 16L0 14"], "6": ["M9 0L3 0L0 3L0 14L2 16L8 16L10 14L10 9L8 7L0 7"], "7": ["M0 0L10 0L10 2L4 16"], "8": ["M2 0L8 0L10 2L10 5.5L8 7.5L2 7.5L0 5.5L0 2Z", "M2 7.5L8 7.5L10 9.5L10 14L8 16L2 16L0 14L0 9.5Z"], "9": ["M1 16L7 16L10 13L10 2L8 0L2 0L0 2L0 7L2 9L10 9"], "+": ["M5 4L5 13", "M0.5 8.5L9.5 8.5"], "-": ["M1 8.5L9 8.5"], ".": ["M1.6 13.4L1.6 16.8"], "%": ["M9.5 0.5L0.5 15.5", "M1.5 1L3 1L3 4L1.5 4Z", "M7.5 12L9 12L9 15L7.5 15Z"], "/": ["M8 0L0 16"], A: ["M0 16L0 4L4 0L6 0L10 4L10 16", "M0 10.5L10 10.5"], B: ["M0 0L8 0L10 2L10 5.5L8 7.5L0 7.5Z", "M0 7.5L8 7.5L10 9.5L10 14L8 16L0 16Z"], C: ["M10 2L8 0L2 0L0 2L0 14L2 16L8 16L10 14"], D: ["M0 0L7 0L10 3L10 13L7 16L0 16Z"], E: ["M10 0L0 0L0 16L10 16", "M0 7.8L8 7.8"], F: ["M10 0L0 0L0 16", "M0 7.8L8 7.8"], M: ["M0 16L0 0L1 0L5 7L9 0L10 0L10 16"], X: ["M0 0L10 16", "M10 0L0 16"] };
  function soft(c) { return "#" + [1, 3, 5].map(function (i) { return (256 + Math.round((parseInt(c.substr(i, 2), 16) + 255) / 2)).toString(16).slice(1); }).join(""); }
  function wide(ch) { return ch === "." ? 5 : ch === "1" ? 9.6 : ch === "/" ? 10 : 14.2; }
  function glyph(ch, h, c) {
    return K.tex("bd:" + ch + h + c, h * 1.15, h * 1.36, function (g, w, H) {
      var k = h / 18, d = G[ch]; if (!d || !window.Path2D) return; g.translate(h * 0.26, h * 0.18); g.transform(k, 0, -0.13 * k, k, 0, 0); g.translate(1.2, 1); g.lineJoin = "miter"; g.lineCap = "butt"; var Q = d.map(function (s) { return new Path2D(s); });
      var flat = C.light && (h < 14.5 || c === C.num); if (!flat) { g.strokeStyle = C.ink0; g.lineWidth = C.light ? 5.6 : 6.4; Q.forEach(function (q) { g.stroke(q); }); } g.strokeStyle = flat ? c : K.grad(g, 0, -1, 0, 17, [C.light ? soft(c) : "#ffffff", c, c]); g.lineWidth = flat ? (h > 20 ? 3.8  : 3.1) : C.light ? 3.5 : 3.1; Q.forEach(function (q) { g.stroke(q); });
    });
  }
  function numW(s, h) { var w = 0; s = String(s); for (var i = 0; i < s.length; i++) w += wide(s[i]) * h / 18; return w; }
  function num(g, s, x, y, h, c, al, pop) {      // y＝字の上．pop＝値が変わったときの跳ね 1→0
    s = String(s); var w = numW(s, h), X = al === "right" ? x - w : al === "center" ? x - w / 2 : x, z = 1 + (pop > 0 ? pop * pop * (h > 20 ? 0.16 : 0.26) : 0), i, cx = X + w / 2, cy = y + h / 2; g.imageSmoothingEnabled = P.sm || z !== 1;
    for (i = 0; i < s.length; i++) { var im = glyph(s[i], h, c), px = cx + (X - h * 0.2 - cx) * z, py = cy + (y - h * 0.16 - cy) * z; g.drawImage(im, px, py, h * 1.15 * z, h * 1.36 * z); X += wide(s[i]) * h / 18; } g.imageSmoothingEnabled = !!P.sm; return w;
  }
  // 説明の字：一度描いた絵を使い回す
  function txt(g, s, x, y, z, c, al, max) {
    s = DS.tr(String(s)); var k = s + "|" + z + c + (max || 0), e = txts[k]; if (!e) { if (++ntx > 400) { txts = {}; ntx = 1; } var m = mk(1, 1).getContext("2d"); m.font = "bold " + z + "px " + FACE; var w = m.measureText(s).width, q = max && w > max ? max / w : 1, im = mk(w * q + 4, z * 1.5), a = im.getContext("2d"); a.scale(3, 3); a.scale(q, 1); a.font = "bold " + z + "px " + FACE; a.textBaseline = "middle"; a.fillStyle = c; a.fillText(s, 2, z * 0.75); e = txts[k] = [im, w * q + 4, z * 1.5]; }
    g.drawImage(e[0], Math.round((al === "right" ? x - e[1] + 2 : al === "center" ? x - e[1] / 2 : x - 2) * 3) / 3, Math.round((y - z * 0.18) * 3) / 3, e[1], e[2]); return e[1] - 4;
  }
  function box(g, x, y, w, h, lit) { g.fillStyle = lit || C.box; K.rr(g, x, y, w, h, C.r); g.fill(); g.fillStyle = C.rim; if (C.light) g.fillRect(x + C.r, y + h - 0.2, w - C.r * 2, 1); else { g.fillRect(x + 3, y, w - 6, 0.7); g.fillStyle = C.edge; g.fillRect(x, y + 3, 1.6, 10); } }
  function back(g) { g.drawImage(K.tex("bd:back", 320, 240, function (a, w, h) { a.fillStyle = K.grad(a, 0, 0, 0, h, [C.bg0, C.bg1]); a.fillRect(0, 0, w, h); a.fillStyle = C.grid; for (var i = 0; i < 320; i += 10) a.fillRect(i, 0, 0.35, h); for (i = 0; i < 240; i += 10) a.fillRect(0, i, w, 0.35); if (C.dots) { a.fillStyle = C.dots; for (var j = 0; j < 21; j++) for (i = 0; i < 15; i++) { a.beginPath(); a.arc(i * 24 + (j & 1) * 12, j * 12, 4, 0, 7); a.fill(); } } }), 0, 0, 320, 240); }
  function ease(k, v, dt, sp) { if (!(k in S)) S[k] = v; S[k] += (v - S[k]) * Math.min(1, dt * (sp || 14)); if (Math.abs(v - S[k]) < 0.05) S[k] = v; if (S[k] !== v) P.busy = true; return S[k]; }
  function pop(k, v, dt) { var q = k + "!", p = k + "^"; if (S[q] === undefined) S[q] = v; if (S[q] !== v) { S[q] = v; S[p] = 1; } S[p] = Math.max(0, (S[p] || 0) - dt * 5.5); if (S[p]) P.busy = true; return S[p]; }
  P.busy = false; P.reset = function () { S = {}; };
  function sign(v) { return v > 0 ? "+" + v : String(v); }
  function tone(v) { return v > 0 ? C.win : v < 0 ? C.lose : C.light ? C.num : C.even; }
  function tier(k) { return k >= 7 ? C.me : k >= 5 ? C.win : k >= 3 ? C.best : C.lose; } P.tier = tier;

  // ---- スコアグラフ：3 本の棒と 1/9 きざみの段階 ----
  var BX = 4, BY = 18, BW = 128, BH = 219, Y0 = 222, HH = 184, X = [33, 66, 99], W = 29;
  function yOf(p, full) { return Y0 - HH * p / full; }
  function fill(key, c, c2) { return K.tex("bd:fill" + key + HH, W, HH, function (a, w, h) { a.fillStyle = K.grad(a, 0, 0, 0, h, [c, c2]); a.fillRect(0, 0, w, h); a.fillStyle = "#ffffff38"; a.fillRect(0, 0, 3, h); a.fillStyle = C.light ? "#0000001c" : "#00000044"; a.fillRect(w - 4, 0, 4, h); a.fillStyle = C.light ? "#ffffff3c" : "#00000030"; for (var y = h; y > 0; y -= 4) a.fillRect(0, y - 1, w, 1); }); }
  function bar(g, i, val, full, key, c, c2, ghost, glow) {
    var h = HH * val / full, x = X[i]; if (ghost !== null && ghost > val) { var gy = yOf(ghost, full); g.globalAlpha = 0.2; g.fillStyle = c; g.fillRect(x, gy, W, Y0 - gy); g.globalAlpha = 0.85; g.fillRect(x, gy, W, 0.8); g.globalAlpha = 1; } if (h > 0.2) { var im = fill(key, c, c2); g.drawImage(im, 0, im.height - h * 3, im.width, h * 3, x, Y0 - h, W, h); }
    if (glow > 0.02) { g.globalAlpha = glow * 0.75; g.fillStyle = "#ffffff"; g.fillRect(x, Y0 - h, W, Math.min(h, 10 + 30 * glow)); g.globalAlpha = 1; } g.fillStyle = C.cap; g.fillRect(x, Y0 - h - 0.8, W, 1.6); return Y0 - h;
  }
  function graph(g, V, dt, still, demo) {
    BH = still ? 193 : 219; Y0 = still ? 196 : 222; HH = still ? 158 : 184;
    var f = V.full, i, NM = window.SCORE.names, over = S.over || 0; box(g, BX, BY, BW, BH); g.fillStyle = C.well; X.forEach(function (x) { g.fillRect(x, Y0 - HH, W, HH); });
    if (V.lost > 0) { var yy = yOf(V.reach, f), hh = yy - (Y0 - HH); g.drawImage(K.tex("bd:hatch" + HH, W, HH, function (a, w, h) { a.fillStyle = C.lost; for (var y = -w; y < h; y += 5) { a.beginPath(); a.moveTo(0, y + w * 0.6); a.lineTo(w, y); a.lineTo(w, y + 1.6); a.lineTo(0, y + w * 0.6 + 1.6); a.fill(); } }), 0, 0, W * 3, hh * 3, X[0], Y0 - HH, W, hh); g.fillStyle = C.lose; g.fillRect(X[0], yy - 0.6, W, 1); }      // もう届かない分
    for (i = 1; i < 8; i++) { var y = yOf(window.SCORE.need(i, V.total), f), got = V.pts >= window.SCORE.need(i, V.total), k = "rk" + i, fl; if (got && !S[k]) S[k] = S.t0 ? 1 : 0.01; fl = S[k] > 0.02 ? (S[k] = Math.max(0.01, S[k] - dt * 0.9)) : 0; g.fillStyle = got ? C.me : C.tick; g.globalAlpha = got ? 0.95 : 0.55; g.fillRect(31, y - 0.35, 99, got ? 1 : 0.7); g.globalAlpha = 1; if (fl > 0.03) { P.busy = true; g.globalAlpha = fl; g.fillStyle = C.light ? C.me : "#ffffff"; g.fillRect(BX, y - 2, BW, 4); g.globalAlpha = 1; } if (i > 2) txt(g, NM[i], 30, y - 4.5, 9, got ? C.me : C.sub, "right", 25); }
    txt(g, "MAX", 30, Y0 - HH - 4.5, 9, C.sub, "right", 25);
    var me = ease("me", V.pts, dt), b = V.best ? ease("best", V.best.now, dt) : 0, go = ease("goal", V.goal.now, dt), hit = pop("pts", V.pts, dt), ym = bar(g, 0, me, f, "me", C.me, C.me2, null, Math.max(hit * 0.8, over));
    if (V.best) bar(g, 1, b, f, "best", C.best, C.best2, V.best.final, 0); else if (!demo) txt(g, "なし", X[1] + W / 2, Y0 - 14, 9, C.sub, "center", W); bar(g, 2, go, f, "goal", C.goal, C.goal2, V.goal.final, 0);
    if (!still && V.proj !== null) { var py = ease("proj", yOf(V.proj, f), dt, 5); g.fillStyle = C.me; g.beginPath(); g.moveTo(X[0] - 0.5, py); g.lineTo(X[0] - 6, py - 3.4); g.lineTo(X[0] - 6, py + 3.4); g.fill(); g.globalAlpha = 0.7; for (i = 0; i < 5; i++) g.fillRect(X[0] + i * 6, py - 0.5, 3.5, 1); g.globalAlpha = 1; }
    num(g, V.pts, X[0] + W / 2, Math.max(BY + 3, Math.min(ym - 12, Y0 - 12)), 9, C.num, "center", hit); if (V.best) num(g, V.best.now, X[1] + W / 2, Math.min(yOf(b, f) - 11, Y0 - 12), 7.5, C.best, "center"); num(g, V.goal.now, X[2] + W / 2, Math.min(yOf(go, f) - 11, Y0 - 12), 7.5, C.goal, "center");
    txt(g, "いま", X[0] + W / 2, Y0 + 3, 9, C.me, "center", W + 3); txt(g, V.best && V.best.est ? "ベスト目安" : "ベスト", X[1] + W / 2, Y0 + 3, 9, C.best, "center", W + 3); txt(g, V.goal.name === "LAST" ? "前回" : V.goal.name, X[2] + W / 2, Y0 + 3, 9, C.goal, "center", W + 3);
  }
  // ---- 曲の流れ：音符の多さ，ゲージの折れ線，いまの位置 ----
  function flow(g, V, D, x, y, w, h) {
    var n = D.dens.length, bw = w / n, mx = Math.max.apply(null, D.dens) || 1, i, m = V.tr.length, slots = n * 2; for (i = 0; i < n; i++) { var q = D.dens[i] / mx * h; g.fillStyle = i / n < D.at ? C.past : C.dens; g.fillRect(x + i * bw, y + h - q, Math.max(0.7, bw - 0.6), q); }
    if (D.line) { g.fillStyle = C.sub; g.globalAlpha = 0.7; for (i = 0; i < w; i += 6) g.fillRect(x + i, y + h * (1 - D.line), 3, 0.7); g.globalAlpha = 1; }
    g.lineJoin = "round"; for (var ps = 0; ps < 2; ps++) { g.strokeStyle = ps ? C.gauge : C.under; g.lineWidth = ps ? 1.5 : 3.4; g.beginPath(); var on = false; for (i = 0; i < m; i++) { if (V.tr[i] === undefined) continue; var px = x + (i + 0.5) / slots * w, py = y + h * (1 - V.tr[i]); on ? g.lineTo(px, py) : g.moveTo(px, py); on = true; } g.stroke(); }
    if (D.at < 1) { g.fillStyle = C.num; g.fillRect(x + D.at * w - 0.5, y - 1, 1, h + 2); }
  }
  // ---- キーごと：判定の割合 ----
  function mark(g, s, cx, y, z, c, max) {      // ボタンの字．矢印は，小さくても線が抜けないよう塗りつぶした三角で描く
    var A = { "←": [-1, 0], "→": [1, 0], "↑": [0, -1], "↓": [0, 1] }, q = s.split(""); if (!q.every(function (t) { return A[t]; })) return txt(g, s, cx, y, z, c, "center", max); g.fillStyle = c;
    q.forEach(function (t, i) { var d = A[t], r = q.length > 1 ? 2.3 : 2.9, X1 = cx + (i - (q.length - 1) / 2) * 5, Y1 = y + z * 0.58; g.beginPath(); g.moveTo(X1 + d[0] * r, Y1 + d[1] * r); g.lineTo(X1 - d[0] * r - d[1] * r * 1.1, Y1 - d[1] * r - d[0] * r * 1.1); g.lineTo(X1 - d[0] * r + d[1] * r * 1.1, Y1 - d[1] * r + d[0] * r * 1.1); g.fill(); });
  }
  function keys(g, V, x, y, w, h, lab) { var L = o.labels(), N = V.keys.length, bw = w / N; for (var i = 0; i < N; i++) { var k = V.keys[i], n = k.reduce(function (a, b) { return a + b; }, 0), X1 = x + i * bw + 1.5, W1 = bw - 3, yy = y + h; g.fillStyle = C.well; g.fillRect(X1, y, W1, h); if (n) for (var q = 0; q < k.length; q++) { var z = k[q] / n * h; g.fillStyle = C.j[q]; g.fillRect(X1, yy - z, W1, Math.max(0, z - (z > 2 ? 0.4 : 0))); yy -= z; } mark(g, L[i], X1 + W1 / 2, y + h + 1.5, lab, C.sub, bw - 1.6); } }
  function timing(g, V, x, y, w) {      // 早い・遅い：GREAT から外れた分（GOOD と BAD）だけを数える
    var d = V.dir, n = d[0] + d[1] + d[2], k = n ? (d[2] - d[0]) / n : 0; g.fillStyle = C.well; g.fillRect(x, y, w, 5); g.fillStyle = C.j[0]; g.fillRect(x + w * 0.5 - 0.5, y - 1.5, 1, 8); var q = ease("dir", k, 0.016, 8) * w / 2; g.fillStyle = k < 0 ? C.best : C.goal; g.fillRect(x + w / 2 + Math.min(0, q), y, Math.abs(q), 5); txt(g, "早い " + d[0], x, y - 11, 8.5, C.best); txt(g, "遅い " + d[2], x + w, y + 8, 8.5, C.goal, "right"); }

  var JN = o.names, JK = JN.length;
  P.live = function (g, V, D, dt) {
    var i; dt = Math.min(0.1, dt); t += dt; back(g); var d = V.diff !== null ? V.diff : V.gdiff, lead = d > 0 ? 1 : d < 0 ? -1 : 0;
    if (lead && lead !== S.lead && !D.demo) { if (S.lead && V.n > 3) { S.turn = lead; S.turnT = 1; if (lead > 0) S.over = 1; } S.lead = lead; } S.turnT = Math.max(0, (S.turnT || 0) - dt * 0.7); S.over = Math.max(0, (S.over || 0) - dt * 1.3); S.t0 = V.n > 0 || S.t0;      // 追い抜き：差の正負が替わった時だけ
    if (S.turnT || S.over || S.brk) P.busy = true; graph(g, V, dt, false, D.demo);
    // 見出し：曲名，残り，次の段階
    g.fillStyle = C.head; g.fillRect(0, 0, 320, 16); for (i = 0; i < 3; i++) { g.fillStyle = C.headInk; g.fillRect(5, 4.4 + i * 3.2, 9, 1.3); } txt(g, D.name, 19, 3.2, 10, C.headInk, "left", 112);
    var fl = D.flag || (V.whole ? "" : "途中から（記録なし）"); if (fl) txt(g, fl, 138, 3.2, 9.5, C.headWarn, "left", 112); else if (V.next.can) txt(g, V.next.name + " まで あと " + V.next.left + "点", 138, 3.2, 9.5, C.headNext, "left", 112); txt(g, "残り " + V.left, 314, 3.2, 10, C.headInk, "right", 80);
    // 差：いちばん大きく
    var k = S.turnT, bg = k > 0 ? (S.turn > 0 ? C.winBg : C.loseBg) : C.box; box(g, 136, 18, 180, 55, bg); if (k > 0) { g.globalAlpha = k * 0.5; g.fillStyle = S.turn > 0 ? C.win : C.lose; var sw = (1 - k) * 240; g.fillRect(136 + Math.max(0, sw - 40), 18, Math.max(0, Math.min(180, sw) - Math.max(0, sw - 40)), 55); g.globalAlpha = 1; }
    if (D.demo) { txt(g, "デモ演奏中", 226, 32, 20, C.goal, "center", 168); txt(g, "記録には 入りません", 226, 56, 9.5, C.sub, "center", 168); } else {
    txt(g, k > 0 ? (S.turn > 0 ? "追い抜いた！" : "追い抜かれた") : V.diff !== null ? (V.best.est ? "ベストとの差（目安）" : "ベストとの差") : V.goal.name === "LAST" ? "前回との差" : V.goal.name + " との差", 142, 21, 9.5, k > 0 ? C.turn : C.sub, "left", 108); var sh = Math.abs(d) > 99 ? 30 : 34; num(g, sign(d), 200, 37, sh, tone(d), "center", pop("diff", d, dt));
    if (V.diff !== null) { txt(g, V.goal.name === "LAST" ? "前回" : V.goal.name + " と", 313, 24, 9, C.goal, "right", 56); num(g, sign(V.gdiff), 313, 38, 15, tone(V.gdiff), "right", pop("gd", V.gdiff, dt)); txt(g, V.goal.est ? "目安" : "", 313, 58, 8.5, C.sub, "right"); } else txt(g, "はじめての 曲", 313, 24, 9, C.sub, "right", 60); }
    // コンボ
    var br = S.cb > 4 && V.combo < S.cb ? (S.brk = 1) : 0; S.cb = V.combo; S.brk = Math.max(0, (S.brk || 0) - dt * 2.2); box(g, 136, 76, 104, 57, S.brk > 0.3 ? C.loseBg : C.box); txt(g, "コンボ", 142, 79, 9.5, C.sub, "left", 50); var fc = V.fc && V.n > 0; if (fc) { K.rr(g, 184, 79, 53, 11, 2); g.fillStyle = C.win; g.fill(); txt(g, "ミスなし", 210.5, 80.2, 8.5, C.light ? "#ffffff" : "#04140c", "center", 50); }
    num(g, V.combo, 188 + (S.brk > 0 ? Math.sin(t * 60) * 3 * S.brk : 0), 94, 23, S.brk > 0.3 ? C.lose : V.combo >= 50 ? C.me : V.combo >= 10 ? C.c10 : C.num, "center", pop("combo", V.combo, dt)); txt(g, "最大", 184, 123, 8.5, C.sub, "right"); num(g, V.max, 188, 123.4, 7.5, C.ink, "left");
    // このまま行くと
    box(g, 243, 76, 73, 57); txt(g, "このままいくと", 279.5, 79, 9, C.sub, "center", 68); if (V.proj === null) txt(g, "計算中", 279.5, 101, 10, C.sub, "center"); else { var nm = window.SCORE.names[V.prank]; num(g, nm, 279.5, 92, 20, tier(V.prank), "center", pop("prank", V.prank, dt)); num(g, V.proj, 270, 119, 9, C.ink, "center"); num(g, "/" + V.full, 292, 120.5, 7, C.sub, "center"); }
    // 判定のカウンタ
    box(g, 136, 136, 180, 33); for (i = 0; i < JK; i++) { var cx = 136.5 + 180 / JK * (i + 0.5); txt(g, JN[i], cx, 138.5, 8.5, C.j[i], "center", 46); num(g, V.j[i], cx, 149, 13, C.j[i], "center", pop("j" + i, V.j[i], dt)); } var xx = 139, sum = V.j.reduce(function (a, b) { return a + b; }, 0); for (i = 0; i < JK; i++) { var ww = sum ? V.j[i] / sum * 174 : 0; g.fillStyle = C.j[i]; g.fillRect(xx, 165.6, ww, 2); xx += ww; }
    // 正確さ・早い遅い・キーごと
    box(g, 136, 172, 66, 34); txt(g, "正確さ", 142, 174, 8.5, C.sub); if (V.n) num(g, V.acc.toFixed(1) + "%", 199, 186, V.acc >= 99.95 ? 11 : 13, C.ink, "right"); else txt(g, "―", 170, 187, 11, C.sub, "center");
    box(g, 205, 172, 111, 34); if (V.dir) { timing(g, V, 211, 186, 38); keys(g, V, 254, 175, 60, 18, 9); } else { txt(g, "取りこぼした点", 211, 174, 8.5, C.sub); num(g, V.lost, 308, 186, 13, V.lost ? C.lose : C.win, "right"); }
    // 曲の流れ
    box(g, 136, 209, 180, 28); flow(g, V, D, 141, 213, 128, 21); txt(g, "ゲージ", 313, 211, 8.5, C.gauge, "right"); num(g, Math.round(V.gauge * 100) + "%", 313, 222, 10, D.line && V.gauge >= D.line ? C.win : C.ink, "right");
  };

  P.result = function (g, V, D, dt) {
    var i, r = V.rank, z; dt = Math.min(0.1, dt); t += dt; back(g); graph(g, V, dt, true); g.fillStyle = C.head; g.fillRect(0, 0, 320, 16); txt(g, D.name, 6, 3.2, 10, C.headInk, "left", 150); txt(g, D.flag || "", 166, 3.2, 9.5, C.headWarn, "left", 80); if (D.clear !== null) txt(g, D.clear ? "クリア" : "ゲージ不足", 314, 3.2, 10, D.clear ? C.headWin : C.headWarn, "right");
    box(g, 136, 18, 92, 58); z = window.SCORE.names[r]; num(g, z, 182, 21, 27, tier(r), "center", pop("rank", "r" + r, dt)); num(g, V.pts, 181, 51, 10, C.num, "right"); num(g, "/" + V.full, 183, 52.5, 8, C.sub, "left"); num(g, V.acc.toFixed(1) + "%", 182, 64.5, 9, C.ink, "center");
    box(g, 231, 18, 85, 58, D.was !== null && V.pts > D.was ? C.winBg : C.box); if (D.was !== null) { z = V.pts - D.was; txt(g, z > 0 ? "自己ベスト更新！" : "ベストとの差", 273.5, 21, 9.5, z > 0 ? C.win : C.sub, "center", 80); num(g, sign(z), 273, 35, 23, tone(z), "center"); txt(g, "ベスト " + Math.max(D.was, V.pts) + "点", 273.5, 63, 9, C.ink, "center", 80); } else { txt(g, D.saved ? "はじめての記録" : "記録なし", 273.5, 21, 9.5, D.saved ? C.win : C.sub, "center", 80); txt(g, D.saved ? "次から くらべられます" : "", 273.5, 42, 9, C.ink, "center", 80); }
    box(g, 136, 79, 180, 31); var cw = 180 / (JK + 1), mx0 = 136 + cw * (JK + 0.5); for (i = 0; i < JK; i++) { var cx = 136.5 + cw * (i + 0.5); txt(g, JN[i], cx, 81, 8.5, C.j[i], "center", cw - 2); num(g, V.j[i], cx, 92.5, 12, C.j[i], "center"); } txt(g, V.fc && V.whole ? "ミスなし" : "最大コンボ", mx0, 81, 8.5, V.fc && V.whole ? C.win : C.sub, "center", cw - 1); num(g, V.max, mx0, 92.5, 12, C.num, "center");
    // 推移：ゲージと，差
    box(g, 136, 113, D.gap ? 89 : 180, 51); txt(g, "ゲージ", 142, 115, 8.5, C.gauge); flow(g, V, D, 142, 128, D.gap ? 78 : 168, 31);
    if (D.gap) { var mx = 1, lo = 0, hi = 0; D.gap.forEach(function (q) { lo = Math.min(lo, q); hi = Math.max(hi, q); }); mx = Math.max(1, hi - lo); box(g, 227, 113, 89, 51); txt(g, D.gapName, 232, 115, 8.5, C.sub, "left", 80); var mid = 128 + 31 * hi / mx; for (i = 1; i < D.gap.length; i++) { var q = D.gap[i], a = D.pos[i - 1], b = i < D.pos.length ? D.pos[i] : 1; g.fillStyle = q >= 0 ? C.win : C.lose; var hh = Math.abs(q) / mx * 31; g.fillRect(232 + a * 79, q >= 0 ? mid - hh : mid, Math.max(0.7, (b - a) * 79), Math.max(0.5, hh)); } g.fillStyle = C.num; g.globalAlpha = 0.7; g.fillRect(232, mid - 0.25, 79, 0.6); g.globalAlpha = 1; }
    box(g, 136, 167, 180, 44); if (V.keys) { txt(g, "キーごと", 142, 169, 8.5, C.sub); keys(g, V, 180, 171, 92, 26, 9); txt(g, "早い", 294, 169, 8, C.best, "center"); num(g, V.dir[0], 294, 178, 8, C.best, "center"); txt(g, "遅い", 294, 188.5, 8, C.goal, "center"); num(g, V.dir[2], 294, 199, 8, C.goal, "center"); } else { txt(g, "取りこぼした点", 142, 169, 8.5, C.sub); num(g, V.lost, 226, 178, 20, V.lost ? C.lose : C.win, "center"); }
  };
  // 数字の絵を，曲の前に少しずつ作っておく（1 回に 1 字）．はじめて出た時の引っかかりを無くす
  var todo = []; [[34, [C.win, C.lose]], [23, [C.num, C.c10, C.me]], [15, [C.win, C.lose]], [13, C.j.concat([C.ink])], [9, [C.num, C.ink]], [7.5, [C.best, C.goal]], [7, [C.ink]], [10, [C.ink, C.win]]].forEach(function (q) { q[1].forEach(function (c) { ("0123456789" + (q[0] === 34 || q[0] === 15 ? "+-" : q[0] === 13 || q[0] === 10 ? ".%" : "")).split("").forEach(function (ch) { todo.push([ch, q[0], c]); }); }); });
  P.warm = function () { var q = todo.shift(); if (q) glyph(q[0], q[1], q[2]); };
  P.num = num; P.txt = txt; P.box = box; P.back = back; P.numW = numW; return P;
};
// 黒い画面の色（ビートマニアGB．ほかの作品は cfg.js の board で一部を上書きする）
BOARD.dark = { ink: "#ffffff", num: "#ffffff", ink0: "#08030a", under: "#08030a", sub: "#c4b0c0", bg0: "#1c0814", bg1: "#07030a", grid: "#ffffff07", box: "rgba(10,4,12,.82)", rim: "#ffffff22", edge: "#ff3c6e", r: 3, well: "#00000077", cap: "#ffffff", head: "#0c040c", headInk: "#ffffff", headNext: "#ffc838", headWarn: "#ff6a94", headWin: "#4cf0a0", turn: "#ffffff", tick: "#8f7f95", chip: "#2c1324", chipInk: "#e8a8bc", me: "#ffc838", me2: "#e0560e", c10: "#ffe9a8", best: "#4cc8ff", best2: "#1458a8", goal: "#ff6a94", goal2: "#98204c", win: "#4cf0a0", lose: "#ff4658", even: "#ffffff", winBg: "rgba(10,70,44,.9)", loseBg: "rgba(92,10,26,.9)", lost: "#ff465866", dens: "#5c3a58", past: "#a05080", gauge: "#8cf070", j: ["#ffd850", "#70e878", "#60b8ff", "#ff6070"] };
// 明るい画面の色
BOARD.light = Object.assign({}, BOARD.dark, { light: true, r: 6, ink: "#3c2410", num: "#3c2410", ink0: "#3c2410", under: "#ffffff", sub: "#7c5c40", bg0: "#fff2b8", bg1: "#ffd988", grid: "#ffffff00", dots: "#ffffff70", box: "rgba(255,255,255,.95)", rim: "#00000030", well: "#00000012", cap: "#3c2410", head: "#f04830", headNext: "#fff0a0", headWarn: "#ffe070", headWin: "#ffffff", turn: "#3c2410", tick: "#b09880", chip: "#ffe6b8", chipInk: "#a05820", me: "#ff8a10", me2: "#f05a10", c10: "#ffc030", best: "#3898f8", best2: "#1c68d8", goal: "#f850a0", goal2: "#d02878", win: "#18b060", lose: "#f03848", even: "#ffffff", winBg: "#c8f8d8", loseBg: "#ffd4d8", lost: "#f0384855", dens: "#e8c8a0", past: "#f8a040", gauge: "#18a858", j: ["#f08000", "#e84098", "#2890e8", "#f03848"] });
