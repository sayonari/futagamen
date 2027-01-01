/* ドンキーコング 2画面目 ―― 建設現場の見取り図
 *  あそぶ … いまの面の本物の図に，樽の転がる先（次に下りるかもしれないハシゴ），ハンマー，残りのボルトを重ねる．近づく樽を「いま とべ！」と教える．大きなボーナス，ハンマーの残り
 *  攻略   … 25m・75m・100m の道順と，気をつける所
 *  面べつ・きろく … 記録帳（rec.js）
 * 読むだけ（書き込みなし）．番地は games/donkeykong/NOTES.md
 */
(function () {
  "use strict";
  var TABS = [["あそぶ", "mario"], ["攻略", "hammer"], ["面べつ", "bar0"], ["きろく", "bar2"]], tab = +(DS.q.get("tab") || 0), pick = +(DS.q.get("st") || 0);
  var ZN = { 1: "25m", 3: "75m", 4: "100m" }, ORD = { 1: 0, 3: 1, 4: 2 }, ICON = { 1: "bar0", 3: "spring", 4: "fire" };       // $53：2 は使われない（50m の面は無い）
  var save = REC.init({ key: "donkeykong_ds", stages: [{ k: 1, name: "25m" }, { k: 3, name: "75m" }, { k: 4, name: "100m" }] });
  var LIST = [{ k: 1, name: "25m" }, { k: 3, name: "75m" }, { k: 4, name: "100m" }], way = DS.load("donkeykong_way", 1);
  var prevScore = -1, prevRv = 0, hamMax = 0x4B, hamWas = false, hamEnd = 0, msg = null, rn = 0, lastZone = 0;
  RV.theme({ card: "#fffaf0", line: "#d8433a", ink: "#2a2440", sub: "#6a6488", accent: "#d8433a", dark: "#2a3a8a", hi: "#ffd23c" });

  function score(V) { if (V.who) return REC.bcd(V.s20) * 10000 + REC.bcd(V.s21) * 100 + REC.bcd(V.s22); return REC.bcd(V.sc0) * 10000 + REC.bcd(V.sc1) * 100 + REC.bcd(V.sc2); }
  function live(V) { return V.frozen === 0 && ZN[V.zone]; }
  function on(V) { return live(V) && V.demo === 0 && (V.who ? V.over2 : V.over) === 0; }
  function ham(V) { return V.mstate === 0x0A; }
  function rivets(V) { var n = 0; for (var i = 0; i < 8; i++) if (V["rv" + i]) n++; return n; }
  function update(V) {
    var o = !!on(V), sc = score(V); if (V.zone !== lastZone) { N.dirty(); lastZone = V.zone; }
    if ((o || V.demo) && (rn++ % 4) === 0) N.read({ bgBank: 0x1000, mask: [[0, 16, 80, 16], [104, 24, 152, 8], [160, 32, 96, 16]] });
    REC.feed({ on: o, score: sc, order: V.level * 3 + (ORD[V.zone] || 0), stage: V.zone, name: "L" + (V.level + 1) + " " + ZN[V.zone], dead: V.mstate === 0xFF, keep: V.kind === 0x1C });
    var s = REC.sess;
    if (o && s) {
      var h = ham(V), d = sc - prevScore, rv = V.zone === 4 ? rivets(V) : 0; if (h && !hamWas) hamMax = Math.max(1, V.hammer); if (hamWas && !h) hamEnd = 5; if (hamEnd > 0) hamEnd--;
      if (prevScore >= 0 && d > 0 && V.mstate !== 0xFF) {
        if ((h || hamEnd > 0) && (d === 300 || d === 500 || d === 800)) { s.x.smash = (s.x.smash || 0) + 1; REC.add("smash"); msg = { t: 26, a: "こわした！", b: "+" + d }; }
        else if (!h && d % 100 === 0 && d <= 300) { var j = d / 100 - Math.max(0, rv - prevRv); if (j > 0) { s.x.jump = (s.x.jump || 0) + j; REC.add("jump", j); REC.max("jump1", s.x.jump); msg = { t: 20, a: "とびこえた！", b: "+" + d }; } }
      }
      hamWas = h; prevRv = rv; if (V.level + 1 > (save.x.loop || 0)) REC.max("loop", V.level + 1);
    } else hamWas = false; prevScore = o ? sc : -1;
  }

  // ---- 樽の転がり方（$DB2D〜．階は下から 1〜6．奇数の階は左へ，偶数の階は右へ 1コマ 1ドット）----
  var LAD = { 2: [[92, 202], [196, 198]], 3: [[44, 167], [108, 170]], 4: [[76, 142], [124, 140], [196, 137]], 5: [[44, 107], [84, 109], [180, 113]], 6: [[100, 81], [196, 77]] };
  var BASE = { 1: [92, 202, -1], 2: [44, 167, 1], 3: [76, 142, -1], 4: [44, 107, 1], 5: [100, 81, -1], 6: [77, 50, 1] };
  function rail(f, x) { var b = BASE[f]; return b[1] + b[2] * (x - b[0]) / 24; }
  function barrels(V) { var a = []; if (V.zone !== 1 || !V.oam || !V.bs) return a; for (var i = 0; i < 9; i++) { var o = 48 + i * 16; if (V.oam[o] < 0xEF && V.bs[i]) a.push({ s: V.bs[i], f: V.bf[i], x: V.oam[o + 3], y: V.oam[o] }); } return a; }
  function path(b, len) {               // これから通る線：[[x,y],…] と，下りるかもしれないハシゴ
    var p = [[b.x, b.y]], f = b.f, x = b.x, forks = []; if (b.s !== 1 || !BASE[f]) return { p: p, forks: forks };
    while (len > 0 && f >= 1) { var dir = f & 1 ? -1 : 1, end = f & 1 ? 19 : 219; if (f === 1) end = 32; var go = Math.min(len, Math.abs(end - x)); (LAD[f] || []).forEach(function (l) { var d = (l[0] - x) * dir; if (d >= 0 && d <= go) forks.push([l[0], rail(f, l[0]), l[1], len - d]); }); x += dir * go; p.push([x, rail(f, x)]); len -= go; if (len <= 0 || f === 1) break; f--; p.push([x + dir * 6, rail(f, x) - 8]); p.push([x, rail(f, x)]); len -= 26; }
    return { p: p, forks: forks };
  }
  function threat(V) {                  // マリオと同じ高さで近づいてくる，いちばん近い樽までのドット（1コマ 1ドット＝60 で 1秒）
    var best = null; barrels(V).forEach(function (b) { if (b.s !== 1) return; var dir = b.f & 1 ? -1 : 1, d = (V.mx - b.x) * dir; if (Math.abs(b.y - 4 - V.my) > 9 && !(V.mstate === 4 && Math.abs(b.y - 4 - V.my) < 24)) return; if (d > -6 && d < 130 && (best === null || d < best)) best = d; }); return best;
  }

  // ---- 絵 ----
  var S = 0.83, X0 = 4, Y0 = 4, CY = 26;
  function sx(x) { return X0 + x * S; } function sy(y) { return Y0 + (y - CY) * S; }
  function page() { K.draw(K.cache("page", 320, 240, function (g) {
    var b = g.createLinearGradient(0, 0, 0, 240); b.addColorStop(0, "#4ab4ff"); b.addColorStop(1, "#c4ecff"); g.fillStyle = b; g.fillRect(0, 0, 320, 240); g.fillStyle = "rgba(255,255,255,.75)"; [[40, 30], [150, 70], [262, 26], [290, 130], [20, 150], [200, 190]].forEach(function (c) { [[0, 0, 13], [13, 3, 10], [-13, 4, 9]].forEach(function (q) { g.beginPath(); g.arc(c[0] + q[0], c[1] + q[1], q[2], 0, 7); g.fill(); }); });
    [[0, 205], [0, 96]].forEach(function (q, k) { g.fillStyle = k ? "rgba(216,67,58,.25)" : "rgba(216,67,58,.35)"; g.fillRect(0, q[1], 320, 3); g.fillRect(0, q[1] + 11, 320, 3); g.strokeStyle = g.fillStyle; g.lineWidth = 2.5; g.beginPath(); for (var x = 0; x < 320; x += 12) { g.moveTo(x, q[1] + 12); g.lineTo(x + 6, q[1] + 2); g.lineTo(x + 12, q[1] + 12); } g.stroke(); });
  }), 0, 0); }
  var ROUTE = { 1: [[56, 207], [204, 203], [204, 174], [116, 171], [116, 145], [132, 144], [132, 114], [92, 112], [92, 84], [204, 81], [204, 54], [148, 56], [148, 34], [112, 34]], 3: [[24, 192], [28, 192], [28, 152], [40, 152], [56, 150], [56, 106], [84, 104], [104, 104], [120, 108], [124, 118], [156, 128], [156, 96], [182, 88], [180, 56], [148, 56], [148, 32], [112, 32]] };
  var RVT = [[67, 184], [187, 184], [67, 144], [187, 144], [67, 104], [187, 104], [67, 64], [187, 64]];
  function route(z, X, Y, s) { var g = DS.g, p = ROUTE[z], t = DS.tick; if (!p) return; g.lineJoin = g.lineCap = "round"; function l() { g.beginPath(); p.forEach(function (q, i) { if (i) g.lineTo(X(q[0]), Y(q[1])); else g.moveTo(X(q[0]), Y(q[1])); }); } g.strokeStyle = "rgba(255,236,80,.28)"; g.lineWidth = 6 * s; l(); g.stroke(); g.strokeStyle = "#ffe83c"; g.lineWidth = 2 * s; g.setLineDash([5, 5]); g.lineDashOffset = -t * 0.8; l(); g.stroke(); g.setLineDash([]); var q = p[p.length - 1], r = p[p.length - 2]; K.arrow(g, X(q[0]), Y(q[1]), Math.atan2(q[1] - r[1], q[0] - r[0]), 6 * s, "#ffe83c"); }
  function rivet(g, x, y, s, t) { g.strokeStyle = t >> 1 & 1 ? "#fff36a" : "#ff8a2a"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, s, 0, 7); g.stroke(); }
  function stage(V) {
    var g = DS.g, t = DS.tick, i; K.box(2, 2, 216, 180, 7, "#0c0a20", "#fff", 2); g.save(); K.path(g, 4, 4, 212, 176, 5); g.clip(); g.imageSmoothingEnabled = true;
    if (N.bg) g.drawImage(N.bg, 0, CY, 256, 212, X0, Y0, 256 * S, 212 * S); else if (DS.img["st" + V.zone]) g.drawImage(DS.img["st" + V.zone], 0, CY, 256, 212, X0, Y0, 256 * S, 212 * S);
    var run = V.started && !V.clr; if (run && way && V.zone !== 4) route(V.zone, sx, sy, 0.8);
    if (run && V.zone === 1) barrels(V).forEach(function (b) { if (b.s === 2) { K.arrow(g, sx(b.x + 8), sy(b.y + 26), 1.57, 5, "#ff8a2a"); return; } if (b.s >= 0xC0) { K.arrow(g, sx(b.x + 8), sy(b.y + 26), 1.57, 6, t >> 1 & 1 ? "#ff3a3a" : "#ffd23c"); return; } var q = path(b, 120); if (q.p.length < 2) return; g.strokeStyle = "#ff8a2a"; g.lineWidth = 2; g.lineJoin = "round"; g.globalAlpha = 0.9; g.setLineDash([3, 3]); g.lineDashOffset = -t * 1.2; g.beginPath(); q.p.forEach(function (c, i) { if (i) g.lineTo(sx(c[0] + 8), sy(c[1] + 10)); else g.moveTo(sx(c[0] + 8), sy(c[1] + 10)); }); g.stroke(); q.forks.forEach(function (c) { g.strokeStyle = "#ff4a6a"; g.globalAlpha = 0.75; g.beginPath(); g.moveTo(sx(c[0] + 8), sy(c[1] + 10)); g.lineTo(sx(c[0] + 8), sy(c[2] + 8)); g.stroke(); K.arrow(g, sx(c[0] + 8), sy(c[2] + 6), 1.57, 4, "#ff4a6a"); }); g.setLineDash([]); g.globalAlpha = 1; var e = q.p[q.p.length - 1], r = q.p[q.p.length - 2]; K.arrow(g, sx(e[0] + 8), sy(e[1] + 10), Math.atan2(e[1] - r[1], e[0] - r[0]), 5, "#ff8a2a"); });
    if (V.oam) N.sprites(g, V.oam, sx, sy, S, 0);
    if (run && V.zone === 3) { [[56, -1], [120, 1]].forEach(function (l) { for (var k = 0; k < 3; k++) { var y = 90 + ((k * 40 + t * 2 * 1) % 120) * 1; if (l[1] < 0) y = 300 - y; K.arrow(g, sx(l[0]), sy(y), l[1] * 1.57, 4.5, "rgba(120,240,255,.85)"); } }); }
    if (run && V.zone === 4) for (i = 0; i < 8; i++) if (!V["rv" + i]) rivet(g, sx(RVT[i][0]), sy(RVT[i][1] + 4), 7 + (t >> 1 & 3), t); else { K.t("×", sx(RVT[i][0]), sy(RVT[i][1]) - 5, 12, "#ff5a5a", { a: "c", o: "#0c0a20", ow: 3 }); }
    if (V.oam && !ham(V)) for (i = 52; i < 56; i += 2) if (V.oam[i * 4] < 0xEF && V.oam[i * 4 + 1] === 0xF6) { g.strokeStyle = t >> 2 & 1 ? "#ffe83c" : "#fff"; g.lineWidth = 1.8; g.beginPath(); g.arc(sx(V.oam[i * 4 + 3] + 4), sy(V.oam[i * 4] + 9), 9, 0, 7); g.stroke(); }
    if (V.mstate !== 0xFF && V.my < 0xEF) { g.strokeStyle = "#8ff0ff"; g.lineWidth = 1.6; K.path(g, sx(V.mx) - 2, sy(V.my) - 1, 18 * S + 3, 18 * S + 2, 5); g.stroke(); }
    if (msg) K.t(msg.b, sx(V.mx + 8), Math.max(8, sy(V.my) - 18 - (24 - msg.t) * 0.4), 15, "#fff36a", { a: "c", o: "#5a1000", ow: 4 });
    g.restore(); DS.hit("way", 4, 4, 212, 176); g.imageSmoothingEnabled = false;
  }
  function strip(a, b, fill, col, art) { RV.card(2, 185, 216, 27, fill, "#fff", 1.6); if (art) K.spr(art, 16, 198.5, 1.2, { c: 1 }); K.t(a, art ? 30 : 10, 191, 14, col || "#fff", { w: b ? 84 : 180 }); if (b) K.t(b, 211, 192.5, 11.5, col || "#fff", { a: "r", w: 94 }); }
  function coach(V) {
    var z = V.zone, t = DS.tick; if (msg && --msg.t < 0) msg = null;
    if (V.demo) { strip("デモ中", "START で はじまる", "#5a6488"); return; } if (V.clr) { strip("クリア！", "ボーナス " + REC.bcd(V.bonus) * 100 + " 点", "#12a04e", "#fff", "mario"); return; } if (!V.started) { strip("よーい…", "のこり " + V.lives, "#5a6488", "#fff", "mario"); return; } if (V.mstate === 0xFF) { strip("やられた…", "のこり " + V.lives, "#8a3048", "#fff", "bar1"); return; }
    if (ham(V)) { strip("たたけ！", "ハシゴは のぼれない", "#d8433a", "#fff", "hammer"); return; }
    if (z === 1) {
      var d = threat(V); if (d === null) { strip("樽は まだ遠い", way ? "黄色い線が 道" : "図にさわると 道", "#2a5ab8", "#fff", "bar0"); return; }
      var hot = d >= 10 && d <= 32, g = DS.g; RV.card(2, 185, 216, 27, hot ? (t & 1 ? "#ffe23c" : "#ff9a1a") : "#1a1a38", "#fff", 1.6); K.t(hot ? "いま とべ！" : d < 10 ? "！！" : "樽が くる", 10, 191, 14, hot ? "#a01800" : "#ffd23c", { w: 70 });
      var bx = 88, bw = 122; K.box(bx, 193, bw, 11, 5, "#3a3a60"); K.box(bx + bw * 10 / 130, 191, bw * 22 / 130, 15, 3, "#3ad060"); var x = bx + bw * Math.max(0, Math.min(1, d / 130)); K.spr("bar" + (t >> 1 & 1), x, 198.5, 1, { c: 1 }); K.spr("mario", bx - 3, 198, 0.9, { c: 1 }); return;
    }
    if (z === 3) { var x3 = V.mx + 8, y3 = V.my, a = y3 < 60 ? ["ゴールは 左の上", "バネを よけて"] : x3 < 46 ? ["上りの リフトへ", "近づいたら 右へ"] : x3 < 70 ? ["まん中の 足場へ", "上まで いくと あぶない"] : x3 < 110 ? ["下りの リフトへ", "足もとに 来たら 右へ"] : x3 < 134 ? ["すぐ 右の足場へ", "下まで いくと あぶない"] : ["右の ハシゴへ", "上ると コングの階"]; strip(a[0], a[1], "#2a5ab8", "#fff", "spring"); return; }
    var r = 8 - rivets(V); strip("ボルト あと " + r, r === 8 ? "上を通ると ぬける" : "ぬいた所は とびこえる", "#2a5ab8", "#fff", "fire");
  }
  function side(V) {
    var X = 222, W = 95, b = REC.bcd(V.bonus) * 100, low = b <= 1000, s = REC.sess, t = DS.tick, i, x = s ? s.x : {}, rec = REC.stageRec(V.zone);
    RV.card(X, 2, W, 42, low ? (t >> 2 & 1 ? "#ff5a4a" : "#d8433a") : "#2a3a8a", "#fff", 1.8); K.t(low ? "いそげ！" : "ボーナス", X + 8, 6, 10, "#ffe9a0", { w: 60 }); K.t("" + b, X + W - 7, 15, 25, low ? "#fff36a" : "#fff", { a: "r", w: W - 14 });
    RV.card(X, 49, W, 48); K.t("L" + (V.level + 1), X + 8, 53, 16, "#2a2440"); for (i = 0; i < Math.min(4, V.lives); i++) K.spr("mario", X + W - 19 - i * 12, 52, 0.95); LIST.forEach(function (q, i) { var c = q.k === V.zone, dn = ORD[q.k] < ORD[V.zone]; K.box(X + 5 + i * 29, 73, 27, 19, 4, c ? "#d8433a" : dn ? "#8ad07a" : "#e4dcd0"); K.t(q.name, X + 18.5 + i * 29, 77.5, 9.5, c ? "#fff" : dn ? "#1a5a20" : "#8a8098", { a: "c", w: 25 }); });
    RV.card(X, 102, W, 34, ham(V) ? "#ffe23c" : "#fffaf0"); K.spr("hammer", X + 14, 119, 1.35, { c: 1, al: ham(V) ? 1 : 0.4 }); if (ham(V)) { K.t((V.hammer * 11 / 60).toFixed(1) + " 秒", X + W - 8, 106, 14, V.hammer < 0x12 ? "#d02818" : "#2a2440", { a: "r", w: 58 }); K.bar(X + 28, 124, W - 36, 7, V.hammer / hamMax, "#ff7a2a", "#e4dcd0"); } else K.t(V.zone === 3 ? "この面は なし" : "ハンマー", X + 28, 113, 12, "#8a8098", { w: W - 36 });
    RV.card(X, 141, W, 71); [["とびこえた", x.jump || 0], ["こわした", x.smash || 0], ["タイム", on(V) ? REC.time(REC.stageTime()) : "-"], ["最速", REC.time(rec.t)]].forEach(function (q, i) { K.t(q[0], X + 8, 145.5 + i * 16.5, 10, "#6a6488", { w: 48 }); K.t("" + q[1], X + W - 8, 144 + i * 16.5, 13, i === 3 ? "#d8433a" : "#2a2440", { a: "r", w: 40 }); });
  }
  function drawTitle(V) {
    var t = DS.tick, g = DS.g; K.box(2, 2, 316, 116, 8, "#0c0a20", "#fff", 2); g.save(); K.path(g, 4, 4, 312, 112, 6); g.clip();
    [[96, 1], [62, -1]].forEach(function (q, k) { g.strokeStyle = "#e8408a"; g.lineWidth = 2; g.beginPath(); g.moveTo(4, q[0] + 6 * q[1]); g.lineTo(316, q[0] - 6 * q[1]); g.moveTo(4, q[0] + 6 * q[1] + 9); g.lineTo(316, q[0] - 6 * q[1] + 9); g.stroke(); });
    for (var i = 0; i < 4; i++) { var x = 340 - (t * 2.2 + i * 96) % 384; K.spr("bar" + (t >> 1 & 1), x, 101 - (x - 160) * 0.038 - 16, 1.2, { c: 1 }); } var bx = 384 - (t * 2.2 % 96), jump = (t * 2.2 + 0) % 96, near = Math.abs((340 - (t * 2.2) % 96) - 0) < 0; var ph = ((t * 2.2) % 96), jy = ph > 30 && ph < 70 ? Math.sin((ph - 30) / 40 * Math.PI) * 20 : 0; K.spr(jy ? "marioj" : "mario" + (t >> 1 & 1 ? "" : "2"), 28, 88 - jy, 1.35, { c: 1 });
    K.t("DONKEY KONG", 160, 10, 26, "#ffb02a", { a: "c", o: "#a02010", ow: 5, w: 290 }); g.restore();
    RV.card(2, 123, 154, 52, "#2a3a8a", "#fff"); K.t("じぶんの最高", 12, 128, 11, "#ffe9a0", { w: 100 }); K.t("" + save.hi, 146, 142, 24, "#fff", { a: "r", w: 134 }); RV.card(162, 123, 156, 52); K.t("いちばん先", 172, 128, 11, "#6a6488", { w: 90 }); K.t(save.bestName || "-", 308, 143, 21, "#2a2440", { a: "r", w: 134 });
    RV.card(2, 180, 316, 32); K.spr("bar0", 20, 196, 1.3, { c: 1 }); K.t("樽が マリオ1〜2人ぶんまで 来たら とぶ", 38, 189, 13.5, "#2a2440", { w: 270 });
  }
  // ---- 攻略 ----
  var HOW = { 1: ["さいしょの樽は まっすぐ 落ちてくる．すぐ 右へ 走ろう", "切れていない ハシゴだけ 使う．のぼる前に 上の樽を 見る", "樽が ハシゴを 下りるのは 4回に 1回くらい．下の階が 混むと 下りない"], 3: ["左の柱は 上り，右の柱は 下りの リフト", "下りリフトの 右はしから とぶ．高いうちなら 上の足場にも とどく", "コングの階では バネが 高くはねた時に くぐる"], 4: ["8本の ボルトを ぜんぶ ぬけば クリア", "ぬいた所は 穴．歩くと 落ちるので とびこえる", "ハンマーは 2つ．火の玉を たたいて 時間を かせぐ"] };
  function drawHow(V) {
    var z = pick || (live(V) ? V.zone : 1), im = DS.img["st" + z], g = DS.g, s = 0.62; LIST.forEach(function (q, i) { K.btn("st:" + q.k, 4 + i * 105, 3, 102, 25, q.name, q.k === z ? "#d8433a" : "#5a7ab8", "#fff", 15); });
    K.box(3, 36, 164, 176, 7, "#0c0a20", "#fff", 2); g.save(); K.path(g, 5, 38, 160, 172, 5); g.clip(); var X = function (x) { return 6 + x * s; }, Y = function (y) { return 44 + (y - 24) * 0.8; }; g.imageSmoothingEnabled = true; if (im && im.width) g.drawImage(im, 0, 24, 256, 208, 6, 44, 256 * s, 208 * 0.8); g.imageSmoothingEnabled = false; route(z, X, Y, 0.9);
    if (z === 4) RVT.forEach(function (q, i) { rivet(g, X(q[0]), Y(q[1] + 4), 6 + (DS.tick >> 1 & 1), DS.tick); }); if (z === 1) [[36, 78], [36, 134]].forEach(function (q) { K.spr("hammer", X(q[0]), Y(q[1]), 0.8, { c: 1 }); }); if (z === 4) [[24, 119], [128, 78]].forEach(function (q) { K.spr("hammer", X(q[0]), Y(q[1]), 0.8, { c: 1 }); }); if (z === 3) K.spr("spring", X(150 + DS.tick * 3 % 40), Y(52 - Math.abs(Math.sin(DS.tick * 0.4)) * 20), 0.8, { c: 1 }); g.restore();
    HOW[z].forEach(function (q, i) { var y = 36 + i * 59.5; RV.card(172, y, 146, 56, "#fffaf0"); K.box(177, y + 5, 18, 18, 9, "#d8433a"); K.t("" + (i + 1), 186, y + 7.5, 12, "#fff", { a: "c" }); K.p(q, 200, y + 5, 112, 47, 11.5, "#2a2440", { v: "m", lh: 1.28 }); });
  }

  DS.dbg = function () { var V = DS.V; return { on: !!on(V), score: score(V), threat: threat(V), barrels: barrels(V), rivets: rivets(V), save: save, sess: REC.sess }; };
  DS.start({
    assets: { art: "assets/art.png", st1: "assets/st1.png", st3: "assets/st3.png", st4: "assets/st4.png" },
    init: function (V) { var d = { sc0: 0, sc1: 0, sc2: 0, bonus: 0, hammer: 0, frozen: 1, started: 0, zone: 1, level: 0, lives: 0, demo: 0, mstate: 0, my: 0xC7, mx: 0, over: 0, over2: 0, floor: 0, who: 0, clr: 0, kind: 0, s20: 0, s21: 0, s22: 0 }; for (var i = 0; i < 8; i++) d["rv" + i] = 0; for (var k in d) if (!(k in V)) V[k] = d[k]; },
    update: update,
    draw: function (g, V) {
      K.begin(); page(); if (tab === 0) { if (live(V)) { stage(V); side(V); coach(V); } else drawTitle(V); } else if (tab === 1) drawHow(V); else if (tab === 2) RV.stages(on(V) ? V.zone : -1, LIST, function (k) { return ICON[k]; });
      else RV.summary([["とびこえた", save.x.jump || 0, "marioj"], ["1ゲームで", save.x.jump1 || 0, "bar0"], ["こわした", save.x.smash || 0, "hammer"]]);
      K.tabs(TABS, tab, { bg: "#2a3a8a", on: "#ffd23c", onT: "#8a1c10", off: "#d8433a", offT: "#fff", line: "#fff" });
    },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); pick = 0; } else if (id.indexOf("st:") === 0) pick = +id.slice(3); else if (id === "way") { way = way ? 0 : 1; DS.save("donkeykong_way", way); } else RV.tap(id); }
  });
})();
