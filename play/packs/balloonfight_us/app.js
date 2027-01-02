/* バルーンファイト 2画面目 ―― 空の見はり台
 *  あそぶ … いまの面の図に，雲が光るまでの秒とカミナリ玉のこれからの道，魚の縄張りと居場所，けとばせる敵（空気入れ中・落下中）を重ねる
 *           ボーナス面＝割った風船．バルーントリップ＝画面の外からこれから来る火花と風船の先読み，いまのランクと次のランクまで
 *  コツ … 風船の割り方・魚・カミナリ・トリップ       フェーズ・きろく … 記録帳（rec.js）
 * 読むだけ（書き込みなし）．番地は games/balloonfight/NOTES.md
 */
(function () {
  "use strict";
  var TABS = [["あそぶ", "man"], ["コツ", "bal"], ["フェーズ", "bird"], ["きろく", "birdg"]], tab = +(DS.q.get("tab") || 0);
  var save = REC.init({ key: "balloonfight_ds" }); if (!save.x.th) save.x.th = [];
  var alivePrev = -1, phasePrev = -1, trip = null, pops = [], rn = 0, ahead = null, script = null, nt = null, ltMax = 1;
  RV.theme({ card: "#fffdf6", line: "#e8508a", ink: "#2a2050", sub: "#7a70a0", accent: "#e8508a", dark: "#3a4ac0", hi: "#ffe23c", pageInk: "#fff" });

  function score(V) { return V.d5 * 100000 + V.d4 * 10000 + V.d3 * 1000 + V.d2 * 100 + V.d1 * 10; }
  function bfOn(V) { return V.trip === 0 && V.demo === 0 && V.phase >= 1; }
  function tripOn(V) { return V.trip === 1 && V.demo === 0; }
  function slives(V) { return V.lives > 127 ? V.lives - 256 : V.lives; }
  function alive(V) { var n = 0; for (var i = 0; i < 6; i++) if (V["e" + i] !== 0xFF) n++; return n; }
  function X(V, i) { return V.ob ? V.ob[0x12 + i] : 0; } function Y(V, i) { return V.ob ? V.ob[0x1B + i] : 0; }      // $91＋i，$9A＋i（0・1＝プレイヤー，2〜7＝敵，8＝魚）
  function rankOf(V, sc) { if (!V.rk) return 0; for (var i = 0; i < 50; i++) if (rs(V, i) <= sc) return i + 1; return 50; }
  function rs(V, i) { var s = 0; for (var k = 4; k >= 0; k--) s = s * 10 + (V.rk[i * 5 + k] % 10); return s * 10; }      // $0700 からの 50 位の表（1けたずつ，十の位から）
  function thunder(V) { return Math.max(0, (V.lt - 1) * 128 + (V.fr & 127)) / 60; }        // 雲が光るまでの秒（$B8 は 128 コマで 1 へる）
  function update(V) {
    var o = bfOn(V), sc = score(V); if (o && rn++ % 5 === 0) N.read({ bgBank: 0x1000, mask: [[0, 0, 256, 24]] });
    REC.feed({ on: o, score: sc, order: V.phase, stage: V.phase, name: "フェーズ" + V.phase, lives: slives(V) });
    var s = REC.sess;
    if (o && s) {
      var a = alive(V); if (V.phase === phasePrev && alivePrev >= 0 && a < alivePrev && !V.bonus) { var k = alivePrev - a; s.x.kill = (s.x.kill || 0) + k; REC.add("kill", k); REC.max("kill1", s.x.kill); }
      if (V.phase !== phasePrev) { N.dirty(); ltMax = 1; } alivePrev = a; phasePrev = V.phase; ltMax = Math.max(ltMax, thunder(V)); if (V.bonus) REC.max("bon", V.bc);
    } else { alivePrev = -1; phasePrev = -1; }
    // バルーントリップ：得点が距離．ランクは $0700 からの表と比べて，自分で数える（ゲームの $43 と同じ決め方：$C52F）
    if (tripOn(V)) {
      if (trip && trip.over && sc < trip.s && V.bal !== 0xFF) trip = null; if (!trip && V.bal !== 0xFF) trip = { s: 0, rank: 0, over: false };
      if (trip && !trip.over) { trip.s = sc; trip.rank = rankOf(V, sc) || trip.rank; if (V.bal === 0xFF && trip.s > 0) endTrip(); if (DS.ext && rn++ % 2 === 0) { var p = V.p23 | V.p24 << 8; if (V.ca < 2 && p >= 0xC000) DS.read(p, 90, function (b) { script = b; }); else script = null; } }
    } else if (trip && !trip.over && trip.s > 0) endTrip();
  }
  function endTrip() { trip.over = true; REC.add("trips"); REC.max("tripBest", trip.s); if (trip.rank && trip.rank <= 50 && (!save.x.tripRank || trip.rank < save.x.tripRank)) save.x.tripRank = trip.rank; save.x.th.unshift({ s: trip.s, r: trip.rank <= 50 ? trip.rank : 0 }); save.x.th = save.x.th.slice(0, 5); REC.flush(); }

  // ---- 絵 ----
  function page() { K.draw(K.cache("page", 320, 240, function (g) { var b = g.createLinearGradient(0, 0, 0, 240); b.addColorStop(0, "#6a5ae0"); b.addColorStop(0.6, "#e07ac0"); b.addColorStop(1, "#ffb870"); g.fillStyle = b; g.fillRect(0, 0, 320, 240); g.fillStyle = "rgba(255,255,255,.35)"; [[30, 40], [120, 200], [250, 160], [300, 60], [190, 30]].forEach(function (c) { [[0, 0, 14], [14, 3, 10], [-14, 4, 9]].forEach(function (q) { g.beginPath(); g.arc(c[0] + q[0], c[1] + q[1], q[2], 0, 7); g.fill(); }); }); [["#ff5a7a", 60, 150], ["#ffd23c", 280, 200], ["#5ac8ff", 230, 90], ["#8ae070", 20, 90]].forEach(function (c) { g.fillStyle = c[0]; g.globalAlpha = 0.6; g.beginPath(); g.ellipse(c[1], c[2], 9, 11, 0, 0, 7); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 0.7; g.beginPath(); g.moveTo(c[1], c[2] + 11); g.lineTo(c[1] + 2, c[2] + 26); g.stroke(); g.globalAlpha = 1; }); }), 0, 0); }
  var S = 0.83, X0 = 4, Y0 = 4, CY = 24;
  function sx(x) { return X0 + x * S; } function sy(y) { return Y0 + (y - CY) * S; }
  function solid(x, y) { if (!N.nt || x < 0 || x > 255 || y < 24 || y > 239) return false; var t = N.nt[(y >> 3) * 32 + (x >> 3)]; return t >= 0x30 && t < 0x50; }
  function spark(V, i, n) {                  // カミナリ玉のこれからの道：まっすぐ飛び，画面のはし（x＝2・247，y＝2）と足場ではね返る
    var x = V.sx[i], y = V.sy[i], s = function (h, l) { return (h > 127 ? h - 256 : h) + l / 256; }, vx = s(V.vx[i], V.fvx[i]), vy = s(V.vy[i], V.fvy[i]), p = [[x, y]]; if (!vx && !vy) return p;
    for (var k = 0; k < n; k++) { var nx = x + vx, ny = y + vy; if (nx < 2 || nx > 247) { vx = -vx; p.push([x, y]); } if (ny < 2) { vy = -vy; p.push([x, y]); } if (solid(nx + 4, y + 4)) { vx = -vx; p.push([x, y]); } if (solid(x + 4, ny + 4)) { vy = -vy; p.push([x, y]); } x += vx; y += vy; if (y > 222) break; } p.push([x, y]); return p;
  }
  function fish(g, x, y, s, dir) { g.save(); g.translate(x, y); g.scale(dir * s, s); g.fillStyle = "#ff6a4a"; g.beginPath(); g.ellipse(0, 0, 9, 6, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(-7, 0); g.lineTo(-14, -6); g.lineTo(-14, 6); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(4, -2, 2.4, 0, 7); g.fill(); g.fillStyle = "#1a1a40"; g.beginPath(); g.arc(4.7, -2, 1.2, 0, 7); g.fill(); g.strokeStyle = "#1a1a40"; g.lineWidth = 1; g.beginPath(); g.moveTo(8, 2); g.lineTo(3, 2); g.stroke(); g.restore(); }
  function sky(V) {
    var g = DS.g, t = DS.tick, i; K.box(2, 2, 216, 180, 7, "#0a0a28", "#fff", 2); g.save(); K.path(g, 4, 4, 212, 176, 5); g.clip(); g.imageSmoothingEnabled = true; if (N.bg) g.drawImage(N.bg, 0, CY, 256, 212, X0, Y0, 256 * S, 212 * S);
    if (!V.bonus) {
      var th = thunder(V), nearW = V.my >= 0xA0; if (V.cl && V.cn < 128 && V.cs < 128) { var cx = sx(V.cl[V.cs % 3]), cy = sy(V.cl[3 + V.cs % 3]), hot = th < 4; g.strokeStyle = hot ? (t >> 1 & 1 ? "#fff36a" : "#ff8a2a") : "rgba(255,240,120,.7)"; g.lineWidth = hot ? 3 : 1.6; g.beginPath(); g.arc(cx, cy, 15 + (hot ? t & 3 : 0), 0, 7); g.stroke(); K.t("⚡" + Math.ceil(th), cx, cy - 6, hot ? 14 : 11, "#fff36a", { a: "c", o: "#3a2000", ow: 3 }); }
      var zx = sx(0x40), zw = (0xB1 - 0x40 + 16) * S, zy = sy(0xC0); g.fillStyle = nearW && t >> 1 & 1 ? "rgba(255,70,70,.45)" : "rgba(255,90,90,.2)"; g.fillRect(zx, zy, zw, sy(224) - zy); g.strokeStyle = "rgba(255,130,120,.8)"; g.lineWidth = 1; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(zx, zy); g.lineTo(zx + zw, zy); g.stroke(); g.setLineDash([]); fish(g, sx(V.fx + 8), V.fy < 0xCC ? sy(V.fy + 8) : sy(228), 0.8, 1);
      if (V.sk) for (i = 0; i < 2; i++) if (V.sk[i] < 128) { var p = spark(V, i, 230); g.strokeStyle = "#7af0ff"; g.lineWidth = 1.8; g.setLineDash([4, 4]); g.lineDashOffset = -t * 1.4; g.beginPath(); p.forEach(function (q, k) { if (k) g.lineTo(sx(q[0] + 4), sy(q[1] + 5)); else g.moveTo(sx(q[0] + 4), sy(q[1] + 5)); }); g.stroke(); g.setLineDash([]); g.strokeStyle = "#fff36a"; g.lineWidth = 2; g.beginPath(); g.arc(sx(p[0][0] + 4), sy(p[0][1] + 5), 8 + (t >> 1 & 1), 0, 7); g.stroke(); }
      for (i = 0; i < 6; i++) if (V["e" + i] === 1) { var ex = sx(X(V, i + 2) + 8), ey = sy(Y(V, i + 2) + 12); g.strokeStyle = t >> 1 & 1 ? "#7aff8a" : "#fff"; g.lineWidth = 2.2; g.beginPath(); g.arc(ex, ey, 12, 0, 7); g.stroke(); K.arrow(g, ex, ey - 19 - Math.abs(Math.sin(t * 0.5)) * 3, 1.57, 6, "#7aff8a"); }
    }
    if (V.oam) N.sprites(g, V.oam, sx, sy, S, 0); g.restore(); g.imageSmoothingEnabled = false;
  }
  function strip(a, b, fill, art, col) { RV.card(2, 185, 216, 27, fill, "#fff", 1.6); if (art) K.spr(art, 15, 198.5, art.indexOf("sp") === 0 ? 2 : 0.95, { c: 1 }); K.t(a, 28, 191, 13.5, col || "#fff", { w: b ? 88 : 184 }); if (b) K.t(b, 211, 192.5, 11.5, col || "#fff", { a: "r", w: 92 }); }
  function coach(V) {
    var t = DS.tick, i, n = 0, me = V.bal !== 0xFF && V.bal, my = Y(V, 0), mx = X(V, 0), sp = V.sk && (V.sk[0] < 128 || V.sk[1] < 128); for (i = 0; i < 6; i++) if (V["e" + i] === 1) n++;
    if (V.demo) return strip("デモ中", "START で はじまる", "#5a6090", "man"); if (V.bonus) return strip("風船を ぜんぶ！", V.bc + " こ 取った", "#e8508a", "bal"); if (V.bal === 0xFF || V.bal === 0) return strip("やられた…", "のこり " + Math.max(0, slives(V)), "#7a3a5a", "man1"); if (!alive(V)) return strip("フェーズ クリア！", "", "#12a04e", "man");
    if (my >= 0x9C && mx >= 0x38 && mx <= 0xB9) return strip("魚が ねらう！", "上へ にげよう", t >> 1 & 1 ? "#ff3a3a" : "#c02040", "man"); if (sp) return strip("カミナリ玉！", "水色の線から はなれて", "#1a6ad8", "sp0"); if (n) return strip("いま けとばせ！", "風船の 無い敵 " + n, "#12a04e", "bird");
    if (thunder(V) < 5) return strip("雲が 光るぞ！", "玉が とんでくる", "#d88a00", "sp0"); return strip("上から ぶつかろう", V.bal === 1 ? "風船 あと1つ" : "魚と 雲に 注意", "#3a4ac0", "bird");
  }
  function heart(x, y, on) { K.spr("bal", x, y, 1.1, { c: 1, al: on ? 1 : 0.22 }); }
  function side(V) {
    var x = 222, w = 95, s = REC.sess, i, a = alive(V), rec = REC.stageRec(V.phase); RV.card(x, 2, w, 40, "#3a4ac0", "#fff", 1.8); K.t(V.bonus ? "ボーナス" : "フェーズ", x + 8, 7, 10, "#cfd8ff", { w: 52 }); K.t("" + V.phase, x + w - 8, 8, 28, "#ffe23c", { a: "r" }); for (i = 0; i < Math.min(3, Math.max(0, slives(V))); i++) K.spr("man", x + 7 + i * 13, 20, 0.7);
    RV.card(x, 47, w, 32); K.t("じぶん", x + 8, 57, 10.5, "#7a70a0", { w: 34 }); for (i = 0; i < 2; i++) heart(x + 57 + i * 22, 63, V.bal !== 0xFF && i < V.bal);
    RV.card(x, 84, w, 66); if (V.bonus) { K.t("取った風船", x + 8, 90, 11, "#7a70a0", { w: 80 }); K.t("" + V.bc, x + w - 10, 104, 34, "#e8508a", { a: "r" }); K.t("最高 " + (save.x.bon || 0), x + 8, 133, 10, "#7a70a0", { w: 50 }); } else { K.t("敵 あと", x + 8, 89, 10.5, "#7a70a0", { w: 46 }); K.t("" + a, x + w - 8, 86, 15, "#e8508a", { a: "r" }); for (i = 0; i < 6; i++) { var e = V["e" + i], ex = x + 18 + i % 3 * 29, ey = 114 + (i / 3 | 0) * 22; if (e === 0xFF) { K.box(ex - 7, ey - 7, 14, 14, 7, "#eee8f4"); continue; } if (e === 1) K.box(ex - 12, ey - 10, 24, 21, 5, DS.tick >> 1 & 1 ? "#b8ffc0" : "#e0ffe4", "#12a04e", 1.4); K.spr(["bird", "birdg", "birdy"][(V.kd ? V.kd[i + 2] : 0) % 3], ex, ey, 0.82, { c: 1, al: e === 0 ? 0.35 : 1 }); } }
    RV.card(x, 155, w, 57); if (!V.bonus) { var th = thunder(V), hot = th < 5; K.t("カミナリ", x + 8, 159.5, 10, "#7a70a0", { w: 42 }); K.t(Math.ceil(th) + " 秒", x + w - 8, 157.5, 14, hot ? "#d85a00" : "#2a2050", { a: "r", w: 40 }); K.bar(x + 8, 174, w - 16, 6, th / ltMax, hot ? "#ff8a2a" : "#ffd23c", "#ece4f4"); } K.t("" + score(V), x + w - 8, 182, 13, "#2a2050", { a: "r", w: w - 16 }); K.t(bfOn(V) ? REC.time(REC.stageTime()) : "-", x + 8, 197, 10.5, "#7a70a0", { w: 34 }); K.t("最速 " + REC.time(rec.t), x + w - 8, 197, 10.5, "#e8508a", { a: "r", w: 44 });
  }
  // ---- バルーントリップ ----
  function columns(V) {                      // これから来る物：[x（画面の左の外＝負）, y, 種類]．$C3BF と同じ読み方で，道の台本を先まで読む
    var a = [], b = script; if (!b || V.ca >= 2) return a; var col = 0, i = 0, left = (2 - V.ca) * 32 - (V.c9 & 31), sub = 8 - (V.t17 & 7); while (i < b.length && col < Math.min(28, left)) { var v = b[i++]; if (!v) { col++; continue; } var k = v & 0xC0; if (k === 0x80) a.push([-8 * col - 8 + (V.t17 & 7) * 0 - 0, (v << 3) & 255, 1]); else if (k === 0) a.push([-8 * col - 8, v << 3 & 255, 0]); else col++; } return a;
  }
  function drawTrip(V) {
    var g = DS.g, t = DS.tick, i, z = 0.6, L = 262, sc = trip && trip.over ? trip.s : score(V), XX = function (x) { return 4 + (x + L) * z; }, YY = function (y) { return 5 + (y - 16) * z; }, best = save.x.tripBest || 0;
    K.box(2, 2, 316, 134, 8, "#0a0a28", "#fff", 2); g.save(); K.path(g, 4, 4, 312, 130, 6); g.clip(); for (i = 0; i < 40; i++) { g.fillStyle = "rgba(255,255,255,.4)"; g.fillRect((i * 83 + t * 0.5) % 312 + 4, i * 47 % 110 + 6, 1, 1); } g.fillStyle = "#2a5ae0"; g.fillRect(4, YY(216), 312, 30); g.fillStyle = "#8ac0ff"; for (i = 0; i < 40; i++) g.fillRect(4 + (i * 9 + t * 0.6) % 316, YY(216) + (i & 1), 5, 1.4);
    g.fillStyle = "rgba(255,226,60,.1)"; g.fillRect(4, 4, XX(0) - 4, 130); g.strokeStyle = "#ffe23c"; g.lineWidth = 1.5; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(XX(0), 4); g.lineTo(XX(0), 134); g.stroke(); g.setLineDash([]); K.t("これから 来る", 10, 8, 11, "#ffe23c"); K.t("画面の 中", XX(0) + 6, 8, 11, "#fff");
    var c = columns(V); if (!c.length && !(trip && trip.over)) K.p(V.ca >= 2 ? "ここから先は 毎回 ちがう" : "", 10, 58, 140, 30, 12, "#cfd8ff", { a: "c" }); c.forEach(function (q) { if (q[2]) K.spr("bal", XX(q[0] + 8), YY(q[1] + 8), 0.95, { c: 1 }); else K.spr("sp" + (t >> 1 & 3), XX(q[0] + 4), YY(q[1] + 5), 1.1, { c: 1 }); });
    if (V.sk) for (i = 0; i < 20; i++) if (V.sk[i] < 128 && V.sy[i] < 0xE8) K.spr("sp" + (t >> 1 & 3), XX(V.sx[i] + 4), YY(V.sy[i] + 5), 1.1, { c: 1 }); if (V.tb) for (i = 0; i < 8; i++) if (V.tb[i] < 128) K.spr("bal", XX(V.tx[i] + 8), YY(V.ty[i] + 8), 0.95, { c: 1 });
    if (V.bal !== 0xFF) K.spr(V.bal === 1 ? "man1" : "man", XX(X(V, 0) + 8), YY(Y(V, 0) + 12), 0.8, { c: 1 }); g.restore();
    var rk = trip ? trip.rank : 0, nx = rk > 1 && V.rk ? (sc < rs(V, 49) ? rs(V, 49) : rs(V, rk - 2)) : 0; RV.card(2, 141, 122, 71, "#3a4ac0", "#fff", 1.8); K.t(trip && trip.over ? "けっか" : "いまのランク", 11, 146, 11, "#cfd8ff", { w: 104 }); K.t(rk ? "" + rk : "-", 78, 159, 34, "#ffe23c", { a: "r" }); K.t("位", 82, 178, 14, "#fff"); K.t(rk === 1 ? "いちばん！" : nx ? "つぎまで あと " + Math.max(10, nx - sc + 0) + " 点" : "", 11, 197, 10.5, "#fff", { w: 106 });
    RV.card(128, 141, 98, 71); K.t("とんだ距離", 136, 146, 10.5, "#7a70a0", { w: 82 }); K.t("" + sc, 218, 158, 22, "#2a2050", { a: "r", w: 84 }); K.t(sc >= best && sc ? "自己ベスト！" : "ベスト " + best, 218, 186, 11.5, sc >= best && sc ? "#e8508a" : "#7a70a0", { a: "r", w: 84 });
    RV.card(230, 141, 88, 71); K.t("つづけて 取る", 238, 146, 10.5, "#7a70a0", { w: 74 }); K.t("" + V.bs, 285, 158, 28, "#e8508a", { a: "r" }); K.t("/20", 288, 171, 12, "#7a70a0"); K.p("20こで ボーナス", 238, 192, 74, 14, 10.5, "#2a2050");
  }
  function drawTitle(V) {
    var g = DS.g, t = DS.tick, i; K.box(2, 2, 316, 112, 8, "#0a0a28", "#fff", 2); g.save(); K.path(g, 4, 4, 312, 108, 6); g.clip(); for (i = 0; i < 40; i++) { g.fillStyle = "rgba(255,255,255,.5)"; g.fillRect(i * 83 % 312 + 4, i * 47 % 90 + 6, 1, 1); } g.fillStyle = "#2a5ae0"; g.fillRect(4, 98, 312, 20); for (i = 0; i < 3; i++) K.spr(["bird", "birdg", "birdy"][i], 330 - (t * 1.3 + i * 110) % 370, 52 + Math.sin(t * 0.12 + i * 2) * 16, 1.3, { c: 1 }); K.spr("man", 60 + Math.sin(t * 0.03) * 30, 58 + Math.sin(t * 0.15) * 14, 1.7, { c: 1 }); fish(g, 180 + Math.sin(t * 0.04) * 90, 104 - Math.max(0, Math.sin(t * 0.11)) * 14, 1.2, Math.cos(t * 0.04) > 0 ? 1 : -1); K.t("BALLOON FIGHT", 160, 8, 22, "#ffb02a", { a: "c", o: "#7a2a00", ow: 4, w: 290 }); g.restore();
    RV.card(2, 119, 156, 45, "#3a4ac0", "#fff"); K.t("バルーンファイト", 11, 124, 11, "#cfd8ff", { w: 100 }); K.t("" + save.hi, 149, 137, 20, "#fff", { a: "r", w: 136 }); RV.card(162, 119, 156, 45); K.t("バルーントリップ", 171, 124, 11, "#7a70a0", { w: 100 }); K.t("" + (save.x.tripBest || 0), 309, 137, 20, "#2a2050", { a: "r", w: 90 }); K.t(save.x.tripRank ? save.x.tripRank + "位" : "", 171, 143, 12, "#e8508a");
    RV.card(2, 169, 316, 43); K.spr("bal", 20, 190, 1.6, { c: 1 }); K.p("C の トリップでは，画面の 外から 来る 火花と 風船が 先に 見える", 40, 173, 270, 35, 13, "#2a2050", { v: "m" });
  }
  function drawTips() {
    var t = DS.tick; [["風船は 上から われる", "相手より 高い所から ぶつかる．地面で 空気を 入れている間は，横からでも けとばせる", "bird", "#e8508a"], ["魚は 水の 近くで まっている", "赤い 帯の 中で 水面に 近づくと とびつく．足場の はしで たたかうと 安全", "", "#d84a30"], ["雲を ほうっておくと カミナリ玉", "雲が 光ると 玉が とびだす．足場と 画面の はしで はね返るので，道の 線を 見て よけよう", "sp0", "#d88a00"], ["トリップは A を こまめに", "B の 連続より A の 1回ずつで 高さを たもつ．風船を 20こ つづけて 取ると ボーナス", "bal", "#3a4ac0"]].forEach(function (q, i) { var y = 3 + i * 52.5; RV.card(3, y, 314, 49, "#fffdf6", q[3], 2); K.box(9, y + 6, 36, 37, 6, "#0a0a28"); if (i === 1) fish(DS.g, 28, y + 27 - Math.abs(Math.sin(t * 0.2)) * 8, 1, 1); else K.spr(q[2] === "sp0" ? "sp" + (t >> 1 & 3) : q[2], 27, y + 24.5, q[2] === "sp0" ? 2.6 : 1.4, { c: 1 }); K.t(q[0], 53, y + 5, 14, q[3], { w: 258 }); K.p(q[1], 53, y + 22, 258, 25, 11, "#2a2050", { lh: 1.15 }); });
  }
  function drawRecord() {
    RV.summary([["倒した敵", save.x.kill || 0, "bird"], ["1ゲームで", save.x.kill1 || 0, "birdg"], ["ボーナス風船", save.x.bon || 0, "bal"], ["トリップ", save.x.tripBest || 0, "man"], ["ランク", save.x.tripRank ? save.x.tripRank + "位" : "-"]]);
  }

  DS.dbg = function () { var V = DS.V; return { thunder: thunder(V), rank: V.rk ? rankOf(V, score(V)) : 0, trip: trip, cols: columns(V), alive: alive(V), sparks: V.sk ? [0, 1].map(function (i) { return V.sk[i] < 128 ? spark(V, i, 230) : null; }) : [], save: save, sess: REC.sess }; };
  DS.start({
    assets: { font: "assets/font.png", art: "assets/art.png" }, font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ"], daku: "none" },
    init: function (V) { var d = { trip: 0, demo: 0, phase: 0, lives: 0, rank: 0, bal: 0xFF, bonus: 0, lt: 1, fr: 0, cn: 255, cs: 255, fx: 64, fy: 0xCC, fs: 255, ft: 255, two: 0, bal2: 255, l2: 255, bl: 0, bc: 0, bs: 0, bx: 0, ca: 9, c9: 0, p23: 0, p24: 0, npl: 0, t17: 0 }, k, i; for (k in d) if (!(k in V)) V[k] = d[k]; for (i = 1; i < 6; i++) V["d" + i] = V["d" + i] || 0; for (i = 0; i < 6; i++) if (V["e" + i] === undefined) V["e" + i] = 255; },
    update: update,
    draw: function (g, V) {
      K.begin(); page(); if (tab === 0) { if (V.trip && !V.demo) drawTrip(V); else if (V.phase >= 1) { sky(V); side(V); coach(V); } else drawTitle(V); } else if (tab === 1) drawTips(); else if (tab === 2) { var L = Object.keys(save.st).sort(function (a, b) { return a - b; }).map(function (k) { return { k: k, name: "フェーズ" + k }; }); if (L.length > 5) RV.stages(bfOn(V) ? V.phase : -1, L); else { RV.stages(bfOn(V) ? V.phase : -1, L.concat([1, 2, 3, 4, 5].filter(function (n) { return !save.st[n]; }).map(function (n) { return { k: n, name: "フェーズ" + n }; })).slice(0, 5)); } } else drawRecord();
      K.tabs(TABS, tab, { bg: "#3a2a90", on: "#ffe23c", onT: "#c02060", off: "#e8508a", offT: "#fff", line: "#fff" });
    },
    tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); else RV.tap(id); }
  });
})();
