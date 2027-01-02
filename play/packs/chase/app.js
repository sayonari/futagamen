/* 見張り台 … Chase（作：Shiru，公有）の下画面．絵はすべてここで描いている．GPL-3.0-or-later
 * 迷路（$032B，16×13）と全員の位置を読み，追っ手がこの先に通る道を，原作と同じ決まりで先回りして描く．
 * 追っ手の決まり：分かれ道では「うしろ以外」で，こちらに近づく向きを選ぶ（横が縦より先）．近づけないときだけ でたらめ */
(function () {
  "use strict";
  var g, INK = "#1c2740", BG = "#eef4ff", NAVY = "#27407e", GOLD = "#ffb51f", COL = ["#2faa4a", "#e2452f", "#e055b0", "#2f86e0"], SOFT = ["", "rgba(226,69,47,", "rgba(224,85,176,", "rgba(47,134,224,"], BIGN = [[0x7A, 0x7B, 0x86, 0x7B, 0x90, 0x91], [0x7C, 0x7D, 0x87, 0x88, 0x92, 0x93], [0x7C, 0x7D, 0x89, 0x8A, 0x94, 0x95], [0x7E, 0x7F, 0x8B, 0x8C, 0x96, 0x7F], [0x80, 0x81, 0x8D, 0x7D, 0x94, 0x95]];
  var L = 0x40, R = 0x80, U = 0x10, D = 0x20, best = {}, reach = 0, lastS = "", frames = 0, lastF = -1, ended = false, res = null, go = null, near = 0, foes = true, box = null, boxK = "";
  function V(k, d) { var v = DS.V[k]; return v === undefined ? (d || 0) : v; }
  function A(k) { var v = V(k, []); return v.length ? v : [0, 0, 0, 0, 0, 0, 0, 0]; }
  function W(a, i) { return a[i * 2] | a[i * 2 + 1] << 8; }
  // 場面は，上の画面に出ている字で見分ける：左上の LEVEL の L，「LEVEL」の大きな字，題名のブロック．それ以外は「GAME OVER」か「WELL DONE」
  function scene() { if (V("hud") === 0x2C) return A("map").length === 208 ? "play" : "wait"; var t = V("t1", [0, 0, 0, 0]); if (t[0] === 0x40 && t[1] === 0x41) return "title"; if (!t[0] && t[3] === 0x67) return "intro"; return t[0] || t[3] ? "over" : "wait"; }
  function map() { return V("map", []); }
  function wall(m, x, y) { var v = m[(y - 2) * 16 + x]; return v === undefined || v === 0x40; }

  function update(v, first) {
    var s = scene(), l = V("level"), t = K.now(); if (first) { lastF = -1; ended = true; frames = 0; res = null; go = null; } if (go) runGo(s, t);
    if (s !== "play") { if (s === "intro") { frames = 0; ended = false; lastF = -1; res = null; } return; }
    var f = V("fc"); if (lastF >= 0 && !V("paused") && !V("wait") && !V("done")) frames += (f - lastF) & 255; lastF = f; if (V("wait")) frames = 0;
    if (V("done") && !ended) { ended = true; if (V("clear") && frames > 120) { var o = best[l], sec = frames / 60; res = { rec: o === undefined || sec < o, t: sec }; if (res.rec) { best[l] = sec; DS.save("ch.best", best); } if (l + 1 > reach) { reach = Math.min(4, l + 1); DS.save("ch.reach", reach); } } else if (!V("clear")) res = { out: 1 }; }
    if (!V("done") && V("wait")) { ended = false; res = null; }
  }
  // 途中の面から：題名で START を押し，面の番号が 0 に直された後（1面の数字が出ている間）に，番号と大きな数字を書く
  function runGo(s, t) {
    if (t - go.t > 9 || t < go.t) { go = null; return; } if (s === "title" && !go.s) { if (t - go.p > 0.6) { DS.press("start", 5); go.p = t; } return; }
    if (s === "intro" && V("level") === 0 && V("lives") === 4 && !go.s) { go.s = 1; var w = [[0x29 + 92, go.l]]; BIGN[go.l].forEach(function (c, i) { w.push([DS.ppu(0x2194 + (i >> 1) * 32 + (i & 1)), c]); }); DS.writes(w); return; }
    if (s === "play") go = null;
  }
  function tap(id) { K.press(id); if (!id) return; var a = id.split(":"); if (a[0] === "go") { if (+a[1] === 0) DS.press("start", 5); else go = { l: +a[1], t: K.now(), p: 0 }; } else if (id === "foes") { foes = !foes; DS.save("ch.foes", foes); } else if (id === "pause" || id === "start") DS.press("start", 5); DS.buzz(12); }

  // 追っ手 i が，この先に通るマスの列．？で終わるのは，でたらめに決める分かれ道
  function route(m, i, n) {
    var px = A("px"), py = A("py"), dir = A("dir")[i], cnt = W(A("cnt"), i), X = W(px, i), Y = W(py, i), hx = W(px, 0), hy = W(py, 0), x, y, out = [], sure = true;
    if (cnt) { x = dir === R ? (X >> 8) + 1 : X >> 8; y = dir === D ? (Y >> 8) + 1 : Y >> 8; } else { x = X >> 8; y = Y >> 8; } out.push([x, y]);
    while (out.length <= n) {
      var d = []; if (dir !== R && !wall(m, x - 1, y)) d.push(L); if (dir !== L && !wall(m, x + 1, y)) d.push(R); if (dir !== D && !wall(m, x, y - 1)) d.push(U); if (dir !== U && !wall(m, x, y + 1)) d.push(D); if (!d.length) break; var go1 = d.length === 1 ? d[0] : 0;
      if (d.length > 1) { if (d.indexOf(U) >= 0 && hy < y << 8) go1 = U; if (d.indexOf(D) >= 0 && hy > y << 8) go1 = D; if (d.indexOf(L) >= 0 && hx < x << 8) go1 = L; if (d.indexOf(R) >= 0 && hx > x << 8) go1 = R; }
      if (!go1) { sure = false; break; } dir = go1; x += dir === R ? 1 : dir === L ? -1 : 0; y += dir === D ? 1 : dir === U ? -1 : 0; out.push([x, y]); if (x === hx >> 8 && y === hy >> 8) break;
    }
    return { p: out, sure: sure };
  }
  function bounds(m) { var k = V("level") + ":" + V("total"); if (k === boxK && box) return box; var a = 16, b = 0, c = 16, d = 0; for (var i = 0; i < 208; i++) if (m[i]) { a = Math.min(a, i & 15); b = Math.max(b, i & 15); c = Math.min(c, i >> 4); d = Math.max(d, i >> 4); } if (b < a) return null; var w = b - a + 1, h = d - c + 1, z = Math.min(222 / w, 200 / h, 26); boxK = k; return (box = { a: a, c: c + 2, w: w, h: h, z: z, x: 6 + (222 - w * z) / 2, y: 5 + (200 - h * z) / 2 }); }

  // ---------- 描く ----------
  function face(x, y, r, c, foe) { K.box(x - r, y - r, r * 2, r * 2, r * .55, c, "#fff", 1.6); if (foe) { K.box(x - r * 1.1, y - r * 1.25, r * 2.2, r * .5, 2, "#5a2016"); } [-1, 1].forEach(function (s) { K.circ(x + s * r * .4, y - r * .1, r * .28, "#fff"); K.circ(x + s * r * .4, y - r * .05, r * .14, "#141a2c"); }); if (foe) K.line([x - r * .45, y + r * .55, x, y + r * .4, x + r * .45, y + r * .55], "#fff", 1.5); else { var g = DS.g; g.beginPath(); g.arc(x, y + r * .25, r * .38, .2, 2.94); g.strokeStyle = "#0f4a1e"; g.lineWidth = 1.5; g.stroke(); } }
  function gem(x, y, r) { K.poly([x, y - r, x + r, y, x, y + r, x - r, y], GOLD, "#b36f00", 1); K.poly([x, y - r * .6, x + r * .5, y - r * .05, x - r * .5, y - r * .05], "rgba(255,255,255,.7)"); }
  function clock(f) { return f.toFixed(1); }
  function play(m) {
    var b = bounds(m), i, x, y, v, z; if (!b) return; z = b.z; K.box(b.x - 3, b.y - 3, b.w * z + 6, b.h * z + 6, 6, "#c4d3f0"); var P = function (x, y) { return [b.x + (x - b.a + .5) * z, b.y + (y - b.c + .5) * z]; };
    for (y = 2; y < 15; y++) for (x = 0; x < 16; x++) { v = m[(y - 2) * 16 + x]; if (!v) continue; var p = P(x, y); if (v === 0x40) { K.box(p[0] - z / 2 + .6, p[1] - z / 2 + .6, z - 1.2, z - 1.2, 3, "#6d8fd6"); K.box(p[0] - z / 2 + 2.2, p[1] - z / 2 + 2, z - 5.5, 2, 1, "rgba(255,255,255,.45)"); } else { K.box(p[0] - z / 2, p[1] - z / 2, z + .3, z + .3, 0, "#fff"); if (v === 0x45) gem(p[0], p[1], Math.min(5.5, z * .27)); } }
    var n = V("all"), px = A("px"), py = A("py"), wt = A("pw"), hx = W(px, 0) / 256, hy = W(py, 0) / 256; near = 99;
    for (i = 1; i < n; i++) { var fx = W(px, i) / 256, fy = W(py, i) / 256; if (foes && !V("wait") && !V("done")) { var r = route(m, i, 7), q = P(fx, fy); r.p.forEach(function (c, k) { var e = P(c[0], c[1]); K.line([q[0] + (i - 2) * 2, q[1] + (i - 2) * 2, e[0] + (i - 2) * 2, e[1] + (i - 2) * 2], SOFT[i] + (0.75 - k * .07) + ")", 4); q = e; if (c[0] === Math.round(hx) && c[1] === Math.round(hy)) near = Math.min(near, k); }); var a = r.p[r.p.length - 1], e = P(a[0], a[1]); if (!r.sure) { K.circ(e[0], e[1], 7, "#fff", COL[i], 2); K.txt("?", e[0], e[1] + .5, 10, COL[i], "center"); } else K.circ(e[0] + (i - 2) * 2, e[1] + (i - 2) * 2, 4, COL[i], "#fff", 1); } }
    for (i = n - 1; i >= 0; i--) { var o = P(W(px, i) / 256, W(py, i) / 256); if (wt[i] < 16) face(o[0], o[1], Math.min(10, z * .42), COL[i], i > 0); }
    side();
  }
  function side() {
    var X = 234, W0 = 82, l = V("level"), tot = V("total"), got = Math.min(tot, V("got")), i; K.box(X, 5, W0, 25, 6, NAVY); K.txt((l + 1) + "面 / 5", X + W0 / 2, 18, 13, "#fff", "center", 76);
    K.box(X, 34, W0, 50, 7, "#fff", "#c4d3f0", 1); K.txt("のこり", X + 7, 46, 11, "#5b6b92"); gem(X + 16, 67, 7); K.txt(String(tot - got), X + W0 - 8, 66, 24, INK, "right");
    K.box(X, 88, W0, 50, 7, "#fff", "#c4d3f0", 1); K.txt("タイム", X + 7, 100, 11, "#5b6b92"); K.txt(clock(frames / 60), X + W0 - 8, 116, 17, INK, "right"); K.txt("最速 " + (best[l] === undefined ? "--" : clock(best[l])), X + W0 - 8, 131, 10.5, "#a06500", "right", 72);
    K.txt("のこり人数", X + 2, 150, 10.5, "#5b6b92"); for (i = 0; i < Math.max(0, V("lives") - 1); i++) face(X + 14 + i * 24, 166, 8, COL[0]);
    K.btn("foes", X, 181, W0, 25, foes ? "先回り 入" : "先回り 切", foes ? "#e2452f" : "#8b99bb", { z: 12 });
    var T, c; if (res && res.t) { T = "クリア！ " + clock(res.t) + "秒" + (res.rec ? "　新記録" : ""); c = COL[0]; } else if (res) { T = "つかまった！"; c = COL[1]; } else if (V("paused")) { T = "ひと休み中．さわると つづける"; c = "#8b99bb"; } else if (V("wait")) { T = "よーい…"; c = NAVY; } else if (near <= 2) { T = "あぶない！ 曲がって にげよう"; c = COL[1]; } else if (near < 99) { T = "追われている．分かれ道で まこう"; c = "#d07a00"; } else if (tot - got <= 5) { T = "あと " + (tot - got) + "つ！"; c = COL[0]; } else { T = "色の線＝追っ手が この先に通る道"; c = NAVY; }
    K.box(5, 211, 310, 25, 8, c); K.txt(T, 160, 224, 14, "#fff", "center", 298); if (!res) DS.hit("pause", 5, 209, 310, 31);
  }
  function title() {
    K.box(0, 0, 320, 38, 0, NAVY); K.txt("見張り台", 12, 20, 19, "#fff"); for (var k = 0; k < 4; k++) face(214 + k * 28, 21, 10, COL[k], k > 0); K.txt("どの面から 始めますか", 160, 55, 14, INK, "center");
    for (var i = 0; i < 5; i++) { var x = 8 + i * 61.5, open = i <= reach, d = best[i] !== undefined; K.btn(open ? "go:" + i : "x", x, 70, 57, 66, "", open ? (d ? "#dff5e2" : "#fff") : "#dbe2f2", { off: !open }); K.box(x, 70, 57, 66, 7, "rgba(0,0,0,0)", open ? (d ? COL[0] : "#6d8fd6") : "#c4d3f0", 1.6); K.txt(String(i + 1), x + 28.5, 93, 26, open ? INK : "#9aa7c6", "center"); K.txt(d ? clock(best[i]) + "秒" : open ? "はじめる" : "まだ", x + 28.5, 122, 11.5, d ? "#a06500" : "#5b6b92", "center", 52); }
    K.box(8, 146, 304, 88, 8, "#fff", "#c4d3f0", 1); [["分かれ道では，近づくほうへ 曲がってくる", COL[1]], ["まずは横，つぎに縦．うしろへは もどれない", COL[2]], ["だから先回りの線を見て，反対へ にげる", COL[3]]].forEach(function (q, j) { face(24, 162 + j * 28, 8, q[1], true); K.txt(q[0], 40, 162 + j * 28, 12.5, INK, "left", 264); }); if (go) { K.box(70, 92, 180, 40, 10, NAVY, "#fff", 2); K.txt("準備しています", 160, 112, 14, "#fff", "center"); }
  }
  function intro() { var l = go ? go.l : V("level"); K.box(0, 0, 320, 38, 0, NAVY); K.txt((l + 1) + "面", 160, 20, 20, "#fff", "center"); K.txt("最速タイム", 160, 84, 14, "#5b6b92", "center"); K.txt(best[l] === undefined ? "まだありません" : clock(best[l]) + "秒", 160, 116, 26, "#a06500", "center"); K.txt("宝石を ぜんぶ 集めよう", 160, 176, 15, INK, "center"); for (var i = 0; i < 9; i++) gem(80 + i * 20, 205, 7); }
  function over() { var w = V("lives") > 0; K.box(0, 0, 320, 44, 0, w ? COL[0] : "#5b6b92"); K.txt(w ? "5面 ぜんぶ クリア！" : "ゲームオーバー", 160, 23, 20, "#fff", "center"); for (var i = 0; i < 5; i++) { K.txt((i + 1) + "面", 90, 66 + i * 24, 14, INK); K.txt(best[i] === undefined ? "--" : clock(best[i]) + "秒", 230, 66 + i * 24, 16, "#a06500", "right"); } K.btn("start", 80, 192, 160, 36, "題名へ", NAVY, { z: 15 }); }
  function draw(gg) { g = gg; g.fillStyle = BG; g.fillRect(0, 0, 320, 240); var s = scene(); if (s === "play") play(map()); else if (s === "intro") intro(); else if (s === "over") over(); else if (s === "title") title(); }

  DS.st = function () { var s = scene(), m = map(), r = []; if (s === "play") for (var i = 1; i < V("all"); i++) r.push(route(m, i, 7)); return { s: s, lv: V("level"), route: r, near: near, frames: frames, best: best, reach: reach, go: !!go, res: res }; };
  DS.start({ init: function () { best = DS.load("ch.best", {}) || {}; reach = DS.load("ch.reach", 0); foes = DS.load("ch.foes", true); }, update: update, draw: draw, tap: tap });
})();
