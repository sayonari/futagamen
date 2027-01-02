/* ストリートファイターII／ターボ／ZERO2（3本で共通）：当たり判定・ピヨリの たまり方・入力の履歴・技の出し方・けいこ場・戦績．番地と見た目は conf.js，絵は live.js */
(function () {
  "use strict";
  var C = SF.look, TABS = ["しあい", "わざ", "けいこ", "戦績"], CE = 0x4E, WIN = 0x50, FULL = SF.full176 || 176, STEP = SF.step || 0x200;      // CE・WIN は am（+$80〜）の中の場所
  var NAME = SF.names || ["リュウ", "E.本田", "ブランカ", "ガイル", "ケン", "春麗", "ザンギエフ", "ダルシム", "ベガ", "サガット", "M.バイソン", "バルログ"];
  // 技：n 名前，c 出し方（6＝前，4＝うしろ．[4]＝ためる），k どの技かの見分け [技の番号，動きの番号]，m 入力の順，t ターボだけ，ch ためる向き
  var HAD = [0x7F, 0x56, 0x57, 0x58], SHOTO = [{ n: "波動拳", c: "236P", k: [[0xFF], HAD], m: "236" }, { n: "昇龍拳", c: "623P", k: [[0x0A]], m: "623" }, { n: "竜巻旋風脚", c: "214K", k: [[0x09, 0x06]], m: "214", a: "空中でも", at: 1 }];
  var MOVES = SF.moves || {
    0: SHOTO, 4: SHOTO,
    1: [{ n: "百裂張り手", c: "P*", k: [[0x0C, 0x20]] }, { n: "スーパー頭突き", c: "[4]6P", k: [[0x0E]], ch: "b" }, { n: "スーパー百貫落とし", c: "[2]8K", k: [[0x23]], t: 1, ch: "d" }],
    2: [{ n: "エレクトリックサンダー", c: "P*", k: [[0x0B]] }, { n: "ローリングアタック", c: "[4]6P", k: [[0x0E]], ch: "b" }, { n: "バーチカルローリング", c: "[2]8K", k: [[0x0A, 0x17]], t: 1, ch: "d" }],
    3: [{ n: "ソニックブーム", c: "[4]6P", k: [[0xFF]], ch: "b" }, { n: "サマーソルトキック", c: "[2]8K", k: [[0x08]], ch: "d" }],
    5: [{ n: "百裂脚", c: "K*", k: [[0x0C]] }, { n: "スピニングバードキック", c: "[2]8K", k: [[0x09]], ch: "d" }, { n: "気功拳", c: "41236P", k: [[0xFF]], t: 1, m: "41236" }],
    6: [{ n: "ダブルラリアット", c: "PPP", k: [[0x0F]] }, { n: "スクリューパイルドライバー", c: "360P", k: [[0xFF]], m: "360", a: "近くで" }, { n: "クイックダブルラリアット", c: "KKK", k: [[0x0F]], t: 1, kk: 1 }],
    7: [{ n: "ヨガフレイム", c: "41236P", k: [[0xFF], [0x1A]], m: "41236" }, { n: "ヨガファイヤー", c: "236P", k: [[0xFF], [0x5B, 0x5C, 0x5D]], m: "236" }, { n: "ヨガテレポート", c: "623PPP", k: [[0xFF], [0x11, 0x13, 0x14, 0x31]], t: 1, m: "623" }],
    8: [{ n: "サイコクラッシャー", c: "[4]6P", k: [[0x0E, 0x25]], t: 1, ch: "b" }, { n: "ダブルニープレス", c: "[4]6K", k: [[0x38]], t: 1, ch: "b2" }, { n: "ヘッドプレス", c: "[2]8K", k: [[0x3D]], t: 1, ch: "d" }],
    9: [{ n: "タイガーショット", c: "236P", k: [[0xFF], [0x40, 0x10, 0x11]], t: 1, m: "236" }, { n: "グランドタイガーショット", c: "236K", k: [[0xFF], [0x41, 0x12, 0x13]], t: 1, m: "236" }, { n: "タイガーアッパーカット", c: "623P", k: [[0x38], [0x09, 0x12, 0x2B, 0x2C, 0x2D, 0x2E, 0x2F]], t: 1, m: "623" }, { n: "タイガーニークラッシュ", c: "2369K", k: [[0x38], [0x37, 0x21, 0x38, 0x1F]], t: 1, m: "2369" }],
    10: [{ n: "ダッシュストレート", c: "[4]6P", k: [[0x16], [0x26, 0x27, 0x28, 0x23]], t: 1, ch: "b" }, { n: "ダッシュアッパー", c: "[4]6K", k: [[0x16], [0x2D, 0x2E, 0x2F]], t: 1, ch: "b" }, { n: "ターンパンチ", c: "PPP-", k: [[0x16], [0x4B, 0x43, 0x44, 0x45, 0x46]], t: 1, a: "おして はなす" }],
    11: [{ n: "ローリングクリスタルフラッシュ", c: "[4]6P", k: [[0x16]], t: 1, ch: "b" }, { n: "バルセロナアタック", c: "[2]8K", k: [[0x39]], t: 1, ch: "d" }]
  };
  var tab = +(DS.q.get("tab") || 0), msg = "", msgT = 0, box = true, pan = 60, who = 0, recCh = -1;
  var save = Object.assign({ done: {}, rec: {}, best: {}, face: {} }, DS.load(SF.key + "_ds", {})), dirty = 0;
  Object.keys(save.face).forEach(function (k) { var f = save.face[k], im = new Image(); im.onload = function () { if (!SL.face[k]) SL.face[k] = { c: im, hx: f[1], hy: f[2], right: f[3] }; }; im.src = f[0]; });
  SL.gotFace = function (ch, f) { try { save.face[ch] = [f.c.toDataURL(), f.hx, f.hy, f.right]; dirty = 1; } catch (e) {} };
  SF.fight = function (V) { return V.a[0] === 1 && V.b[0] === 1; };
  function persist() { DS.save(SF.key + "_ds", save); dirty = 0; } function say(s, t) { msg = s; msgT = t || 45; }
  function list(ch) { return (MOVES[ch] || []).filter(function (m) { return SF.turbo || !m.t; }); }
  function live(V) { return SF.fight(V) && V.a[2] === 2 && V.b[2] === 2; }
  function lim(d) { return SF.limAt ? d[SF.limAt] || 40 : SF.lim; }
  function hpOf(a) { var h = a[SF.hp]; return h > FULL ? 0 : h; }

  // ---- 出来事の見張り ----
  var help = { dummy: false, free: false, demo: false, gauge: false }, used = false, S = [side(), side()], hist = [], combo = { n: 0, d: 0, live: false, t: -999 }, last = null, wins = [0, 0], calm = 0, now = 0, seq = {}, lastPair = "";
  function side() { return { sp: null, on: false, hp: FULL, kk: 0, lit: -99 }; }
  function which(ch, id, an, kk) { var L = list(ch), i; for (i = 0; i < L.length; i++) { var k = L[i].k; if (k[0].indexOf(id) < 0 || k[1] && k[1].indexOf(an) < 0) continue; if (L[i].kk && !kk) continue; if (!L[i].kk && kk && L[i].c === "PPP" && SF.turbo) continue; return L[i]; } return null; }
  function special(k, a, m) {
    var s = S[k], st = a[3], id = a[0x49], on = st === 0xC || st === 0xA && id === 0xF, b = m[0x53]; if (b) { s.kk = b & 0x70 && !(b & 7) ? 1 : 0; s.btn = b & 4 ? "強パンチ" : b & 64 ? "強キック" : b & 2 ? "中パンチ" : b & 32 ? "中キック" : b & 1 ? "弱パンチ" : "弱キック"; } if (!on) { s.on = false; return null; } if (s.on) return null;
    var w = which(m[0x51], id, m[SF.anim - 0x80], s.kk); if (!w) return null; s.on = true; s.sp = w; s.lit = DS.tick; return w;
  }
  function screenDir(d, right) { if (!SF.rel || right) return !SF.rel ? d : d & 12 | (d & 2) >> 1 | (d & 1) << 1; return d; }      // 1＝右，2＝左，4＝下，8＝上 にそろえる（最初の作品は 前が 2，うしろが 1）
  function norm(d, right) { var x = (d & 1 ? 1 : 0) - (d & 2 ? 1 : 0), y = (d & 4 ? -1 : 0) + (d & 8 ? 1 : 0); if (!right) x = -x; return 5 + x + y * 3; }
  function follow(ch, n) {      // 出し方の，いま どこまで 入ったか
    list(ch).forEach(function (m) { if (!m.m) return; var q = seq[m.n] || (seq[m.n] = { i: 0, t: 0, s: {} }); if (now - q.t > 330) { q.i = 0; q.s = {}; } if (n === q.last) { return; } q.last = n; if (m.m === "360") { if ("2468".indexOf(n) >= 0) { q.s[n] = 1; q.i = Object.keys(q.s).length; q.t = now; } return; } if (String(n) === m.m[q.i]) { q.i++; q.t = now; } else if (String(n) === m.m[0]) { q.i = 1; q.t = now; } });
  }
  function update(V, first) {
    if (!V.a || !V.a.length) return; now = Date.now(); if (SF.adapt) SF.adapt(V); SL.tick(V); if (first) { hist = []; combo = { n: 0, d: 0, live: false, t: -999 }; S = [side(), side()]; wins = [V.am[WIN], V.bm[WIN]]; S[0].hp = hpOf(V.a); S[1].hp = hpOf(V.b); }
    if (!SF.fight(V)) { S = [side(), side()]; combo.live = false; calm = 0; if (!V.a[0]) wins = [V.am[WIN], V.bm[WIN]]; return; }
    var right = !!(V.a[0x14] & 0x40), ch = V.am[0x51];
    // 入力の履歴（ひとつ前のコマの値も見て，とりこぼしを へらす）
    var pair = [V.am[0x54], V.am[0x55], V.am[0x52], V.am[0x53]].join(); if (pair !== lastPair) { lastPair = pair; [[V.am[0x54], V.am[0x55]], [V.am[0x52], V.am[0x53]]].forEach(function (q) { q[0] = screenDir(q[0], right); var p = hist[hist.length - 1]; if (!V.am[CE]) return; if (!p || p.d !== q[0] || p.b !== q[1]) { if (p && !p.d && !p.b) hist.pop(); hist.push({ d: q[0], b: q[1], nw: p ? q[1] & ~p.b : q[1], t: now }); if (hist.length > 40) hist.shift(); follow(ch, norm(q[0], right)); } }); }
    var w = special(0, V.a, V.am); if (w) { hist.push({ sp: w.n, t: now }); if (V.am[CE]) { var k = ch + ":" + w.n; save.done[k] = (save.done[k] || 0) + 1; dirty = 1; } } special(1, V.b, V.bm);
    // 当たりと連続技
    [V.b, V.a].forEach(function (d, i) { var s = S[i ? 0 : 1], h = hpOf(d), n = s.hp - h; s.hp = h; if (n <= 0 || n > 170 || first) return; var by = S[i], stt = d[3], guard = stt === 8, nm = guard ? "ガード" : by.on || DS.tick - by.lit < 40 && by.sp ? by.sp.n : stt === 0x14 ? "投げ" : by.btn || "通常技"; var sp = by.on || DS.tick - by.lit < 40 && by.sp; last = { d: n, n: nm, sp: sp && !guard, t: DS.tick, me: !i, hp: h }; if (i || guard) return; if (combo.live && DS.tick - combo.t < 60) { combo.n++; combo.d += n; } else combo = { n: 1, d: n }; combo.live = true; combo.t = DS.tick; top(ch); });
    if (V.b[3] !== 0xE && V.b[3] !== 0x14 && !V.bm[SF.diz - 0x80 & 127]) { if (combo.live && DS.tick - combo.t > 2) combo.live = false; }
    // 勝ち負け（丸い印がふえた時）
    [V.am[WIN], V.bm[WIN]].forEach(function (n, i) { if (n === wins[i] + 1 && !first) result(V, i === 0); wins[i] = n; });
    // おたすけ
    if (help.demo) { if (V.am[CE]) DS.write(SF.base + 0x80 + CE, 0); used = true; } if (help.dummy) { if (!V.bm[CE]) DS.write(SF.base + STEP + (SF.ce ? SF.ce[0] : 0x80 + CE), SF.ce ? SF.ce[1] : 1); used = true; } if (help.gauge && live(V)) { used = true; if (V.a[SF.gauge] < SF.gmax) DS.write(SF.base + SF.gw, SF.gmax); }
    if (help.free && live(V)) { used = true; if (V.time < 0x98) DS.write(SF.timer, 0x99); calm = V.a[3] === 0 && V.b[3] === 0 ? calm + 1 : 0; if (calm > 12) { [V.a, V.b].forEach(function (d, i) { if (hpOf(d) < FULL && hpOf(d) > 0) { heal(i); S[i].hp = FULL; } }); calm = 0; } }
  }
  function heal(i) { DS.writes(SF.hpw.map(function (o) { return [SF.base + i * STEP + o, FULL]; })); }
  function top(ch) { var L = save.best[ch] || (save.best[ch] = []), nm = (S[0].on && S[0].sp ? S[0].sp.n : ""); if (combo.n < 2) return; if (combo.e) { combo.e.n = combo.n; combo.e.d = combo.d; if (nm) combo.e.s = nm; } else { combo.e = { n: combo.n, d: combo.d, s: nm }; L.push(combo.e); } L.sort(function (x, y) { return y.d - x.d || y.n - x.n; }); if (L.length > 5) L.length = 5; dirty = 1; }
  function result(V, won) { if (V.bm[CE] || !V.am[CE] || help.demo || help.dummy || help.free || help.gauge || used) { used = help.demo || help.dummy || help.free || help.gauge; return; } var a = V.am[0x51], b = V.bm[0x51], R = save.rec[a] || (save.rec[a] = {}), r = R[b] || (R[b] = [0, 0, 0, 0]); r[won ? 0 : 1]++; if (won && hpOf(V.a) === FULL) r[2]++; if (won && last && last.me && last.sp && last.hp === 0) r[3]++; persist(); say(won ? "この しょうぶを きろくした！" : "きろくした．つぎは 勝とう！"); }

  // ---- 部品 ----
  function txt(s, x, y, z, c, a, max) { DK.fitx(s, x, y, z, c || C.ink, a || "left", max || 300, true); }
  function gold(s, x, y, z, a, max) { DK.txt(s, x + 0.7, y + 1, z, "#000", a, "#000", 2.6); var g = DS.g; txt(s, x, y, z, DK.grad(g, 0, y, 0, y + z, C.gold3 ? C.gold3 : SF.turbo ? ["#fff04a", "#ff9a2a", "#ff4ab0"] : ["#fff3a0", "#ffc030", "#e8641c"]), a, max); }
  function back() { DK.put("bk" + SF.key, 0, 0, 320, 240, function (g, w, h) { SF.paint ? SF.paint(g, w, h) : paint(g, w, h); }); }
  function paint(g, w, h) { var R = DK.rnd(4), i; g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#1b0b10", "#45180f", "#1c0a06"]); g.fillRect(0, 0, w, h); for (i = 0; i < 60; i++) { g.globalAlpha = 0.05 + R() * 0.1; g.fillStyle = i & 1 ? "#ff7a2a" : "#000"; g.beginPath(); g.ellipse(R() * w, R() * h, 30 + R() * 70, 1 + R() * 3, 0, 0, 6.3); g.fill(); } g.globalAlpha = 1; }
  function panel(x, y, w, h, o) { o = o || {}; DK.card(x, y, w, h, Object.assign({ c: C.panel, c2: C.panel2, line: C.line, r: SF.turbo ? 2 : 4, key: "p" }, o)); }
  function arrow(n, x, y, z, on, c) {      // n＝テンキーの向き
    var g = DS.g, A = { 6: 0, 9: -1, 8: -2, 7: -3, 4: 4, 1: 3, 2: 2, 3: 1 }; g.save(); g.translate(x, y); g.fillStyle = on ? C.gold : "#0009"; g.beginPath(); g.arc(0, 0, z * 0.56, 0, 6.3); g.fill(); g.strokeStyle = on ? "#fff" : "#fff5"; g.lineWidth = 0.7; g.stroke(); if (n === 5) { g.fillStyle = "#fff6"; g.beginPath(); g.arc(0, 0, z * 0.14, 0, 6.3); g.fill(); g.restore(); return; }
    g.rotate(A[n] * Math.PI / 4); g.scale(z / 12, z / 12); g.fillStyle = on ? "#3a1000" : c || "#fff"; g.beginPath(); g.moveTo(5, 0); g.lineTo(0, -4.4); g.lineTo(0, -1.7); g.lineTo(-4.6, -1.7); g.lineTo(-4.6, 1.7); g.lineTo(0, 1.7); g.lineTo(0, 4.4); g.closePath(); g.fill(); g.restore();
  }
  var BC = ["#6fb8ff", "#ffd23c", "#ff5a4a"];
  function knob(l, x, y, z, s) { var g = DS.g; g.fillStyle = s === undefined ? "#f4f0e8" : BC[s]; g.strokeStyle = "#000a"; g.lineWidth = 0.8; if (l === "K") { DK.rr(g, x - z * 0.5, y - z * 0.5, z, z, z * 0.22); } else { g.beginPath(); g.arc(x, y, z * 0.54, 0, 6.3); } g.fill(); g.stroke(); DS.sys(l, x, y - z * 0.4, z * 0.8, "#1a0c08", "center"); }
  function flip(n, right) { return right ? n : { 1: 3, 2: 2, 3: 1, 4: 6, 5: 5, 6: 4, 7: 9, 8: 8, 9: 7 }[n]; }
  function charge(ch, m, V) { var d = (SF.charge[ch] || {})[m.ch]; if (!d) return null; var c = V.ac, st = c[d[0] - SF.stOff], t = c[d[0]]; if (st === SF.after) return 2; if (SF.on.indexOf(st) < 0 && st !== SF.full) return 0; return st === SF.full && t === 0 || !SF.turbo && t === 0 ? 1.5 : Math.min(1, 1 - t / d[1]); }
  function cmd(m, x, y, z, right, q, V) {      // 出し方を絵で．q＝いま入っている数
    var c = m.c, i = 0, k = 0, g = DS.g, s = z * 1.14; if (c.slice(0, 3) === "360") { g.strokeStyle = q ? C.gold : "#fff"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, z * 0.55, 0.3, 5.7); g.stroke(); g.fillStyle = g.strokeStyle; g.beginPath(); g.moveTo(x + z * 0.8, y - z * 0.1); g.lineTo(x + z * 0.25, y - z * 0.25); g.lineTo(x + z * 0.62, y - z * 0.72); g.fill(); [6, 2, 4, 8].forEach(function (n, j) { g.fillStyle = j < q ? C.gold : "#0008"; g.fillRect(x - 6 + j * 3.2, y - 1.2, 2.4, 2.4); }); x += s + 3; txt("1回転", x - z * 0.4, y - 5, 9, C.ink, "left", 32); x += 33; i = 3; }
    for (; i < c.length; i++) {
      var t = c[i]; if (t === "[") { var n = +c[i + 1], v = V ? charge(who ? -1 : V.am[0x51], m, V) : null; arrow(flip(n, right), x, y, z, v >= 1.5 || v === 1.5); DK.rr(g, x - z * 0.62, y - z * 0.62, z * 1.24, z * 1.24, 3); g.strokeStyle = C.gold; g.lineWidth = 1; g.stroke(); txt("ため", x + z * 0.75, y - 4.6, 8.5, C.gold, "left", 18); x += z * 1.3 + 21; i += 2; }
      else if ("123456789".indexOf(t) >= 0) { arrow(flip(+t, right), x, y, z, k < q); k++; x += s; }
      else if (t === "*") { txt("れんだ", x - z * 0.3, y - 4.8, 9, C.gold, "left", 30); x += 30; } else if (t === "-") {} else { if (i && c[i - 1] !== t && c[i - 1] !== "0") { txt("+", x - z * 0.42, y - z * 0.42, z * 0.75, C.dim); x += z * 0.5; } knob(t, x, y, z); x += s; }
    } return x;
  }
  function face(ch, x, y, w, h, z, toRight, o) {      // 人物の胸から上
    var f = SL.face[ch], g = DS.g; o = o || {}; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = DK.grad(g, 0, y, 0, y + h, o.sky || C.sky); g.fillRect(x, y, w, h); if (!f || !f.c.width) { g.restore(); txt("?", x + w / 2, y + h / 2 - 9, 16, "#0007", "center"); return false; }
    g.imageSmoothingEnabled = false; g.translate(x + w / 2, y); if (f.right !== toRight) g.scale(-1, 1); if (o.gray) g.globalAlpha = 0.45; g.drawImage(f.c, -f.hx * z, (o.top === undefined ? h * 0.38 : o.top) - f.hy * z, 112 * z, 120 * z); g.restore(); return true;
  }
  function history(y) {      // 押したボタンの履歴（右が新しい）
    var g = DS.g, x = 306, i; panel(4, y, 312, 23, { key: "hs" }); g.save(); g.beginPath(); g.rect(6, y + 1, 308, 21); g.clip(); for (i = hist.length - 1; i >= 0 && x > 6; i--) { var h = hist[i]; if (h.sp) { var w = Math.min(110, DK.fitw(h.sp, 10) + 12); x -= w; DK.rr(g, x, y + 3.5, w - 3, 16, 3); g.fillStyle = C.hot; g.fill(); txt(h.sp, x + w / 2 - 1.5, y + 6, 10, "#fff", "center", w - 8); x -= 2; continue; } var bs = []; [1, 2, 4, 16, 32, 64].forEach(function (b, k) { if (h.b & b) bs.push([k < 3 ? "P" : "K", k % 3]); }); if (!h.d && !bs.length) continue; var tw = (h.d ? 14 : 0) + bs.length * 12 + 2; x -= tw; var q = x + 6; if (h.d) { arrow(norm(h.d, true), q, y + 11.5, 12); q += 13; } bs.forEach(function (b) { knob(b[0], q, y + 11.5, 11, b[1]); q += 12; }); }
    g.restore(); if (!hist.length) txt(DS.V.am && DS.V.am[CE] ? "押した ボタンが ここに ならびます" : "コンピューターが たたかっています", 160, y + 6, 10, C.dim, "center");
  }
  function note(x, y, w) { if (msgT <= 0) return false; DK.rr(DS.g, x, y, w, 17, 3); DS.g.fillStyle = C.gold; DS.g.fill(); txt(msg, x + w / 2, y + 3.4, 10.5, "#2a0c02", "center", w - 8); return true; }

  // ---- 1．しあい ----
  function gauge(i, V) {
    var g = DS.g, d = i ? V.b : V.a, m = i ? V.bm : V.am, x = i ? 166 : 4, h = hpOf(d), diz = m[SF.diz - 0x80] === 1, st = SF.turbo ? m[SF.stun - 0x80] : d[SF.stun], s = S[i]; panel(x, 3, 150, 35, { key: "g" + (diz ? 1 : 0), line: diz ? "#fff36a" : C.line });
    face(m[0x51], i ? x + 119 : x + 2, 5, 29, 31, 0.9, !i); var bx = i ? x + 5 : x + 35, bw = 80; txt(NAME[m[0x51]] || "", i ? bx + bw : bx, 5.5, 10, i ? C.you : C.me, i ? "right" : "left", 56); DS.sys(String(h), i ? bx : bx + bw, 5.5, 10, "#fff", i ? "left" : "right");
    g.fillStyle = "#000"; g.fillRect(bx - 1, 17, bw + 2, 8); g.fillStyle = "#7a1010"; g.fillRect(bx, 18, bw, 6); var w = bw * h / FULL; g.fillStyle = h < 45 ? (DS.tick & 4 ? "#ff5030" : "#ffb040") : DK.grad(g, 0, 18, 0, 24, ["#fff09a", "#ffc21c"]); g.fillRect(i ? bx : bx + bw - w, 18, w, 6);
    if (diz) { txt("ピヨリ中！", bx + bw / 2, 26.5, 9.5, DS.tick & 2 ? "#fff36a" : "#fff", "center", bw); return; }
    var r = Math.min(1, st / lim(d)), n = 10, k; for (k = 0; k < n; k++) { g.fillStyle = k / n < r ? (r > 0.66 ? "#ff4a7a" : r > 0.33 ? "#ffb03a" : "#8ad8ff") : "#ffffff1c"; g.fillRect(i ? bx + 26 + k * 5.4 : bx + bw - 26 - (k + 1) * 5.4 + 1, 27.5, 4.2, 5); } txt("ピヨリ", i ? bx : bx + bw, 26, 7.5, C.dim, i ? "left" : "right", 25);
  }
  function drawFight(V) {
    var g = DS.g, on = SF.fight(V), N = SL.snap, X = 4, Y = 41, W = 312, H = 124; back(); if (!on) return title();
    gauge(0, V); gauge(1, V); g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip(); var top0 = 72; if (N) { N.P.forEach(function (p) { top0 = Math.min(top0, p.y - 112); }); N.shots.forEach(function (p) { top0 = Math.min(top0, p.y - 20); }); } top0 = Math.max(12, top0); pan += (top0 - pan) * 0.3;
    var ox = X + 28, oy = Y - pan, fy = oy + 176; g.fillStyle = DK.grad(g, 0, fy - 150, 0, fy, C.sky); g.fillRect(X, Y, W, H); g.fillStyle = DK.grad(g, 0, fy, 0, fy + 30, C.floor); g.fillRect(X, fy, W, 60); g.strokeStyle = C.seam; g.lineWidth = 0.7; for (var i = -8; i < 26; i++) { var cam = N ? N.cam : 128, q = i * 32 - (cam % 32) + ox; g.globalAlpha = 0.25; g.beginPath(); g.moveTo(q, fy); g.lineTo(q, fy - 150); g.stroke(); g.globalAlpha = 0.8; g.beginPath(); g.moveTo(q, fy); g.lineTo(160 + (q - 160) * 1.3, fy + 30); g.stroke(); } for (i = 1; i < 6; i++) { g.globalAlpha = 0.18; g.beginPath(); g.moveTo(X, fy - i * 32); g.lineTo(X + W, fy - i * 32); g.stroke(); } g.globalAlpha = 1;
    if (N) {
      g.imageSmoothingEnabled = false; g.globalAlpha = box ? 0.9 : 1; g.drawImage(N.c, ox, oy, 256, 224); g.globalAlpha = 1; if (box) { N.P.concat(N.shots).forEach(function (p) { p.boxes.forEach(function (b) { var c = { h: ["#4dff7a", 0.24], w: ["#ffe14a", 0.3], a: ["#ff2a3a", 0.45], p: ["#58c8ff", 0] }[b[4]], x = b[0] - N.cam + ox, y = b[1] + oy, w = b[2] - b[0], h = b[3] - b[1]; g.fillStyle = c[0]; g.globalAlpha = c[1]; if (c[1]) g.fillRect(x, y, w, h); g.globalAlpha = 0.95; g.strokeStyle = c[0]; g.lineWidth = b[4] === "a" ? 1.6 : 0.8; g.strokeRect(x, y, w, h); g.globalAlpha = 1; }); });
        var a = N.P[0], b = N.P[1], dx = Math.abs(a.x - b.x), yy = oy + 197, x1 = a.x - N.cam + ox, x2 = b.x - N.cam + ox; if (yy < Y + H - 5) { g.strokeStyle = "#fff"; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x1, yy); g.lineTo(x2, yy); g.moveTo(x1, yy - 2); g.lineTo(x1, yy + 2); g.moveTo(x2, yy - 2); g.lineTo(x2, yy + 2); g.stroke(); } }
    }
    g.restore(); g.strokeStyle = C.line; g.lineWidth = 1.4; g.strokeRect(X, Y, W, H);
    // 凡例
    if (box) [["攻撃", "#ff2a3a"], ["やられ", "#4dff7a"], ["体", "#58c8ff"]].forEach(function (q, i) { g.fillStyle = "#0008"; g.fillRect(X + 3, Y + 4 + i * 11, 36, 10); g.fillStyle = q[1]; g.fillRect(X + 5, Y + 6 + i * 11, 6, 6); DS.sys(q[0], X + 13, Y + 5 + i * 11, 7.5, "#fff"); }); else { txt("さわると 当たり判定", X + 5, Y + 5, 8.5, "#fff", "left", 90); }
    // 当たりの知らせ
    if (combo.n > 1 && DS.tick - combo.t < 50) { gold(combo.n + " れんぞく！", X + W - 6, Y + 4, 17, "right", 110); txt("ダメージ " + combo.d, X + W - 6, Y + 24, 10.5, "#fff", "right"); } else if (last && DS.tick - last.t < 34) { txt(last.n, X + W - 6, Y + 5, 10.5, last.me ? C.me : C.you, "right", 130); gold("-" + last.d, X + W - 6, Y + 18, 16, "right"); }
    [0, 1].forEach(function (i) { var s = S[i]; if (i && s.sp && DS.tick - s.lit < 26) { var w = DK.fitw(s.sp.n, 11) + 12; DK.rr(g, 160 - w / 2, Y + H - 19, w, 16, 3); g.fillStyle = "#c02848"; g.fill(); txt(s.sp.n, 160, Y + H - 16.6, 11, "#fff", "center"); } });
    DS.hit("box", X, Y, W, H); if (!note(4, 170, 312)) history(168); var fl = [["けいこ場", help.dummy || help.free || help.demo || help.gauge]]; if (SF.gauge) zero2(V); else if (fl[0][1]) { txt([help.free ? "体力と 時間 もどる" : "", help.dummy ? "相手は かかし" : "", help.demo ? "お手本 中" : "", help.gauge ? "ゲージ 満タン" : ""].filter(Boolean).join("・"), 160, 196, 10, C.gold, "center", 300); } else foot(V);
  }
  function zero2(V) {      // スーパーコンボのゲージ（3 本まで たまる）
    var g = DS.g; [V.a, V.b].forEach(function (d, i) { var v = d[SF.gauge], L = Math.floor(v / (SF.gmax / 3)), x = i ? 164 : 6, k; gold(String(L), i ? 304 : 15, 191, 19, "center"); for (k = 0; k < 3; k++) { var w = 40, q = Math.max(0, Math.min(1, v / (SF.gmax / 3) - k)), bx = i ? x + 88 - k * 44 : x + 20 + k * 44; g.fillStyle = "#000"; g.fillRect(bx, 197, w, 9); g.fillStyle = q >= 1 ? (L === 3 && DS.tick & 4 ? "#fff" : ["#3cc8ff", "#58e060", "#ffc83a"][k]) : "#c8503c"; g.fillRect(i ? bx + 1 + (w - 2) * (1 - q) : bx + 1, 198, (w - 2) * q, 7); } });
  }
  function foot(V) {      // ひとこと：ため の様子か，間合い
    var m = list(V.am[0x51]).filter(function (q) { return q.ch; }), x = 8; if (m.length && V.am[CE]) { m.forEach(function (q) { var v = charge(V.am[0x51], q, V); if (v === null) return; meter(q, v, x, 194, 100); x += 104; }); return; } txt(V.am[CE] ? "さわって 当たり判定を かくす／だす" : "見本の たたかいも のぞけます", 160, 196, 9.5, C.dim, "center");
  }
  function meter(q, v, x, y, w) { var g = DS.g, full = v >= 1.5; txt(q.n, x, y - 1, 8.5, full ? C.gold : C.ink, "left", w - 2); g.fillStyle = "#000"; g.fillRect(x, y + 10, w - 4, 6); g.fillStyle = full ? (DS.tick & 2 ? "#fff" : C.gold) : C.hot; g.fillRect(x + 1, y + 11, (w - 6) * Math.min(1, v), 4); }
  function title() {
    var g = DS.g; DK.put("tt" + SF.key, 0, 0, 320, 214, function (g) { SF.title2 ? SF.title2(g) : dusk(g); }); gold(SF.head || (SF.turbo ? "HYPER 2画面 道場" : "2画面 道場"), 160, 24, 24, "center", 280); var n = SF.order.length, w = n > 12 ? 34 : n > 8 ? 48 : 70, i; SF.order.forEach(function (ch, i) { var c = n > 12 ? 9 : n > 8 ? 6 : 4, x = 160 - c * w / 2 + i % c * w, y = 64 + (i / c | 0) * 50; face(ch, x + 2, y, w - 4, 46, 1, i % c < c / 2); g.strokeStyle = C.line; g.lineWidth = 1; g.strokeRect(x + 2, y, w - 4, 46); });
    DK.rr(g, 14, 168, 292, 40, 4); g.fillStyle = "#000a"; g.fill(); txt("たたかいが はじまると，当たり判定と ピヨリの", 160, 173, 11, "#fff", "center"); txt("たまり方が 見えます．技の 出し方は「わざ」に", 160, 189, 11, "#fff", "center");
  }
  function dusk(g) { var R = DK.rnd(9), i; g.fillStyle = DK.grad(g, 0, 0, 0, 214, ["#2a0c14", "#8a2c14", "#f0902c", "#ffd070"]); g.fillRect(0, 0, 320, 214); g.fillStyle = "#fff0b0"; g.globalAlpha = 0.8; g.beginPath(); g.arc(232, 150, 34, 0, 6.3); g.fill(); g.globalAlpha = 1; g.fillStyle = "#5a1a10"; for (i = 0; i < 26; i++) { g.globalAlpha = 0.25; g.beginPath(); g.ellipse(R() * 320, 30 + R() * 130, 40 + R() * 60, 2 + R() * 4, 0, 0, 6.3); g.fill(); } g.globalAlpha = 1; g.fillStyle = "#1c0808"; [[96, 150, 70], [96, 128, 50], [96, 108, 32]].forEach(function (q) { g.beginPath(); g.moveTo(q[0] - q[2], q[1] + 6); g.quadraticCurveTo(q[0] - q[2] * 0.6, q[1], q[0] - q[2] * 0.5, q[1] - 14); g.lineTo(q[0] + q[2] * 0.5, q[1] - 14); g.quadraticCurveTo(q[0] + q[2] * 0.6, q[1], q[0] + q[2], q[1] + 6); g.fill(); g.fillRect(q[0] - q[2] * 0.45, q[1], q[2] * 0.9, 20); }); g.fillRect(0, 164, 320, 50); }

  // ---- 2．わざ ----
  function drawMoves(V) {
    var g = DS.g, on = SF.fight(V), ch = on ? (who ? V.bm : V.am)[0x51] : (recCh >= 0 ? recCh : 0), right = on && !who ? !!(V.a[0x14] & 0x40) : true, L = list(ch), i; back(); panel(4, 4, 84, 180); face(ch, 7, 7, 78, 116, 1.25, right, { top: 38 }); gold(NAME[ch], 46, 128, 15, "center", 76); if (on) DK.btn("who", 9, 151, 74, 28, who ? "じぶんの 技" : "相手の 技", false, { c: C.tabOff, c2: C.tabOff2, line: C.line, ink: C.tabInk, z: 11 }); else { DK.btn("prev", 9, 151, 34, 28, "◀", false, { c: C.tabOff, c2: C.tabOff2, ink: C.tabInk }); DK.btn("next", 49, 151, 34, 28, "▶", false, { c: C.tabOff, c2: C.tabOff2, ink: C.tabInk }); }
    var rh = Math.min(58, 180 / L.length), slim = rh < 38; L.forEach(function (m, i) {
      if (slim) return slimRow(m, 4 + i * rh, rh, ch, on, right, V); var y = 4 + i * rh, s = S[who], lit = on && s.sp === m && DS.tick - s.lit < 22, q = seq[m.n], n = !who && on && q && now - q.t < 330 ? q.i : 0, dn = save.done[ch + ":" + m.n] || 0; panel(92, y, 224, rh - 4, lit ? { c: C.gold, c2: C.hot, key: "lit", line: "#fff" } : {}); txt(m.n, 99, y + 5, 12, lit ? "#2a0c02" : C.ink, "left", m.a && (!m.at || SF.turbo) ? 118 : 160); if (m.a && (!m.at || SF.turbo)) txt(m.a, 222, y + 6.5, 8.5, lit ? "#2a0c02" : C.dim, "left", 48);
      cmd(m, 109, y + rh * 0.62, rh > 50 ? 18 : 15, right, n, on && !who ? V : null); if (m.ch && on && !who) { var v = charge(ch, m, V); if (v !== null) { var bx = 212, by = y + rh * 0.62 - 4; g.fillStyle = "#000"; g.fillRect(bx, by, 52, 8); g.fillStyle = v >= 1.5 ? (DS.tick & 2 ? "#fff" : C.gold) : C.hot; g.fillRect(bx + 1, by + 1, 50 * Math.min(1, v), 6); } }
      if (dn) { DK.star(277, y + rh * 0.55, 6.5, lit ? "#fff" : C.gold); txt(String(dn), 286, y + rh * 0.55 - 6, 12, lit ? "#2a0c02" : "#fff", "left", 28); } else txt("まだ", 306, y + rh * 0.55 - 5, 9.5, C.dim, "right");
    });
    if (!note(4, 190, 312)) history(187);
  }

  function slimRow(m, y, rh, ch, on, right, V) {      // 技が多い人物：1つを1行で
    var s = S[who], lit = on && s.sp === m && DS.tick - s.lit < 22, q = seq[m.n], n = !who && on && q && now - q.t < 330 ? q.i : 0, dn = save.done[ch + ":" + m.n] || 0, h = rh - 3, my = y + h / 2, long = m.c.length > 7, z = long ? 9 : Math.min(13, h * 0.72), ink = lit ? "#2a0c02" : m.s ? C.gold : C.ink, g = DS.g;
    panel(92, y, 224, h, lit ? { c: C.gold, c2: C.hot, key: "lit", line: "#fff" } : m.s ? { c: C.sup || "#4a1020", c2: C.sup2 || "#24060e", key: "su" } : {}); txt(m.n, 97, my - 5.6, 10, ink, "left", long ? 78 : 94); cmd(m, long ? 184 : 200, my, z, right, n, on && !who ? V : null);
    if (m.ch && on && !who) { var v = charge(ch, m, V); if (v !== null) { g.fillStyle = "#000"; g.fillRect(97, y + h - 4, 90, 3); g.fillStyle = v >= 1.5 ? (DS.tick & 2 ? "#fff" : C.gold) : C.hot; g.fillRect(97, y + h - 4, 90 * Math.min(1, v), 3); } } if (dn) txt("★" + dn, 313, my - 5, 9, lit ? "#2a0c02" : C.gold, "right", 26);
  }

  // ---- 3．けいこ ----
  var OPT = SF.opts || [["dummy", "相手を かかしに", "コンピューターが 動きを 止めます"], ["free", "体力と 時間を もどす", "ひと息 つくと 満タンに．時間は 止まる"], ["next", "つぎの 一発で ピヨる", "相手が ふらふらに なる 手前へ"], ["demo", "お手本を 見る", "コンピューターが かわりに たたかう"]];
  function drawGym(V) {
    var g = DS.g, on = SF.fight(V), ch = on ? V.am[0x51] : (recCh >= 0 ? recCh : 0); back(); OPT.forEach(function (o, i) { var y = 4 + i * 46, k = help[o[0]]; panel(4, y, 172, 42, k ? { c: C.gold, c2: C.hot, key: "on", line: "#fff" } : { key: "of" }); txt(o[1], 34, y + 7, 12, k ? "#2a0c02" : C.ink, "left", 138); txt(o[2], 34, y + 24, 8.5, k ? "#4a1a04" : C.dim, "left", 138); g.beginPath(); g.arc(19, y + 21, 8.5, 0, 6.3); g.fillStyle = k ? "#fff" : "#0008"; g.fill(); g.strokeStyle = k ? "#c02818" : C.line; g.lineWidth = 1.5; g.stroke(); if (k) { g.strokeStyle = "#c02818"; g.lineWidth = 3; g.beginPath(); g.moveTo(14.5, y + 21); g.lineTo(18, y + 25); g.lineTo(24, y + 16.5); g.stroke(); } DS.hit("op:" + o[0], 4, y, 172, 44); });
    panel(180, 4, 136, 70); txt("いまの れんぞく", 248, 8, 9.5, C.dim, "center"); if (combo.n) { gold(String(combo.n), 212, 21, 34, "center"); txt("ヒット", 212, 58, 9, C.ink, "center"); gold(String(combo.d), 276, 26, 26, "center"); txt("ダメージ", 276, 58, 9, C.ink, "center"); } else txt("なぐって みよう", 248, 34, 11, C.ink, "center");
    panel(180, 78, 136, 106); txt(NAME[ch] + "の れんぞく技 番付", 248, 82, 9.5, C.gold, "center", 126); var L = save.best[ch] || []; for (var i = 0; i < 5; i++) { var e = L[i], y = 96 + i * 17; txt(String(i + 1), 188, y + 1, 10, C.dim); if (e) { txt(e.n + "ヒット", 200, y, 11, "#fff", "left", 42); txt(String(e.d), 312, y, 12, C.gold, "right"); if (e.s) txt(e.s, 243, y + 2, 8, C.ink, "left", 46); } else txt("- - -", 248, y + 1, 9.5, C.dim, "center"); }
    if (!note(4, 191, 312)) txt("けいこ中の 勝ち負けは 戦績に 入りません", 160, 195, 9.5, C.dim, "center");
  }
  function option(k) {
    var V = DS.V; if (!SF.fight(V)) return say("たたかいが はじまってから さわってね"); if (k === "next") { if (V.b[3] === 0xE || V.bm[SF.diz - 0x80] === 1) return say("相手が 立ってから さわってね"); var a = SF.base + STEP; DS.writes(SF.dizzy ? SF.dizzy(a, lim(V.b)) : SF.turbo ? [[a + SF.stunT, 0x58], [a + SF.stunT + 1, 2], [a + SF.stun, SF.lim - 1]] : [[a + SF.stunT, 0xFA], [a + SF.stun, SF.lim - 1]]); used = true; return say("いまだ！ 一発 当てると ピヨります", 60); }
    if (!help[k]) { if (k === "gauge" && !V.am[CE]) return say("見本の たたかいでは つかえません"); if (k === "dummy" && V.bm[CE]) return say("2人の たたかいでは つかいません"); if (k === "demo" && V.bm[CE] && !help.dummy) return say("1人で たたかう ときに つかえます"); if (k !== "demo" && !V.am[CE] && !help.demo || k === "demo" && !V.am[CE]) return say("見本の たたかいでは つかえません"); }
    help[k] = !help[k]; if (!help[k]) { if (k === "dummy") { DS.write(SF.base + STEP + (SF.ce ? SF.ce[0] : 0x80 + CE), SF.ce ? SF.ce[2] : 0); V.bm[CE] = 0; } if (k === "demo") { DS.write(SF.base + 0x80 + CE, 1); V.am[CE] = 1; } } used = true; say(help[k] ? { dummy: "相手が かかしに なった！", free: "のびのび けいこ！", demo: "お手本を どうぞ", gauge: "スーパーコンボ 使いほうだい！" }[k] : "もとに もどした"); DS.buzz(15);
  }

  // ---- 4．戦績 ----
  function drawRec(V) {
    var g = DS.g, ch = recCh >= 0 ? recCh : SF.fight(V) && V.am[0x51] < 12 ? V.am[0x51] : 0, R = save.rec[ch] || {}, t = [0, 0, 0, 0]; back(); Object.keys(R).forEach(function (k) { R[k].forEach(function (v, i) { t[i] += v; }); }); panel(4, 4, 312, 48); face(ch, 44, 7, 46, 42, 1.1, true); DK.btn("prev", 8, 10, 30, 36, "◀", false, { c: C.tabOff, c2: C.tabOff2, ink: C.tabInk }); DK.btn("next", 282, 10, 30, 36, "▶", false, { c: C.tabOff, c2: C.tabOff2, ink: C.tabInk }); gold(NAME[ch], 98, 9, 15, "left", 90); txt("ラウンドの 勝ち負け", 98, 31, 9, C.dim, "left", 90); gold(t[0] + "勝", 232, 8, 16, "right"); txt(t[1] + "敗", 274, 11, 12, C.ink, "right"); txt("パーフェクト " + t[2] + "　技で とどめ " + t[3], 274, 32, 8.5, C.ink, "right", 90);
    var n = SF.order.length, c = n > 8 ? 6 : 4, w = 312 / c, h = n > 12 ? 43 : 66, f = n > 12 ? 20 : 38; SF.order.forEach(function (o, i) { var x = 4 + i % c * w, y = 56 + (i / c | 0) * (h + 3), r = R[o]; panel(x, y, w - 3, h, { key: "r" }); face(o, x + 2, y + 2, w - 7, f, 1, false, { gray: !r, top: n > 12 ? 11 : undefined }); txt(NAME[o], x + (w - 3) / 2, y + f + 2.5, 8.5, C.ink, "center", w - 8); if (r) { txt(r[0] + "勝 " + r[1] + "敗", x + (w - 3) / 2, y + f + (n > 12 ? 11.5 : 14), n > 12 ? 9 : 10, r[0] >= r[1] ? C.gold : C.you, "center", w - 8); if (r[2]) DK.star(x + w - 11, y + 9, 6, "#fff36a"); } else txt("まだ", x + (w - 3) / 2, y + f + (n > 12 ? 12 : 15), n > 12 ? 8 : 9, C.dim, "center"); });
    if (!note(4, 194, 312)) txt("★は パーフェクトで 勝った 相手", 160, 197, 9, C.dim, "center");
  }
  function turn(d) { var c = recCh >= 0 ? recCh : SF.fight(DS.V) ? DS.V.am[0x51] : 0, i = SF.order.indexOf(c); recCh = SF.order[(i + d + SF.order.length) % SF.order.length]; }

  DS.dbg = function () { var V = DS.V; return { fight: SF.fight(V), ch: [V.am[0x51], V.bm[0x51]], hp: [hpOf(V.a), hpOf(V.b)], st: [V.a[3], V.b[3]], combo: combo, last: last, sp: S.map(function (s) { return s.sp && s.sp.n; }), help: help, rec: save.rec, done: save.done, best: save.best, faces: Object.keys(SL.face), ce: [V.am[CE], V.bm[CE]], time: V.time, stun: SF.turbo ? V.bm[SF.stun - 0x80] : V.b[SF.stun], msg: msg, hist: hist.slice(-8).map(function (h) { return h.sp || h.d + "/" + h.b; }).join(" ") }; };
  function zero(n) { var a = []; while (a.length < n) a.push(0); return a; }
  DS.start({
    font: { rows: [], daku: "none" }, assets: {},
    init: function (V) { ["a", "b"].forEach(function (k) { V[k] = V[k] || zero(0x60); V[k + "m"] = V[k + "m"] || zero(0x80); V[k + "c"] = V[k + "c"] || zero(0x30); }); V.time = V.time || 0; },
    update: update, closed: function () { persist(); },
    draw: function (g, V) { if (msgT > 0) msgT--; if (dirty && DS.tick % 60 === 0) persist(); [drawFight, drawMoves, drawGym, drawRec][tab](V); DK.tabs(TABS, tab, { bg: C.bar, on: C.tabOn, on2: C.tabOn2, off: C.tabOff, off2: C.tabOff2, inkOn: "#2a0a00", inkOff: C.tabInk, line: C.bar, z: 13 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); who = 0; } else if (id === "box") box = !box; else if (id === "who") who = 1 - who; else if (id === "prev") turn(-1); else if (id === "next") turn(1); else if (id.indexOf("op:") === 0) option(id.slice(3)); }
  });
})();
