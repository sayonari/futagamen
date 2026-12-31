/* ぷよぷよ（ゲームボーイ）2画面目：ぷよ・相手の顔は，遊んでいるゲームの VRAM から写し，色を付ける（森の丸太小屋の見た目）
 *  あそぶ       … いま落とすと何れんさか・おじゃまを何個送れるか，消える順，ホールド，つぎ（さきよみで 6 組），相手の盤面と ねらい，れんさ さがし（押した時だけ）
 *  つめれんさ   … 2 組で決まった数の れんさを起こす，自作の問題集（puzzles.js）．ゲームには何も書かない
 *  きろく       … いちばん長い れんさ，相手ごとの勝ち負け（顔は会った時に写す），とことん の点
 * 盤面は $C780 から 17 段×8 列（まわりは壁 $7F，見えるのは下の 12 段）．値＝色×16＋1＋つながり（1 上 2 右 4 下 8 左），$51 おじゃま */
(function () {
  "use strict";
  var K = window.DK, TABS = ["あそぶ", "つめれんさ", "きろく"], tab = +(DS.q.get("tab") || 0), INK = "#33200e", DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  // 色：[影, 本体, 光]
  var COL = [["#7c1020", "#f04050", "#ffd0c8"], ["#7a5000", "#c88808", "#f8c828"], ["#0c5a20", "#40c050", "#d8ffc0"], ["#3c1880", "#7838c0", "#b070f8"], ["#0c3a90", "#2868d8", "#50a0ff"], ["#5c5c68", "#c8c8d4", "#ffffff"]];
  var LINE = ["#f04050", "#f8c828", "#40c050", "#b070f8", "#50a0ff", "#c8c8d4"];
  var save = Object.assign({ look: false, best: 0, chains: [0, 0, 0, 0, 0, 0], foe: {}, holds: 0, toko: 0, solved: {}, lv: 0, no: [0, 0, 0, 0], face: {} }, DS.load("puyogb_ds", {}));
  function persist() { DS.save("puyogb_ds", save); }
  var hold = null, used = false, msg = "", msgT = 0, flash = 0, art = null, tiles = {}, asking = false, age = 0, pair = null, lastPair = null, vy = [0, 0], sess = null, find = null, memo = {}, pop = { n: 0, t: 0 }, faces = {};
  function say(s) { msg = s; msgT = 36; }

  // ---- 盤面 ----
  function board(b) { if (!b || b.length < 136) return null; var o = [], r, c; for (r = 5; r < 17; r++) for (c = 1; c < 7; c++) { var v = b[r * 8 + c]; o.push(v === 0 ? -1 : v <= 0x50 ? (v - 1) >> 4 : v === 0x51 ? 5 : -1); } return o; }
  function mode(V) { if (!V.f1 || V.f1[0] !== 0x7F) return 0; return V.on === 1 && V.hud === 0xD0 ? 1 : V.on === 7 && V.hud2 === 0xA2 ? 2 : 0; }      // 1＝ひとりで ぷよぷよ，2＝とことん ぷよぷよ
  function links(f, i) { var c = f[i], x = i % 6, l = 0; if (c < 0 || c > 4) return 0; if (i > 5 && f[i - 6] === c) l |= 1; if (x < 5 && f[i + 1] === c) l |= 2; if (i < 66 && f[i + 6] === c) l |= 4; if (x > 0 && f[i - 1] === c) l |= 8; return l; }
  function near(p) { var x = p % 6, o = []; if (p > 5) o.push(p - 6); if (p < 66) o.push(p + 6); if (x > 0) o.push(p - 1); if (x < 5) o.push(p + 1); return o; }
  function groups(f) { var seen = {}, out = []; for (var i = 0; i < 72; i++) { var c = f[i]; if (c < 0 || c > 4 || seen[i]) continue; var st = [i], q = []; seen[i] = 1; while (st.length) { var p = st.pop(); q.push(p); near(p).forEach(function (e) { if (!seen[e] && f[e] === c) { seen[e] = 1; st.push(e); } }); } if (q.length > 3) out.push(q); } return out; }
  function fall(f, tag) { for (var x = 0; x < 6; x++) { var w = 11; for (var y = 11; y >= 0; y--) { var a = y * 6 + x, b = w * 6 + x; if (f[a] < 0) continue; if (a !== b) { f[b] = f[a]; f[a] = -1; if (tag) { tag[b] = tag[a]; tag[a] = -1; } } w--; } } }
  // 1 回に消えた物の点：10×数×（れんさ＋大きさ＋色の数）．70 点で おじゃま 1 個（れんさごとに端数は切り捨て）
  function points(q, f, n) { var cnt = 0, k = n < 2 ? 0 : Math.min(999, 8 << (n - 2)), c = {}; q.forEach(function (g) { cnt += g.length; c[f[g[0]]] = 1; if (g.length > 4) k += g.length > 10 ? 10 : g.length - 3; }); var m = Object.keys(c).length; k += m > 1 ? 3 << (m - 2) : 0; return 10 * cnt * Math.min(999, Math.max(1, k)); }
  function simulate(f0) {      // step[もとの場所]＝何れんさ目に消えるか．frames＝けいこ用のコマ
    var f = f0.slice(), tag = f.map(function (_, i) { return i; }), step = {}, n = 0, oj = 0, shots = []; fall(f, tag);
    for (;;) { var g = groups(f); if (!g.length) break; n++; oj += points(g, f, n) / 70 | 0; var gone = []; g.forEach(function (q) { q.forEach(function (p) { gone.push(p); near(p).forEach(function (e) { if (f[e] === 5) gone.push(e); }); }); }); shots.push({ f: f.slice(), gone: gone }); gone.forEach(function (p) { step[tag[p]] = n; f[p] = -1; }); fall(f, tag); }
    return { n: n, oj: oj, step: step, f: f, shots: shots, all: n > 0 && f.every(function (c) { return c < 0; }) };
  }
  // (列, 向き) で落とす．向き：軸のぷよ a から見た もう片方 b の側（0 上 1 右 2 下 3 左）
  function put(f, a, b, col, rot) { var c2 = col + DX[rot], g = f.slice(), o = []; if (col < 0 || col > 5 || c2 < 0 || c2 > 5) return null; (rot === 2 ? [[c2, b], [col, a]] : [[col, a], [c2, b]]).forEach(function (q) { for (var y = 11; y >= 0; y--) if (g[y * 6 + q[0]] < 0) { g[y * 6 + q[0]] = q[1]; o.push(y * 6 + q[0]); return; } }); return o.length === 2 ? { f: g, at: o } : null; }
  function bestOf(f, a, b) { var best = null; for (var r = 0; r < (a === b ? 2 : 4); r++) for (var c = 0; c < 6; c++) { var p = put(f, a, b, c, r); if (!p) continue; var s = simulate(p.f); if (!best || s.n > best.n || s.n === best.n && s.oj > best.oj) best = { n: s.n, oj: s.oj, c: c, r: r, at: p.at }; } return best; }

  // ---- 落ちている組 ----  ＋0 着地の動き ＋1 いる ＋3 横 ＋4 縦 ＋5 色×4 ／ もう片方は ＋$22 横 ＋$23 縦 ＋$24 色×4
  function falling(o) { if (!o || o.length < 38 || !o[1] || o[0] || o[4] < 16 || o[4] > 150 || o[5] > 16 || o[0x24] > 16) return null; return { ca: o[5] >> 2, cb: o[0x24] >> 2, x: (o[3] - 16) / 8, y: (o[4] - 56) / 8, x2: (o[0x22] - 16) / 8, y2: (o[0x23] - 56) / 8 }; }
  function landed(f, p) {      // いまの列で落とした場所
    var g = f.slice(), o = [], c1 = Math.round(p.x), c2 = Math.round(p.x2), L = [[c1, p.y, p.ca], [c2, p.y2, p.cb]]; if (c1 < 0 || c1 > 5 || c2 < 0 || c2 > 5) return null; if (c1 === c2 && L[1][1] > L[0][1]) L.reverse();
    L.forEach(function (q) { for (var y = 11; y >= 0; y--) if (g[y * 6 + q[0]] < 0) { g[y * 6 + q[0]] = q[2]; o.push(y * 6 + q[0]); return; } }); return o.length === 2 ? { f: g, at: o } : null;
  }
  function gap(f, p) { var m = 99; [[Math.round(p.x), p.y], [Math.round(p.x2), p.y2]].forEach(function (q) { if (q[0] < 0 || q[0] > 5) return; for (var y = 0; y < 12; y++) if (f[y * 6 + q[0]] >= 0) break; m = Math.min(m, y - 1 - q[1]); }); return m; }
  function qAt(V, k) { if (mode(V) === 2) return k || V.nx[0] > 0x13 ? null : [V.nx[0] >> 2, V.nx[1] >> 2]; var i = (V.ptr - 2 + k * 2) & 127; return [V.q[i], V.q[i + 1]]; }      // k＝0 が「つぎ」．[軸, もう片方]．とことんは 1 組先だけ（ゲームがその場で決めている．$FE・$FF は とくべつな物）

  // ---- ホールド ----
  function tryHold(V) {
    var m = mode(V); if (!m) return say("あそんでいる時に つかえます"); if (V.pause) return say("きゅうけい中は できません"); if (used) return say("つぎの ぷよまで まってね"); var p = falling(V.p1), f = board(V.f1); if (!p || !hold) return say("いまは できません");
    if (gap(f, p) <= Math.max(vy[0], vy[1]) * 3 + 0.6) return say("ちゃくち寸前は できません"); var was = [p.ca, p.cb]; DS.writes([[0xCE29, hold[0] << 2], [0xCE48, hold[1] << 2]]); hold = was; used = true; find = null; flash = 10; save.holds++; DS.buzz(20);
  }
  function fresh(V) { var c = mode(V) === 2 ? [0, 1, 2, 3, 4].slice(0, Math.max(3, Math.min(5, V.cols || 4))) : [0, 1, 2, 3, 4].filter(function (k) { return V.q.indexOf(k) >= 0; }); if (!c.length) c = [0, 1, 2, 3]; return [c[Math.random() * c.length | 0], c[Math.random() * c.length | 0]]; }

  // ---- 値が届くたび ----
  function foeName(s) { return s < 3 ? "れんしゅう " + (s + 1) : "ステージ " + (s - 2); }
  function readArt() { if (asking) return; asking = true; DS.read(VR.VRAM, 0x1800, function (a) { asking = false; if (!a || !mode(DS.V)) return; if (!a[0x1015] && !a[0x1019]) return; art = a; tiles = {}; if (mode(DS.V) === 1 && sess && !save.face[DS.V.stage]) grabFace(DS.V.stage); }); }
  function grabFace(s) { var p = VR.pic(32, 32), T = [0xFF000000, 0xFF3c5a78, 0xFF90c0e0, 0xFFf0fcff], i, ink = 0; for (i = 0; i < 256; i++) ink += art[0xF00 + i] ? 1 : 0; if (ink < 60) return; for (i = 0; i < 16; i++) VR.gb(p, art, 0xF00 + i * 16, T, (i & 3) * 8, (i >> 2) * 8); var c = p.done(); if (c.toDataURL) { save.face[s] = c.toDataURL(); faces[s] = c; persist(); } }
  function face(s) { if (faces[s]) return faces[s]; if (!save.face[s]) return null; var im = new Image(); im.src = save.face[s]; return (faces[s] = im); }
  function rec(s) { return save.foe[s] || (save.foe[s] = { w: 0, l: 0, t: 0 }); }
  function finish(won) { if (!sess || sess.done) return; sess.done = true; if (sess.mode !== 1 || sess.put < 1) return; var r = rec(sess.stage); if (won) { r.w++; var s = Math.round((sess.end - sess.t) / 1000); if (!r.t || s < r.t) r.t = s; } else r.l++; persist(); }
  function update(V, first) {
    age++; var m = mode(V); if (first) { sess = null; hold = null; find = null; pair = null; }
    if (!m) { pair = null; find = null; if (sess && !sess.done) { if (!sess.end) { sess.end = Date.now(); sess.off = age; } if (sess.mode === 1) { if (V.hud !== 0xD0) finish(false); else if (age - sess.off > 22) finish(true); } else sess.done = true; if (sess.done) hold = null; } return; }
    if (!sess || sess.done || sess.end || sess.mode !== m || sess.stage !== V.stage) { sess = { mode: m, stage: V.stage, t: Date.now(), put: 0, n: 0, ptr: V.ptr }; hold = null; used = false; find = null; lastPair = null; art = null; }
    if (!art && age % 5 === 0 || age % 80 === 0) readArt(); if (!V.q || V.q.length < 128) return;
    if (!hold && V.ptr) hold = fresh(V);
    if (m === 1 ? V.ptr !== sess.ptr : sess.gone && falling(V.p1)) { sess.ptr = V.ptr; sess.gone = false; sess.put++; used = false; find = null; } if (V.p1[4] < 16) sess.gone = true;
    if (V.chain > sess.n && V.chain < 20) { sess.n = V.chain; pop = { n: V.chain, t: 24 }; } else if (V.chain < sess.n) { var n = sess.n; sess.n = 0; save.chains[Math.min(n, 6) - 1]++; if (n > save.best) { save.best = n; if (n > 1) say("さいこう きろく！ " + n + " れんさ"); } persist(); }
    if (m === 2) { var sc = V.sc[0] | V.sc[1] << 8 | V.sc[2] << 16; if (sc > save.toko && sc < 9999999) { save.toko = sc; if (age % 20 === 0) persist(); } }
    pair = V.pause ? null : falling(V.p1); vy[1] = vy[0]; vy[0] = pair && lastPair ? Math.max(0, pair.y - lastPair.y) : 0; lastPair = pair;
  }

  // ---- 絵 ----
  function rgb(h) { return (0xFF000000 | parseInt(h.substr(5, 2), 16) << 16 | parseInt(h.substr(3, 2), 16) << 8 | parseInt(h.substr(1, 2), 16)) >>> 0; }
  function tile(c, l) { var k = c * 16 + l, t = tiles[k]; if (t || !art) return t; var p = VR.pic(8, 8), q = COL[c].map(rgb); VR.gb(p, art, 0x1000 + (c === 5 ? 0x51 : c * 16 + 1 + l) * 16, [0, q[0], q[1], q[2]], 0, 0, false, false, true); return (tiles[k] = p.done()); }
  function puyo(c, x, y, s, l, a) { var g = DS.g, t = tile(c, l || 0); if (c < 0) return; if (a !== undefined) g.globalAlpha = a; g.imageSmoothingEnabled = false; if (t) g.drawImage(t, x, y, s, s); else { g.fillStyle = LINE[c]; g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.44, 0, 6.3); g.fill(); g.fillStyle = "#fff"; g.fillRect(x + s * 0.28, y + s * 0.38, s * 0.16, s * 0.18); g.fillRect(x + s * 0.56, y + s * 0.38, s * 0.16, s * 0.18); } g.globalAlpha = 1; }
  function duo(p, cx, cy, s, a) { puyo(p[1], cx - s / 2, cy - s, s, p[0] === p[1] ? 4 : 0, a); puyo(p[0], cx - s / 2, cy, s, p[0] === p[1] ? 1 : 0, a); }
  function back() {      // 夜の森と丸太
    K.put("back", 0, 0, 320, 240, function (g, w, h) {
      var R = K.rnd(5), i, x, y; g.fillStyle = K.grad(g, 0, 0, 0, h, ["#0c2430", "#1c4434", "#123020"]); g.fillRect(0, 0, w, h); for (i = 0; i < 50; i++) { g.fillStyle = "rgba(255,250,210," + (0.2 + R() * 0.6) + ")"; g.fillRect(R() * w, R() * 90, 0.8, 0.8); }
      g.fillStyle = "#f8f0c0"; g.beginPath(); g.arc(286, 22, 11, 0, 7); g.fill(); g.fillStyle = "#0e2830"; g.beginPath(); g.arc(281, 19, 10, 0, 7); g.fill();
      [["#153a30", 60, 26, 70], ["#0f2c22", 110, 34, 86], ["#0a2018", 170, 42, 90]].forEach(function (q) { g.fillStyle = q[0]; for (x = -10; x < w + 20; x += q[2]) { var X = x + R() * 14, Y = q[1] + R() * 22; for (i = 0; i < 3; i++) { g.beginPath(); g.moveTo(X, Y - 26 + i * 15); g.lineTo(X + 12 + i * 7, Y + 6 + i * 18); g.lineTo(X - 12 - i * 7, Y + 6 + i * 18); g.fill(); } g.fillRect(X - 2, Y + 30, 4, 200); } });
      y = 206; g.fillStyle = "#081810"; g.fillRect(0, y, w, 40);
    });
  }
  function log(x, y, w, h) { K.put("log" + w + "x" + h, x - 7, y - 7, w + 14, h + 14, function (g) {      // 丸太の わく
    function bar(a, b, c, d, v) { g.fillStyle = v ? K.grad(g, a, 0, a + c, 0, ["#5a3a1c", "#b98850", "#7a5028"]) : K.grad(g, 0, b, 0, b + d, ["#5a3a1c", "#c09058", "#6e4622"]); K.rr(g, a, b, c, d, 3); g.fill(); g.strokeStyle = "#2c1a0a"; g.lineWidth = 0.8; g.stroke(); g.strokeStyle = "rgba(60,30,8,.45)"; g.lineWidth = 0.5; for (var i = 0; i < 5; i++) { g.beginPath(); if (v) { g.moveTo(a + 1.5 + i, b + 8 + i * 23 % 40); g.lineTo(a + 1.5 + i, b + 30 + i * 31 % 90); } else { g.moveTo(a + 9 + i * 17 % 40, b + 1.5 + i); g.lineTo(a + 34 + i * 29 % 60, b + 1.5 + i); } g.stroke(); } }
    bar(1, 3, 7, h + 8, true); bar(w + 6, 3, 7, h + 8, true); bar(0, 0, w + 14, 7); bar(0, h + 7, w + 14, 7); }); }
  function panel(x, y, w, h, s) { K.card(x, y, w, h, { c: "#fbf0d0", c2: "#e8d29c", line: "#6e4622", lw: 1.6, r: 6, key: "p" }); if (s) K.tag(s, x + 7, y - 5, { bg: "#2e6a3c", z: 9.5, w: Math.min(w - 14, K.fitw(s, 9.5) + 12) }); }
  function big(s, x, y, z, c, al, edge) { K.txt(s, x, y, z, c, al || "center", edge || "#fff8e0", 3); }
  // 盤面を描く
  function field(f, X, Y, S, o) { o = o || {}; var g = DS.g, i; for (i = 0; i < 72; i++) if (f[i] >= 0) puyo(f[i], X + i % 6 * S, Y + (i / 6 | 0) * S, S, links(f, i), o.dim && o.dim(i) ? 0.35 : undefined); }
  function badge(n, x, y, r) { var g = DS.g; g.fillStyle = "#33200e"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = ["#fff", "#fff8a0", "#ffd060", "#ff9850", "#ff7070"][Math.min(4, n - 1)]; g.beginPath(); g.arc(x, y, r - 1, 0, 7); g.fill(); K.fitx(String(n), x, y - r * 0.8, r * 1.55, INK, "center", r * 2, true); }

  // ---- 1．あそぶ ----
  var BX = 112, BY = 11, S = 16;
  function drawPlay(V) {
    back(); var g = DS.g, m = mode(V), f = m ? board(V.f1) : null, i, on = m && f && !V.pause, fc = null, ld = null; log(BX, BY, 96, 192); DS.rect(BX, BY, 96, 192, "#0b0f14"); g.fillStyle = "rgba(120,190,150,.07)"; for (i = 0; i < 6; i += 2) g.fillRect(BX + i * S, BY, S, 192); g.fillStyle = "rgba(240,80,80,.16)"; g.fillRect(BX + 2 * S, BY, S, S);
    if (on) {
      if (pair) { ld = landed(f, pair); if (ld) { var key = ld.f.join(); if (memo.k !== key) { memo = { k: key, s: simulate(ld.f) }; } fc = memo.s; } }
      field(f, BX, BY, S); g.save(); g.beginPath(); g.rect(BX, BY, 96, 192); g.clip();
      if (ld) { ld.at.forEach(function (p) { puyo(ld.f[p], BX + p % 6 * S, BY + (p / 6 | 0) * S, S, 0, 0.42 + 0.14 * K.pulse(18)); g.strokeStyle = LINE[ld.f[p]]; g.lineWidth = 1; g.setLineDash([2, 2]); g.strokeRect(BX + p % 6 * S + 0.5, BY + (p / 6 | 0) * S + 0.5, S - 1, S - 1); g.setLineDash([]); }); if (fc.n) for (var k in fc.step) badge(fc.step[k], BX + k % 6 * S + 12, BY + (k / 6 | 0) * S + 12, 4.6); }
      if (find) find.at.forEach(function (p, j) { g.strokeStyle = "#fff070"; g.lineWidth = 1.6; g.beginPath(); g.arc(BX + p % 6 * S + 8, BY + (p / 6 | 0) * S + 8, 7 + K.pulse(12), 0, 7); g.stroke(); puyo(find.c[j], BX + p % 6 * S + 4, BY + (p / 6 | 0) * S + 4, 8, 0); });
      if (pair) { puyo(pair.cb, BX + pair.x2 * S, BY + pair.y2 * S, S); puyo(pair.ca, BX + pair.x * S, BY + pair.y * S, S); } g.restore();
    } else { K.fitx(m && V.pause ? "きゅうけい中" : "まっています", BX + 48, BY + 70, 13, "#f6e6b8", "center", 90, true); for (i = 0; i < 5; i++) puyo(i, BX + 8 + i * S, BY + 100 + Math.sin(DS.tick / 5 + i) * 3, S); }
    if (pop.t > 0) { pop.t--; big(pop.n + " れんさ", BX + 48, BY + 24 - (24 - pop.t) * 0.3, 20, "#e83048"); }
    // ホールド
    var ready = on && !used && pair; K.card(5, 9, 94, 66, { c: ready ? "#fff2a8" : "#e8d8ac", c2: ready ? "#f0c048" : "#c8b07c", line: "#6e4622", lw: 1.8, r: 7, key: "h" + !!ready }); if (flash > 0) { flash--; g.fillStyle = "rgba(255,255,255," + flash / 12 + ")"; K.rr(g, 5, 9, 94, 66, 7); g.fill(); }
    K.fitx("ホールド", 34, 14, 12, INK, "center", 52, true); K.fitx(ready ? "タッチで いれかえ" : used ? "つぎまで まってね" : "あそぶ時に つかえます", 34, 58, 7.8, INK, "center", 52, true); K.well(64, 15, 28, 54, "#0b0f14", 5); if (hold) duo(hold, 78, 42, 20, used ? 0.4 : 1); else K.fitx("から", 78, 36, 9, "#d8c890", "center", 24); if (ready) K.glint(20 + 26 * K.pulse(26), 42, 4, "#fff"); puyo(0, 26, 34, 16, 0, ready ? 1 : 0.4);
    DS.hit("hold", 0, 0, 212, 206);
    // 見通し
    panel(5, 88, 94, 72, "いま おとすと"); if (fc) { if (fc.n) { big(fc.n + " れんさ", 52, 100, fc.n > 2 ? 20 : 18, fc.n > 2 ? "#d81838" : "#c06010"); if (m === 1) { K.well(11, 127, 18, 18, "#33200e", 4); puyo(5, 12, 128, 16); K.fitx("おじゃま " + fc.oj, 33, 131, 11, INK, "left", 62, true); } else K.fitx("けせます！", 52, 131, 11, INK, "center", 84, true); if (fc.all) K.fitx("ぜんぶ けせる！", 52, 146, 9, "#b02020", "center", 84, true); } else { K.fitx("きえません", 52, 104, 13, "#8a7048", "center", 84, true); var hi = 0; f.forEach(function (c, j) { if (c >= 0) hi = Math.max(hi, 12 - (j / 6 | 0)); }); K.fitx("高さ " + hi + " だん", 52, 130, 11, hi > 9 ? "#c02020" : INK, "center", 84, true); } } else K.fitx("―", 52, 110, 14, "#8a7048", "center");
    K.btn("find", 5, 170, 94, 34, find ? find.n + " れんさの 場所" : "れんさ さがし", !!find, { c: "#2e6a3c", c2: "#184424", on: "#fff2a8", on2: "#f0c048", inkOn: INK, line: "#0c2414", z: 12 });
    // つぎ
    var LK = save.look && m !== 2;
    panel(222, 14, 92, LK ? 90 : 62, "つぎ"); if (on && V.q && V.ptr) { K.well(228, 25, 26, 46, "#0b0f14", 4); var q0 = qAt(V, 0); if (q0) duo(q0, 241, 48, 18); else K.fitx("？", 241, 40, 14, "#f8c828", "center"); var N = m === 2 ? 1 : save.look ? 6 : 2; for (i = 1; i < N; i++) { var c0 = save.look ? (i - 1) % 3 : 0.4, r0 = save.look ? (i - 1) / 3 | 0 : 0; K.well(259 + c0 * 18, 27 + r0 * 36, 16, 30, "#0b0f14", 3); duo(qAt(V, i), 267 + c0 * 18, 42 + r0 * 36, 12); } }
    if (m === 2) K.fitx("1組先まで", 284, 44, 9, "#6a5228", "center", 50, true); else K.btn("look", save.look ? 226 : 284, save.look ? 78 : 26, save.look ? 28 : 26, save.look ? 22 : 44, "さき", save.look, { c: "#7a5028", c2: "#4c2e12", on: "#fff2a8", on2: "#f0c048", inkOn: INK, line: "#2c1a0a", z: 9.5 });
    // 相手
    var y0 = LK ? 116 : 90; if (m === 2) { panel(222, y0, 92, 206 - y0, "とことん"); K.fitx("いまの とくてん", 268, y0 + 14, 9, "#6a5228", "center", 80, true); K.fitx(String(V.sc[0] | V.sc[1] << 8 | V.sc[2] << 16), 306, y0 + 25, 16, INK, "right", 78, true); K.fitx("さいこう", 268, y0 + 50, 9, "#6a5228", "center", 80, true); K.fitx(String(save.toko), 306, y0 + 61, 13, "#b02020", "right", 78, true); }
    else { panel(222, y0, 92, 206 - y0, m ? foeName(V.stage) : "あいて"); var h2 = 206 - y0 - 14, z = h2 / 12, x2 = 308 - z * 6, f2 = m ? board(V.f2) : null; DS.rect(x2, y0 + 9, z * 6, h2, "#0b0f14"); var fa = m ? face(V.stage) : null; if (fa && fa.width) { K.rr(g, 226, y0 + 10, 33, 33, 3); g.fillStyle = "#33200e"; g.fill(); g.imageSmoothingEnabled = false; g.drawImage(fa, 227.5, y0 + 11.5, 30, 30); }
      if (on && f2) { field(f2, x2, y0 + 9, z); var p2 = falling(V.p2); if (p2) { var h = V.p2.join() + V.f2.join(); if (memo.h !== h && (age - (memo.a || 0) > 3)) { memo.h = h; memo.a = age; memo.b = bestOf(f2, p2.ca, p2.cb); } g.save(); g.beginPath(); g.rect(x2, y0 + 9, z * 6, h2); g.clip(); puyo(p2.cb, x2 + p2.x2 * z, y0 + 9 + p2.y2 * z, z); puyo(p2.ca, x2 + p2.x * z, y0 + 9 + p2.y * z, z); g.restore(); } var t = memo.b ? memo.b.n : 0, w2 = x2 - 228; K.fitx("ねらい", 226 + w2 / 2, y0 + 47, 8.5, "#6a5228", "center", w2, true); K.fitx(t ? t + "れんさ" : "なし", 226 + w2 / 2, y0 + 57, 10.5, t > 1 ? "#c01828" : INK, "center", w2, true); var oj = V.oj1; if (y0 < 100) { K.fitx("ふってくる", 226 + w2 / 2, y0 + 75, 8.5, "#6a5228", "center", w2, true); K.fitx(oj ? oj + " こ" : "0", 226 + w2 / 2, y0 + 85, 12, oj ? "#c01828" : INK, "center", w2, true); } else K.fitx(oj ? "おじゃま " + oj : "", 226 + w2 / 2, y0 + 73, 8.5, "#c01828", "center", w2, true); } }
    if (msgT > 0) { msgT--; K.rr(g, BX - 6, 98, 108, 26, 6); g.fillStyle = "#fff2a8"; g.fill(); g.strokeStyle = "#6e4622"; g.lineWidth = 1.4; g.stroke(); K.fitx(msg, BX + 48, 105, 11, INK, "center", 100, true); }
  }
  function search(V) {      // いまの組と つぎの組の 2 手を全部ためす
    var m = mode(V), f = m ? board(V.f1) : null, p = f && pair; if (!p) return say("ぷよが おちている時に おしてね"); var q = qAt(V, 0), best = null;
    for (var r = 0; r < (p.ca === p.cb ? 2 : 4); r++) for (var c = 0; c < 6; c++) { var a = put(f, p.ca, p.cb, c, r); if (!a) continue; var s = simulate(a.f), b = q ? bestOf(s.f, q[0], q[1]) : null, n = Math.max(s.n, b ? b.n : 0), v = n * 100 + (s.n === n ? 5 : 0) + Math.min(a.at[0], a.at[1]) / 20; if (n && (!best || v > best.v)) best = { v: v, n: n, at: a.at, c: [p.ca, p.cb], col: c, r: r, now: s.n === n }; }
    if (!best) { find = null; return say("2手では きえません"); } find = best; say(best.now ? "ここで きえる！" : "つぎの組で きえる！"); DS.buzz(15);
  }

  // ---- 2．つめれんさ ----
  var P = null;
  function loadP() { var L = window.PUZZLES[save.lv], s = L[1][save.no[save.lv] % L[1].length], q = s.split(":"), f = []; for (var i = 0; i < 72; i++) f.push(-1); q[0].split("/").forEach(function (t, x) { for (var y = 0; y < t.length; y++) f[(11 - y) * 6 + x] = +t[y]; }); P = { id: s, need: L[0], f0: f, f: f.slice(), pairs: [[+q[1][0], +q[1][1]], [+q[1][2], +q[1][3]]], k: 0, col: 2, rot: 0, best: 0, run: null, end: 0, undo: [] }; }
  function putP() { if (P.run || P.end || P.k > 1) return; var c = P.pairs[P.k], a = put(P.f, c[0], c[1], P.col, P.rot); if (!a) return; P.undo.push(P.f.slice()); var s = simulate(a.f); P.f = a.f; P.k++; P.run = { s: s, i: 0, t: s.n ? 8 : 4 }; P.col = 2; P.rot = 0; DS.buzz(10); }
  function stepP() { if (!P.run) return; if (--P.run.t > 0) return; var r = P.run, s = r.s; if (r.i < s.n) { P.f = s.shots[r.i].f; if (!r.hot) { r.hot = true; r.t = 8; P.best = Math.max(P.best, r.i + 1); return; } r.hot = false; r.i++; P.f = r.i < s.n ? s.shots[r.i].f : s.f; r.t = 6; return; } P.f = s.f; P.run = null; if (s.n >= P.need) { P.end = 1; if (!save.solved[P.id]) { save.solved[P.id] = 1; persist(); } K.kick("win"); } else if (P.k > 1) P.end = 2; }
  function drawPuz() {
    if (!P) loadP(); stepP(); back(); var g = DS.g, i, L = window.PUZZLES[save.lv], no = save.no[save.lv] % L[1].length; log(BX, BY, 96, 192); DS.rect(BX, BY, 96, 192, "#0b0f14"); g.fillStyle = "rgba(120,190,150,.07)"; for (i = 0; i < 6; i += 2) g.fillRect(BX + i * S, BY, S, 192);
    var hot = P.run && P.run.hot ? P.run.s.shots[P.run.i].gone : []; field(P.f, BX, BY, S, { dim: function (k) { return hot.indexOf(k) >= 0 && DS.tick & 1; } }); if (hot.length) big((P.run.i + 1) + " れんさ", BX + 48, BY + 30, 18, "#e83048");
    if (!P.run && !P.end && P.k < 2) { var c = P.pairs[P.k], a = put(P.f, c[0], c[1], P.col, P.rot); if (a) a.at.forEach(function (p, j) { puyo(c[j], BX + p % 6 * S, BY + (p / 6 | 0) * S, S, 0, 0.35 + 0.15 * K.pulse(18)); }); puyo(c[0], BX + P.col * S, BY + S, S); puyo(c[1], BX + (P.col + DX[P.rot]) * S, BY + S + DY[P.rot] * S, S); }
    for (i = 0; i < 6; i++) DS.hit("col:" + i, BX + i * S, BY, S, 192);
    if (P.end) { K.rr(g, BX - 4, BY + 60, 104, 44, 7); g.fillStyle = P.end === 1 ? "#fff2a8" : "#e8ddc4"; g.fill(); g.strokeStyle = "#6e4622"; g.lineWidth = 1.6; g.stroke(); K.fitx(P.end === 1 ? "おみごと！" : "あと すこし", BX + 48, BY + 66, 15, P.end === 1 ? "#c02828" : INK, "center", 94, true); K.fitx(P.end === 1 ? P.best + " れんさ できた" : "もういちど どうぞ", BX + 48, BY + 87, 10, INK, "center", 94, true); var t = K.t("win", 24); if (t >= 0) for (i = 0; i < 9; i++) K.star(BX + 48 + Math.cos(i * 0.7) * 60 * t, BY + 80 + Math.sin(i * 0.7) * 70 * t, 6 * (1 - t) + 1, LINE[i % 5], t * 5 + i); }
    panel(5, 14, 94, 60, "おだい"); K.fitx("2 組で", 60, 25, 9, "#6a5228", "center", 84, true); big(P.need + " れんさ", 52, 35, 19, "#c02828"); K.fitx(save.solved[P.id] ? "とけた もんだい" : "まだ とけていない", 52, 60, 8.5, save.solved[P.id] ? "#2e6a3c" : "#8a7048", "center", 84, true);
    panel(5, 86, 94, 54, "もちぷよ"); for (i = 0; i < 2; i++) { K.well(15 + i * 42, 95, 32, 40, i === P.k ? "#28402c" : "#0b0f14", 4); if (i >= P.k) duo(P.pairs[i], 31 + i * 42, 116, 17); else K.fitx("ずみ", 31 + i * 42, 109, 9, "#c8b888", "center", 28); }
    K.btn("turn", 5, 148, 45, 26, "まわす", false, { c: "#2e6a3c", c2: "#184424", line: "#0c2414", z: 11 }); K.btn("undo", 54, 148, 45, 26, "もどす", false, { c: "#7a5028", c2: "#4c2e12", line: "#2c1a0a", z: 11 }); K.btn("put", 5, 178, 94, 28, "おとす", true, { on: "#fff2a8", on2: "#f0c048", inkOn: INK, line: "#6e4622", z: 14 });
    panel(222, 14, 92, 92, "むずかしさ"); window.PUZZLES.forEach(function (q, k) { var y = 24 + k * 20, n = q[1].filter(function (z) { return save.solved[z]; }).length; K.btn("lv:" + k, 227, y, 82, 18, "", k === save.lv, { c: "#c8a868", c2: "#b08c4c", on: "#fff2a8", on2: "#f0c048", line: "#6e4622" }); K.fitx(q[0] + " れんさ", 232, y + 4, 9.5, INK, "left", 44, true); K.fitx(n + "/" + q[1].length, 305, y + 4.5, 9, "#6a3a10", "right", 28, true); });
    panel(222, 118, 92, 88, "もんだい"); K.fitx("第 " + (no + 1) + " 問", 268, 130, 14, INK, "center", 80, true); K.btn("prev", 228, 150, 38, 24, "まえ", false, { c: "#7a5028", c2: "#4c2e12", line: "#2c1a0a" }); K.btn("next", 270, 150, 38, 24, "つぎ", P.end === 1, { c: "#7a5028", c2: "#4c2e12", on: "#fff2a8", on2: "#f0c048", inkOn: INK, line: "#2c1a0a" }); K.fitx("列を さわって えらぶ", 268, 179, 8.5, "#6a5228", "center", 84, true); K.fitx("ゲームは うごきません", 268, 191, 8, "#8a7048", "center", 84, true);
  }
  function go(d) { var n = window.PUZZLES[save.lv][1].length; save.no[save.lv] = (save.no[save.lv] % n + d + n) % n; persist(); loadP(); }

  // ---- 3．きろく ----
  function drawRec() {
    back(); var g = DS.g, i; panel(6, 14, 108, 74, "いちばん長い れんさ"); big(save.best ? save.best + " れんさ" : "―", 60, 30, 25, "#c02828"); K.fitx("とことん さいこう", 12, 68, 8.5, "#6a5228", "left", 50, true); K.fitx(String(save.toko), 108, 67, 10, INK, "right", 44, true);
    panel(6, 100, 108, 106, "れんさの 回数"); var mx = Math.max.apply(null, save.chains.concat([1])); save.chains.forEach(function (n, k) { var y = 111 + k * 15.5; puyo([0, 1, 2, 3, 4, 0][k], 11, y - 1, 13); K.fitx((k + 1) + (k === 5 ? "+" : ""), 32, y + 1, 9.5, INK, "center", 14, true); DS.rect(41, y + 1, 44, 9, "#cdb67c"); DS.rect(41, y + 1, Math.round(44 * n / mx), 9, LINE[[0, 1, 2, 3, 4, 0][k]]); K.fitx(String(n), 109, y + 0.5, 10, INK, "right", 22, true); });
    panel(122, 14, 192, 192, "たたかった あいて"); for (i = 0; i < 16; i++) { var x = 128 + i % 4 * 46, y = 25 + (i / 4 | 0) * 45, r = save.foe[i], f = face(i); K.well(x, y, 43, 42, "#d8c088", 3); if (f && f.width) { g.imageSmoothingEnabled = false; g.drawImage(f, x + 1.5, y + 1.5, 27, 27); if (r && r.w) K.star(x + 35.5, y + 9, 6.5, "#f0b010"); K.fitx(r && r.t ? r.t + "秒" : "", x + 35.5, y + 19, 8, "#6a3a10", "center", 13, true); } else K.fitx("？", x + 15, y + 8, 14, "#a88c50", "center"); K.fitx(i < 3 ? "れん" + (i + 1) : "S" + (i - 2), x + 3, y + 31, 8, "#6a5228", "left", 15, true); K.fitx(r ? r.w + "勝" + r.l + "敗" : "", x + 41, y + 31, 7.5, INK, "right", 24, true); }
  }
  DS.dbg = function () { return { hold: hold, used: used, mode: mode(DS.V), sess: sess, pair: !!pair, art: !!art, fc: memo.s ? { n: memo.s.n, oj: memo.s.oj, f: memo.s.f } : null, find: find, save: { best: save.best, chains: save.chains, foe: save.foe, toko: save.toko } }; };
  DS.start({
    assets: {}, font: { rows: [], daku: "none" }, init: function (V) { ["hud", "hud2", "on", "stage", "pause", "ptr", "chain", "oj1", "oj2"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); if (!V.sc) V.sc = [0, 0, 0]; if (!V.nx) V.nx = [0, 0]; }, update: update,
    draw: function (g, V) { [drawPlay, drawPuz, drawRec][tab](V); K.tabs(TABS, tab, { bg: "#0a1810", on: "#fbf0d0", on2: "#e8d29c", off: "#7a5028", off2: "#4c2e12", inkOn: INK, inkOff: "#f6e6b8", line: "#2c1a0a", z: 12.5 }); },
    tap: function (id) {
      var V = DS.V; if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "hold") tryHold(V); else if (id === "look") { save.look = !save.look; persist(); DS.buzz(15); } else if (id === "find") { if (find) find = null; else search(V); }
      else if (id.indexOf("col:") === 0) { if (P.end) return; var c = +id.slice(4); if (c === P.col) putP(); else { P.col = c; if (c + DX[P.rot] > 5) P.col = 4; if (c + DX[P.rot] < 0) P.col = 1; } }
      else if (id === "turn") { if (P.end || P.run) return; P.rot = (P.rot + 1) & 3; if (P.col + DX[P.rot] > 5) P.col = 4; if (P.col + DX[P.rot] < 0) P.col = 1; } else if (id === "put") { if (P.end === 1) go(1); else if (P.end) loadP(); else putP(); } else if (id === "undo") { if (P.run) return; if (P.undo.length) { P.f = P.undo.pop(); P.k--; P.end = 0; P.best = 0; } }
      else if (id === "prev") go(-1); else if (id === "next") go(1); else if (id.indexOf("lv:") === 0) { save.lv = +id.slice(3); persist(); loadP(); }
    }
  });
})();
