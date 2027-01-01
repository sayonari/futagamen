/* テトリス（ゲームボーイ）2画面目：ゲーム機の液晶の色と，本物のブロックの絵
 *  あそぶ … ホールド，先の並び（ふだんは2つ先まで．「さきよみ」を入れると6つ先まで），盤面の写しと落ちる所，得点など
 *  きろく … ゲームには残らない最高点を，種類・始めのレベルごとに残す
 * ホールド：落ちているブロックと，しまったブロックを入れ替える．空のときは「つぎ」を出し，その先をくり上げる．1つ置くまでに1回だけ．
 *  書くのは $C201〜$C203（落ちているブロック），$C213・$C020〜（つぎ と，その絵），$FFAE（つぎの つぎ）．まとめ書きは同じコマに入る */
(function () {
  "use strict";
  var K = window.DK, TABS = ["あそぶ", "きろく"], tab = +(DS.q.get("tab") || 0);
  // 種類（番号＝向き番号 ÷ 4）：0=L 1=J 2=I 3=O 4=Z 5=S 6=T
  var LETTER = ["L", "J", "I", "O", "Z", "S", "T"], TILE = [0x84, 0x81, 0, 0x83, 0x82, 0x86, 0x85], COLOR = [["#ffe0b0", "#f8a030", "#a85000"], ["#c8d8ff", "#5080f0", "#203890"], ["#d0fcff", "#38c8e8", "#106880"], ["#fff8b8", "#f0c820", "#907000"], ["#ffd0c8", "#f05040", "#901818"], ["#d8ffc8", "#50c848", "#186820"], ["#f0d0ff", "#b058e0", "#581888"]];
  // 向き番号ごとの 4 マス [段, 列]（ブロックの基準の所から）．verify_shapes.py で実測と照合
  var SHAPE = [[[1, -1], [1, 0], [1, 1], [2, -1]], [[0, 0], [1, 0], [2, 0], [2, 1]], [[0, 1], [1, -1], [1, 0], [1, 1]], [[0, -1], [0, 0], [1, 0], [2, 0]], [[1, -1], [1, 0], [1, 1], [2, 1]], [[0, 0], [0, 1], [1, 0], [2, 0]], [[0, -1], [1, -1], [1, 0], [1, 1]], [[0, 0], [1, 0], [2, -1], [2, 0]], [[1, -1], [1, 0], [1, 1], [1, 2]], [[-1, 0], [0, 0], [1, 0], [2, 0]], [[1, -1], [1, 0], [1, 1], [1, 2]], [[-1, 0], [0, 0], [1, 0], [2, 0]], [[1, 0], [1, 1], [2, 0], [2, 1]], [[1, 0], [1, 1], [2, 0], [2, 1]], [[1, 0], [1, 1], [2, 0], [2, 1]], [[1, 0], [1, 1], [2, 0], [2, 1]], [[1, -1], [1, 0], [2, 0], [2, 1]], [[0, 0], [1, -1], [1, 0], [2, -1]], [[1, -1], [1, 0], [2, 0], [2, 1]], [[0, 0], [1, -1], [1, 0], [2, -1]], [[1, 0], [1, 1], [2, -1], [2, 0]], [[0, -1], [1, -1], [1, 0], [2, 0]], [[1, 0], [1, 1], [2, -1], [2, 0]], [[0, -1], [1, -1], [1, 0], [2, 0]], [[1, -1], [1, 0], [1, 1], [2, 0]], [[0, 0], [1, 0], [1, 1], [2, 0]], [[0, 0], [1, -1], [1, 0], [1, 1]], [[0, 0], [1, -1], [1, 0], [2, 0]]];
  var LCD = ["#c4cfa1", "#8b956d", "#4d533c", "#1f1f1f"], INK = "#1f2418", EMPTY = 0x2F, A = { Y: 0xC201, X: 0xC202, P: 0xC203, NEXT: 0xC213, AFTER: 0xFFAE, OAM: 0xC020 };
  var save = Object.assign({ color: true, look: false, best: {}, hist: [], games: 0, lines: 0, tetris: 0, holds: 0 }, DS.load("tetrisgb_ds", {}));
  function persist() { DS.save("tetrisgb_ds", save); }
  var hold = -1, used = false, pend = null, msg = "", msgT = 0, flash = 0, vy = [0, 0], lastY = null, prev = null, queue = [], sess = null, art = null, asking = false, age = 0, NOGUARD = !!DS.q.get("noguard");

  function say(s) { msg = s; msgT = 34; }
  function bcd(v) { return (v >> 4) * 10 + (v & 15); }
  function score(V) { return bcd(V.sc2) * 10000 + bcd(V.sc1) * 100 + bcd(V.sc0); }
  function lines(V) { return bcd(V.ln1) * 100 + bcd(V.ln0); }
  function play(V) { return V.st === 0 && V.cur < 28 && V.next < 28; }
  function row(V) { return (V.y - 24) / 8; } function col(V) { return (V.x - 63) / 8 + 4; }
  function field(V) { var f = V.field; return f && f.length === 0x240 ? f : null; }
  function at(f, r, c) { return f[r * 32 + 2 + c]; }
  function solid(v) { return v >= 0x80 && v < 0x90; }
  function blocked(f, r, c) { return c < 0 || c > 9 || r > 17 || r >= 0 && at(f, r, c) !== EMPTY; }
  function valid(f, id, r, c) { return SHAPE[id].every(function (s) { return !blocked(f, r + s[0], c + s[1]); }); }
  function drop(f, id, r, c) { var d = 0; while (d < 20 && valid(f, id, r + d + 1, c)) d++; return d; }
  function rnd(no) { var r = Math.random() * 7 | 0; if (r === no) r = Math.random() * 7 | 0; return r; }
  // 「つぎ」の絵：ゲームと同じ 4 枚の並び
  function preview(t) { var o = [], ti = t === 2 ? [0x8A, 0x8B, 0x8B, 0x8F] : [TILE[t], TILE[t], TILE[t], TILE[t]]; SHAPE[t * 4].forEach(function (s, i) { o.push([A.OAM + i * 4, 0x80 + (s[0] - 1) * 8], [A.OAM + i * 4 + 1, 0x88 + s[1] * 8], [A.OAM + i * 4 + 2, ti[i]], [A.OAM + i * 4 + 3, 0x80]); }); return o; }

  // ---- ホールド ----
  function tryHold(V) {
    if (V.st !== 0) return say("ゲーム中に つかえます"); if (V.pause) return say("ポーズ中は できません"); if (V.type !== 0x37 && V.type !== 0x77 || V.two) return say("1人で あそぶ時に つかえます"); var f = field(V); if (!f || !play(V)) return;
    if (used || pend) return say("つぎの ブロックまで まってね"); if (V.lock) return say("いまは できません");
    var id = V.cur, r = Math.ceil(row(V)), c = col(V), cur = id >> 2; if (!NOGUARD && valid(f, id, r, c) && drop(f, id, r, c) <= Math.max(vy[0], vy[1]) * 3 + (vy[0] || vy[1] ? 1 : 0)) return say("ちゃくち寸前は できません");
    var first = hold < 0, want = first ? V.next >> 2 : hold; if (!valid(f, want * 4, 0, 4)) return say("上が つまって だせません");
    var w = [[A.Y, 24], [A.X, 63]]; if (first) { var n = V.after >> 2, a = save.look && queue.length ? queue.shift() : rnd(n); w.push([A.NEXT, n * 4], [A.AFTER, a * 4]); if (!V.hide) w = w.concat(preview(n)); }
    w.push([A.P, want * 4]); pend = { was: hold, want: want, w: w, t: 0, cells: count(f), next: V.next, after: V.after }; DS.writes(w); hold = cur; used = true; flash = 10; save.holds++; if (sess) sess.holds++; DS.buzz(20); if (first) { V.next = w[2][1]; V.after = w[3][1]; } prev = null;
  }
  function count(f) { var n = 0; for (var r = 0; r < 18; r++) for (var c = 0; c < 10; c++) if (solid(at(f, r, c))) n++; return n; }
  function settle(V, f) {      // 書きこみが効いたか
    if (!pend) return; if (!play(V)) { pend = null; return; } if (V.lock) return; if (V.cur >> 2 === pend.want) { pend = null; prev = null; return; } if (++pend.t < 5) return; hold = pend.was; used = false; pend = null; say("できませんでした");
  }

  // ---- 値が届くたび ----
  function fresh(V) { return { score: 0, lines: 0, first: lines(V), lv0: V.lv, type: V.type, cl: [0, 0, 0, 0], holds: 0, put: 0, dry: 0, maxDry: 0, over: false, last: lines(V), level: V.lv }; }
  function finish() { if (!sess || sess.over) return; sess.over = true; if (sess.score < 1 && sess.put < 2) return; save.games++; var k = (sess.type === 0x77 ? "B" : "A") + sess.lv0; if (sess.score > (save.best[k] || 0)) { save.best[k] = sess.score; sess.rec = true; } save.hist.unshift([sess.type === 0x77 ? "B" : "A", sess.score, sess.total || 0, sess.level, sess.cl[3]]); save.hist = save.hist.slice(0, 7); persist(); }
  function update(V, first) {
    age++; if (!art && !asking && age % 5 === 1) { asking = true; DS.read(VR.VRAM, 0x1000, function (a) { asking = false; if (a && a[0x10 * 0x83 + 3] && DS.V.st < 0x20) { var n = 0; for (var i = 0; i < 16; i++) n += a[0x840 + i] ? 1 : 0; if (n > 6) { art = a; sheet(); } } }); }
    var f = field(V), on = play(V) && f; vy[1] = vy[0]; vy[0] = on && lastY && lastY.p === V.cur && !V.lock ? Math.max(0, row(V) - lastY.y) : 0; lastY = on ? { p: V.cur, y: row(V) } : null; if (!on) { if (V.st !== 0) { if (V.st === 1 || V.st === 0x0D || V.st === 4 || V.st === 5) finish(); hold = -1; used = false; pend = null; prev = null; queue = []; if (V.st > 5 && V.st !== 0x0D && V.st !== 0x0B) sess = null; } return; }
    settle(V, f); var n = count(f); if (!sess || sess.over || score(V) < sess.score) sess = fresh(V);
    // ブロックを置いて，次が出たか：高さが上に戻り，マスの数が変わった
    if (prev && !V.lock && !pend) {
      var up = V.y < prev.y - 8, grew = n > prev.n;
      if (grew && !up && V.y > 40) { prev.grew = true; prev.n = n; prev.y = V.y; }      // 置かれたが，まだ次が出ていない
      else if (up && (grew || prev.grew || V.next !== prev.next || V.cur !== prev.cur) || grew) {
        used = false; sess.put++; if (V.cur >> 2 === 2) { sess.maxDry = Math.max(sess.maxDry, sess.dry); sess.dry = 0; } else sess.dry++; if (save.look) { while (queue.length < 5) queue.push(rnd(queue.length ? queue[queue.length - 1] : V.after >> 2)); var q = queue.shift(); queue.push(rnd(queue[queue.length - 1])); V.after = q * 4; DS.write(A.AFTER, q * 4); } prev = null;
      }
    }
    if (!V.lock && !pend && !(prev && prev.grew)) prev = { y: V.y, n: n, next: V.next, cur: V.cur };
    var l = lines(V), d = V.type === 0x77 ? sess.last - l : l - sess.last; if (d > 0 && d < 5) { sess.cl[d - 1]++; sess.total = (sess.total || 0) + d; save.lines += d; if (d === 4) { save.tetris++; flash = 20; say("テトリス！"); } } sess.last = l; sess.score = score(V); sess.level = V.lv;
  }

  // ---- 絵 ----
  var tiles = {};
  function rgb(h) { return (0xFF000000 | parseInt(h.substr(5, 2), 16) << 16 | parseInt(h.substr(3, 2), 16) << 8 | parseInt(h.substr(1, 2), 16)) >>> 0; }
  function typeOf(v) { return v === 0x84 ? 0 : v === 0x81 ? 1 : v === 0x83 ? 3 : v === 0x82 ? 4 : v === 0x86 ? 5 : v === 0x85 ? 6 : 2; }
  function cell(v, x, y, s, a) {
    var t = typeOf(v), k = v + ":" + save.color, c = tiles[k], g = DS.g; if (!c && art) { var p = VR.pic(8, 8), q = save.color ? ["#fffff0"].concat(COLOR[t]).map(rgb) : LCD.map(rgb); VR.gb(p, art, v * 16, save.color ? [q[1], q[2], q[2], q[3]] : [q[0], q[1], q[2], q[3]], 0, 0); c = tiles[k] = p.done(); }
    if (a !== undefined) g.globalAlpha = a; g.imageSmoothingEnabled = false; if (c) g.drawImage(c, x, y, s, s); else { g.fillStyle = COLOR[t][1]; g.fillRect(x, y, s, s); g.strokeStyle = COLOR[t][2]; g.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1); } g.globalAlpha = 1;
  }
  function piece(t, cx, cy, s, a) { var b = SHAPE[t * 4], x0 = 9, x1 = -9, y0 = 9, y1 = -9; b.forEach(function (q) { x0 = Math.min(x0, q[1]); x1 = Math.max(x1, q[1]); y0 = Math.min(y0, q[0]); y1 = Math.max(y1, q[0]); }); var I = [0x8A, 0x8B, 0x8B, 0x8F]; b.forEach(function (q, i) { cell(t === 2 ? I[i] : TILE[t], cx + (q[1] - (x0 + x1 + 1) / 2) * s, cy + (q[0] - (y0 + y1 + 1) / 2) * s, s, a); }); }
  function sheet() {      // ゲームの数字と英字を，下画面の字に
    var p = VR.pic(128, 24), i; for (i = 0; i < 36; i++) VR.gb(p, art, i * 16, [0, 0, 0, 0xFFFFFFFF], (i & 15) * 8, (i >> 4) * 8, false, false, true); DS.font(p.done(), { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ"], daku: "none" });
  }
  function num(s, x, y, k, c, al) { if (art) K.num(s, x, y, k, c || INK, { al: al }); else K.fitx(String(s), x, y, 9 * k, c || INK, al || "left", 90, true); }
  function back() {      // 夜の町と，液晶の板
    K.put("back", 0, 0, 320, 240, function (g, w, h) {
      g.fillStyle = K.grad(g, 0, 0, 0, h, ["#8b956d", "#a8b385"]); g.fillRect(0, 0, w, h); var R = K.rnd(8), i; g.fillStyle = "#c4cfa1"; for (i = 0; i < 60; i++) { var s = R() < 0.2 ? 2 : 1; g.fillRect((R() * 160 | 0) * 2, (R() * 60 | 0) * 2, s, s); }
      g.fillStyle = "#6b7552"; function dome(x, y, r) { g.beginPath(); g.moveTo(x, y - r * 2); g.quadraticCurveTo(x + r * 0.2, y - r * 1.2, x + r, y - r * 0.7); g.quadraticCurveTo(x + r * 1.3, y, x + r * 0.7, y + r * 0.4); g.lineTo(x - r * 0.7, y + r * 0.4); g.quadraticCurveTo(x - r * 1.3, y, x - r, y - r * 0.7); g.quadraticCurveTo(x - r * 0.2, y - r * 1.2, x, y - r * 2); g.fill(); g.fillRect(x - r * 0.7, y + r * 0.4, r * 1.4, 240); g.fillRect(x - 0.7, y - r * 2.5, 1.4, r); }
      [[24, 150, 17], [62, 172, 11], [292, 146, 18], [258, 170, 12], [160, 130, 14]].forEach(function (d) { dome(d[0], d[1], d[2]); }); for (i = 0; i < 240; i += 2) { g.fillStyle = "rgba(0,0,0,.035)"; g.fillRect(0, i, 320, 1); }
    });
  }
  function panel(x, y, w, h, s) { K.card(x, y, w, h, { c: "#d4deb2", c2: "#b8c492", line: INK, lw: 1.6, r: 5, key: "p" }); if (s) { var g = DS.g; K.rr(g, x + 5, y - 4, Math.min(w - 10, K.fitw(s, 9.5) + 10), 13, 3); g.fillStyle = INK; g.fill(); K.fitx(s, x + 10, y - 2.5, 9.5, "#d4deb2", "left", w - 20, true); } }

  // ---- 1．あそぶ ----
  function drawPlay(V) {
    back(); var g = DS.g, f = field(V), on = play(V) && f, i, r, c, S = 11, X = 105, Y = 8;
    // 盤面
    K.rr(g, X - 5, Y - 5, 120, 208, 4); g.fillStyle = INK; g.fill(); DS.rect(X, Y, 110, 198, save.color ? "#262b20" : LCD[0]); g.strokeStyle = save.color ? "rgba(255,255,255,.06)" : "rgba(0,0,0,.07)"; g.lineWidth = 0.6; for (c = 1; c < 10; c++) { g.beginPath(); g.moveTo(X + c * S, Y); g.lineTo(X + c * S, Y + 198); g.stroke(); } for (r = 1; r < 18; r++) { g.beginPath(); g.moveTo(X, Y + r * S); g.lineTo(X + 110, Y + r * S); g.stroke(); }
    if (on && !V.pause) {
      var well = tall(f); if (well && (V.cur >> 2 === 2 || hold === 2 || V.next >> 2 === 2)) { g.fillStyle = "rgba(56,200,232," + (0.18 + 0.2 * K.pulse(16)) + ")"; g.fillRect(X + well[0] * S, Y, S, 198); }
      for (r = 0; r < 18; r++) for (c = 0; c < 10; c++) { var v = at(f, r, c); if (solid(v)) cell(v, X + c * S, Y + r * S, S); }
      if (!V.lock) { var id = V.cur, y = row(V), rr = Math.ceil(y), cc = col(V), I = id === 9 || id === 11 ? [0x80, 0x88, 0x88, 0x89] : [0x8A, 0x8B, 0x8B, 0x8F]; g.save(); g.beginPath(); g.rect(X, Y, 110, 198); g.clip(); if (valid(f, id, rr, cc)) { var d = drop(f, id, rr, cc); SHAPE[id].forEach(function (q) { var a = X + (cc + q[1]) * S, b = Y + (rr + d + q[0]) * S; g.strokeStyle = save.color ? COLOR[id >> 2][1] : INK; g.lineWidth = 1.2; g.setLineDash([2, 1.5]); g.strokeRect(a + 1, b + 1, S - 2, S - 2); g.setLineDash([]); }); } SHAPE[id].forEach(function (q, k) { cell(id >> 2 === 2 ? I[k] : TILE[id >> 2], X + (cc + q[1]) * S, Y + (y + q[0]) * S, S); }); g.restore(); }
    } else { K.fitx(V.st === 0 && V.pause ? "ポーズ中" : V.st === 7 || V.st === 6 ? "START を おしてね" : "まっています", 160, 96, 12, save.color ? "#d4deb2" : INK, "center", 100, true); for (i = 0; i < 7; i++) piece(i, 125 + i % 3 * 35, 130 + (i / 3 | 0) * 26, 7, 0.85); }
    if (msgT > 0) { K.rr(g, X + 2, 86, 106, 26, 5); g.fillStyle = "rgba(212,222,178,.95)"; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke(); K.fitx(msg, 160, 93, 11, INK, "center", 100, true); }
    // ホールド
    var ready = on && !used && !V.pause && !V.two; K.card(5, 11, 88, 86, { c: ready ? "#fff6b8" : "#c4cfa1", c2: ready ? "#f0c840" : "#a0ab80", line: INK, lw: 1.8, r: 7, key: "h" + ready }); if (flash > 0) { flash--; g.fillStyle = "rgba(255,255,255," + flash / 14 + ")"; K.rr(g, 5, 11, 88, 86, 7); g.fill(); } K.fitx("ホールド", 49, 15, 13, INK, "center", 80, true); if (hold >= 0) piece(hold, 49, 52, 14, used ? 0.45 : 1); else K.fitx("から", 49, 46, 12, "#5c6448", "center", 60); K.fitx(ready ? "ここを タッチ！" : used ? "つぎまで まってね" : "ゲーム中に つかえます", 49, 81, 9, INK, "center", 80, true);
    // 数字
    panel(5, 107, 88, 100, ""); [["とくてん", score(V)], ["レベル", V.lv], [V.type === 0x77 ? "のこり" : "ライン", lines(V)], ["テトリス", sess ? sess.cl[3] : 0], ["長い棒が 来ない", sess ? sess.dry : 0]].forEach(function (q, k) { var yy = 112 + k * 19; var six = !k && q[1] > 99999; K.fitx(q[0], 10, yy, 8.5, "#4d533c", "left", k === 4 ? 56 : six ? 27 : 40, true); num(on || sess ? q[1] : 0, 88, yy + (k === 4 ? 5 : 3), k ? 1.2 : six ? 0.95 : 1.1, k === 4 && q[1] > 12 ? "#a02818" : INK, "right"); });
    // 先の並び
    var L = on && !V.pause ? [V.next >> 2, V.after >> 2].concat(save.look ? queue.slice(0, 4) : []) : []; panel(226, 12, 88, save.look ? 160 : 112, "つぎ"); if (L.length && V.next < 28) { piece(L[0], 270, 40, 12); g.fillStyle = "rgba(31,36,24,.25)"; g.fillRect(234, 62, 72, 1); L.slice(1).forEach(function (t, k) { if (save.look) piece(t, 250 + k % 2 * 40, 82 + (k >> 1) * 32, 8); else piece(t, 270, 90, 11); }); if (save.look) L.slice(1).forEach(function (t, k) { K.fitx(String(k + 2), 234 + k % 2 * 40, 66 + (k >> 1) * 32, 8, "#4d533c", "left", 10, true); }); else K.fitx("その つぎ", 234, 66, 9, "#4d533c", "left", 60, true); }
    if (!save.look) { panel(226, 136, 88, 36, "ようす"); var w = on ? tall(f) : null; K.fitx(w ? "棒で 消せる！" : on ? "すきま " + holes(f) + "　高さ " + high(f) : "", 270, 150, 10.5, w ? "#a02818" : INK, "center", 80, true); }
    K.btn("look", 226, 178, 60, 30, save.look ? "さきよみ 入" : "さきよみ 切", save.look, { c: "#4d533c", c2: "#2c3222", on: "#fff6b8", on2: "#f0c840", ink: "#d4deb2", inkOn: INK, line: INK, z: 9.5 }); K.btn("color", 289, 178, 25, 30, save.color ? "色" : "灰", false, { c: "#4d533c", c2: "#2c3222", ink: "#d4deb2", line: INK, z: 11 });
    DS.hit("hold", 0, 0, 222, 212);
  }
  function tops(f) { var o = []; for (var c = 0; c < 10; c++) { var r = 0; while (r < 18 && !solid(at(f, r, c))) r++; o.push(18 - r); } return o; }
  function high(f) { return Math.max.apply(null, tops(f)); }
  function holes(f) { var n = 0, t = tops(f); for (var c = 0; c < 10; c++) for (var r = 19 - t[c]; r < 18; r++) if (r >= 0 && !solid(at(f, r, c))) n++; return n; }
  // 棒を立てて入れると 4 列消える溝
  function tall(f) { var t = tops(f); for (var c = 0; c < 10; c++) { var n = 0; for (var r = 17 - t[c]; r >= 0 && n < 4; r--) { var full = true; for (var k = 0; k < 10; k++) if (k !== c && !solid(at(f, r, k))) { full = false; break; } if (!full) break; n++; } if (n === 4) return [c]; } return null; }

  // ---- 2．きろく ----
  function drawRec(V) {
    back(); var g = DS.g, i; panel(8, 14, 178, 194, "さいこう点（はじめの レベルごと）"); K.fitx("A タイプ", 74, 28, 10, INK, "center", 60, true); K.fitx("B タイプ", 144, 28, 10, INK, "center", 60, true);
    for (i = 0; i < 10; i++) { var y = 43 + i * 16, now = V.st === 0 && sess && sess.lv0 === i; if (now) { K.rr(g, 12, y - 2, 170, 15, 3); g.fillStyle = "#fff2a0"; g.fill(); } K.fitx("Lv " + i, 16, y, 10, "#4d533c", "left", 24, true); num(save.best["A" + i] || "-", 104, y + 1.5, 1, INK, "right"); num(save.best["B" + i] || "-", 176, y + 1.5, 1, INK, "right"); }
    panel(194, 14, 118, 74, "これまで"); [["あそんだ", save.games + " 回"], ["けした 列", save.lines], ["テトリス", save.tetris + " 回"], ["ホールド", save.holds + " 回"]].forEach(function (q, k) { K.fitx(q[0], 200, 25 + k * 15, 10, "#4d533c", "left", 50, true); K.fitx(String(q[1]), 306, 25 + k * 15, 11, INK, "right", 54, true); });
    panel(194, 98, 118, 110, "さいきん"); if (!save.hist.length) K.fitx("まだ ありません", 253, 146, 10, "#4d533c", "center", 100); save.hist.slice(0, 6).forEach(function (h, k) { var y = 109 + k * 16; K.fitx(h[0], 200, y, 10.5, "#4d533c", "left", 10, true); num(h[1], 262, y + 1.5, 1, INK, "right"); K.fitx(h[2] + "列", 306, y, 9.5, INK, "right", 38); });
  }
  DS.dbg = function () { return { hold: hold, used: used, pend: !!pend, queue: queue, sess: sess, L: [DS.V.cur, DS.V.next, DS.V.after], art: !!art, n: field(DS.V) ? count(DS.V.field) : -1 }; };
  DS.start({
    assets: {}, font: { rows: [], daku: "none" }, init: function (V) { ["st", "lock", "y", "x", "cur", "next", "after", "hide", "pause", "two", "type", "lv", "ln0", "ln1", "sc0", "sc1", "sc2"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); if (DS.q.get("hold")) hold = +DS.q.get("hold"); }, update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; [drawPlay, drawRec][tab](V); K.tabs(TABS, tab, { bg: INK, on: "#d4deb2", on2: "#c4cfa1", off: "#6b7552", off2: "#4d533c", inkOn: INK, inkOff: "#d4deb2", line: INK, z: 12.5 }); },
    tap: function (id) { var V = DS.V; if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "hold") tryHold(V); else if (id === "color") { save.color = !save.color; persist(); } else if (id === "look") { save.look = !save.look; persist(); queue = []; DS.buzz(15); say(save.look ? "6つ先まで 見せます" : "ゲームの ならびのまま"); if (save.look) while (queue.length < 5) queue.push(rnd(queue.length ? queue[queue.length - 1] : V.after >> 2)); } }
  });
})();
