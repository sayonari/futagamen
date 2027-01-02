/* スパルタンX 2画面目 ―― 塔の見はり番
 *  あそぶ … 上の画面の外まで見える横長の図（左右から来る敵・飛んでくるナイフの高さ），いま することを大きな字で（しゃがめ・とべ・ふりほどけ・ボスのたおし方），
 *           この階の地図（ボスまで），自分とボスの体力，残り時間，塔（いまの階とミスの数）
 *  ボス … 5人のたおし方（1人ずつ 実際にためした結果）      階べつ・きろく … 記録帳（rec.js）
 * 読むだけ（書き込みなし）．番地は games/spartanx/NOTES.md
 */
(function () {
  "use strict";
  var TABS = [["あそぶ", "h_hero"], ["ボス", "h_giant"], ["階べつ", "h_grip"], ["きろく", "h_tom"]], tab = +(DS.q.get("tab") || 0), HPMAX = 0x30;
  var FL = [1, 2, 3, 4, 5].map(function (k) { return { k: k, name: k + "F" }; });
  var save = REC.init({ key: "spartanx_ds", stages: FL, onDeath: function (s) { var k = "d" + (s.stage - 1); s.x[k] = (s.x[k] || 0) + 1; } });
  var prevScore = -1, prevMode = -1, msg = "", msgT = 0;
  RV.theme({ card: "#fff6e0", line: "#b02818", ink: "#3a1a10", sub: "#8a6a50", accent: "#c8281a", dark: "#8a1a10", hi: "#ffd84a", pageInk: "#fff" });
  // ボス：[絵, 名前, 効くわざ, ひとこと]．わざは，5種類を1つずつ くり返して 実際に たおせた時間から選んだ
  var BOSS = [["stick", "棒の 男", "しゃがみ パンチ", "くっついて 足もとを うつ．はなれると 棒が とどく"], ["boom", "ブーメランの 男", "立って キック", "とんでくる 高さを 見て よけ，近づいたら キック"], ["giant", "大男", "しゃがみ パンチ", "ふところに 入り，しゃがんだまま うつ"], ["magic", "魔術師", "しゃがみ パンチ", "ほかの わざは 効かない．しゃがんで うつ"], ["mrx", "ミスターX", "しゃがみ キック", "上は よく ふせがれる．足を けりつづける"]];

  function score(V) { var s = 0; for (var i = 0; i < 6; i++) s = s * 10 + (V["sc" + i] & 15); return s; }
  function time(V) { return (V.t0 & 15) * 1000 + (V.t1 & 15) * 100 + (V.t2 & 15) * 10 + (V.t3 & 15); }
  function on(V) { return V.mode >= 1 && V.mode <= 6 && V.demo === 0 && V.floor < 5 && (V.mode === 2 || !!REC.sess); }
  function hp(v) { return v > HPMAX ? 0 : v; }             // やられると $FF になる
  function p2(V) { return V.turn === 1; } function fl(V) { return p2(V) ? V.floor2 : V.floor; } function lv(V) { return p2(V) ? V.lives2 : V.lives; } function lp(V) { return p2(V) ? V.loop2 : V.loop; }     // 2人用：いま遊んでいる人
  function goLeft(V) { return !(fl(V) & 1); }            // 1・3・5 階は左へ，2・4 階は右へ
  function update(V) {
    var o = on(V), sc = score(V); if (p2(V) && V.mode > 0) { prevScore = -1; return; }      // 2人目の番は 記録しない
    REC.feed({ on: o, score: sc, order: V.loop * 5 + V.floor, stage: V.floor + 1, name: (V.loop ? (V.loop + 1) + "周め " : "") + (V.floor + 1) + "F", lives: V.lives });
    var s = REC.sess;
    if (o && s && V.mode === 2 && prevMode === 2 && prevScore >= 0) { var d = sc - prevScore; if (d >= 100 && d <= 900) { s.x.kill = (s.x.kill || 0) + 1; REC.add("kill"); REC.max("kill1", s.x.kill); msg = "+" + d; msgT = 10; } else if (d >= 1000) { s.x.big = (s.x.big || 0) + 1; REC.add("big"); msg = "+" + d; msgT = 22; } }
    prevScore = o ? sc : -1; prevMode = V.mode;
  }

  // ---- 読み取り ----  物 i（0〜4 敵，5 ボス，6 自分）：$80 状態，$87 種類，$CE・$DF 塔の中の横の場所，$B0 縦
  var KIND = { 0: ["grip", "つかみ男"], 1: ["tom", "小人"], 2: ["knife", "ナイフ男"], 10: ["", "毒ガ"], 12: ["", "玉"], 13: ["", "竜の玉"], 14: ["", "竜"], 15: ["", "つぼ"], 16: ["", "ヘビ"] };
  function sg(p) { return p > 127 ? p - 256 : p; }
  function me(V) { return sg(V.hp2) * 256 + V.hx; }
  function foes(V) { var a = [], i, m = me(V); if (!V.st || V.mode !== 2) return a; for (i = 0; i < 5; i++) { var s = V.st[i], k = V.st[i + 7]; if (!(s & 1) || !KIND[k]) continue; a.push({ i: i, k: k, d: sg(V.wp[i]) * 256 + V.wx[i] - m, y: V.oy[i], out: !!(s & 4) && s & 8, held: !!(s & 4), pose: V.pose[i] }); } return a; }
  function bossD(V) { return V.wx ? sg(V.wp[5]) * 256 + V.wx[5] - me(V) : 999; }
  function bossOn(V) { return V.mode === 2 && V.b85 && V.boss <= HPMAX && Math.abs(bossD(V)) < 140; }
  // ナイフ $3D0＋i（高さ：144＝上・168＝下），$3D4＋i 横，$3EC＋i 飛んでいる．ブーメラン $3F8＋i 状態，$400 横，$404 高さ
  function shots(V) { var a = [], i; if (V.kn) for (i = 0; i < 4; i++) if (V.kf[i]) a.push({ x: V.kn[4 + i] - V.scr, y: V.kn[i], n: "ナイフ" }); if (V.bm) for (i = 0; i < 2; i++) if (V.bm[i] > 1 && V.bm[i] < 5 && V.bm[i + 10] === 1) a.push({ x: V.bm[i + 8] - V.scr, y: V.bm[i + 12], n: "ブーメラン" }); return a; }
  function left(V) { var f = goLeft(V), w = me(V); return Math.max(0, f ? w - 0x50 : 0x6B0 - w); }        // 階のおわりまで

  // ---- 絵 ----
  function meander(g, x, y, w, col) { g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); for (var i = 0; i < w; i += 10) { g.moveTo(x + i, y + 6); g.lineTo(x + i, y); g.lineTo(x + i + 7, y); g.lineTo(x + i + 7, y + 4.5); g.lineTo(x + i + 3, y + 4.5); g.lineTo(x + i + 3, y + 2.5); } g.stroke(); }
  function page() { K.draw(K.cache("page", 320, 240, function (g) { g.fillStyle = "#a02418"; g.fillRect(0, 0, 320, 240); g.fillStyle = "#b8301e"; for (var y = 0; y < 240; y += 16) for (var x = y / 16 & 1 ? -14 : 0; x < 320; x += 28) g.fillRect(x, y, 26, 14); g.fillStyle = "rgba(60,0,0,.25)"; g.fillRect(0, 0, 320, 240); }), 0, 0); }
  function hall(V) {
    var g = DS.g, t = DS.tick, Z = 0.62, C = 160, gy = 60, m = me(V), L = foes(V), i, X = function (d) { return C + d * Z; }; K.box(2, 2, 316, 72, 6, "#9c9cf8", "#ffd84a", 2); g.save(); K.path(g, 4, 4, 312, 68, 4); g.clip();
    g.fillStyle = "#c83020"; g.fillRect(4, 4, 312, 9); g.fillStyle = "#ffe8c0"; g.fillRect(4, 8, 312, 1.4); for (i = -8; i < 9; i++) { var px = X(Math.round(m / 64) * 64 - m + i * 64); g.fillStyle = "#a02010"; g.fillRect(px - 5, 11, 3, 8); g.fillRect(px + 2, 11, 3, 8); } g.fillStyle = "#e89a20"; g.fillRect(4, gy, 312, 5); g.fillStyle = "#7a2010"; g.fillRect(4, gy + 5, 312, 9); meander(g, 6, gy + 7, 308, "#ffb060");
    var a = X(-V.scr), b = X(256 - V.scr); g.fillStyle = "rgba(20,10,60,.42)"; g.fillRect(4, 4, a - 4, 70); g.fillRect(b, 4, 316 - b, 70); g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(a, 4); g.lineTo(a, 74); g.moveTo(b, 4); g.lineTo(b, 74); g.stroke(); g.setLineDash([]);
    var bd = bossD(V), z = 0.9; if (V.b85 && Math.abs(bd) < 260) put(BOSS[fl(V)][0], X(bd), gy, z, bd > 0);
    L.forEach(function (q) { var k = KIND[q.k], x = X(q.d); if (x < -10 || x > 330) return; if (q.out) return; if (k[0]) { put(k[0], x, gy, z, q.d > 0); if (q.k === 2 && (q.pose === 3 || q.pose === 5)) K.t("!", x, gy - 48, 15, "#ffe23c", { a: "c", o: "#a01000", ow: 3 }); } else { var y = 18 + (q.y - 56) * 0.36; g.fillStyle = q.k === 16 || q.k === 15 ? "#2ab04a" : q.k === 14 ? "#e04020" : q.k === 10 ? "#ffd84a" : "#ff9a2a"; g.strokeStyle = "#3a1010"; g.lineWidth = 1.2; g.beginPath(); g.arc(x, Math.min(gy - 4, y), 5, 0, 7); g.fill(); g.stroke(); K.t(k[1], x, Math.max(14, Math.min(gy - 4, y) - 17), 9.5, "#fff", { a: "c", o: "#3a1010", ow: 2.4 }); } });
    put("hero", C, gy, z, !goLeft(V) ? false : true); shots(V).forEach(function (q) { var x = X(q.x), y = q.y < 160 ? gy - 28 : gy - 11; g.fillStyle = "#fff"; g.strokeStyle = "#c81010"; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y, 6, 2.6, 0, 0, 7); g.fill(); g.stroke(); K.arrow(g, x + (q.x > 0 ? -12 : 12), y, q.x > 0 ? 3.14 : 0, 5, t >> 1 & 1 ? "#ffe23c" : "#ff5a3a"); });
    g.restore(); [-1, 1].forEach(function (s) { var n = L.filter(function (q) { return !q.held && q.d * s > 0; }).length, x = s < 0 ? 7 : 285; if (!n) return; K.box(x, 6, 28, 18, 5, "#ffe23c", "#7a1010", 1.4); K.t("" + n, x + (s < 0 ? 19 : 10), 8, 14, "#a01010", { a: "c" }); K.arrow(g, x + (s < 0 ? 8 : 21), 15, s < 0 ? 0 : 3.14, 4.5, "#a01010"); });
  }
  function put(n, x, y, s, flip) { if (!K.has(n)) return; var face = { knife: 1, boom: 1, magic: 1 }[n] ? !flip : flip; K.spr(n, x - ART[n][2] * s / 2, y - ART[n][3] * s, s, { flip: face }); }       // flip＝左を向く
  function strip(a, b, col, art) { K.box(2, 78, 316, 34, 7, "rgba(40,0,0,.5)"); K.box(2, 77, 316, 33, 7, col, "#fff", 2); if (art) K.spr(art, 18, 94, Math.min(0.72, 27 / ART[art][3]), { c: 1 }); K.t(a, 36, 83.5, 20, "#fff", { w: b ? 150 : 274, o: "rgba(60,0,0,.45)", ow: 2.5 }); if (b) K.p(b, 192, 80, 122, 27, 12, "#fff", { v: "m", lh: 1.15 }); }
  function coach(V) {
    var t = DS.tick, L = foes(V), S = shots(V).filter(function (q) { return Math.abs(q.x) < 110; }).sort(function (a, b) { return Math.abs(a.x) - Math.abs(b.x); })[0], held = V.gl + V.gr, red = t >> 1 & 1 ? "#ff3a1a" : "#c8180a", B = BOSS[fl(V)] || BOSS[0];
    if (V.demo) return strip("デモ中", "START で はじまる", "#6a5a9a", "hero"); if (V.mode === 1) return strip((fl(V) + 1) + "階へ！", goLeft(V) ? "左へ すすむ" : "右へ すすむ", "#3a4ac0", "hero"); if (V.mode === 3 || V.mode === 5 || V.mode === 6) return strip((fl(V) + (V.mode === 3 ? 1 : 0) || 5) + "階 クリア！", "のこりの 体力と 時間が 点になる", "#12905a", "hero"); if (V.mode === 4) return strip("ゲームオーバー", "また いどもう", "#5a4a6a", "hero"); if (V.hp > HPMAX) return strip("やられた…", "のこり " + Math.max(0, lv(V) - 1), "#5a4a6a", "hero");
    if (held) return strip("ふりほどけ！", "左右を すばやく こうごに", red, "grip"); if (S) return S.y < 160 ? strip("しゃがめ！", "上の " + S.n, red, bossOn(V) ? B[0] : "knife") : strip("とべ！", "下の " + S.n, red, bossOn(V) ? B[0] : "knife");
    var kn = L.filter(function (q) { return q.k === 2 && (q.pose === 3 || q.pose === 5) && Math.abs(q.d) < 130; })[0]; if (kn) return strip(kn.pose === 3 ? "上に なげる！" : "下に なげる！", kn.pose === 3 ? "しゃがんで よける" : "とんで よける", "#e07a00", "knife"); if (bossOn(V)) return strip(B[2], B[3], "#8a1a90", B[0]);
    if (time(V) <= 300) return strip("いそげ！", "時間が なくなる", red, "hero"); var near = L.filter(function (q) { return !q.held && Math.abs(q.d) < 60; }).sort(function (a, b) { return Math.abs(a.d) - Math.abs(b.d); })[0];
    if (near && near.k === 1) return strip("しゃがんで うつ", "小人は 背が 低い", "#1a7a3a", "tom"); if (near) return strip(near.d < 0 ? "左を むいて うて" : "右を むいて うて", KIND[near.k][1] + "が 近い", "#1a6ac8", KIND[near.k][0] || "hero"); return strip(goLeft(V) ? "左へ すすめ" : "右へ すすめ", "ボスは " + B[1], "#3a4ac0", B[0]);
  }
  function gauge(name, v, y, col, art, dead) { K.spr(art, 16, y + 11, Math.min(0.62, 23 / ART[art][3]), { c: 1 }); K.t(name, 30, y - 1, 10.5, "#8a6a50", { w: 80 }); K.t("" + v, 201, y - 3, 16, dead ? "#a89888" : v <= 12 ? "#e01a0a" : "#3a1a10", { a: "r" }); K.bar(30, y + 12, 172, 10, v / HPMAX, v <= 12 ? (DS.tick >> 2 & 1 ? "#ff3a1a" : "#ff9a7a") : col, "#e4d4b8", "#8a6a50"); }
  function lower(V) {
    var g = DS.g, s = REC.sess, x = 212, i, B = BOSS[fl(V)] || BOSS[0], T = time(V), low = T <= 300; RV.card(2, 115, 206, 33); var f = goLeft(V), w = Math.max(0, Math.min(1, (me(V) - 0x50) / 0x660)), mx = 14 + w * 182; K.t("ボスまで", 10, 117.5, 9.5, "#8a6a50", { w: 50 }); var bd = Math.abs(bossD(V)); K.t(V.mode !== 2 && V.mode !== 3 || bd > 2000 ? "-" : V.b85 && V.boss <= HPMAX ? (bd / 256).toFixed(1) + " 画面" : "たおした！", 200, 117, 11, "#c8281a", { a: "r", w: 70 });
    g.fillStyle = "#c8a878"; g.fillRect(12, 142, 186, 3); g.fillStyle = "#e8482a"; if (f) g.fillRect(mx, 142, 198 - mx, 3); else g.fillRect(12, 142, mx - 12, 3); if (V.b85 && V.wx) K.spr(B[0], Math.max(12, Math.min(198, 14 + (sg(V.wp[5]) * 256 + V.wx[5] - 0x50) / 0x660 * 182)) - 4, 128, 14 / ART[B[0]][3], { flip: false }); K.spr("hero", mx - 3, 128, 14 / ART.hero[3], { flip: f });
    RV.card(2, 152, 206, 60); gauge("じぶん", hp(V.hp), 156, "#d82a1a", "hero"); gauge(B[1], hp(V.boss), 182, "#f09a20", B[0], V.boss > HPMAX);
    RV.card(x, 115, 106, 33, low ? (DS.tick >> 2 & 1 ? "#ffb0a0" : "#ffe0d8") : "#fff6e0"); K.t("のこり時間", x + 7, 117.5, 9.5, "#8a6a50", { w: 50 }); K.t("" + T, x + 99, 126, 19, low ? "#e01a0a" : "#1a5ab0", { a: "r" }); K.t(lp(V) ? (lp(V) + 1) + "周め" : "", x + 7, 133, 10, "#c8281a", { w: 36 });
    RV.card(x, 152, 106, 60); for (i = 4; i >= 0; i--) { var y = 155 + (4 - i) * 11, cur = fl(V) === i, dn = s && s.x["d" + i] || 0, W = 34 + (4 - i) * 4; K.box(x + 30 - W / 2, y, W, 10.4, 2, cur ? "#e8482a" : i < fl(V) ? "#4a8a5a" : "#d8c4a0", "#7a3a20", 0.8); K.t((i + 1) + "F", x + 30, y + 0.4, 9.5, cur || i < fl(V) ? "#fff" : "#8a6a50", { a: "c" }); if (dn) K.t("ミス" + dn, x + 57, y + 0.6, 9, "#c8281a", { w: 26 }); }
    K.t("" + score(V), x + 100, 156, 10.5, "#3a1a10", { a: "r", w: 38 }); K.t("たおした", x + 100, 170, 9, "#8a6a50", { a: "r", w: 40 }); K.t("" + (s && s.x.kill || 0), x + 100, 179, 14, "#c8281a", { a: "r" }); K.t(on(V) ? REC.time(REC.stageTime()) : "-", x + 100, 197, 10.5, "#3a1a10", { a: "r", w: 34 });
    if (msgT > 0) K.t(msg, 160, 22 - (10 - Math.min(10, msgT)), 17, "#ffe23c", { a: "c", o: "#a01000", ow: 4 });
  }
  function drawTitle(V) {
    var g = DS.g, t = DS.tick, i; K.box(2, 2, 316, 118, 8, "#9c9cf8", "#ffd84a", 2); g.save(); K.path(g, 4, 4, 312, 114, 6); g.clip(); g.fillStyle = "#c83020"; g.fillRect(4, 4, 312, 12); g.fillStyle = "#e89a20"; g.fillRect(4, 100, 312, 6); g.fillStyle = "#7a2010"; g.fillRect(4, 106, 312, 14); meander(g, 6, 109, 308, "#ffb060"); BOSS.forEach(function (b, k) { put(b[0], 112 + k * 43, 100, 1.05, true); }); put("hero", 42 + Math.sin(t * 0.05) * 8, 100, 1.4, false); g.restore(); K.t("スパルタンX", 160, 20, 30, "#fff", { a: "c", o: "#c81a10", ow: 7, w: 280 });
    RV.card(2, 125, 156, 44, "#8a1a10", "#ffd84a"); K.t("ハイスコア", 11, 130, 11, "#ffd8b0", { w: 90 }); K.t("" + save.hi, 149, 143, 21, "#fff", { a: "r", w: 136 }); RV.card(162, 125, 156, 44); K.t("たおした 敵", 171, 130, 11, "#8a6a50", { w: 90 }); K.t("" + (save.x.kill || 0), 309, 143, 21, "#c8281a", { a: "r", w: 90 }); RV.card(2, 174, 316, 38); K.p("左右から 来る 敵は，上の 画面に 出る 前に この 図に 見える", 12, 178, 296, 30, 13.5, "#3a1a10", { v: "m", a: "c" });
  }
  function drawBoss(V) {
    var cur = on(V) ? fl(V) : -1; BOSS.forEach(function (b, i) { var y = 2 + i * 42.3, me = i === cur; RV.card(3, y, 314, 39.5, me ? "#ffe8a8" : "#fff6e0", me ? "#ff5a2a" : "#b02818", me ? 3 : 1.6); K.box(8, y + 4, 34, 31.5, 5, "#9c9cf8"); K.spr(b[0], 25, y + 20, Math.min(0.75, 29 / ART[b[0]][3]), { c: 1 }); K.t((i + 1) + "F", 48, y + 4, 12, "#c8281a"); K.t(b[1], 70, y + 4, 12.5, "#3a1a10", { w: 108 }); K.box(184, y + 3.5, 128, 16, 5, "#c8281a"); K.t(b[2], 248, y + 5, 12, "#fff", { a: "c", w: 120 }); K.t(b[3], 48, y + 22.5, 11.5, "#3a1a10", { w: 262 }); });
  }
  DS.dbg = function () { var V = DS.V; return { foes: foes(V), shots: shots(V), boss: bossD(V), bossOn: bossOn(V), left: left(V), me: me(V), save: save, sess: REC.sess }; };
  DS.start({
    assets: { font: "assets/font.png", art: "assets/art.png" },
    font: { rows: ["0123456789A\u0000CDEF", "GHI.-LMNOP\u0000RSTUV", "\u0000\u0000Y"], daku: "none" },
    init: function (V) { var d = { mode: 0, demo: 0, floor: 0, lives: 0, hp: 0, boss: 0, sc0: 0, sc1: 0, sc2: 0, sc3: 0, sc4: 0, sc5: 0, t0: 0, t1: 0, t2: 0, t3: 0, loop: 0, turn: 0, floor2: 0, lives2: 0, loop2: 0, hx: 0, hp2: 0, gl: 0, gr: 0, b85: 0, b8c: 0, scr: 128 }; for (var k in d) if (!(k in V)) V[k] = d[k]; },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--; K.begin(); page(); if (tab === 0) { if (V.mode > 0 && fl(V) < 5) { hall(V); coach(V); lower(V); } else drawTitle(V); } else if (tab === 1) drawBoss(V); else if (tab === 2) RV.stages(on(V) ? fl(V) + 1 : -1, FL, function (k) { return "h_" + BOSS[k - 1][0]; }); else RV.summary([["たおした敵", save.x.kill || 0, "h_grip"], ["1ゲームで", save.x.kill1 || 0, "h_knife"], ["大きな点", save.x.big || 0, "h_giant"]]);
      K.tabs(TABS, tab, { bg: "#5a1008", on: "#ffd84a", onT: "#8a1a10", off: "#c8402a", offT: "#fff", line: "#ffe8c0" });
    },
    tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); else RV.tap(id); }
  });
})();
