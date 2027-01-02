/* 読みの盤 … リバーシ（作：Hood／hata6502，MIT）の下画面．絵はすべてここで描いている．GPL-3.0-or-later
 * 盤（$0380，8×8）と手番を読み，置けるマス・裏返る石・石の差の移り変わりを出す．さわると見本，もう一度さわると，カーソルの番地を書いて A を押す． */
(function () {
  "use strict";
  var g, INK = "#2b2a24", BG = "#fff4dc", GRN = "#38a65a", RED = "#d23c2c", BLUE = "#2468c4", GOLD = "#e39a00", X0 = 7, Y0 = 7, C = 25;
  var DIR = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], MODE = ["初級", "中級", "上級", "2人"], MC = ["#38a65a", "#2468c4", "#c0398a", "#c97a00"];
  var sel = -1, read = false, hist = [], snaps = [], rec = {}, scored = false, over = false, note = "", noteT = -9, go = null, cache = { k: "" };
  function V(k, d) { var v = DS.V[k]; return v === undefined ? (d || 0) : v; }
  function board() { var b = V("board", []); return b.length === 64 ? b.map(function (v) { return v >> 6 === 1 ? 1 : v >> 6 === 2 ? 2 : 0; }) : null; }      // 1 黒 2 白
  function scene() { var p = V("frame", 0); if (p !== 0xA9) return "title"; var r = V("res", []); if (r[7] === 0x9E && r[5] === 0x9C) return "win"; if (r[7] === 0x9F && r[5] === 0x9C) return "lose"; if (r[3] === 0x71 && r[5] === 0x72) return "draw"; return "play"; }
  function turn() { var e = V("en"); return e === 1 || e === 2 ? e : 0; }
  function mine() { return V("mode") === 3 ? turn() : V("bp") === 0 ? 1 : 2; }      // 自分の色（2人なら，いまの番の色）
  function playable() { return scene() === "play" && !over && V("bc") + V("wc") >= 4 && turn() && !(V("bpass") && V("wpass")) && (V("mode") === 3 || turn() === mine()); }
  function flips(b, c, me) { var out = [], x = c & 7, y = c >> 3; if (b[c]) return out; DIR.forEach(function (d) { var i = x + d[0], j = y + d[1], l = []; while (i >= 0 && i < 8 && j >= 0 && j < 8 && b[j * 8 + i] === 3 - me) { l.push(j * 8 + i); i += d[0]; j += d[1]; } if (l.length && i >= 0 && i < 8 && j >= 0 && j < 8 && b[j * 8 + i] === me) out = out.concat(l); }); return out; }
  function moves(b, me) { var k = b.join("") + me; if (cache.k === k) return cache.m; var m = []; for (var c = 0; c < 64; c++) { var f = flips(b, c, me); if (f.length) m.push([c, f]); } cache = { k: k, m: m }; return m; }
  function put(b, c, f, me) { b = b.slice(); b[c] = me; f.forEach(function (i) { b[i] = me; }); return b; }
  // コンピュータの選び方（原作と同じ決まり）：置けるマスのうち，点の表がいちばん高いマス．同じ点なら後ろのマス
  function reply(b, me) { var ev = V("ev", []), best = -1, hit = -1; for (var c = 0; c < 64; c++) if (flips(b, c, me).length && ev[c] >= best) { best = ev[c]; hit = c; } return hit; }
  function count(b) { var n = [0, 0, 0]; b.forEach(function (v) { n[v]++; }); return n; }
  function say(s) { note = s; noteT = K.now(); }

  function update(v, first) {
    var s = scene(), b = board(), t = K.now(); if (first) { sel = -1; hist = []; snaps = []; scored = s !== "play"; over = false; go = null; } if (go) runGo(s, t); if (!b) return;
    if (s === "title") { hist = []; snaps = []; sel = -1; scored = over = false; return; }
    if (s !== "play") { sel = -1; over = false; if (!scored && hist.length > 4) score(s); return; }
    if (over) return; var n = count(b), all = n[1] + n[2]; if (all < 4) { hist = []; snaps = []; sel = -1; scored = false; return; } if (V("bpass") && V("wpass")) { sel = -1; if (V("bc") === n[1] && V("wc") === n[2]) { push(n); over = true; } return; }
    if (V("bc") !== n[1] || V("wc") !== n[2]) return;      // 終わりの並べなおし，または置いている途中
    push(n); if (playable()) { var k = b.join("") + turn(), top = snaps[snaps.length - 1]; if (!top || top.k !== k) snaps.push({ k: k, b: b, t: turn(), h: hist.length }); if (snaps.length > 40) snaps.shift(); if (sel >= 0 && !flips(b, sel, turn()).length) sel = -1; } else sel = -1;
  }
  function push(n) { var all = n[1] + n[2], l = hist[hist.length - 1]; if (l && l[0] + l[1] === all) return; if (l && l[0] + l[1] > all) hist = hist.filter(function (h) { return h[0] + h[1] < all; }); hist.push([n[1], n[2]]); }
  function score(s) { scored = true; var l = hist[hist.length - 1]; if (l[0] !== V("bc") || l[1] !== V("wc")) hist.push([V("bc"), V("wc")]); var m = V("mode"), a = mine() === 1 ? V("bc") - V("wc") : V("wc") - V("bc"); if (m === 3) return; var r = rec[m] || { w: 0, l: 0, d: 0, b: null }; r[s === "win" ? "w" : s === "lose" ? "l" : "d"]++; if (s === "win" && (r.b === null || a > r.b)) r.b = a; rec[m] = r; DS.save("rv.rec", rec); }
  function runGo(s, t) { if (s !== "title" || t - go.t > 3 || t < go.t) { go = null; return; } if (t - go.p > 0.4) { DS.write(0x21, go.m); DS.press("start", 4); go.p = t; } }

  function place(c) { var w = turn() === 2, l = []; if (V("mode") === 3) l.push([w ? 0x43 : 0x0D, 0]); l.push([w ? 0x40 : 0x0A, c & 7], [w ? 0x41 : 0x0B, c >> 3]); DS.writes(l); DS.press("a", 4); sel = -1; DS.buzz(15); }
  // 待った：ひとつ前の自分の番の盤にもどす．上の画面の枚数と手番の字も直す
  function undo() {
    if (!playable() || snaps.length < 2) { say("もどせるのは 自分の番だけ"); return; } snaps.pop(); var s = snaps[snaps.length - 1], n = count(s.b), w = s.b.map(function (v, i) { return [0x380 + i, v === 1 ? 0x48 : v === 2 ? 0x88 : 0x08]; }), d = function (a, x) { w.push([DS.ppu(a), 0x30 + (x / 10 | 0)], [DS.ppu(a + 1), 0x30 + x % 10]); };
    w.push([0x02, 0], [0x0C, 0], [0x42, 0], [0x09, n[1]], [0x3F, n[2]], [0x14, s.t], [DS.ppu(0x211C), s.t === 1 ? 0x89 : 0x8A], [DS.ppu(0x213C), s.t === 1 ? 0x99 : 0x9A]); d(0x223C, n[1]); d(0x233C, n[2]); [0x219D, 0x21BD, 0x219E, 0x21BE, 0x229D, 0x22BD, 0x229E, 0x22BE].forEach(function (a) { w.push([DS.ppu(a), 0]); });
    DS.writes(w); hist = hist.slice(0, s.h); sel = -1; say("1手 もどしました");
  }
  function tap(id, x, y) {
    K.press(id); if (id) { var a = id.split(":"); if (a[0] === "m") go = { m: +a[1], t: K.now(), p: 0 }; else if (id === "undo") undo(); else if (id === "read") read = !read; else if (id === "next") DS.press("start", 5); DS.buzz(10); return; }
    var i = Math.floor((x - X0) / C), j = Math.floor((y - Y0) / C); if (scene() !== "play" || i < 0 || j < 0 || i > 7 || j > 7) return; if (!playable()) { say("いまは 相手の番です"); return; } var c = j * 8 + i; if (c === sel) { place(c); return; } if (!flips(board(), c, turn()).length) { sel = -1; say("そこには 置けません"); return; } sel = c; DS.buzz(8);
  }

  // ---------- 描く ----------
  function stone(x, y, r, v, a) { g.globalAlpha = a || 1; K.circ(x, y + 1.2, r, "rgba(0,40,10,.3)"); K.circ(x, y, r, v === 1 ? "#23262b" : "#ffffff", v === 1 ? "#0c0d10" : "#9aa39b", 1); K.circ(x - r * .3, y - r * .35, r * .22, v === 1 ? "rgba(255,255,255,.35)" : "rgba(180,200,190,.35)"); g.globalAlpha = 1; }
  function drawBoard(b) {
    K.box(X0 - 4, Y0 - 4, C * 8 + 8, C * 8 + 8, 5, "#8a5a24"); K.box(X0, Y0, C * 8, C * 8, 0, "#48b468"); for (var i = 0; i <= 8; i++) { K.line([X0 + i * C, Y0, X0 + i * C, Y0 + C * 8], "#1f7a3c", 1); K.line([X0, Y0 + i * C, X0 + C * 8, Y0 + i * C], "#1f7a3c", 1); }
    [[2, 2], [6, 2], [2, 6], [6, 6]].forEach(function (p) { K.circ(X0 + p[0] * C, Y0 + p[1] * C, 2.4, "#1f7a3c"); }); var P = function (c) { return [X0 + (c & 7) * C + C / 2, Y0 + (c >> 3) * C + C / 2]; }, ok = playable(), me = turn(), ms = ok ? moves(b, me) : [], f = [], hit = null;
    if (ok && sel >= 0) { ms.forEach(function (m) { if (m[0] === sel) f = m[1]; }); hit = reply2(b, f, me); }
    for (var c = 0; c < 64; c++) { var p = P(c); if (b[c]) { var fl = f.indexOf(c) >= 0; stone(p[0], p[1], 10, fl ? me : b[c]); if (fl) K.circ(p[0], p[1], 11.2, null, GOLD, 2.2); } }
    ms.forEach(function (m) { var p = P(m[0]); if (m[0] === sel) { stone(p[0], p[1], 10, me, .85); K.box(p[0] - 12, p[1] - 12, 24, 24, 3, "rgba(0,0,0,0)", GOLD, 2.6); } else { K.circ(p[0], p[1], 8.5, "rgba(255,255,255,.8)"); K.txt(String(m[1].length), p[0], p[1] + .5, 13, me === 1 ? "#20242a" : BLUE, "center"); } });
    if (hit !== null && hit >= 0) { var q = P(hit); K.circ(q[0], q[1], 10, "rgba(210,60,44,.18)", RED, 2.4); K.txt("次", q[0], q[1] + .5, 12, RED, "center"); } return { f: f, hit: hit };
  }
  function reply2(b, f, me) { if (!read || V("mode") === 3) return null; var nb = put(b, sel, f, me); return reply(nb, 3 - me); }
  function graph(x, y, w, h) {
    K.box(x, y, w, h, 7, "#fff", "#d9c08c", 1); K.txt("石の差", x + 6, y + 10, 10, "#7b6a45"); var m = V("mode") === 3 ? 1 : mine(), gx = x + 6, gw = w - 12, cy = y + 18 + (h - 24) / 2, gh = (h - 26) / 2, mx = 8, p = []; hist.forEach(function (n) { mx = Math.max(mx, Math.abs(n[0] - n[1])); }); K.line([gx, cy, gx + gw, cy], "#c9b588", 1);
    hist.forEach(function (n) { p.push([gx + (n[0] + n[1] - 4) / 60 * gw, cy - (m === 1 ? 1 : -1) * (n[0] - n[1]) / mx * gh]); });
    if (p.length > 1) { for (var i = 1; i < p.length; i++) { var up = (p[i][1] + p[i - 1][1]) / 2 < cy; g.globalAlpha = .3; K.poly([p[i - 1][0], cy, p[i - 1][0], p[i - 1][1], p[i][0], p[i][1], p[i][0], cy], up ? GRN : RED); g.globalAlpha = 1; K.line([p[i - 1][0], p[i - 1][1], p[i][0], p[i][1]], up ? "#1d7f3d" : RED, 2); } }
    if (p.length) { var e = p[p.length - 1], n = hist[hist.length - 1], d = (m === 1 ? 1 : -1) * (n[0] - n[1]); K.circ(e[0], e[1], 3, d >= 0 ? "#1d7f3d" : RED, "#fff", 1); K.txt((d > 0 ? "+" : "") + d, x + w - 6, y + 11, 14, d >= 0 ? "#1d7f3d" : RED, "right"); }
  }
  function title() {
    K.box(0, 0, 320, 38, 0, GRN); K.txt("読みの盤", 12, 20, 19, "#fff"); stone(286, 19, 11, 1); stone(302, 19, 11, 2); K.txt("だれと打ちますか", 160, 53, 14, INK, "center");
    for (var i = 0; i < 4; i++) { var y = 66 + i * 34, r = rec[i]; K.btn("m:" + i, 10, y, 300, 29, "", MC[i]); K.txt(i < 3 ? MODE[i] : "2人で 交代して打つ", 22, y + 15, 15, "#fff"); if (i < 3) K.txt(r ? r.w + "勝 " + r.l + "敗" + (r.d ? " " + r.d + "分" : "") + (r.b !== null ? "　最大 +" + r.b : "") : "まだ打っていません", 300, y + 15, 12, "#fff", "right", 190); }
    K.para("数字は 裏返せる枚数．さわると裏返る石が見え，もう一度さわると打ちます．角を取ると強い", 12, 210, 296, 11.5, INK, 2, 16);
  }
  function result(s, b) {
    var m = V("mode"), a = V("bc"), w = V("wc"), T = m === 3 ? (a === w ? "引き分け" : a > w ? "黒の勝ち" : "白の勝ち") : s === "win" ? "あなたの勝ち！" : s === "lose" ? "コンピュータの勝ち" : "引き分け", col = m === 3 ? BLUE : s === "win" ? "#1d7f3d" : s === "lose" ? RED : BLUE;
    K.box(0, 0, 320, 40, 0, col); K.txt(T, 160, 21, 20, "#fff", "center", 300); stone(84, 66, 14, 1); K.txt(String(a), 146, 67, 28, INK, "right"); stone(236, 66, 14, 2); K.txt(String(w), 174, 67, 28, INK); K.txt("-", 160, 66, 20, INK, "center"); graph(14, 90, 292, 92);
    var r = rec[m]; if (m < 3 && r) K.txt(MODE[m], 16, 200, 13, MC[m]); if (m < 3 && r) K.txt(r.w + "勝 " + r.l + "敗" + (r.d ? " " + r.d + "分" : ""), 16, 219, 13, INK, "left", 130); K.btn("next", 158, 192, 150, 38, m === 3 || s === "lose" ? "題名へ" : s === "win" ? "次の対局へ" : "もう一局", GRN, { z: 15 });
  }
  function draw(gg) {
    g = gg; g.fillStyle = BG; g.fillRect(0, 0, 320, 240); var s = scene(), b = board(); if (!b || s === "title") { title(); return; } if (s !== "play") { result(s, b); return; }
    var i = drawBoard(b), n = count(b), R = 215, W = 99, me = turn(), m = V("mode"), ok = playable(); [1, 2].forEach(function (v) { var y = 4 + (v - 1) * 32, on = me === v; K.box(R, y, W, 29, 7, on ? "#ffe39a" : "#fff", on ? GOLD : "#d9c08c", on ? 2 : 1); stone(R + 15, y + 14.5, 9, v); K.txt(String(n[v]), R + 30, y + 15, 18, INK); K.txt(m === 3 ? (on ? "番" : "") : mine() === v ? "あなた" : "COM", R + W - 6, y + 15, 11, mine() === v ? BLUE : "#7b6a45", "right", 40); }); graph(R, 69, W, 74);
    K.btn("undo", R, 148, W, 27, "待った", BLUE, { z: 13, off: snaps.length < 2 || !ok }); K.btn("read", R, 180, W, 27, read ? "先読み 入" : "先読み 切", read ? RED : "#9a8a66", { z: 13, off: m === 3 });
    var T, c = "#7b6a45"; if (K.now() - noteT < 2.2) { T = note; c = BLUE; } else if (over) { T = "対局 おわり．石をならべます"; c = GOLD; } else if (!ok) T = n[1] + n[2] < 4 ? "石を ならべています" : V("mode") === 3 ? "" : "コンピュータが 考えています"; else if (sel >= 0) { T = i.f.length + "枚 裏返る．もう一度さわると打つ"; c = "#b87400"; if (i.hit !== null && i.hit < 0) T = i.f.length + "枚．相手は 打つ所がなくなる"; } else { T = m === 3 ? (me === 1 ? "黒の番です．マスにさわる" : "白の番です．マスにさわる") : "あなたの番．打つマスに さわる"; c = "#1d7f3d"; } K.box(4, 213, 312, 24, 8, c); K.txt(T, 160, 225.5, 13.5, "#fff", "center", 300);
  }
  DS.st = function () { var b = board(); return { s: scene(), ok: b ? playable() : false, turn: turn(), mv: b && playable() ? moves(b, turn()).map(function (m) { return m[0]; }) : [], sel: sel, hist: hist, snaps: snaps.length, rec: rec, rep: b && playable() ? moves(b, turn()).map(function (m) { return reply(put(b, m[0], m[1], turn()), 3 - turn()); }) : [] }; };
  DS.start({ init: function () { rec = DS.load("rv.rec", {}) || {}; }, update: update, draw: draw, tap: tap });
})();
