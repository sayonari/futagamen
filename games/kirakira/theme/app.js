/* カービィのきらきらきっず 2画面目：クレヨンのお絵かき帳．なかまと★の絵は，遊んでいるゲームの VRAM から写す
 *  あそぶ … いま落とすと★がいくつ集まるか，ほしさがし（いちばん集まる置き場所．押した時だけ），ホールド，つぎ
 *  きろく … 遊び方ごとの★の最高，1 回で集めた★の最高，れんさ
 * マス：1 リック 2 カイン 3 クー 6 ★ 4・5・7・8 とくべつなブロック．同じなかまで★をはさむ（となり合うだけでもよい）と消える */
(function () {
  "use strict";
  var K = window.DK, TABS = ["あそぶ", "きろく"], tab = +(DS.q.get("tab") || 0), INK = "#4a2458", NAME = ["", "リック", "カイン", "クー"], RGB = ["", "#ff9838", "#38b0e8", "#8c70b0", "#f088a8", "#404048", "#ffd820", "#e8e8e8", "#8c8c94"];
  var MODE = { 2: "チャレンジ", 4: "ラウンドクリア", 0: "おはなし", 3: "タイムアタック", 1: "VS" }, ORDER = [2, 3, 4, 9];
  var save = Object.assign({ best: {}, one: 0, chain: 0, total: 0, holds: 0, plays: 0, round: 0 }, DS.load("kirakira_ds", {}));
  function persist() { DS.save("kirakira_ds", save); }
  var hold = null, used = false, msg = "", msgT = 0, flash = 0, art = null, tiles = {}, asking = false, age = 0, sess = null, plan = null, memo = {}, vy = [0, 0], lastY = null, dirty = 0, pop = { n: 0, t: 0 };
  function say(s) { msg = s; msgT = 38; }

  // ---- 盤面 ----
  function on(V) { var b = V.field; if (V.live !== 255 || V.game !== 1 || V.chk !== 0x88FC || V.chk2 !== 0x8A60 || !(V.mode in MODE) || !b || b.length < 144) return null; var o = [], i; for (i = 0; i < 72; i++) { var v = b[i * 2]; if (v > 8) return null; o.push(b[i * 2 + 1] & 2 ? v : v); } return o; }
  function fall(f, tag) { for (var c = 0; c < 6; c++) { var w = 11; for (var r = 11; r >= 0; r--) { var i = r * 6 + c; if (f[i]) { var j = w * 6 + c; if (i !== j) { f[j] = f[i]; f[i] = 0; if (tag) { tag[j] = tag[i]; tag[i] = -1; } } w--; } } } }
  function match(f) { var k = {}, any = false; for (var r = 0; r < 12; r++) for (var c = 0; c < 6; c++) { var q = f[r * 6 + c]; if (q < 1 || q > 3) continue; [[0, 1], [1, 0]].forEach(function (d) { var y = r + d[0], x = c + d[1], l = [r * 6 + c]; while (y < 12 && x < 6 && f[y * 6 + x] === 6) { l.push(y * 6 + x); y += d[0]; x += d[1]; } if (y < 12 && x < 6 && f[y * 6 + x] === q) { any = true; l.push(y * 6 + x); l.forEach(function (i) { k[i] = 1; }); } }); } return any ? k : null; }
  function simulate(f0) { var f = f0.slice(), tag = f.map(function (_, i) { return i; }), n = 0, s = 0, step = {}, k; fall(f, tag); while ((k = match(f))) { n++; Object.keys(k).forEach(function (i) { if (f[i] === 6) s++; step[tag[i]] = n; f[i] = 0; }); fall(f, tag); } return { n: n, s: s, step: step, f: f }; }
  // 組を落とす．rot：1 横（B が右）2 縦（B が下）3 横（B が左）0 縦（B が上）
  function put(f, c, rot, a, b) { var g = f.slice(), o = [], c2 = c + (rot === 1 ? 1 : rot === 3 ? -1 : 0); if (c < 0 || c > 5 || c2 < 0 || c2 > 5) return null; (rot === 2 ? [[c2, b], [c, a]] : [[c, a], [c2, b]]).forEach(function (q) { for (var r = 11; r >= 0; r--) if (!g[r * 6 + q[0]]) { g[r * 6 + q[0]] = q[1]; o.push([r * 6 + q[0], q[1]]); return; } }); return o.length === 2 ? { f: g, at: o } : null; }
  function good(v) { return v > 0 && v < 9; }
  function falling(V) { if (!sess || sess.landed || !good(V.a) || !good(V.b) || V.ax > 80 || V.bx > 80 || V.ay > 190 || V.by > 200 && V.by < 60000) return null; return { a: V.a, b: V.b, c: V.ax + 8 >> 4, rot: V.rot >> 6 & 3 }; }
  function gapOf(f, V) { var m = 99; [[V.ax, V.ay], [V.bx, V.by]].forEach(function (q) { var c = q[0] + 8 >> 4, y = q[1] > 60000 ? 0 : q[1] / 16, r = 0; while (r < 12 && !f[r * 6 + c]) r++; m = Math.min(m, r - 1 - y); }); return m; }

  // ---- ホールド ----  組の 2 つを入れ替える（場所と向きはそのまま）．はじめから 1 組入っている
  function tryHold(V) {
    var f = on(V); if (!f || V.mode === 1) return say("ひとりで 遊んでいる時に つかえます"); if (used) return say("つぎの くみまで まってね"); var p = falling(V); if (!p || !hold || !lastY) return say("いまは できません"); if (gapOf(f, V) <= Math.max(vy[0], vy[1]) * 3 + 0.3) return say("ちゃくち寸前は できません");
    if (p.a > 6 || p.b > 6 || p.a === 4 || p.a === 5 || p.b === 4 || p.b === 5) return say("このくみは しまえません"); var was = [V.a, V.b]; DS.writes([[0x7E8936, hold[0]], [0x7E8938, hold[1]]]); V.a = hold[0]; V.b = hold[1]; hold = was; used = true; plan = null; flash = 10; save.holds++; dirty = 10; DS.buzz(20);
  }
  function rnd() { return [1, 2, 3, 1, 2, 3, 6][Math.random() * 7 | 0]; }

  // ---- ほしさがし ----
  function rots(a, b) { return a === b ? [1, 0] : [1, 3, 0, 2]; }
  function worth(f) { var s = 0, c, r; for (c = 0; c < 6; c++) { for (r = 0; r < 12 && !f[r * 6 + c]; r++); s -= Math.pow(Math.max(0, 7 - r), 2); } for (c = 1; c < 6; c++) s -= 0; return s; }
  function search(V) {
    if (plan) { plan = null; return; } var f = on(V), p = f && falling(V); if (!p) return say("くみが おちている時に おしてね"); var best = null;
    rots(p.a, p.b).forEach(function (r) { for (var c = 0; c < 6; c++) { var g = put(f, c, r, p.a, p.b); if (!g || g.f[2] || g.f[3]) continue; var s = simulate(g.f), top = 0, sc; if (good(V.na) && good(V.nb)) rots(V.na, V.nb).forEach(function (u) { for (var d = 0; d < 6; d++) { var h = put(s.f, d, u, V.na, V.nb); if (h) { var z = simulate(h.f); top = Math.max(top, z.s + z.n * z.n - 1); } } }); sc = s.s + s.n * s.n * 0.9 + top * 0.8 + worth(s.f) * 0.3; if (!best || sc > best.v) best = { v: sc, at: g.at, s: s.s, n: s.n, t: top }; } });
    if (!best) return say("おける所が ありません"); plan = best; say(best.s ? "まるの所で ★" + best.s + "こ" + (best.n > 1 ? "，" + best.n + "れんさ！" : "！") : best.n ? "まるの所で おかたづけ" : best.t > 0 ? "まるの所に おくと，つぎが たのしみ" : "まるの所が おすすめ");
  }

  // ---- 値が届くたび ----
  function readArt() { if (asking) return; asking = true; VR.many([[VR.VRAM, 0x800], [VR.PAL, 256], [VR.REG, 0x50]], function (a) { asking = false; if (!a || (a[2][0] & 143) !== 15 || !on(DS.V)) return; art = { v: a[0], pal: VR.rgb(a[1]) }; tiles = {}; }); }
  function chainEnd() { if (!sess || !sess.n) return; if (sess.n > save.chain) save.chain = sess.n; sess.n = 0; dirty = 8; }
  // ★の数は，消えたあと少しずつ数え上がるので，止まるまでの分をまとめて 1 回とする
  function burst(V) { if (V.star !== sess.last) { if (!sess.run) { sess.run = true; sess.from = sess.last; } sess.last = V.star; sess.calm = 0; } else if (sess.run && ++sess.calm > 8) { sess.run = false; var got = V.star - sess.from; if (got > save.one && got < 73) { save.one = got; dirty = 8; if (got > 4) say("つづけて ★" + got + "こ！ さいこう きろく"); } } }
  function update(V, first) {
    age++; if (first) { sess = null; hold = null; plan = null; } if (dirty && --dirty === 0) persist(); var f = on(V); if (!f) { if (sess) { persist(); sess = null; } hold = null; plan = null; lastY = null; return; } if (!art && age % 5 === 0 || age % 50 === 0) readArt();
    if (!sess || sess.mode !== V.mode || V.star < sess.star && V.mode !== 4 || V.cnt < sess.cnt && sess.cnt < 250) { sess = { mode: V.mode, star: V.star, cnt: V.cnt, put: 0, n: 0, last: V.star, calm: 0, run: false, base: -1, landed: false }; hold = V.mode === 1 ? null : [rnd(), 6]; used = false; save.plays++; dirty = 10; }
    if (V.mode === 4) { if (!V.star && sess.star > 0) { save.round++; dirty = 12; say("ラウンド クリア！"); } sess.star = V.star; } else if (V.star > sess.star) { save.total += V.star - sess.star; dirty = 12; } sess.star = V.star; if (V.mode !== 1 && V.mode !== 4 && V.star > (save.best[V.mode] || 0)) { save.best[V.mode] = V.star; dirty = 12; }
    if (V.mode !== 4) burst(V); if (V.ch > sess.n) { sess.n = V.ch; if (V.ch > 0) pop = { n: V.ch, t: 24 }; } else if (!V.ch && sess.n) chainEnd();
    if (V.cnt !== sess.cnt) { chainEnd(); sess.cnt = V.cnt; sess.put++; used = false; plan = null; lastY = null; vy = [0, 0]; sess.base = -1; sess.landed = false; } var cells = f.filter(function (v) { return v; }).length; if (sess.base < 0) sess.base = cells; else if (cells !== sess.base) sess.landed = true;      // 着地してから次の組が出るまでは，前の組の値が残っているので見通しを出さない
    var y = V.ay > 60000 ? 0 : V.ay / 16; vy[1] = vy[0]; vy[0] = lastY ? Math.max(0, y - lastY.y) : 0; lastY = { y: y };
  }

  // ---- 絵 ----
  var TILE = { 1: [3, 2], 2: [5, 2], 3: [7, 2], 4: [11, 1], 5: [9, 1], 6: [1, 1], 7: [13, 1], 8: [0x25, 1] };
  function cell(v, x, y, s, a) {
    var g = DS.g, t = tiles[v], q = TILE[v]; if (t === undefined && art && q) { var p = VR.pic(16, 16), n = q[0], lo = v === 8 ? 2 : 14; [n, n + 1, n + lo, n + lo + 1].forEach(function (m, i) { VR.sfc(p, art.v, 0, m | q[1] << 10, 4, art.pal, (i & 1) * 8, (i >> 1) * 8); }); t = tiles[v] = p.px.some(function (z) { return z; }) ? p.done() : null; } if (a !== undefined) g.globalAlpha = a; g.imageSmoothingEnabled = false;
    if (t) g.drawImage(t, x, y, s, s); else if (v === 6) K.star(x + s / 2, y + s / 2, s * 0.46, "#ffd820"); else { g.fillStyle = RGB[v] || "#ccc"; g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.44, 0, 6.3); g.fill(); g.fillStyle = "#201020"; g.fillRect(x + s * 0.34, y + s * 0.38, s * 0.08, s * 0.16); g.fillRect(x + s * 0.58, y + s * 0.38, s * 0.08, s * 0.16); } g.globalAlpha = 1;
  }
  function duo(p, cx, cy, s, a) { if (p) { cell(p[0], cx - s, cy - s / 2, s, a); cell(p[1], cx, cy - s / 2, s, a); } }
  function back() {      // クレヨンで描いた空
    K.put("bk", 0, 0, 320, 240, function (g, w, h) {
      var R = K.rnd(21), i; g.fillStyle = "#fff6fb"; g.fillRect(0, 0, w, h); function scribble(x, y, rx, ry, c, n) { g.strokeStyle = c; g.lineWidth = 2.2; g.lineCap = "round"; for (var k = 0; k < n; k++) { var t = k / n * 2 - 1, q = Math.sqrt(1 - t * t); g.globalAlpha = 0.35 + R() * 0.3; g.beginPath(); g.moveTo(x - rx * q + R() * 5, y + ry * t + 5); g.lineTo(x + rx * q - R() * 5, y + ry * t - 5); g.stroke(); } g.globalAlpha = 1; }
      scribble(40, 30, 90, 46, "#ffb0d8", 34); scribble(290, 40, 80, 50, "#a8dcff", 34); scribble(170, 210, 190, 50, "#c0f0b0", 40); scribble(160, 110, 60, 40, "#fff0a0", 26); scribble(20, 150, 50, 40, "#d8c0ff", 24); for (i = 0; i < 26; i++) { var x = R() * w, y = R() * 214, r = 3 + R() * 6; g.save(); g.translate(x, y); g.rotate(R() * 6); g.globalAlpha = 0.55; g.fillStyle = ["#ffd820", "#ff80b8", "#60c8ff", "#80d868"][i % 4]; g.beginPath(); for (var k2 = 0; k2 < 10; k2++) { var a = k2 * 0.628, q2 = k2 & 1 ? r * 0.45 : r; g.lineTo(Math.cos(a) * q2, Math.sin(a) * q2); } g.fill(); g.restore(); }
    });
  }
  function note(x, y, w, h, s, c) { K.card(x, y, w, h, { c: "#ffffff", c2: "#fff0f8", line: c || "#f070a8", lw: 2.2, r: 10, key: "n" }); if (s) { var g = DS.g, z = K.fitw(s, 10) + 16; K.rr(g, x + 8, y - 6, Math.min(w - 16, z), 14, 7); g.fillStyle = c || "#f070a8"; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.2; g.stroke(); K.fitx(s, x + 16, y - 4.4, 10, "#fff", "left", w - 32, true); } }

  // ---- 1．あそぶ ----
  function drawPlay(V) {
    back(); var g = DS.g, f = on(V), S = 16, X = 12, Y = 11, i, out = null, p = f ? falling(V) : null; K.rr(g, X - 6, Y - 6, 108, 204, 9); g.fillStyle = K.grad(g, X, Y, X + 100, Y + 200, ["#ff9ccc", "#f070a8", "#c080f0", "#70b8ff"]); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.6; g.stroke(); DS.rect(X - 1, Y - 1, 98, 194, "#5c4468"); g.fillStyle = "rgba(255,255,255,.05)"; for (i = 0; i < 72; i++) if ((i + (i / 6 | 0)) & 1) g.fillRect(X + (i % 6) * S, Y + (i / 6 | 0) * S, S, S);
    if (f) {
      if (!p) memo = {}; if (p) { var key = f.join("") + p.a + p.b + p.c + p.rot; if (memo.k !== key) { var h = put(f, p.c, p.rot, p.a, p.b); memo = { k: key, v: h ? { at: h.at, s: simulate(h.f) } : null }; } out = memo.v; }
      for (i = 0; i < 72; i++) if (f[i]) cell(f[i], X + (i % 6) * S, Y + (i / 6 | 0) * S, S);
      if (out) { out.at.forEach(function (q) { cell(q[1], X + (q[0] % 6) * S, Y + (q[0] / 6 | 0) * S, S, 0.5); g.strokeStyle = "#fff"; g.lineWidth = 1.2; K.rr(g, X + (q[0] % 6) * S + 1, Y + (q[0] / 6 | 0) * S + 1, S - 2, S - 2, 4); g.stroke(); }); Object.keys(out.s.step).forEach(function (q) { var n = out.s.step[q], x = X + (q % 6) * S, y = Y + (q / 6 | 0) * S; g.fillStyle = ["rgba(255,80,160,", "rgba(255,170,40,", "rgba(80,200,120,", "rgba(80,150,255,"][(n - 1) % 4] + (0.28 + 0.25 * K.pulse(14)) + ")"; K.rr(g, x, y, S, S, 4); g.fill(); if (n > 1) { K.txt(String(n), x + S / 2, y + 2, 11, "#fff", "center", INK, 2.6); } }); }
      if (p) { g.save(); g.beginPath(); g.rect(X, Y - 1, 96, 194); g.clip(); cell(p.a, X + V.ax, Y + (V.ay > 60000 ? V.ay - 65536 : V.ay), S); cell(p.b, X + V.bx, Y + (V.by > 60000 ? V.by - 65536 : V.by), S); g.restore(); }
      if (plan && p) plan.at.forEach(function (q) { var x = X + (q[0] % 6 + 0.5) * S, y = Y + ((q[0] / 6 | 0) + 0.5) * S; g.strokeStyle = "#fff"; g.lineWidth = 3.4; g.beginPath(); g.arc(x, y, S * 0.52 + K.pulse(10), 0, 6.3); g.stroke(); g.strokeStyle = RGB[q[1]]; g.lineWidth = 2; g.stroke(); });
    } else { [1, 6, 2, 6, 3].forEach(function (v, k) { cell(v, X + 4 + k * 18, Y + 74 + Math.sin(DS.tick / 6 + k) * 4, 16); }); K.fitx(V.mode === 6 && V.live === 255 ? "あそびかたの せつめい中" : V.game === 1 && !V.live && V.chk === 0x88FC ? "おつかれさま！" : "はじまるのを まってるよ", X + 48, Y + 108, 10, "#ffe8f8", "center", 90, true); }
    // ホールド，つぎ
    var ready = f && hold && !used; K.card(122, 12, 90, 66, { c: ready ? "#fff8b0" : "#f0e4f0", c2: ready ? "#ffd848" : "#d8c8dc", line: "#f0a020", lw: 2.2, r: 12, key: "h" + !!ready }); if (flash > 0) { flash--; g.fillStyle = "rgba(255,255,255," + flash / 14 + ")"; K.rr(g, 122, 12, 90, 66, 12); g.fill(); } K.fitx("ホールド", 167, 16, 13, INK, "center", 80, true); K.rr(g, 137, 34, 60, 26, 8); g.fillStyle = "#5c4468"; g.fill(); if (f && hold) duo(hold, 167, 47, 22, used ? 0.4 : 1); K.fitx(ready ? "ここを タッチ！" : f && used ? "つぎまで まってね" : "ゲーム中に つかえるよ", 167, 63.5, 9, INK, "center", 82, true);
    note(122, 92, 90, 42, "つぎ", "#38a8e8"); if (f && good(V.na) && good(V.nb)) duo([V.na, V.nb], 167, 115, 22);
    // 見通し
    note(220, 14, 90, 68, "ここに おとすと", "#f070a8"); if (pop.t > 0) { pop.t--; K.txt(pop.n + " れんさ", 265, 36 - Math.sin(pop.t / 4) * 2, 17, "#ff9020", "center", "#fff", 3); } else if (out && out.s.n) { K.star(244, 40, 13, "#ffd010"); g.strokeStyle = "#e09000"; g.lineWidth = 1; K.txt("×" + out.s.s, 260, 28, 21, "#e85898", "left", "#fff", 3); K.fitx(out.s.n > 1 ? out.s.n + " れんさ！" : out.s.s ? "あつまる" : "なかまが きえる", 265, 60, 11, out.s.n > 1 ? "#f08010" : INK, "center", 80, true); } else K.fitx(out ? "きえないよ" : "—", 265, 40, 13, "#b8a0b8", "center", 80, true);
    note(220, 98, 90, 36, f ? V.mode === 4 ? "デデデの HP" : MODE[V.mode] : "★", "#50b848"); if (f && (V.mode === 0 || V.mode === 1)) K.fitx("おうえん してるよ！", 265, 111, 11, INK, "center", 80, true); else K.star(238, 118, 9, "#ffd010"); if (!f || V.mode > 1) K.fitx(f ? String(V.star) : "0", 304, 107, 19, INK, "right", 50, true);
    note(122, 148, 188, 24, "", "#c080f0"); K.fitx(f && V.mode > 1 && V.mode !== 4 ? "この遊びの さいこう ★" + (save.best[V.mode] || 0) + "　つづけて ★" + save.one : "同じ なかまで ★を はさもう！", 216, 153.5, 10.5, INK, "center", 178, true);
    K.btn("find", 122, 180, 188, 28, plan ? "ほしさがし：とじる" : "ほしさがし（おすすめの 場所）", !!plan, { c: "#f070a8", c2: "#c84888", on: "#fff8b0", on2: "#ffd848", ink: "#fff", inkOn: INK, line: "#fff", z: 12 });
    if (msgT > 0) { K.rr(g, 114, 82, 202, 30, 14); g.fillStyle = "#fffef0"; g.fill(); g.strokeStyle = "#f0a020"; g.lineWidth = 2.4; g.stroke(); K.fitx(msg, 215, 90, 12, "#c03878", "center", 188, true); }
    DS.hit("hold", 0, 0, 216, 84);
  }
  // ---- 2．きろく ----
  function drawRec(V) {
    back(); var g = DS.g; note(10, 16, 300, 92, "さいこう きろく", "#f070a8"); ORDER.forEach(function (m, i) { var x = 18 + (i & 1) * 146, y = 28 + (i >> 1) * 38, now = on(V) && V.mode === m; K.rr(g, x, y, 140, 33, 8); g.fillStyle = now ? "#fff0a0" : ["#ffe4f0", "#e4f4ff", "#e8f8e0", "#f4e8ff"][i]; g.fill(); if (now) { g.strokeStyle = "#f0a020"; g.lineWidth = 1.6; g.stroke(); } K.fitx(m === 9 ? "あそんだ" : MODE[m], x + 8, y + 4, 10.5, INK, "left", 82, true); if (m < 4) K.star(x + 92, y + 19, 7.5, "#ffd010"); K.fitx(m === 4 ? save.round + "回" : m === 9 ? save.plays + "回" : String(save.best[m] || 0), x + 134, y + 10, 18, "#e85898", "right", 32, true); });
    note(10, 124, 144, 84, "とくいわざ", "#f0a020"); [["つづけて あつめた ★", save.one], ["いちばん長い れんさ", save.chain], ["ホールド", save.holds]].forEach(function (q, i) { K.fitx(q[0], 20, 136 + i * 23, 10.5, INK, "left", 88, true); K.fitx(String(q[1]), 146, 133 + i * 23, 16, "#e07010", "right", 34, true); });
    note(164, 124, 146, 84, "これまでに あつめた ★", "#38a8e8"); for (var i = 0; i < 9; i++) K.star(180 + i % 9 * 14.5, 146 + Math.sin(DS.tick / 8 + i) * 2, 6, save.total > i * 100 ? "#ffd010" : "#e0d4e4"); K.fitx(String(save.total), 237, 164, 26, "#e85898", "center", 130, true);
  }
  DS.dbg = function () { var V = DS.V, f = on(V), p = f && falling(V); return { on: !!f, hold: hold, used: used, p: p, out: memo.v && p && { n: memo.v.s.n, s: memo.v.s.s, f: memo.v.s.f.join("") }, plan: plan, sess: sess, art: !!art, save: save }; };
  DS.start({
    assets: {}, font: { rows: [], daku: "none" }, init: function (V) { "chk chk2 live game mode na nb star a b rot ax ay bx by ch cnt".split(" ").forEach(function (k) { if (!(k in V)) V[k] = 0; }); }, update: update, closed: persist,
    draw: function (g, V) { if (msgT > 0) msgT--; [drawPlay, drawRec][tab](V); K.tabs(TABS, tab, { bg: "#c84888", on: "#ffffff", on2: "#ffe0f0", off: "#f490c0", off2: "#e068a4", inkOn: INK, inkOff: "#fff", line: "#fff", z: 13 }); },
    tap: function (id) { var V = DS.V; if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "hold") tryHold(V); else if (id === "find") search(V); }
  });
})();
