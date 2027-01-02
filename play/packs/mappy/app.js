/* マッピー 2画面目 ―― 屋敷の見取り図と，盗品のそろえ方
 *  屋敷   … 屋敷の端から端までの本物の図（盗品・ドア・トランポリン）に，全員の居場所を重ねる．かくれたニャームコ，マイクロウェーブで何匹さらえるか，次に取ると何倍か
 *  盗品   … 5種類の点数と，そろえる順番のすすめ
 *  トクする技 … マイクロウェーブの道連れ・かくれたニャームコなどの点数
 *  きろく … 面ごとの記録
 * 読むだけ．番地の意味は NOTES.md
 */
(function () {
  "use strict";
  var TABS = [["屋敷", "map0"], ["盗品", "it3"], ["トクする技", "nya0"], ["きろく", "goro0"]], tab = +(DS.q.get("tab") || 0);
  var NEW = { r: {}, top: 0, hi: 0, miss: 0, wave: 0, hide: 0, combo: 0 }, save = Object.assign({}, NEW, DS.load("mappy_ds", null) || {});
  var ITEM = [["ラジカセ", 100], ["テレビ", 200], ["マイコン", 300], ["名画", 400], ["金庫", 500]], prev = null, resetArm = 0, roundStart = 0, house = null, rn = 0, sig = "", note = null;
  var RGB = ["666666", "002a88", "1412a7", "3b00a4", "5c007e", "6e0040", "670600", "561d00", "333500", "0b4800", "005200", "004f08", "00404d", "000000", "000000", "000000", "adadad", "155fd9", "4240ff", "7527fe", "a01acc", "b71e7b", "b53120", "994e00", "6b6d00", "388700", "0c9300", "008f32", "007c8d", "000000", "000000", "000000", "fffeff", "64b0ff", "9290ff", "c676ff", "f36aff", "fe6ecc", "fe8170", "ea9e22", "bcbe00", "88d800", "5ce430", "45e082", "48cdde", "4f4f4f", "000000", "000000", "fffeff", "c0dfff", "d3d2ff", "e8c8ff", "fbc2ff", "fec4ea", "feccc5", "f7d8a5", "e4e594", "cfef96", "bdf4ab", "b3f3cc", "b5ebf2", "b8b8b8", "000000", "000000"].map(function (h) { return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)]; });
  var CHR = (function () { var s = atob(MAPBG), a = new Uint8Array(4096); for (var i = 0; i < 4096; i++) a[i] = s.charCodeAt(i); return a; })();

  function persist() { DS.save("mappy_ds", save); }
  function bcd(b) { return (b >> 4) * 10 + (b & 15); }
  function scoreOf(V) { return bcd(V.sc2) * 10000 + bcd(V.sc1) * 100 + bcd(V.sc0); }
  function inGame(V) { return V.play === 1 && V.rnd >= 1; }
  function rec(n) { return save.r[n] || (save.r[n] = { c: 0, s: 0, m: 0 }); }
  function ob(V, i, k) { return V.ob ? V.ob[i * 16 + k] : 0; }

  function fix(V) { V.round = bcd(V.rnd || 0); }      // 面の番号 $77 は 10 進の数字が2つ入っている
  function update(V, first) {
    fix(V); var ok = inGame(V), sc = scoreOf(V);
    if (ok && DS.ext && (rn++ % 3) === 0) DS.read(0x12000, 2048, function (a) { if (!a) return; DS.read(0x13F00, 16, function (p) { if (p) paint(a, p); }); });
    if (ok) {
      var w = V.who & 1, same = prev && prev.w === w;
      if (!prev || first || !same) roundStart = sc;
      else {
        if (V.round > prev.round && V.round - prev.round < 3) { var R = rec(prev.round); R.c++; var got = prev.sc - roundStart; if (got > R.s) R.s = got; roundStart = sc; persist(); }
        if (V.dead && !prev.dead && !V.bon) { rec(V.round).m++; save.miss++; persist(); }
        if (sc < prev.sc) roundStart = sc;
        for (var i = 0; i < 4; i++) { var st = V.wv ? V.wv[i * 8 + 5] : 0; if (st === 2 && prev.wv[i] === 1) { var n = waveLoad(V, i); save.wave++; if (n > save.combo) save.combo = n; note = { t: 40, a: n + "匹 まとめて！", b: "" + waveScore(n, true) }; persist(); } }
        if (ob(V, 2, 15) === 0x20 && prev.boss !== 0x20) { save.hide++; note = { t: 40, a: "ニャームコ 発見！", b: "1000" }; persist(); }
      }
      if (V.round > save.top) { save.top = V.round; persist(); }
      if (sc > save.hi) { save.hi = sc; if (DS.tick % 20 === 0 || !prev || prev.sc !== sc && V.dead) persist(); }
      prev = { round: V.round, sc: sc, dead: V.dead, w: w, boss: ob(V, 2, 15), wv: [0, 1, 2, 3].map(function (i) { return V.wv ? V.wv[i * 8 + 5] : 0; }) };
    } else if (prev && !ok) { if (save.hi) persist(); prev = null; }
  }
  function waveLoad(V, i) { var n = 0; for (var k = 2; k < 9; k++) if (V.ob[k * 16 + 11] === 0xA0 + i * 8 && (V.ob[k * 16 + 15] === 0x18 || V.ob[k * 16 + 15] === 0x16)) n++; return n; }
  function waveScore(n) { return n ? [200, 400, 800, 1200, 1600, 2000][Math.min(6, n) - 1] : 0; }

  // ---- 屋敷の図：画面の並び（PPU）から描く ----
  function paint(nt, pal) {
    var h = 0, i; for (i = 0; i < 2048; i++) h = (h * 31 + nt[i]) | 0; for (i = 0; i < 16; i++) h = (h * 31 + pal[i]) | 0; if (house && h === sig) return; sig = h;
    if (!house) { house = document.createElement("canvas"); house.width = 512; house.height = 240; }
    var g = house.getContext("2d"), im = g.createImageData(512, 240), d = im.data;
    for (var r = 0; r < 30; r++) for (var c = 0; c < 64; c++) { var b = c >> 5 ? 1024 : 0, cc = c & 31, t = nt[b + r * 32 + cc], at = nt[b + 960 + (r >> 2) * 8 + (cc >> 2)] >> ((r & 2) * 2 + (cc & 2)) & 3; for (var y = 0; y < 8; y++) { var lo = CHR[t * 16 + y], hi = CHR[t * 16 + y + 8]; for (var x = 0; x < 8; x++) { var v = (lo >> (7 - x) & 1) | (hi >> (7 - x) & 1) << 1, k = ((r * 8 + y) * 512 + c * 8 + x) * 4; if (!v) { d[k + 3] = 0; continue; } var q = RGB[pal[at * 4 + v] & 63]; d[k] = q[0]; d[k + 1] = q[1]; d[k + 2] = q[2]; d[k + 3] = 255; } } }
    g.putImageData(im, 0, 0);
  }
  var S = 0.668, HX = 4, HY = 26, X0 = 8, Y0 = 32;       // 屋敷の 8〜472 × 32〜232 を 310×134 に
  function px(x) { return HX + (x - X0) * S; } function py(y) { return HY + (y - Y0) * S; }
  function page() { K.draw(K.cache("page", 320, 240, function (g) { g.fillStyle = "#ffe9c4"; g.fillRect(0, 0, 320, 240); for (var i = 0; i < 20; i++) { g.fillStyle = i & 1 ? "#ffdfae" : "#fff0d4"; g.fillRect(i * 16, 0, 16, 240); } g.fillStyle = "rgba(230,120,70,.25)"; for (var y = 0; y < 15; y++) for (var x = 0; x < 20; x++) { g.beginPath(); g.arc(x * 16 + 8, y * 16 + (x & 1) * 8, 1.6, 0, 7); g.fill(); } }), 0, 0); }
  function card(x, y, w, h, fill, line, lw) { K.box(x, y + 1.5, w, h, 7, "rgba(110,40,0,.35)"); K.box(x, y, w, h, 7, fill || "#fffaf0", line || "#c8642c", lw || 1.6); }
  function pos(V, i) { return [ob(V, i, 1) * 8 + (ob(V, i, 0) >> 5), ob(V, i, 3) * 8 + (ob(V, i, 2) >> 5)]; }
  function face(i, V) { var k = i === 0 ? "map" : ob(V, i, 5) === 1 ? "goro" : ob(V, i, 5) === 2 ? "nya" : "mew", st = ob(V, i, 15), f = DS.tick >> 2 & 1; if (k === "goro") return "goro" + f; if (st === 6 || st === 8 && i === 0 || st === 12) return k + "j"; if (k === "map" && caught(V)) return "mapd"; if (k === "mew" && (st === 0x12 || st === 0x26)) return "mews"; return k + f; }
  function foes(V) { var a = []; for (var i = 1; i < 6; i++) if (ob(V, i, 15) && ob(V, i, 4) && ob(V, i, 15) !== 0x1C) a.push(i); return a; }
  function powerDoors(V) {             // まだ使っていないマイクロウェーブのドア：いま開けると何匹さらえるか（$EE77 と同じ高さの条件）
    var a = []; if (!V.dr || V.bon) return a; for (var i = 0; i * 8 < V.ndr && i < 10; i++) { var t = V.dr[i * 8 + 1]; if (!(t & 8) || t & 2) continue; var x = V.dr[i * 8 + 4], y = V.dr[i * 8 + 5], left = !!(t & 4), n = 0, boss = false;
      foes(V).forEach(function (k) { var s = ob(V, k, 15); if (s >= 0x16 || k < 2) return; var dy = ob(V, k, 3) - (y - 1), dx = ob(V, k, 1) - x; if (dy >= -1 && dy <= 2 && (left ? dx < 1 && dx > -26 : dx > -1 && dx < 26)) { n++; if (k === 2) boss = true; } }); a.push({ x: x, y: y, left: left, n: n, boss: boss, s: waveScore(n) * (boss ? 2 : 1) }); } return a;
  }
  function items(V) { var a = []; if (!V.it || V.bon) return a; for (var i = 0; i < 10; i++) { var o = i * 8; a.push({ on: V.it[o] === 2, t: V.it[o + 1] >> 2, flash: V.it[o + 3] === 1, x: V.it[o + 4], y: V.it[o + 5] }); } return a; }
  function hidden(V) { return ob(V, 2, 15) === 0x1E && ob(V, 2, 5) === 2; }
  function caught(V) { var s = ob(V, 0, 15); return V.dead && (s === 8 || s === 0 || s >= 0x22); }      // $4B＝つかまった
  function limit(V) { return V.tp === 0 ? { s: V.th - V.ts, m: V.th, n: "HURRY!まで" } : V.tp === 1 ? { s: V.tg, m: V.tg, n: "ご先祖さままで" } : V.tp === 2 ? { s: V.tg - V.ts, m: V.tg, n: "ご先祖さままで" } : { s: 0, m: 1, n: "ご先祖さまが いる" }; }

  function head(V) {
    K.box(3, 2, 314, 21, 7, "#b5301c", "#ffdc9a", 1.5); K.t("ROUND", 10, 7, 9, "#ffdc9a", { w: 32 }); K.t("" + V.round, 44, 4, 16, "#fff"); for (var i = 0; i < Math.min(5, V.lives); i++) K.spr("map0", 70 + i * 15, 4.5, 0.95); if (V.two) K.t((V.who & 1) + 1 + "P", 146, 6, 11, "#ffdc9a");
    var sc = scoreOf(V), ex = bcd(V.ex) * 10000 - sc; K.t("" + sc, 309, 4, 15, "#fff", { a: "r", w: 72 }); if (V.ex && V.ex < 0xA0 && ex > 0) K.t("1機ふえるまで " + ex, 232, 7, 9.5, "#ffdc9a", { a: "r", w: V.two ? 64 : 76 });
  }
  function mansion(V) {
    var g = DS.g, t = DS.tick; K.box(2, 25, 316, 137, 7, "#1a0f2e", "#8a3414", 2); g.save(); K.path(g, 4, 27, 312, 133, 5); g.clip();
    if (house) { g.imageSmoothingEnabled = true; g.drawImage(house, X0, Y0, 464, 200, HX, HY, 464 * S, 200 * S); g.imageSmoothingEnabled = false; }
    if (V.tr && !V.bon) for (var i = 0; i * 8 < V.ntr && i < 10; i++) { var b = V.tr[i * 8 + 2], x = px(V.tr[i * 8 + 4] * 8), y = py(V.tr[i * 8 + 5] * 8 - 4); if (b > 3) { K.t("×", x + 11, y - 7, 13, "#ff5a4a", { a: "c", o: "#1a0f2e", ow: 3 }); continue; } K.box(x, y, 21, 4.5, 2, ["#ff3a2a", "#ffcf2a", "#38a0ff", "#3ad060"][b], b === 0 && t >> 2 & 1 ? "#fff" : "rgba(255,255,255,.5)", 1); }
    var it = items(V), best = advise(V, it); it.forEach(function (q) { if (!q.on) return; var x = px(q.x * 8 + 8), y = py(q.y * 8 + 8); K.box(x - 7.5, y - 7, 15, 14, 2, "#0c0618"); K.spr("it" + q.t, x, y, 0.9, { c: 1 }); var hot = q.flash, nx = best && best.t === q.t && !it.some(function (z) { return z.flash && z.on; }); if (hot || nx) { g.strokeStyle = hot ? (t >> 1 & 1 ? "#fff36a" : "#ff8a2a") : "#7af0ff"; g.lineWidth = hot ? 2.4 : 1.5; g.beginPath(); g.arc(x, y, hot ? 12 + (t >> 1 & 1) : 11.5, 0, 7); g.stroke(); if (hot) K.t("×" + (V.mult + 2), x, y - 21, 12, "#fff36a", { a: "c", o: "#5a1c00", ow: 3 }); } });
    powerDoors(V).forEach(function (d) { var x = px(d.x * 8 + 8), y = py(d.y * 8 - 4), c = "hsl(" + (t * 14 % 360) + ",95%,62%)"; g.strokeStyle = c; g.lineWidth = 2; for (var k = 0; k < 3; k++) { var q = x + (d.left ? -1 : 1) * (5 + k * 4.5); g.globalAlpha = 1 - k * 0.25; g.beginPath(); g.arc(q - (d.left ? -5 : 5), y, 7 + k * 1.2, d.left ? 2.4 : -0.75, d.left ? 3.9 : 0.75); g.stroke(); } g.globalAlpha = 1; if (d.n) { K.t("" + d.s, x + (d.left ? -20 : 20), y - 17, d.n > 1 ? 13 : 10, d.n > 1 ? "#fff36a" : "#fff", { a: "c", o: "#5a1c00", ow: 3 }); } });
    if (V.bl && V.lay >= 7 && V.lay <= 9 && !V.bon) [0, 8].forEach(function (o) { if (V.bl[o + 5] === 1) K.spr("bell", px(V.bl[o + 1] * 8 + 8), py(V.bl[o + 3] * 8 + 8), 0.9, { c: 1 }); });
    if (V.it && V.bon) for (i = 0; i < 16; i++) if (V.it[i * 8] === 2) { x = px(V.it[i * 8 + 4] * 8 + 8); y = py(V.it[i * 8 + 5] * 8 + 8); g.strokeStyle = t >> 2 & 1 ? "#fff36a" : "#ff7aa8"; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, 9, 0, 7); g.stroke(); }
    if (V.wv) for (i = 0; i < 4; i++) if (V.wv[i * 8 + 5]) { x = px(V.wv[i * 8 + 1] * 8 + 8); y = py(V.wv[i * 8 + 3] * 8 + 8); g.strokeStyle = "hsl(" + (t * 30 % 360) + ",95%,65%)"; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 9, 0, 7); g.stroke(); }
    foes(V).forEach(function (i) { var p = pos(V, i), st = ob(V, i, 15), hid = i === 2 && st === 0x1E; if (hid) { g.fillStyle = "rgba(255,220,40,.45)"; g.beginPath(); g.arc(px(p[0] + 8), py(p[1] + 8), 12 + (t & 3), 0, 7); g.fill(); } K.spr(face(i, V), px(p[0] + 8), py(p[1] + 8), i === 2 ? 1 : 0.9, { c: 1, flip: ob(V, i, 6) < 128 && ob(V, i, 5) !== 1, al: st >= 0x10 && st <= 0x14 && t & 1 ? 0.5 : 1 }); if (st === 0x10 || st === 0x12 || st === 0x14 || st === 0x26) K.t("★", px(p[0] + 8), py(p[1]) - 6, 8, "#ffe23c", { a: "c" }); });
    if (V.ob && (ob(V, 0, 1) || ob(V, 0, 3))) { var m = pos(V, 0); x = px(m[0] + 8); y = py(m[1] + 8); g.fillStyle = "rgba(120,220,255," + (0.22 + (t >> 1 & 3) * 0.05) + ")"; g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); K.spr(face(0, V), x, y, 1.1, { c: 1, flip: ob(V, 0, 6) < 128 }); }
    g.restore();
  }
  function advise(V, it) { var best = null; it.forEach(function (q) { if (!q.on) return; var n = it.filter(function (z) { return z.on && z.t === q.t; }).length; if (n === 2 && (!best || q.t < best.t)) best = { t: q.t }; }); return best; }
  function say(x, y, w, h, a, b, fill, art, col) { card(x, y, w, h, fill, "#fff", 1.8); K.t(a, x + 32, y + 5, 13, col || "#fff", { w: w - 38 }); K.p(b, x + 32, y + 22, w - 38, h - 25, 11, col || "#fff", { lh: 1.2 }); if (art) K.spr(art, x + 17, y + h / 2, 1.5, { c: 1 }); }
  function drawHouse(V) {
    head(V); mansion(V); var y = 165, it = items(V), i;
    if (V.bon) { var t = V.bth * 256 + V.btl; card(3, y, 200, 46, "#d8246a", "#fff"); K.t("ボーナス面", 12, y + 6, 14, "#fff", { w: 100 }); K.t("ふうせん あと", 12, y + 26, 12, "#ffe0ec", { w: 90 }); K.t("" + V.bal, 194, y + 9, 28, "#fff36a", { a: "r" }); card(207, y, 110, 46); K.t("のこり", 215, y + 5, 11, "#8a4a20"); K.t((t / 60).toFixed(1), 309, y + 5, 18, t < 480 ? "#e0241c" : "#4a2410", { a: "r" }); K.bar(215, y + 32, 94, 8, t / 2220, "#ff7a2a", "#ecd8bc"); return; }
    for (i = 0; i < 5; i++) { var x = 3 + i * 37, p = it.filter(function (q) { return q.t === i; }), n = p.filter(function (q) { return q.on; }).length, hot = p.some(function (q) { return q.flash && q.on; }); card(x, y, 35, 46, hot ? (DS.tick >> 1 & 1 ? "#fff36a" : "#ffc23a") : n ? "#fffaf0" : "#d8c8b0", hot ? "#e0241c" : "#c8642c", hot ? 2.4 : 1.4); K.box(x + 7, y + 3, 21, 19, 4, n ? "#241638" : "#a89a86"); K.spr("it" + i, x + 17.5, y + 12.5, 1.05, { c: 1, al: n ? 1 : 0.35 }); K.t(hot ? "×" + (V.mult + 2) : "" + ITEM[i][1], x + 17.5, y + 23, hot ? 13 : 11, hot ? "#c01808" : n ? "#4a2410" : "#8a7a66", { a: "c", w: 32 }); for (var k = 0; k < 2; k++) K.box(x + 9 + k * 10, y + 37.5, 7, 5, 2, k < n ? "#e0641c" : "#b8a890"); }
    var X = 190, W = 127, L = limit(V), d = powerDoors(V).sort(function (a, b) { return b.s - a.s; })[0], flash = it.filter(function (q) { return q.flash && q.on; })[0], adv = advise(V, it);
    if (note && --note.t > 0) { say(X, y, W, 46, note.a, note.b + " 点", "#e0a000", "map0"); return; }
    if (caught(V)) { say(X, y, W, 46, "つかまった！", "ドアの向こうへ 逃げよう", "#7a3a58", "mapd"); return; }
    if (V.clr) { say(X, y, W, 46, "ぜんぶ 取り返した！", "つぎの屋敷へ", "#1a9a48", "map0"); return; }
    if (hidden(V)) { say(X, y, W, 46, "かくれているぞ！", "いま その盗品を 取ると 1000点", "#e0241c", "nyah"); return; }
    if (d && d.n >= 2) { say(X, y, W, 46, d.n + "匹 ならんだ！", "虹のドアを 開けると " + d.s + "点", "#6a2ac8", "mew0"); return; }
    if (V.tp === 3) { say(X, y, W, 46, "ご先祖さまだ！", "たおせない．よけて 盗品を", "#4a3a8a", "goro0"); return; }
    if (flash) { say(X, y, W, 46, "つぎは " + ITEM[flash.t][0], "先に取ると ×" + (V.mult + 2) + " で " + ITEM[flash.t][1] * (V.mult + 2) + "点", "#e0641c", "it" + flash.t); return; }
    card(X, y, W, 46); K.t(L.n, X + 8, y + 5, 10.5, "#8a4a20", { w: 70 }); K.t(Math.max(0, L.s) + " 秒", X + W - 8, y + 3.5, 13, L.s < 15 ? "#e0241c" : "#4a2410", { a: "r", w: 38 }); K.bar(X + 8, y + 19, W - 16, 6, L.s / L.m, V.tp ? "#e0241c" : "#ffa82a", "#ecd8bc"); if (adv) { K.spr("it" + adv.t, X + 15, y + 35.5, 0.95, { c: 1 }); K.t("ねらい目は " + ITEM[adv.t][0], X + 27, y + 30, 11, "#4a2410", { w: W - 34 }); } else K.t("のこりを 集めよう", X + 8, y + 30, 11, "#4a2410", { w: W - 16 });
  }

  // ---- はじまる前 ----
  function drawTitle(V) {
    var t = DS.tick, i, g = DS.g; card(4, 4, 312, 92, "#241638", "#b5301c", 3); g.fillStyle = "#8a5a18"; g.fillRect(8, 78, 304, 5); g.fillStyle = "#ffcfa0"; g.fillRect(8, 77, 304, 1.5);
    var x = t * 2.4 % 420 - 40; [["map", 0], ["mew", -34], ["mew", -54], ["nya", -80]].forEach(function (q) { K.spr(q[0] + (t >> 1 & 1), x + q[1], 77 - 16 * 1.6, 1.6, { flip: true }); }); for (i = 0; i < 5; i++) if (x < 46 + i * 58) K.spr("it" + i, 38 + i * 58, 77 - 22, 1.35);
    K.t("警察ネズミ マッピー 出動！", 160, 11, 18, "#ffe23c", { a: "c", o: "#8a2010", ow: 4, w: 290 }); card(4, 101, 152, 54, "#b5301c", "#ffdc9a"); K.t("じぶんの最高", 14, 106, 11, "#ffdc9a", { w: 90 }); K.t("" + save.hi, 146, 119, 24, "#fff", { a: "r", w: 130 }); card(164, 101, 152, 54); K.t("いちばん先", 174, 106, 11, "#8a4a20", { w: 90 }); K.t(save.top ? "ROUND " + save.top : "-", 306, 121, 20, "#4a2410", { a: "r", w: 130 });
    [["おなじ物を 2つ続けて 取ると 倍率が 上がる", "it2"], ["空中の マッピーは つかまらない", "mapj"]].forEach(function (q, i) { card(4, 160 + i * 26, 312, 23); K.spr(q[1], 18, 171.5 + i * 26, 1.1, { c: 1 }); K.t(q[0], 34, 165 + i * 26, 12.5, "#4a2410", { w: 274 }); });
  }
  // ---- 盗品 ----
  function drawItems(V) {
    var live = inGame(V) && !V.bon, it = live ? items(V) : [], total = 0, i; K.t("安い物から 2つずつ．そろえるたびに 倍率が 上がる", 160, 5, 12.5, "#8a2010", { a: "c", w: 308 });
    for (i = 0; i < 5; i++) { var y = 23 + i * 30, n = live ? it.filter(function (q) { return q.t === i && q.on; }).length : 2, hot = it.some(function (q) { return q.t === i && q.flash && q.on; }), m = i + 2; total += ITEM[i][1] * (1 + m); card(4, y, 312, 27, hot ? "#fff36a" : n ? "#fffaf0" : "#dccdb6", hot ? "#e0241c" : "#c8642c", hot ? 2.4 : 1.4); K.box(10, y + 3, 23, 21, 4, "#241638"); K.spr("it" + i, 21.5, y + 13.5, 1.15, { c: 1, al: n ? 1 : 0.4 }); K.t(ITEM[i][0], 40, y + 6, 14, "#4a2410", { w: 66 }); K.t("" + ITEM[i][1], 142, y + 6, 15, "#4a2410", { a: "r" }); K.t(live && !n ? "✓ とった" : "→ ふたつめは ×" + m, 152, y + 7, 12, live && !n ? "#1a9a48" : "#b0480c", { w: 96 }); K.t("" + ITEM[i][1] * m, 308, y + 4, 18, "#d0246a", { a: "r" }); }
    card(4, 175, 312, 36, "#b5301c", "#ffdc9a"); K.t("この順で ぜんぶ そろえると", 14, 184, 13, "#ffdc9a", { w: 176 }); K.t(total + " 点", 306, 180, 20, "#fff", { a: "r", w: 110 });
  }
  // ---- トクする技 ----
  function drawTricks(V) {
    var t = DS.tick, g = DS.g, i; card(4, 4, 312, 74, "#fffaf0", "#6a2ac8", 2); K.t("虹のドア（マイクロウェーブ）", 14, 9, 13, "#6a2ac8", { w: 200 }); K.t("ニャームコ入りは 2倍", 306, 10, 11, "#d0246a", { a: "r", w: 90 });
    for (i = 0; i < 6; i++) { var x = 31 + i * 51.5; K.box(x - 23, 27, 48, 46, 5, i === (t >> 3) % 6 ? "#e8d8ff" : "#f6eeff"); for (var k = 0; k <= i; k++) K.spr("mew" + ((t >> 2) + k & 1), x - 9 + (k % 3 - Math.min(i, 2) / 2) * 12 - 0, 30 + (k / 3 | 0) * 10, 0.95); K.t("" + [200, 400, 800, 1200, 1600, 2000][i], x + 1, 56, 14, "#4a2410", { a: "c" }); }
    [["nyah", "ニャームコは ときどき 盗品の うしろに かくれる．その盗品を 取れば 見つけて 1000点", "#e0241c"], ["mews", "ドアを ぶつけると 敵は 気絶する．追いつかれる前に 取っ手がわから 開けよう", "#1a78d0"], ["mapj", "トランポリンは 続けて はねると 緑→青→黄→赤．赤で はねると 破れる", "#1a9a48"]].forEach(function (q, i) { var y = 82 + i * 43.5; card(4, y, 312, 40, "#fffaf0", q[2], 1.8); K.box(9, y + 5, 32, 30, 5, "#241638"); K.spr(q[0], 25, y + 20, 1.6, { c: 1 }); K.p(q[1], 49, y + 4, 258, 33, 12.5, "#4a2410", { v: "m", lh: 1.25 }); });
  }
  // ---- きろく ----
  function drawRecord(V) {
    [["最高得点", save.hi], ["いちばん先", save.top ? "R" + save.top : "-"], ["ミス", save.miss], ["まとめてさらった", save.combo ? save.combo + "匹" : "-"], ["ニャームコ発見", save.hide]].forEach(function (q, i) { var x = [4, 82, 134, 176, 248][i], w = [75, 49, 39, 69, 68][i]; card(x, 4, w, 36, i ? "#fffaf0" : "#b5301c", i ? "#c8642c" : "#ffdc9a"); K.t(q[0], x + w / 2, 7, 8.5, i ? "#8a4a20" : "#ffdc9a", { a: "c", w: w - 6 }); K.t("" + q[1], x + w / 2, 19, 15, i ? "#4a2410" : "#fff", { a: "c", w: w - 6 }); });
    for (var n = 1; n <= 32; n++) { var x = 4 + (n - 1) % 8 * 39.1, y = 45 + ((n - 1) / 8 | 0) * 35, R = save.r[n], now = inGame(V) && V.round === n; card(x, y, 36.5, 32, R && R.c ? "#e2ffd0" : "#fffaf0", now ? "#e0241c" : "#d8a070", now ? 2.4 : 1.2); K.t("" + n, x + 4, y + 2, 10, "#8a4a20"); if (R && R.c) K.t("★" + (R.c > 1 ? R.c : ""), x + 33, y + 2, 10, "#e08a00", { a: "r" }); if (R && R.s) K.t("" + R.s, x + 18, y + 13, 9.5, "#4a2410", { a: "c", w: 32 }); if (R && R.m) K.t("×" + R.m, x + 33, y + 21, 9, "#d02818", { a: "r" }); }
    K.t("★クリア　×ミス　数字＝その面で かせいだ点", 8, 192, 11, "#8a4a20", { w: 200 }); K.btn("reset", 216, 188, 100, 21, resetArm ? "もう一度で 消す" : "記録を消す", resetArm ? "#e0241c" : "#a06a40", "#fff", 12);
  }

  DS.dbg = function () { var V = DS.V; return { ok: inGame(V), score: scoreOf(V), save: save, doors: powerDoors(V), items: items(V), limit: limit(V), hidden: hidden(V), st: V.ob ? [0, 1, 2, 3, 4, 5].map(function (i) { return ob(V, i, 15); }) : [] }; };
  DS.start({
    assets: { art: "assets/art.png" },
    init: function (V) { ["play", "lives", "rnd", "round", "items", "sc2", "sc1", "sc0", "two", "who", "dead", "clr", "tp", "tf", "ts", "th", "tg", "mult", "lay", "bon", "bal", "btl", "bth", "ex", "ndr", "ntr"].forEach(function (k) { V[k] = V[k] || 0; }); if (DS.q.get("fresh")) save = Object.assign({}, NEW, { r: {} }); },
    update: update,
    draw: function (g, V) { if (resetArm > 0) resetArm--; K.begin(); page(); if (tab === 0) { if (inGame(V)) drawHouse(V); else drawTitle(V); } else [0, drawItems, drawTricks, drawRecord][tab](V); K.tabs(TABS, tab, { bg: "#6a2410", on: "#ffdc6a", onT: "#8a2010", off: "#a83c1c", offT: "#ffe9c4", line: "#ffdc9a" }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "reset") { if (resetArm > 0) { save = Object.assign({}, NEW, { r: {} }); resetArm = 0; persist(); } else resetArm = 45; } }
  });
})();
