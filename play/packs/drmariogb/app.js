/* ドクターマリオ（ゲームボーイ）2画面目：市松もようの病院の机と，とめ金つきの紙ばさみ．ウイルスとカプセルの絵は，遊んでいるゲームの VRAM から写し，色を付ける
 *  しんさつ … ビンの写し，ウイルスごとの「あと何こ」，いま落としたらどうなるか，ホールド，つぎの つぎ（「さきよみ」で 6 つ先まで），しょほうせん（押した時だけ）
 *  もんだい … 決まった数のカプセルで全滅させる，自作の問題集（puzzles.js）．ゲームには何も書かない
 *  カルテ   … 速さとレベルごとの，いちばん少ないカプセル数と時間．電源を切ると消えるゲームの最高点
 * カプセルの番号 $C203（いま）・$C213（つぎ）・$FFAF（つぎの つぎ）＝色の組×4＋向き．組は PAIR の順．向き 0 横（左 a 右 b），1 縦（上 a 下 b），2 横（左 b 右 a），3 縦（上 b 下 a） */
(function () {
  "use strict";
  var K = window.DK, B = window.BTL, TABS = ["しんさつ", "もんだい", "カルテ"], tab = +(DS.q.get("tab") || 0), INK = "#2c1838", COL = ["", "#f04058", "#2888f0", "#f0b800"], PAIR = [[1, 1], [1, 2], [1, 3], [2, 2], [2, 3], [3, 3]], SPEED = { 4: "LOW", 3: "MED", 2: "HI" };
  var save = Object.assign({ num: true, look: false, rec: {}, top: 0, kill: 0, clear: 0, holds: 0, solved: {}, plv: 0, no: [0, 0, 0] }, DS.load("drmariogb_ds", {})), spSel = 0;
  function persist() { DS.save("drmariogb_ds", save); }
  var hold = null, used = false, msg = "", msgT = 0, flash = 0, art = null, tiles = {}, asking = false, age = 0, sess = null, vy = [0, 0], lastY = null, plan = null, memo = {}, queue = [], NOGUARD = !!DS.q.get("noguard");
  function say(s) { msg = s; msgT = 38; }

  // ---- ゲームの値 ----
  function board(V) { var b = V.field; if (!b || b.length < 128) return null; var o = [], T = { 8: 0x18, 9: 0x1C, 10: 0x10, 11: 0x14, 12: 0, 14: 0x80 }; for (var i = 0; i < 128; i++) { var v = b[i], h = v >> 4, c = v & 15; o.push(h in T && c < 6 ? T[h] | c % 3 + 1 : 0); } return o; }
  function on(V) { return !V.demo && !V.two && (V.ph === 4 || V.ph === 10 || V.ph === 5 || V.ph === 15 || V.ph === 16) && board(V); }
  function vir(v) { return v >= 0x80; }
  function falling(V) { if (V.ph !== 4 || V.hide || V.cur > 23 || V.y < 24 || V.y > 144 || V.x < 24 || V.x > 80) return null; var p = PAIR[V.cur >> 2], r = V.cur & 3, q = r === 0 || r === 3 ? p : [p[1], p[0]]; return { a: q[0], b: q[1], rot: r & 1, c: (V.x - 24) / 8, r: (V.y - 24) / 8 }; }
  function score(V) { var b = function (v) { return (v >> 4) * 10 + (v & 15); }; return V.sc ? b(V.sc[2]) * 10000 + b(V.sc[1]) * 100 + b(V.sc[0]) : 0; }
  function left(V) { return V.v1 + V.v2 + V.v3; }

  // ---- ホールド ----  $C203 の組だけを入れ替える（場所と向きはそのまま）．はじめから 1 つ入っている．$C012・$C016 は見た目の絵
  function tryHold(V) {
    var f = on(V); if (!f) return say("ひとり用の ゲーム中に つかえます"); if (V.pause) return say("ポーズ中は できません"); if (used) return say("つぎの カプセルまで まってね"); var p = falling(V); if (!p || hold === null) return say("いまは できません");
    var d = 0; while (p.r + d < 15 && !f[(p.r + d + 1) * 8 + p.c] && (p.rot || !f[(p.r + d + 1) * 8 + p.c + 1])) d++; if (!NOGUARD && d <= Math.max(vy[0], vy[1]) * 3) return say("ちゃくち寸前は できません");
    var was = V.cur >> 2, code = hold << 2 | V.cur & 3, q = PAIR[hold], r = V.cur & 3, one = r < 2 ? q[0] : q[1], two = r < 2 ? q[1] : q[0]; DS.writes([[0xC012, (r & 1 ? 0xA0 : 0x80) + one - 1], [0xC016, (r & 1 ? 0xB0 : 0x90) + two - 1], [0xC203, code]]); V.cur = code; hold = was; used = true; plan = null; flash = 10; save.holds++; DS.buzz(20);
  }
  function rnd() { return Math.random() * 6 | 0; }

  // ---- しょほうせん ----
  function worth(f) {      // 盤面の良さ：かけらが少なく，ウイルスのまわりに同じ色がそろい，上がふさがれず，低いほど良い
    var s = 0, i, c, r; for (i = 0; i < 128; i++) if (f[i] && !vir(f[i])) s -= 2.5;
    for (i = 0; i < 128; i++) if (vir(f[i])) { var q = f[i] & 3, best = -8; r = i >> 3; c = i & 7; for (var k = 0; k < 2; k++) for (var z = -3; z < 1; z++) { var m = 0, ok = true, air = 0; for (var t = 0; t < 4; t++) { var y = r + (k ? 0 : z + t), x = c + (k ? z + t : 0); if (y < 0 || y > 15 || x < 0 || x > 7) { ok = false; break; } var w = f[y * 8 + x]; if (!w) { m++; if (k && y < 15 && !f[y * 8 + 8 + x]) air++; } else if ((w & 3) !== q) { ok = false; break; } } if (ok) best = Math.max(best, [0, 14, 6, 2, 0][m] - air * 1.5); } for (var y2 = r - 1; y2 >= 0; y2--) { var u = f[y2 * 8 + c]; if (u && !vir(u) && (u & 3) !== q) best -= 3; } s += best; }
    for (c = 0; c < 8; c++) for (r = 0; r < 16; r++) if (f[r * 8 + c]) { s -= Math.pow(Math.max(0, 7 - r), 2) * (c > 2 && c < 5 ? 2 : 1); break; } return s;
  }
  function prescribe(V) {      // いまのカプセルと つぎのカプセルの 2 手を全部ためす
    if (plan) { plan = null; return; } var f = on(V), p = f && falling(V); if (!p) return say("カプセルが おちている時に おしてね"); var nx = PAIR[V.next >> 2], best = null;
    B.tries(p.a, p.b).forEach(function (t) { for (var c = 0; c < 8; c++) { var g = B.put(f, c, t[0], t[1], t[2]); if (!g) continue; var s = B.simulate(g.f), v = s.v * 100, v2 = 0, top = -1e9; if (s.f[3] || s.f[4] || s.f[11] || s.f[12]) continue; if (nx) B.tries(nx[0], nx[1]).forEach(function (u) { for (var d = 0; d < 8; d++) { var g2 = B.put(s.f, d, u[0], u[1], u[2]); if (!g2) continue; var z = B.lines(g2.f) ? B.simulate(g2.f) : { v: 0, f: g2.f }, e = z.v * 100 + worth(z.f); if (e > top) { top = e; v2 = z.v; } } }); v += nx ? top : worth(s.f); if (!best || v > best.s) best = { s: v, at: g.at, a: t[1], b: t[2], rot: t[0], c: c, v: s.v, v2: v2, n: s.n }; } });
    if (!best) return say("おける所が ありません"); plan = best; say(best.v ? "まるの所で ウイルス " + best.v + "ひき！" : best.v2 ? "まるの所に おくと，つぎで " + best.v2 + "ひき" : best.n ? "まるの所で おそうじ" : "まるの所が おすすめ");
  }

  // ---- 値が届くたび ----
  function readArt() { if (asking) return; asking = true; DS.read(VR.VRAM + 0x800, 0x800, function (a) { asking = false; if (!a || !on(DS.V) || a[0] !== 0x7F && !(a[2] | a[0x603])) return; art = a; tiles = {}; }); }
  function level(V) { return sess && sess.done ? sess.lv : V.lv; }      // クリアすると，ゲームの番地は先に次のレベルになる
  function clock(s) { return (s / 60 | 0) + ":" + (s % 60 < 10 ? "0" : "") + s % 60; }
  function update(V, first) {
    age++; if (first) { sess = null; hold = null; plan = null; queue = []; } var f = on(V); if (!f) { sess = null; hold = null; plan = null; queue = []; return; }
    if (!art && age % 5 === 0 || age % 60 === 0) readArt();
    if (V.ph === 16 || V.ph === 15) { plan = null; if (sess && !sess.done) { sess.done = true; if (score(V) > save.top) save.top = score(V); if (V.ph === 16 && !left(V) && sess.all && sess.caps) { var k = V.sp + ":" + sess.lv, r = save.rec[k] || {}, s = Math.round((Date.now() - sess.t0 - sess.out) / 1000), n = sess.caps + 1, w = []; if (!r.c || n < r.c) { r.c = n; w.push("カプセル " + n + "こ"); } if (!r.t || s < r.t) { r.t = s; w.push(clock(s)); } save.rec[k] = r; save.clear++; if (w.length) say("さいこう きろく！ " + w.join("　")); } persist(); } return; }
    if (!sess || sess.done || sess.lv !== V.lv) { if (V.ph !== 4) return; sess = { lv: V.lv, caps: 0, t0: Date.now(), out: 0, vir: left(V), all: left(V), done: false, pause: 0 }; hold = rnd(); used = false; queue = []; }
    if (V.pause) { if (!sess.pause) sess.pause = Date.now(); return; } if (sess.pause) { sess.out += Date.now() - sess.pause; sess.pause = 0; }
    if (left(V) < sess.vir) save.kill += sess.vir - left(V); sess.vir = left(V); if (score(V) > save.top) save.top = score(V);
    if (V.ph === 10) sess.throw = true;
    if (sess.throw && V.ph === 4) { sess.throw = false; used = false; plan = null; sess.caps++; if (age % 4 === 0) persist(); if (save.look) { fill(); var q = queue.shift(); fill(); V.after = q << 2; DS.write(0xFFAF, V.after); } }
    if (V.ph === 4) { vy[1] = vy[0]; vy[0] = lastY !== null ? Math.max(0, (V.y - lastY) / 8) : 0; lastY = V.y; } else { lastY = null; vy = [0, 0]; }
  }
  function fill() { while (queue.length < 4) queue.push(rnd()); }

  // ---- 絵 ----
  var TN = { 0x18: 0x00, 0x1C: 0x10, 0x10: 0x20, 0x14: 0x30, 0: 0x40, 0x80: 0x60 }, PAL = [null, ["#ff9aa0", "#f04058", "#780c20"], ["#c8ecff", "#58b0ff", "#1c68d8"], ["#ffdc38", "#f0b800", "#8a5400"]];
  function rgb(h) { return (0xFF000000 | parseInt(h.substr(5, 2), 16) << 16 | parseInt(h.substr(3, 2), 16) << 8 | parseInt(h.substr(1, 2), 16)) >>> 0; }
  function cell(v, x, y, s, a) {
    var g = DS.g, c = v & 3, fr = vir(v) && (DS.tick >> 3) & 1 ? 3 : 0, k = v + fr * 1000, t = tiles[k]; if (!v || !c) return; if (!t && art) { var p = VR.pic(8, 8), q = PAL[c].map(rgb); VR.gb(p, art, (TN[v & 0x9C] + c - 1 + fr) * 16, [0, q[0], q[1], q[2]], 0, 0, false, false, true); t = tiles[k] = p.done(); } if (a !== undefined) g.globalAlpha = a; g.imageSmoothingEnabled = false;
    if (t) g.drawImage(t, x, y, s, s); else { g.fillStyle = COL[c]; g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.44, 0, 6.3); g.fill(); g.fillStyle = "rgba(255,255,255,.7)"; g.beginPath(); g.arc(x + s * 0.36, y + s * 0.34, s * 0.12, 0, 6.3); g.fill(); if (vir(v)) { g.fillStyle = INK; g.fillRect(x + s * 0.28, y + s * 0.45, s * 0.14, s * 0.18); g.fillRect(x + s * 0.58, y + s * 0.45, s * 0.14, s * 0.18); } } g.globalAlpha = 1;
  }
  function capsule(pr, cx, cy, s, a) { cell(0x18 | pr[0], cx - s, cy - s / 2 + s / 16, s, a); cell(0x1C | pr[1], cx, cy - s / 2 + s / 16, s, a); }
  function back() { K.put("bk", 0, 0, 320, 240, function (g, w, h) { for (var y = 0; y < 30; y++) for (var x = 0; x < 40; x++) { g.fillStyle = (x + y) & 1 ? "#f6b8c4" : "#fbd4d8"; g.fillRect(x * 8, y * 8, 8, 8); } g.fillStyle = K.rad(g, 160, 100, 60, 230, ["rgba(255,255,255,.3)", "rgba(140,30,80,.3)"]); g.fillRect(0, 0, w, h); }); }
  function sheet(x, y, w, h, s, c) {      // とめ金つきの紙ばさみ
    K.card(x, y, w, h, { c: "#8a5a34", c2: "#6a3e20", line: INK, lw: 1.2, r: 5, key: "b" }); var g = DS.g; g.fillStyle = "#fffdf2"; g.fillRect(x + 4, y + 6, w - 8, h - 10); g.fillStyle = "rgba(80,120,200,.12)"; for (var i = y + 18; i < y + h - 6; i += 9) g.fillRect(x + 4, i, w - 8, 0.8);
    var z = Math.min(w - 16, K.fitw(s || "", 9.5) + 16); K.rr(g, x + w / 2 - z / 2, y - 4, z, 13, 3); g.fillStyle = K.grad(g, 0, y - 4, 0, y + 9, [c || "#d0d8e4", c || "#98a4b8"]); g.fill(); g.strokeStyle = INK; g.lineWidth = 0.9; g.stroke(); if (s) K.fitx(s, x + w / 2, y - 2.2, 9.5, INK, "center", z - 6, true);
  }
  function bottle(x, y, s) {
    K.put("bt" + s, x - 9, y - 18, s * 8 + 18, s * 16 + 28, function (g, w, h) { var nx = w / 2 - s * 1.35, nw = s * 2.7; function shape(d) { g.beginPath(); g.moveTo(nx - d, 3 - d); g.lineTo(nx + nw + d, 3 - d); g.lineTo(nx + nw + d, 10); g.quadraticCurveTo(nx + nw + d, 13 - d, w - 14, 13 - d); g.quadraticCurveTo(w - 7 + d, 13 - d, w - 7 + d, 22); g.lineTo(w - 7 + d, h - 14); g.quadraticCurveTo(w - 7 + d, h - 8 + d, w - 14, h - 8 + d); g.lineTo(14, h - 8 + d); g.quadraticCurveTo(7 - d, h - 8 + d, 7 - d, h - 14); g.lineTo(7 - d, 22); g.quadraticCurveTo(7 - d, 13 - d, 14, 13 - d); g.quadraticCurveTo(nx - d, 13 - d, nx - d, 10); g.closePath(); }
      shape(6); g.fillStyle = INK; g.fill(); shape(4.8); g.fillStyle = K.grad(g, 0, 0, w, 0, ["#fff", "#a8d8e8", "#fff", "#88b8d0"]); g.fill(); shape(1); g.fillStyle = K.grad(g, 0, 0, 0, h, ["#2c2050", "#180c30"]); g.fill(); g.fillStyle = "#fff"; K.rr(g, nx - 7, 0, nw + 14, 5, 2.5); g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke(); });
  }
  function ring(at, a, b, X, Y, S) { at.forEach(function (q, j) { var g = DS.g, x = X + ((q & 7) + 0.5) * S, y = Y + ((q >> 3) + 0.5) * S; g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.arc(x, y, S * 0.55 + K.pulse(10), 0, 6.3); g.stroke(); g.strokeStyle = COL[j ? b : a]; g.lineWidth = 1.8; g.stroke(); }); }

  // ---- 1．しんさつ ----
  var S = 11, X = 14, Y = 24;
  function drawPlay(V) {
    back(); var g = DS.g, f = on(V), i, over = V.ph === 16 || V.ph === 15, live = f && !V.pause && !over, p = live ? falling(V) : null, out = null; bottle(X, Y, S);
    if (live) {
      if (p) { var key = f.join() + V.cur + "," + p.c; if (memo.k !== key) { var h = B.put(f, p.c, p.rot, p.a, p.b); memo = { k: key, v: h ? { at: h.at, f: h.f, s: B.simulate(h.f) } : null }; } out = memo.v; }
      if (!memo.nf || memo.nk !== f.join()) { memo.nf = B.need(f); memo.nk = f.join(); } var nd = memo.nf;
      for (i = 0; i < 128; i++) if (f[i]) cell(f[i], X + (i & 7) * S, Y + (i >> 3) * S, S);
      if (out && out.s.cells) Object.keys(out.s.cells).forEach(function (q) { g.fillStyle = "rgba(255,255,190," + (0.25 + 0.35 * K.pulse(10)) + ")"; g.fillRect(X + (q & 7) * S, Y + (q >> 3) * S, S, S); });
      if (out) { out.at.forEach(function (q) { cell(out.f[q], X + (q & 7) * S, Y + (q >> 3) * S, S, 0.5); }); g.strokeStyle = "#fff"; g.lineWidth = 1; var rr = Math.min(out.at[0] >> 3, out.at[1] >> 3), cc = Math.min(out.at[0] & 7, out.at[1] & 7); K.rr(g, X + cc * S + 0.5, Y + rr * S + 0.5, (p.rot ? 1 : 2) * S - 1, (p.rot ? 2 : 1) * S - 1, 4); g.stroke(); }
      if (p) { cell((p.rot ? 0x14 : 0x18) | p.a, X + p.c * S, Y + p.r * S, S); if (!p.rot) cell(0x1C | p.b, X + (p.c + 1) * S, Y + p.r * S, S); else if (p.r > 0) cell(0x10 | p.b, X + p.c * S, Y + (p.r - 1) * S, S); }
      if (save.num) Object.keys(nd).forEach(function (q) { var n = nd[q], x = X + ((q & 7) + 1) * S - 2.6, y = Y + ((q >> 3) + 1) * S - 3; if (n > 3 && n !== 9) return; g.fillStyle = n === 1 ? "#ffe838" : n === 9 ? "#50505c" : "#fff"; g.beginPath(); g.arc(x, y, 3.4, 0, 6.3); g.fill(); g.strokeStyle = INK; g.lineWidth = 0.6; g.stroke(); K.fitx(n === 9 ? "×" : String(n), x, y - 3.5, 7, n === 9 ? "#fff" : INK, "center", 6, true); });
      if (plan && p) ring(plan.at, plan.a, plan.b, X, Y, S);
    } else { [0x81, 0x82, 0x83].forEach(function (v, k) { cell(v, X + 10 + k * 26, Y + 66 + Math.sin(DS.tick / 6 + k) * 3, 20); }); K.fitx(f && V.pause ? "ポーズ中" : over && f ? left(V) ? "おだいじに" : "ぜんめつ！" : "まっています", X + 44, Y + 104, 12, "#ffe8f0", "center", 82, true); }
    // ホールド
    var ready = live && !used && p; K.card(118, 8, 90, 60, { c: ready ? "#fff4b0" : "#efe4e4", c2: ready ? "#ffc840" : "#ccb8bc", line: INK, lw: 1.8, r: 7, key: "h" + !!ready }); if (flash > 0) { flash--; g.fillStyle = "rgba(255,255,255," + flash / 14 + ")"; K.rr(g, 118, 8, 90, 60, 7); g.fill(); } K.fitx("ホールド", 163, 11, 12, INK, "center", 80, true); K.rr(g, 133, 27, 60, 25, 12); g.fillStyle = "#24183c"; g.fill(); if (f && hold !== null) capsule(PAIR[hold], 163, 39.5, 20, used ? 0.4 : 1); K.fitx(ready ? "ここを タッチ！" : used && live ? "つぎまで まってね" : "ひとり用の ゲーム中だけ", 163, 55, 8.5, INK, "center", 82, true);
    // つぎ
    sheet(118, 80, 90, save.look ? 74 : 50, "つぎ"); if (live) { capsule(PAIR[V.next >> 2] || PAIR[0], save.look ? 163 : 142, save.look ? 99 : 107, save.look ? 16 : 15); var L = [V.after >> 2].concat(save.look ? queue.slice(0, 4) : []); if (save.look) L.forEach(function (t, k) { var x = k < 2 ? 141 + k * 44 : 134 + (k - 2) * 29, y = k < 2 ? 119 : 138; capsule(PAIR[t] || PAIR[0], x, y, k < 2 ? 12 : 9.5); K.fitx(String(k + 2), x - (k < 2 ? 15 : 13), y - 4, 6.5, "#8878a0", "center", 6, true); }); else { K.fitx("その つぎ", 185, 91, 7.5, "#8878a0", "center", 34, true); capsule(PAIR[L[0]] || PAIR[0], 185, 110, 11); } }
    // 見通し
    var y0 = save.look ? 166 : 142; sheet(118, y0, 90, 40, "ここに おとすと", "#ffb0c0"); if (out && out.s.n) { K.fitx(out.s.v ? "ウイルス " + out.s.v + "ひき！" : "かけらを そうじ", 163, y0 + 11, 11.5, out.s.v ? "#d02050" : INK, "center", 78, true); K.fitx(out.s.n > 1 ? out.s.n + " れんさ" : "", 163, y0 + 25, 10.5, "#b06000", "center", 78, true); } else K.fitx(out ? "きえません" : "―", 163, y0 + 16, 12, "#a898a8", "center", 76, true);
    if (!save.look) K.btn("look", 118, 188, 90, 20, "さきよみ（6つ先まで）", false, { c: "#8a5a94", c2: "#54305c", line: INK, z: 9.5 }); else DS.hit("look", 118, 76, 90, 78);
    // 右：残り
    sheet(216, 12, 98, 98, "のこりの ウイルス"); var by = [0, V.v1, V.v2, V.v3], one = [0, 0, 0, 0]; if (live) for (i = 0; i < 128; i++) if (vir(f[i]) && memo.nf[i] === 1) one[f[i] & 3]++; for (i = 1; i < 4; i++) { var y = 24 + (i - 1) * 21.5; cell(0x80 | i, 223, y + Math.sin(DS.tick / 5 + i) * (by[i] ? 1 : 0), 19, by[i] || !f ? 1 : 0.25); K.fitx(f ? by[i] ? String(by[i]) : "ぜんめつ" : "―", 248, y + 2, by[i] ? 16 : 10.5, by[i] ? INK : "#189050", "left", 42, true); if (one[i]) K.fitx("あと1こ×" + one[i], 308, y + 5, 8.5, "#d02050", "right", 36, true); }
    K.fitx(f ? "レベル " + level(V) + "　" + (SPEED[V.sp] || "") + "　カプセル " + (sess ? sess.caps + 1 : 1) : "", 265, 94, 9, "#6a5478", "center", 88, true);
    var rc = f && save.rec[V.sp + ":" + level(V)]; sheet(216, 122, 98, 46, "このレベルの きろく", "#b8e0b0"); K.fitx(rc ? "カプセル " + rc.c + "こ" : "まだ ありません", 265, rc ? 133 : 141, rc ? 10.5 : 10, rc ? INK : "#a898a8", "center", 88, true); if (rc) K.fitx("タイム " + clock(rc.t), 265, 148, 10.5, INK, "center", 88, true);
    K.btn("rx", 216, 174, 62, 34, "しょほうせん", !!plan, { c: "#e04068", c2: "#981840", on: "#fff0a0", on2: "#f0b820", ink: "#fff", inkOn: INK, line: INK, z: 11 }); K.btn("num", 282, 174, 32, 34, "", save.num, { c: "#8a7a94", c2: "#54465c", on: "#ffffff", on2: "#e0d0e8", line: INK }); K.fitx("あと", 298, 178, 9, save.num ? INK : "#fff", "center", 28, true); K.fitx("何こ", 298, 191, 9, save.num ? INK : "#fff", "center", 28, true);
    if (msgT > 0) { K.rr(g, 112, 64, 204, 23, 7); g.fillStyle = "#fffdf0"; g.fill(); g.strokeStyle = "#e04068"; g.lineWidth = 2; g.stroke(); K.fitx(msg, 214, 69, 12, "#a01040", "center", 192, true); }
    DS.hit("hold", 0, 0, 212, 74); DS.hit("hold", 0, 0, 112, 212);
  }

  // ---- 2．もんだい ----
  var P = null;
  function loadP() { var L = window.PUZZLES[save.plv], s = L[1][save.no[save.plv] % L[1].length], q = s.split(":"), f = [], i; for (i = 0; i < 128; i++) f.push(0); for (i = 0; i < q[0].length; i += 3) f[parseInt(q[0].substr(i, 2), 16)] = 0x80 | +q[0][i + 2]; var c = []; for (i = 0; i < q[1].length; i += 2) c.push([+q[1][i], +q[1][i + 1]]); P = { id: s, f: f, caps: c, k: 0, col: 3, rot: 0, sw: false, run: null, end: 0, undo: [] }; }
  function now() { var c = P.caps[P.k]; return P.sw ? [c[1], c[0]] : c; }
  function putP() { if (P.run || P.end || P.k >= P.caps.length) return; var c = now(), a = B.put(P.f, P.col, P.rot, c[0], c[1]); if (!a) return; P.undo.push(P.f.slice()); P.f = a.f; P.k++; P.col = 3; P.rot = 0; P.sw = false; P.run = { s: B.simulate(a.f, true), i: 0, t: 5 }; DS.buzz(10); }
  function lose() { return P.f.some(vir); }
  function stepP() { if (!P.run || --P.run.t > 0) return; var r = P.run, s = r.s; if (r.i < s.n) { P.f = s.shots[r.i].f; if (!r.hot) { r.hot = true; r.t = 8; return; } r.hot = false; r.i++; P.f = r.i < s.n ? s.shots[r.i].f : s.f; r.t = 5; return; } P.f = s.f; P.run = null; if (!lose()) { P.end = 1; save.solved[P.id] = 1; persist(); K.kick("win"); } else if (P.k >= P.caps.length) P.end = 2; }
  function drawPuz() {
    if (!P) loadP(); stepP(); back(); var g = DS.g, i, L = window.PUZZLES[save.plv], no = save.no[save.plv] % L[1].length; bottle(X, Y, S); var hot = P.run && P.run.hot ? P.run.s.shots[P.run.i].gone : {};
    for (i = 0; i < 128; i++) if (P.f[i]) { cell(P.f[i], X + (i & 7) * S, Y + (i >> 3) * S, S); if (hot[i] && DS.tick & 1) { g.fillStyle = "rgba(255,255,255,.8)"; g.fillRect(X + (i & 7) * S, Y + (i >> 3) * S, S, S); } }
    if (!P.run && !P.end) { var c = now(), a = B.put(P.f, P.col, P.rot, c[0], c[1]); if (a) a.at.forEach(function (q) { cell(a.f[q], X + (q & 7) * S, Y + (q >> 3) * S, S, 0.35 + 0.2 * K.pulse(18)); }); if (P.rot) { cell(0x14 | c[0], X + P.col * S, Y + 2 * S, S); cell(0x10 | c[1], X + P.col * S, Y + S, S); } else { cell(0x18 | c[0], X + P.col * S, Y + 2 * S, S); cell(0x1C | c[1], X + (P.col + 1) * S, Y + 2 * S, S); } }
    for (i = 0; i < 8; i++) DS.hit("col:" + i, X + i * S, Y, S, 176);
    if (P.end) { K.rr(g, X - 4, Y + 48, 96, 42, 7); g.fillStyle = P.end === 1 ? "#fff4b0" : "#f0e4e8"; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke(); K.fitx(P.end === 1 ? "ぜんめつ！" : "あと すこし", X + 44, Y + 54, 15, P.end === 1 ? "#d02050" : INK, "center", 88, true); K.fitx(P.end === 1 ? "なおりました" : "もういちど どうぞ", X + 44, Y + 74, 10, INK, "center", 88, true); var t = K.t("win", 24); if (t >= 0) for (i = 0; i < 9; i++) K.star(X + 44 + Math.cos(i * 0.7) * 60 * t, Y + 68 + Math.sin(i * 0.7) * 70 * t, 6 * (1 - t) + 1, COL[i % 3 + 1], t * 5 + i); }
    sheet(118, 12, 90, 78, "おだい", "#ffb0c0"); K.fitx("カプセル " + P.caps.length + "こで", 163, 23, 10.5, INK, "center", 80, true); K.fitx("ぜんめつ！", 163, 35, 15, "#d02050", "center", 80, true); P.caps.forEach(function (q, k) { var n = P.caps.length, w = 82 / n; capsule(q, 122 + w * (k + 0.5), 70, Math.min(13, w / 2 - 2), k < P.k ? 0.25 : 1); if (k === P.k && !P.end) { g.fillStyle = "#d02050"; g.fillRect(122 + w * k + 3, 81, w - 6, 2); } });
    K.btn("turn", 118, 98, 43, 32, "まわす", false, { c: "#2888c8", c2: "#145080", line: INK, z: 12 }); K.btn("undo", 165, 98, 43, 32, "もどす", false, { c: "#8a5a94", c2: "#54305c", line: INK, z: 12 }); K.btn("put", 118, 136, 90, 36, P.end === 1 ? "つぎの もんだい" : P.end ? "やりなおす" : "おとす", true, { on: "#fff4b0", on2: "#ffc840", inkOn: INK, line: INK, z: 14 }); K.fitx("ビンを さわって 列を えらぶ", 163, 180, 8.5, INK, "center", 90, true); K.fitx("ゲームは うごきません", 163, 193, 8.5, "#8a5068", "center", 90, true);
    sheet(216, 12, 98, 104, "むずかしさ"); window.PUZZLES.forEach(function (q, k) { var y = 26 + k * 28, n = q[1].filter(function (z) { return save.solved[z]; }).length; K.btn("lv:" + k, 223, y, 84, 24, "", k === save.plv, { c: "#e8d8e0", c2: "#c8b0c0", on: "#fff4b0", on2: "#ffc840", line: INK }); K.fitx(q[0] + "こで", 229, y + 6, 11, INK, "left", 36, true); K.fitx(n + "/" + q[1].length, 302, y + 6.5, 10, "#a01040", "right", 34, true); });
    sheet(216, 128, 98, 78, save.solved[P.id] ? "とけた もんだい" : "もんだい", save.solved[P.id] ? "#b8e0b0" : ""); K.fitx("第 " + (no + 1) + " 問", 265, 141, 16, INK, "center", 84, true); K.btn("prev", 223, 168, 40, 28, "まえ", false, { c: "#8a5a94", c2: "#54305c", line: INK, z: 12 }); K.btn("next", 267, 168, 40, 28, "つぎ", false, { c: "#8a5a94", c2: "#54305c", line: INK, z: 12 });
  }
  function go(d) { var n = window.PUZZLES[save.plv][1].length; save.no[save.plv] = (save.no[save.plv] % n + d + n) % n; persist(); loadP(); }
  function side() { if (P.rot === 0 && P.col > 6) P.col = 6; }

  // ---- 3．カルテ ----
  function drawRec(V) {
    back(); var g = DS.g, sp = spSel || (on(V) && SPEED[V.sp] ? V.sp : 3), i; sheet(6, 12, 308, 196, "カルテ");
    [4, 3, 2].forEach(function (s, k) { K.btn("s" + s, 18 + k * 44, 24, 40, 17, SPEED[s], s === sp, { c: "#8a5a94", c2: "#54305c", on: "#fff4b0", on2: "#ffc840", inkOn: INK, line: INK, z: 10.5 }); }); K.fitx("ゲームの さいこう点", 226, 27, 10, "#6a5478", "right", 74, true); K.fitx(String(save.top), 306, 24, 15, "#d02050", "right", 76, true);
    for (i = 0; i < 24; i++) { var x = 15 + (i / 8 | 0) * 98, y = 46 + (i % 8) * 19.6, r = save.rec[sp + ":" + i], nw = on(V) && level(V) === i && V.sp === sp; if (i > 20) { var q = [["たいじ", save.kill + "ひき"], ["クリア", save.clear + "回"], ["ホールド", save.holds + "回"]][i - 21]; K.fitx(q[0], x + 4, y + 4, 9.5, "#8a5a94", "left", 48, true); K.fitx(q[1], x + 91, y + 3, 11.5, "#8a5a94", "right", 40, true); continue; } K.rr(g, x, y, 94, 17.4, 3); g.fillStyle = nw ? "#fff0a0" : r ? "#e4f4dc" : "rgba(200,170,190,.18)"; g.fill(); K.fitx("Lv" + i, x + 4, y + 4, 10, "#6a5478", "left", 24, true); if (r) { K.fitx(r.c + "こ", x + 60, y + 3, 11.5, "#d02050", "right", 32, true); K.fitx(clock(r.t), x + 91, y + 3.5, 10.5, INK, "right", 28, true); } else K.fitx("―", x + 60, y + 4, 10, "#c8b8c4", "right", 20); }
  }
  DS.dbg = function () { var V = DS.V, f = on(V), p = f && falling(V); return { on: !!f, hold: hold, used: used, p: p, out: memo.v && { n: memo.v.s.n, v: memo.v.s.v, f: memo.v.s.f }, plan: plan, sess: sess, art: !!art, queue: queue, L: [V.cur, V.next, V.after], save: { top: save.top, rec: save.rec, kill: save.kill, holds: save.holds, clear: save.clear } }; };
  DS.start({
    assets: {}, font: { rows: [], daku: "none" }, init: function (V) { "ph demo two pause y x cur hide next after n v1 v2 v3 lv sp".split(" ").forEach(function (k) { if (!(k in V)) V[k] = 0; }); }, update: update, closed: persist,
    draw: function (g, V) { if (msgT > 0) msgT--; [drawPlay, drawPuz, drawRec][tab](V); K.tabs(TABS, tab, { bg: INK, on: "#fffdf2", on2: "#fbd4d8", off: "#c83860", off2: "#8c1c40", inkOn: INK, inkOff: "#fff0f4", line: INK, z: 13 }); },
    tap: function (id) {
      var V = DS.V; if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); spSel = 0; } else if (id === "hold") tryHold(V); else if (id === "rx") prescribe(V); else if (id === "num") { save.num = !save.num; persist(); } else if (id === "look") { save.look = !save.look; queue = []; if (save.look) fill(); persist(); DS.buzz(15); say(save.look ? "6つ先まで 見せます" : "ゲームの ならびのまま"); }
      else if (id.indexOf("col:") === 0) { if (P.end || P.run) return; var c = +id.slice(4); if (c === P.col) putP(); else { P.col = c; side(); } } else if (id === "turn") { if (P.end || P.run) return; if (P.rot) { P.rot = 0; P.sw = !P.sw; side(); } else P.rot = 1; } else if (id === "put") { if (P.end === 1) go(1); else if (P.end) loadP(); else putP(); } else if (id === "undo") { if (!P.run && P.undo.length) { P.f = P.undo.pop(); P.k--; P.end = 0; } } else if (id === "prev") go(-1); else if (id === "next") go(1); else if (id.indexOf("lv:") === 0) { save.plv = +id.slice(3); persist(); loadP(); } else if (/^s\d/.test(id)) spSel = +id[1];
    }
  });
})();
