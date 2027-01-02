/* ドクターマリオ（スーパーファミコン）2画面目：診察室の机．ウイルスとカプセルの絵は，遊んでいるゲームの VRAM から写す
 *  しんさつ … ビンの写し，ウイルスごとの「あと何こ」，いま落としたらどうなるか，ホールド，しょほうせん（おすすめの置き場所．押した時だけ），色ごとの残り
 *  カルテ … レベルと速さごとの，いちばん少ないカプセル数と，いちばん短い時間
 * マスの値：$81〜$83 ウイルス，$18＋色 左半分，$1C 右半分，$10 上半分，$14 下半分，色だけ＝かけら．色は下の 2 ビット（1 赤，2 黄，3 青）
 * 落ちているカプセルの番号（$0317 の下 4 ビット）：左の色×4＋右の色（どちらも 0 赤 1 黄 2 青．ただし番号の付け方は CODE の表のとおり）．上の 4 ビットが 1 なら縦（左が下，右が上） */
(function () {
  "use strict";
  var K = window.DK, TABS = ["しんさつ", "カルテ"], tab = +(DS.q.get("tab") || 0), INK = "#123848", COL = ["", "#e83848", "#f0c010", "#28a8f0"], CODE = [[0, 2, 3], [4, 5, 7], [8, 9, 10]], SPEED = ["LOW", "MED", "HI"];
  var save = Object.assign({ num: true, rec: {}, kill: 0, clear: 0, holds: 0, chain: 0, sp: -1 }, DS.load("drmariosfc_ds", {}));
  function persist() { DS.save("drmariosfc_ds", save); }
  var hold = null, used = false, msg = "", msgT = 0, flash = 0, art = null, tiles = {}, asking = false, age = 0, sess = null, ptr = -1, vy = [0, 0], lastY = null, plan = null, memo = {}, NOGUARD = !!DS.q.get("noguard");
  function say(s) { msg = s; msgT = 38; }

  // ---- ビン ----
  function board(V) { var b = V.field; if (!b || b.length < 272 || b[0] !== 0x3A || b[9] !== 0x3A || b[257] !== 0x3A) return null; var o = []; for (var r = 0; r < 16; r++) for (var c = 0; c < 8; c++) { var v = b[r * 16 + 1 + c]; o.push(v >= 0x40 && v < 0x80 ? 0 : v); } return o; }
  function on(V) { return V.ph >= 4 && V.ph < 12 && board(V); }
  function dec(cap) { for (var a = 0; a < 3; a++) for (var b = 0; b < 3; b++) if (CODE[a][b] === (cap & 15)) return [a + 1, b + 1]; return null; }      // → [左（縦なら下）の色，右（縦なら上）の色]
  function vir(v) { return v >= 0x80; }
  function settle(f) {
    for (var mv = true; mv;) { mv = false; for (var r = 14; r >= 0; r--) for (var c = 0; c < 8; c++) { var i = r * 8 + c, v = f[i], k = v & 0x1C; if (!v || vir(v) || k === 0x1C || k === 0x10 || f[i + 8]) continue; if (k === 0x18) { if (c > 6 || f[i + 9]) continue; f[i + 8] = v; f[i + 9] = f[i + 1]; f[i] = f[i + 1] = 0; } else { f[i + 8] = v; f[i] = 0; if (k === 0x14) { f[i] = f[i - 8]; f[i - 8] = 0; } } mv = true; } }
  }
  function lines(f) { var kill = {}, any = false; for (var r = 0; r < 16; r++) for (var c = 0; c < 8; c++) { var i = r * 8 + c, q = f[i] & 3; if (!f[i]) continue; [[0, 1], [1, 0]].forEach(function (d) { var l = [i], y = r + d[0], x = c + d[1]; while (y < 16 && x < 8 && f[y * 8 + x] && (f[y * 8 + x] & 3) === q) { l.push(y * 8 + x); y += d[0]; x += d[1]; } if (l.length > 3) { any = true; l.forEach(function (p) { kill[p] = 1; }); } }); } return any ? kill : null; }
  // 消えて，落ちて，また消える……を最後まで．n＝れんさ，v＝消えるウイルスの数，cells＝もとの場所のうち 1 回めに消える所
  function simulate(f0) {
    var f = f0.slice(), n = 0, v = 0, cells = null, k; while ((k = lines(f))) { n++; if (!cells) cells = k; Object.keys(k).map(Number).forEach(function (p) { var w = f[p], t = w & 0x1C; if (vir(w)) { v++; return; } var q = t === 0x18 ? p + 1 : t === 0x1C ? p - 1 : t === 0x10 ? p + 8 : t === 0x14 ? p - 8 : -1; if (q >= 0 && !k[q]) f[q] &= 3; }); Object.keys(k).forEach(function (p) { f[p] = 0; }); settle(f); } return { n: n, v: v, f: f, cells: cells };
  }
  // 列 c（左の列）に，横（rot 0：a 左 b 右）か縦（rot 1：a 下 b 上）で落とす
  function put(f, c, rot, a, b) { var r = -1, g = f.slice(); if (rot === 0) { if (c > 6) return null; while (r < 15 && !f[(r + 1) * 8 + c] && !f[(r + 1) * 8 + c + 1]) r++; if (r < 0) return null; g[r * 8 + c] = 0x18 | a; g[r * 8 + c + 1] = 0x1C | b; return { f: g, at: [r * 8 + c, r * 8 + c + 1] }; } while (r < 15 && !f[(r + 1) * 8 + c]) r++; if (r < 1) return null; g[r * 8 + c] = 0x14 | a; g[r * 8 - 8 + c] = 0x10 | b; return { f: g, at: [r * 8 + c, r * 8 - 8 + c] }; }
  // ウイルスごとに，あと何こ同じ色を置けば消えるか（縦・横の 4 マスの窓のうち，ほかの色が無いもので最小）
  function need(f) {
    var o = {}; for (var i = 0; i < 128; i++) if (vir(f[i])) { var q = f[i] & 3, r = i >> 3, c = i & 7, best = 9; [[0, 1], [1, 0]].forEach(function (d) { for (var s = -3; s < 1; s++) { var m = 0, ok = true; for (var k = 0; k < 4; k++) { var y = r + d[0] * (s + k), x = c + d[1] * (s + k); if (y < 0 || y > 15 || x < 0 || x > 7) { ok = false; break; } var w = f[y * 8 + x]; if (!w) m++; else if ((w & 3) !== q) { ok = false; break; } } if (ok) best = Math.min(best, m); } }); o[i] = best; } return o;
  }
  function falling(V) { if (V.ph !== 5) return null; var c = dec(V.cap), x0 = V.men ? 60 : 124, x = (V.x - x0) / 8 + 3, y = (V.y - 84) / 8; return c && x > -0.5 && x < 8 && y >= 0 && y < 17 ? { a: c[0], b: c[1], rot: V.cap >> 4 & 1, c: Math.round(x), r: Math.floor(y), code: V.cap & 15 } : null; }

  // ---- ホールド ----  色だけを入れ替える（場所と向きはそのまま）．書くのは $0317 の 1 バイトだけ．はじめから 1 つ入っている
  function tryHold(V) {
    var f = on(V); if (!f || V.men) return say("ひとり用の ゲーム中に つかえます"); if (used) return say("つぎの カプセルまで まってね"); var p = falling(V); if (!p || hold === null) return say("いまは できません");
    var d = 0, q = p.r; while (q + d < 15 && !f[(q + d + 1) * 8 + p.c] && (p.rot || !f[(q + d + 1) * 8 + p.c + 1])) d++; if (!NOGUARD && d <= Math.max(vy[0], vy[1]) * 3) return say("ちゃくち寸前は できません");
    var was = p.code; DS.write(0x7E0317, V.cap & 0xF0 | hold); V.cap = V.cap & 0xF0 | hold; hold = was; used = true; plan = null; flash = 10; save.holds++; DS.buzz(20);
  }
  function fresh() { return CODE[Math.random() * 3 | 0][Math.random() * 3 | 0]; }

  // ---- しょほうせん ----
  // 盤面の良さ：かけらが少なく，ウイルスのまわりに同じ色がそろい，上がふさがれず，低いほど良い．重みは，自動で何回も治療させて決めた
  function score(f) {
    var s = 0, i, c, r; for (i = 0; i < 128; i++) if (f[i] && !vir(f[i])) s -= 2.5;
    for (i = 0; i < 128; i++) if (vir(f[i])) { var q = f[i] & 3, best = -8; r = i >> 3; c = i & 7; for (var k = 0; k < 2; k++) for (var z = -3; z < 1; z++) { var m = 0, ok = true, air = 0; for (var t = 0; t < 4; t++) { var y = r + (k ? 0 : z + t), x = c + (k ? z + t : 0); if (y < 0 || y > 15 || x < 0 || x > 7) { ok = false; break; } var w = f[y * 8 + x]; if (!w) { m++; if (k && y < 15 && !f[y * 8 + 8 + x]) air++; } else if ((w & 3) !== q) { ok = false; break; } } if (ok) best = Math.max(best, [0, 14, 6, 2, 0][m] - air * 1.5); } for (var y2 = r - 1; y2 >= 0; y2--) { var u = f[y2 * 8 + c]; if (u && !vir(u) && (u & 3) !== q) best -= 3; } s += best; }
    for (c = 0; c < 8; c++) for (r = 0; r < 16; r++) if (f[r * 8 + c]) { s -= Math.pow(Math.max(0, 7 - r), 2) * (c > 2 && c < 5 ? 2 : 1); break; } return s;
  }
  function tries(a, b) { return a === b ? [[0, a, b], [1, a, b]] : [[0, a, b], [0, b, a], [1, a, b], [1, b, a]]; }
  function prescribe(V) {      // いまのカプセルと つぎのカプセルの 2 手を全部ためす
    if (plan) { plan = null; return; } var f = on(V), p = f && falling(V); if (!p) return say("カプセルが おちている時に おしてね"); var nx = dec(V.next), best = null;
    tries(p.a, p.b).forEach(function (t) { for (var c = 0; c < 8; c++) { var g = put(f, c, t[0], t[1], t[2]); if (!g) continue; var s = simulate(g.f), v = s.v * 100, v2 = 0, top = -1e9; if (s.f[3] || s.f[4]) continue; if (nx) tries(nx[0], nx[1]).forEach(function (u) { for (var d = 0; d < 8; d++) { var g2 = put(s.f, d, u[0], u[1], u[2]); if (!g2) continue; var z = lines(g2.f) ? simulate(g2.f) : { v: 0, f: g2.f }, e = z.v * 100 + score(z.f); if (e > top) { top = e; v2 = z.v; } } }); v += nx ? top : score(s.f); if (!best || v > best.s) best = { s: v, at: g.at, a: t[1], b: t[2], v: s.v, v2: v2, n: s.n }; } });
    if (!best) return say("おける所が ありません"); plan = best; say(best.v ? "まるの所で ウイルス " + best.v + "ひき！" : best.v2 ? "まるの所に おくと，つぎで " + best.v2 + "ひき" : best.n ? "まるの所で おそうじ" : "まるの所が おすすめ");
  }

  // ---- 値が届くたび ----
  function readArt() { if (asking) return; asking = true; VR.many([[VR.VRAM + 0x2000, 0x1000], [VR.PAL, 256], [VR.REG, 0x50]], function (a) { asking = false; if (!a || (a[2][0] & 143) !== 15 || !on(DS.V) || DS.V.ph < 5) return; art = { v: a[0], pal: VR.rgb(a[1]) }; tiles = {}; }); }
  function update(V, first) {
    age++; if (first) { sess = null; hold = null; plan = null; } var f = on(V); if (!f) { if (V.ph !== 0 || !board(V)) { if (V.ph < 4 && V.ph > 0) { sess = null; hold = null; plan = null; } } else if (sess) sess.pause = Date.now(); return; }
    if (!art && age % 5 === 0 || age % 50 === 0) readArt(); if (V.men) { sess = null; hold = null; }
    else {
      if (!sess || sess.lv !== V.lv || sess.done && V.ph !== 11 && V.ph !== 9) { sess = { lv: V.lv, sp: V.sp, caps: 0, t0: Date.now(), out: 0, vir: V.vir, all: V.vir, done: false, pause: 0 }; hold = fresh(); used = false; ptr = V.ptr; }
      if (sess.pause) { sess.out += Date.now() - sess.pause; sess.pause = 0; } if (V.vir < sess.vir) { save.kill += sess.vir - V.vir; sess.vir = V.vir; } else sess.vir = V.vir;
      if (V.ph === 11 && !sess.done) { sess.done = true; if (!V.vir && sess.all && sess.caps) { var k = V.sp + ":" + V.lv, r = save.rec[k] || {}, s = Math.round((Date.now() - sess.t0 - sess.out) / 1000), n = sess.caps + 1, w = []; if (!r.c || n < r.c) { r.c = n; w.push("カプセル " + n + "こ"); } if (!r.t || s < r.t) { r.t = s; w.push(clock(s)); } save.rec[k] = r; save.clear++; persist(); if (w.length) say("さいこう きろく！ " + w.join("　")); } } if (V.ph === 9) { if (!sess.done) persist(); sess.done = true; }
    }
    if (V.ptr !== ptr) { ptr = V.ptr; used = false; plan = null; if (sess) sess.caps++; if (age % 4 === 0) persist(); } if (V.ph === 5) { vy[1] = vy[0]; vy[0] = lastY !== null ? Math.max(0, (V.y - lastY) / 8) : 0; lastY = V.y; } else { lastY = null; vy = [0, 0]; }
  }
  function clock(s) { return (s / 60 | 0) + ":" + (s % 60 < 10 ? "0" : "") + s % 60; }

  // ---- 絵 ----
  var TILE = { 1: 0x30, 2: 0x31, 3: 0x32, 0x11: 0x10, 0x12: 0x11, 0x13: 0x12, 0x15: 0x20, 0x16: 0x21, 0x17: 0x22, 0x19: 0x13, 0x1A: 0x23, 0x1B: 0x33, 0x1D: 0x14, 0x1E: 0x24, 0x1F: 0x34, 0x81: 0x17, 0x82: 0x15, 0x83: 0x19 };
  function cell(v, x, y, s, a) {
    var g = DS.g, k = v, t = tiles[k], n = TILE[v]; if (t === undefined && art && n) { var p = VR.pic(8, 8); VR.sfc(p, art.v, 0, n | 0x800, 4, art.pal, 0, 0); t = tiles[k] = p.px.some(function (q) { return q; }) ? p.done() : null; } if (a !== undefined) g.globalAlpha = a; g.imageSmoothingEnabled = false;
    if (t) g.drawImage(t, x, y, s, s); else { var c = COL[v & 3]; g.fillStyle = "rgba(0,0,0,.55)"; g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.48, 0, 6.3); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.4, 0, 6.3); g.fill(); g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.arc(x + s * 0.38, y + s * 0.36, s * 0.13, 0, 6.3); g.fill(); if (vir(v)) { g.fillStyle = "#201018"; g.fillRect(x + s * 0.28, y + s * 0.45, s * 0.14, s * 0.18); g.fillRect(x + s * 0.58, y + s * 0.45, s * 0.14, s * 0.18); } } g.globalAlpha = 1;
  }
  function capsule(code, cx, cy, s, a) { var c = dec(code); if (!c) return; cell(0x18 | c[0], cx - s, cy - s / 2, s, a); cell(0x1C | c[1], cx, cy - s / 2, s, a); }
  function back() {      // 診察室のタイルの壁と，木の机
    K.put("bk", 0, 0, 320, 240, function (g, w, h) { g.fillStyle = "#bfe6e4"; g.fillRect(0, 0, w, h); for (var y = 0; y < 14; y++) for (var x = 0; x < 20; x++) { g.fillStyle = (x + y) & 1 ? "#d2f0ee" : "#c4e9e6"; g.fillRect(x * 16 + 0.6, y * 16 + 0.6, 14.8, 14.8); g.fillStyle = "rgba(255,255,255,.5)"; g.fillRect(x * 16 + 1.5, y * 16 + 1.5, 5, 1); } g.fillStyle = K.rad(g, 160, 80, 60, 230, ["rgba(255,255,255,.22)", "rgba(20,80,96,.28)"]); g.fillRect(0, 0, w, h); });
  }
  function sheet(x, y, w, h, s, c) { K.card(x, y, w, h, { c: "#ffffff", c2: "#eef6f4", line: "#5a98a0", lw: 1.4, r: 5, key: "s" }); if (s) { var g = DS.g, z = K.fitw(s, 9.5) + 12; K.rr(g, x + 6, y - 5, Math.min(w - 12, z), 12, 3); g.fillStyle = c || "#187888"; g.fill(); K.fitx(s, x + 12, y - 4, 9.5, "#fff", "left", w - 22, true); } }
  function bottle(x, y, s) {      // 薬ビン
    K.put("bt" + s, x - 9, y - 22, s * 8 + 18, s * 16 + 32, function (g, w, h) { var nx = w / 2 - s * 1.3, nw = s * 2.6; function shape(d) { g.beginPath(); g.moveTo(nx - d, 2 - d + 2); g.lineTo(nx + nw + d, 2 - d + 2); g.lineTo(nx + nw + d, 13); g.quadraticCurveTo(nx + nw + d, 17 - d, w - 14, 17 - d); g.quadraticCurveTo(w - 6 + d, 17 - d, w - 6 + d, 26); g.lineTo(w - 6 + d, h - 12); g.quadraticCurveTo(w - 6 + d, h - 5 + d, w - 14, h - 5 + d); g.lineTo(14, h - 5 + d); g.quadraticCurveTo(6 - d, h - 5 + d, 6 - d, h - 12); g.lineTo(6 - d, 26); g.quadraticCurveTo(6 - d, 17 - d, 14, 17 - d); g.quadraticCurveTo(nx - d, 17 - d, nx - d, 13); g.closePath(); }
      shape(4); g.fillStyle = "#123848"; g.fill(); shape(3); g.fillStyle = K.grad(g, 0, 0, w, 0, ["#e8fcff", "#78c0d8", "#ffffff", "#68a8c0"]); g.fill(); shape(0); g.fillStyle = K.grad(g, 0, 0, 0, h, ["#182c70", "#0c1440"]); g.fill(); g.fillStyle = "#c08848"; K.rr(g, nx - 3, 0, nw + 6, 7, 2); g.fill(); g.strokeStyle = "#5c3810"; g.lineWidth = 0.8; g.stroke(); });
  }

  // ---- 1．しんさつ ----
  function drawPlay(V) {
    back(); var g = DS.g, f = on(V), S = 11, X = 14, Y = 26, i, p = f ? falling(V) : null, out = null; bottle(X, Y, S);
    if (f) {
      if (p) { var key = f.join("") + V.cap + "," + p.c; if (memo.k !== key) { var h = put(f, p.c, p.rot, p.a, p.b); memo = { k: key, v: h ? { at: h.at, f: h.f, s: simulate(h.f) } : null }; } out = memo.v; }
      if (!memo.nf || memo.nk !== f.join("")) { memo.nf = need(f); memo.nk = f.join(""); } var nd = memo.nf;
      for (i = 0; i < 128; i++) if (f[i]) cell(f[i], X + (i & 7) * S, Y + (i >> 3) * S, S);
      if (out && out.s.cells) Object.keys(out.s.cells).forEach(function (q) { g.fillStyle = "rgba(255,255,160," + (0.25 + 0.35 * K.pulse(10)) + ")"; g.fillRect(X + (q & 7) * S, Y + (q >> 3) * S, S, S); });
      if (out) { cell(out.f[out.at[0]], X + (out.at[0] & 7) * S, Y + (out.at[0] >> 3) * S, S, 0.5); cell(out.f[out.at[1]], X + (out.at[1] & 7) * S, Y + (out.at[1] >> 3) * S, S, 0.5); g.strokeStyle = "#fff"; g.lineWidth = 1; var a0 = out.at[0], a1 = out.at[1], rr = Math.min(a0 >> 3, a1 >> 3), cc = Math.min(a0 & 7, a1 & 7); K.rr(g, X + cc * S + 0.5, Y + rr * S + 0.5, (p.rot ? 1 : 2) * S - 1, (p.rot ? 2 : 1) * S - 1, 4); g.stroke(); }
      if (p) { var yy = (V.y - 84) / 8; if (p.rot) { cell(0x14 | p.a, X + p.c * S, Y + yy * S, S); if (yy >= 1) cell(0x10 | p.b, X + p.c * S, Y + (yy - 1) * S, S); } else { cell(0x18 | p.a, X + p.c * S, Y + yy * S, S); cell(0x1C | p.b, X + (p.c + 1) * S, Y + yy * S, S); } }
      if (save.num) Object.keys(nd).forEach(function (q) { var n = nd[q], x = X + ((q & 7) + 1) * S - 2.6, y = Y + ((q >> 3) + 1) * S - 3; if (n > 3 && n !== 9) return; g.fillStyle = n === 1 ? "#ffe838" : n === 9 ? "#50505c" : "#fff"; g.beginPath(); g.arc(x, y, 3.4, 0, 6.3); g.fill(); g.strokeStyle = INK; g.lineWidth = 0.6; g.stroke(); K.fitx(n === 9 ? "×" : String(n), x, y - 3.5, 7, n === 9 ? "#fff" : INK, "center", 6, true); });
      if (plan && p) plan.at.forEach(function (q, j) { var x = X + ((q & 7) + 0.5) * S, y = Y + ((q >> 3) + 0.5) * S; g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.arc(x, y, S * 0.55 + K.pulse(10), 0, 6.3); g.stroke(); g.strokeStyle = COL[j ? plan.b : plan.a]; g.lineWidth = 1.8; g.stroke(); });
    } else { [0x81, 0x82, 0x83].forEach(function (v, k) { cell(v, X + 10 + k * 26, Y + 66 + Math.sin(DS.tick / 6 + k) * 3, 20); }); K.fitx(V.ph === 0 && board(V) ? "きゅうけい中" : "診察の じゅんび中", X + 44, Y + 104, 11, "#e8fcff", "center", 82, true); }
    // ホールド・つぎ
    var ready = f && !V.men && !used && V.ph !== 9 && V.ph !== 11; K.card(122, 12, 84, 62, { c: ready ? "#fff6c0" : "#dce8e8", c2: ready ? "#ffd048" : "#b8ccd0", line: INK, lw: 1.8, r: 7, key: "h" + !!ready }); if (flash > 0) { flash--; g.fillStyle = "rgba(255,255,255," + flash / 14 + ")"; K.rr(g, 122, 12, 84, 62, 7); g.fill(); } K.fitx("ホールド", 164, 15, 12, INK, "center", 76, true); K.rr(g, 136, 31, 56, 24, 12); g.fillStyle = "#182c70"; g.fill(); if (f && hold !== null) capsule(hold, 164, 43, 18, used ? 0.4 : 1); K.fitx(ready ? "ここを タッチ！" : used && f ? "つぎまで まってね" : "ひとり用の ゲーム中だけ", 164, 60, 8.5, INK, "center", 78, true);
    sheet(122, 86, 84, 34, "つぎ"); if (f && V.ph !== 9 && V.ph !== 11) capsule(V.next & 15, 164, 104, 18);
    // 見通し
    sheet(122, 134, 84, 40, "ここに おとすと", "#c83858"); if (out && out.s.n) { K.fitx(out.s.v ? "ウイルス " + out.s.v + "ひき！" : "かけらを そうじ", 164, 143, 11.5, out.s.v ? "#d02848" : INK, "center", 78, true); K.fitx(out.s.n > 1 ? out.s.n + " れんさ" : "", 164, 158, 11, "#c87810", "center", 78, true); } else K.fitx(out ? "きえません" : "—", 164, 148, 12, "#88a8b0", "center", 76, true);
    // 色ごとの残り
    sheet(214, 14, 98, 106, "のこりの ウイルス"); var by = [0, 0, 0, 0], one = [0, 0, 0, 0]; if (f) for (i = 0; i < 128; i++) if (vir(f[i])) { by[f[i] & 3]++; if (memo.nf[i] === 1) one[f[i] & 3]++; } for (i = 1; i < 4; i++) { var y = 23 + (i - 1) * 24, b = Math.sin(DS.tick / 5 + i) * (by[i] ? 1 : 0); cell(0x80 | i, 220, y + b, 20, by[i] || !f ? 1 : 0.25); K.fitx(f ? by[i] ? String(by[i]) : "ぜんめつ" : "—", 246, y + 2, by[i] ? 17 : 11, by[i] ? INK : "#189050", "left", 40, true); if (one[i]) K.fitx("あと1こ×" + one[i], 308, y + 5, 9, "#d02848", "right", 36, true); }
    if (f && !V.men) K.fitx("レベル " + V.lv + "　" + (SPEED[V.sp] || "") + "　カプセル " + (sess ? sess.caps + 1 : 1), 263, 101, 9.5, "#406870", "center", 90, true); else if (f) K.fitx(V.men === 2 ? "コンピューターと 対戦" : "ふたりで 対戦", 263, 101, 9.5, "#406870", "center", 90, true);
    var rc = f && !V.men && save.rec[V.sp + ":" + V.lv]; sheet(214, 134, 98, 40, "このレベルの きろく", "#507838"); K.fitx(rc ? "カプセル " + rc.c + "こ" : "まだ ありません", 263, rc ? 143 : 149, rc ? 11 : 10.5, rc ? INK : "#88a8b0", "center", 90, true); if (rc) K.fitx("タイム " + clock(rc.t), 263, 157, 11, INK, "center", 90, true);
    K.btn("rx", 122, 182, 108, 26, "しょほうせん（おすすめ）", !!plan, { c: "#d83858", c2: "#981838", on: "#fff0a0", on2: "#f0b820", ink: "#fff", inkOn: INK, line: INK, z: 10.5 }); K.btn("num", 236, 182, 76, 26, save.num ? "あと何こ：出す" : "あと何こ：けす", save.num, { c: "#588890", c2: "#305860", on: "#d8f8f0", on2: "#90d8c8", ink: "#e0f0f0", inkOn: INK, line: INK, z: 10 });
    if (msgT > 0) { K.rr(g, 110, 84, 206, 28, 7); g.fillStyle = "#fffdf0"; g.fill(); g.strokeStyle = "#d83858"; g.lineWidth = 2; g.stroke(); K.fitx(msg, 213, 91.5, 12, "#a01838", "center", 194, true); }
    DS.hit("hold", 0, 0, 212, 82);
  }

  // ---- 2．カルテ ----
  function drawRec(V) {
    back(); var g = DS.g, sp = save.sp < 0 ? on(V) ? V.sp : 1 : save.sp, i, any = 0; K.card(8, 10, 304, 200, { c: "#fffef4", c2: "#f4ecd4", line: "#5a98a0", lw: 1.6, r: 4, key: "kt" }); K.rr(g, 120, 4, 80, 14, 4); g.fillStyle = "#a8b8c0"; g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke(); K.fitx("カルテ", 20, 19, 15, INK, "left", 60, true);
    SPEED.forEach(function (s, k) { K.btn("s" + k, 84 + k * 44, 20, 40, 16, s, k === sp, { c: "#588890", c2: "#305860", on: "#ffe890", on2: "#f0b820", ink: "#fff", inkOn: INK, line: INK, z: 10.5 }); });
    for (i = 0; i < 24; i++) { var x = 16 + (i / 8 | 0) * 98, y = 42 + (i % 8) * 20.4, r = save.rec[sp + ":" + i], now = on(V) && !V.men && V.lv === i && V.sp === sp; if (i > 20) { K.fitx([["たいじ", save.kill + "ひき"], ["クリア", save.clear + "回"], ["ホールド", save.holds + "回"]][i - 21][0], x + 4, y + 4, 9.5, "#187888", "left", 48, true); K.fitx([save.kill + "ひき", save.clear + "回", save.holds + "回"][i - 21], x + 91, y + 3, 11.5, "#187888", "right", 40, true); continue; } K.rr(g, x, y, 94, 18, 3); g.fillStyle = now ? "#ffe890" : r ? "#e0f4ec" : "rgba(90,152,160,.1)"; g.fill(); K.fitx("Lv" + i, x + 4, y + 4, 10, "#406870", "left", 24, true); if (r) { any++; K.fitx(r.c + "こ", x + 60, y + 3, 12, "#d02848", "right", 32, true); K.fitx(clock(r.t), x + 91, y + 4, 10.5, INK, "right", 28, true); } else K.fitx("—", x + 60, y + 4, 10, "#a8c0c4", "right", 20); }
  }
  DS.dbg = function () { var V = DS.V, f = on(V), p = f && falling(V); return { on: !!f, hold: hold, used: used, p: p, out: memo.v && { n: memo.v.s.n, v: memo.v.s.v, f: memo.v.s.f.join(",") }, plan: plan, sess: sess, art: !!art, rec: save.rec, kill: save.kill, holds: save.holds }; };
  DS.start({
    assets: {}, font: { rows: [], daku: "none" }, init: function (V) { "ph sub cap ptr next x y lv up v1 v2 v3 vir men sp".split(" ").forEach(function (k) { if (!(k in V)) V[k] = 0; }); }, update: update, closed: persist,
    draw: function (g, V) { if (msgT > 0) msgT--; [drawPlay, drawRec][tab](V); K.tabs(TABS, tab, { bg: INK, on: "#ffffff", on2: "#d8f0ee", off: "#2c8898", off2: "#175868", inkOn: INK, inkOff: "#e8fcff", line: INK, z: 13 }); },
    tap: function (id) { var V = DS.V; if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); save.sp = -1; } else if (id === "hold") tryHold(V); else if (id === "rx") prescribe(V); else if (id === "num") { save.num = !save.num; persist(); } else if (id[0] === "s") save.sp = +id[1]; }
  });
})();
