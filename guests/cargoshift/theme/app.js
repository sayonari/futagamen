/* 荷役の作戦板 … Cargo Shift（作：Hxyspace，MIT）の下画面．絵はすべてここで描いている．GPL-3.0-or-later
 * 盤（$03D5，10×8）を読んで大きく出す．床にさわると，そこまで歩くボタンを順に押す．面えらびと やり直しは「解けた」の印と面の番号を書いて，原作のプログラムに次の面を作らせる． */
(function () {
  "use strict";
  var g, INK = "#17323a", SKY = "#e6f3f2", DARK = "#0e4a55", AMB = "#ffb224", GRN = "#1f9d4d", RED = "#d8412f", BLUE = "#2277c9";
  var PAR = [24, 29, 37, 39, 48, 48, 56, 63, 65, 74, 83, 85, 92, 92, 103, 109, 116, 118];
  var NAME = ["TURNING ROOM", "SHARED AISLE", "DEEP DOCK", "SIDE POCKET", "DOUBLE BACK", "RIGHT OF WAY", "BLOCK AND PASS", "LOADING ORDER", "BORROWED SPACE", "SWITCHBACK", "INNER DEPOT", "CROSS TRAFFIC", "SHORT LEASE", "SIX WAY", "NIGHT SHIFT", "FALSE FINISH", "LAST DELIVERY", "OVERTIME"];
  var best = {}, last = -1, sol = null, key = "", dead = false, hint = false, watch = true, par = false, q = [], want = -1, sentT = 0, go = null, note = "", noteT = -9, won = null, wasSolved = 1;
  var X0 = 6, Y0 = 30, C = 22;
  function V(k, d) { var v = DS.V[k]; return v === undefined ? (d || 0) : v; }
  function board() { var b = V("board", []); return b.length === 80 && whole(b) ? b : null; }
  // 面を作っている途中の盤（まわりの壁がまだ無い）は使わない．道さがしが外へ出て止まらなくなるため
  function whole(b) { for (var i = 0; i < 10; i++) if (!(b[i] & 1) || !(b[70 + i] & 1)) return false; for (i = 0; i < 8; i++) if (!(b[i * 10] & 1) || !(b[i * 10 + 9] & 1)) return false; return !(b[V("player")] & 5); }
  function say(s) { note = s; noteT = K.now(); }

  function update(v, first) {
    var m = V("mode"), b = board(), t = K.now(); if (first) { q = []; want = -1; go = null; last = -1; key = ""; }
    if (go) runGo(m, t);
    if (m === 0) { won = null; last = -1; return; } if (!b) return;
    if (V("level") !== last) { last = V("level"); hint = false; q = []; want = -1; key = ""; wasSolved = 1; }
    var k = b.join(""); if (k !== key) { key = k; sol = null; dead = SOLVE.dead(b); if (!dead && !V("solved")) sol = SOLVE.start(b, V("player")); }
    if (V("solved") && !wasSolved && !go && V("steps") >= 20) { var s = V("steps"), l = last, o = best[l]; won = { s: s, l: l, t: t, rec: o === undefined || s < o }; if (won.rec) { best[l] = s; DS.save("cs.best", best); } } wasSolved = V("solved");
    if (won && (t - won.t > 5 || t < won.t)) won = null; pump(t);
  }
  // 面えらび：題名なら START を押し，始まったら「前の面が解けた」ことにする
  function runGo(m, t) {
    if (t - go.t > 6 || t < go.t) { go = null; return; }
    if (m === 0) { if (t - go.p > 0.5) { DS.press("start", 5); go.p = t; } return; }
    if (m === 1 && !V("lock") && !V("anim") && !go.s) { if (!go.again && V("level") === go.l) { go = null; return; } go.s = 1; go.u = t; DS.writes([[0x426, (go.l + 255) & 255], [0x3C6, 0], [0x3C8, 0], [0x427, 1]]); return; }
    if (go.s && t - go.u > 0.12 && V("level") === go.l && !V("solved")) go = null;
  }
  function start(l, again) { go = { l: l, t: K.now(), p: 0, s: 0, again: again }; q = []; want = -1; won = null; hint = false; }
  // 歩く注文：1歩ずつ，着いたのを見てから次を押す
  function pump(t) {
    if (V("mode") !== 1 || V("solved")) { q = []; want = -1; return; } var p = V("player");
    if (want >= 0) { if (p === want) want = -1; else { if (t - sentT > 0.7 || t < sentT) { q = []; want = -1; } return; } }
    if (q.length && !V("lock") && !V("anim")) { var k = q.shift(); want = p + SOLVE.D[k]; sentT = t; DS.press(["up", "down", "left", "right"][k], 3); }
  }
  function touch(x, y) {
    var b = board(), i = Math.floor((x - X0) / C), j = Math.floor((y - Y0) / C); if (!b || V("mode") !== 1 || V("solved") || i < 0 || j < 0 || i > 9 || j > 7) return false; var c = j * 10 + i, p = want >= 0 ? want : V("player"); q = [];
    if (b[c] & 1) return true;
    if (b[c] & 4) { var k = SOLVE.D.indexOf(c - p); if (k < 0) { say("荷物のとなりまで歩いてから さわると 押せます"); return true; } if (b[c + SOLVE.D[k]] & 5) { say("そっちへは 押せません"); return true; } q = [k]; pump(K.now()); return true; }
    var w = SOLVE.walk(b, p, c); if (!w) { say("そこへは 歩いて行けません"); return true; } q = w; DS.buzz(8); pump(K.now()); return true;
  }
  function tap(id, x, y) {
    K.press(id); if (!id) { touch(x, y); return; } var a = id.split(":");
    if (a[0] === "go") start(+a[1]); else if (id === "undo") { q = []; want = -1; won = null; if (V("count")) DS.press("b", 4); else say("もどせる手は もうありません"); } else if (id === "again") start(V("level"), true); else if (id === "hint") hint = !hint; else if (id === "par") { par = !par; DS.save("cs.par", par); } else if (id === "watch") { watch = !watch; DS.save("cs.watch", watch); }
    DS.buzz(10);
  }

  // ---------- 描く ----------
  function crate(x, y, s, on) { var c = on ? "#58c463" : "#f0a63a", d = on ? "#23803a" : "#a8621a"; K.box(x + 1.5, y + 1.5, s - 3, s - 3, 3, c, d, 1.6); K.line([x + 5, y + 5, x + s - 5, y + s - 5], d, 1.8); K.line([x + s - 5, y + 5, x + 5, y + s - 5], d, 1.8); K.box(x + 4, y + 3, s - 8, 2, 1, "rgba(255,255,255,.55)"); }
  function man(x, y, s) { var c = x + s / 2; K.circ(c, y + s - 3.5, s * .3, "rgba(0,40,50,.2)"); K.box(c - s * .25, y + s * .46, s * .5, s * .4, 4, "#2277c9", "#123c66", 1); K.circ(c, y + s * .36, s * .22, "#ffdfb8", "#8a5a2c", 1); K.box(c - s * .26, y + s * .1, s * .52, s * .16, 3, "#ff7a2f", "#a3400c", 1); }
  function drawBoard(b, x0, y0, s) {
    var i, x, y, v; K.box(x0 - 3, y0 - 3, s * 10 + 6, s * 8 + 6, 6, "#8fb4b6"); for (i = 0; i < 80; i++) { x = x0 + i % 10 * s; y = y0 + (i / 10 | 0) * s; v = b[i];
      if (v & 1) { K.box(x + .7, y + .7, s - 1.4, s - 1.4, 2, "#4c7f88"); K.box(x + 2.5, y + 2.5, s - 7, 2.4, 1, "rgba(255,255,255,.35)"); } else { K.box(x + .4, y + .4, s - .8, s - .8, 1, "#fbfdf6"); if (v & 2) { K.box(x + 3, y + 3, s - 6, s - 6, 4, "#d3f5d6", "#1f9d4d", 1.8); K.circ(x + s / 2, y + s / 2, 2.6, "#1f9d4d"); } } if (v & 4) crate(x, y, s, v & 2); }
  }
  function arrow(x, y, k, c) { var d = [[0, -1], [0, 1], [-1, 0], [1, 0]][k], n = [-d[1], d[0]], f = (Math.sin(DS.tick / 3) + 1) * 2, a = 4 + f, b = 17 + f; K.line([x + d[0] * a, y + d[1] * a, x + d[0] * (b - 4), y + d[1] * (b - 4)], "#fff", 8); K.line([x + d[0] * a, y + d[1] * a, x + d[0] * (b - 4), y + d[1] * (b - 4)], c, 5); K.poly([x + d[0] * (b + 4), y + d[1] * (b + 4), x + d[0] * (b - 6) + n[0] * 8, y + d[1] * (b - 6) + n[1] * 8, x + d[0] * (b - 6) - n[0] * 8, y + d[1] * (b - 6) - n[1] * 8], c, "#fff", 1.5); }
  function star(x, y, r, c) { var p = []; for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, s = i & 1 ? r * .45 : r; p.push(x + Math.cos(a) * s, y + Math.sin(a) * s); } K.poly(p, c, "#a86a00", 1); }

  function title() {
    K.box(0, 0, 320, 34, 0, DARK); K.txt("荷役の作戦板", 10, 17, 17, "#fff"); var n = 0, s = 0; for (var k in best) { n++; if (best[k] <= PAR[k]) s++; } K.txt("できた面 " + n + " / 18", 312, 17, 12, "#ffe08a", "right");
    K.txt("さわった面から 始まります", 160, 47, 13, INK, "center");
    for (var l = 0; l < 18; l++) { var x = 8 + l % 6 * 51, y = 60 + (l / 6 | 0) * 49, d = best[l] !== undefined; K.btn("go:" + l, x, y, 47, 42, "", d ? "#d9f2dc" : "#ffffff"); K.box(x, y, 47, 42, 7, "rgba(0,0,0,0)", d ? GRN : "#8fb4b6", 1.5); K.txt(String(l + 1), x + 23.5, y + (d ? 15 : 21), 18, INK, "center"); if (d) { if (best[l] <= PAR[l]) star(x + 10, y + 11, 6, AMB); K.txt(best[l] + "歩", x + 23.5, y + 32, 11, best[l] <= PAR[l] ? "#a86a00" : GRN, "center", 42); } }
    star(18, 218, 7, AMB); K.para("いちばん短い歩数でできた面の印．原作に記録は残りませんが，この板が おぼえています", 30, 212, 282, 11, INK, 2, 14);
    if (go) wait();
  }
  function wait() { K.box(60, 96, 200, 46, 12, DARK, "#fff", 2); K.txt("荷物を 運びこんでいます", 160, 119, 14, "#fff", "center", 186); }

  function draw(gg) {
    g = gg; g.fillStyle = SKY; g.fillRect(0, 0, 320, 240); var m = V("mode"), b = board(); if (sol && !sol.done) SOLVE.run(sol, 7);
    if (m === 0) { title(); return; } if (m === 4) { finish(); return; } if (!b) { wait(); return; }
    var l = V("level") % 18, i, on = 0, all = 0; for (i = 0; i < 80; i++) if (b[i] & 4) { all++; if (b[i] & 2) on++; }
    K.box(0, 0, 320, 25, 0, DARK); K.txt((l + 1) + "面", 8, 13, 15, "#fff", "left", 41); K.txt(NAME[l], 52, 13, 11, "#a8e0dd", "left", 130); K.txt("置けた荷物 " + on + " / " + all, 312, 13, 12, "#ffe08a", "right");
    drawBoard(b, X0, Y0, C); var p = V("player"), px = X0 + p % 10 * C, py = Y0 + (p / 10 | 0) * C;
    if (q.length) { var c = p; if (want >= 0) c = want; q.forEach(function (k) { c += SOLVE.D[k]; K.circ(X0 + c % 10 * C + C / 2, Y0 + (c / 10 | 0) * C + C / 2, 3, BLUE); }); }
    man(px, py, C); var s = sol && sol.done && sol.path && sol.path[0];
    if (hint && s && !V("solved")) { var bx = s[0], at = bx - SOLVE.D[s[1]], hx = X0 + at % 10 * C, hy = Y0 + (at / 10 | 0) * C; if (at !== p) K.box(hx + 2, hy + 2, C - 4, C - 4, 5, "rgba(34,119,201,.25)", BLUE, 2); K.box(X0 + bx % 10 * C, Y0 + (bx / 10 | 0) * C, C, C, 4, "rgba(0,0,0,0)", RED, 2.5); arrow(X0 + bx % 10 * C + C / 2, Y0 + (bx / 10 | 0) * C + C / 2, s[1], RED); }
    // 右の欄
    var R = 233, W = 82; K.box(R, 30, W, 62, 7, "#fff", "#8fb4b6", 1); K.txt("歩数", R + 7, 42, 11, "#4a6b72"); K.txt(String(V("steps")), R + W - 6, 43, 18, INK, "right", 42); K.txt("最短", R + 7, 62, 11, "#4a6b72"); if (par) K.txt(String(PAR[l]), R + W - 6, 62, 14, "#a86a00", "right"); else { K.box(R + W - 42, 54, 37, 17, 5, "#fff1d6", "#d9b36a", 1); K.txt("見る", R + W - 23.5, 63, 11, "#a86a00", "center", 33); } DS.hit("par", R, 51, W, 23); K.txt("自己", R + 7, 81, 11, "#4a6b72"); K.txt(best[l] === undefined ? "--" : String(best[l]), R + W - 6, 81, 14, GRN, "right");
    K.btn("undo", R, 98, W, 34, "1手もどす", BLUE, { z: 14, off: !V("count") }); K.btn("hint", R, 138, W, 30, hint ? "ヒントを消す" : "ヒント", hint ? "#7a4bb0" : "#c97a00", { z: 13 }); K.btn("again", R, 174, W, 28, "はじめから", "#5a7a80", { z: 12 });
    // 下の帯
    var fresh = K.now() - noteT < 2.6, T, col; if (won) { T = won.rec ? "できた！ 新記録 " + won.s + "歩" : "できた！ " + won.s + "歩"; if (won.s <= PAR[l]) T = "できた！ いちばん短い " + won.s + "歩"; col = GRN; }
    else if (m === 2) { T = "ひと休み中"; col = "#5a7a80"; } else if (m === 5) { T = "やり直すか 上の画面で えらぶ"; col = "#5a7a80"; } else if (fresh) { T = note; col = BLUE; } else if (!watch) { T = "見張りは 休み中（さわると 見張る）"; col = "#7d9599"; } else if (dead || sol && sol.done && !sol.path) { T = "この形は もう解けません．もどしましょう"; col = RED; } else if (sol && !sol.done) { T = "まだ解けるか 考えています"; col = "#7d9599"; } else { T = "まだ解けます．床にさわると そこへ歩く"; col = GRN; }
    K.box(4, 210, 312, 26, 8, col); K.txt(T, 160, 223.5, 14, "#fff", "center", 300); if (!won && m === 1) DS.hit("watch", 4, 208, 312, 30); if (go) wait();
  }
  function finish() { K.box(0, 0, 320, 40, 0, GRN); K.txt("18面 ぜんぶ 運びおわりました！", 160, 21, 17, "#fff", "center", 304); var s = 0, d = 0, i; for (i = 0; i < 18; i++) { if (best[i] !== undefined) { s += best[i]; d++; } } K.txt("歩いた数（自己ベストの合計）", 160, 66, 13, INK, "center"); K.txt(s + "歩", 160, 98, 32, "#a86a00", "center"); K.box(62, 121, 196, 25, 7, "#fff1d6", "#d9b36a", 1); K.txt(par ? "ぜんぶ最短なら 1281歩" : "さわると 最短の合計が見える", 160, 134, 13, INK, "center", 186); DS.hit("par", 54, 116, 212, 34); for (i = 0; i < 6; i++) crate(76 + i * 28, 150, 26, true); K.para("START で題名へ．面えらびから 歩数をちぢめる 挑戦もできます", 24, 200, 272, 13, INK, 2, 17); }

  DS.dbg = function () { return { mode: V("mode"), q: q.length, dead: dead, sol: sol && sol.done && sol.path && sol.path.length, go: go, won: won }; }; DS.st = function () { return { mode: V("mode"), lv: V("level"), q: q.length, want: want, dead: dead, done: sol && sol.done, path: sol && sol.path, go: !!go, won: won, best: best, par: par }; };
  DS.start({ init: function () { best = DS.load("cs.best", {}) || {}; watch = DS.load("cs.watch", true); par = DS.load("cs.par", false); }, update: update, draw: draw, tap: tap });
})();
