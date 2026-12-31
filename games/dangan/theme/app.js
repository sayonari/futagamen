/* 弾丸GB（DANGAN GB）：自機のまわりを大きく見せる弾のレンズ，つぎの安全な場所，かすり，面ごとの記録，面えらび
 *  弾の表（60 発）：$D000 横の小数，$D100 横（$FF はいない），$D200 縦の小数，$D300 縦．画面の点に直すには 横 +16，縦 +7 */
(function () {
  "use strict";
  var K = window.DK, TABS = ["レンズ", "記録", "したく"], tab = +(DS.q.get("tab") || 0), INK = "#d8f0ff", DIM = "#6890b8", CY = "#48e0ff", RED = "#ff4068", YE = "#ffe050", GR = "#50f0a0";
  var NAME = ["SHOOTER", "BOMBER", "CRUSHER", "LASER", "SEEKER", "ULTIMA"], save = Object.assign({ best: {}, seen: {}, hi: 0 }, DS.load("dangan_ds", {})), dirty = 0; function persist() { dirty = 20; }
  var msg = "", msgT = 0, B = [], prev = null, near = 99, goal = null, goalT = 0, G = null, spark = [], seq = 0, at = 0, guide = DS.load("dangan_guide", true); function say(s) { msg = s; msgT = 45; }
  function play(V) { return V.sc === 0 && V.sd === 16 && V.lc === 157 && V.st >= 1 && V.st <= 6 && V.t0 >= 112 && V.t0 < 122; }
  function forms(st) { return st === 6 ? 5 : 3; }      // ボスの段階．$FFA1 が 1，3，5…で 1，2，3…段階め，偶数は変わり目
  function menu(V) { return V.sd === 2 && V.lc === 241; }
  function dig(v) { return v >= 112 && v < 122 ? v - 112 : 0; } function time(V) { return dig(V.t2) * 100 + dig(V.t1) * 10 + dig(V.t0); } function score(V) { return ["s0", "s1", "s2", "s3", "s4", "s5", "s6"].reduce(function (a, k) { return a * 10 + dig(V[k]); }, 0); }
  var lastMe = [80, 108]; function me(V) { if (V.sy > 20 && V.sy < 150 && V.sx > 8) lastMe = [V.sx - 4, V.sy - 12]; return lastMe; }      // 自機のまん中（画面の点）

  function update(V, first) {
    if (play(V)) {
      if (!G || G.st !== V.st || time(V) > G.t + 1) { G = { st: V.st, t: time(V), gr: 0, on: DS.tick, li: dig(V.li), miss: 0, help: false, hp: V.hp, sh: V.sh, ht: V.ht }; prev = null; B = []; }
      if (!save.seen[V.st]) { save.seen[V.st] = 1; persist(); } var l = dig(V.li); if (l < G.li) { G.miss++; prev = null; DS.buzz(40); } G.li = l; G.t = time(V); G.hp = V.hp; G.ph = V.ph; G.sh = V.sh; G.ht = V.ht; G.last = DS.tick; var s = score(V); if (s > save.hi) { save.hi = s; persist(); }
      DS.read(0xD000, 0x340, bullets);
    } else if (G && !G.end) {      // 面を抜けた：ボスの段階が さいごまで進んでいる
      if (G.ph >= forms(G.st) * 2) { G.end = true; var o = save.best[G.st]; if (!G.help && (!o || G.t > o.t)) { save.best[G.st] = { t: G.t, m: G.miss, g: G.gr, a: G.sh ? Math.min(100, Math.round(G.ht / G.sh * 100)) : 0 }; say("STAGE " + G.st + "　最速！"); persist(); } } else if (V.sc !== 0 || V.sd !== 16) G = null;
    }
  }
  function bullets(b) {
    if (!b || !G) return; var V = DS.V, m = me(V), o = [], i, now = []; near = 99; seq++;
    for (i = 0; i < 60; i++) { var x = b[0x100 + i], y = b[0x300 + i]; now[i] = null; if (x === 255 || y > 120 || y < 2) continue; var q = [x + 16 + b[i] / 256, y + 7 + b[0x200 + i] / 256]; now[i] = q; var p = prev && prev[i], vx = 0, vy = 0; if (p) { vx = q[0] - p[0]; vy = q[1] - p[1]; if (Math.abs(vx) + Math.abs(vy) > 16) p = null; } var u = p ? { x: q[0], y: q[1], vx: vx, vy: vy, i: i, g: p[2] } : { x: q[0], y: q[1], vx: 0, vy: 0, i: i, g: false };
      var d = Math.hypot(u.x - m[0], u.y - m[1]); if (d < near) near = d; if (d < 7 && !u.g) { u.g = true; G.gr++; spark.push({ x: u.x, y: u.y, t: 0 }); } q[2] = u.g; var md = 99, mt = 9; for (var t = 1; t <= 9; t++) { var e = Math.hypot(u.x + u.vx * t - m[0], u.y + u.vy * t - m[1]); if (e < md) { md = e; mt = t; } } u.md = md; u.mt = mt; o.push(u); }
    prev = now; B = o; at = DS.tick; seek(m);
  }
  // すこし先まで弾を動かしてみて，いちばん弾から遠くいられる場所をさがす
  function seek(m) {
    function risk(tx, ty) { var r = 99; for (var t = 1; t <= 9; t++) { var k = Math.hypot(tx - m[0], ty - m[1]), z = Math.min(1, 3 * t / Math.max(1, k)), px = m[0] + (tx - m[0]) * z, py = m[1] + (ty - m[1]) * z; for (var i = 0; i < B.length; i++) { var u = B[i], d = Math.hypot(u.x + u.vx * t - px, u.y + u.vy * t - py) + t * 0.25; if (d < r) r = d; } } return r; }
    var best = null, bs = -99, here = risk(m[0], m[1]); if (goal) { var g = risk(goal[0], goal[1]); best = goal; bs = Math.min(18, g) + 1.5; } for (var dy = -24; dy <= 24; dy += 6) for (var dx = -24; dx <= 24; dx += 6) { var x = m[0] + dx, y = m[1] + dy; if (x < 21 || x > 139 || y < 56 || y > 122) continue; var s = Math.min(18, risk(x, y)) - Math.hypot(dx, dy) * 0.06; if (s > bs) { bs = s; best = [x, y]; } }
    goal = here > 15 ? [m[0], m[1]] : best; goalT = here;
  }

  // ---- 部品 ----
  function txt(s, x, y, z, c, a, max) { K.fitx(s, x, y, z, c || INK, a || "left", max || 300, true); }
  function back() { K.bg("stars", { key: "dg", c: "#02040c", c2: "#0a1838", neb: ["#104080", "#401868"] }); }
  function pane(x, y, w, h, line) { var g = DS.g; g.fillStyle = "rgba(6,16,36,.86)"; g.beginPath(); g.moveTo(x + 6, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h - 6); g.lineTo(x + w - 6, y + h); g.lineTo(x, y + h); g.lineTo(x, y + 6); g.closePath(); g.fill(); g.strokeStyle = line || "#2870b0"; g.lineWidth = 1; g.stroke(); }
  function big(s, x, y, z, c, a) { var g = DS.g; g.font = "bold " + z + "px 'Menlo','Roboto Mono',monospace"; g.textBaseline = "top"; g.textAlign = a || "left"; g.fillStyle = c; g.fillText(s, x, y); g.textAlign = "left"; }
  function ship(x, y, s, c) { var g = DS.g; g.fillStyle = c; g.beginPath(); g.moveTo(x, y - 4.5 * s); g.lineTo(x + 1.6 * s, y); g.lineTo(x + 4 * s, y - 1 * s); g.lineTo(x + 4 * s, y + 3 * s); g.lineTo(x + 1.4 * s, y + 2 * s); g.lineTo(x, y + 3.6 * s); g.lineTo(x - 1.4 * s, y + 2 * s); g.lineTo(x - 4 * s, y + 3 * s); g.lineTo(x - 4 * s, y - 1 * s); g.lineTo(x - 1.6 * s, y); g.closePath(); g.fill(); }

  // ---- 1．レンズ ----
  function drawLens(V) {
    var g = DS.g, X = 4, Y = 4, W = 214, H = 206, Z = 2.75, m = me(V), i; back(); if (!play(V)) return title(V); var fr = Math.min(1, (DS.tick - at) / 1.5), P = function (x, y) { return [X + W / 2 + (x - m[0]) * Z, Y + H * 0.58 + (y - m[1]) * Z]; };
    g.fillStyle = "#2870b0"; g.fillRect(X - 1, Y - 1, W + 2, H + 2); g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip(); g.fillStyle = "#040a18"; g.fillRect(X, Y, W, H); g.strokeStyle = "#0e2444"; g.lineWidth = 0.8; for (i = 0; i <= 160; i += 16) { var a = P(i, 0), b = P(0, i); g.beginPath(); g.moveTo(a[0], Y); g.lineTo(a[0], Y + H); g.moveTo(X, b[1]); g.lineTo(X + W, b[1]); g.stroke(); }
    var l = P(16, 0)[0], r = P(144, 0)[0], bt = P(0, 127)[1]; g.fillStyle = "#1c3454"; if (l > X) g.fillRect(X, Y, l - X, H); if (r < X + W) g.fillRect(r, Y, X + W - r, H); if (bt < Y + H) g.fillRect(X, bt, W, Y + H - bt);
    var c = P(m[0], m[1]); [12, 24].forEach(function (d) { g.strokeStyle = "rgba(72,224,255," + (d === 12 ? 0.35 : 0.16) + ")"; g.beginPath(); g.arc(c[0], c[1], d * Z, 0, 7); g.stroke(); });
    if (guide && goal) { var q = P(goal[0], goal[1]), stay = Math.hypot(q[0] - c[0], q[1] - c[1]) < 10, u = K.pulse(12); g.strokeStyle = GR; g.lineWidth = 2; g.beginPath(); g.arc(q[0], q[1], 9 + u * 3, 0, 7); g.stroke(); if (!stay) { g.setLineDash && g.setLineDash([4, 3]); g.lineWidth = 1.4; g.beginPath(); g.moveTo(c[0], c[1]); g.lineTo(q[0], q[1]); g.stroke(); g.setLineDash && g.setLineDash([]); } }
    B.forEach(function (b) { var p = P(b.x + b.vx * fr, b.y + b.vy * fr), e = P(b.x + b.vx * 6, b.y + b.vy * 6), hot = b.md < 5 && b.mt < 9, warm = b.md < 11 && b.mt < 9, col = hot ? RED : warm ? YE : CY; g.strokeStyle = hot ? "rgba(255,64,104,.8)" : warm ? "rgba(255,224,80,.45)" : "rgba(72,224,255,.22)"; g.lineWidth = hot ? 2 : 1.2; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(e[0], e[1]); g.stroke(); g.fillStyle = col; g.beginPath(); g.arc(p[0], p[1], hot ? 4.4 : 3.6, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(p[0], p[1], 1.7, 0, 7); g.fill(); });
    ship(c[0], c[1], Z * 0.95, "#e8f4ff"); g.fillStyle = RED; g.beginPath(); g.arc(c[0], c[1], 2.6, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(c[0], c[1], 1.1, 0, 7); g.fill();
    spark = spark.filter(function (s) { s.t++; if (s.t > 12) return false; var p = P(s.x, s.y); g.strokeStyle = "rgba(255,224,80," + (1 - s.t / 12) + ")"; g.lineWidth = 1.5; g.beginPath(); g.arc(p[0], p[1], 3 + s.t, 0, 7); g.stroke(); return true; }); g.restore();
    var near2 = Math.max(0, near - 3), w = Math.min(1, near2 / 24); g.fillStyle = "rgba(4,10,24,.82)"; g.fillRect(X, Y, 102, 25); txt("いちばん近い 弾まで", X + 5, Y + 4, 8.5, DIM); g.fillStyle = "#0e2444"; g.fillRect(X + 5, Y + 16, 92, 5); g.fillStyle = w < 0.25 ? RED : w < 0.5 ? YE : GR; g.fillRect(X + 5, Y + 16, 92 * w, 5); if (msgT > 0) { g.fillStyle = YE; K.rr(g, X + 30, Y + 182, W - 60, 18, 4); g.fill(); txt(msg, X + W / 2, Y + 185.5, 10.5, "#201000", "center", W - 70); } DS.hit("guide", X, Y, W, H);
    side(V, m);
  }
  function side(V, m) {
    var g = DS.g, x = 223, w = 93, hp = V.hp > 64 ? 0 : V.hp, i; pane(x, 3, w, 44); txt("STAGE " + V.st, x + 7, 7, 10, YE); txt(NAME[V.st - 1], x + w - 6, 9, 7.5, DIM, "right", 32); txt("ボス", x + 7, 22, 8.5, DIM); for (i = 0; i < forms(V.st); i++) { g.fillStyle = i * 2 + 1 < V.ph ? "#22344e" : i * 2 + 1 === V.ph ? "#ff8040" : "#a05028"; g.fillRect(x + 28 + i * 7, 25, 5, 5); } for (i = 0; i < 16; i++) { g.fillStyle = i < hp / 4 ? (hp > 32 ? "#ff8040" : RED) : "#1a2c48"; g.fillRect(x + 7 + i * 5, 34, 4, 7); } big(hp, x + w - 6, 20, 11, INK, "right");
    pane(x, 51, w, 34); txt("時間", x + 7, 55, 8.5, DIM); big(time(V), x + 7, 65, 16, time(V) < 20 ? RED : INK); txt("かすり", x + w - 6, 55, 8.5, DIM, "right", 40); big(G ? G.gr : 0, x + w - 6, 65, 16, YE, "right");
    pane(x, 89, w, 24); for (i = 0; i < 4; i++) ship(x + 12 + i * 11, 101, 1, i < dig(V.li) ? "#e8f4ff" : "#22344e"); for (i = 0; i < 3; i++) { g.strokeStyle = i < dig(V.bo) ? YE : "#22344e"; g.lineWidth = 2; g.beginPath(); g.arc(x + 62 + i * 12, 101, 3.6, 0, 7); g.stroke(); }
    pane(x, 117, w, 93); var S = 0.66, ox = x + w / 2 - 80 * S, oy = 121; g.fillStyle = "#1c3454"; g.fillRect(ox + 8 * S, oy, 8 * S, 128 * S); g.fillRect(ox + 144 * S, oy, 8 * S, 128 * S); g.fillStyle = "#ff8040"; g.globalAlpha = 0.6; if (V.o8 !== undefined) { K.rr(g, ox + (V.o8 - 8) * S, oy + 6 * S, 32 * S, 24 * S, 3); g.fill(); } g.globalAlpha = 1; B.forEach(function (b) { g.fillStyle = b.md < 5 && b.mt < 9 ? RED : CY; g.fillRect(ox + b.x * S - 0.7, oy + b.y * S - 0.7, 1.7, 1.7); }); g.strokeStyle = "#48e0ff70"; g.lineWidth = 0.8; g.strokeRect(ox + Math.max(8, m[0] - 39) * S, oy + Math.max(0, m[1] - 43) * S, Math.min(144, 78) * S, Math.min(127 - Math.max(0, m[1] - 43), 75) * S); ship(ox + m[0] * S, oy + m[1] * S, 0.8, "#fff");
  }
  function title(V) {
    var g = DS.g, t = DS.tick, i; for (i = 0; i < 60; i++) { var a = i * 2.399 + t / 60, d = (i * 9 + t * 1.2) % 190; g.fillStyle = i % 3 ? CY : YE; g.globalAlpha = 1 - d / 200; g.beginPath(); g.arc(160 + Math.cos(a) * d, 70 + Math.sin(a) * d * 0.8, 2.2, 0, 7); g.fill(); } g.globalAlpha = 1; txt("弾丸GB", 160, 38, 40, "#000", "center"); txt("弾丸GB", 160, 36, 40, "#fff", "center"); pane(24, 108, 272, 90); txt("はじまると，自機の まわりを 大きく 見せます", 160, 117, 11.5, INK, "center", 256); txt("赤い 弾は 当たる弾　黄色は すぐ そばを 通る弾", 160, 136, 10.5, YE, "center", 256); txt("緑の 輪は，すこし先まで いちばん 安全な 場所", 160, 153, 10.5, GR, "center", 256); txt("絵を さわると，緑の 輪を 出したり 消したり", 160, 175, 9.5, DIM, "center", 256);
  }

  // ---- 2．記録 ----
  function drawRec(V) {
    back(); pane(4, 3, 312, 26, YE); txt("いちばんの 得点", 14, 10, 11, YE); big(DS.pad(save.hi, 7, "0"), 306, 7, 17, INK, "right"); for (var i = 0; i < 6; i++) { var y = 33 + i * 30, b = save.best[i + 1], sn = save.seen[i + 1]; pane(4, y, 312, 27, play(V) && V.st === i + 1 ? CY : "#1c4870"); txt("STAGE " + (i + 1), 14, y + 4, 10.5, sn ? INK : "#304c70"); txt(sn ? NAME[i] : "? ? ?", 14, y + 16, 8, DIM); if (!b) { txt(sn ? "まだ たおしていない" : "―", 190, y + 8, 10, "#486888", "center"); continue; } [["のこり時間", b.t, 118], ["ミス", b.m, 178], ["かすり", b.g, 228], ["命中", b.a + "%", 284]].forEach(function (q, j) { txt(q[0], q[2], y + 3, 7.5, DIM, "center"); big(q[1], q[2], y + 13, 12, j ? INK : YE, "center"); }); }
  }
  // ---- 3．したく ----
  function drawHelp(V) {
    var ok = play(V), mn = menu(V); back(); [["bomb", "ボムを 3つに", "$D53A", ok && dig(V.bo) < 3, "弾に かこまれる 前に"], ["life", "自機を 3つに", "", ok && dig(V.li) < 3, "使った 面は 記録に のりません"], ["sel", "面を えらんで はじめる", "", mn && !V.sel, "題名の つぎの MAIN MENU で 押し，START GAME へ"]].forEach(function (q, i) { var y = 5 + i * 58; pane(8, y, 304, 53, q[3] ? GR : "#1c4870"); txt(q[1], 22, y + 8, 16, q[3] ? "#fff" : "#486888", "left", 210); txt(q[4], 22, y + 32, 10, q[3] ? INK : "#406080", "left", 214); K.btn(q[0], 240, y + 10, 62, 33, i === 2 && V.sel ? "用意よし" : "使う", q[3], { z: 13, on: "#50f0a0", on2: "#189060", inkOn: "#002818", c: "#12263e", c2: "#0c1a2c", ink: "#486888" }); }); pane(8, 181, 304, 28); txt(msgT > 0 ? msg : "緑の 輪：" + (guide ? "出す" : "出さない"), 160, 189, 11.5, msgT > 0 ? YE : INK, "center", 290); DS.hit("guide", 8, 181, 304, 28);
  }
  function help(id) {
    var V = DS.V; if (id === "sel") { if (!menu(V)) return say("MAIN MENU が 出ている ときに"); DS.write(0xD543, 1); return say("START GAME で 面えらびへ"); } if (!play(V) || V.hp > 200 || dig(V.li) < 1) return say("たたかっている ときに");
    if (id === "bomb") { if (dig(V.bo) >= 3) return say("もう いっぱいです"); DS.write(0xD53A, 115); } else { if (dig(V.li) >= 3) return say("もう いっぱいです"); DS.write(0xD539, 115); } if (G) G.help = true; DS.buzz(20); say("ほきゅう！");
  }
  DS.dbg = function () { var V = DS.V; return { play: play(V), menu: menu(V), st: V.st, hp: V.hp, near: near, n: B.length, goal: goal, G: G, best: save.best, sel: V.sel }; };
  DS.start({
    assets: {}, font: { rows: [], daku: "none" }, init: function (V) { ["st", "sc", "sd", "lc", "sx", "sy", "li", "bo", "hp", "t0", "t1", "t2", "sh", "ht", "ph", "sel", "s0", "s1", "s2", "s3", "s4", "s5", "s6"].forEach(function (k) { if (!(k in V)) V[k] = k === "sc" ? 3 : 0; }); }, update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; if (dirty && !--dirty) DS.save("dangan_ds", save); [drawLens, drawRec, drawHelp][tab](V); K.tabs(TABS, tab, { bg: "#02040c", on: "#48e0ff", on2: "#2088c8", off: "#143458", off2: "#0c2038", inkOn: "#001828", inkOff: "#a0d0f0", line: "#061428", z: 13 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "guide") { guide = !guide; DS.save("dangan_guide", guide); } else help(id); }
  });
})();
