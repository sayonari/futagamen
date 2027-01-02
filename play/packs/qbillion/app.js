/* Ｑビリオン 2画面目：木の机と積み木．ネズミ（ゲームの絵を VRAM から）が押せる所と，ためし押しの盤
 *  ばん   … いまの盤と 押せる向き（矢印），のこり，「ヒント」（押した時だけ．答えまで計算して，つぎに押す 1 手を見せる）
 *  ためす … いまの盤を写して，自由に押してみる盤．もどす，はじめから，ヒント．ゲームは動かない
 *  きろく … 面ごとの いちばん少ない手数
 * きまり（本物で 100 通り確かめた）：高さ h の山は，高さ h−1 の所に立って押すと，いちばん上の 1 つが となりへ動く．となりが h 以上なら押せない．ぜんぶの山を 1 だんにすれば 終わり */
(function () {
  "use strict";
  var K = window.DK, TABS = ["ばん", "ためす", "きろく"], tab = +(DS.q.get("tab") || 0), INK = "#3c2410", D = [-10, 1, 10, -1], COL = ["", "#f8dc9c", "#90d070", "#58b8e8", "#c888e8", "#f08068", "#f0b030", "#e85890", "#8898a8", "#506070"];
  var save = Object.assign({ best: {}, push: 0, page: 0 }, DS.load("qbillion_ds", {})); function persist() { DS.save("qbillion_ds", save); }
  var age = 0, cur = null, sess = null, sand = null, undo = [], sel = -1, sol = null, job = null, msg = "", msgT = 0, art = null, asking = false, mouse = {}, slide = null;
  function say(s) { msg = s; msgT = 40; }
  function on(V) { return V.m0 !== 0 && V.lcd & 0x80 && V.board && V.board.length === 90 && V.board.some(function (v) { return v; }) && !V.board.some(function (v) { return v > 9; }); }
  function legal(b, i, d) { var h = b[i], x = i % 10, f = i - D[d], t = i + D[d]; if (!h || (d & 1) && (x === 0 || x === 9) || f < 0 || f > 89 || t < 0 || t > 89) return false; return b[f] === h - 1 && b[t] < h; }
  function push(b, i, d) { var o = b.slice(); o[i]--; o[i + D[d]]++; return o; }
  function left(b) { var s = 0; b.forEach(function (h) { if (h > 1) s += h - 1; }); return s; }

  // ---- 答えさがし ----  良さそうな盤から順にためす．少しずつ進めて，画面を止めない
  function rate(b) { var s = 0; for (var i = 0; i < 90; i++) { var h = b[i]; if (h < 2) continue; s += h - 1; var m = 9; for (var j = 0; j < 90; j++) if (j !== i && b[j] === h - 1) { var d = Math.abs(i % 10 - j % 10) + Math.abs((i / 10 | 0) - (j / 10 | 0)); if (d < m) m = d; } s += (m - 1) * 0.7; } return s; }
  function key(b) { return String.fromCharCode.apply(null, b); }
  function start(b, who) { sol = null; job = { Q: [], f: 0, seen: {}, n: 0, who: who, from: key(b) }; job.seen[key(b)] = 0; put({ b: b.slice(), g: 0, p: null, m: null }); }
  function put(n) { var k = Math.round(n.g + 5 * rate(n.b)); (job.Q[k] = job.Q[k] || []).push(n); if (k < job.f) job.f = k; }
  function think() {
    if (!job) return; var t0 = Date.now(); while (Date.now() - t0 < 22) { while (job.f < job.Q.length && !(job.Q[job.f] && job.Q[job.f].length)) job.f++; if (job.f >= job.Q.length) { job = null; return say("この形からは もう とけません"); } var n = job.Q[job.f].pop(); job.n++; if (left(n.b) === 0) { var o = []; while (n.p) { o.unshift(n.m); n = n.p; } sol = { m: o, from: job.from, who: job.who }; job = null; DS.buzz(15); return say("あと " + o.length + " 手の 答えが ありました"); } if (job.n > 90000) { job = null; return say("むずかしくて みつかりませんでした"); }
      for (var i = 0; i < 90; i++) if (n.b[i]) for (var d = 0; d < 4; d++) if (legal(n.b, i, d)) { var b = push(n.b, i, d), k = key(b), g = n.g + 1; if (job.seen[k] !== undefined && job.seen[k] <= g) continue; job.seen[k] = g; put({ b: b, g: g, p: n, m: [i, d] }); } }
  }
  function follow(b, i, d, who) { if (sol && sol.who === who) { if (sol.m.length && sol.m[0][0] === i && sol.m[0][1] === d) { sol.m.shift(); sol.from = key(push(b, i, d)); if (!sol.m.length) sol = null; } else sol = null; } if (job && job.who === who) job = null; }

  // ---- 値が届くたび ----
  function readArt() { if (asking) return; asking = true; VR.many([[VR.VRAM, 0x1000], [VR.OAM, 16], [0xFF48, 1]], function (a) { asking = false; if (!a || !on(DS.V)) return; art = 1; var k = DS.V.dir, p = VR.pic(16, 16), T = [0, 0xFFffffff, 0xFFb0a8a0, 0xFF302820], ink = 0; for (var i = 0; i < 4; i++) { var y = a[1][i * 4] - a[1][0], x = a[1][i * 4 + 1] - Math.min(a[1][1], a[1][5]), t = a[1][i * 4 + 2], at = a[1][i * 4 + 3]; if (y < 0 || y > 8 || x < 0 || x > 8) return; VR.gb(p, a[0], t * 16, T, x, y, at & 32, at & 64, true); for (var j = 0; j < 16; j++) ink += a[0][t * 16 + j] ? 1 : 0; } if (ink > 12) mouse[k] = mouse.any = p.done(); }); }
  function update(V, first) {
    age++; if (first) { sess = null; cur = null; } if (!on(V)) { cur = null; if (sess && !sess.done) sess = null; return; } if (age % 7 === 0) readArt(); var b = V.board.slice();
    if (!cur || !sess || sess.stage !== V.stage) { sess = { stage: V.stage, n: 0, start: key(b), done: left(b) === 0 }; cur = b; sol = null; job = null; return; }
    var diff = []; for (var i = 0; i < 90; i++) if (b[i] !== cur[i]) diff.push(i); if (!diff.length) return; var ok = false; if (diff.length === 2) for (var k = 0; k < 2; k++) { var p = diff[k], q = diff[1 - k], d = D.indexOf(q - p); if (d >= 0 && legal(cur, p, d) && b[p] === cur[p] - 1 && b[q] === cur[q] + 1) { follow(cur, p, d, "game"); ok = true; break; } }
    if (ok) { sess.n++; save.push++; } else { sess.n = 0; sol = null; job = null; } cur = b; if (key(b) === sess.start) sess.n = 0;
    if (ok && left(b) === 0 && !sess.done) { sess.done = true; var r = save.best[V.stage]; if (!r || sess.n < r) { save.best[V.stage] = sess.n; say("さいこう きろく！ " + sess.n + " 手"); } else say("できた！ " + sess.n + " 手"); K.kick("win"); persist(); }
  }

  // ---- 絵 ----
  function back() { K.put("bk", 0, 0, 320, 240, function (g, w, h) { K.paint.wood(g, w, h, { n: 5, c: ["#b87840", "#ac6c36", "#c48448"], line: "#6c3c14", seed: 9 }); g.fillStyle = K.rad(g, 130, 100, 60, 240, ["rgba(255,236,190,.35)", "rgba(60,24,0,.4)"]); g.fillRect(0, 0, w, h); }); }
  function card(x, y, w, h, s) { K.card(x, y, w, h, { c: "#fffaf0", c2: "#f4e4c4", line: "#7c4a20", lw: 1.3, r: 6, key: "c" }); if (s) K.tag(s, x + 6, y - 5, { bg: "#2c7c98", z: 9.5, r: 5, w: Math.min(w - 12, K.fitw(s, 9.5) + 13) }); }
  var X = 10, Y = 12, S = 21.33;
  // 積み木：高いほど 上にずらして 重ねる
  function boardAt(b, o) {
    var g = DS.g, i, h; o = o || {}; K.rr(g, X - 6, Y - 8, S * 10 + 12, S * 9 + 14, 6); g.fillStyle = "#5c3010"; g.fill(); DS.rect(X - 1, Y - 3, S * 10 + 2, S * 9 + 4, "#2c4838"); for (i = 0; i < 90; i++) { var x = X + i % 10 * S, y = Y - 2 + (i / 10 | 0) * S; DS.rect(x + 0.7, y + 0.7, S - 1.4, S - 1.4, (i % 10 + (i / 10 | 0)) & 1 ? "#3c6450" : "#446e58"); }
    if (!b) return; for (i = 0; i < 90; i++) { h = b[i]; x = X + i % 10 * S; y = Y - 2 + (i / 10 | 0) * S; for (var k = 1; k <= h; k++) { var up = (k - 1) * 1.8; g.fillStyle = "rgba(0,0,0,.35)"; K.rr(g, x + 1.4, y + 2.6 - up, S - 2.8, S - 2.6, 2.5); g.fill(); g.fillStyle = COL[Math.min(9, h)]; K.rr(g, x + 1.2, y + 0.4 - up, S - 2.4, S - 2.6, 2.5); g.fill(); g.strokeStyle = "rgba(60,30,0,.55)"; g.lineWidth = 0.7; g.stroke(); } if (h) { g.fillStyle = "rgba(255,255,255,.4)"; g.fillRect(x + 3, y + 1.6 - (h - 1) * 1.8, S - 6, 1); K.fitx(String(h), x + S / 2, y + 3.4 - (h - 1) * 1.8, h > 1 ? 13 : 10, h > 1 ? INK : "#a88850", "center", 16, true); } }
  }
  function arrow(i, d, c, r) { var g = DS.g, x = X + (i % 10 + 0.5) * S + (d === 1 ? S * 0.5 : d === 3 ? -S * 0.5 : 0), y = Y - 2 + ((i / 10 | 0) + 0.45) * S + (d === 2 ? S * 0.5 : d === 0 ? -S * 0.5 : 0); g.save(); g.translate(x, y); g.rotate(d * Math.PI / 2); g.beginPath(); g.moveTo(0, -r); g.lineTo(r, r * 0.7); g.lineTo(-r, r * 0.7); g.closePath(); g.fillStyle = c; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 0.9; g.stroke(); g.restore(); }
  function hint(b, who) { if (!sol || sol.who !== who || sol.from !== key(b) || !sol.m.length) return; var m = sol.m[0], g = DS.g, f = m[0] - D[m[1]], x = X + f % 10 * S, y = Y - 2 + (f / 10 | 0) * S; g.strokeStyle = "#ffe838"; g.lineWidth = 2.4; g.setLineDash([4, 2.5]); g.lineDashOffset = -DS.tick / 2; K.rr(g, x + 1.5, y + 1 - Math.max(0, b[f] - 1) * 1.8, S - 3, S - 3, 3); g.stroke(); g.setLineDash([]); g.lineDashOffset = 0; for (var k = 0; k < 3; k++) arrow(m[0], m[1], "#ff3868", 6 + K.pulse(12) * 2.5); var im = mouse.any; if (im) { g.globalAlpha = 0.75; g.imageSmoothingEnabled = false; g.drawImage(im, x + 2.6, y + 1 - Math.max(0, b[f] - 1) * 1.8, 16, 16); g.globalAlpha = 1; } }
  function note() { if (msgT <= 0) return; msgT--; var g = DS.g; K.rr(g, 24, 92, 186, 28, 9); g.fillStyle = "#fffaf0"; g.fill(); g.strokeStyle = "#2c7c98"; g.lineWidth = 2; g.stroke(); K.fitx(msg, 117, 99, 12, "#186078", "center", 174, true); var t = K.t("win", 26); if (t >= 0) for (var i = 0; i < 10; i++) K.star(117 + Math.cos(i * 0.63) * 100 * t, 106 + Math.sin(i * 0.63) * 80 * t, 7 * (1 - t) + 1, COL[i % 7 + 1], t * 5 + i); }
  function hintBtn(who, y, live) { var busy = job && job.who === who, has = sol && sol.who === who; K.btn("hint:" + who, 236, y, 76, 30, busy ? "考え中…" : has ? "あと " + sol.m.length + " 手" : "ヒント", !!(busy || has), { c: live ? "#c84838" : "#a09080", c2: live ? "#8c2418" : "#786858", on: "#fff0a0", on2: "#f0b838", ink: "#fff", inkOn: INK, line: INK, z: 13 }); if (busy) { DS.rect(242, y + 24, 64, 3, "#c8a860"); DS.rect(242, y + 24, 64 * Math.min(1, job.n / 90000), 3, "#c84838"); } }

  // ---- 1．ばん ----
  function drawPlay(V) {
    back(); var g = DS.g, b = on(V) ? cur : null, i, d, n = 0; boardAt(b);
    if (b) { for (i = 0; i < 90; i++) if (b[i]) for (d = 0; d < 4; d++) if (legal(b, i, d)) { n++; arrow(i, d, b[i] > 1 ? "#38c8f0" : "rgba(255,255,255,.45)", b[i] > 1 ? 4.6 : 3.2); } hint(b, "game"); var im = mouse[V.dir] || mouse.any, mx = X + (V.mx - 8) / 16 * S, my = Y - 2 + (V.my - 16) / 16 * S, on1 = b[Math.max(0, Math.min(89, Math.round((V.my - 16) / 16) * 10 + Math.round((V.mx - 8) / 16)))]; g.fillStyle = "rgba(255,255,255,.35)"; g.beginPath(); g.arc(mx + S / 2, my + S / 2 - (on1 - 1) * 1.8, 9.5, 0, 7); g.fill(); g.imageSmoothingEnabled = false; if (im) g.drawImage(im, mx + 2.6, my + 1.6 - Math.max(0, on1 - 1) * 1.8, 16, 16); else { g.fillStyle = "#fff"; g.beginPath(); g.arc(mx + S / 2, my + S / 2, 6, 0, 7); g.fill(); } } else K.fitx("面が はじまると うつります", X + S * 5, 100, 13, "#fff8e0", "center", 190, true);
    card(236, 13, 76, 58, b ? "" : "Ｑビリオン"); if (b) K.fitx("GAME " + (V.stage + 1), 274, 18, 13, "#2c7c98", "center", 68, true); K.fitx(b ? sess.n + " 手" : "―", 274, 35, 17, INK, "center", 66, true); K.fitx(b ? "さいこう " + (save.best[V.stage] || "―") : "", 274, 57, 9, "#a07840", "center", 66, true);
    card(236, 84, 76, 48, "のこり"); K.fitx(b ? String(left(b)) : "―", 274, 95, 20, INK, "center", 60, true); K.fitx("2だんから 上の数", 274, 119, 8, "#a07840", "center", 70, true);
    hintBtn("game", 142, !!b); K.btn("copy", 236, 177, 76, 30, "ためす盤へ", false, { c: "#2c7c98", c2: "#145068", ink: "#fff", line: INK, z: 11 }); note();
  }
  // ---- 2．ためす ----
  function drawSand() {
    back(); var g = DS.g, i, d, any = false; boardAt(sand); if (sand) { for (i = 0; i < 90; i++) if (sand[i]) for (d = 0; d < 4; d++) if (legal(sand, i, d)) { any = true; var big = i === sel; arrow(i, d, big ? "#ff3868" : sand[i] > 1 ? "#38c8f0" : "rgba(255,255,255,.45)", big ? 8 : sand[i] > 1 ? 4.6 : 3.2); } if (sel >= 0) { g.strokeStyle = "#ff3868"; g.lineWidth = 2; g.strokeRect(X + sel % 10 * S + 1, Y - 2 + (sel / 10 | 0) * S + 0.5 - Math.max(0, sand[sel] - 1) * 1.8, S - 2, S - 2.6); } hint(sand, "sand"); for (i = 0; i < 90; i++) DS.hit("c:" + i, X + i % 10 * S, Y - 2 + (i / 10 | 0) * S, S, S); if (sel >= 0) for (d = 0; d < 4; d++) if (legal(sand, sel, d)) { var t = sel + D[d]; DS.hit("p:" + d, X + t % 10 * S, Y - 2 + (t / 10 | 0) * S, S, S); } } else K.fitx("「いまの盤」で はじめます", X + S * 5, 100, 13, "#fff8e0", "center", 190, true);
    card(236, 13, 76, 44, "ためし"); K.fitx(sand ? left(sand) ? undo.length + " 手" : "できた！" : "―", 274, 24, 17, sand && !left(sand) ? "#c84838" : INK, "center", 66, true); K.fitx(sand ? "のこり " + left(sand) : "", 274, 44, 9, "#a07840", "center", 66, true);
    K.btn("undo", 236, 66, 76, 30, "もどす", false, { c: undo.length ? "#5c9838" : "#a09080", c2: undo.length ? "#38681c" : "#786858", ink: "#fff", line: INK, z: 13 }); K.btn("reset", 236, 101, 76, 30, "はじめから", false, { c: "#b07838", c2: "#7c4c18", ink: "#fff", line: INK, z: 11.5 }); hintBtn("sand", 142, !!sand); K.btn("copy", 236, 177, 76, 30, "いまの盤", false, { c: "#2c7c98", c2: "#145068", ink: "#fff", line: INK, z: 12 }); note();
  }
  // ---- 3．きろく ----
  function drawRec(V) {
    back(); var g = DS.g, i, p = save.page; card(8, 13, 304, 196, "面ごとの いちばん少ない手数"); for (i = 0; i < 60; i++) { var s = p * 60 + i, x = 16 + i % 10 * 29, y = 25 + (i / 10 | 0) * 25, r = save.best[s], now = on(V) && V.stage === s; if (s > 119) break; K.rr(g, x, y, 27, 23, 3); g.fillStyle = r ? "#a8d870" : "rgba(124,74,32,.14)"; g.fill(); if (now) { g.strokeStyle = "#e04838"; g.lineWidth = 1.6; g.stroke(); } K.fitx(String(s + 1), x + 3, y + 1.5, 7.5, r ? "#386010" : "#a07840", "left", 14, true); K.fitx(r ? String(r) : "", x + 24, y + 8, 12, INK, "right", 22, true); }
    var n = 0; for (var k in save.best) n++; K.fitx("クリア " + n + "　押した回数 " + save.push, 18, 186, 11, "#7c4a20", "left", 170, true); K.btn("pg0", 200, 180, 50, 22, "1〜60", !p, { c: "#b07838", c2: "#7c4c18", on: "#fff0a0", on2: "#f0b838", ink: "#fff", inkOn: INK, line: INK, z: 10.5 }); K.btn("pg1", 254, 180, 50, 22, "61〜120", !!p, { c: "#b07838", c2: "#7c4c18", on: "#fff0a0", on2: "#f0b838", ink: "#fff", inkOn: INK, line: INK, z: 10.5 });
  }
  function doPush(d) { follow(sand, sel, d, "sand"); undo.push(sand); sand = push(sand, sel, d); var t = sel + D[d]; sel = legalAny(sand, t) ? t : -1; if (!left(sand)) { say("できた！ " + undo.length + " 手"); K.kick("win"); } }
  function legalAny(b, i) { return [0, 1, 2, 3].some(function (d) { return legal(b, i, d); }); }
  DS.dbg = function () { return { on: on(DS.V), sess: sess && { stage: sess.stage, n: sess.n, done: sess.done }, cur: cur, sol: sol, job: job && job.n, sand: sand, best: save.best, msg: msgT > 0 ? msg : "" }; };
  DS.start({ assets: {}, font: { rows: [], daku: "none" }, init: function (V) { ["m0", "lcd", "stage", "my", "mx", "dir"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); }, update: update, closed: persist,
    draw: function (g, V) { think(); [drawPlay, drawSand, drawRec][tab](V); K.tabs(TABS, tab, { bg: "#4c2408", on: "#fffaf0", on2: "#f4e4c4", off: "#a86030", off2: "#74380f", inkOn: INK, inkOff: "#fff0d0", line: "#3c1c04", z: 13 }); },
    tap: function (id) {
      var V = DS.V; if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "copy") { if (!on(V) || !cur) return say("面の とちゅうで 写せます"); sand = cur.slice(); undo = []; sel = -1; if (sol && sol.who === "sand") sol = null; if (job && job.who === "sand") job = null; tab = 1; } else if (id === "undo") { if (undo.length) { sand = undo.pop(); sel = -1; if (sol && sol.who === "sand") sol = null; if (job && job.who === "sand") job = null; } } else if (id === "reset") { if (undo.length) { sand = undo[0]; undo = []; sel = -1; if (sol && sol.who === "sand") sol = null; if (job && job.who === "sand") job = null; } }
      else if (id.indexOf("hint:") === 0) { var who = id.slice(5), b = who === "game" ? on(V) && cur : sand; if (!b) return say("面の とちゅうで つかえます"); if (job && job.who === who) { job = null; return; } if (sol && sol.who === who) { sol = null; return; } if (!left(b)) return say("もう できています"); start(b, who); } else if (id.indexOf("c:") === 0) { var c = +id.slice(2); sel = sand[c] && legalAny(sand, c) ? c : -1; if (sel < 0 && sand[c]) say("この山は いま おせません"); } else if (id.indexOf("p:") === 0) doPush(+id.slice(2)); else if (id === "pg0" || id === "pg1") { save.page = +id[2]; persist(); }
    }
  });
})();
