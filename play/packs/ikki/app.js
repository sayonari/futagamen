/* いっき 2画面目 ―― 村の絵図
 *  絵図   … 村ぜんぶの地図（本物の絵．ゲームの配色）に，小判・自分・近くの敵．小判をさわると朱の丸で目印
 *  小判   … 全体の地図が読めない環境（DS.ext なし）での1枚め．集めた小判と残り
 *  帳面   … 記録帳／ 村べつ … 村ごとの記録
 * 読むだけ（書き込みなし）．番地は games/ikki/NOTES.md */
(function () {
  "use strict";
  var NEED = 8, tab = +(DS.q.get("tab") || 0), save = REC.init({ key: "ikki_ds", stages: null, offWait: 200, hiLabel: "いちばんの得点" });
  var stage = 1, prevK = 0, prevDead = -1, deaths = 0, land = null, landKey = "", spark = null;
  var INK = "#3a2412", RED = "#b8281c", KAN = "〇一二三四五六七八九";
  DK.skin({ colors: { w: INK, y: RED, g: "#8a6c44", c: "#24588c", r: "#c03020", n: "#2c7430" }, frame: function (x, y, w, h) { DK.card(x, y, w, h, { kind: "paper", c: "#f4e6bf", c2: "#ead7a4", line: "#8a5c2c", r: 2, in: 1.5, seed: w + h, key: "f" }); } });

  DK.hl = "#d8b868"; DK.idle = function (x, y) { DK.artb("me", x - 22, y, 1.67); DK.artb("ninja", x + 22, y, 1.67, { flip: true }); };
  function bcd(b) { return (b >> 4) * 10 + (b & 15); }
  function score(V) { return DS.ext ? EXT.score(V) : bcd(V.s1) * 100 + bcd(V.s2); }
  function on(V) { return DS.ext ? EXT.playing(V) : EXT.shown(); }
  function pages() { return [DS.ext ? ["村の絵図", drawMap] : ["小判", drawCoins], ["帳面", function () { REC.drawSummary([["小判の合計", save.x.koban || 0, "y"]]); }], ["村べつ", function (g, V) { REC.drawStages("村べつの記録", on(V) ? stage : undefined); }]]; }
  function update(V, first) {
    if (first) EXT.reset();
    EXT.tick(V);
    if (DS.ext) { var e = EXT.update(V); if (e.got && on(V)) { spark = e.got; DK.kick("got"); DS.buzz(15); } }
    var o = on(V), sc = score(V), kb = DS.ext ? NEED - EXT.debug().state.coins.length : V.koban <= 9 ? V.koban : prevK;
    if (o && !REC.sess) { stage = 1; prevK = kb; deaths = 0; prevDead = V.dead; }
    if (o) {
      if (kb > prevK) { REC.add("koban", kb - prevK); if (!DS.ext && kb >= NEED) stage++; }
      prevK = kb;
      if (!DS.ext && prevDead >= 0 && V.dead > prevDead) deaths += V.dead - prevDead;
      prevDead = V.dead;
    }
    if (DS.ext) stage = EXT.stage(V);
    REC.feed({ on: o, score: sc, order: stage, stage: stage, name: stage + "番目の村", lives: o ? (DS.ext ? V.xLives : 100 - deaths) : undefined, keep: true });
  }

  // ---- 絵図 ----
  function atlas(V) {                         // 地形の絵に，いまのゲームの配色を付ける
    var im = DS.img.blk, pal = V.xPal || []; if (!im || !im.width || !window.BLK || pal.length < 16) return null;
    var c = DK.mk(256, 1024), g = c.getContext("2d"), i; for (i = 0; i < 4; i++) g.drawImage(im, 0, i * 256); var d = g.getImageData && g.getImageData(0, 0, 256, 1024); if (!d || !d.data) return null;
    for (i = 0; i < 262144; i++) { var v = Math.round(d.data[i * 4] / 85), q = DS_PAL[pal[v ? (i >> 16) * 4 + v : 0] & 63]; d.data[i * 4] = q[0]; d.data[i * 4 + 1] = q[1]; d.data[i * 4 + 2] = q[2]; d.data[i * 4 + 3] = 255; }
    g.putImageData(d, 0, 0); return c;
  }
  function chart(V) {
    var m = V.xMap || [], h = stage; if (m.length < 960) return null; for (var i = 0; i < 960; i++) h = (h * 31 + m[i]) >>> 0;
    var k = h + ":" + (V.xPal || []).join(); if (k === landKey) return land;
    landKey = k; var a = atlas(V); if (!a) return (land = null);
    land = DK.mk(512, 480); var g = land.getContext("2d"); var B = BLK[((stage - 1) % 4 + 4) % 4];
    for (i = 0; i < 960; i++) g.drawImage(a, (m[i] & 15) * 16, (m[i] >> 4) * 16 + B[i % 480] * 256, 16, 16, (i & 31) * 16, (i >> 5) * 16, 16, 16);
    g.globalAlpha = 0.2; g.fillStyle = "#f0d8a0"; g.fillRect(0, 0, 512, 480); return land;
  }
  function sheet() {
    DK.bg("wood", { c: ["#5c3a20", "#503018", "#643f24"], n: 6 });
    DK.card(4, 3, 312, 208, { kind: "paper", c: "#ecdcb0", c2: "#dcc58c", line: "#7a5428", r: 2, in: 2, key: "s", seed: 4 });
  }
  function kanji(n) { return n < 10 ? KAN[n] : n < 20 ? "十" + (n % 10 ? KAN[n % 10] : "") : String(n); }
  function drawMap(g, V) {
    var S = EXT.debug().state, o = on(V), s = 0.4, X = 12, Y = 11, L = o ? chart(V) : null, i, t;
    sheet();
    DS.rect(X - 2, Y - 2, 209, 196, "#6a4420");
    if (!L) { DK.put("blank", X, Y, 205, 192, function (q, w, h) { DK.paint.paper(q, w, h, { c: "#d8c48c", c2: "#c4a868" }); }); DK.artb("me", X + 102, Y + 96, 2); DK.bold("年貢に たまりかねて いざ いっき！", X + 102, Y + 106, 11, INK, "center"); DS.sys("はじまると ここに 村の絵図が ひらきます", X + 102, Y + 126, 9, INK, "center"); }
    else {
      g.save(); g.beginPath(); g.rect(X, Y, 205, 192); g.clip(); g.imageSmoothingEnabled = true; g.drawImage(L, X, Y, 204.8, 192); g.imageSmoothingEnabled = false;
      var cam = V.xCam || [0, 0]; g.strokeStyle = "rgba(255,250,220,.75)"; g.lineWidth = 0.8; g.setLineDash([3, 2]); g.strokeRect(X + cam[0] * s, Y + cam[1] * s, 102, 96); g.setLineDash([]);
      var tg = EXT.target();
      if (tg) { g.strokeStyle = "#fff4c0"; g.lineWidth = 1.2; g.setLineDash([2, 3]); g.lineDashOffset = -DS.tick / 2; g.beginPath(); g.moveTo(X + S.x * s, Y + S.y * s + 3); g.lineTo(X + tg.x * s + 2, Y + tg.y * s + 3); g.stroke(); g.setLineDash([]); }
      S.coins.forEach(function (c) {
        var cx = X + c.x * s + 2, cy = Y + c.y * s + 3, hot = tg && c.id === tg.id; g.fillStyle = "rgba(255,226,90," + (0.25 + 0.3 * DK.pulse(24)) + ")"; g.beginPath(); g.arc(cx, cy, 7, 0, 6.3); g.fill();
        if (!DK.artc("koban", cx, cy, 2 / 3)) DS.rect(cx - 2, cy - 3, 4, 6, "#f8d020");
        if ((DS.tick + c.id * 9) % 40 < 7) DK.glint(cx + 2, cy - 3, 5, "#fff");
        if (hot) { g.strokeStyle = "#e02818"; g.lineWidth = 1.8; g.beginPath(); g.arc(cx, cy, 9 + DK.pulse(16), 0.3, 6.4); g.stroke(); }
        DS.hit("coin:" + c.id, cx - 10, cy - 10, 20, 20);
      });
      S.foes.forEach(function (f) { DK.artc("ninja", X + f.x * s, Y + f.y * s, 2 / 3); });
      if (!DK.sticker((DS.tick >> 3) & 1 ? "me" : "me2", X + S.x * s, Y + S.y * s - 2, 2 / 3, { edge: 1.2 })) DS.rect(X + S.x * s - 3, Y + S.y * s - 3, 6, 6, "#58e4ff");
      if (spark && (t = DK.t("got", 22)) >= 0) { var sx = X + spark.x * s, sy = Y + spark.y * s; for (i = 0; i < 8; i++) DK.glint(sx + Math.cos(i * 0.785) * t * 26, sy + Math.sin(i * 0.785) * t * 26, 5 * (1 - t), "#fff0a0"); DK.artc("koban", sx, sy - t * 26, 1.67, { a: 1 - t }); }
      g.restore();
    }
    var R = 226, W = 82, n = o ? S.coins.length : 0;
    DK.tag(o ? kanji(stage) + "番目の村" : "村の絵図", R, 10, { w: W, z: 11, r: 1 });
    DS.sys("小判", R, 33, 10, INK); DS.sys(o ? "あと " + n + " 枚" : "8 枚", R + W, 33, 10, n && n < 3 ? RED : INK, "right");
    for (i = 0; i < 8; i++) { var kx = R + 11 + (i & 3) * 20, ky = 57 + (i >> 2) * 20, got = o && i < NEED - n; if (got) { if (!DK.artc("koban", kx, ky, 1.33)) DS.rect(kx - 4, ky - 6, 8, 12, "#d8a020"); if ((DS.tick + i * 5) % 60 < 6) DK.glint(kx + 3, ky - 4, 4, "#fff"); } else { g.globalAlpha = 0.3; DK.artc("koban", kx, ky, 1.33, { sil: "#7a5428" }); g.globalAlpha = 1; } }
    DS.rect(R, 91, W, 0.7, "#8a6c44"); DS.sys("得点", R, 95, 9, "#7a5830"); DK.num(score(V), R + W, 107, 1.33, INK, { al: "right" });
    DS.sys("ひかえ", R, 125, 9, "#7a5830"); var lv = o ? V.xLives : 0; for (i = 0; i < Math.min(lv, 4); i++) DK.artb("me", R + 42 + i * 12, 140, 0.67); if (!lv) DS.sys(o ? "あと なし" : "-", R + W, 125, 10, o ? RED : INK, "right");
    DS.rect(R, 143, W, 0.7, "#8a6c44"); var eff = V.xEffect || 0, it = !o ? 0 : eff & 64 ? 1 : eff & 32 ? 2 : eff & 16 ? 3 : 0;
    DS.sys("手にした物", R, 147, 9, "#7a5830"); DK.well(R, 159, 22, 22, "#c8b07c"); 
    if (it === 1) DK.artc("yari", R + 11, 170, 1.33); else if (it === 2) daikon(g, R + 11, 170); else if (it === 3) makimono(g, R + 11, 170); else DK.artc("kama", R + 11, 170, 1.33);
    DK.bold(["かま", "竹やり", "大根", "巻物"][it], R + 28, 162, 12, it ? RED : INK); 
    if (it) DS.sys("つかえる！", R + 28, 175, 8, RED);
    if (tg) { var a = Math.atan2(tg.y - S.y, tg.x - S.x); DS.sys("つぎの小判", R, 188, 9, "#7a5830"); g.save(); g.translate(R + 68, 193); g.rotate(a); g.fillStyle = RED; g.beginPath(); g.moveTo(9, 0); g.lineTo(-1, -6.5); g.lineTo(-1, -2.5); g.lineTo(-9, -2.5); g.lineTo(-9, 2.5); g.lineTo(-1, 2.5); g.lineTo(-1, 6.5); g.closePath(); g.fill(); g.restore(); }
    else if (o && n === 0) DK.stamp("全部\n回収", R + 60, 188, 17, RED, -0.25);
  }
  function daikon(g, x, y) { g.save(); g.translate(x, y); g.rotate(0.6); g.fillStyle = "#3c8c30"; [-0.5, 0, 0.5].forEach(function (a) { g.save(); g.translate(0, -4); g.rotate(a); g.fillRect(-1, -6, 2.2, 7); g.restore(); }); g.fillStyle = "#fffef4"; g.beginPath(); g.moveTo(-3.6, -4); g.quadraticCurveTo(-4, 5, 0, 10); g.quadraticCurveTo(4, 5, 3.6, -4); g.closePath(); g.fill(); g.strokeStyle = "#8a7a5a"; g.lineWidth = 0.6; g.stroke(); g.restore(); }
  function makimono(g, x, y) { g.fillStyle = "#f8f0d0"; g.fillRect(x - 6, y - 4, 12, 8); g.fillStyle = "#285c98"; g.fillRect(x - 9, y - 5, 4, 10); g.fillStyle = "#c03020"; g.fillRect(x - 9, y - 1, 4, 2); g.fillStyle = INK; g.fillRect(x - 3, y - 2, 7, 0.8); g.fillRect(x - 3, y + 0.5, 5, 0.8); }

  // ---- 小判（全体の地図が読めないとき） ----
  function drawCoins(g, V) {
    var o = on(V), s = REC.sess, k = o ? Math.min(prevK, NEED) : 0, i; sheet();
    DK.tag("あつめた小判", 14, 11, { r: 1 }); DS.sys(o ? "あと " + (NEED - k) + " 枚で つぎの村へ" : "8 枚 あつめると つぎの村へ", 304, 14, 11, k >= 6 ? RED : INK, "right");
    for (i = 0; i < NEED; i++) { var x = 35 + i * 36, got = i < k; if (got) { DK.artc("koban", x, 60, 2.67); if ((DS.tick + i * 7) % 50 < 7) DK.glint(x + 7, 48, 8, "#fff"); } else DK.artc("koban", x, 60, 2.67, { sil: "#c8b07c" }); }
    DS.rect(14, 94, 292, 0.8, "#8a6c44");
    [["いまの村", o ? stage + "番目" : "-"], ["やられた", (s ? s.deaths : 0) + " 回"], ["この村の時間", o ? REC.time(REC.stageTime()) : "-"]].forEach(function (r, j) { DS.sys(r[0], 16, 106 + j * 22, 11, "#7a5830"); DK.bold(r[1], 144, 105 + j * 22, 13, INK, "right"); });
    DS.sys("得点", 176, 106, 11, "#7a5830"); DK.num(score(V), 304, 104, 1.67, INK, { al: "right" }); DS.sys("いちばんの得点", 176, 128, 11, "#7a5830"); DK.num(save.hi, 304, 128, 1.33, RED, { al: "right" });
    DS.sys("これまでの小判 " + (save.x.koban || 0) + " 枚", 304, 150, 11, INK, "right");
    DK.artb("me", 40, 206, 1.33); DK.artb("ninja", 270, 206, 1.33); DK.artb("ninja", 292, 206, 1.33); if (!o) DS.sys("いざ いっき！", 66, 190, 11, RED);
  }
  DS.dbg = function () { return { ext: EXT.debug() }; };
  DS.start({
    assets: { font: "assets/font.png", art: "assets/art.png", blk: "assets/blk.png" },
    font: { rows: ["0123456789", "\u0000ABCDEFGHIJKLMNO", "PQRSTUVWXYZ"], daku: "none" },
    init: function (V) { var d = { hy: 0, koban: 0, dead: 0, s0: 0, s1: 0, s2: 0 }; for (var k in d) if (!(k in V)) V[k] = d[k]; },
    update: update,
    draw: function (g, V) {
      var p = pages(); if (!p[tab]) tab = 0;
      if (tab) DK.bg("wood", { c: ["#5c3a20", "#503018", "#643f24"], n: 6 });
      p[tab][1](g, V);
      DK.tabs(p.map(function (q) { return q[0]; }), tab, { bg: "#241408", on: "#ecdcb0", on2: "#dcc58c", off: "#8a5c30", off2: "#6c441f", inkOn: RED, inkOff: "#f4e2b8", line: "#3a2008", icons: ["koban", "yarime", "me"] });
    },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id.indexOf("coin:") === 0) EXT.pick(+id.slice(5)); else REC.tap(id); }
  });
})();
