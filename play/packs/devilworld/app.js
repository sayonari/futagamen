/* デビルワールド 2画面目 ―― 魔界の迷路図
 *  迷路   … 上画面では見えない所まで，迷路ぜんぶを本物の絵で．タマゴンと敵，残りのドット・聖書．デビルが「つぎはどっちへ動かすか」を指さす
 *  むき   … 迷路が読めない環境（DS.ext なし）での1枚め．画面の動く向きを大きく
 *  きろく … 記録帳／ ラウンド … ラウンドごとの記録
 * 読むだけ（書き込みなし）．番地は games/devilworld/NOTES.md */
(function () {
  "use strict";
  var tab = +(DS.q.get("tab") || 0), save = REC.init({ key: "devilworld_ds", stages: null, offWait: 60 });
  var px = -1, py = -1, dir = [0, 0], still = 0, dots0 = 0, wasDead = 0;
  var RED = "#f05040", PINK = "#ff8ad0";
  DK.hl = "#5a1c38"; DK.idle = function (x, y) { DK.artb("tama", x - 30, y, 1.67); DK.artb("devil0", x + 6, y, 1.33); DK.artb("mon", x + 40, y, 1.67); };
  DK.skin({ colors: { g: "#c08a9c", c: "#7cc8ff", y: "#ffd24a" }, frame: function (x, y, w, h) { DK.card(x, y, w, h, { c: "#3a1226", c2: "#22091a", line: "#c8483c", r: 4, key: "f" }); } });

  function bcd(b) { return (b >> 4) * 10 + (b & 15); }
  function score(V) { return bcd(V.s0) * 10000 + bcd(V.s1) * 100 + bcd(V.s2); }
  function on(V) { return DS.ext ? EXT.playing(V) : V.lives >= 1 && V.lives <= 9 && V.st >= 1; }
  function wrap(d) { return d > 128 ? d - 256 : d < -128 ? d + 256 : d; }
  function pages() { return [DS.ext ? ["迷路", drawMaze] : ["むき", drawDir], ["きろく", function () { REC.drawSummary([]); }]].concat(DS.ext ? [["ラウンド", function (g, V) { REC.drawStages("ラウンドごとの記録", on(V) ? EXT.round(V) : undefined); }]] : []); }
  function update(V, first) {
    if (first) { EXT.reset(); px = -1; }
    if (DS.ext) { var e = EXT.update(V); if (e.dots > dots0) dots0 = e.dots; if (e.phase !== 1) dots0 = 0; }
    var o = on(V), was = REC.sess ? REC.sess.deaths : 0;
    if (o && px >= 0) {
      var dx = wrap(V.sx - px), dy = wrap(V.sy - py);
      if (dx || dy) { dir = Math.abs(dx) >= Math.abs(dy) ? [dx > 0 ? 1 : -1, 0] : [0, dy > 0 ? 1 : -1]; still = 0; }
      else if (++still > 8) dir = [0, 0];
    }
    px = V.sx; py = V.sy;
    REC.feed({ on: o, score: score(V), order: DS.ext ? EXT.round(V) : 0, stage: DS.ext ? EXT.round(V) : 1, name: DS.ext ? "ROUND " + EXT.round(V) : "", lives: V.lives });
    if (REC.sess && REC.sess.deaths > was) DK.kick("dead");
  }

  // ---- 絵 ----
  function hell(g, w, h) {                    // 溶岩の照り返しがある岩の地
    DK.paint.stone(g, w, h, { c: "#4a1a26", gap: "#1c0610", bh: 20, bw: 40, seed: 6 });
    g.fillStyle = DK.grad(g, 0, h - 60, 0, h, ["rgba(255,80,20,0)", "rgba(255,90,20,.45)"]); g.fillRect(0, h - 60, w, 60);
  }
  function arrow(g, x, y, s, a, c) { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.fillStyle = "#0006"; path(1.5, 2); g.fillStyle = c; path(0, 0); g.restore(); function path(q, r) { g.beginPath(); g.moveTo(-10 + q, -3.5 + r); g.lineTo(1 + q, -3.5 + r); g.lineTo(1 + q, -9 + r); g.lineTo(11 + q, r); g.lineTo(1 + q, 9 + r); g.lineTo(1 + q, 3.5 + r); g.lineTo(-10 + q, 3.5 + r); g.closePath(); g.fill(); } }
  // デビル：動かす向きを指さす．やられた直後は笑う
  function devil(g, V, cx, by, s, small) {
    var o = on(V), bob = o ? Math.round(DK.pulse(14) * 2) : 0, side = dir[0], n = side ? "devilr" : dir[1] < 0 ? "devil" : dir[1] > 0 ? "devild" : "devil0";
    g.fillStyle = DK.rad(g, cx, by - 20 * s, 4, 34 * s, ["rgba(255,120,40,.55)", "rgba(255,60,20,0)"]); g.fillRect(cx - 40 * s, by - 60 * s, 80 * s, 70 * s);
    DK.artb(n, cx, by - bob, s, { flip: side < 0 });
    var dead = DK.t("dead", 40) >= 0, E = EXT.debug().state, m = !o ? "まっておるぞ" : dead ? "ケケケ！" : E.phase === 1 && E.dots && E.dots < 12 ? "ぐぬぬ…" : side > 0 ? "右へ うごけ！" : side < 0 ? "左へ うごけ！" : dir[1] > 0 ? "下へ うごけ！" : dir[1] < 0 ? "上へ うごけ！" : "むむ…";
    return m;
  }

  // ---- 迷路 ----
  function drawMaze(g, V) {
    var S = EXT.debug().state, o = on(V), X = 5, Y = 31, i, W = 256, H = 176;
    DK.put("hell", 0, 0, 320, 240, hell);
    // 上の帯
    DK.card(5, 4, 256, 23, { c: "#2a0c1c", c2: "#160610", line: "#c8483c", r: 3 });
    DK.num(o ? "ROUND " + S.round : "DEVIL WORLD", 13, 11, 1, "#ffd24a"); DK.num(DS.pad(score(V), 6, "0"), 182, 11, 1, "w", { al: "right" }); DK.num("TOP " + DS.pad(save.hi, 6, "0"), 256, 13, 0.67, PINK, { al: "right" });
    // 迷路の絵
    DS.rect(X - 2, Y - 2, W + 4, H + 4, "#c8483c"); DS.rect(X, Y, W, H, "#000");
    var im = (V.xMaze || []).filter(function (t) { return t === 249; }).length > 20 ? DK.nt("maze", DS.img.chr, V.xMaze, 32, 22, V.xPal, function (x, y) { return DK.attr(V.xAttr, x, y); }) : null;
    if (im) {
      g.drawImage(im, X, Y, W, H); g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip();
      if (S.phase === 2 && o) (V.xMaze || []).forEach(function (t, k) { if (t >= 114 && t <= 117) { g.strokeStyle = "rgba(255,240,140," + (0.4 + 0.6 * DK.pulse(16)) + ")"; g.lineWidth = 1.6; g.beginPath(); g.arc(X + (k & 31) * 8 + 4, Y + (k >> 5) * 8 + 4, 8, 0, 6.3); g.stroke(); } });
      if (S.phase === 1 && S.dots <= 12) (V.xMaze || []).forEach(function (t, k) { if (t === 40) DK.glint(X + (k & 31) * 8 + 4, Y + (k >> 5) * 8 + 4, 3 + 5 * DK.pulse(14), "#ffe880"); });
      if (S.player && (o || V.xDemo)) {
        for (i = 0; i < 3; i++) if (S.alive[i]) DK.artc((DS.tick >> 3) & 1 ? "mon" : "mon2", X + S.enemies[i][0], Y + S.enemies[i][1], 1);
        var p = S.player; g.strokeStyle = "#fff"; g.lineWidth = 1.2; g.globalAlpha = 0.5 + 0.5 * DK.pulse(18); g.beginPath(); g.arc(X + p[0], Y + p[1], 11, 0, 6.3); g.stroke(); g.globalAlpha = 1;
        if (!DK.artc((DS.tick >> 2) & 1 ? "tama" : "tama2", X + p[0], Y + p[1], 1)) DS.rect(X + p[0] - 4, Y + p[1] - 4, 8, 8, "#58ff40");
      }
      g.restore();
    } else { DK.put("mazeoff", X, Y, W, H, function (q, w, h) { DK.paint.stone(q, w, h, { c: "#2c2468", gap: "#0c0830", bh: 22, bw: 44 }); }); DK.artb("devil", 133, 140, 2); DK.txt("わしの迷路へ ようこそ", 133, 152, 14, "#ffd24a", "center", "#30081c"); DS.sys("始まると 迷路ぜんぶの図が ここに", 133, 174, 10, "w", "center"); }
    // 右の柱
    DK.card(266, 4, 50, 206, { c: "#2a0c1c", c2: "#160610", line: "#c8483c", r: 3 });
    var m = devil(g, V, 291, 66, 1.33); if (dir[0] || dir[1]) arrow(g, 291, 81, 1.1, Math.atan2(dir[1], dir[0]), RED); DS.sys(m, 291, 92, 8.5, "#ffd8c0", "center");
    DS.rect(271, 106, 40, 0.7, "#c8483c");
    if (o && S.phase === 2) { DS.sys("あと", 291, 108, 8, "#ffd8c0", "center"); for (i = 0; i < 4; i++) DK.artc("book", 276 + i * 10, 128, 1, i < S.books ? {} : { sil: "#5a2030" }); DS.sys("まん中へ！", 291, 144, 8, "#ffd8c0", "center"); }
    else if (o && S.phase === 1) { DK.bold("ドット", 291, 110, 10, "#fff0a0", "center"); DK.num(S.dots, 291, 124, 2, S.dots < 12 ? "#ffe880" : "w", { al: "center", edge: "#000" }); var r = dots0 ? 1 - S.dots / dots0 : 0; DK.well(272, 145, 38, 6, "#000", 2); g.fillStyle = "#ffd24a"; g.fillRect(273, 146, 36 * r, 4); }
    else if (o) { DK.bold("ボーナス", 291, 116, 10, "#fff0a0", "center"); DK.star(291, 138, 10, "#ffd24a", DS.tick / 20); }
    DS.rect(271, 156, 40, 0.7, "#c8483c"); DS.sys("のこり", 291, 160, 9, "#c08a9c", "center");
    var lv = o ? V.lives - 1 : 0; for (i = 0; i < Math.min(lv, 4); i++) DK.artc("tamago", 281 + (i & 1) * 20, 181 + (i >> 1) * 18, 1); if (!lv) DS.sys(o ? "さいご！" : "-", 291, 180, 11, o ? RED : "g", "center");
  }

  // ---- 向きだけ（迷路が読めないとき） ----
  function drawDir(g, V) {
    var o = on(V), s = REC.sess; DK.put("hell", 0, 0, 320, 240, hell);
    DK.card(5, 5, 186, 204, { c: "#2a0c1c", c2: "#160610", line: "#c8483c", r: 4 });
    var m = devil(g, V, 66, 196, 3); DK.say(m, 78, 16, 104, 26, 84, 66, { z: 13 });
    if (dir[0] || dir[1]) arrow(g, 146, 130, 3, Math.atan2(dir[1], dir[0]), DS.tick & 8 ? "#ff7848" : RED);
    DK.card(196, 5, 119, 204, { c: "#2a0c1c", c2: "#160610", line: "#c8483c", r: 4 });
    DS.sys("得点", 204, 12, 10, "g"); DK.num(DS.pad(score(V), 6, "0"), 308, 26, 1.67, "w", { al: "right" });
    DS.sys("いちばん", 204, 48, 10, "g"); DK.num(DS.pad(save.hi, 6, "0"), 308, 62, 1.33, PINK, { al: "right" });
    DS.sys("やられた", 204, 84, 10, "g"); DK.bold((s ? s.deaths : 0) + " 回", 308, 83, 12, "w", "right"); DS.sys("時間", 204, 104, 10, "g"); DK.bold(s ? REC.secs(Math.round((s.tl - s.t0) / 1000)) : "-", 308, 103, 12, "w", "right");
    DS.sys("のこり", 204, 126, 10, "g"); for (var i = 0, lv = o ? V.lives - 1 : 0; i < Math.min(lv, 8); i++) DK.artc("tamago", 218 + (i & 3) * 25, 154 + (i >> 2) * 24, 1.33); if (!lv) DS.sys(o ? "さいごの ひとり！" : "-", 255, 150, 12, o ? RED : "g", "center");
  }
  DS.dbg = function () { return { ext: EXT.debug() }; };
  DS.start({
    assets: { font: "assets/font.png", art: "assets/art.png", chr: "assets/chr.png" },
    font: { rows: ["0123456789ABCDEF", "GHI\u0000KLMNOP\u0000RSTUV", "WXY"], daku: "none" },
    init: function (V) { var d = { lives: 0, s0: 0, s1: 0, s2: 0, sx: 0, sy: 0, st: 0 }; for (var k in d) if (!(k in V)) V[k] = d[k]; },
    update: update,
    draw: function (g, V) {
      var p = pages(); if (!p[tab]) tab = 0; if (tab) DK.put("hell", 0, 0, 320, 240, hell);
      p[tab][1](g, V);
      DK.tabs(p.map(function (q) { return q[0]; }), tab, { bg: "#12040c", on: "#f06048", on2: "#b82c20", off: "#4a1a2c", off2: "#2c0c1a", inkOn: "#fff6e0", inkOff: "#f0a8b0", line: "#200610", icons: ["tama", "tamago", "mon"] });
    },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else REC.tap(id); }
  });
})();
