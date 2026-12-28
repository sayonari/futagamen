/* キングコング2 怒りのメガトンパンチ 2画面目 ―― コングの大地図
 *  大地図 … 歩いた部屋の写真が，本当の位置にならぶ．くぐった扉には行き先の札（DS.ext のとき）
 *  コング … 体力・岩・のこり（大地図が読めない環境での1枚め）
 *  世界   … 9 つのワールドのつながり，やられた回数，たおしたボスの判子（さわって押す）
 * メモリへの書き込みはしない．番地は games/kingkong2/NOTES.md */
(function () {
  "use strict";
  var tab = +(DS.q.get("tab") || 0), prev = null, arm = 0, ox = null, oy = 0, look = -1, OR = "#f0a020", CRM = "#ffe8c0", RED = "#e83820", GRN = "#88d848";
  var FRESH = function () { return { links: {}, been: {}, maxLife: 100, deaths: [0, 0, 0, 0, 0, 0, 0, 0, 0], reached: 0, open: {}, seen: {} }; }, save = DS.load("kingkong2_ds", null) || FRESH(), f0 = FRESH(); for (var kk in f0) if (!(kk in save)) save[kk] = f0[kk];
  function keep() { DS.save("kingkong2_ds", save); }
  function bcd(v) { return (v >> 4) * 10 + (v & 15); }
  function life(V) { return V.lh * 100 + bcd(V.ll); }
  function playing(V) { return life(V) > 0 && V.world < 9 && V.lives <= 9; }
  function alive(V) { return playing(V) || (DS.ext && EXT.valid(V)); }
  function pages() { return [DS.ext ? ["大地図", drawMap] : ["コング", drawKong], ["世界", drawWorld]]; }
  function update(V, first) {
    var e = EXT.update(V, first); if (e) { DK.kick(e); if (e !== "room") DS.buzz(30); }
    if (!playing(V)) { if (prev) prev.off = true; return; }
    var w = V.world, dirty = false;
    if (prev && !first && (V.lives === prev.lives - 1 || (prev.lives === 0 && V.lives > 0 && prev.off))) { save.deaths[prev.w]++; dirty = true; DK.kick("dead"); }
    if (w > save.reached) { save.reached = w; dirty = true; }
    if (!save.been[w]) { save.been[w] = 1; dirty = true; }
    if (prev && !prev.off && prev.w !== w && prev.lives === V.lives) { var k = prev.w + ">" + w; save.links[k] = (save.links[k] || 0) + 1; dirty = true; }     // 残り人数が変わらずにワールドだけ変わった＝扉をくぐった
    if (life(V) > save.maxLife && life(V) < 1000) { save.maxLife = life(V); dirty = true; }
    prev = { w: w, lives: V.lives }; if (dirty) keep();
  }
  // ---- 絵 ----
  function leaf(g, x, y, r, a, c) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(r * 0.5, -r * 0.4, r, 0); g.quadraticCurveTo(r * 0.5, r * 0.4, 0, 0); g.fill(); g.strokeStyle = "#0003"; g.lineWidth = 0.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(r, 0); g.stroke(); g.restore(); }
  function jungle() { DK.put("jg", 0, 0, 320, 240, function (g, w, h) { g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#1c3414", "#0c1c0c"]); g.fillRect(0, 0, w, h); var R = DK.rnd(17); for (var i = 0; i < 150; i++) leaf(g, R() * w, R() * h, 16 + R() * 34, R() * 6.3, ["#24481c", "#2e5a20", "#1a3a18", "#3a6c26"][i % 4]); g.fillStyle = "rgba(6,16,6,.35)"; g.fillRect(0, 0, w, h); }); }
  function wood(x, y, w, h, k) { DK.card(x, y, w, h, { kind: "wood", c: undefined, r: 4, line: "#2c1406", lw: 1.5, key: k || "w", n: Math.max(1, Math.round(h / 18)), seed: 4 }); }
  function heart(g, x, y, s, c) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = c; g.beginPath(); g.moveTo(0, 5); g.bezierCurveTo(-8, -1, -5, -7, 0, -3); g.bezierCurveTo(5, -7, 8, -1, 0, 5); g.fill(); g.restore(); }
  function rock(g, x, y, r) { g.fillStyle = "#4a3a30"; g.beginPath(); g.moveTo(x - r, y + r * 0.6); g.lineTo(x - r * 0.8, y - r * 0.4); g.lineTo(x - r * 0.1, y - r); g.lineTo(x + r * 0.8, y - r * 0.6); g.lineTo(x + r, y + r * 0.4); g.lineTo(x + r * 0.4, y + r); g.lineTo(x - r * 0.6, y + r); g.fill(); g.fillStyle = "#c0a890"; g.beginPath(); g.moveTo(x - r * 0.7, y - r * 0.3); g.lineTo(x - r * 0.1, y - r * 0.85); g.lineTo(x + r * 0.6, y - r * 0.5); g.lineTo(x, y); g.fill(); g.fillStyle = "#806a58"; g.beginPath(); g.moveTo(x - r * 0.7, y - r * 0.3); g.lineTo(x, y); g.lineTo(x - r * 0.2, y + r * 0.8); g.lineTo(x - r * 0.85, y + r * 0.5); g.fill(); }
  function keyIcon(g, x, y, s) { g.strokeStyle = "#ffd040"; g.lineWidth = 2 * s; g.beginPath(); g.arc(x - 4 * s, y, 3 * s, 0, 6.3); g.stroke(); g.beginPath(); g.moveTo(x - s, y); g.lineTo(x + 7 * s, y); g.moveTo(x + 4 * s, y); g.lineTo(x + 4 * s, y + 3.5 * s); g.moveTo(x + 7 * s, y); g.lineTo(x + 7 * s, y + 3.5 * s); g.stroke(); }
  // 上の帯：体力は，コングの腕のように太い棒で
  function head(V) {
    var g = DS.g, o = alive(V), l = o ? life(V) : 0, mx = Math.max(save.maxLife, l), low = o && l <= 30, i; wood(4, 3, 312, 26, "h"); heart(g, 17, 16, 1.2, low && DS.tick & 4 ? "#fff" : RED); DK.well(30, 8, 116, 16, "#1c0a04", 8); g.save(); DK.rr(g, 32, 10, 112, 12, 6); g.clip(); g.fillStyle = DK.grad(g, 0, 10, 0, 22, low ? ["#ff8060", "#c01808"] : ["#c0f070", "#4c9c20"]); g.fillRect(32, 10, 112 * (mx ? l / mx : 0), 12); g.restore(); DK.txt(o ? l : "-", 88, 9, 12, "#fff", "center", "#2c1406");
    rock(g, 162, 16, 7); DK.bold("× " + (o ? bcd(V.rock) : "-"), 173, 9, 12, CRM); if (DS.ext) { keyIcon(g, 215, 15, 1); DK.bold("× " + (o && V.exKeys !== undefined ? V.exKeys : "-"), 227, 9, 12, CRM); } for (i = 0; i < Math.min(o ? V.lives : 0, 3); i++) DK.artb("kong", 268 + i * 18, 27, 0.67); if (o && V.lives > 3) DK.bold("+" + (V.lives - 3), 314, 9, 9, CRM, "right"); if (o && !V.lives) DS.sys("あとがない！", 310, 10, 10, RED, "right");
  }
  function wname(w) { return w === 9 ? "建物の中" : "ワールド " + (w + 1); }
  // ---- 大地図 ----
  function drawMap(V) {
    var g = DS.g, s = EXT.s, o = EXT.valid(V), w = look >= 0 ? look : o ? V.world : 0, cur = o ? EXT.key(V) : null, ids = Object.keys(s.rooms).filter(function (k) { return +k.split(":")[0] === w; }), i; jungle(); head(V);
    DK.card(4, 33, 312, 152, { c: "#2c1406", line: "#8a5a2c", lw: 2, r: 5, key: "map" }); DK.put("sand", 8, 37, 304, 144, function (q, a, b) { DK.paint.paper(q, a, b, { c: "#d0a868", c2: "#b08848", stain: "#7a4c18", edge: "rgba(50,20,0,.5)" }); });
    if (!ids.length) { DK.artb(DS.tick & 8 ? "kong" : "kong2", 160, 126, 2); DK.bold("レディを 助けに 大あばれだ！", 160, 134, 13, "#3a1804", "center"); DS.sys("歩いた所が 1 枚ずつ ここに ならびます", 160, 154, 10, "#5a3410", "center"); }
    else {
      var CW = ids.length < 2 ? 130 : ids.length < 5 ? 92 : 68, CH = CW * 0.875, r0 = +(cur && +cur.split(":")[0] === w ? cur : ids[0]).split(":")[1], tx = r0 & 15, ty = r0 >> 4; if (ox === null || Math.abs(ox - tx) + Math.abs(oy - ty) > 5) { ox = tx; oy = ty; } ox += (tx - ox) * 0.3; oy += (ty - oy) * 0.3;
      g.save(); g.beginPath(); g.rect(8, 37, 304, 144); g.clip(); var at = function (r) { return [160 + ((r & 15) - ox) * (CW + 3) - CW / 2, 109 + ((r >> 4) - oy) * (CH + 3) - CH / 2]; };
      ids.forEach(function (k) {
        var p = at(+k.split(":")[1]), me = k === cur, im = EXT.photo(k); g.fillStyle = me ? (DS.tick & 8 ? "#ffe060" : OR) : "#fff4d8"; g.fillRect(p[0] - 2, p[1] - 2, CW + 4, CH + 4); if (im && im.width) { g.imageSmoothingEnabled = true; g.drawImage(im, p[0], p[1], CW, CH); g.imageSmoothingEnabled = false; } else DS.rect(p[0], p[1], CW, CH, "#a07038");
        s.links.forEach(function (a) { if (a.from !== k) return; var dx = p[0] + a.x / 256 * CW, dy = p[1] + a.y / 224 * CH; g.fillStyle = "#1c0c04"; DK.rr(g, dx - 5, dy - 12, 11, 13, 5); g.fill(); g.fillStyle = "#ffd040"; g.beginPath(); g.arc(dx + 3, dy - 5, 1, 0, 6.3); g.fill(); var t = +a.to.split(":")[0]; DK.tag(t === 9 ? "中へ" : "W" + (t + 1), dx - 12, dy + 1, { w: 24, z: 7, bg: "#c83818" }); });
        if (me) DK.sticker(DS.tick & 4 ? "kong" : "kong2", p[0] + V.exX / 256 * CW, p[1] + V.exY / 224 * CH - 6, 0.67, { edge: 1.3 });
      }); g.restore();
    }
    for (i = 0; i < 10; i++) { var x = 5 + i * 31.2, been = Object.keys(s.rooms).some(function (k) { return +k.split(":")[0] === i; }), on = i === w; DK.btn("w:" + i, x, 189, 29, 21, i === 9 ? "中" : "W" + (i + 1), on, { z: 11, c: been ? "#7c4a20" : "#3a3428", c2: been ? "#54300f" : "#28241c", ink: been ? CRM : "#7c7464" }); if (o && V.world === i) { g.fillStyle = "#ffe060"; g.beginPath(); g.arc(x + 25, 192, 3, 0, 6.3); g.fill(); } }
    var t = DK.t("door", 40); if (t >= 0) DK.tag("扉の行き先を 書きこんだ！", 90, 160, { z: 12, w: 140, bg: "#c83818" }); if (DK.t("key", 40) >= 0) DK.tag("鍵を 手に入れた！", 100, 160, { z: 12, w: 120, bg: "#b88410" });
  }
  // ---- 世界 ----
  var POS = [[46, 72], [118, 58], [192, 72], [262, 62], [272, 118], [200, 128], [126, 118], [52, 132], [160, 166]];
  function drawWorld(V) {
    var g = DS.g, i, on = playing(V), n = Object.keys(save.links).length; jungle(); head(V); DK.put("sea", 4, 33, 312, 178, function (q, w, h) { DK.rr(q, 0, 0, w, h, 6); q.clip(); q.fillStyle = DK.grad(q, 0, 0, 0, h, ["#2c7ca8", "#184c78"]); q.fillRect(0, 0, w, h); q.strokeStyle = "#ffffff30"; q.lineWidth = 0.8; var R = DK.rnd(3); for (var k = 0; k < 60; k++) { var x = R() * w, y = R() * h; q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x + 4, y - 3, x + 8, y); q.quadraticCurveTo(x + 12, y + 3, x + 16, y); q.stroke(); } });
    Object.keys(save.links).forEach(function (k) { var p = k.split(">"), a = POS[+p[0]], b = POS[+p[1]]; if (!a || !b) return; var mx = (a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.18, my = (a[1] + b[1]) / 2 - (b[0] - a[0]) * 0.18; g.strokeStyle = "#fff4d0"; g.lineWidth = 2.4; g.setLineDash([5, 4]); g.lineDashOffset = -DS.tick / 2; g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(mx, my, b[0], b[1]); g.stroke(); g.setLineDash([]); });
    for (i = 0; i < 9; i++) {
      var p = POS[i], been = save.been[i], here = on && V.world === i, d = save.deaths[i] || 0; DK.put("isle" + i + !!been, p[0] - 34, p[1] - 22, 68, 46, function (q) { var R = DK.rnd(20 + i), P = [], a; for (a = 0; a < 14; a++) { var r = 0.82 + R() * 0.3; P.push([34 + Math.cos(a / 14 * 6.283) * 29 * r, 24 + Math.sin(a / 14 * 6.283) * 17 * r]); } function shape(k, dy) { q.beginPath(); P.forEach(function (v, j) { var w = P[(j + 1) % 14], mx = (v[0] + w[0]) / 2, my = (v[1] + w[1]) / 2; var X = 34 + (mx - 34) * k, Y = 24 + (my - 24) * k + dy, VX = 34 + (v[0] - 34) * k, VY = 24 + (v[1] - 24) * k + dy; if (!j) q.moveTo(X, Y); else q.quadraticCurveTo(VX, VY, X, Y); }); q.closePath(); q.fill(); } q.fillStyle = "#0c2c4880"; shape(1.05, 3); q.fillStyle = been ? "#f0d898" : "#8898a0"; shape(1.05, 0); q.fillStyle = been ? ["#58a838", "#c87838", "#48a868", "#98a838", "#58a898", "#a8783c", "#78a848", "#5888a8", "#a05848"][i] : "#687880"; shape(0.88, -1); });
      if (here) { g.strokeStyle = "#ffe060"; g.lineWidth = 2; g.globalAlpha = 0.5 + DK.pulse(18) / 2; g.beginPath(); g.ellipse(p[0], p[1] + 2, 36, 23, 0, 0, 6.3); g.stroke(); g.globalAlpha = 1; DK.sticker(DS.tick & 8 ? "kong" : "kong2", p[0] + 14, p[1] - 8, 1, { edge: 1.4 }); }
      DK.txt(i + 1, p[0] - (here ? 12 : 0), p[1] - 10, 17, been ? "#fff" : "#c0ccd0", "center", "#2c1406", 3); if (d) { heart(g, p[0] - 20, p[1] + 13, 0.7, RED); DK.txt("-" + d, p[0] - 14, p[1] + 8, 9, "#fff", "left", "#2c1406"); }
      if (EXT.s.boss[i]) DK.stamp("KO", p[0] + (here ? -4 : 20), p[1] + 9, 11, "#ff3018", -0.25, 11); DS.hit("boss:" + i, p[0] - 34, p[1] - 22, 68, 46);
    }
    DS.sys("ボスを たおしたら 島を さわって 判子", 12, 184, 9.5, CRM); DS.sys("見つけた 行き方 " + n + "　やられた " + save.deaths.reduce(function (a, b) { return a + b; }, 0), 12, 197, 9.5, "#a8d8f0"); DK.btn("reset", 236, 186, 74, 20, arm ? "本当に 消す？" : "地図を 白紙に", arm > 0, { z: 10, on: "#ff8a70", on2: "#e05040" });
  }
  // ---- コング ----
  function drawKong(V) {
    var g = DS.g, on = playing(V), l = on ? life(V) : 0; jungle(); head(V); wood(4, 33, 312, 178, "k"); g.fillStyle = "#1c0a0460"; DK.rr(g, 14, 43, 120, 158, 6); g.fill(); DK.artb(on ? (DS.tick & 4 ? "side" : "side2") : "kong", 74, 178, 3);
    DK.txt(on ? wname(V.world) : "ジャングルの王", 224, 44, 16, "#ffe8a0", "center", "#2c1406"); DS.sys("これまでの 最大体力", 146, 78, 11, CRM); DK.bold(Math.max(save.maxLife, l), 304, 76, 14, GRN, "right"); DS.sys("ここで やられた", 146, 102, 11, CRM); DK.bold((on ? save.deaths[V.world] || 0 : 0) + " 回", 304, 100, 14, "#fff", "right");
    DS.sys("ここから 行けた 世界", 146, 130, 11, CRM); var out = []; Object.keys(save.links).forEach(function (k) { var p = k.split(">"); if (on && +p[0] === V.world) out.push(+p[1]); }); if (!out.length) DS.sys("まだ 見つかっていない", 304, 152, 11, "#c8a070", "right"); out.sort().slice(0, 5).forEach(function (w, i) { DK.tag("W" + (w + 1), 146 + i * 33, 150, { w: 29, z: 12, bg: "#c83818" }); });
  }
  DS.dbg = function () { return { save: save }; };
  DS.start({
    assets: { art: "assets/art.png" }, font: { rows: [], daku: "none" }, init: function (V) { ["ll", "lh", "lives", "world", "room", "rock"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); }, update: update,
    draw: function (g, V) { if (arm > 0) arm--; var p = pages(); if (!p[tab]) tab = 0; p[tab][1](V); DK.tabs(p.map(function (q) { return q[0]; }), tab, { bg: "#0a160a", on: "#f0a020", on2: "#c06c08", off: "#5a3418", off2: "#3c200c", inkOn: "#2c1000", inkOff: CRM, line: "#1c0c04", icons: ["kong", "punch"] }); },
    tap: function (id) {
      if (id !== "reset") arm = 0; if (!id) return;
      if (id.indexOf("tab:") === 0) { tab = +id.slice(4); look = -1; } else if (id.indexOf("w:") === 0) { var w = +id.slice(2); look = look === w || w === DS.V.world ? -1 : w; ox = null; }
      else if (id.indexOf("boss:") === 0) { var k = id.slice(5); EXT.s.boss[k] = !EXT.s.boss[k]; EXT.keep(); DS.buzz(25); }
      else if (id === "reset") { if (arm) { save = FRESH(); prev = null; keep(); var s = EXT.s; s.rooms = {}; s.links = []; s.keys = []; s.boss = {}; EXT.keep(); arm = 0; } else arm = 45; }
    }
  });
})();
