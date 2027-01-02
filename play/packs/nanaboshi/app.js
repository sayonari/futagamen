/* 七つの星の楽団．GPL-3.0-or-later
 * 星1つが楽器1つ．うまく弾くと北斗七星が1つずつともり，その楽器が本物のゲームの音に加わる．星にさわると，入れたり抜いたりできる．
 * 画面の光と線は，すべて成績の値：
 *   星の輪＝次の星までの進み（あと何音か）　星座の7本の線＝曲の7つの区間．色がその区間の正確さ，線の上を進む光がいまの位置
 *   星の脈＝その楽器が本当に鳴った　足もとの柱＝押した鍵　飛ぶ光＝当たり（次の星を育てる）　空が暗くなる＝ミス　空の明るさ＝ともっている数
 *   数字は，得点・自己ベストの同じ所との差（と，その移り変わり）・コンボ・判定の数
 * ゲームへ書くのは，さわった星（tk_tog の1ビットを反転）と，曲えらびの頼みだけ．
 * 絵は始めに作っておき，弾いている間は貼るだけにする（グラデーションやぼかしは毎コマ作らない）． */
(function () {
  "use strict";
  var TAU = Math.PI * 2, NT = 128, CREAM = "#fbf2dc", GOLD = "#ffd479", DIM = "#93a0d4", NAVY = "#060818";
  var P = [[34, 126], [76, 82], [120, 62], [162, 92], [172, 146], [252, 150], [272, 86]], LINK = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]];      // 北斗七星．この順にともる
  var PN = ["ベース", "ハイハット", "バスドラム", "和音", "スネア", "きらきら", "こだま"], PC = ["#5fe08a", "#fff07a", "#ff6b81", "#54c8ff", "#ffb54a", "#ff8be0", "#a79cff"];
  var LX = [160, 32, 96, 224, 288], LC = ["#ff7ff2", "#55dcff", "#55dcff", "#ffb13d", "#ffb13d"], LY = 211;      // 足もとの灯：上画面の列と同じ並び（左 下 SELECT B A）
  var DN = ["やさしい", "ふつう", "むずかしい"], SP = ["ゆっくり", "ふつう", "はやい"], RK = ["S", "A", "B", "C", "D"], RC = ["#ffe27a", "#ff9ad2", "#8df0b0", "#9cc4ff", "#9aa3c7"];
  var g, S = 0, real = false, scene = -1, secT = 0, part = 0, earn = 0, tog = 0, pick = { s: 0, d: 0, v: 0, m: 0 }, best = {}, saved = "", quitT = -1e9;
  var lastSeq = -1, snd = null, pcnt = null, beat = -1, beatT = -1e9, pulse = [0, 0, 0, 0, 0, 0, 0], lamp = [0, 0, 0, 0, 0], fly = [], fx = [], dark = 0, shakeT = -1e9, flash = 0, fullT = -1e9, msg = null, feed = 0, tPrev = 0, old = null, trace = [], diffs = [], whole = false, secs = [], combo = 0, comboT = -1e9, hud = ["", ""], quality = 2, slow = 0, frames = 0, skip = 0, doneT = -1e9;
  var A = null;      // 作り置きの絵
  function now() { return performance.now(); }
  function V(k) { var v = DS.V[k]; return v === undefined ? 0 : v; }
  function ok() { var s = DS.V.sig; return !!s && s[0] === 78 && s[1] === 66 && s[2] === 83; }
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }
  function bits(m) { var n = 0; for (; m; m >>= 1) n += m & 1; return n; }
  function n3(o) { var a = DS.V.num; return a ? a[o] * 100 + a[o + 1] * 10 + a[o + 2] : 0; }
  function score() { var a = DS.V.num, s = 0; if (a) for (var i = 0; i < 6; i++) s = s * 10 + a[i]; return s; }
  function rng(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function rgba(h, a) { var v = parseInt(h.slice(1), 16); return "rgba(" + (v >> 16) + "," + (v >> 8 & 255) + "," + (v & 255) + "," + a + ")"; }

  // ---------- 描く道具（作り置き用．1 = 論理画素） ----------
  function paint(w, h, fn, solid) { var c = document.createElement("canvas"), k = g; c.width = Math.ceil(w * S); c.height = Math.ceil(h * S); g = c.getContext("2d", solid ? { alpha: false } : undefined); g.setTransform(S, 0, 0, S, 0, 0); fn(); g.getImageData(0, 0, 1, 1); g = k; return c; }      // 最後の1画素読みで，ここで描き切らせる（弾いている間に回さない）
  function C(x, y, r) { g.beginPath(); g.arc(x, y, r, 0, TAU); }
  function RR(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function fs(f, s, w) { if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = w || 1; g.lineJoin = g.lineCap = "round"; g.stroke(); } }
  function font(z) { return "800 " + z + "px 'Hiragino Maru Gothic ProN','Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif"; }
  function txt(s, x, y, z, c, al, o, mx) {
    s = DS.tr(s); g.font = font(z); g.textBaseline = "middle"; g.textAlign = al || "center"; var lim = mx || (al === "left" ? 316 - x : al === "right" ? x - 4 : 2 * Math.min(x, 320 - x) - 4);
    if (o) { g.lineJoin = "round"; g.lineWidth = z / 3.6; g.strokeStyle = o; g.strokeText(s, x, y, lim); } g.fillStyle = c; g.fillText(s, x, y, lim); g.textAlign = "left";
  }
  function starPath(x, y, r, rot, n, q) { n = n || 5; g.beginPath(); for (var i = 0; i < n * 2; i++) { var a = i * Math.PI / n - Math.PI / 2 + (rot || 0), z = i & 1 ? r * (q || 0.56) : r; g[i ? "lineTo" : "moveTo"](x + Math.cos(a) * z, y + Math.sin(a) * z); } g.closePath(); }
  function radial(x, y, r, stops) { var q = g.createRadialGradient(x, y, 0, x, y, r); stops.forEach(function (s) { q.addColorStop(s[0], s[1]); }); return q; }
  function icon(i, x, y, c, k) {      // 楽器の印（大きさ 約16）
    g.save(); g.translate(x, y); g.scale(k || 1, k || 1); var L = function (a, w) { g.beginPath(); a.forEach(function (p, n) { g[n ? "lineTo" : "moveTo"](p[0], p[1]); }); fs(null, c, w || 1.6); };
    if (i === 0) { g.beginPath(); g.arc(-1, -1.5, 4.4, Math.PI * 1.05, Math.PI * 2.2); g.quadraticCurveTo(3, 4, -5, 7); fs(null, c, 1.9); C(-4.2, -0.6, 1.7); fs(c); C(6.2, -3, 1.1); fs(c); C(6.2, 1, 1.1); fs(c); }
    else if (i === 1) { g.beginPath(); g.ellipse(0, -3.2, 7, 1.7, -0.12, 0, TAU); fs(c); g.beginPath(); g.ellipse(0, 0.3, 7, 1.7, 0.06, 0, TAU); fs(c); L([[0, -7], [0, 7]], 1.3); L([[-3.4, 7.4], [0, 4.4], [3.4, 7.4]], 1.3); }
    else if (i === 2) { C(0, 0, 6.4); fs(null, c, 2); C(0, 0, 2.6); fs(c); L([[-5, 5.4], [-7, 8]], 1.6); L([[5, 5.4], [7, 8]], 1.6); }
    else if (i === 3) { RR(-7, -5.5, 14, 11, 1.4); fs(null, c, 1.5); L([[-2.4, -5], [-2.4, 5]], 1); L([[2.4, -5], [2.4, 5]], 1); g.fillStyle = c; g.fillRect(-3.9, -5.5, 3, 6.4); g.fillRect(0.9, -5.5, 3, 6.4); }
    else if (i === 4) { g.beginPath(); g.ellipse(0, 0.5, 6.4, 2.3, 0, 0, TAU); fs(c); g.beginPath(); g.moveTo(-6.4, 1.4); g.lineTo(-6.4, 5); g.quadraticCurveTo(0, 8.6, 6.4, 5); g.lineTo(6.4, 1.4); fs(null, c, 1.5); L([[-7.6, -7], [0.6, -0.8]], 1.5); L([[7.6, -7], [-0.6, -0.8]], 1.5); }
    else if (i === 5) { starPath(-2, 1, 6.8, 0, 4, 0.3); fs(c); starPath(5, -4.6, 3.8, 0, 4, 0.3); fs(c); starPath(5.2, 5.2, 2.6, 0, 4, 0.3); fs(c); }
    else { C(-5.4, 0, 1.9); fs(c); [4.6, 8.2, 11.8].forEach(function (r, n) { g.beginPath(); g.arc(-5.4, 0, r, -0.8, 0.8); fs(null, c, 1.9 - n * 0.35); }); }
    g.restore();
  }
  function bodyStar(i, r, on, rot) {      // ふっくらした星．まん中に楽器
    var x = 30, y = 30; starPath(x, y + 1.6, r, rot); fs("rgba(3,5,22,.55)", "rgba(3,5,22,.55)", r * 0.42);
    if (on) { starPath(x, y, r, rot); fs(PC[i], "#fff", r * 0.46); starPath(x, y, r, rot); var q = radial(x, y - r * 0.3, r * 1.25, [[0, "#ffffff"], [0.42, rgba(PC[i], 1)], [1, rgba(PC[i], 1)]]); fs(q, q, r * 0.26); C(x, y + 0.6, r * 0.56); fs("rgba(255,255,255,.94)"); icon(i, x, y + 0.6, "#1a1c46", r / 20); }
    else { starPath(x, y, r, rot); fs("#1d2450", "#4a568f", r * 0.44); starPath(x, y, r, rot); fs("#1d2450", "#1d2450", r * 0.28); icon(i, x, y + 0.6, "#6d7ab4", r / 20); }
  }
  // ---------- 空（ともった数ごと）．数が増えるほど明るく，色が増える ----------
  var HZ = [[["#02030c", "#070a1e", "#0c1030"]], [["#03040f", "#0a0e2b", "#131a48"]], [["#040513", "#0d1236", "#1b2160"]], [["#050617", "#131644", "#2b2673"]], [["#07071d", "#1b1a55", "#40307f"]], [["#090823", "#271f68", "#5a388a"]], [["#0c0a2b", "#34257a", "#7a4494"]], [["#110d36", "#46298c", "#a5509a"]]].map(function (a) { return a[0]; });
  function sky(n) {
    var c = HZ[n], q = g.createLinearGradient(0, 0, 0, 215); q.addColorStop(0, c[0]); q.addColorStop(0.55, c[1]); q.addColorStop(1, c[2]); g.fillStyle = q; g.fillRect(0, 0, 320, 240); var r = rng(4711), i;
    if (n) { g.save(); g.translate(160, 92); g.rotate(-0.42); for (i = 0; i < 46; i++) { var mx = (r() - 0.5) * 430, my = (r() - 0.5) * 34, mr = 16 + r() * 34, a = (0.012 + n * 0.0095); C(mx, my, mr); fs(radial(mx, my, mr, [[0, "rgba(" + (i % 3 ? "150,170,255," : "255,150,220,") + a + ")"], [1, "rgba(120,120,255,0)"]])); } g.restore(); }      // 天の川
    for (i = 0; i < 90 + n * 34; i++) { var x = r() * 320, y = r() * 205, z = r(); g.fillStyle = "rgba(" + (z > 0.8 ? "255,226,180," : z > 0.6 ? "180,210,255," : "255,255,255,") + (0.16 + r() * (0.35 + n * 0.05)) + ")"; var d = z > 0.95 ? 1.5 : z > 0.7 ? 1 : 0.62; g.fillRect(x, y, d, d); }
    if (n > 3) for (i = 0; i < 3; i++) { g.beginPath(); g.moveTo(0, 190); for (x = 0; x <= 320; x += 8) g.lineTo(x, 150 - i * 13 + Math.sin(x / 47 + i * 1.7) * 13 + Math.sin(x / 19 + i) * 4); g.lineTo(320, 215); g.lineTo(0, 215); g.closePath(); q = g.createLinearGradient(0, 125 - i * 12, 0, 200); var ac = ["90,240,190,", "110,170,255,", "255,120,220,"][i]; q.addColorStop(0, "rgba(" + ac + "0)"); q.addColorStop(0.35, "rgba(" + ac + (n - 3) * 0.045 + ")"); q.addColorStop(1, "rgba(" + ac + "0)"); g.fillStyle = q; g.fill(); }
  }
  function ground(n) {      // 丘と，足もとの灯の台
    var q = g.createLinearGradient(0, 180, 0, 240); q.addColorStop(0, n > 5 ? "#3a2168" : n > 2 ? "#1b1a4a" : "#0d1130"); q.addColorStop(1, "#04050f"); g.beginPath(); g.moveTo(0, 204); g.quadraticCurveTo(50, 184, 110, 200); g.quadraticCurveTo(170, 214, 224, 196); g.quadraticCurveTo(280, 182, 320, 200); g.lineTo(320, 240); g.lineTo(0, 240); g.closePath(); fs(q);
    g.beginPath(); g.moveTo(0, 216); g.quadraticCurveTo(80, 204, 160, 212); g.quadraticCurveTo(240, 220, 320, 208); g.lineTo(320, 240); g.lineTo(0, 240); g.closePath(); fs("#05061380");
    for (var l = 0; l < 5; l++) { var x = LX[l]; g.beginPath(); g.ellipse(x, LY + 9, 23, 5.5, 0, 0, TAU); fs("#070818", rgba(LC[l], 0.45), 1); g.beginPath(); g.ellipse(x, LY + 8, 17, 3.6, 0, 0, TAU); fs(rgba(LC[l], 0.22)); }
  }
  function label(i, on) { put(A.lab[i][on ? 1 : 0], P[i][0] + [0, 0, 0, 26, 0, 0, 6][i], P[i][1] + [27, 27, 27, 22, 27, 27, 27][i]); }
  function accC(a) { return a >= 0.95 ? "#ffe27a" : a >= 0.85 ? "#8df0b0" : a >= 0.65 ? "#7fc0ff" : "#ff7d90"; }      // 正確さの色：金 緑 青 赤
  function acc(e) { return e && e[1] ? e[0] / e[1] : -1; }
  function link(i, q, c, w) { var a = P[LINK[i][0]], b = P[LINK[i][1]], x = a[0] + (b[0] - a[0]) * q, y = a[1] + (b[1] - a[1]) * q; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(x, y); fs(null, c, w); return [x, y]; }
  function links() { g.setLineDash([1, 5]); for (var i = 0; i < 7; i++) link(i, 1, "rgba(150,165,225,.5)", 1); g.setLineDash([]); }
  function put(img, x, y) { g.drawImage(img, x - img.width / S / 2, y - img.height / S / 2, img.width / S, img.height / S); }
  function still(m) { links(); for (var i = 0; i < 7; i++) { if (m >> i & 1) put(A.glow[i], P[i][0], P[i][1]); else put(A.dim[i], P[i][0], P[i][1]); label(i, m >> i & 1); } }
  function build() {      // 始めに作る小さな絵
    A = { S: S, sky: [], fin: [], scenes: [] }; A.glow = PC.map(function (c) { return paint(96, 96, function () { C(48, 48, 48); fs(radial(48, 48, 48, [[0, rgba(c, 0.75)], [0.3, rgba(c, 0.34)], [0.65, rgba(c, 0.1)], [1, rgba(c, 0)]])); }); });
    A.puls = PC.map(function (c) { return paint(72, 72, function () { C(36, 36, 36); fs(radial(36, 36, 36, [[0, rgba(c, 0.85)], [0.45, rgba(c, 0.5)], [0.75, rgba(c, 0.14)], [1, rgba(c, 0)]])); }); });
    A.lab = PN.map(function (n, i) { return [0, 1].map(function (on) { return paint(66, 14, function () { txt(PN[i], 33, 7, 9, on ? "#ffffff" : "#7f8bc0", "center", on ? "rgba(10,8,40,.85)" : "rgba(4,5,20,.8)", i === 2 ? 39 : 62); }); }); });
    A.dim = PC.map(function (c, i) { return paint(60, 60, function () { bodyStar(i, 13, 0, 0); }); });
    A.body = PC.map(function (c, i) { return [17, 18.5, 20, 22].map(function (r) { return [-0.13, 0, 0.13].map(function (a) { return paint(60, 60, function () { bodyStar(i, r, 1, a); }); }); }); });
    A.beam = LC.map(function (c) { return paint(64, 128, function () { var q = g.createLinearGradient(0, 128, 0, 0); q.addColorStop(0, rgba(c, 0.95)); q.addColorStop(0.35, rgba(c, 0.5)); q.addColorStop(1, rgba(c, 0)); g.beginPath(); g.moveTo(22, 128); g.lineTo(2, 0); g.lineTo(62, 0); g.lineTo(42, 128); g.closePath(); fs(q); q = g.createLinearGradient(0, 128, 0, 30); q.addColorStop(0, "rgba(255,255,255,.95)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.beginPath(); g.moveTo(27, 128); g.lineTo(22, 30); g.lineTo(42, 30); g.lineTo(37, 128); g.closePath(); fs(q); }); });
    A.orb = LC.concat(["#9aa3c7", "#ffffff", "#ffd479"]).map(function (c) { return [22, 16, 11, 7].map(function (r) { return paint(r * 2, r * 2, function () { C(r, r, r); fs(radial(r, r, r, [[0, "#ffffff"], [0.28, rgba(c, 0.95)], [0.6, rgba(c, 0.3)], [1, rgba(c, 0)]])); }); }); });
    // 火花：はじけて広がる6コマを，色ごとに1枚絵で（粒を1つずつ貼ると，遅い端末では回数が効く）
    A.burst = PC.concat(["#ffffff"]).map(function (c, ci) { return [0, 1, 2, 3, 4, 5].map(function (f) { return paint(62, 62, function () { var r = rng(91 + ci), q = (f + 0.6) / 6, e = 1 - (1 - q) * (1 - q); g.globalAlpha = Math.min(1, (1 - q) * 1.7); for (var i = 0; i < 13; i++) { var a = i / 13 * TAU + r() * 0.4, d = (11 + r() * 15) * e, z = (2.2 + r() * 2.8) * (1 - q * 0.6), x = 31 + Math.cos(a) * d, y = 31 + Math.sin(a) * d + 2 * q * q; starPath(x, y, z, 0, 4, 0.28); fs(i % 3 ? c : "#ffffff"); } }); }); });
    A.orbit = [0, 1, 2, 3, 4, 5, 6, 7].map(function (f) { return paint(74, 58, function () { for (var j = 0; j < 5; j++) { var o = (j + f / 8) * TAU / 5; starPath(37 + Math.cos(o) * 29, 29 + Math.sin(o) * 21, 6, 0, 4, 0.28); fs(j % 2 ? "#ffd9f6" : "#ffe9a8"); } }); });
    A.num = {}; [["b", 40, CREAM, 6], ["B", 46, GOLD, 7], ["s", 19, CREAM, 3], ["u", 15, "#7dffb0", 3], ["d", 15, "#ff9aa6", 3], ["m", 11, CREAM, 2], ["n", 12, GOLD, 3]].forEach(function (q) { var o = A.num[q[0]] = {}; g.font = font(q[1]); "0123456789+−,".split("").forEach(function (ch) { g.font = font(q[1]); var w = ch === "," ? q[1] * 0.3 : Math.max(g.measureText(ch).width, q[1] * 0.56); o[ch] = { w: w, im: ["#080723", 0].map(function (e) { return paint(w + 8, q[1] * 1.3, function () { txt(ch, w / 2 + 4, q[1] * 0.68, q[1], e || q[2], "center", e, 200); }); }) }; }); });
  }
  function skyOf(n) { return A.sky[n] || (A.sky[n] = paint(320, 240, function () { sky(n); ground(n); }, true)); }
  var FIN = 12;
  function finale(f) {      // 7つそろった空：光の筋が回る．12枚でちょうど1めぐり
    return A.fin[f] || (A.fin[f] = paint(320, 240, function () { g.drawImage(skyOf(7), 0, 0, 320, 240); var cx = 168, cy = 104; for (var i = 0; i < 14; i++) { var a = (i + f / FIN * 2) * TAU / 14; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, 250, a, a + TAU / 28); g.closePath(); fs(radial(cx, cy, 250, i & 1 ? [[0, "rgba(255,120,225,.34)"], [1, "rgba(255,120,220,.05)"]] : [[0, "rgba(255,214,120,.36)"], [1, "rgba(255,210,110,.06)"]])); } C(cx, cy, 90); fs(radial(cx, cy, 90, [[0, "rgba(255,255,255,.2)"], [1, "rgba(255,255,255,0)"]])); still(127); }, true));
  }
  function compose(m) {      // 空＋線＋ともった光＋名前．使った順に12枚まで取っておく
    for (var i = 0; i < A.scenes.length; i++) if (A.scenes[i].m === m) { var h = A.scenes.splice(i, 1)[0]; A.scenes.push(h); return h.c; }
    var old = A.scenes.length > 11 ? A.scenes.shift().c : null, c = old || paint(320, 240, function () {}, true), k = g; g = c.getContext("2d"); g.setTransform(S, 0, 0, S, 0, 0); g.globalAlpha = 1; g.drawImage(skyOf(bits(m)), 0, 0, 320, 240); still(m); g.getImageData(0, 0, 1, 1); g = k; A.scenes.push({ m: m, c: c }); return c;
  }
  // 作り置きの数字で書く．k=種類 a=揃え（0 左 0.5 中 1 右）
  function num(k, str, x, y, a) { var o = A.num[k], w = 0, i; for (i = 0; i < str.length; i++) w += o[str[i]].w; x -= w * (a || 0); for (var p = 0; p < 2; p++) { var z = x; for (i = 0; i < str.length; i++) { var e = o[str[i]]; g.drawImage(e.im[p], Math.round((z - 4) * S), Math.round(y * S - e.im[p].height / 2)); z += e.w; } } return w; }      // 縁を全部おいてから，字をおく
  function comma(v) { return String(Math.abs(v)).replace(/\B(?=(\d{3})+$)/g, ","); }
  function sign(v) { return (v < 0 ? "−" : "+") + comma(v); }
  function prepare() {      // 題名と曲えらびの間に，1回に1枚ずつ
    var i; for (i = 0; i < 8; i++) if (!A.sky[i]) { skyOf(i); return; } for (i = 0; i < 7; i++) { var m = (1 << i) - 1; if (!A.scenes.some(function (e) { return e.m === m; })) { compose(m); return; } } for (i = 0; i < FIN; i++) if (!A.fin[i]) { finale(i); return; }
  }

  // ---------- できごと ----------
  function spark(x, y, c, d) { fx.push({ k: 0, x: x, y: y, t: now(), d: d || 460, c: c }); if (fx.length > 26) fx.splice(0, fx.length - 26); }
  function ring(x, y, c, r0, r1, d, w, wait) { fx.push({ k: 1, x: x, y: y, c: c, r0: r0, r1: r1, t: now() + (wait || 0), d: d, w: w || 3 }); }
  function say(s, c, d) { msg = { s: s, c: c, t: now(), d: d || 900, img: null }; }
  function press(l) { lamp[l] = 1; }
  function judge(kind, l) {
    var t = now(), e = secs[Math.min(6, V("sect"))]; if (e) { e[1]++; e[0] += [0, 1, 0.75, 0.3, 0][kind]; } if (kind === 4) { dark = 1; shakeT = t; feed = Math.max(0, feed - 0.5); fx.push({ k: 2, x: LX[l], y: LY - 4, t: t, d: 620 }); var last = bits(earn) - 1; if (last >= 0) ring(P[last][0], P[last][1], "#ff6b7d", 24, 12, 300, 4); return; }
    var n = bits(earn), to = n < 7 ? P[n] : [214, 30]; fly.push({ x: LX[l], y: LY, to: to, n: n, c: l, t: t, d: kind === 1 ? 300 : 360, k: kind, b: (Math.random() - 0.5) * 70 }); if (fly.length > 14) fly.shift(); if (kind === 1) spark(LX[l], LY - 8, 7, 320);
  }
  function arrive(f) { if (f.n >= 7) { spark(f.to[0], f.to[1], f.c ? f.c > 2 ? 4 : 3 : 5, 420); } else { feed = Math.min(1, feed + (f.k === 1 ? 0.8 : 0.5)); ring(f.to[0], f.to[1], PC[f.n], 10, f.k === 1 ? 32 : 22, 300, 2.5); } }
  function light(i) { var p = P[i]; if (earn >> i & 1) flash = Math.max(flash, 0.5); pulse[i] = 1; ring(p[0], p[1], "#ffffff", 8, 120, 620, 7); ring(p[0], p[1], PC[i], 8, 80, 620, 5, 90); spark(p[0], p[1], i, 700); spark(p[0], p[1], 7, 520); say(PN[i] + "が 加わった！", PC[i], 1000); }
  function fade(i) { var p = P[i]; fx.push({ k: 3, x: p[0], y: p[1], t: now(), d: 900, i: i }); say(PN[i] + "が 抜けた", "#aab4de", 800); }
  function full() { var again = fullT > 0; fullT = now(); if (again) { P.forEach(function (p, i) { ring(p[0], p[1], PC[i], 10, 60, 600, 4, i * 50); }); return; } flash = 1; say("七つ星，そろった！", GOLD, 2200); P.forEach(function (p, i) { ring(p[0], p[1], PC[i], 10, 90, 800, 5, i * 70); spark(p[0], p[1], i, 800); }); }
  function step(a, b) { return (a - b) & 255; }
  function update(v, first) {
    if (!ok()) return; var s = V("scene"), t = now(), i, d;
    if (s !== scene || first) {
      if (s === 2) { fly = []; fx = []; msg = null; dark = flash = feed = 0; part = V("part"); earn = V("star"); pulse = [0, 0, 0, 0, 0, 0, 0]; lamp = [0, 0, 0, 0, 0]; fullT = -1e9; saved = ""; whole = V("f") < 140; if (whole) part = earn = 0; trace = []; diffs = []; secs = []; for (i = 0; i < 7; i++) secs.push([0, 0]); old = V("auto") ? null : best[bkey(V("song"), V("diff"))] || null; combo = 0; hud = ["", ""]; }
      if (s === 3) { doneT = t; part = V("star"); }
      scene = s; secT = t; lastSeq = V("seq"); snd = V("snd"); pcnt = V("pcnt"); beat = V("beat"); tog = V("tog");
    }
    if (s === 1 || first) pick = { s: V("song") < SONGS.length ? V("song") : 0, d: V("diff"), v: V("speed"), m: V("mode") };
    if (s === 2) {
      var np = V("part"), dif = np ^ part, k2; earn = V("star"); part = np;
      var SF = SONGS[V("song")] || SONGS[0], pre = V("f") < SF.f1 + 6;      // 前奏は全員で弾いている：ともる・抜ける の知らせは出さない
      if (!pre) { for (i = 0; i < 7; i++) if (dif >> i & 1) { if (np >> i & 1) light(i); else fade(i); } if (dif && np === 127) full(); } else if (dif && np === 127 && SF.f1 > 200) say("前奏", CREAM, 1500);
      var ns = V("snd"); if (ns && snd) for (i = 0; i < 5; i++) if (step(ns[i], snd[i])) press(i); snd = ns;
      var nc = V("pcnt"); if (nc && pcnt) for (i = 0; i < 7; i++) if (step(nc[i], pcnt[i]) && np >> i & 1) hitPart(i); pcnt = nc;
      if (V("beat") !== beat) { beat = V("beat"); beatT = t; }
      var c2 = n3(6); if (c2 !== combo) { if (c2 > combo) comboT = t; combo = c2; }
      var ti = Math.min(NT - 1, Math.floor(V("f") / Math.max(1, V("end")) * NT)); if (V("f") > 4 && V("f") < V("end") - 4) for (i = trace.length; i <= ti; i++) { trace[i] = score(); if (old) diffs[i] = trace[i] - old.tr[i]; }      // 曲を128に分け，同じ所の得点どうしを比べる
      var q = V("seq"), n = step(q, lastSeq), r = v.ring || []; for (i = Math.min(n, 8); i > 0; i--) { var o = ((q - i) & 7) * 2; judge(r[o] >> 4, r[o] & 15); } lastSeq = q;
    }
    if (s === 3 && !saved && !V("auto") && whole) {      // 自己ベストは，途中経過（128点）と区間ごとの正確さも残す
      saved = bkey(V("song"), V("diff")); for (i = trace.length; i < NT; i++) trace[i] = score(); trace[NT - 1] = score(); if (old) diffs = trace.map(function (q, j) { return q - old.tr[j]; });
      if (!old || score() > old.s) { best[saved] = { s: score(), r: rank(), st: bits(V("star")), tr: trace.slice(), sec: secs.map(function (e) { return Math.round(acc(e) * 1000) / 1000; }) }; DS.save("nb_best6", best); }
    }
  }
  function hitPart(i) {      // その楽器が，いま本当に鳴った
    var p = P[i], a = part === 127; pulse[i] = 1; if (i === 2) ring(p[0], p[1], PC[i], 16, a ? 96 : 66, 420, 5); else if (i === 4) { if (quality) spark(p[0], p[1], i, 380); }
    else if (i === 6) { ring(p[0], p[1], PC[i], 14, 48, 480, 2.5); } else if (i === 1 && quality) spark(p[0], p[1], i, 260);
  }
  function bkey(s, d) { return (SONGS[s] || SONGS[0]).id + ":" + d; }      // 曲の番号でなく曲の名札で覚える（並びを変えても残る）
  function loadBest() {      // 形の合う記録だけを使う．前の7鍵の版の記録（nb_best など）は別の名前なので，読まずにそのまま残す
    var b = DS.load("nb_best6", {}), o = {}; if (b && typeof b === "object") for (var k in b) { var e = b[k]; if (e && e.s >= 0 && e.r >= 0 && e.r < 5 && e.st >= 0 && e.st < 8 && Array.isArray(e.tr) && e.tr.length === NT && Array.isArray(e.sec) && e.sec.length === 7) o[k] = e; } return o;
  }
  function rank() { var u = V("notes") >> 2, p = V("pts"); return p >= u * 15 ? 0 : p >= u * 13 ? 1 : p >= u * 11 ? 2 : p >= u * 8 ? 3 : 4; }

  // ---------- 弾いている画面（作り置きの絵を貼るだけ） ----------
  function B(im, x, y, a) { if (a < 0.02) return; g.globalAlpha = a > 1 ? 1 : a; g.drawImage(im, Math.round(x * S - im.width / 2), Math.round(y * S - im.height / 2)); }
  function drawPlay() {
    var t = now(), dt = cl(t - tPrev, 0, 60) / 1000, i, p, bt = cl((t - beatT) / 375, 0, 1), k = 1 - bt, sh = t - shakeT < 220 ? Math.sin((t - shakeT) / 16) * 3.2 * (1 - (t - shakeT) / 220) : 0; tPrev = t;
    g.setTransform(1, 0, 0, 1, 0, 0); var all = part === 127, bgc;
    if (all && quality) bgc = finale(Math.floor(t / 85) % FIN); else bgc = compose(part);
    if (sh) { g.fillStyle = NAVY; g.fillRect(0, 0, 320 * S, 240 * S); } g.drawImage(bgc, Math.round(sh * S), 0);
    // 足もとの灯の柱
    for (i = 0; i < 5; i++) { var held = V("lanes") >> i & 1; lamp[i] = held ? Math.max(0.62, lamp[i] - dt * 2.4) : Math.max(0, lamp[i] - dt * 3.4); var a = lamp[i]; if (V("jam") && a < 0.3) a = 0.16 + 0.14 * k; if (a > 0.02) { B(A.beam[i], LX[i], LY + 6 - 64, a); B(A.orb[i][0], LX[i], LY + 7, a); } }
    // 星座の線＝曲の区間．色は正確さ，先の光がいまの位置
    g.setTransform(S, 0, 0, S, 0, 0); g.globalAlpha = 1; var sc = Math.min(7, V("sect")), SG = SONGS[V("song")] || SONGS[0], head = null; for (i = 0; i <= sc && i < 7; i++) { var ac = acc(secs[i]), f1 = i ? SG.sec[i - 1] : 150, q1 = i < sc ? 1 : cl((V("f") - f1) / (SG.sec[i] - f1), 0, 1), cc = ac < 0 ? "#dfe6ff" : accC(ac); link(i, q1, rgba(cc, 0.28), 7); head = link(i, q1, cc, 2.6); } g.setTransform(1, 0, 0, 1, 0, 0);
    if (head && sc < 7) { B(A.orb[6][1], head[0], head[1], 0.75 + 0.25 * k); }
    // 次にともる星：飛んできた光で育つ
    var nx = bits(earn); feed = Math.max(0, feed - dt * 1.6); if (nx < 7 && !(part >> nx & 1)) { p = P[nx]; var ge = SG.ge[V("diff")] || 1, gv = V("gauge") + V("gaugef") / 256, gr = cl((gv - nx * 9) / 9, 0, 1), left = Math.max(1, Math.ceil((nx * 9 + 9 - gv) / ge - 0.02)); B(A.puls[nx], p[0], p[1], 0.12 + gr * 0.5 + feed * 0.5); B(A.dim[nx], p[0], p[1], 1); g.globalAlpha = 0.95; g.beginPath(); g.arc(p[0] * S, p[1] * S, 20 * S, -Math.PI / 2, -Math.PI / 2 + TAU * gr); g.strokeStyle = PC[nx]; g.lineWidth = 3.4 * S; g.lineCap = "round"; g.stroke(); g.globalAlpha = 1; if (!A.left) A.left = {}; var lk = A.left[left] || (A.left[left] = paint(66, 15, function () { txt("あと " + left + " 音", 33, 7.5, 11, GOLD, "center", "rgba(10,8,40,.95)", 64); })); B(lk, p[0] + (nx === 4 ? -46 : nx === 5 ? 42 : 0), p[1] + (nx > 3 && nx < 6 ? 2 : -29), 1); }
    // ともった星：鳴るたびに，ふくらんで光る
    for (i = 0; i < 7; i++) {
      pulse[i] = Math.max(0, pulse[i] - dt * (i === 3 ? 1.2 : 4)); if (!(part >> i & 1)) continue; p = P[i]; var u = pulse[i], y = p[1], x = p[0]; if (i === 0) y -= Math.abs(Math.sin(u * Math.PI)) * 7;
      if (u > 0.1) B(A.puls[i], x, y, u); var sway = Math.sin(t / 375 * Math.PI / 2 + i); B(A.body[i][Math.min(3, Math.floor(u * 2.4 + (all ? k * 1.4 : 0)))][sway < -0.4 ? 0 : sway > 0.4 ? 2 : 1], x, y, 1);
      if (i === 5 && quality) B(A.orbit[Math.floor(t / 66) % 8], x, y, 0.5 + u * 0.5);
    }
    // 弾いた音が飛んでいく
    fly = fly.filter(function (f) { var q = (t - f.t) / f.d; if (q >= 1) { arrive(f); return false; } for (var j = 3; j >= 0; j--) { var z = q - j * 0.08; if (z < 0) continue; z = z * (2 - z); var w = 1 - z, mx = (f.x + f.to[0]) / 2 + f.b, my = Math.min(f.y, f.to[1]) + 20; B(A.orb[f.c][Math.min(3, j + (f.k === 1 ? 0 : 1))], w * w * f.x + 2 * w * z * mx + z * z * f.to[0], w * w * f.y + 2 * w * z * my + z * z * f.to[1], 1 - j * 0.2); } return true; });
    fx = fx.filter(function (f) { return t - f.t < f.d; }); fx.forEach(function (f) {
      var q = (t - f.t) / f.d; if (q < 0) return;
      if (f.k === 0) B(A.burst[f.c][Math.min(5, Math.floor(q * 6))], f.x, f.y, 1);
      else if (f.k === 1) { g.globalAlpha = (1 - q) * 0.9; g.beginPath(); g.arc(f.x * S, f.y * S, (f.r0 + (f.r1 - f.r0) * (1 - (1 - q) * (1 - q))) * S, 0, TAU); g.strokeStyle = f.c; g.lineWidth = Math.max(1, f.w * (1 - q) * S); g.stroke(); }
      else if (f.k === 2) { B(A.orb[5][0], f.x - 9 * q, f.y + 10 * q, 0.9 * (1 - q)); B(A.orb[5][1], f.x + 12 * q, f.y + 14 * q, 0.8 * (1 - q)); }
      else B(A.dim[f.i], f.x + 10 * q, f.y + 90 * q * q, 1 - q);
    });
    if (dark > 0) { g.globalAlpha = dark * 0.62; g.fillStyle = "#140413"; g.fillRect(0, 0, 320 * S, 240 * S); dark = Math.max(0, dark - dt * 2.6); }      // ミス：空が一瞬暗くなる
    if (flash > 0) { g.globalAlpha = flash * 0.8; g.fillStyle = "#fff8e0"; g.fillRect(0, 0, 320 * S, 240 * S); flash = Math.max(0, flash - dt * 3.4); }
    g.globalAlpha = 1;
    drawHud(t); g.globalAlpha = 1;
    // ことば（短く）
    var f0 = V("f"); if (!msg && f0 < 130 && f0 > 4) say(V("auto") ? "おてほんの演奏" : "星にさわると，楽器が入る・抜ける", CREAM, 1900); if (V("jam") && !msg && !jamSaid) { say("じゆうに弾こう！", GOLD, 1600); jamSaid = 1; } if (!V("jam")) jamSaid = 0;
    if (msg) { var mt = t - msg.t; if (mt > msg.d) msg = null; else { if (!msg.img) { var ms = msg; ms.img = paint(300, 34, function () { txt(ms.s, 150, 17, 17, ms.c, "center", "rgba(8,6,34,.9)", 290); }); } B(msg.img, 160, 193 - 8 * Math.max(0, 1 - mt / 120), Math.min(1, (msg.d - mt) / 200)); } }
    g.globalAlpha = 1; g.setTransform(S, 0, 0, S, 0, 0);
    for (i = 0; i < 7; i++) DS.hit("star:" + i, P[i][0] - 28, P[i][1] - 27, 56, 58);
    var qz = t - quitT < 2500; if (qz) { RR(250, 4, 64, 18, 6); fs("#8c2430", "#ffb9c0", 1); txt("やめる？", 282, 13.5, 9, "#fff"); } else { g.globalAlpha = 0.55; txt("×", 311, 9, 10, "#cfd8ff"); g.globalAlpha = 1; } DS.hit("quit", qz ? 250 : 292, 0, 70, 24);
  }
  var jamSaid = 0;
  // 成績の数字．左上：得点と自己ベストとの差，右上：コンボ，下の端：判定の数．変わったときだけ1枚絵に書き直す
  function panel(i, w, h, key, fn) { var q = A.pan || (A.pan = []); if (!q[i]) q[i] = paint(w, h, function () {}); if (hud[i] !== key) { hud[i] = key; var k = g, c = q[i]; g = c.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, c.width, c.height); fn(); g = k; } return q[i]; }
  function trend(x, y, w, h, a, upto) {      // 差の移り変わり：まん中の線が自己ベスト．上なら勝っている
    var m = 400, i; a.forEach(function (v) { m = Math.max(m, Math.abs(v)); }); var Y = function (v) { return y + h / 2 - v / m * h / 2; }, X = function (i) { return x + i / (NT - 1) * w; }; g.beginPath(); g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); fs(null, "rgba(200,212,255,.55)", 0.8); if (a.length < 2) return;
    for (var s = 0; s < 2; s++) { g.save(); g.beginPath(); g.rect(x, s ? y + h / 2 : y - 2, w, h / 2 + 2); g.clip(); g.beginPath(); g.moveTo(X(0), y + h / 2); a.forEach(function (v, i) { g.lineTo(X(i), Y(v)); }); g.lineTo(X(a.length - 1), y + h / 2); g.closePath(); fs(s ? "rgba(255,125,144,.45)" : "rgba(125,255,176,.42)"); g.beginPath(); a.forEach(function (v, i) { g[i ? "lineTo" : "moveTo"](X(i), Y(v)); }); fs(null, s ? "#ff9aa6" : "#7dffb0", 1.5); g.restore(); }
    i = a.length - 1; if (upto) { C(X(i), Y(a[i]), 2.2); fs("#fff"); }
  }
  function drawHud(t) {
    var sv = score(), dv = diffs.length ? diffs[diffs.length - 1] : 0, c = [n3(12), n3(15), n3(18), n3(21)], tot = c[0] + c[1] + c[2] + c[3];
    var a = panel(0, 112, 58, sv + ":" + diffs.length, function () {
      num("s", comma(sv), 6, 12); if (old) { num(dv < 0 ? "d" : "u", sign(dv), 6, 31); g.setTransform(S, 0, 0, S, 0, 0); trend(7, 41, 84, 15, diffs, 1); } else { g.setTransform(S, 0, 0, S, 0, 0); txt(V("auto") ? "おてほん" : "はじめての記録", 7, 30, 9, "#b9c4f2", "left", "#080723", 90); }
    }); g.globalAlpha = 1; g.drawImage(a, 0, 0);
    if (combo > 1) { var pop = t - comboT < 90, w = num(pop ? "B" : combo >= 50 ? "B" : "b", String(combo), 214, 27, 0.5); if (!A.cmb) A.cmb = paint(80, 14, function () { txt("コンボ", 40, 7, 9, "#dfe6ff", "center", "#080723"); }); B(A.cmb, 214, 54, 1); }
    var b = panel(1, 320, 15, c.join(), function () { g.setTransform(S, 0, 0, S, 0, 0); g.fillStyle = "rgba(4,5,22,.86)"; g.fillRect(0, 0, 320, 15); var x = 0, cl4 = ["#ffe27a", "#8df0b0", "#9cc4ff", "#ff7d90"]; for (var i = 0; i < 4; i++) { var ww = tot ? 320 * c[i] / tot : 0; g.fillStyle = cl4[i]; g.fillRect(x, 0, ww, 3); x += ww; txt(["SHINE", "GOOD", "OK", "MISS"][i], 10 + i * 80, 9.6, 8.5, cl4[i], "left", 0, 34); } g.setTransform(1, 0, 0, 1, 0, 0); for (i = 0; i < 4; i++) num("m", String(c[i]), 74 + i * 80, 9.6, 1); });
    g.drawImage(b, 0, Math.round(225 * S));
  }

  // ---------- 題名・曲えらび・結果 ----------
  function button(id, x, y, w, h, s, on, z) { RR(x, y + 1.5, w, h, Math.min(9, h / 2)); fs("rgba(2,3,16,.6)"); RR(x, y, w, h, Math.min(9, h / 2)); fs(on ? GOLD : "#232b63", on ? "#fff6d8" : "#5b68ad", 1.1); txt(s, x + w / 2, y + h / 2 + 0.6, z || 10, on ? "#2b1805" : "#dfe6ff", "center", 0, w - 8); if (id) DS.hit(id, x, y - 2, w, h + 4); }
  function small(m, x, y, k, c) { var q = function (i) { return [x + (P[i][0] - 160) * k, y + (P[i][1] - 105) * k]; }; g.beginPath(); LINK.forEach(function (e) { var a = q(e[0]), b = q(e[1]); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); }); fs(null, "rgba(190,205,255,.45)", 0.8); for (var i = 0; i < 7; i++) { var p = q(i), on = m >> i & 1; starPath(p[0], p[1], on ? c : c * 0.7, 0); fs(on ? PC[i] : "#2a3264", on ? "#fff" : "#56629f", on ? 1 : 0.7); } }
  function big(m, t) { g.drawImage(skyOf(bits(m)), 0, 0, 320, 240); links(m); for (var i = 0; i < 7; i++) { var on = m >> i & 1, p = P[i]; if (on) { put(A.glow[i], p[0], p[1]); put(A.body[i][1][Math.sin(t / 400 + i) > 0 ? 2 : 0], p[0], p[1]); } else put(A.dim[i], p[0], p[1]); label(i, on); } }
  function drawTitle(t) {
    var n = Math.min(7, Math.floor((t - secT) / 420) % 11); big((1 << n) - 1, t); txt("七つの星の楽団", 160, 22, 19, CREAM, "center", "#0a0828"); RR(88, 183, 144, 27, 13); fs("rgba(8,8,36,.88)", GOLD, 1.4); txt("さわって はじめる", 160, 197, 12.5, "#fff3c9", "center", 0, 130); DS.hit("start", 0, 0, 320, 240);
  }
  function drawSelect(t) {
    var s = SONGS[pick.s], b = best[bkey(pick.s, pick.d)], many = SONGS.length > 1; g.drawImage(skyOf(4), 0, 0, 320, 240);
    RR(many ? 35 : 14, 8, many ? 250 : 292, 92, 12); fs("rgba(12,14,52,.82)", "#6b78c4", 1.2); var x = many ? 86 : 78; small(b ? (1 << b.st) - 1 : 0, x, 45, many ? 0.32 : 0.4, many ? 6 : 7); if (b) { txt(RK[b.r], x - 44, 86, 19, RC[b.r], "center", "#0a0828"); txt("自己ベスト", x + 12, 77, 7.5, DIM, "center", 0, 84); txt(comma(b.s), x + 12, 89, 13, GOLD, "center", 0, 84); } else txt("まだ弾いていない", x, 86, 8.5, DIM, "center", 0, 104);
    var tx = many ? 210 : 222, tw = many ? 142 : 158; txt(DS.lang === "ja" ? s.j : s.e, tx, 33, 16, CREAM, "center", "#0a0828", tw); if (s.by) txt(s.by + "の曲の編曲", tx, 50, 8.5, DIM, "center", 0, tw); var lx0 = tx - (many ? 20 : 0); txt("むずかしさ", lx0 - 30, 67, 9, DIM, "center", 0, 52); for (var i = 0; i < 9; i++) { starPath(lx0 + 6 + i * 9.2, 67, 4.2, 0); fs(i < s.lv[pick.d] ? GOLD : "#2a3264"); } if (b) bars(tx - tw / 2, 77, tw, 15, b.sec, null, s.nm, 0); else txt("うまく弾くと星がともり，楽器が増える", tx, 88, 8.5, "#c9d3ff", "center", 0, tw);
    if (many) { button("prev", 4, 30, 27, 50, "◀", 0, 13); button("next", 289, 30, 27, 50, "▶", 0, 13); for (i = 0; i < SONGS.length; i++) { C(160 + (i - (SONGS.length - 1) / 2) * 9, 107, i === pick.s ? 2.7 : 1.7); fs(i === pick.s ? GOLD : "#56629f"); } }
    for (i = 0; i < 3; i++) button("diff:" + i, 14 + i * 99, 112, 94, 30, DN[i], pick.d === i, 13);
    txt("速さ", 16, 162, 10, DIM, "left", 0, 34); for (i = 0; i < 3; i++) button("spd:" + i, 52 + i * 52, 151, 48, 22, SP[i], pick.v === i, 9.5); button("auto", 212, 151, 94, 22, pick.m ? "おてほんを見る" : "自分で弾く", pick.m, 9.5);
    var z = 0.5 + 0.5 * Math.sin(t / 300); RR(60 - z, 184 - z, 200 + z * 2, 42 + z * 2, 20); fs(null, "rgba(255,226,140," + (0.35 + z * 0.4) + ")", 3); button("go", 60, 184, 200, 42, "はじめる", 1, 20);
  }
  function bars(x, y, w, h, a, o, nm, lab) {      // 7つの区間の正確さ．白い線は自己ベスト
    for (var i = 0; i < 7; i++) { var bw = w / 7 - 3, bx = x + i * w / 7 + 1.5, v = a[i], r = v < 0 ? 0 : v; g.fillStyle = "rgba(120,135,200,.22)"; g.fillRect(bx, y, bw, h); if (v >= 0) { g.fillStyle = accC(v); g.fillRect(bx, y + h * (1 - r), bw, Math.max(1, h * r)); } if (o && o[i] >= 0) { g.fillStyle = "#fff"; g.fillRect(bx - 1, y + h * (1 - o[i]) - 0.6, bw + 2, 1.3); } if (lab) { txt(nm[i], bx + bw / 2, y + h + 6.5, 7, "#c3cdf5", "center", 0, bw + 1); txt(v < 0 ? "－" : Math.round(v * 100) + "", bx + bw / 2, y + h - 6, 9, r > 0.25 ? "#141233" : CREAM, "center"); } }
  }
  function drawResult(t) {
    var n = bits(V("star")), k = rank(), s = SONGS[V("song")] || SONGS[0], c = [n3(12), n3(15), n3(18), n3(21)], i, lb = ["SHINE", "GOOD", "OK", "MISS"], lc = ["#ffe27a", "#8df0b0", "#9cc4ff", "#ff7d90"], auto = V("auto"), dv = old ? score() - old.s : 0, gr = cl((t - doneT) / 900, 0, 1); gr = gr * (2 - gr);
    g.drawImage(skyOf(Math.min(n, 5)), 0, 0, 320, 240); g.fillStyle = "rgba(6,7,30,.5)"; g.fillRect(0, 0, 320, 240);
    txt(DS.lang === "ja" ? s.j : s.e, 10, 12, 12, CREAM, "left", "#0a0828", 190); txt(DN[V("diff")], 310, 12, 10, DIM, "right", 0, 90);
    txt(auto ? "－" : RK[k], 32, 48, 44, RC[k], "center", "#0a0828"); txt(comma(score()), 62, 36, 21, CREAM, "left", "#0a0828", 92); if (old && !auto) txt(sign(dv), 62, 56, 14, dv < 0 ? "#ff9aa6" : "#7dffb0", "left", "#0a0828", 92); else txt(auto ? "おてほん" : "はじめての記録", 62, 56, 9.5, "#b9c4f2", "left", 0, 92);
    txt(dv > 0 && old ? "自己ベスト更新！" : n >= 4 ? "できた！" : "もうすこし", 62, 72, 10, dv > 0 && old ? GOLD : n >= 4 ? "#8df0b0" : "#ffb37a", "left", 0, 92); for (i = 0; i < 7; i++) { starPath(20 + i * 19, 90, 6.4, 0); fs(i < n ? PC[i] : "#232a58", i < n ? "#fff" : "#4d5990", 1); }
    RR(154, 24, 158, 78, 9); fs("rgba(10,11,44,.86)", "#56629f", 1); txt("区間ごとの正確さ", 162, 33, 8.5, "#c9d3ff", "left", 0, 100); if (old) { g.fillStyle = "#fff"; g.fillRect(266, 32.4, 8, 1.3); txt("ベスト", 277, 33, 7, DIM, "left", 0, 32); } bars(158, 42, 150, 46, secs.map(function (e) { var a = acc(e); return a < 0 ? a : a * gr; }), old && old.sec, s.nm, 1);
    RR(8, 107, 304, 48, 9); fs("rgba(10,11,44,.86)", "#56629f", 1); txt(old ? "自己ベストとの差の移り変わり" : "得点の移り変わり（次からは，自己ベストとの差）", 16, 115.5, 8.5, "#c9d3ff", "left", 0, 220);
    var N = Math.max(2, Math.round(NT * gr)); if (old) trend(16, 122, 288, 29, diffs.slice(0, N)); else if (trace.length) { var mx = Math.max(1, trace[trace.length - 1]); g.beginPath(); g.moveTo(16, 151); trace.slice(0, N).forEach(function (v, i) { g.lineTo(16 + i / (NT - 1) * 288, 151 - v / mx * 27); }); g.lineTo(16 + (N - 1) / (NT - 1) * 288, 151); g.closePath(); fs("rgba(255,212,121,.35)"); g.beginPath(); trace.slice(0, N).forEach(function (v, i) { g[i ? "lineTo" : "moveTo"](16 + i / (NT - 1) * 288, 151 - v / mx * 27); }); fs(null, GOLD, 1.5); }
    for (i = 0; i < 6; i++) { var gx = 16 + s.sec[i] / s.end * 288; g.fillStyle = "rgba(180,195,255,.28)"; g.fillRect(gx, 121, 0.7, 31); }
    for (i = 0; i < 4; i++) { txt(lb[i], [10, 76, 138, 184][i], 167, 9, lc[i], "left", 0, 32); txt(String(c[i]), [66, 128, 174, 236][i], 167, 12, CREAM, "right"); } txt("最大コンボ", 246, 167, 8, DIM, "left", 0, 42); txt(String(n3(9)), 312, 167, 12, CREAM, "right");
    button("again", 14, 184, 142, 42, "もう一度", 0, 15); button("back", 164, 184, 142, 42, "曲をえらぶ", 1, 15);
  }
  function draw(q) {
    g = q; S = g.getTransform().a; if (!A || A.S !== S) build(); var t = now(); if (!ok()) { g.drawImage(skyOf(2), 0, 0, 320, 240); txt("ゲームにつないでいます", 160, 110, 13, CREAM, "center", "#0a0828"); return; }
    if (scene !== 2) prepare(); if (scene === 2) drawPlay(); else if (scene === 1) drawSelect(t); else if (scene === 3) drawResult(t); else drawTitle(t);
    if (t - secT < 260) { g.globalAlpha = 1 - (t - secT) / 260; g.fillStyle = NAVY; g.fillRect(0, 0, 320, 240); g.globalAlpha = 1; }
  }
  // ---------- さわる ----------
  function order(a) { DS.writes([[AT.tk_song, pick.s], [AT.tk_diff, pick.d], [AT.tk_speed, pick.v], [AT.tk_adj, V("adj")], [AT.tk_mode, pick.m], [AT.tk_act, a]]); }
  function same() { pick = { s: V("song"), d: V("diff"), v: V("speed"), m: V("mode") }; }
  function tap(id, x, y) {
    if (!ok()) return; if (!id) return; var a = id.split(":"), n = +a[1], L = SONGS.length;
    if (a[0] === "star" && scene === 2) { tog ^= 1 << n; DS.writes([[AT.tk_tog, tog]]); pulse[n] = 1; ring(P[n][0], P[n][1], "#ffffff", 16, 44, 260, 4); DS.buzz(12); }
    else if (id === "quit" && scene === 2) { if (now() - quitT < 2500) { quitT = -1e9; DS.writes([[AT.tk_act, 3]]); } else quitT = now(); }
    else if (id === "start") { same(); order(1); } else if (id === "prev" || id === "next") { pick.s = (pick.s + (id === "next" ? 1 : L - 1)) % L; DS.V.song = pick.s; order(1); }
    else if (a[0] === "diff") { pick.d = n; DS.V.diff = n; order(1); } else if (a[0] === "spd") { pick.v = n; DS.V.speed = n; order(1); } else if (id === "auto") { pick.m = pick.m ? 0 : 1; DS.V.mode = pick.m; order(1); }
    else if (id === "go") order(2); else if (id === "again") { same(); order(2); } else if (id === "back") { same(); order(1); }
  }
  // 遅い端末では，描く間隔の実測を見て飾りを減らし，それでも遅ければ1コマおきにする
  var prev = 0; function loop(t) { if (scene === 2) { var d = t - prev; if (d < 200) { frames++; slow += d; } if (frames >= 90) { if (slow / frames > (quality ? 20 : 24) && quality > -1) quality--; frames = slow = 0; } if (quality >= 0 || (skip = !skip)) DS.redraw(); } prev = t; requestAnimationFrame(loop); }
  DS.start({ w: 320, h: 240, init: function () { real = !DS.q.get("mock") && !DS.q.get("script") && !DS.q.get("data"); best = loadBest(); if (real && window.requestAnimationFrame) requestAnimationFrame(loop); }, update: update, draw: draw, tap: tap });
  DS.dbg = function () { return { scene: scene, part: part, earn: earn, tog: tog, quality: quality, fly: fly.length, fx: fx.length, pick: pick, lang: DS.lang, baked: A ? A.fin.filter(Boolean).length : 0 }; };
  DS.bench = function () { return { bake: function () { for (var i = 0; i < 32; i++) prepare(); }, force: function (m) { part = earn = m; } }; };
})();
