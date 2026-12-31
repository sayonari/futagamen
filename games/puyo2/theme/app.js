/* すーぱーぷよぷよ通リミックス 2画面目：ぷよの絵は，遊んでいるゲームの VRAM から写す
 *  あそぶ … いま落とすと何れんさになるか，どのぷよが何番目に消えるか，ホールド，先の並び，相手の盤面と「ねらい」，れんさ さがし（押した時だけ）
 *  けいこ … 自由にぷよを置いて れんさを ためす帳面．いまの盤面を写して「もし，ここに置いたら」も試せる
 *  きろく … いちばん長い れんさ，れんさの数，勝ち負け
 * 色の番号：0 赤 1 黄 2 緑 3 紫 4 青 6 おじゃま．盤面は 12 段×6 列，1 マス 2 バイト（下の 4 ビット＝つながり，その上の 3 ビット＝色） */
(function () {
  "use strict";
  var K = window.DK, TABS = ["あそぶ", "けいこ", "きろく"], tab = +(DS.q.get("tab") || 0), INK = "#2a0c10", RGB = ["#f03848", "#f8c820", "#38c048", "#b050e0", "#3878f0", "#888", "#d8d8e0"], DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  var save = Object.assign({ look: false, best: 0, chains: [0, 0, 0, 0, 0, 0], win: 0, lose: 0, all: 0, holds: 0, fast: 0, note: null, cur: 0 }, DS.load("puyo2_ds", {}));
  function persist() { DS.save("puyo2_ds", save); }
  var hold = null, used = false, msg = "", msgT = 0, flash = 0, art = null, tiles = {}, asking = false, age = 0, pair = null, lastPair = null, vy = [0, 0], sess = null, find = null, memo = {}, idx = -1, pop = { n: 0, t: 0 };
  function say(s) { msg = s; msgT = 36; }

  // ---- 盤面 ----
  function board(b) { if (!b || b.length < 144) return null; var o = [], i; for (i = 0; i < 72; i++) { var v = b[i * 2] | b[i * 2 + 1] << 8; var c = v >> 4 & 7; o.push(v & 0xFF && c !== 5 && c !== 7 ? c : -1); } return o; }
  function battle(V) { return V.scene === 0x208 && V.men === 2 && board(V.f1) && board(V.f2); }
  function links(f, i) { var c = f[i], x = i % 6, l = 0; if (c < 0 || c > 4) return 0; if (i < 66 && f[i + 6] === c) l |= 1; if (i > 5 && f[i - 6] === c) l |= 2; if (x < 5 && f[i + 1] === c) l |= 4; if (x > 0 && f[i - 1] === c) l |= 8; return l; }
  function groups(f) { var seen = [], out = [], i; for (i = 0; i < 72; i++) { var c = f[i]; if (c < 0 || c > 4 || seen[i]) continue; var st = [i], g = []; seen[i] = 1; while (st.length) { var p = st.pop(), x = p % 6; g.push(p); [[p - 6, p > 5], [p + 6, p < 66], [p - 1, x > 0], [p + 1, x < 5]].forEach(function (q) { if (q[1] && !seen[q[0]] && f[q[0]] === c) { seen[q[0]] = 1; st.push(q[0]); } }); } if (g.length > 3) out.push(g); } return out; }
  function fall(f, tag) { for (var x = 0; x < 6; x++) { var w = 11; for (var y = 11; y >= 0; y--) { var a = y * 6 + x; if (f[a] >= 0) { var b = w * 6 + x; if (a !== b) { f[b] = f[a]; f[a] = -1; if (tag) { tag[b] = tag[a]; tag[a] = -1; } } w--; } } } }
  // 4 つ以上つながったら消える．となりの おじゃまも消える．step[もとの場所]＝何れんさ目に消えるか
  function simulate(f0) {
    var f = f0.slice(), tag = f.map(function (_, i) { return i; }), step = {}, n = 0, cnt = 0, k; fall(f, tag); for (;;) { var g = groups(f); if (!g.length) break; n++; g.forEach(function (q) { q.forEach(function (p) { if (f[p] >= 0) { step[tag[p]] = n; f[p] = -1; cnt++; } var x = p % 6; [[p - 6, p > 5], [p + 6, p < 66], [p - 1, x > 0], [p + 1, x < 5]].forEach(function (e) { if (e[1] && f[e[0]] === 6) { step[tag[e[0]]] = n; f[e[0]] = -1; } }); }); }); fall(f, tag); } for (k = 0; k < 72; k++) if (f[k] >= 0) return { n: n, cnt: cnt, step: step, f: f, all: false }; return { n: n, cnt: cnt, step: step, f: f, all: n > 0 };
  }
  // 組ぷよを (列, 向き) で落とした盤面．入らなければ null．向き：0 上 1 右 2 下 3 左（軸のぷよから見た もう片方）
  function put(f, a, b, col, rot) { var c2 = col + DX[rot], g = f.slice(), o = []; if (col < 0 || col > 5 || c2 < 0 || c2 > 5) return null; (rot === 2 ? [[c2, b], [col, a]] : [[col, a], [c2, b]]).forEach(function (q) { for (var y = 11; y >= 0; y--) if (g[y * 6 + q[0]] < 0) { g[y * 6 + q[0]] = q[1]; o.push(y * 6 + q[0]); return; } }); return o.length === 2 ? { f: g, at: o } : null; }
  function bestOf(f, a, b) { var best = null; for (var r = 0; r < (a === b ? 2 : 4); r++) for (var c = 0; c < 6; c++) { var p = put(f, a, b, c, r); if (!p) continue; var s = simulate(p.f); if (!best || s.n > best.n || s.n === best.n && s.cnt > best.cnt) best = { n: s.n, cnt: s.cnt, c: c, r: r, at: p.at }; } return best; }

  // ---- 落ちている組ぷよ ----  人物の表 $0700〜（$40 ずつ）：＋0 $80F1，＋2 手順（$90D7 軸，$953B もう片方），＋8 色，＋$0C 横，＋$10 縦，＋$1A 列，＋$29 向き
  function w16(o, i) { return o[i] | o[i + 1] << 8; }
  function falling(V) {
    var o = V.ob, a = null, b = null, i; if (!o || o.length < 2048) return null; for (i = 0; i < 2048; i += 64) if (w16(o, i) === 0x80F1 && w16(o, i + 2) === 0x90D7 && w16(o, i + 0xC) < 0x178 && w16(o, i + 0xC) >= 0 && (o[i + 0xC] < 118)) { a = i; break; } if (a === null) return null;
    var x = o[a + 0xC], y = w16(o, a + 0x10); for (i = 0; i < 2048; i += 64) if (w16(o, i) === 0x80F1 && w16(o, i + 2) === 0x953B && Math.abs(o[i + 0xC] - x) < 18 && Math.abs(w16(o, i + 0x10) - y) < 34) { b = i; break; } if (b === null) return null; if (o[a + 8] > 4 || o[b + 8] > 4) return null;
    return { a: a, b: b, ca: o[a + 8], cb: o[b + 8], col: o[a + 0x1A], rot: o[a + 0x29] & 3, y: (y - 271) / 16, sx: (o[b + 0xC] - 16) / 16, sy: (w16(o, b + 0x10) - 271) / 16, x: (x - 16) / 16 };
  }
  function gap(f, p) { var m = 99; [[Math.round(p.x), p.y], [Math.round(p.sx), p.sy]].forEach(function (q) { if (q[0] < 0 || q[0] > 5) return; for (var y = 0; y < 12; y++) if (f[y * 6 + q[0]] >= 0) break; m = Math.min(m, y - 1 - q[1]); }); return m; }      // 着地まで あと何マスか
  function qAt(V, i) { var q = V.q; return q && q.length === 256 ? [q[i & 255], q[i + 1 & 255]] : null; }

  // ---- ホールド ----  色だけを入れ替えるので，場所と向きはそのまま．はじめから 1 組はいっている
  function tryHold(V) {
    if (!battle(V) || V.kind !== 0) return say("ひとりで ぷよぷよの 対戦中に つかえます"); if (V.end) return; if (used) return say("つぎの ぷよまで まってね"); var p = falling(V), f = board(V.f1); if (!p || !hold) return say("いまは できません");
    if (gap(f, p) <= Math.max(vy[0], vy[1]) * 3 + 0.5) return say("ちゃくち寸前は できません"); var was = [p.ca, p.cb]; DS.writes([[0x7E0700 + p.a + 8, hold[0]], [0x7E0700 + p.b + 8, hold[1]]]); hold = was; used = true; find = null; flash = 10; save.holds++; DS.buzz(20);
  }
  function fresh(V) { var set = {}, i; for (i = 0; i < 256; i++) if (V.q[i] < 5) set[V.q[i]] = 1; var c = Object.keys(set).map(Number); if (!c.length) c = [0, 1, 2, 4]; return [c[Math.random() * c.length | 0], c[Math.random() * c.length | 0]]; }

  // ---- 値が届くたび ----
  function readArt() { if (asking) return; asking = true; VR.many([[VR.VRAM + 0x6000, 0x4000], [VR.PAL, 256], [VR.REG, 0x50]], function (a) { asking = false; if (!a || (a[2][0] & 143) !== 15 || (a[2][11] & 15) !== 1 || DS.V.scene !== 0x208) return; art = { v: a[0], pal: VR.rgb(a[1]) }; tiles = {}; }); }
  function chainDone(V, cells) { var n = sess.n; sess.n = 0; if (!n || V.kind !== 0) return; save.chains[Math.min(n, 6) - 1]++; if (n > save.best) { save.best = n; say("さいこう きろく！ " + n + " れんさ"); } if (!cells) save.all++; persist(); }
  function update(V, first) {
    age++; if (first) { sess = null; hold = null; idx = -1; find = null; } var on = battle(V); if (!on) { if (sess && !sess.done && V.scene !== 0x208) sess = null; pair = null; if (V.scene !== 0x208) { hold = null; find = null; } return; }
    if (!art && age % 5 === 0 || age % 60 === 0) readArt(); if (V.end && sess && !sess.done) { sess.done = true; chainDone(V, 1); if (V.kind === 0 && sess.put > 0) { if (V.loser === 2) { save.win++; var s = Math.round((Date.now() - sess.t) / 1000); if (!save.fast || s < save.fast) save.fast = s; } else if (V.loser === 1) save.lose++; persist(); } } if (V.end) { pair = null; return; }
    if (!sess || sess.done || V.i1 < sess.i && !(sess.i > 120 && V.i1 < 8)) { sess = { t: Date.now(), put: 0, i: V.i1, n: 0, done: false }; idx = V.i1; hold = V.kind === 0 ? fresh(V) : null; used = false; }
    var f1 = board(V.f1), cells = f1.filter(function (c) { return c >= 0; }).length;      // ぷよが減った回数＝れんさの数（1 回ごとに 1 秒ほど空く）
    if (sess.cells !== undefined && cells < sess.cells) { if (age - (sess.dec || -99) > 3) { sess.n++; pop = { n: sess.n, t: 24 }; } sess.dec = age; } sess.cells = cells;
    if (V.i1 !== idx) { idx = V.i1; sess.i = V.i1; sess.put++; used = false; find = null; chainDone(V, cells); }
    pair = falling(V); vy[1] = vy[0]; vy[0] = pair && lastPair ? Math.max(0, pair.y - lastPair.y) : 0; lastPair = pair;
  }

  // ---- 絵 ----
  var BASE = [0x200, 0x260, 0x2C0, 0x320, 0x380, 0, 0x3E0];
  function puyo(c, l, x, y, s, a) {      // 本物の絵（16×16）．c 色，l つながり
    var g = DS.g, k = c * 16 + l, t = tiles[k]; if (t === undefined && art && c !== 5) { var p = VR.pic(16, 16), n = BASE[c] + (l & 7) * 2 + (l & 8 ? 32 : 0), pal = [1, 1, 3, 2, 2, 2, 2][c]; [0, 1, 16, 17].forEach(function (d, i) { VR.sfc(p, art.v, -0x4000, n + d | pal << 10, 4, art.pal, (i & 1) * 8, (i >> 1) * 8); }); t = tiles[k] = p.px.some(function (q) { return q; }) ? p.done() : null; }
    if (a !== undefined) g.globalAlpha = a; g.imageSmoothingEnabled = false; if (t) g.drawImage(t, x, y, s, s); else { g.fillStyle = RGB[c]; g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.44, 0, 6.3); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(x + s * 0.35, y + s * 0.42, s * 0.12, 0, 6.3); g.arc(x + s * 0.65, y + s * 0.42, s * 0.12, 0, 6.3); g.fill(); g.fillStyle = "#000"; g.fillRect(x + s * 0.33, y + s * 0.4, s * 0.07, s * 0.1); g.fillRect(x + s * 0.61, y + s * 0.4, s * 0.07, s * 0.1); } g.globalAlpha = 1;
  }
  function duo(p, cx, cy, s, a) { if (!p) return; puyo(p[1], 0, cx - s / 2, cy - s, s, a); puyo(p[0], 0, cx - s / 2, cy, s, a); }
  function back() {      // 魔導の塔：赤いれんがと，金の縁
    K.put("bk", 0, 0, 320, 240, function (g, w, h) { K.paint.stone(g, w, h, { seed: 4, c: "#7c2430", gap: "#3c0c14", bw: 32, bh: 16 }); g.fillStyle = K.rad(g, 160, 100, 20, 210, ["rgba(255,170,80,.28)", "rgba(30,0,20,.45)"]); g.fillRect(0, 0, w, h); [0, 213].forEach(function (y) { g.fillStyle = K.grad(g, 0, y, 0, y + 4, ["#ffe890", "#b07018"]); g.fillRect(0, y - 1, w, 2.4); }); });
  }
  function panel(x, y, w, h, s) { K.card(x, y, w, h, { c: "#fff4dc", c2: "#f0d8ac", line: "#a86818", lw: 1.6, r: 6, key: "p" }); if (s) { var g = DS.g, z = K.fitw(s, 9.5) + 12; K.rr(g, x + 6, y - 5, Math.min(w - 12, z), 12, 6); g.fillStyle = "#c82840"; g.fill(); g.strokeStyle = "#fff0b0"; g.lineWidth = 0.8; g.stroke(); K.fitx(s, x + 12, y - 4, 9.5, "#fff", "left", w - 24, true); } }
  function well(x, y, s, r) { var g = DS.g; K.rr(g, x - 4, y - 4, s * 6 + 8, s * 12 + 8, r || 5); g.fillStyle = K.grad(g, x, y, x + s * 6, y + s * 12, ["#ffe890", "#b87818", "#ffd870", "#8c5008"]); g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke(); DS.rect(x - 1, y - 1, s * 6 + 2, s * 12 + 2, "#1c0a18"); g.strokeStyle = "rgba(255,255,255,.06)"; g.lineWidth = 0.6; for (var i = 1; i < 6; i++) { g.beginPath(); g.moveTo(x + i * s, y); g.lineTo(x + i * s, y + 12 * s); g.stroke(); } g.fillStyle = "rgba(255,60,60,.13)"; g.fillRect(x + 2 * s, y, s, s); }
  function field(f, x, y, s, step) { for (var i = 0; i < 72; i++) if (f[i] >= 0) puyo(f[i], links(f, i), x + (i % 6) * s, y + (i / 6 | 0) * s, s); if (step) Object.keys(step).forEach(function (k) { num(step[k], x + (k % 6 + 0.5) * s, y + ((k / 6 | 0) + 0.5) * s, s); }); }
  function num(n, x, y, s) { var g = DS.g, c = ["#ffffff", "#ffe040", "#80f0ff", "#ffb0f0", "#b0ff90", "#ffa060"][(n - 1) % 6]; x += s * 0.2; y += s * 0.2; g.fillStyle = "rgba(20,4,16,.8)"; g.beginPath(); g.arc(x, y, s * 0.29, 0, 6.3); g.fill(); g.font = "900 " + s * 0.44 + "px 'Arial Black',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = c; g.fillText(n, x, y + s * 0.03); g.textAlign = "left"; }
  function chainText(n, x, y, z, c) { K.txt(n + " れんさ", x, y, z, c || "#e02840", "center", "#fff", 3); }

  // ---- 1．あそぶ ----
  function calc(key, fn) { if (memo[key] && memo[key].k === fn.k) return memo[key].v; var v = fn(); memo[key] = { k: fn.k, v: v }; return v; }
  function drawPlay(V) {
    back(); var g = DS.g, on = battle(V), f = on ? board(V.f1) : null, S = 16, X = 12, Y = 12, i, out = null; well(X, Y, S);
    if (on) {
      if (pair && !V.end) { var kk = pair.ca + "," + pair.cb + "," + pair.col + "," + pair.rot + "," + f.join(""), fn = function () { var p = put(f, pair.ca, pair.cb, pair.col, pair.rot); return p ? { at: p.at, s: simulate(p.f) } : null; }; fn.k = kk; out = calc("me", fn); }
      field(f, X, Y, S); if (out) { out.at.forEach(function (q, j) { g.globalAlpha = 0.42 + 0.2 * K.pulse(16); var c = pair.rot === 2 ? [pair.cb, pair.ca][j] : [pair.ca, pair.cb][j]; puyo(c, 0, X + (q % 6) * S, Y + (q / 6 | 0) * S, S, 0.5); g.strokeStyle = "#fff"; g.lineWidth = 1; g.beginPath(); g.arc(X + (q % 6 + 0.5) * S, Y + ((q / 6 | 0) + 0.5) * S, S * 0.45, 0, 6.3); g.stroke(); }); if (out.s.n) Object.keys(out.s.step).forEach(function (k) { num(out.s.step[k], X + (k % 6 + 0.5) * S, Y + ((k / 6 | 0) + 0.5) * S, S); }); }
      if (pair) { g.save(); g.beginPath(); g.rect(X, Y - 1, S * 6, S * 12 + 2); g.clip(); puyo(pair.ca, 0, X + pair.x * S, Y + pair.y * S, S); puyo(pair.cb, 0, X + pair.sx * S, Y + pair.sy * S, S); g.restore(); }
      if (find && find.b && pair) { find.b.at.forEach(function (q, j) { var c = find.b.r === 2 ? [find.p[1], find.p[0]][j] : find.p[j], x = X + (q % 6 + 0.5) * S, y = Y + ((q / 6 | 0) + 0.5) * S, z = S * (0.5 + 0.1 * K.pulse(12)); g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.arc(x, y, z, 0, 6.3); g.stroke(); g.strokeStyle = RGB[c]; g.lineWidth = 1.8; g.stroke(); }); }
    } else { for (i = 0; i < 5; i++) puyo(i === 2 ? 2 : i, 0, X + 8 + (i % 3) * 28 + (i > 2 ? 14 : 0), Y + 70 + (i / 3 | 0) * 30 + Math.sin(DS.tick / 7 + i) * 3, 24); K.fitx(V.scene === 0x208 && V.men > 2 ? "3人・4人用は うつせません" : "たいせんが はじまると うつります", X + 48, Y + 140, 9.5, "#ffe8c0", "center", 90, true); }
    // ホールド
    var one = on && V.kind === 0, ready = one && !used && !V.end && hold; K.card(118, 12, 62, 74, { c: ready ? "#fff8d0" : "#d8c0a8", c2: ready ? "#ffc840" : "#a88870", line: INK, lw: 1.8, r: 8, key: "h" + !!ready }); if (flash > 0) { flash--; g.fillStyle = "rgba(255,255,255," + flash / 14 + ")"; K.rr(g, 118, 12, 62, 74, 8); g.fill(); } K.fitx("ホールド", 149, 15, 11, INK, "center", 56, true); K.rr(g, 131, 30, 36, 42, 5); g.fillStyle = "#1c0a18"; g.fill(); if (hold && one) duo(hold, 149, 51, 18, used ? 0.4 : 1); K.fitx(ready ? "タッチで こうかん" : used && one ? "つぎまで まってね" : on && V.end ? "おつかれさま！" : on && V.kind === 4 ? "おてほん" : "ひとり用だけ", 149, 74, 8, INK, "center", 56, true);
    // 先の並び
    panel(118, 98, 62, 108, "つぎ"); if (on) for (i = 1; i <= (save.look ? 6 : 2); i++) { var q = qAt(V, V.i1 * 2 - 2 + i * 2); if (save.look) duo(q, 133 + (i - 1) % 2 * 32, 124 + ((i - 1) >> 1) * 32, 14); else duo(q, i === 1 ? 149 : 149, i === 1 ? 129 : 175, i === 1 ? 20 : 16); if (save.look) K.fitx(String(i), 120.5 + (i - 1) % 2 * 32, 109 + ((i - 1) >> 1) * 32, 7.5, "#a86818", "left", 8, true); }
    // 見通し
    panel(188, 14, 122, 44, "ここに おくと"); if (pop.t > 0) { pop.t--; chainText(pop.n, 249, 24 - Math.sin(pop.t / 4) * 2, 20); } else if (out && out.s.n) { chainText(out.s.n, 240, 25, 19); K.fitx(out.s.all ? "ぜんけし！" : out.s.cnt + "こ", 302, 40, 9.5, out.s.all ? "#c82840" : "#7c4818", "right", 40, true); } else K.fitx(out ? "きえません" : "—", 249, 29, 13, "#b09070", "center", 110, true);
    // 相手
    panel(188, 72, 122, 98, "あいて"); var ox = 194, oy = 82, s2 = 6.9; well(ox + 2, oy, s2, 3); if (on) { var f2 = board(V.f2); field(f2, ox + 2, oy, s2); var q2 = qAt(V, V.i2 * 2 - 2), kf = function () { return bestOf(f2, q2[0], q2[1]); }; kf.k = q2 + ":" + f2.join(""); var th = q2 && q2[0] < 5 && q2[1] < 5 ? calc("he", kf) : null, hi = 0; for (i = 0; i < 6; i++) for (var y = 0; y < 12; y++) if (f2[y * 6 + i] >= 0) { hi = Math.max(hi, 12 - y); break; } K.fitx("いまの ぷよで", 246, 82, 9.5, "#7c4818", "left", 60); if (th && th.n) chainText(th.n, 277, 95, 14, th.n > 2 ? "#e02840" : "#c86818"); else K.fitx("れんさ なし", 246, 97, 11, "#a08060", "left", 60, true); K.fitx("高さ " + hi, 246, 118, 10, "#7c4818", "left", 60); if (th && th.n > 2) K.fitx("おおきいのが きそう！", 246, 134, 9, "#c82840", "left", 60, true); else if (hi > 9) K.fitx("もう すこし！", 246, 134, 9.5, "#2880c8", "left", 60, true); }
    K.btn("find", 188, 178, 60, 28, "れんさ さがし", !!find, { c: "#c82840", c2: "#80102a", on: "#fff0a0", on2: "#f0b020", ink: "#fff", inkOn: INK, line: "#ffe890", z: 9.5 }); K.btn("look", 252, 178, 58, 28, save.look ? "さきよみ：入" : "さきよみ：切", save.look, { c: "#7c4818", c2: "#4c2808", on: "#fff0a0", on2: "#f0b020", ink: "#ffe8c0", inkOn: INK, line: "#ffe890", z: 9.5 });
    if (find && msgT <= 0) { K.rr(g, 118, 60, 72, 26, 6); }
    if (msgT > 0) { K.rr(g, 50, 90, 220, 28, 14); g.fillStyle = "#fffdf0"; g.fill(); g.strokeStyle = "#c82840"; g.lineWidth = 2; g.stroke(); K.fitx(msg, 160, 97.5, 12.5, "#a01830", "center", 204, true); }
    DS.hit("hold", 0, 0, 186, 90);
  }
  // 押した時だけ：いまの組ぷよと つぎの組ぷよの 2 手で，いちばん長い れんさになる置き方をさがす
  function search(V) {
    if (find) { find = null; return; } var f = battle(V) && board(V.f1); if (!f || !pair) return say("ぷよが おちている時に おしてね"); var a = pair.ca, b = pair.cb, nx = qAt(V, V.i1 * 2), one = bestOf(f, a, b), best = null, r, c; if (nx && nx[0] < 5 && nx[1] < 5) for (r = 0; r < (a === b ? 2 : 4); r++) for (c = 0; c < 6; c++) { var p = put(f, a, b, c, r); if (!p) continue; var s = simulate(p.f), n2 = s.n ? null : bestOf(p.f, nx[0], nx[1]); if (p.f[2] >= 0) continue; if (n2 && (!best || n2.n > best.n)) best = { n: n2.n, c: c, r: r, at: p.at }; }
    if (one && one.n && (!best || one.n >= best.n)) { find = { b: one, p: [a, b] }; say("まるの所で " + one.n + " れんさ！"); } else if (best && best.n) { find = { b: best, p: [a, b] }; say("まるの所に おくと，つぎで " + best.n + " れんさ"); } else say("2手さきまで れんさは ありません");
  }

  // ---- 2．けいこ ----
  var sim = null, SAMPLE = {67: 0, 61: 0, 55: 0, 49: 1, 68: 1, 62: 1, 56: 1, 50: 2, 69: 2, 63: 2, 57: 2, 51: 4, 70: 4, 64: 4, 58: 4};      // 左はしに赤を1つ置くと 4 れんさ
  function note() { if (!save.note || save.note.length !== 72) save.note = blank(); return save.note; }
  function blank() { var o = []; for (var i = 0; i < 72; i++) o.push(-1); return o; }
  function sample() { var f = blank(); Object.keys(SAMPLE).forEach(function (i) { f[i] = SAMPLE[i]; }); save.note = f; save.cur = 0; sim = null; persist(); say("赤を 左はしに おいて みよう"); }
  function start() { var f = note().slice(); fall(f); save.note = f.slice(); if (!groups(f).length) { say("4つ つながった ぷよが ありません"); persist(); return; } sim = { f: f, n: 0, t: 0, ph: 0, g: null, keep: f.slice() }; }
  function stepSim() { if (!sim) return; sim.t++; if (sim.ph === 0 && sim.t > 5) { var g = groups(sim.f); if (!g.length) { sim.end = true; if (sim.t > 60) { save.note = sim.keep; sim = null; } return; } sim.g = g; sim.n++; sim.ph = 1; sim.t = 0; } else if (sim.ph === 1 && sim.t > 12) { sim.g.forEach(function (q) { q.forEach(function (p) { sim.f[p] = -1; var x = p % 6; [[p - 6, p > 5], [p + 6, p < 66], [p - 1, x > 0], [p + 1, x < 5]].forEach(function (e) { if (e[1] && sim.f[e[0]] === 6) sim.f[e[0]] = -1; }); }); }); sim.g = null; fall(sim.f); sim.ph = 0; sim.t = 0; } }
  function drawNote(V) {
    back(); stepSim(); var g = DS.g, S = 16, X = 14, Y = 12, f = sim ? sim.f : note(), i, res = sim ? null : simulate(f); well(X, Y, S); field(f, X, Y, S, res && res.n ? res.step : null); if (sim && sim.g) sim.g.forEach(function (q) { q.forEach(function (p) { g.fillStyle = "rgba(255,255,255," + (0.35 + 0.5 * K.pulse(4)) + ")"; g.beginPath(); g.arc(X + (p % 6 + 0.5) * S, Y + ((p / 6 | 0) + 0.5) * S, S * 0.46, 0, 6.3); g.fill(); }); }); for (i = 0; i < 72; i++) DS.hit("c" + i, X + (i % 6) * S, Y + (i / 6 | 0) * S, S, S);
    panel(124, 14, 186, 46, "れんさの けいこ帳"); if (sim) chainText(sim.n || 1, 217, 26, 21); else if (res.n) { chainText(res.n, 190, 27, 19); K.fitx(res.cnt + "こ きえる", 302, 40, 10, "#7c4818", "right", 60, true); } else K.fitx("マスを さわって ぷよを おこう", 217, 31, 12, "#7c4818", "center", 172, true);
    panel(124, 74, 186, 38, "えのぐ"); [0, 1, 2, 3, 4, 6, -1].forEach(function (c, k) { var x = 131 + k * 25, on = save.cur === c; if (on) { K.rr(g, x - 2, 81, 25, 26, 5); g.fillStyle = "#f0a020"; g.fill(); } if (c >= 0) puyo(c, 0, x, 83.5, 21); else { g.strokeStyle = "#a08060"; g.lineWidth = 1.4; g.setLineDash([3, 2]); g.beginPath(); g.arc(x + 10.5, 94, 8, 0, 6.3); g.stroke(); g.setLineDash([]); K.fitx("けす", x + 10.5, 89.5, 8, "#7c4818", "center", 18, true); } DS.hit("p" + c, x - 2, 76, 25, 34); });
    K.btn("go", 124, 122, 90, 34, sim ? "とめる" : "れんさ かいし", true, { on: "#fff0a0", on2: "#f0b020", inkOn: INK, line: INK, z: 13 }); K.btn("copy", 220, 122, 90, 34, "いまの 盤面を 写す", false, { c: "#2880c8", c2: "#104878", ink: "#fff", line: "#ffe890", z: 10.5 }); K.btn("eg", 124, 164, 90, 26, "お手本：かいだん", false, { c: "#7c4818", c2: "#4c2808", ink: "#ffe8c0", line: "#ffe890", z: 10.5 }); K.btn("clr", 220, 164, 90, 26, "ぜんぶ けす", false, { c: "#7c4818", c2: "#4c2808", ink: "#ffe8c0", line: "#ffe890", z: 10.5 }); K.fitx("ゲームの 盤面は かわりません", 217, 196, 9.5, "#ffe8c0", "center", 180);
    if (msgT > 0) { K.rr(g, 124, 66, 186, 26, 13); g.fillStyle = "#fffdf0"; g.fill(); g.strokeStyle = "#c82840"; g.lineWidth = 2; g.stroke(); K.fitx(msg, 217, 73, 11.5, "#a01830", "center", 172, true); }
  }

  // ---- 3．きろく ----
  function drawRec(V) {
    back(); var g = DS.g, mx = Math.max.apply(null, save.chains.concat([1])), i; panel(10, 16, 132, 76, "さいこう"); if (save.best) chainText(save.best, 76, 38, 27); else K.fitx("まだ ありません", 76, 46, 13, "#a08060", "center", 110, true); panel(10, 106, 132, 98, "たいせん"); [["かち", save.win, "#c82840"], ["まけ", save.lose, "#2868b0"], ["ぜんけし", save.all, "#7c4818"], ["さいそくの かち", save.fast ? save.fast + "びょう" : "—", "#7c4818"], ["ホールド", save.holds, "#7c4818"]].forEach(function (q, k) { K.fitx(q[0], 20, 115 + k * 17.4, 10.5, "#7c4818", "left", 66, true); K.fitx(String(q[1]), 132, 113 + k * 17.4, 13, q[2], "right", 50, true); });
    panel(152, 16, 158, 188, "れんさの かず"); for (i = 0; i < 6; i++) { var y = 30 + i * 28, n = save.chains[i], w = n / mx * 74; K.fitx(i === 5 ? "6～" : String(i + 1), 172, y + 3, 14, "#a01830", "center", 22, true); K.rr(g, 188, y + 2, 78, 16, 8); g.fillStyle = "rgba(124,72,24,.16)"; g.fill(); for (var x = 0; x + 8 <= Math.max(n ? 16 : 0, w); x += 14) puyo([0, 1, 2, 4, 3, 0][i], x === 0 ? w >= 28 ? 4 : 0 : x + 22 <= Math.max(16, w) ? 12 : 8, 188 + x, y + 1, 17); K.fitx(String(n), 304, y + 4, 12.5, "#7c4818", "right", 34, true); }
  }
  DS.dbg = function () { var V = DS.V, f = board(V.f1); return { on: !!battle(V), hold: hold, used: used, pair: pair, idx: idx, sess: sess, save: { best: save.best, chains: save.chains, win: save.win, lose: save.lose, all: save.all, holds: save.holds }, art: !!art, next: qAt(V, V.i1 * 2), out: memo.me && memo.me.v && memo.me.v.s.n, f: f && f.join(","), find: find && [find.b.n, find.b.c, find.b.r] }; };
  DS.start({
    assets: {}, font: { rows: [], daku: "none" }, init: function (V) { "scene men kind end loser i1 i2 score score2".split(" ").forEach(function (k) { if (!(k in V)) V[k] = 0; }); }, update: update, closed: persist,
    draw: function (g, V) { if (msgT > 0) msgT--; [drawPlay, drawNote, drawRec][tab](V); K.tabs(TABS, tab, { bg: INK, on: "#fff4dc", on2: "#f8c850", off: "#a02038", off2: "#601020", inkOn: INK, inkOff: "#ffe8c0", line: INK, z: 13 }); },
    tap: function (id) { var V = DS.V; if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); return; } if (id === "hold") return tryHold(V); if (id === "find") return search(V); if (id === "look") { save.look = !save.look; persist(); return; } if (id === "go") { if (sim) { save.note = sim.keep; sim = null; } else start(); return; } if (id === "copy") { var f = battle(V) && board(V.f1); if (!f) return say("たいせん中に つかえます"); save.note = f; sim = null; persist(); return; } if (id === "eg") return sample(); if (id === "clr") { save.note = blank(); sim = null; persist(); return; } if (id[0] === "p") { save.cur = +id.slice(1); persist(); return; } if (id[0] === "c" && !sim) { var i = +id.slice(1), n = note(); n[i] = n[i] === save.cur ? -1 : save.cur; persist(); } }
  });
})();
