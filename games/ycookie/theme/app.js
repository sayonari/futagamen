/* ヨッシーのクッキー 2画面目：お菓子屋さんの天板．クッキーの絵は，遊んでいるゲームの VRAM から写す
 *  あそぶ … 盤面の写しと，あと少しでそろう行・列．ひらめき（押した時だけ）．パズルでは「ひとつ もどす」と「さいしょから」
 *  パズル … 100 面のクリアの印と，クリアの時に出たパスワードの控え
 *  きろく … 得点の最高，消したクッキーの数など
 * 種類：1 ハート 2 花 3 みどり 4 いちまつ 5 わっか 6 ヨッシーのクッキー（ゲームの中では 15．何にでもなる） */
(function () {
  "use strict";
  var K = window.DK, Y = window.YC, ANS = window.YC_ANS, TABS = ["あそぶ", "パズル", "きろく"], tab = +(DS.q.get("tab") || 0), INK = "#5a3018", RGB = ["", "#e83048", "#f8b030", "#48b848", "#6a4028", "#d89858", "#58b848"], S = 22, X = 16, Y0 = 16;
  var save = Object.assign({ best: 0, round: -1, stage: -1, baked: [0, 0, 0, 0, 0], one: 0, plays: 0, undo: 0, hint: 0, done: {}, pw: {} }, DS.load("ycookie_ds", {}));
  function persist() { DS.save("ycookie_ds", save); }
  var msg = "", msgT = 0, art = null, tiles = {}, asking = false, age = 0, dirty = 0, hint = null, hist = {}, base = null, key = "", calm = 0, lastB = "", ses = null, clr = null, help = false, page = 0, sel = null, flash = 0;
  function say(s) { msg = s; msgT = 40; }

  // ---- 盤面 ----  全部で 8×8．来る途中の行と列も，出始めた時から入っている
  function mode(V) { return V.live !== 1 || V.demo ? 0 : V.scene === 7 ? 1 : V.scene === 11 ? 2 : V.scene === 3 ? 3 : 0; }
  function at(V, i) { var v = V.blk[i]; return v === 15 ? 6 : v; }
  function board(V) { var b = V.blk; if (!b || b.length < 104 || !mode(V) || mode(V) === 3) return null; var w = b[0x64], h = b[0x66], tw = b[0x60], th = b[0x62], g = [], x, y; if (w > 8 || h > 8 || tw > 8 || th > 8 || !w || !h) return null; for (y = 0; y < h; y++) for (x = 0; x < w; x++) { var v = at(V, y * 8 + x); if (v < 1 || v > 6) return null; g.push(v); } return [w, h, g]; }
  function str(b) { return b[0] + ":" + b[2].join(""); }
  function still(V) { return V.idle === 1 && !V.over && calm > 2; }
  function moves(s) { return (s.match(/[rc]\d[+-]/g) || []).map(function (m) { return [m[0], +m[1], m[2] === "+" ? 1 : -1]; }); }
  function stageName(r, s) { return (r + 1) + "-" + (s + 1); }

  // ---- ひらめき ----
  function think(V) {
    var m = mode(V), b = board(V); if (hint) { hint = null; return; } if (!b || m === 3) return say("ゲーム中に おしてね"); if (V.idle !== 1 || V.over) return say("クッキーが 止まってから おしてね");
    if (m === 1) { var p = Y.plan(b); if (!p) return say("つぎの クッキーを まとう"); hint = { path: p.path, line: p.line, all: true }; save.hint++; dirty = 8; return; }
    if (!V.rest) return say("手数が のこっていません"); var ans = ANS[V.round] && ANS[V.round][V.stage], q = null, now = str(b), i;
    if (ans && base && base.key === key) { var c = base.b, a = moves(ans); for (i = 0; i < a.length && c[0]; i++) { if (str(c) === now && a.length - i <= V.rest) { q = a.slice(i); break; } c = Y.shift(c, a[i][0], a[i][1], a[i][2]); if (Y.lines(c)) c = Y.clear(c)[0]; } }
    if (!q) q = Y.solve(b, V.rest, 1.2); if (!q) return say(Object.keys(hist).length > 1 ? "見つかりません．もどすと 手が あるかも" : "この面は 答えが 見つかっていません");
    hint = { path: q }; help = true; save.hint++; dirty = 8;
  }
  // ---- ひとつ もどす ----  盤面と，列・行の数と位置（$0300〜$0367），使った手数を，前の形に書きもどす
  function undo(V, all) {
    if (mode(V) !== 2) return say("パズルの時に つかえます"); if (!board(V) || !still(V)) return say(V.rest ? "クッキーが 止まってから おしてね" : "手数が なくなると もどせません"); var ks = Object.keys(hist).map(Number).filter(function (k) { return k < V.cnt; }).sort(function (a, b) { return a - b; }); if (!ks.length) return say("もどす手が ありません");
    var k = all ? ks[0] : ks[ks.length - 1], h = hist[k], L = []; for (var i = 0; i < 0x68; i++) if (h.blk[i] !== V.blk[i]) L.push([0x7E0300 + i, h.blk[i]]); L.push([0x7E093B, h.left], [0x7E093D, h.ten], [0x7E0984, k]); DS.writes(L); V.blk = h.blk.slice(); V.cnt = k; V.left = h.left; V.ten = h.ten; V.rest = h.left + h.ten * 10; Object.keys(hist).forEach(function (z) { if (+z > k) delete hist[z]; }); hint = null; help = true; calm = 0; flash = 8; save.undo++; dirty = 8; DS.buzz(15); say(all ? "さいしょの 形に もどしました" : "ひとつ もどしました");
  }

  // ---- 値が届くたび ----
  function readArt() { if (asking) return; asking = true; VR.many([[VR.VRAM + 0xC000, 0x800], [VR.PAL, 512], [VR.REG, 0x50]], function (a) { asking = false; var V = DS.V; if (!a || (a[2][0] & 143) !== 15 || !board(V) || V.idle !== 1) return; art = { v: a[0], pal: VR.rgb(a[1]).slice(128) }; tiles = {}; }); }
  function endGame() { if (ses) { ses = null; persist(); } }
  function sums(V) { return [0, 1, 2, 3, 4].map(function (i) { return V.sum[i * 4] | V.sum[i * 4 + 1] << 8; }); }
  function update(V, first) {
    age++; V.rest = V.left % 10 + V.ten % 10 * 10; if (first) { ses = null; hist = {}; base = null; hint = null; } if (dirty && --dirty === 0) persist(); var m = mode(V), b = board(V); if (!m) { endGame(); hint = null; hist = {}; base = null; clr = null; return; }
    if (b && (!art && age % 5 === 0 || age % 60 === 0)) readArt(); var k = m + ":" + V.round + ":" + V.stage; if (clr && (V.round !== clr.r || V.stage !== clr.s)) { if (clr.r < 9 || clr.s < 9) save.pw[stageName(clr.r, clr.s)] = V.pass.slice(0, 7);      // 10-10 のあとは，おわりの場面でパスワードは出ない
      clr = null; dirty = 4; } if (k !== key) { key = k; hist = {}; base = null; hint = null; help = false; }
    var now = b ? str(b) : ""; if (now !== lastB) { calm = 0; if (hint) { if (hint.all && b) { var n = Y.shift.apply(null, [hint.b || (hint.b = lastBoard)].concat(hint.path[0])); if (str(n) === now && hint.path.length > 1) { hint.path.shift(); hint.b = b; } else hint = null; } else hint = null; } lastB = now; } else calm++; if (b) lastBoard = b;
    if (m === 2) {
      if (b && still(V) && !Y.lines(b)) { if (V.cnt === 0) { if (!base || base.key !== key || str(base.b) !== now) { base = { key: key, b: b }; hist = {}; help = false; } } hist[V.cnt] = { blk: V.blk.slice(), left: V.left, ten: V.ten }; }
      if (!b && V.blk[0x66] === 0 && Object.keys(hist).length && V.idle !== 1 && !clr) { var id = stageName(V.round, V.stage); clr = { r: V.round, s: V.stage }; save.done[id] = help ? save.done[id] || 1 : 2; dirty = 4; say(help ? "やきあがり！" : "じぶんの力で やきあがり！"); hist = {}; hint = null; }
    } else if (m === 1) {
      var sc = (V.score[0] | V.score[1] << 8 | V.score[2] << 16) * 10, t = sums(V); if (!ses || sc < ses.sc) { ses = { sc: sc, t: t }; save.plays++; dirty = 10; } t.forEach(function (v, i) { var d = v - ses.t[i]; if (d > 0 && d < 200) { save.baked[i] += d; dirty = 10; } }); ses.t = t; ses.sc = sc; if (sc > save.best) { save.best = sc; dirty = 10; } if (V.round > save.round || V.round === save.round && V.stage > save.stage) { save.round = V.round; save.stage = V.stage; dirty = 10; }
    }
  }
  var lastBoard = null;

  // ---- 絵 ----
  var TILE = [0, 12, 10, 8, 14, 32, 34];
  function cookie(v, x, y, s, a) {
    var g = DS.g, t = tiles[v]; if (t === undefined && art) { var p = VR.pic(16, 16), n = TILE[v]; [n, n + 1, n + 16, n + 17].forEach(function (q, i) { VR.sfc(p, art.v, 0, q | 6 << 10, 4, art.pal, (i & 1) * 8, (i >> 1) * 8); }); t = tiles[v] = p.px.some(function (z) { return z; }) ? p.done() : null; }
    if (a !== undefined) g.globalAlpha *= a; g.imageSmoothingEnabled = false; if (t) g.drawImage(t, x, y, s, s); else { g.fillStyle = "#e8b060"; g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.45, 0, 6.3); g.fill(); g.fillStyle = RGB[v]; g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.27, 0, 6.3); g.fill(); } g.globalAlpha = 1;
  }
  function back() { K.put("bk", 0, 0, 320, 240, function (g, w, h) { var i, R = K.rnd(8); g.fillStyle = "#fff8e8"; g.fillRect(0, 0, w, h); g.fillStyle = "rgba(96,184,88,.28)"; for (i = 0; i < w; i += 20) g.fillRect(i, 0, 10, h); for (i = 0; i < h; i += 20) g.fillRect(0, i, w, 10); g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 0.6; for (i = 0; i < w; i += 10) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); } for (i = 0; i < 160; i++) { g.fillStyle = ["#e8c080", "#d8a060", "#fff"][i % 3]; g.globalAlpha = 0.5; g.beginPath(); g.arc(R() * w, R() * h, 0.5 + R(), 0, 6.3); g.fill(); } g.globalAlpha = 1; }); }
  function board2(x, y, w, h, s, c) { K.card(x, y, w, h, { c: "#fffdf4", c2: "#ffeecb", line: c || "#c07838", lw: 2, r: 8, key: "b" }); if (s) { var g = DS.g, z = Math.min(w - 12, K.fitw(s, 10) + 14); K.rr(g, x + 6, y - 6, z, 14, 5); g.fillStyle = c || "#c07838"; g.fill(); g.strokeStyle = "#fffdf4"; g.lineWidth = 1; g.stroke(); K.fitx(s, x + 6 + z / 2, y - 4.2, 10, "#fff", "center", z - 8, true); } }
  function tray() { K.put("tray", 4, 4, 200, 204, function (g, w, h) { K.rr(g, 1, 1, w - 2, h - 2, 14); g.fillStyle = K.grad(g, 0, 0, w, h, ["#b8bcc4", "#80848e", "#a8acb4", "#686c76"]); g.fill(); g.strokeStyle = "#484c56"; g.lineWidth = 1.5; g.stroke(); K.rr(g, 7, 7, w - 14, h - 14, 9); g.fillStyle = "#42342e"; g.fill(); g.fillStyle = "#6a5040"; for (var y = 0; y < 8; y++) for (var x = 0; x < 8; x++) { if ((x + y) & 1) { g.globalAlpha = 0.35; g.fillRect(12 + x * S, 12 + y * S, S, S); } } g.globalAlpha = 1; }); }
  function px(x) { return X + x * S; } function py(y) { return Y0 + (7 - y) * S; }
  function arrow(q, i, d, w, h) {      // 動かす行・列をふちどり，矢印を大きく出す
    var g = DS.g, p = K.pulse(12), x = q === "r" ? px(0) : px(i), y = q === "r" ? py(i) : py(h - 1), W = q === "r" ? w * S : S, H = q === "r" ? S : h * S; g.fillStyle = "rgba(255,240,96," + (0.18 + 0.2 * p) + ")"; g.fillRect(x, y, W, H); g.strokeStyle = "#fff"; g.lineWidth = 3.6; K.rr(g, x, y, W, H, 5); g.stroke(); g.strokeStyle = "#f04020"; g.lineWidth = 2; g.stroke();
    var cx = x + W / 2, cy = y + H / 2, r = 13 + p * 2, a = q === "r" ? d > 0 ? 0 : Math.PI : d > 0 ? -Math.PI / 2 : Math.PI / 2; g.save(); g.translate(cx, cy); g.rotate(a); g.beginPath(); [[-r, -4.5], [1, -4.5], [1, -11], [r + 4, 0], [1, 11], [1, 4.5], [-r, 4.5]].forEach(function (z, k) { g[k ? "lineTo" : "moveTo"](z[0], z[1]); }); g.closePath(); g.lineJoin = "round"; g.strokeStyle = "#fff"; g.lineWidth = 4; g.stroke(); g.fillStyle = "#f04020"; g.fill(); g.restore();
  }
  function lack(b, q, i) { var n = q === "r" ? b[0] : b[1], c = [0, 0, 0, 0, 0, 0, 0], t = 1; if (n < 2) return null; for (var j = 0; j < n; j++) c[b[2][q === "r" ? i * b[0] + j : j * b[0] + i]]++; for (j = 2; j < 6; j++) if (c[j] > c[t]) t = j; return { n: n - c[t] - c[6], t: t }; }
  function sign(m, c) { return m[0] === "r" ? "下から" + (m[1] + 1) + "だんめを " + (m[2] > 0 ? "右へ" : "左へ") : "左から" + (m[1] + 1) + "れつめを " + (m[2] > 0 ? "上へ" : "下へ"); }

  // ---- 1．あそぶ ----
  function drawPlay(V) {
    back(); tray(); var g = DS.g, m = mode(V), b = board(V), x, y;
    if (b) {
      var B = V.blk, tw = m === 1 ? Math.max(b[0], B[0x60]) : b[0], th = m === 1 ? Math.max(b[1], B[0x62]) : b[1]; for (y = 0; y < th; y++) for (x = 0; x < tw; x++) { var v = at(V, y * 8 + x), come = x >= b[0] || y >= b[1]; if (v > 0 && v < 7) { if (come) { DS.rect(px(x) + 1, py(y) + 1, S - 2, S - 2, "rgba(255,200,96,.25)"); } cookie(v, px(x) + 1, py(y) + 1, S - 2, come ? 0.45 : 1); } }
      if (m === 1 && (tw > b[0] || th > b[1])) { g.setLineDash([3, 2]); g.strokeStyle = "#ffd070"; g.lineWidth = 1.3; if (th > b[1]) g.strokeRect(px(0) + 1, py(th - 1) + 1, tw * S - 2, S - 2); if (tw > b[0]) g.strokeRect(px(tw - 1) + 1, py(th - 1) + 1, S - 2, th * S - 2); g.setLineDash([]); }
      ["r", "c"].forEach(function (q) { for (var i = 0; i < (q === "r" ? b[1] : b[0]); i++) { var z = lack(b, q, i); if (!z || z.n > 2 || z.n < 1) continue; var bx = q === "r" ? 199 : px(i) + S / 2, by = q === "r" ? py(i) + S / 2 : 199; g.beginPath(); g.arc(bx, by, 6.6, 0, 6.3); g.fillStyle = z.n === 1 ? RGB[z.t] : "#fffdf4"; g.fill(); g.strokeStyle = z.n === 1 ? "#fff" : RGB[z.t]; g.lineWidth = 1.4; g.stroke(); K.fitx(String(z.n), bx, by - 5, 10, z.n === 1 ? "#fff" : INK, "center", 12, true); } });
      var cx = V.cx >> 4, cy = V.cy >> 4; if (cx < b[0] && cy < b[1] && !V.over) { g.strokeStyle = "#fff"; g.lineWidth = 2; K.rr(g, px(cx) + 0.5, py(cy) + 0.5, S - 1, S - 1, 5); g.stroke(); }
      if (hint && hint.path.length) { var a = hint.path[0]; if (hint.line) { g.strokeStyle = "#60ff80"; g.lineWidth = 2; if (hint.line[0] === "r") K.rr(g, px(0) + 1, py(hint.line[1]) + 1, b[0] * S - 2, S - 2, 5); else K.rr(g, px(hint.line[1]) + 1, py(b[1] - 1) + 1, S - 2, b[1] * S - 2, 5); g.stroke(); } arrow(a[0], a[1], a[2], b[0], b[1]); }
      if (flash > 0) { flash--; g.fillStyle = "rgba(255,255,255," + flash / 14 + ")"; g.fillRect(X, Y0, 176, 176); }
      if (V.over === 5 || m === 2 && !V.rest && V.idle === 2 && calm > 40) { K.rr(g, 26, 82, 156, 40, 9); g.fillStyle = "rgba(60,30,16,.86)"; g.fill(); K.fitx(m === 2 ? "おしい！ もういちど！" : "おつかれさま！", 104, 94, 14, "#ffe8a0", "center", 146, true); }
    } else { for (x = 0; x < 5; x++) cookie(x + 1, X + 22 + x * 27, Y0 + 62 + Math.sin(DS.tick / 7 + x) * 5, 24); K.fitx(clr ? "やきあがり！" : m === 3 ? "VS は うえの画面で どうぞ" : m ? "じゅんび中" : "お店は じゅんび中", X + 88, Y0 + 104, 14, "#ffe8c0", "center", 168, true); if (!m) K.fitx("ゲームが はじまると ならびます", X + 88, Y0 + 124, 10, "#d8b890", "center", 168, true); }
    // 右の札
    if (m === 2) { board2(212, 14, 100, 34, "パズル", "#48a048"); K.fitx(stageName(V.round, V.stage), 262, 22, 20, INK, "center", 90, true); board2(212, 62, 100, 40, "のこりの 手数", "#e07020"); K.fitx(String(V.rest), 262, 70, 27, V.rest > 1 ? INK : "#d83018", "center", 90, true); }
    else { board2(212, 14, 100, 34, m === 1 ? "ラウンド" : "メニュー", "#48a048"); K.fitx(m === 1 ? stageName(V.round, V.stage) : "—", 262, 22, 20, INK, "center", 90, true); board2(212, 62, 100, 40, "スコア", "#e07020"); K.fitx(m === 1 && ses ? String(ses.sc) : "0", 262, 69, 18, INK, "center", 90, true); K.fitx("さいこう " + save.best, 262, 89, 9, "#906040", "center", 90, true); }
    K.btn("think", 212, 110, 100, 34, hint ? "とじる" : "ひらめき", !!hint, { c: "#ffd850", c2: "#f0a020", on: "#fffdf4", on2: "#ffe8a0", ink: INK, inkOn: INK, line: "#8a4a18", z: 15 });
    if (m === 2) { K.btn("undo", 212, 149, 100, 28, "ひとつ もどす", false, { c: "#78c868", c2: "#489840", ink: "#fff", line: "#286020", z: 13 }); K.btn("reset", 212, 182, 100, 24, "さいしょから", false, { c: "#c89868", c2: "#986038", ink: "#fff", line: "#603818", z: 12 }); }
    else { board2(212, 158, 100, 48, "あつめた かず", "#a05828"); var t = m === 1 ? sums(V) : [0, 0, 0, 0, 0]; t.forEach(function (n, i) { var qx = 217 + i % 3 * 31 + (i > 2 ? 15 : 0), qy = 167 + (i / 3 | 0) * 19; cookie(i + 1, qx, qy, 14); K.fitx(String(n), qx + 15, qy + 2, 10, INK, "left", 16, true); }); }
    var line = msgT > 0 ? msg : hint ? sign(hint.path[0]) + (hint.all ? "（あと" + hint.path.length + "手）" : "") : ""; var hi = b ? Math.max(b[1], m === 1 ? V.blk[0x62] : 0) : 0, ty = hi < 7 ? 10 : 182; if (line && (hi < 7 || msgT > 0)) {      // 盤面が高い時は，矢印だけにして文を出さない
       K.rr(g, 8, ty, 194, 25, 9); g.fillStyle = "#fffdf4"; g.fill(); g.strokeStyle = "#e07020"; g.lineWidth = 2; g.stroke(); K.fitx(line, 105, ty + 6.5, 12, "#b03810", "center", 184, true); }
  }
  // ---- 2．パズル ----
  var CH = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";      // 文字の番号：0〜25 英字，26 ！，27 ？，28 ．，29 ＿，30〜39 数字
  function word(p) { return p.map(function (c) { return c < 26 ? CH[c] : c === 26 ? "!" : c === 29 ? "_" : c === 27 ? "?" : c === 28 ? "." : c > 29 && c < 40 ? String(c - 30) : "□"; }).join(""); }
  function drawPuz(V) {
    back(); var g = DS.g, n = 0, own = 0, cur = mode(V) === 2 ? stageName(V.round, V.stage) : ""; board2(8, 12, 206, 196, "クッキー 100まい", "#48a048"); for (var r = 0; r < 10; r++) { K.fitx(String(r + 1), 21, 25 + r * 18, 10, "#906040", "center", 14, true); for (var s = 0; s < 10; s++) { var id = stageName(r, s), d = save.done[id], x = 31 + s * 18, y = 22 + r * 18; if (d) n++; if (d === 2) own++; g.beginPath(); g.arc(x + 8, y + 8, 7.4, 0, 6.3); g.fillStyle = d ? "#fff4c8" : "rgba(160,104,56,.16)"; g.fill(); if (d) cookie(s % 5 + 1, x + 0.5, y + 0.5, 15); if (d === 2) K.star(x + 14, y + 3, 4, "#ffb800"); if (id === cur || id === sel) { g.strokeStyle = id === sel ? "#e03818" : "#38a0e8"; g.lineWidth = 2; K.rr(g, x - 0.5, y - 0.5, 17, 17, 5); g.stroke(); } DS.hit("pz:" + id, x - 1, y - 1, 18, 18); } }
    board2(222, 14, 90, 54, "やけた まい数", "#e07020"); K.fitx(n + "/100", 267, 25, 19, INK, "center", 80, true); K.star(236, 56, 5, "#ffb800"); K.fitx("じぶんの力 " + own, 246, 50, 10, INK, "left", 62, true);
    board2(222, 84, 90, 76, "パスワード帳", "#a05828"); if (sel) { K.fitx(sel, 267, 94, 15, INK, "center", 80, true); var p = save.pw[sel]; K.fitx(p ? word(p) : "———", 267, 116, 17, "#c03818", "center", 82, true); K.fitx(p ? "クリアの時に 出たもの" : "まだ ありません", 267, 142, 9, "#906040", "center", 82, true); } else { K.fitx("クッキーに さわると", 267, 106, 10, INK, "center", 82, true); K.fitx("パスワードが 見られます", 267, 122, 10, INK, "center", 82, true); }
    board2(222, 176, 90, 32, "ひとつ もどす", "#48a048"); K.fitx(save.undo + "回", 267, 185, 15, INK, "center", 80, true);
  }
  // ---- 3．きろく ----
  function drawRec() {
    back(); var g = DS.g; board2(10, 16, 146, 54, "さいこう スコア", "#e07020"); K.fitx(String(save.best), 83, 31, 27, "#c03818", "center", 134, true); board2(166, 16, 146, 54, "いちばん すすんだ面", "#48a048"); K.fitx(save.round < 0 ? "—" : stageName(save.round, save.stage), 239, 31, 27, INK, "center", 134, true);
    var all = save.baked.reduce(function (a, b) { return a + b; }, 0), mx = Math.max.apply(null, save.baked.concat([10])); board2(10, 88, 210, 120, "これまでに そろえた クッキー", "#a05828"); save.baked.forEach(function (n, i) { var y = 98 + i * 21; cookie(i + 1, 18, y, 18); K.rr(g, 42, y + 4, 122, 10, 5); g.fillStyle = "rgba(160,104,56,.18)"; g.fill(); if (n) { K.rr(g, 42, y + 4, Math.max(8, 122 * n / mx), 10, 5); g.fillStyle = RGB[i + 1]; g.fill(); } K.fitx(String(n), 212, y + 2, 13, INK, "right", 44, true); });
    board2(230, 88, 82, 34, "ぜんぶで", "#a05828"); K.fitx(all + "まい", 271, 97, 15, INK, "center", 74, true); board2(230, 131, 82, 34, "あそんだ", "#48a048"); K.fitx(save.plays + "回", 271, 140, 15, INK, "center", 74, true); board2(230, 174, 82, 34, "ひらめき", "#e0a020"); K.fitx(save.hint + "回", 271, 183, 15, INK, "center", 74, true);
  }
  DS.dbg = function () { var V = DS.V, b = board(V); return { m: mode(V), b: b, hint: hint, hist: Object.keys(hist), left: V.rest, idle: V.idle, over: V.over, art: !!art, clr: clr, save: save, msg: msg, base: !!base }; };
  DS.start({
    assets: {}, font: { rows: [], daku: "none" }, init: function (V) { "scene demo live round stage cx cy over idle ic ir left ten cnt".split(" ").forEach(function (k) { if (!(k in V)) V[k] = 0; }); [["blk", 104], ["score", 3], ["sum", 20], ["pass", 7]].forEach(function (q) { if (!V[q[0]]) { V[q[0]] = []; for (var i = 0; i < q[1]; i++) V[q[0]].push(0); } }); }, update: update, closed: persist,
    draw: function (g, V) { if (msgT > 0) msgT--; [drawPlay, drawPuz, drawRec][tab](V); K.tabs(TABS, tab, { bg: "#7a4420", on: "#fffdf4", on2: "#ffe8b8", off: "#c88848", off2: "#a06430", inkOn: INK, inkOff: "#fff", line: "#fff0d0", z: 13 }); },
    tap: function (id) { var V = DS.V; if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id.indexOf("pz:") === 0) sel = sel === id.slice(3) ? null : id.slice(3); else if (id === "think") think(V); else if (id === "undo") undo(V); else if (id === "reset") undo(V, true); }
  });
})();
