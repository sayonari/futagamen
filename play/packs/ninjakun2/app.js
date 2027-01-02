/* 忍者くん 阿修羅ノ章 2画面目 ―― 冒険絵巻
 *  冒険     … いまいる所のまわりの本物の景色（DS.ext のとき），残り時間の線香，のこり人数，スコア
 *  旅の地図 … これまでに歩いた所の景色が，世界のどこにあるか（DS.ext のとき）
 *  絵日記   … やられた理由（時間切れ／敵・わな）と最高スコア
 * 読むだけ（書き込みなし）．番地は games/ninjakun2/NOTES.md */
(function () {
  "use strict";
  var KEY = "ninjakun2_ds", MAXT = 200, INK = "#3a1830", PINK = "#d0186c", SUB = "#8a6480", RED = "#e02818", tab = +(DS.q.get("tab") || 0), last = null, arm = 0, msg = "", msgT = 0;
  function fresh() { return { hi: 0, tout: 0, hit: 0, far: 0, deaths: [0], reached: 0 }; } var save = DS.load(KEY, null) || fresh(), f0 = fresh(); for (var k in f0) if (!(k in save)) save[k] = f0[k];
  function persist() { DS.save(KEY, save); } function d(x) { return x <= 9 ? x : 0; } function on(V) { return V.mode === 0 && V.lives <= 9 && V.t0 <= 9; } function time(V) { return d(V.t2) * 100 + d(V.t1) * 10 + d(V.t0); }
  function score(V) { var s = 0; ["d6", "d5", "d4", "d3", "d2", "d1", "d0"].forEach(function (k) { s = s * 10 + d(V[k]); }); return s; }
  function update(V, first) {
    var p = on(V); if (first) last = null;
    if (p) {
      if (last && V.lives === last.lives - 1) { save.deaths[0]++; if (last.t <= 1) { save.tout++; msg = "時間切れ！"; } else { save.hit++; msg = "やられた！"; } msgT = 50; DK.kick("dead"); DS.buzz(50); persist(); }      // 直前の残り時間が 0〜1 なら時間切れ
      var s = score(V); if (s > save.hi && s < 1e7) { save.hi = s; persist(); } if (last && s > last.s) DK.kick("score"); last = { lives: V.lives, t: time(V), s: s };
    } EXT.update(V, first, p && time(V) > 0);
  }
  // ---- 絵 ----
  function bg() { DK.put("scroll", 0, 0, 320, 240, function (g, w, h) { g.fillStyle = "#5c1440"; g.fillRect(0, 0, w, h); g.strokeStyle = "#7a2058"; g.lineWidth = 1.2; for (var y = 0; y < 13; y++) for (var x = 0; x < 12; x++) for (var r = 5; r < 16; r += 5) { g.beginPath(); g.arc(x * 30 + (y & 1) * 15, y * 20 + 12, r, 3.14, 6.28); g.stroke(); } }); }
  function paper(x, y, w, h, k) { DK.card(x, y, w, h, { kind: "paper", c: "#fff6e0", c2: "#f0deb8", line: "#c8a060", r: 2, key: "p" + (k || ""), seed: 5, dull: true }); }
  function run(x, y, s, o) { DK.artb(["run", "run2", "run3", "run2"][(DS.tick >> 2) % 4], x, y, s, o); }
  function incense(t, low) {      // 線香：残り時間で短くなる
    var g = DS.g, x0 = 20, L = 158, x = x0 + L * Math.min(1, t / MAXT); g.fillStyle = "#b8a890"; DK.rr(g, x0 - 8, 196, L + 22, 9, 4); g.fill(); g.fillStyle = "#e8dcc4"; g.fillRect(x0 - 5, 197, L + 16, 3); g.fillStyle = low ? RED : "#3c8848"; g.fillRect(x0, 188, x - x0, 4); g.fillStyle = "#7a5030"; g.fillRect(x0 - 5, 188, 6, 9); g.fillStyle = DS.tick & 4 ? "#ffd040" : "#ff7020"; g.fillRect(x - 1, 187, 5, 6); g.strokeStyle = "rgba(120,100,120,.45)"; g.lineWidth = 1.6; g.beginPath(); for (var i = 0; i < 12; i++) { var yy = 186 - i * 2.4, xx = x + 2 + Math.sin(DS.tick / 7 + i / 2) * i * 0.5; if (i) g.lineTo(xx, yy); else g.moveTo(xx, yy); } g.stroke();
  }
  function bottom(V, p) {
    var t = p ? time(V) : 0, low = p && t <= 20, i, s = p ? score(V) : 0; paper(5, 141, 194, 70, "a"); DS.sys("残り時間", 14, 147, 10, SUB); DK.num(p ? t : 0, 112, 161, 2.67, low && DS.tick & 4 ? "#ffb000" : low ? RED : PINK, { al: "right", edge: "#fff" }); if (low) DK.bold("いそげ！", 154, 162, 14, RED, "center"); incense(t, low);
    paper(203, 141, 112, 34, "b"); for (i = 0; i < Math.min(p ? V.lives : 0, 4); i++) DK.artb("ninja", 219 + i * 18, 170, 1); if (p && V.lives > 4) DS.sys("+" + (V.lives - 4), 290, 146, 9, INK, "center"); if (p && !V.lives) DS.sys("あとがない！", 245, 153, 10, RED, "center"); if (p) DK.num("" + d(V.c1) + d(V.c0), 309, 156, 1.67, INK, { al: "right" });
    paper(203, 178, 112, 33, "c"); DS.sys("スコア", 211, 182, 9, SUB); var k = DK.t("score", 8); DK.num(s, 309, 193 - (k >= 0 ? Math.sin(k * 3.14) * 3 : 0), 1.67, s && s >= save.hi ? PINK : INK, { al: "right" }); if (s && s >= save.hi) DS.sys("自己最高！", 309, 182, 9, PINK, "right");
  }
  function scene(V, p) {      // 景色が無いとき：浜辺
    DK.put("beach", 9, 9, 302, 122, function (g, w, h) { g.fillStyle = "#64b0ff"; g.fillRect(0, 0, w, h); g.fillStyle = "#fff"; [[60, 34, 18], [84, 28, 22], [108, 36, 15], [226, 26, 13], [244, 22, 16]].forEach(function (c) { g.beginPath(); g.arc(c[0], c[1], c[2], 0, 6.3); g.fill(); }); g.fillStyle = "#c0e0ff"; g.fillRect(0, h - 36, w, 12); g.fillStyle = "#f0d090"; g.fillRect(0, h - 26, w, 26); g.fillStyle = "#98a008"; g.fillRect(0, h - 27, w, 3); }); var x = 160 + Math.sin(DS.tick / 26) * 70, f = Math.cos(DS.tick / 26) < 0; run(x, 124, 2, { flip: !f }); DK.artb(DS.tick & 8 ? "foe" : "foe3", x + (f ? -64 : 64), 124, 2);
  }
  function drawMain(V) {
    var g = DS.g, p = on(V), t = DK.t("dead", 20); bg(); paper(5, 5, 310, 132, "m"); DK.put("mori", 8, 8, 304, 126, function (g, w, h) { g.fillStyle = "#e4c898"; g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(140,80,40,.16)"; g.lineWidth = 1.2; for (var i = 0; i < 9; i++) { g.beginPath(); for (var x = 0; x <= w; x += 6) g[x ? "lineTo" : "moveTo"](x, 12 + i * 14 + Math.sin(x / 22 + i * 1.7) * 5); g.stroke(); } }); if (!(p && DS.ext && EXT.draw(9.5, 9.5, 301, 123, 0.5))) scene(V, p); if (EXT.data.scene) DK.tag("SCENE " + EXT.data.scene, 13, 13, { z: 10, bg: PINK }); bottom(V, p); if (p && time(V) <= 20) DK.sticker("eyes", 288, 116, 2, { edge: 2 });
    if (msgT > 0) { msgT--; DK.txt(msg, 160, 58, 24, "#fff", "center", RED); } if (t >= 0) { g.fillStyle = "rgba(255,40,60," + 0.4 * (1 - t) + ")"; g.fillRect(0, 0, 320, 214); }
  }
  function drawWorld(V) {
    var g = DS.g, seen = EXT.seen(), c = EXT.cur(), ids = Object.keys(seen), x0 = 99, y0 = 99, x1 = -1, y1 = -1, here = c ? [Math.floor((c.x + 128) / 256), Math.floor((c.y + 120) / 240)] : null; bg(); paper(5, 5, 310, 206, "w"); if (here && ids.indexOf(here.join()) < 0) ids.push(here.join());
    ids.forEach(function (id) { var q = id.split(","); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }); DK.bold("旅の地図", 14, 11, 14, PINK); DS.sys(ids.length ? "歩いた所 " + ids.length : "", 306, 14, 10, SUB, "right");
    if (!ids.length) { run(160, 120, 3); DS.sys("歩いた所の景色が ここに うかびあがる", 160, 140, 12, INK, "center"); return; } while (x1 - x0 < 3) { if (x1 < 15) x1++; if (x1 - x0 < 3 && x0 > 0) x0--; } while (y1 - y0 < 2) { if (y1 < 15) y1++; if (y1 - y0 < 2 && y0 > 0) y0--; }
    var z = Math.min(294 / (x1 - x0 + 1) / 64, 174 / (y1 - y0 + 1) / 60), w = 64 * z, h = 60 * z, X = 160 - (x1 - x0 + 1) * w / 2, Y = 118 - (y1 - y0 + 1) * h / 2; g.fillStyle = "rgba(160,110,60,.16)"; for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) if (x + y & 1) g.fillRect(X + (x - x0) * w, Y + (y - y0) * h, w, h);
    g.imageSmoothingEnabled = true; ids.forEach(function (id) { var q = id.split(","), a = X + (q[0] - x0) * w, b = Y + (q[1] - y0) * h; g.drawImage(EXT.thumb(id), a, b, w + 0.3, h + 0.3); }); g.imageSmoothingEnabled = false; if (here) { var a = X + (here[0] - x0) * w, b = Y + (here[1] - y0) * h; g.strokeStyle = PINK; g.lineWidth = 2; g.strokeRect(a, b, w, h); DK.sticker("ninja", a + w / 2, b + h / 2 - Math.abs(Math.sin(DS.tick / 6)) * 5, Math.min(2, Math.max(0.8, h / 26)), { edge: 1.5 }); }
  }
  function drawLog(V) {
    var g = DS.g, n = save.tout + save.hit, a; bg(); paper(5, 5, 310, 206, "l"); DK.bold("冒険 絵日記", 160, 12, 16, PINK, "center"); DS.sys("最高スコア", 60, 40, 11, SUB); DK.num(save.hi, 262, 39, 2, PINK, { al: "right" }); DS.rect(20, 62, 280, 0.8, "#c8a060");
    [["foe2", "敵や わなに", save.hit, 82], ["eyes", "時間切れで", save.tout, 238]].forEach(function (r) { DK.artb(r[0], r[3], 118, 2.67); DS.sys(r[1], r[3], 124, 11, INK, "center"); DK.bold(r[2] + " 回", r[3], 140, 20, r[2] ? RED : SUB, "center"); }); g.fillStyle = "#f0c8d8"; DK.rr(g, 30, 168, 260, 8, 4); g.fill(); if (n) { a = 260 * save.hit / n; g.save(); DK.rr(g, 30, 168, 260, 8, 4); g.clip(); g.fillStyle = "#107888"; g.fillRect(30, 168, a, 8); g.fillStyle = "#ff9030"; g.fillRect(30 + a, 168, 260 - a, 8); g.restore(); } else DK.stamp("無傷", 160, 110, 24, PINK, -0.15);
    DS.sys("やられた数 " + save.deaths[0], 30, 187, 11, INK); DK.btn("reset", 194, 183, 110, 21, arm > 0 ? "本当に 消す？" : "日記を 消す", arm > 0, { c: PINK, c2: "#881048", z: 10.5, on: "#ff8a70", on2: "#e05040" }); if (arm > 0) arm--;
  }
  function tabs() { return DS.ext ? [["冒険", drawMain, "ninja"], ["旅の地図", drawWorld, "rock"], ["絵日記", drawLog, "foe"]] : [["冒険", drawMain, "ninja"], ["絵日記", drawLog, "foe"]]; }
  DS.dbg = function () { return { ext: EXT.debug(), save: save }; };
  DS.start({
    assets: { font: "assets/font.png", art: "assets/art.png" }, font: { rows: ["0123456789"], daku: "none" }, init: function (V) { var o = { mode: 128, lives: 0, c1: 0, c0: 0, t2: 0, t1: 0, t0: 0, d6: 255, d5: 255, d4: 255, d3: 255, d2: 255, d1: 255, d0: 0 }; for (var k in o) if (!(k in V)) V[k] = o[k]; }, update: update,
    draw: function (g, V) { var T = tabs(); if (tab >= T.length) tab = 0; T[tab][1](V); DK.tabs(T.map(function (t) { return t[0]; }), tab, { bg: "#2c0820", on: "#fff6e0", on2: "#f0deb8", off: "#b01860", off2: "#7c0c44", inkOn: PINK, inkOff: "#ffd0e4", line: "#2c0820", icons: T.map(function (t) { return t[2]; }) }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "reset") { if (arm > 0) { save = fresh(); persist(); EXT.clear(); arm = 0; } else arm = 45; } }
  });
})();
