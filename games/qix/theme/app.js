/* クイックス 2画面目：昔のブラウン管の，光る線画の見た目．線と陣地は，遊んでいるゲームの VRAM の絵をそのまま読む（1 点ずつ）
 *  じんち … 盤の写し，「ここから まっすぐ のばすと」4 方向それぞれで取れる広さ（％）と かかる時間，目標までの残り
 *  きろく … 1 回で取ったいちばん広い陣地，最高の点と ％
 * 盤は VRAM の絵（並びの 3 段めから 16 段．4 段めまでと，そのあとで絵の番号の数え方が変わる）．色番号 0 空き，1〜3 の模様 陣地，3 線，2 クイックスの線 */
(function () {
  "use strict";
  var K = window.DK, TABS = ["じんち", "きろく"], tab = +(DS.q.get("tab") || 0), W = 160, H = 122, TOTAL = 155 * 119, DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], COL = ["#48e8ff", "#ff60c8", "#ffe048", "#70ff80"], NAME = ["上へ", "右へ", "下へ", "左へ"];
  var save = Object.assign({ big: 0, best: 0, score: 0, hist: [], cuts: 0 }, DS.load("qix_ds", {})); function persist() { DS.save("qix_ds", save); }
  var age = 0, B = null, asking = false, P = [], pic = null, last = null, sess = null, flash = 0, key = "";
  function on(V) { return V.m0 && V.m0[0] === 0x86 && V.m0[1] === 0x87 && V.goal > 0 && V.left > 0 && V.left < 10; }
  // 得点は 2 バイト．65535 をこえると 0 に戻るので，大きく減ったら くり上げる
  function score(V) { var s = V.sc[0] | V.sc[1] << 8; if (sess) { if (s < sess.low - 30000) sess.hi++; else if (s < sess.low) sess.hi = 0; sess.low = s; s += sess.hi * 65536; } return s; }
  function read() {
    if (asking) return; asking = true; DS.read(VR.VRAM, 0x1C00, function (v) {
      asking = false; if (!v || !on(DS.V)) return; var o = new Uint8Array(W * H); for (var r = 0; r < 16; r++) for (var c = 0; c < 20; c++) { var i = v[0x1800 + (r + 2) * 32 + c], a = (r > 3 && i < 128 ? i + 256 : i) * 16; for (var y = 0; y < 8; y++) { var Y = r * 8 + y; if (Y >= H) break; var p = v[a + y * 2], q = v[a + y * 2 + 1]; for (var x = 0; x < 8; x++) o[Y * W + c * 8 + x] = (p >> 7 - x & 1) | (q >> 7 - x & 1) << 1; } }
      B = o; plan(); paint();
    });
  }
  // クイックスのいる側に つながっている空き．wall＝新しく引く線
  function flood(sx, sy, wall) { var seen = new Uint8Array(W * H), st = [], n = 0, i; for (var r = 0; r < 7 && !st.length; r++) for (var dy = -r; dy <= r && !st.length; dy++) for (var dx = -r; dx <= r; dx++) { i = (sy + dy) * W + sx + dx; if (sx + dx > 1 && sx + dx < 156 && sy + dy > 1 && sy + dy < 120 && B[i] !== 3 && B[i] !== 1 && !(wall && wall[i])) { st.push(i); seen[i] = 1; break; } } while (st.length) { i = st.pop(); n++; var y = i / W | 0; if (y < 1 || y > 120) continue; [i - 1, i + 1, i - W, i + W].forEach(function (e) { if (!seen[e] && B[e] !== 3 && !(wall && wall[e])) { seen[e] = 1; st.push(e); } }); } return { n: n, m: seen }; }
  function plan() {
    var V = DS.V, x = V.px, y = V.py; P = []; if (!B || x > 158 || y > 121) return; var base = flood(V.qx, V.qy, null); if (base.n < 30) return;
    for (var d = 0; d < 4; d++) { var wall = new Uint8Array(W * H), X = x + DX[d], Y = y + DY[d], len = 0, ok = false; while (X >= 0 && X < W && Y >= 0 && Y < H) { var v = B[Y * W + X]; if (v === 3) { ok = len > 1; break; } if (!base.m[Y * W + X]) break; wall[Y * W + X] = 1; len++; X += DX[d]; Y += DY[d]; } if (!ok) continue; var f = flood(V.qx, V.qy, wall), got = base.n - f.n; if (f.n < 5) continue; var m = new Uint8Array(W * H); for (var i = 0; i < W * H; i++) m[i] = base.m[i] && !f.m[i] ? 1 : 0; P.push({ d: d, len: len, pct: got / TOTAL * 100, m: m, x: X, y: Y }); }
    P.sort(function (a, b) { return b.pct - a.pct; });
  }
  function paint() { var p = VR.pic(W, H), i, best = P[0], L = 0xFFFFF0C8, bright = [0xFF30180c, 0, 0xFFFF80FF, 0]; for (i = 0; i < W * H; i++) { var v = B[i], x = i % W, y = i / W | 0, c = 0xFF1c0a08; if (v === 3) c = 0xFFFFE848; else if (v === 2) c = 0xFFFF60FF; else if (v === 1) c = (x + y & 3) === 0 ? 0xFFb06020 : 0xFF703810; if (v !== 3 && best && best.m[i] && (x + y >> 1 & 1)) c = best.d === 0 ? 0xFF805810 : best.d === 1 ? 0xFF602078 : best.d === 2 ? 0xFF106078 : 0xFF207828; p.px[i] = c; } pic = p.done(); }
  function update(V, first) {
    age++; if (first) { B = null; last = null; sess = null; } if (!on(V)) { if (sess) { done(); sess = null; } B = null; P = []; pic = null; return; } if (!sess) sess = { pct: V.pct, top: V.pct, score: 0, low: 0, hi: 0 };
    var k = V.px + "," + V.py; if (!B || k !== key && age % 2 === 0 || age % 4 === 0) { key = k; read(); } var s = score(V); sess.score = s; if (s > save.score && s < 99999999) save.score = s;
    if (V.pct > sess.pct && V.pct <= 100) { var g = V.pct - sess.pct; save.cuts++; flash = 14; sess.got = g; if (g > save.big) save.big = g; if (V.pct > save.best) save.best = V.pct; persist(); } if (V.pct !== sess.pct) { if (V.pct > sess.top) sess.top = V.pct; if (V.pct < sess.pct && sess.pct) { save.hist.unshift(sess.pct); save.hist = save.hist.slice(0, 10); } sess.pct = V.pct; }
  }
  function done() { if (sess.pct) { save.hist.unshift(sess.pct); save.hist = save.hist.slice(0, 10); } persist(); }

  // ---- 絵 ----
  function back() { K.put("bk", 0, 0, 320, 240, function (g, w, h) { g.fillStyle = K.rad(g, 160, 110, 30, 220, ["#1c1440", "#0a0618", "#04020a"]); g.fillRect(0, 0, w, h); for (var i = 0; i < 26; i++) { var a = i * 0.045; g.strokeStyle = ["rgba(72,232,255,.10)", "rgba(255,96,200,.10)", "rgba(255,224,72,.08)"][i % 3]; g.lineWidth = 1; g.beginPath(); g.moveTo(320 * a, 214); g.lineTo(320, 214 - 200 * a); g.stroke(); g.beginPath(); g.moveTo(320 - 320 * a, 0); g.lineTo(0, 200 * a); g.stroke(); } }); }
  function neon(x, y, w, h, c, s) { var g = DS.g; K.rr(g, x, y, w, h, 5); g.fillStyle = "rgba(10,6,24,.86)"; g.fill(); g.strokeStyle = c; g.globalAlpha = 0.25; g.lineWidth = 4; g.stroke(); g.globalAlpha = 1; g.lineWidth = 1.2; g.stroke(); if (s) K.fitx(s, x + 7, y + 5, 9.5, c, "left", w - 14, true); }
  function arrow(x, y, r, d, c) { var g = DS.g; g.save(); g.translate(x, y); g.rotate(d * Math.PI / 2); g.fillStyle = c; g.beginPath(); g.moveTo(0, -r); g.lineTo(r, r * 0.1); g.lineTo(r * 0.4, r * 0.1); g.lineTo(r * 0.4, r); g.lineTo(-r * 0.4, r); g.lineTo(-r * 0.4, r * 0.1); g.lineTo(-r, r * 0.1); g.closePath(); g.fill(); g.restore(); }
  var Z = 4 / 3, X0 = 8, Y0 = 9;
  function drawPlay(V) {
    back(); var g = DS.g, live = on(V), i; neon(X0 - 4, Y0 - 4, W * Z + 8, H * Z + 8, "#48e8ff"); if (live && pic) { g.imageSmoothingEnabled = false; g.drawImage(pic, X0, Y0, W * Z, H * Z);
      P.slice().reverse().forEach(function (p) { g.strokeStyle = COL[p.d]; g.lineWidth = p === P[0] ? 2.4 : 1.2; g.setLineDash([4, 3]); g.lineDashOffset = -DS.tick; g.beginPath(); g.moveTo(X0 + (V.px + 0.5) * Z, Y0 + (V.py + 0.5) * Z); g.lineTo(X0 + (p.x + 0.5) * Z, Y0 + (p.y + 0.5) * Z); g.stroke(); g.setLineDash([]); }); g.lineDashOffset = 0;
      for (i = 0; i < V.oam.length; i += 4) { var oy = V.oam[i] - 28, ox = V.oam[i + 1] - 4; if (V.oam[i] < 20 || V.oam[i] > 156) continue; if (V.oam[i + 2] === 0) continue; K.star(X0 + ox * Z, Y0 + oy * Z, 5.5, DS.tick & 2 ? "#fff" : "#ff5040", DS.tick / 3); }
      g.save(); g.translate(X0 + (V.px + 0.5) * Z, Y0 + (V.py + 0.5) * Z); g.rotate(Math.PI / 4); g.fillStyle = "#fff"; g.fillRect(-4.5, -4.5, 9, 9); g.fillStyle = "#f03060"; g.fillRect(-2.6, -2.6, 5.2, 5.2); g.restore(); if (flash > 0) { flash--; g.fillStyle = "rgba(255,255,255," + flash / 40 + ")"; g.fillRect(X0, Y0, W * Z, H * Z); K.txt("＋" + sess.got + "%", X0 + W * Z / 2, 66, 30, "#ffe048", "center", "#40104c", 4); }
    } else { for (i = 0; i < 9; i++) { var t = DS.tick / 14 + i * 0.13; g.strokeStyle = COL[i % 4]; g.lineWidth = 1.3; g.beginPath(); g.moveTo(114 + Math.sin(t) * 80, 88 + Math.cos(t * 1.3) * 60); g.lineTo(114 + Math.sin(t * 1.7 + 1) * 80, 88 + Math.cos(t * 0.8 + 2) * 60); g.stroke(); } K.fitx("ゲームを まっています", 114, 80, 14, "#fff", "center", 180, true); }
    // 目標
    neon(X0 - 4, 183, W * Z + 8, 26, "#ffe048"); var pc = live ? V.pct : 0, go = live ? V.goal : 75; DS.rect(X0 + 4, 192, 130, 9, "#2c2040"); DS.rect(X0 + 4, 192, 130 * Math.min(100, pc) / 100, 9, "#48e8ff"); if (live && P[0]) { g.globalAlpha = 0.4 + 0.4 * K.pulse(16); DS.rect(X0 + 4 + 130 * pc / 100, 192, Math.min(130 - 130 * pc / 100, 130 * P[0].pct / 100), 9, COL[P[0].d]); g.globalAlpha = 1; } DS.rect(X0 + 4 + 130 * go / 100 - 1, 188, 2, 17, "#ffe048"); K.fitx(live ? pc >= go ? "クリア！" : "目標まで あと " + (go - pc) + "%" : "", X0 + W * Z, 190, 11, "#ffe048", "right", 74, true);
    // まっすぐ のばすと
    neon(230, 5, 86, 204, "#ff60c8", ""); K.fitx("まっすぐ", 273, 11, 11, "#ff90dc", "center", 76, true); K.fitx("のばすと…", 273, 25, 11, "#ff90dc", "center", 76, true); if (live && !P.length) K.fitx("ここからは 引けません", 273, 104, 9.5, "#a090c8", "center", 74, true); P.forEach(function (p, k) { var y = 43 + k * 54; K.rr(g, 236, y, 74, 49, 5); g.fillStyle = k ? "rgba(255,255,255,.05)" : "rgba(255,255,255,.14)"; g.fill(); g.strokeStyle = COL[p.d]; g.lineWidth = k ? 0.8 : 1.8; g.stroke(); arrow(249, y + 16, 8, p.d, COL[p.d]); K.fitx(p.pct < 1 ? "1%より小" : Math.round(p.pct) + "%", 306, y + 6, p.pct < 1 ? 10 : 19, "#fff", "right", 46, true); K.fitx(NAME[p.d] + "　やく" + Math.max(1, Math.round(p.len * 3 / 60)) + "秒", 273, y + 32, 9.5, COL[p.d], "center", 70, true); });
    if (live && P.length < 3) { var q = Math.sqrt(Math.pow(V.qx - V.px, 2) + Math.pow(V.qy - V.py, 2)), f = 999; for (i = 0; i < V.oam.length; i += 4) if (V.oam[i] >= 20 && V.oam[i] <= 156 && V.oam[i + 2]) f = Math.min(f, Math.abs(V.oam[i + 1] - 4 - V.px) + Math.abs(V.oam[i] - 28 - V.py)); K.fitx("あぶない物まで", 273, 155, 9, "#a090c8", "center", 74, true); [["線", q, "#ff60ff"], ["火花", f, "#ff7050"]].forEach(function (e, k) { var y = 169 + k * 18, r = Math.max(0, 1 - e[1] / 110); if (e[1] > 900) return; K.fitx(e[0], 238, y, 9.5, e[2], "left", 20, true); DS.rect(261, y + 1, 48, 9, "#241a3c"); DS.rect(261, y + 1, Math.round(48 * r), 9, r > 0.7 && DS.tick & 4 ? "#fff" : e[2]); }); }
  }
  function drawRec(V) {
    back(); var g = DS.g, i; neon(8, 8, 146, 96, "#48e8ff", "1回で いちばん広く"); K.fitx(save.big ? save.big + "%" : "―", 81, 34, 44, "#fff", "center", 130, true); neon(8, 114, 146, 95, "#ffe048", "さいこう とくてん"); K.fitx(String(save.score), 81, 138, 26, "#fff", "center", 130, true); K.fitx("取った回数　" + save.cuts, 81, 182, 11, "#ffe898", "center", 130, true);
    neon(164, 8, 148, 201, "#ff60c8", "さいきんの じんち（%）"); if (!save.hist.length) K.fitx("まだ ありません", 238, 104, 12, "#a090c8", "center", 120, true); save.hist.forEach(function (p, k) { var y = 27 + k * 17.6; DS.rect(174, y, 104, 12, "#241a3c"); DS.rect(174, y, 104 * p / 100, 12, COL[k % 4]); DS.rect(174 + 78, y - 1, 1.2, 14, "#fff"); K.fitx(p + "%", 306, y, 11, "#fff", "right", 26, true); });
  }
  DS.dbg = function () { return { on: on(DS.V), P: P.map(function (p) { return { d: p.d, pct: +p.pct.toFixed(2), len: p.len }; }), pct: DS.V.pct, save: save, B: !!B }; };
  DS.start({ assets: {}, font: { rows: [], daku: "none" }, init: function (V) { ["pct", "goal", "left", "px", "py", "draw", "qx", "qy"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); if (!V.sc) V.sc = [0, 0]; if (!V.oam) V.oam = []; }, update: update, closed: persist,
    draw: function (g, V) { [drawPlay, drawRec][tab](V); K.tabs(TABS, tab, { bg: "#04020a", on: "#48e8ff", on2: "#20a0d8", off: "#2c1c58", off2: "#180c38", inkOn: "#04102c", inkOff: "#c8b8ff", line: "#6048b0", z: 13 }); }, tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); } });
})();
