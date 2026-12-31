/* おさわがせ！ペンギンBOY 2画面目：氷の床の部屋．絵は VRAM と人物の表から，点とパネルは ゲームの部屋の表から
 *  へや   … 部屋の写し，パネルごとの「あと何こ」，あと 1 こで めくれるパネルと その点，近い点への矢印，敵の近さ
 *  きろく … いちばん先の部屋，最高の点，めくった数，部屋ごとの いちばん短い時間
 * 部屋の表 $C52E〜：点の数 N，点×N（縦，横，パネル a，パネル b．$80 は白い点，$FF は無し．消えると 0），パネルの数 P，はじめの数×P，2 バイト，パネル×P（形，左上の縦，横）．いまの「あと何こ」は $C68C〜（P，数×P） */
(function () {
  "use strict";
  var K = window.DK, TABS = ["へや", "きろく"], tab = +(DS.q.get("tab") || 0), INK = "#143050", W = 160, H = 124;
  var save = Object.assign({ far: 0, top: 0, open: 0, time: {} }, DS.load("penguinboy_ds", {})); function persist() { DS.save("penguinboy_ds", save); }
  var age = 0, art = null, asking = false, room = 0, sess = null, pic = null, reg = null, sig = "", pop = [], msg = "", msgT = 0;
  function word(a, o, s) { for (var i = 0; i < s.length; i++) if (a[o + i] !== s[i]) return false; return true; }
  var ROOM = [0x45, 0x43, 0x43, 0x41], SCORE = [0x46, 0x38, 0x43, 0x45, 0x3A];
  function intro(V) { return V.lcd & 8 && V.rm && word(V.rm, 0, ROOM) ? (V.rm[5] - 0x2C) * 10 + V.rm[6] - 0x2C : 0; }
  function on(V) { return V.lcd & 0x80 && V.lcd & 0x20 && V.hud && word(V.hud, 2, SCORE) && !(V.lcd & 8) && V.map[33] && V.dots[0] > 0 && V.dots[0] < 33 && V.cnt[0] > 0 && V.cnt[0] < 41; }
  function num(a, o, n) { var s = 0; for (var i = 0; i < n; i++) { var d = a[o + i] - 0x2C; if (d >= 0 && d < 10) s = s * 10 + d; } return s; }
  function parse(V) { var N = V.dots[0], P = V.cnt[0], D = [], L = [], i, o; for (i = 0; i < N; i++) { o = 1 + i * 4; var d = { y: V.dots[o], x: V.dots[o + 1], a: V.dots[o + 2] & 127, b: V.dots[o + 3], w: V.dots[o + 2] >> 7, gone: !V.dots[o] && !V.dots[o + 1] }; D.push(d); } o = 1 + N * 4 - (0xC578 - 0xC52E) + 1 + P + 2; for (i = 0; i < P; i++) { L.push({ left: V.cnt[1 + i], y: V.pan[o + i * 3 + 1], x: V.pan[o + i * 3 + 2] }); } return { D: D, L: L, ok: V.dots[1 + N * 4] === P }; }
  // 点の まんなか：横の線の上なら 絵は縦に 2 マス，縦の線の上なら 横に 2 マス
  function center(d) { return { x: d.x + (side(d) ? 8 : 4), y: d.y + (side(d) ? 4 : 8) }; }
  function side(d) { return !!sess && sess.v[d.y + "," + d.x]; }

  function read() {
    if (asking) return; asking = true; VR.many([[VR.VRAM, 0x2000], [VR.OAM, 160], [0xFF40, 12]], function (a) { asking = false; if (!a || !on(DS.V)) return; art = { v: a[0], oam: a[1], r: a[2], map: a[0].subarray(0x1800, 0x1C00) }; build(); });
  }
  function build() {
    var V = DS.V, v = art.v, r = art.r, T = [0xFFfffaf0, 0xFFf0d8a8, 0xFFb07840, 0xFF502010], pal = VR.shade(r[7], T), p = VR.pic(W, H), raw = new Uint8Array(W * H), x, y, i, j; if (r[7] === 0 || r[7] === 0xFF) return;
    for (y = 0; y < 16; y++) for (x = 0; x < 20; x++) { var t = art.map[y * 32 + x], o = (r[0] & 16 ? t : t < 128 ? t + 256 : t) * 16; VR.gb(p, v, o, pal, x * 8, y * 8); for (j = 0; j < 8; j++) { var Y = y * 8 + j; if (Y >= H) break; for (i = 0; i < 8; i++) { var c = (v[o + j * 2] >> 7 - i & 1) | (v[o + j * 2 + 1] >> 7 - i & 1) << 1; raw[Y * W + x * 8 + i] = r[7] >> c * 2 & 3; } } }
    var R = parse(V); if (!R.ok) return; if (sess) { sess.v = {}; R.D.forEach(function (d) { if (!d.gone) sess.v[d.y + "," + d.x] = dark(raw, d.x + 8, d.y + 4) > dark(raw, d.x + 4, d.y + 8); }); }
    // パネルの中：左上の内側から，黒い線で止まるまで
    var S = new Int8Array(W * H).fill(-1); R.L.forEach(function (q, k) { var st = [(q.y + 5) * W + q.x + 5], n = 0; if (q.y > 115 || q.x > 150) return; while (st.length && n < 12000) { var i = st.pop(); if (S[i] >= 0 || raw[i] === 3) continue; var X = i % W, Y = i / W | 0; if (X < 9 || X > 150 || Y < 9 || Y > 114) continue; S[i] = k; n++; st.push(i - 1, i + 1, i - W, i + W); } }); reg = { S: S, P: R.L.length };
    for (i = 0; i < W * H; i++) { var k = S[i]; if (k < 0 || raw[i] === 3) continue; var l = R.L[k].left, xx = i % W, yy = i / W | 0; if (l === 0) { if (raw[i] === 0) p.px[i] = 0xFF9ce8ff; } else if (raw[i] === 0) p.px[i] = l === 1 ? (xx + yy >> 2 & 1 ? 0xFF70e8ff : 0xFF90f0ff) : l === 2 ? 0xFFffeccc : 0xFFfff6ea; }
    for (i = 39; i >= 0; i--) { var oy = art.oam[i * 4] - 16, ox = art.oam[i * 4 + 1] - 8, tt = art.oam[i * 4 + 2], at = art.oam[i * 4 + 3]; if (oy < -7 || oy > 120 || ox < -7 || ox > 159) continue; VR.gb(p, v, tt * 16, VR.shade(r[at & 16 ? 9 : 8], tt > 0x4F ? [0xFFffffff, 0xFF8080ff, 0xFF4040e0, 0xFF200050] : [0xFFffffff, 0xFFffc878, 0xFFb06020, 0xFF401808]), ox, oy, at & 32, at & 64, true); } pic = p.done();
  }
  function dark(raw, x, y) { var n = 0; for (var j = -4; j < 4; j++) for (var i = -4; i < 4; i++) { var q = raw[(y + j) * W + x + i]; if (q) n += 1; } return n; }
  function me(V) { return { x: V.oam[1], y: V.oam[0] - 8 }; }      // 主人公は人物の表の はじめの 4 枚
  function foes(V) { var o = [], m = me(V); for (var i = 4; i < 40; i++) { var y = V.oam[i * 4] - 12, x = V.oam[i * 4 + 1] - 4; if (V.oam[i * 4] < 9 || V.oam[i * 4] > 140 || V.oam[i * 4 + 3] & 16) continue; if (V.oam[i * 4 + 2] < 0x50) continue; o.push({ x: x, y: y, d: Math.abs(x - m.x) + Math.abs(y - m.y) }); } return o; }
  function target(V, R) {      // いちばん少なくて めくれるパネルの，いちばん近い点
    var m = me(V), best = null; R.L.forEach(function (q, k) { if (!q.left) return; R.D.forEach(function (d) { if (d.gone || d.a !== k && d.b !== k) return; var c = center(d), s = q.left * 60 + Math.abs(c.x - m.x) + Math.abs(c.y - m.y); if (!best || s < best.s) best = { s: s, k: k, c: c, n: q.left }; }); }); return best;
  }
  function update(V, first) {
    age++; if (first) { sess = null; pic = null; } var r = intro(V); if (r) { room = r; if (r > save.far && r < 100) { save.far = r; persist(); } sess = null; pic = null; return; } if (!on(V)) { pic = null; return; }
    if (!sess || sess.P !== V.cnt[0] || sess.N !== V.dots[0]) sess = { P: V.cnt[0], N: V.dots[0], v: {}, t: Date.now(), last: null, done: false, whole: true }; if (age % 2 === 0) read();
    var L = V.cnt.slice(1, 1 + V.cnt[0]), now = 0, i; if (sess.last) for (i = 0; i < L.length; i++) if (!L[i] && sess.last[i]) { save.open++; now++; pop.push({ k: i, t: 22 }); DS.buzz(10); } sess.last = L; var s = num(V.hud, 33, 6); if (s > save.top) save.top = s;
    if (now && L.every(function (n) { return !n; }) && !sess.done) { sess.done = true; var sec = Math.round((Date.now() - sess.t) / 1000), b = save.time[room]; if (room && sec > 2) { if (!b || sec < b) { save.time[room] = sec; msg = "さいそく！ " + sec + "秒"; } else msg = "クリア！ " + sec + "秒"; msgT = 50; } persist(); }
  }

  // ---- 絵 ----
  function back() { K.put("bk", 0, 0, 320, 240, function (g, w, h) { g.fillStyle = K.grad(g, 0, 0, 0, h, ["#d8f4ff", "#98d4f0", "#68b0e0"]); g.fillRect(0, 0, w, h); var R = K.rnd(12), i; for (i = 0; i < 16; i++) { g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 0.8 + R(); g.beginPath(); var x = R() * w, y = R() * h; g.moveTo(x, y); g.lineTo(x + R() * 60 - 30, y + R() * 40); g.lineTo(x + R() * 80 - 20, y + 30 + R() * 40); g.stroke(); } for (i = 0; i < 50; i++) { g.fillStyle = "rgba(255,255,255," + (0.4 + R() * 0.6) + ")"; g.beginPath(); g.arc(R() * w, R() * h, 0.8 + R() * 2, 0, 7); g.fill(); } }); }
  function card(x, y, w, h, s) { K.card(x, y, w, h, { c: "#ffffff", c2: "#e0f2fc", line: "#3880b8", lw: 1.4, r: 8, key: "c" }); if (s) K.tag(s, x + 7, y - 5, { bg: "#2868a8", z: 9.5, r: 6, w: Math.min(w - 14, K.fitw(s, 9.5) + 13) }); }
  var X0 = 8, Y0 = 9, Z = 4 / 3;
  function drawPlay(V) {
    back(); var g = DS.g, live = on(V), i; K.rr(g, X0 - 4, Y0 - 4, W * Z + 8, H * Z + 8, 6); g.fillStyle = "#2868a8"; g.fill(); DS.rect(X0, Y0, W * Z, H * Z, "#f0faff"); var R = live ? parse(V) : null, tg = null;
    if (live && pic && R.ok) { g.imageSmoothingEnabled = false; g.drawImage(pic, X0, Y0, W * Z, H * Z); g.save(); g.beginPath(); g.rect(X0, Y0, W * Z, H * Z); g.clip();
      R.L.forEach(function (q, k) { var c = mid(k); if (!c || !q.left) return; K.txt(String(q.left), X0 + c.x * Z, Y0 + c.y * Z - 8, 15, q.left === 1 ? "#e02860" : "#2868a8", "center", "#ffffff", 3); }); tg = target(V, R); if (tg) { var x = X0 + tg.c.x * Z, y = Y0 + tg.c.y * Z, m = me(V); g.strokeStyle = "#e02860"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 8 + K.pulse(12) * 2.5, 0, 7); g.stroke(); g.setLineDash([3, 3]); g.lineDashOffset = -DS.tick; g.lineWidth = 1.2; g.beginPath(); g.moveTo(X0 + m.x * Z, Y0 + m.y * Z); g.lineTo(x, y); g.stroke(); g.setLineDash([]); g.lineDashOffset = 0; } pop = pop.filter(function (p) { p.t--; var c = mid(p.k); if (c) for (i = 0; i < 6; i++) K.star(X0 + c.x * Z + Math.cos(i) * (22 - p.t) * 1.6, Y0 + c.y * Z + Math.sin(i) * (22 - p.t) * 1.2, p.t / 3, "#ffc020"); return p.t > 0; }); g.restore(); }
    else K.fitx(intro(V) ? "ROOM " + intro(V) : "部屋で うつります", X0 + W * Z / 2, 84, intro(V) ? 26 : 14, "#2868a8", "center", 190, true);
    // 下
    card(4, 184, 222, 25, ""); var f = live ? foes(V) : [], near = f.reduce(function (a, b) { return b.d < a ? b.d : a; }, 999); K.fitx("敵まで", 12, 190, 11, "#2868a8", "left", 34, true); DS.rect(50, 192, 104, 9, "#c0dcec"); if (near < 900) DS.rect(50, 192, Math.round(104 * Math.max(0, 1 - near / 130)), 9, near < 28 ? DS.tick & 4 ? "#ff8080" : "#e02020" : near < 60 ? "#f0a020" : "#40a0e0"); K.fitx(near < 28 ? "あぶない！" : near < 900 ? f.length + "ひき" : "", 219, 190, 11, near < 28 ? "#d01818" : INK, "right", 60, true);
    // 右
    card(234, 13, 80, 46, room ? "ROOM " + room : "へや"); K.fitx(live ? "点 " + num(V.hud, 33, 6) : "―", 274, 24, 13, INK, "center", 72, true); K.fitx(live ? "のこり " + num(V.hud, 42, 2) : "", 274, 42, 10, "#5088b0", "center", 72, true);
    var op = live ? R.L.filter(function (q) { return !q.left; }).length : 0, one = live ? R.L.filter(function (q) { return q.left === 1; }).length : 0; card(234, 71, 80, 66, "パネル"); K.fitx(live ? op + " / " + R.L.length : "―", 274, 83, 19, INK, "center", 72, true); K.fitx(live ? "あと1こ：" + one + "まい" : "", 274, 107, 10, one ? "#d02058" : "#5088b0", "center", 72, true); if (live) { DS.rect(242, 124, 64, 6, "#c0dcec"); DS.rect(242, 124, 64 * op / R.L.length, 6, "#ffb820"); }
    card(234, 149, 80, 60, "つぎは"); if (tg) { K.fitx("あと " + tg.n + " こで", 274, 161, 12, INK, "center", 72, true); K.fitx("めくれる", 274, 176, 12, "#d02058", "center", 72, true); K.fitx("点の上で Bボタン", 274, 194, 8.5, "#5088b0", "center", 72, true); } else K.fitx(live ? "ぜんぶ めくれた！" : "―", 274, 174, 11, INK, "center", 72, true);
    if (msgT > 0) { msgT--; K.rr(g, 40, 70, 150, 34, 12); g.fillStyle = "#fff"; g.fill(); g.strokeStyle = "#ffb820"; g.lineWidth = 2.5; g.stroke(); K.fitx(msg, 115, 78, 16, "#d02058", "center", 140, true); }
  }
  var mids = { S: null, m: [] };
  function mid(k) { if (!reg) return null; if (mids.S !== reg.S) { mids = { S: reg.S, m: [] }; var a = []; for (var i = 0; i < W * H; i++) { var s = reg.S[i]; if (s < 0) continue; var q = a[s] || (a[s] = [0, 0, 0]); q[0] += i % W; q[1] += i / W | 0; q[2]++; } a.forEach(function (q, j) { mids.m[j] = { x: q[0] / q[2], y: q[1] / q[2] }; }); } return mids.m[k]; }
  function drawRec(V) {
    back(); var g = DS.g; card(8, 13, 120, 196, "ペンギンの がんばり"); [["いちばん先の部屋", save.far ? "ROOM " + save.far : "―"], ["さいこう点", save.top], ["めくった パネル", save.open + "まい"]].forEach(function (q, k) { K.fitx(q[0], 68, 32 + k * 58, 10.5, "#5088b0", "center", 108, true); K.fitx(String(q[1]), 68, 48 + k * 58, 20, INK, "center", 108, true); }); card(138, 13, 174, 196, "部屋ごとの さいそく（秒）"); for (var i = 0; i < 40; i++) { var x = 145 + i % 5 * 33, y = 25 + (i / 5 | 0) * 22.5, t = save.time[i + 1]; K.rr(g, x, y, 30, 20, 3); g.fillStyle = t ? "#ffe890" : "rgba(56,128,184,.12)"; g.fill(); K.fitx(String(i + 1), x + 3, y + 1.5, 7, "#5088b0", "left", 10, true); K.fitx(t ? String(t) : "", x + 28, y + 6, 11, INK, "right", 22, true); }
  }
  DS.dbg = function () { var V = DS.V, o = on(V), R = o ? parse(V) : null; return { on: o, room: room, L: R && R.L, ok: R && R.ok, tg: R && R.ok ? target(V, R) : null, me: o ? me(V) : null, foes: o ? foes(V) : null, save: save, v: sess && sess.v }; };
  DS.start({ assets: {}, font: { rows: [], daku: "none" }, init: function (V) { ["lcd", "wy"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); ["map", "hud", "dots", "cnt", "pan", "oam", "rm"].forEach(function (k) { if (!V[k]) V[k] = []; }); }, update: update, closed: persist,
    draw: function (g, V) { [drawPlay, drawRec][tab](V); K.tabs(TABS, tab, { bg: "#143050", on: "#ffffff", on2: "#d8f0fc", off: "#3880b8", off2: "#205888", inkOn: INK, inkOff: "#fff", line: "#0c2038", z: 13 }); }, tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); } });
})();
