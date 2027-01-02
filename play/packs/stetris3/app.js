/* スーパーテトリス3 2画面目：題名の金の字と，聖堂の夜．盤面は本物のブロックの絵（VRAM）で写す
 *  あそぶ … ホールド，先の並び（「さきよみ」を入れると 6 つ先まで），盤面の写しと落ちる所，いま落としたときの見通し，あと少しでそろう列
 *  きろく … 6 つの遊び方ごとの最高点，列の数，さいきんの勝負
 * ホールド：落ちているブロックと，しまったブロックを入れ替える．空のときは「つぎ」を出す．1つ置くまでに1回だけ．色（マジカリス）と爆弾（スパークリス）もいっしょにしまう */
(function () {
  "use strict";
  var K = window.DK, TABS = ["あそぶ", "きろく"], tab = +(DS.q.get("tab") || 0), INK = "#120c1e", GOLD = "#e8c060";
  // 種類：0=T 1=L 2=J 3=Z 4=S 5=I 6=O 7=かど 8=2つ 9=1つ．向きごとの 4 マス [段, 列]（$1540 の所から）と，爆弾の値 1〜4 が何番目のマスか．verify_shapes.py で実測と照合
  var SHAPE = [[[[0,1],[1,0],[1,1],[1,2]],[[0,1],[1,1],[1,2],[2,1]],[[1,0],[1,1],[1,2],[2,1]],[[0,1],[1,0],[1,1],[2,1]]],[[[0,2],[1,0],[1,1],[1,2]],[[0,1],[1,1],[2,1],[2,2]],[[1,0],[1,1],[1,2],[2,0]],[[0,0],[0,1],[1,1],[2,1]]],[[[0,0],[1,0],[1,1],[1,2]],[[0,1],[0,2],[1,1],[2,1]],[[1,0],[1,1],[1,2],[2,2]],[[0,1],[1,1],[2,0],[2,1]]],[[[1,0],[1,1],[2,1],[2,2]],[[0,1],[1,0],[1,1],[2,0]],[[0,0],[0,1],[1,1],[1,2]],[[0,2],[1,1],[1,2],[2,1]]],[[[1,1],[1,2],[2,0],[2,1]],[[0,0],[1,0],[1,1],[2,1]],[[0,1],[0,2],[1,0],[1,1]],[[0,1],[1,1],[1,2],[2,2]]],[[[1,0],[1,1],[1,2],[1,3]],[[0,2],[1,2],[2,2],[3,2]],[[2,0],[2,1],[2,2],[2,3]],[[0,1],[1,1],[2,1],[3,1]]],[[[1,1],[1,2],[2,1],[2,2]],[[1,1],[1,2],[2,1],[2,2]],[[1,1],[1,2],[2,1],[2,2]],[[1,1],[1,2],[2,1],[2,2]]],[[[1,2],[2,1],[2,2]],[[1,1],[2,1],[2,2]],[[1,1],[1,2],[2,1]],[[1,1],[1,2],[2,2]]],[[[1,1],[1,2]],[[1,2],[2,2]],[[2,1],[2,2]],[[1,1],[2,1]]],[[[1,1]],[[1,1]],[[1,1]],[[1,1]]]];
  var BOMB = [[[3,2,1,0],[3,1,0,2],[0,1,2,3],[0,2,3,1]],[[3,2,1,0],[2,1,0,3],[0,1,2,3],[1,2,3,0]],[[3,2,1,0],[3,2,0,1],[0,1,2,3],[0,1,3,2]],[[3,2,1,0],[3,1,2,0],[0,1,2,3],[0,2,1,3]],[[3,2,1,0],[1,0,3,2],[0,1,2,3],[2,3,0,1]],[[3,2,1,0],[3,2,1,0],[0,1,2,3],[0,1,2,3]],[[3,2,1,0],[2,0,3,1],[0,1,2,3],[1,3,0,2]]];
  var WORD = [0x850, 0xC50, 0x860, 0xC60, 0x870, 0xC70, 0x470], COLOR = ["#f0d030", "#40a878", "#f08828", "#e83828", "#38c8e0", "#3858e8", "#c040b0", "#c0c8d0", "#c0c8d0", "#c0c8d0"], MAGIC = ["#d8d0e8", "#e84868", "#40c850", "#4878f0"];
  // 遊び方：番地 $1900 の値．記録の鍵，名前，地の色
  var MODE = { 8: ["te", "テトリス　エンドレス", "#24405c", "#101c34"], 9: ["ts", "テトリス　スタンダード", "#24405c", "#101c34"], 1: ["me", "マジカリス　エンドレス", "#5c2850", "#280c28"], 2: ["ms", "マジカリス　スタンダード", "#5c2850", "#280c28"], 4: ["sc", "スパークリス　コンテスト", "#1c4c40", "#08201c"], 5: ["sp", "スパークリス　パズル", "#4c1c24", "#200810"] }, ORDER = [8, 9, 1, 2, 4, 5];
  var save = Object.assign({ look: false, best: {}, lines: {}, plays: {}, hist: [], quad: 0, holds: 0 }, DS.load("stetris3_ds", {}));
  function persist() { DS.save("stetris3_ds", save); }
  var hold = null, used = false, pend = null, msg = "", msgT = 0, flash = 0, vy = [0, 0], lastY = null, queue = [], sess = null, art = null, tiles = {}, asking = false, age = 0, artKey = "", still = 0, seen = "", base = null, NOGUARD = !!DS.q.get("noguard");

  function say(s) { msg = s; msgT = 36; }
  function md(V) { return !(V.demo & 32) && MODE[V.mode] || null; }
  function magic(V) { return V.mode === 1 || V.mode === 2; } function spark(V) { return V.mode === 4 || V.mode === 5; }
  function field(V) { var f = V.field; return f && f.length === 896 && f[10] === 255 && f[21] === 255 ? f : null; }
  function play(V) { return md(V) && V.st === 4 && V.cur < 10 && field(V); }
  function score(V) { return V.mode === 4 ? V.lv : V.mode === 5 ? 0 : V.sc0 + V.sc2 * 65536; }      // コンテストは進んだステージを記録にする（$150C は残りの手持ち）
  function row(V) { return V.pos >> 5; } function col(V) { return (V.pos & 31) - 11; }
  function blocked(f, r, c) { return c < 0 || c > 9 || r > 27 || r >= 0 && f[r * 32 + 11 + c] !== 0; }
  function valid(f, t, ro, r, c) { return SHAPE[t][ro].every(function (s) { return !blocked(f, r + s[0], c + s[1]); }); }
  function drop(f, t, ro, r, c) { var d = 0; while (d < 28 && valid(f, t, ro, r + d + 1, c)) d++; return d; }
  function floor(f) { return f[27 * 32 + 11] === 255 ? 27 : 28; }
  function count(f) { var n = 0; for (var r = 0; r < 28; r++) for (var c = 0; c < 10; c++) { var v = f[r * 32 + 11 + c]; if (v && v !== 255) n++; } return n; }
  function gen(V) { var t = Math.random() * 7 | 0, a = magic(V) ? 1 + (Math.random() * 3 | 0) : spark(V) ? Math.random() * 5 | 0 : 1; return [t, a]; }
  function nexts(V) {      // 先に出る順．マジカリスは 4 つの置き場をぐるぐる回して使う
    if (!magic(V)) return V.n0 < 10 ? [[V.n0, V.a0]].concat(save.look && V.mode !== 5 ? queue : []) : []; var o = [[V.n0, V.a0], [V.n1, V.a1], [V.n2, V.a2], [V.n3, V.a3]], r = []; for (var i = 0; i < 3; i++) r.push(o[((V.ring >> 3) + i) & 3]); return r;
  }
  var SLOT = [0x1516, 0x151E, 0x1526, 0x152E];
  function wNext(k, p) { var a = 0x7E0000 + SLOT[k]; return [[a + 2, p[1] & 255], [a + 3, p[1] >> 8], [a, p[0]]]; }

  // ---- ホールド ----
  function tryHold(V) {
    var m = md(V); if (!m || !field(V) || V.st > 10) return say("1人で 遊んでいる時に つかえます"); if (V.mode === 5) return say("パズルでは つかえません"); if (still > 7) return say("ポーズ中は できません"); if (used || pend) return say("つぎの ブロックまで まってね"); if (!play(V)) return say("いまは できません"); if (V.cur > 6 || magic(V) && !V.att) return say("このブロックは しまえません");
    var f = field(V), ro = V.rot >> 1, r = row(V), c = col(V); if (!NOGUARD && valid(f, V.cur, ro, r, c) && drop(f, V.cur, ro, r, c) <= Math.max(vy[0], vy[1]) * 3 + 1) return say("ちゃくち寸前は できません");
    var L = nexts(V), first = !hold, want = first ? L[0] : hold; if (!want || want[0] > 6) return say("つぎが とくべつな ブロックなので できません"); if (!valid(f, want[0], 0, 0, 3)) return say("上が つまって だせません");
    var B = 0x7E0000, w = []; if (first) { var fresh = gen(V); if (magic(V)) { var R = V.ring >> 3, o = [R & 3, (R + 1) & 3, (R + 2) & 3, (R + 3) & 3]; for (var i = 0; i < 4; i++) { var j = o[i + 1], p = i === 3 ? fresh : [V["n" + j], V["a" + j]]; w = w.concat(wNext(o[i], p)); } } else { var q = save.look && queue.length ? queue.shift() : fresh; if (save.look) queue.push(fresh); w = w.concat(wNext(0, q)); } }
    w = w.concat([[B + 0x155C, 0], [B + 0x155D, 112], [B + 0x1564, 112], [B + 0x1565, 0], [B + 0x1550, 0], [B + 0x1551, 0], [B + 0x155E, 0], [B + 0x155F, 0], [B + 0x1560, 0], [B + 0x1561, 0], [B + 0x1544, 0], [B + 0x1562, 0], [B + 0x1546, want[1] & 255], [B + 0x1547, want[1] >> 8], [B + 0x1540, 0x0E], [B + 0x1541, 0], [B + 0x1542, want[0]]]);
    base = null; pend = { was: hold, want: want[0], r: r, t: 0 }; hold = [V.cur, V.att]; used = true; flash = 10; DS.writes(w); save.holds++; if (sess) sess.holds++; DS.buzz(20);
  }
  // 書きこみが効いたか
  function settle(V) { if (!pend) return; if (V.st === 4 && V.cur === pend.want && (row(V) < pend.r || pend.r < 3 || pend.t > 1)) { pend = null; return; } if (V.st !== 4 && V.st < 12 && pend.t < 6) { pend.t++; return; } if (++pend.t < 6) return; hold = pend.was; used = false; pend = null; say("できませんでした"); }

  // ---- 値が届くたび ----
  function finish() { if (!sess || sess.over) return; sess.over = true; if (sess.put < 3) return; var k = sess.k; save.plays[k] = (save.plays[k] || 0) + 1; if (sess.score > (save.best[k] || 0)) { save.best[k] = sess.score; sess.rec = true; } if (sess.got > (save.lines[k] || 0)) save.lines[k] = sess.got; save.hist.unshift([k, sess.score, sess.got, sess.quad]); save.hist = save.hist.slice(0, 7); persist(); }
  function readArt(V) {      // 画面が明るいときに，ブロックの絵と色を写す
    if (asking) return; asking = true; var k = V.mode + ":" + V.lv; VR.many([[VR.VRAM, 0x10000], [VR.PAL, 256], [VR.REG, 0x50]], function (a) { asking = false; if (!a || (a[2][0] & 143) !== 15) return; art = { v: a[0], pal: VR.rgb(a[1]), chr: (a[2][11] & 15) << 13 }; tiles = {}; artKey = k; });
  }
  function update(V, first) {
    age++; var m = md(V), f = field(V), on = m && f && V.st < 12 && V.st > 0; if (first) { sess = null; hold = null; pend = null; used = false; base = null; }
    if (on && (artKey !== V.mode + ":" + V.lv || age % 40 === 0) && age % 4 === 0 && V.st === 4) readArt(V);
    if (!m || V.st >= 0x10 && V.st < 0x20) { if (m && V.st >= 0x10) finish(); if (sess && (!m || sess.over)) { hold = null; used = false; pend = null; queue = []; if (!m) sess = null; } base = null; still = 0; vy = [0, 0]; lastY = null; return; } if (!on) return;
    if (!sess || sess.over || sess.mode !== V.mode || score(V) < sess.score || V.mode === 5 && sess.over) { sess = { k: m[0], mode: V.mode, score: 0, ln: V.ln, got: 0, quad: 0, holds: 0, put: 0, dry: 0, over: false }; hold = null; used = false; queue = []; base = null; }
    var sig = V.pos + ":" + V.sub + ":" + V.tick + ":" + V.st + ":" + V.cur; still = sig === seen ? still + 1 : 0; seen = sig;
    if (V.st === 4) { vy[1] = vy[0]; vy[0] = lastY && lastY.c === V.cur ? Math.max(0, row(V) - lastY.y) : 0; lastY = { c: V.cur, y: row(V) }; } settle(V);
    if (V.st === 4 && !pend) {      // 高さが上に戻ったか，積まれたマスの数が変わったら，次のブロックが出ている
      var n = count(f), fresh = base && (row(V) < base.y || n !== base.n); base = { y: row(V), n: n };
      if (fresh) { used = false; sess.put++; if (V.cur === 5) sess.dry = 0; else sess.dry++; if (save.look && !magic(V) && V.mode !== 5 && V.n0 < 7) { while (queue.length < 5) queue.push(gen(V)); queue.push([V.n0, V.a0]); var h = queue.shift(); V.n0 = h[0]; V.a0 = h[1]; DS.writes(wNext(0, h)); } }
    } else if (pend) base = null;
    var l = V.mode === 9 || V.mode === 2 ? sess.ln - V.ln : V.ln - sess.ln; if (l > 0 && l < 5) { sess.got += l; if (l === 4 && !spark(V)) { sess.quad++; save.quad++; flash = 20; say("テトリス！"); } } sess.ln = V.ln; sess.score = score(V);
  }

  // ---- 絵 ----
  function cell(word, x, y, s, a, col) {
    var g = DS.g, c = word ? tiles[word] : null; if (word && c === undefined && art) { var p = VR.pic(8, 8); VR.sfc(p, art.v, art.chr, word, 4, art.pal, 0, 0); c = tiles[word] = p.px.some(function (q) { return q; }) ? p.done() : null; } if (a !== undefined) g.globalAlpha = a; g.imageSmoothingEnabled = false;
    if (c) g.drawImage(c, x, y, s, s); else { g.fillStyle = col || "#889"; g.fillRect(x, y, s, s); g.strokeStyle = "rgba(0,0,0,.5)"; g.lineWidth = 0.7; g.strokeRect(x + 0.4, y + 0.4, s - 0.8, s - 0.8); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(x + 1, y + 1, s - 2, 1); } g.globalAlpha = 1;
  }
  function look(V, t, at, k, ro) { if (!V) return 0; if (spark(V)) return k === -1 ? 0x50 : at & 0x8000 || at > 0 && at < 5 && t < 7 && BOMB[t][ro || 0][at - 1] === k ? 0x59 : 0x50; if (magic(V)) return at > 0 && at < 4 ? 0x2050 + (at - 1) * 0x400 : 0; return WORD[t] || 0x850; }
  function tint(V, t, at) { return !V ? COLOR[t] : magic(V) ? MAGIC[at & 3] : spark(V) ? "#a8c0b0" : COLOR[t]; }
  function piece(V, p, cx, cy, s, a) { if (!p || p[0] > 9) return; var b = SHAPE[p[0]][0], x0 = 9, x1 = -9, y0 = 9, y1 = -9; b.forEach(function (q) { x0 = Math.min(x0, q[1]); x1 = Math.max(x1, q[1]); y0 = Math.min(y0, q[0]); y1 = Math.max(y1, q[0]); }); b.forEach(function (q, i) { cell(look(V, p[0], p[1], i, 0), cx + (q[1] - (x0 + x1 + 1) / 2) * s, cy + (q[0] - (y0 + y1 + 1) / 2) * s, s, a, tint(V, p[0], p[1])); }); }
  function back(m) {      // 夜の聖堂と，細い金の線
    var c = m || ["", "", "#3c3450", "#141022"]; K.put("back" + c[2], 0, 0, 320, 240, function (g, w, h) {
      g.fillStyle = K.grad(g, 0, 0, 0, h, [c[2], c[3]]); g.fillRect(0, 0, w, h); var R = K.rnd(12), i; for (i = 0; i < 70; i++) { g.globalAlpha = 0.2 + R() * 0.6; g.fillStyle = "#fff"; var s = R() < 0.15 ? 1.2 : 0.6; g.fillRect(R() * w, R() * 130, s, s); } g.globalAlpha = 1;
      function dome(x, y, r, cc) { g.fillStyle = cc; g.beginPath(); g.moveTo(x, y - r * 2.1); g.quadraticCurveTo(x + r * 0.2, y - r * 1.2, x + r, y - r * 0.7); g.quadraticCurveTo(x + r * 1.35, y, x + r * 0.66, y + r * 0.4); g.lineTo(x - r * 0.66, y + r * 0.4); g.quadraticCurveTo(x - r * 1.35, y, x - r, y - r * 0.7); g.quadraticCurveTo(x - r * 0.2, y - r * 1.2, x, y - r * 2.1); g.fill(); g.fillRect(x - r * 0.62, y + r * 0.4, r * 1.24, 240); g.fillRect(x - 0.6, y - r * 2.7, 1.2, r); g.fillRect(x - 2.4, y - r * 2.45, 4.8, 1); g.strokeStyle = "rgba(255,255,255,.07)"; g.lineWidth = 1; for (var k = -2; k < 3; k++) { g.beginPath(); g.moveTo(x, y - r * 1.9); g.quadraticCurveTo(x + k * r * 0.55, y - r * 0.5, x + k * r * 0.3, y + r * 0.4); g.stroke(); } }
      [[18, 160, 17], [52, 186, 11], [302, 156, 18], [268, 184, 12], [160, 120, 20], [120, 176, 13], [205, 170, 14]].forEach(function (d, k) { dome(d[0], d[1], d[2], k & 1 ? "rgba(0,0,0,.28)" : "rgba(0,0,0,.36)"); });
      g.strokeStyle = GOLD; g.globalAlpha = 0.35; g.lineWidth = 0.7; [[2, 2, 316, 208], [4.5, 4.5, 311, 203]].forEach(function (r) { g.strokeRect(r[0], r[1], r[2], r[3]); }); g.globalAlpha = 1;
    });
  }
  function panel(x, y, w, h, s) { K.card(x, y, w, h, { c: "#2c2440", c2: "#181226", line: GOLD, lw: 1.2, r: 4, key: "p" }); if (s) { var g = DS.g, z = K.fitw(s, 9.5) + 10; K.rr(g, x + 6, y - 5, Math.min(w - 12, z), 12, 2); g.fillStyle = K.grad(g, 0, y - 5, 0, y + 7, ["#fff0b0", "#c89030"]); g.fill(); K.fitx(s, x + 11, y - 4, 9.5, INK, "left", w - 22, true); } }

  // ---- 1．あそぶ ----
  function lack(f) { var o = [], F = floor(f); for (var r = 2; r < F; r++) { var n = 0, b = 0; for (var c = 0; c < 10; c++) { var v = f[r * 32 + 11 + c]; if (!v) n++; else if (v === 0x81) b++; } if (n < 10) o.push([r, n, b]); } return o; }
  function outlook(V, f, r, c, ro) {      // ここに落とすと，何列そろうか（爆弾がいくつ付いているか）
    var set = {}, F = floor(f), n = 0, bombs = 0, rows = []; SHAPE[V.cur][ro].forEach(function (s, k) { set[(r + s[0]) * 32 + c + s[1]] = look(V, V.cur, V.att, k, ro) === 0x59 ? 2 : 1; }); for (var y = 0; y < F; y++) { var full = true, b = 0; for (var x = 0; x < 10; x++) { var v = f[y * 32 + 11 + x], q = set[y * 32 + x]; if (!v && !q) { full = false; break; } if (v === 0x81 && spark(V) || q === 2) b++; } if (full) { n++; bombs += b; rows.push(y); } } return { n: n, b: bombs, rows: rows };
  }
  function drawPlay(V) {
    var m = md(V); back(m); var g = DS.g, f = field(V), on = m && f && V.st < 12 && V.st > 0, now = play(V), S = 8, X = 120, F = on ? floor(f) : 27, T = 2, Y = 5 + (28 - F) * 4, H = (F - T) * S, r, c, i, out = null, hide = still > 7;
    K.rr(g, X - 5, Y - 5 + 1, 90, H + 9, 3); g.fillStyle = K.grad(g, 0, Y, 0, Y + H, ["#fff0b0", "#b07820", "#f0d080", "#8c5c10"]); g.fill(); g.strokeStyle = INK; g.lineWidth = 0.8; g.stroke(); DS.rect(X - 1.5, Y - 1, 83, H + 2.5, "#0c0a16"); g.strokeStyle = "rgba(255,255,255,.055)"; g.lineWidth = 0.5; for (c = 1; c < 10; c++) { g.beginPath(); g.moveTo(X + c * S, Y); g.lineTo(X + c * S, Y + H); g.stroke(); }
    if (on && !hide) {
      var bg = V.bg && V.bg.length === 1792 ? V.bg : null; for (r = T; r < F; r++) for (c = 0; c < 10; c++) { var v = f[r * 32 + 11 + c]; if (v && v !== 255) { var o = (r * 32 + 11 + c) * 2, w = bg ? bg[o] | bg[o + 1] << 8 : 0; cell(w, X + c * S, Y + (r - T) * S, S, undefined, "#8890a0"); } }
      if (now) { var ro = V.rot >> 1 & 3, y = row(V), cc = col(V); g.save(); g.beginPath(); g.rect(X, Y, 80, H); g.clip(); if (valid(f, V.cur, ro, y, cc)) { var d = drop(f, V.cur, ro, y, cc); out = outlook(V, f, y + d, cc, ro); out.rows.forEach(function (q) { g.fillStyle = "rgba(255,240,150," + (0.2 + 0.25 * K.pulse(14)) + ")"; g.fillRect(X, Y + (q - T) * S, 80, S); }); SHAPE[V.cur][ro].forEach(function (q) { g.strokeStyle = "#fff"; g.globalAlpha = 0.75; g.lineWidth = 0.9; g.strokeRect(X + (cc + q[1]) * S + 0.7, Y + (y + d + q[0] - T) * S + 0.7, S - 1.4, S - 1.4); g.globalAlpha = 1; }); } SHAPE[V.cur][ro].forEach(function (q, k) { cell(look(V, V.cur, V.att, k, ro), X + (cc + q[1]) * S, Y + (y + q[0] - T) * S, S, undefined, tint(V, V.cur, V.att)); }); g.restore(); }
      var few = false; lack(f).forEach(function (q) { if (q[1] < 3) { if (!few) { few = true; K.fitx("あと", X + 88, Y + (q[0] - T) * S - 10, 7.5, "#c8bce0", "left", 16, true); } var yy = Y + (q[0] - T) * S; K.fitx(String(q[1]), X + 91, yy - 0.8, 9, q[1] === 1 ? "#ffe070" : "#a89cc0", "left", 10, true); if (q[2] && spark(V)) { g.fillStyle = "#ff6838"; g.beginPath(); g.arc(X + 101, yy + 4, 2.2, 0, 6.3); g.fill(); } } });
    } else { K.fitx(on && hide ? "ポーズ中" : m && V.st >= 16 ? "おしまい" : V.demo & 32 ? "おてほんの えんぎ" : "1人用を えらんでね", 160, 70, 11, "#fff0c0", "center", 78, true); for (i = 0; i < 7; i++) piece(null, [i, 1], 134 + i % 2 * 52 * (i === 6 ? 0.5 : 1), 100 + (i >> 1) * 24, 7, 0.9); }
    // ホールド
    var ready = on && !used && !hide && V.mode !== 5; K.card(9, 12, 98, 84, { c: ready ? "#fff0b0" : "#3c3450", c2: ready ? "#c89030" : "#201830", line: ready ? INK : GOLD, lw: 1.6, r: 6, key: "h" + ready }); if (flash > 0) { flash--; g.fillStyle = "rgba(255,255,255," + flash / 14 + ")"; K.rr(g, 9, 12, 98, 84, 6); g.fill(); } K.fitx("ホールド", 58, 16, 13, ready ? INK : "#fff0c0", "center", 88, true); K.rr(g, 21, 34, 74, 42, 4); g.fillStyle = "rgba(12,8,24,.82)"; g.fill(); if (hold) piece(V, hold, 58, 55, 12, used ? 0.45 : 1); else K.fitx("から", 58, 48, 12, "#9088a8", "center", 60); K.fitx(V.mode === 5 && on ? "パズルでは つかえません" : ready ? "ここを タッチ！" : used ? "つぎまで まってね" : "ゲーム中に つかえます", 58, 80, 9, ready ? INK : "#c8bce0", "center", 90, true);
    // 数字
    panel(9, 106, 98, 98, ""); [["とくてん", on || sess ? score(V) : 0], [V.mode === 4 ? "ステージ" : "レベル", V.lv], [V.mode === 9 || V.mode === 2 ? "のこりの 列" : V.mode === 4 ? "のこりの てもち" : "けした 列", V.mode === 4 ? V.sc0 : V.ln], ["テトリス", sess ? sess.quad : 0], ["長い棒が 来ない", sess ? sess.dry : 0]].forEach(function (q, k) { if (V.mode === 4 && (k === 0 || k === 3)) { if (k === 0) q = ["おいた 数", sess ? sess.put : 0]; else q = ["ホールド", sess ? sess.holds : 0]; } var yy = 111 + k * 18.4; K.fitx(q[0], 15, yy + 2, 9, "#c8bce0", "left", 52, true); K.fitx(String(q[1]), 101, yy, 12.5, k === 4 && q[1] > 12 ? "#ff9070" : "#fff4d0", "right", 40, true); });
    // 先の並び
    var L = on && !hide ? nexts(V) : [], ph = magic(V) || !(save.look && L.length > 1) ? magic(V) ? 114 : 54 : 114; panel(226, 14, 84, ph, "つぎ"); if (L.length > 1) { piece(V, L[0], 268, 36, 11); g.fillStyle = "rgba(232,192,96,.4)"; g.fillRect(234, 56, 68, 0.8); L.slice(1).forEach(function (t, k) { if (magic(V)) piece(V, t, 268, 74 + k * 32, 9); else { piece(V, t, 248 + k % 2 * 40, 72 + (k >> 1) * 24 - (k === 4 ? 0 : 0), 7.4); } }); } else if (L.length) piece(V, L[0], 268, 41, 12);
    // 見通し
    var oy = 14 + ph + 12, oh = 172 - oy; if (oh > 26) { panel(226, oy, 84, oh, "いま おとすと"); var t1 = out ? out.n ? out.n + "列 そろう！" : "そろわない" : "—"; K.fitx(t1, 268, oy + 11, out && out.n ? 13 : 11, out && out.n ? "#ffe070" : "#a89cc0", "center", 76, true); if (spark(V) && out && out.n) K.fitx(out.b ? "ばくだん " + out.b + "つ 点火" : "ばくだん なし", 268, oy + 29, 9.5, out.b ? "#ff9060" : "#a89cc0", "center", 76, true); else if (oh > 60 && on) { var hl = tops(f); K.fitx("高さ " + hl[0], 268, oy + 32, 10, "#c8bce0", "center", 76); K.fitx("すきま " + hl[1], 268, oy + 47, 10, "#c8bce0", "center", 76); } }
    K.btn("look", 226, 180, 84, 24, magic(V) ? "3つ先まで 見えます" : V.mode === 5 && on ? "じゅんばん どおり" : save.look ? "さきよみ：入" : "さきよみ：切", save.look && !magic(V) && !(V.mode === 5 && on), { c: "#4c3c68", c2: "#2c2040", on: "#fff0b0", on2: "#c89030", ink: "#fff0c0", inkOn: INK, line: GOLD, z: 10 });
    if (msgT > 0) { K.rr(g, 62, 92, 196, 28, 6); g.fillStyle = "#fff0b0"; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke(); K.fitx(msg, 160, 99.5, 12.5, "#8c1808", "center", 186, true); }
    DS.hit("hold", 0, 0, 222, 212);
  }
  function tops(f) { var F = floor(f), hi = 0, gap = 0; for (var c = 0; c < 10; c++) { var open = false; for (var r = 0; r < F; r++) { var v = f[r * 32 + 11 + c]; if (v) { if (!open) hi = Math.max(hi, F - r); open = true; } else if (open) gap++; } } return [hi, gap]; }

  // ---- 2．きろく ----
  function drawRec(V) {
    back(md(V)); var g = DS.g; panel(10, 14, 300, 118, "さいこう点"); ORDER.forEach(function (k, i) { var m = MODE[k], x = 16 + (i & 1) * 146, y = 22 + (i >> 1) * 36, now = md(V) === m; K.rr(g, x, y, 142, 32, 4); g.fillStyle = K.grad(g, 0, y, 0, y + 32, [m[2], m[3]]); g.fill(); g.strokeStyle = now ? "#ffe070" : "rgba(232,192,96,.35)"; g.lineWidth = now ? 1.6 : 0.8; g.stroke(); K.fitx(m[1], x + 6, y + 3, 9.5, "#f0e0c0", "left", 130, true); K.fitx(k === 5 ? "" : save.best[m[0]] ? k === 4 ? "ステージ " + save.best[m[0]] : String(save.best[m[0]]) : "—", x + 136, y + 14, 14, "#ffe8a0", "right", 70, true); K.fitx((save.plays[m[0]] || 0) + "回" + (k > 3 && k < 6 ? "" : "　" + (save.lines[m[0]] || 0) + "列"), x + 6, y + 18, 9, "#b8acd0", "left", 60); });
    panel(10, 144, 188, 62, "さいきん"); if (!save.hist.length) K.fitx("まだ ありません", 104, 168, 11, "#a89cc0", "center", 150); save.hist.slice(0, 3).forEach(function (h, i) { var y = 152 + i * 17, m = ORDER.map(function (q) { return MODE[q]; }).filter(function (q) { return q[0] === h[0]; })[0]; K.fitx(m ? m[1] : "", 16, y, 10, "#c8bce0", "left", 92); K.fitx(h[0] === "sp" ? "" : String(h[1]), 156, y - 1, 12, "#fff4d0", "right", 46, true); K.fitx(h[2] + "列", 192, y, 10, "#c8bce0", "right", 32); });
    panel(208, 144, 102, 62, "これまで"); [["テトリス", save.quad], ["ホールド", save.holds]].forEach(function (q, i) { K.fitx(q[0], 214, 157 + i * 22, 10.5, "#c8bce0", "left", 50, true); K.fitx(q[1] + " 回", 304, 155 + i * 22, 13, "#fff4d0", "right", 44, true); });
  }
  DS.dbg = function () { var V = DS.V; return { hold: hold, used: used, pend: !!pend, queue: queue, sess: sess, next: field(V) ? nexts(V) : null, art: !!art, still: still, n: field(V) ? count(V.field) : -1, vy: vy }; };
  DS.start({
    assets: {}, font: { rows: [], daku: "none" }, init: function (V) { "mode demo st pos cur rot att tick sub cnt n0 a0 n1 a1 n2 a2 n3 a3 lv ln sc0 sc2 hi".split(" ").forEach(function (k) { if (!(k in V)) V[k] = 0; }); }, update: update, closed: function () { finish(); persist(); },
    draw: function (g, V) { if (msgT > 0) msgT--; [drawPlay, drawRec][tab](V); K.tabs(TABS, tab, { bg: INK, on: "#fff0b0", on2: "#c89030", off: "#4c3c68", off2: "#2c2040", inkOn: INK, inkOff: "#fff0c0", line: INK, z: 12.5 }); },
    tap: function (id) { var V = DS.V; if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "hold") tryHold(V); else if (id === "look") { if (magic(V) || V.mode === 5 && md(V)) return say("この遊び方では つかいません"); save.look = !save.look; persist(); queue = []; DS.buzz(15); say(save.look ? "つぎの ブロックから 6つ先まで" : "ゲームの ならびのまま"); if (save.look) while (queue.length < 5) queue.push(gen(V)); } }
  });
})();
