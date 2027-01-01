/* 悪魔城ドラキュラ 2画面目 ―― 狩人の手引き
 *  ぼうけん … 上の画面の2つ半の広さで，本物の部屋・いまいる敵・かくし宝・こわれる壁を出す図．いま することを大きな字で．サブウェポンの説明（前に持っていた物へ戻せる）
 *  ちず … 18 ステージの全体図（かくし宝の出し方，壁の中身，ロウソクの武器，出口，現在地）   ボス … 7戦の「あと何発・ねらう所・効く武器」   どうぐ … 品物のはたらきと，むちの強化・ショットの出し方
 * 書き込み：サブウェポンを戻すときだけ（$64・$15B・$141．拾ったときにゲームがする事と同じ）．番地と表は games/akumajou/NOTES.md
 */
(function () {
  "use strict";
  var TABS = [["ぼうけん", "simon"], ["ちず", "candle"], ["ボス", "b0"], ["どうぐ", "water"]], tab = +(DS.q.get("tab") || 0), pick = DS.q.get("st") ? +DS.q.get("st") : -1, sel = -1, spin = 0;
  var SUB = [{ id: 8, art: "dagger", n: "短剣", t: "まっすぐ 速い", c: 1 }, { id: 9, art: "boom", n: "ブーメラン", t: "帰りにも 当たる", c: 1 }, { id: 13, art: "axe", n: "オノ", t: "上の敵に とどく", c: 1 }, { id: 11, art: "water", n: "聖水", t: "地面で もえる", c: 1 }, { id: 15, art: "watch", n: "時計", t: "敵を 止める", c: 5 }];
  var TRE = ["bag", "up", "crown", "chest", "moai"], TREN = ["1000点", "1UP", "2000点", "2000点", "4000点"], HOW = ["何も おさず 2秒 立つ", "その場で しゃがむ", "壁に むかって 2秒 歩く", "そこを 通る"];
  var ITEM = { 3: "whip", 4: "h2", 5: "pork", 8: "dagger", 9: "boom", 10: "rosary", 11: "water", 12: "two", 13: "axe", 14: "potion", 15: "watch" }, ITN = { 4: "大きなハート", 5: "肉", 12: "ショット", 1: "たから", 14: "とうめいの薬" };
  function itemArt(v) { return (v & 15) === 1 ? "bag" : ITEM[v & 15]; }
  // ボス：名前，面の番号，1発の強さを割る数（ふつうのとき），ねらい方，おすすめ．games/akumajou/verify_boss.py で当てて数えた
  var BOSS = [{ n: "大コウモリ", s: 3, art: "b0", d: 1, tip: "下りてきたら うつ", best: [13, 15] }, { n: "メドゥーサ", s: 6, art: "b1", d: 2, tip: "時計で 止めて うつ", best: [15, 11] }, { n: "ミイラ男たち", s: 9, art: "b2", d: 4, tip: "はしに よって 1人ずつ", best: [9, 11] }, { n: "フランケン", s: 12, art: "b3", d: 2, tip: "ノミ男でなく 大きい方", best: [11, 9] }, { n: "死神", s: 15, art: "b4", d: 2, tip: "飛ぶカマを むちで 消す", best: [9, 11] }, { n: "伯爵", s: 18, art: "b5", d: 2, tip: "ジャンプして 頭だけを うつ", best: [9, 13] }, { n: "伯爵の 本性", s: 18, art: "b6", d: 4, tip: "頭を うつ．聖水は 体にも", best: [11, 9] }];
  // ちずの置き方：表のステージ番号 → 段ごとの [面の番号, 部屋, 始めの x, 幅]
  var PARTS = [null, [[0, 0, 0, 768], [1, 0, 0, 768], [1, 0, 768, 768]], [[2, 1, 0, 512], [2, 0, 0, 512]], [[3, 0, 0, 768]], [[4, 1, 0, 512], [4, 0, 256, 256]], [[5, 1, 0, 768], [5, 0, 0, 768]], [[6, 1, 0, 768], [6, 0, 0, 768]], [[7, 1, 0, 768], [7, 0, 0, 768]], [[8, 1, 480, 800], [8, 0, 0, 768]], [[9, 0, 0, 768], [9, 0, 768, 768]], [[10, 0, 0, 768], [10, 0, 768, 768]], [[11, 0, 0, 768], [11, 0, 768, 768]], [[12, 0, 0, 512], [12, 0, 512, 512]], [[13, 1, 0, 1280], [13, 0, 0, 512]], [[14, 1, 0, 1280], [14, 0, 992, 288]], [[15, 1, 0, 1024], [15, 0, 240, 784]], [[16, 0, 0, 768], [16, 0, 768, 768]], [[17, 1, 0, 768], [17, 0, 0, 768]], [[18, 1, 0, 768], [18, 0, 256, 512]]];
  var HIT = [16, 8, 12, 8, 8, 4];      // 1回当たると減る体力（$E7C3）．[13面から・2周目, 7〜12面, 1〜6面] × [ふつう, やさしい]
  var had = {}, msg = "", msgT = 0, flash = 0, lastF = 1, maps = {};
  function say(s) { msg = s; msgT = 30; }
  function easy(V) { return V.opt & 1; }
  function playing(V) { return V.mode === 5 && V.sub === 6; }
  function inGame(V) { return V.mode >= 4 && V.mode !== 7 && V.mode !== 13 && V.mode !== 17 && V.stage < 19; }
  function shown(s) { return Math.max(1, s); }
  function hex(n) { return n.toString(16); }
  function me(V) { return { x: V.xl + V.xh * 256, y: V.y }; }
  function cam(V) { return V.sl + V.sh * 256; }
  function curSub(V) { for (var i = 0; i < 5; i++) if (SUB[i].id === V.weapon) return i; return -1; }
  function canTake(V) { var b = V.loop || V.stage >= 12 ? 0 : V.stage >= 7 ? 2 : 4; return Math.max(0, Math.ceil(V.hp / HIT[b + easy(V)]) - 1); }
  function power(V, b, sub) { return (sub === 8 || sub === undefined && !V.whip ? 6 : 8) / (easy(V) ? 1 : BOSS[b].d); }
  function bossNo(V) { if (V.stage === 18) return V.form ? 6 : 5; for (var i = 0; i < 5; i++) if (BOSS[i].s === V.stage) return i; return -1; }
  function fighting(V) { return playing(V) && V.bossOn && bossNo(V) >= 0; }
  function swap(V, i) {
    var w = SUB[i]; if (!playing(V) || V.pause) return say("いまは かえられません"); if (V.weapon === w.id) return say("いま もっている"); if (!had[w.id]) return say("まだ ひろっていない");
    DS.writes((easy(V) ? [] : [[0x64, 0]]).concat([[0x15B, w.id], [0x141, 0x80]])); flash = 8; say(w.n + "に もどした！"); if (DS.buzz) DS.buzz(15);
  }
  function update(V) {
    if (V.mode === 1 || V.mode === 2 || V.mode === 17 || !V.weapon) had = {}; else if (playing(V) && curSub(V) >= 0) had[V.weapon] = 1;
    if (V.fr0) lastF = V.fr0;
  }
  // ---- 部屋の絵 ----
  function room(s, r) { return AK.rooms[s] && AK.rooms[s][r]; }
  function mapImg(k) { var im = DS.img["map" + k]; return im && im.width ? im : null; }
  // 部屋の中で，入れる所だけ（ほかは別の部屋の控えで，意味のない絵になる）
  var ONLY = { "3.0": [0, 768], "4.0": [256, 512], "8.1": [480, 1280], "14.0": [992, 1280], "15.0": [240, 1024], "18.0": [256, 768] };
  function span(s, r) { return ONLY[s + "." + r] || [0, room(s, r)[2]]; }
  function land(s, r, x, w, dx, dy, z) { var q = room(s, r), im = q && mapImg(q[0]); if (!im) return; var o = span(s, r), x0 = Math.max(o[0], x), x1 = Math.min(o[1], x + w); if (x1 > x0) { DS.g.imageSmoothingEnabled = z < 1; DS.g.drawImage(im, x0, q[1], x1 - x0, 176, dx + (x0 - x) * z, dy, (x1 - x0) * z, 176 * z); } }
  function foot(n, x, y, z, flip, al) { var a = ART[n]; if (!a) return false; K.spr(n, x + (flip ? -(a[4] + a[2]) : a[4]) * z, y + a[5] * z, z, { flip: flip, al: al }); return true; }
  function badge(art, x, y, big, kind) { var a = ART[art], g = DS.g, z = big / Math.max(a[2], a[3]); g.beginPath(); g.arc(x, y, big * 0.7, 0, 7); g.fillStyle = kind === "t" ? "#ffe23c" : kind === "w" ? "#ffb89a" : "#e8f0ff"; g.fill(); g.lineWidth = 1.5; g.strokeStyle = kind === "t" ? "#a01818" : kind === "w" ? "#7a1a10" : "#2a3a8a"; g.stroke(); K.spr(art, x, y, z, { c: 1 }); }
  // その面に残っている「見つける物」．kind：t＝かくし宝，w＝こわれる壁，c＝ロウソク
  function finds(V, s, live) {
    var L = [], lp = V.loop > 0;
    AK.treasures[s].forEach(function (q, i) { if (q[4] && !lp) return; if (live && V.got >> i & 1) return; L.push({ k: "t", r: q[0], x: q[1], y: q[2], art: TRE[q[5]], how: q[3], n: TREN[q[5]], second: q[4] }); });
    AK.walls[s].forEach(function (q) { if (!q[3] || q[4] && !lp) return; if (live && V.broke >> q[5] & 1) return; L.push({ k: "w", r: q[0], x: q[1], y: q[2], art: itemArt(q[3]), v: q[3] }); });
    AK.candles[s].forEach(function (C, r) { C.forEach(function (c) { if ((c[2] & 15) === 4) return; if (live && V.cols && V.cols[(c[0] >> 6) + 1] & (r ? 15 : 240)) return; L.push({ k: "c", r: r, x: c[0], y: c[1], art: ITEM[c[2] & 15], v: c[2] }); }); });
    return L;
  }
  function foes(V) {
    var L = [], i; if (!V.et || !inGame(V)) return L; var k = room(V.stage, 0)[0];
    for (i = 4; i < 28; i++) {
      var t = V.et[i] & 127, f = V.ef[i]; if (!t || !f || V.eh[i] & 128 || t === 0x27 || t === 0x28 || t >= 0x30) continue;
      var x = V.ex[i] + (V.eh[i] & 1 ? V.ex[i] >= 128 ? -256 : 256 : 0), a = t === 0x2F ? itemArt(V.ei[i]) || "h1" : "e" + k + "_" + hex(f); if (t === 0x2F && !(V.ei[i] & 15)) a = "h1";
      if (i >= 20 && i < 23 && t !== 0x2F) a = { 0: "dagger", 1: "boom", 3: "water", 5: "axe" }[V.ei[i]] || a;
      L.push({ x: x + cam(V), y: V.ey[i], art: a, flip: V.ed[i] & 1, item: t === 0x2F, t: t });
    } return L;
  }
  // ---- ぼうけん ----
  function wide(V) {
    var g = DS.g, s = V.stage, r = room(s, V.room) ? V.room : 0, o = span(s, r), z = 0.5, W = 632, m = me(V), x = o[1] - o[0] < W ? (o[0] + o[1] - W) / 2 : Math.max(o[0], Math.min(o[1] - W, m.x - 316)), t = DS.tick;
    var X = function (v) { return 2 + (v - x) * z; }, Y = function (v) { return 2.5 + (v - 48) * z; };
    K.box(1, 1, 318, 91, 5, "#120a20", "#e8b848", 2); g.save(); K.path(g, 2.5, 2.5, 315, 88, 4); g.clip(); land(s, r, x, W, 2, 2.5, z);
    g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 1; g.strokeRect(X(cam(V)), 3.5, 128, 86);
    finds(V, s, true).forEach(function (f) { if (f.r !== r) return; var u = X(f.x); if (u < -10 || u > 330) return; badge(f.art, u, Y(f.k === "t" ? Math.min(f.y, 205) : f.y) + Math.sin(t * 0.25 + f.x) * 1.2, f.k === "c" ? 10 : 13, f.k); });
    foes(V).forEach(function (f) { var u = X(f.x); if (u < -30 || u > 350) return; if (!foot(f.art, u, Y(f.y), 0.62, f.flip) && !f.item) { g.fillStyle = "#ff5a3a"; g.beginPath(); g.arc(u, Y(f.y), 3.5, 0, 7); g.fill(); } });
    foot("s" + hex(lastF), X(m.x), Y(m.y), 0.72, V.face & 1); K.arrow(g, X(m.x), Y(m.y) - 20 + (t >> 1 & 1) * 1.5, 1.57, 5.5, "#ffe23c"); g.restore();
  }
  function strip(a, b, col, art) { K.box(2, 97, 316, 33, 7, "rgba(0,0,0,.4)"); K.box(2, 96, 316, 32, 7, col, "#fff", 2); if (art && ART[art]) K.spr(art, 21, 112, Math.min(1.7, 25 / ART[art][3], 29 / ART[art][2]), { c: 1 }); var w = Math.min(b ? 160 : 272, K.tw(a, 18.5)); K.t(a, 40, 102.5, 18.5, "#fff", { w: w + 1, o: "rgba(0,0,0,.45)", ow: 2.5 }); if (b) K.p(b, 48 + w, 98, 264 - w, 28, 13.5, "#fff", { v: "m", lh: 1.15 }); }
  function dir(dx, dy) { var v = dy < -34 ? "上" : dy > 40 ? "下" : ""; return Math.abs(dx) < 18 ? v || "ここ" : (dx < 0 ? "左" : "右") + v; }
  function near(V) { var m = me(V), L = finds(V, V.stage, true).filter(function (f) { return f.r === V.room && f.k !== "c"; }); L.forEach(function (f) { f.d = Math.abs(f.x - m.x) + Math.abs(f.y - m.y) * 0.5; }); return L.sort(function (a, b) { return a.d - b.d; }); }
  function coach(V) {
    var red = DS.tick >> 1 & 1 ? "#d82a1a" : "#a81810", i = curSub(V), m = me(V); if (msgT > 0) return strip(msg, "", "#1a7a9a", i >= 0 ? SUB[i].art : "simon");
    if (V.mode === 1 || V.mode === 17 || V.mode === 0) return strip("START で はじまる", "SELECT で やさしいに できる", "#4a3a9a", "simon"); if (V.mode === 2) return strip("デモ中", "START を おす", "#5a4a8a", "simon"); if (V.mode === 7 || V.mode === 13) return strip("ゲームオーバー", "CONTINUE で 続きから", "#5a4a8a", "simon");
    if (V.mode === 4) return strip("城へ むかう", "", "#4a3a9a", "simon"); if (V.mode === 12) return strip("ステージ クリア！", "", "#1a7a4a", "orb"); if (V.mode === 6) return strip("もう一度！", "", "#5a4a8a", "simon");
    if (fighting(V)) { var b = bossNo(V), B = BOSS[b], h = V.bhp + V.bhl / 256; return h <= 0 ? strip("たおした！", "赤い玉を とろう", "#1a7a4a", "orb") : strip("あと " + Math.ceil(h / power(V, b)) + "発！", B.tip, "#8a1a90", B.art); }
    var N = near(V), n = N[0], P = N.filter(function (f) { return f.v === 5; })[0], left = canTake(V), T = (V.th >> 4) * 1000 + (V.th & 15) * 100 + (V.tl >> 4) * 10 + (V.tl & 15);
    if (T && T < 30 && playing(V)) return strip("いそげ！", "のこり時間が ない", red, "watch"); if (left <= 1 && P) return strip("壁に 肉がある！", dir(P.x - m.x, P.y - m.y) + "の 壁を むちで うつ", "#c05a10", "pork"); if (left === 0) return strip("つぎで たおれる！", "ロウソクは 安全な所だけ", red, "simon");
    if (n && n.k === "t" && n.d < 130) return strip(n.d < 26 ? HOW[n.how] : "かくし宝！", n.d < 26 ? n.n + "が 出る" : dir(n.x - m.x, n.y - m.y) + "で " + HOW[n.how], "#b07a08", n.art); if (n && n.k === "w" && n.d < 130) return strip("こわれる壁！", dir(n.x - m.x, n.y - m.y) + "を むちで うつ．中身は " + ITN[n.v & 15], "#a8501a", n.art);
    if (V.whip < 2 && (i < 0 || DS.tick >> 6 & 1)) { var need = V.whip ? 8 : 4; return V.hearts >= need ? strip("むちの 強化が 出る！", "ロウソクを うとう", "#2a7a3a", "whip") : strip("むちを 強くしよう", "ハートを " + need + "こ もって ロウソクを うつ", "#3a5aa0", "whip"); }
    if (i < 0) return strip("武器を さがそう", "地図の 青い丸が 武器", "#3a5aa0", "water"); if (V.shot < 2 && V.cnt >= 10) return strip("ショットが 出る！", "ロウソクを うとう", "#2a7a3a", V.shot ? "three" : "two"); return strip(SUB[i].n, V.hearts < SUB[i].c + (i === 4 && easy(V) ? -2 : 0) ? "ハートが 足りない" : "↑＋B．" + SUB[i].t, "#3a5aa0", SUB[i].art);
  }
  function weapons(V) {
    var cur = curSub(V), b = fighting(V) ? bossNo(V) : -1, g = DS.g;
    SUB.forEach(function (w, i) {
      var x = 2 + i * 63.6, on = i === cur, ok = had[w.id] && !on, a = ART[w.art], star = b >= 0 && BOSS[b].best.indexOf(w.id) >= 0; K.box(x, 134, 61, 50, 7, "rgba(0,0,0,.4)"); K.box(x, 132.5, 61, 50, 7, on ? flash > 0 ? "#fff" : "#ffd84a" : ok ? "#cfeaff" : "#f0e4cc", on ? "#d82a1a" : ok ? "#1a5aa8" : "#7a5a3a", on ? 3 : 1.6);
      K.spr(w.art, x + 20, 145.5, Math.min(1.35, 22 / a[3], 28 / a[2]), { c: 1 }); K.spr("h1", x + 41, 145.5, 1, { c: 1 }); K.t("" + (i === 4 && easy(V) ? 3 : w.c), x + 51, 139, 12.5, "#8a1a10", { a: "c" }); K.t(w.n, x + 30.5, 156.5, 12, "#3a1a10", { a: "c", w: 56 }); K.t(ok ? "タッチで もどす" : w.t, x + 30.5, 170, 9.6, ok ? "#0a4a98" : "#6a4a30", { a: "c", w: 57 });
      if (star) { K.box(x + 30, 128, 32, 13, 6, "#d82a1a", "#fff", 1); K.t("効く", x + 46, 129.5, 9.5, "#fff", { a: "c", w: 28 }); } DS.hit("w:" + i, x - 1, 131, 63, 54);
    });
  }
  function status(V) {
    var on = inGame(V), n = canTake(V), low = on && n <= 1, bl = DS.tick >> 2 & 1; K.box(2, 187, 316, 25, 6, "#241230", "#e8b848", 1.4); K.spr("simon", 13, 199.5, 0.62, { c: 1 }); K.t("当たれるのは", 23, 190, 9, "#d8c0e8", { w: 56 }); K.t("あと " + (on ? n : "-") + "回", 23, 199.5, 12, low ? bl ? "#ff6a4a" : "#ffe23c" : "#fff", { w: 56 });
    K.spr("whip", 94, 199.5, 1, { c: 1 }); [0, 1, 2].forEach(function (i) { K.box(106 + i * 11, 195, 9, 9, 3, on && i <= V.whip ? "#ffd84a" : "#5a4a6a", "#fff", 0.8); }); K.spr("h2", 151, 199.5, 0.9, { c: 1 }); K.t("" + (on ? V.hearts : "-"), 162, 192, 15, "#fff", { w: 24 });
    if (on && V.shot < 2 && curSub(V) >= 0) { var c = Math.min(10, V.cnt); K.spr(V.shot ? "three" : "two", 200, 199.5, 1, { c: 1 }); K.bar(212, 200, 100, 8, c / 10, c >= 10 ? "#5ae07a" : "#4ab8ff", "#4a3a5a"); K.t(c >= 10 ? "ロウソクから 出る" : "あと " + (10 - c) + "回 当てると 出る", 212, 189, 9.2, "#d8c0e8", { w: 102 }); } else if (on && V.shot) { K.spr(V.shot > 1 ? "three" : "two", 200, 199.5, 1, { c: 1 }); K.t(V.shot > 1 ? "3つまで 投げられる" : "2つまで 投げられる", 212, 194, 10.5, "#fff", { w: 100 }); } else K.t("ステージ " + (on ? shown(V.stage) : "-"), 312, 193, 13, "#ffd84a", { a: "r", w: 100 });
  }
  function sky() { K.draw(K.cache("sky", 320, 240, function (g) { var q = g.createLinearGradient(0, 0, 0, 240), i; q.addColorStop(0, "#1a2a6a"); q.addColorStop(0.6, "#6a3a8a"); q.addColorStop(1, "#b0503a"); g.fillStyle = q; g.fillRect(0, 0, 320, 240); g.fillStyle = "rgba(255,230,150,.3)"; g.beginPath(); g.arc(268, 40, 30, 0, 7); g.fill(); g.fillStyle = "rgba(20,8,40,.55)"; for (i = 0; i < 9; i++) { var x = i * 40 - 8, h = [60, 96, 74, 120, 88, 140, 100, 70, 90][i]; g.fillRect(x, 240 - h, 26, h); g.beginPath(); g.moveTo(x - 4, 240 - h); g.lineTo(x + 13, 240 - h - 26); g.lineTo(x + 30, 240 - h); g.fill(); } }), 0, 0); }
  function title() {
    var g = DS.g, t = DS.tick; K.box(1, 1, 318, 91, 5, "#120a20", "#e8b848", 2); g.save(); K.path(g, 2.5, 2.5, 315, 88, 4); g.clip(); land(16, 0, (t * 0.7) % 860, 632, 2, 2.5, 0.5); ["b0", "b4", "b6"].forEach(function (n, i) { K.spr(n, 210 + i * 42, 62, 0.8, { c: 1 }); }); K.spr("simon", 30, 66, 1, { c: 1 }); g.restore(); K.t("悪魔城ドラキュラ", 160, 12, 29, "#fff", { a: "c", o: "#8a1018", ow: 7, w: 290, f: "serif" });
  }
  function play(V) { if (inGame(V) && room(V.stage, 0)) wide(V); else title(); coach(V); weapons(V); status(V); }

  // ---- ちず ----
  function mapTab(V) {
    var g = DS.g, here = inGame(V) ? shown(V.stage) : 0, s = pick > 0 ? pick : here || 1, blk = (s - 1) / 3 | 0, i, t = DS.tick, m = me(V);
    for (i = 0; i < 6; i++) { var x = 2 + i * 36.4, on = i === blk, a = ART["b" + i]; K.box(x, 2, 34, 27, 6, on ? "#ffd84a" : "#f0e4cc", on ? "#d82a1a" : "#7a5a3a", on ? 2.4 : 1.3); K.spr("b" + i, x + 17, 15.5, Math.min(1, 22 / a[3], 28 / a[2]), { c: 1 }); DS.hit("bk:" + i, x - 1, 0, 36, 31); }
    for (i = 0; i < 3; i++) { var n = blk * 3 + i + 1, u = 222 + i * 32.4, o2 = n === s; K.box(u, 2, 30, 27, 6, o2 ? "#ffd84a" : "#f0e4cc", o2 ? "#d82a1a" : "#7a5a3a", o2 ? 2.4 : 1.3); K.t("" + n, u + 15, 7, 17, "#3a1a10", { a: "c" }); if (n === here) { g.fillStyle = "#1a8a4a"; g.beginPath(); g.arc(u + 26, 6, 3.4, 0, 7); g.fill(); } DS.hit("st:" + n, u - 1, 0, 32, 31); }
    K.box(1, 31.5, 318, 148, 4, "#120a20", "#e8b848", 1.2); var P = PARTS[s], lo = Math.min.apply(0, P.map(function (p) { return p[2]; })), hi = Math.max.apply(0, P.map(function (p) { return p[2] + p[3]; })), two = P.length > 1 && P[0][0] === P[1][0] && P[0][1] !== P[1][1]; if (!two) { lo = 0; hi = Math.max.apply(0, P.map(function (p) { return p[3]; })); }
    var z = Math.min(0.42, 314 / (hi - lo), (144 - (P.length - 1) * 3) / (176 * P.length)), gap = 3, y0 = 33.5 + (144 - P.length * 176 * z - (P.length - 1) * gap) / 2, x0 = 160 - (hi - lo) * z / 2, L = [], tr = 0;
    P.forEach(function (p, k) {
      var X = function (v) { return x0 + (v - (two ? lo : p[2])) * z; }, top = y0 + k * (176 * z + gap), Y = function (v) { return top + (v - 48) * z; }, inn = function (r, x) { return r === p[1] && x >= p[2] && x < p[2] + p[3]; };
      land(p[0], p[1], p[2], p[3], X(p[2]), top, z); finds(V, p[0], false).forEach(function (f) { if (inn(f.r, f.x)) { f.u = X(f.x); f.v2 = Y(Math.min(f.y, 205)); L.push(f); } });
      var d = AK.doors[p[0]], o = span(p[0], p[1]), left = d[2] < 128; if (d[0] === p[1] && (left ? p[2] === o[0] : p[2] + p[3] === o[1])) L.push({ k: "x", u: X(left ? p[2] : p[2] + p[3]) + (left ? 8 : -8), v2: Y(Math.max(66, d[1])), left: left });
      if (here === s && V.stage === p[0] && inn(V.room, m.x)) { p.me = [X(m.x), Y(m.y)]; } else p.me = null;
      var q = BP[p[0]]; if (q && inn(q[0], q[1])) K.spr(BOSS[q[2]].art, X(q[1]), Y(148), 0.6, { c: 1 });
    });
    L.sort(function (a, b) { return (a.k === "t") - (b.k === "t"); }); var H = L.filter(function (f) { return f.k === "t" || f.k === "w"; }), cur = sel >= 0 && L[sel] && L[sel].k !== "x" ? L[sel] : H.length ? H[(t >> 6) % H.length] : null;
    L.forEach(function (f, i) { if (f.k === "x") { K.arrow(g, f.u + (f.left ? -1 : 1) * (t >> 2 & 1), f.v2, f.left ? 3.14 : 0, 9, "#1a5a2a"); K.arrow(g, f.u + (f.left ? -1 : 1) * (t >> 2 & 1), f.v2, f.left ? 3.14 : 0, 7, "#5af08a"); return; } badge(f.art, f.u, f.v2, f.k === "c" ? 10 : 13, f.k); if (f === cur) { g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.arc(f.u, f.v2, 12 + (t >> 2 & 1) * 1.5, 0, 7); g.stroke(); } DS.hit("f:" + i, f.u - 11, f.v2 - 12, 22, 24); });
    P.forEach(function (p) { if (!p.me) return; var u = p.me[0], v = p.me[1]; g.strokeStyle = "#ffe23c"; g.lineWidth = 2; g.beginPath(); g.arc(u, v, 11 + (t >> 1 & 3), 0, 7); g.stroke(); foot("s" + hex(lastF), u, v, 0.6, V.face & 1); });
    K.box(2, 181.5, 316, 30, 6, "#fff3d8", "#7a5a3a", 1.6);
    if (!cur) K.t("かくし宝は ない．青い丸は 武器の ロウソク", 160, 189, 13, "#3a1a10", { a: "c", w: 300 }); else { K.spr(cur.art, 19, 196.5, Math.min(1.4, 24 / ART[cur.art][3], 26 / ART[cur.art][2]), { c: 1 }); var a1 = cur.k === "t" ? "かくし宝 " + cur.n : cur.k === "w" ? "こわれる壁" : "ロウソク", b1 = cur.k === "t" ? HOW[cur.how] : cur.k === "w" ? "むちで うつ．" + ITN[cur.v & 15] : NAME[cur.v & 15]; K.t(a1, 38, 184, 10.5, "#a01818", { w: 270 }); K.t(b1, 38, 195.5, 14, "#3a1a10", { w: 272 }); }
  }
  var BP = { 3: [0, 620, 0], 6: [1, 110, 1], 9: [0, 1400, 2], 12: [0, 900, 3], 15: [1, 190, 4], 18: [1, 70, 5] };     // ボスの待つ所 [部屋, x, 何番]
  var NAME = { 8: "短剣", 9: "ブーメラン", 10: "十字架＝画面の敵を 全部 たおす", 11: "聖水", 13: "オノ", 14: "とうめいの薬＝しばらく 当たらない", 15: "時計" };
  // ---- ボス ----
  function bosses(V) {
    BOSS.forEach(function (B, b) {
      var x = 2 + (b & 1) * 159, y = 2 + (b >> 1) * 53, a = ART[B.art], live = fighting(V) && bossNo(V) === b, h = live ? V.bhp + V.bhl / 256 : 64, n = Math.ceil(h / power(V, b)); K.box(x, y + 1.5, 157, 50, 7, "rgba(0,0,0,.35)"); K.box(x, y, 157, 50, 7, live ? "#ffe08a" : "#f8ecd4", live ? "#d82a1a" : "#7a5a3a", live ? 3 : 1.5);
      K.box(x + 3.5, y + 3.5, 42, 43, 5, "#3a2a6a"); K.spr(B.art, x + 24.5, y + 25, Math.min(1.2, 40 / a[3], 38 / a[2]), { c: 1 }); K.t(B.n, x + 49, y + 3.5, 12.5, "#3a1a10", { w: 64 }); K.t((live ? "あと" : "") + n + "発", x + 153, y + 2.5, 14.5, "#c8281a", { a: "r", w: 38 }); K.t(B.tip, x + 49, y + 19.5, 10.5, "#5a3a20", { w: 105 });
      K.t("効く", x + 49, y + 35, 9.5, "#a01818", { w: 24 }); B.best.forEach(function (w, k) { SUB.forEach(function (q) { if (q.id === w) K.spr(q.art, x + 82 + k * 22, y + 40, Math.min(1, 15 / ART[q.art][3]), { c: 1 }); }); }); K.t("ステージ" + B.s, x + 153, y + 35.5, 9, "#8a6a4a", { a: "r", w: 42 });
    });
    K.box(161, 161, 157, 50, 7, "#241230", "#e8b848", 1.5); K.spr("whip", 176, 186, 1.5, { c: 1 }); K.p(V.whip ? "強い むちで 当てた数．サブウェポンでも 短剣のほかは 同じ" : "はじめの むちで 当てた数．強化すると 少なくて すむ", 191, 164, 122, 44, 10.5, "#fff", { v: "m", lh: 1.25 });
  }
  // ---- どうぐ ----
  var BOOK = [["whip", "むちの 強化", "2段まで．ハートを 4こ，次は 8こ もって ロウソクを うつ"], ["two", "ショットの 石", "武器を 10回 当てて ロウソクを うつ．2つ，3つと 投げられる"], ["h2", "ハート", "武器を 投げる 元．小は1，大は5．99まで"], ["rosary", "十字架", "画面の 敵を 全部 たおす"], ["potion", "とうめいの薬", "しばらく 敵に 当たらない"], ["pork", "壁の 肉", "体力が 4割ほど もどる．こわれる壁の 中"], ["watch", "時計", "大コウモリと メドゥーサも 止まる．ほかの ボスには きかない"], ["bag", "かくし宝", "立つ・しゃがむ などで 出る．場所は ちずに"]];
  function book(V) { BOOK.forEach(function (q, i) { var x = 2 + (i & 1) * 159, y = 2 + (i >> 1) * 53, a = ART[q[0]]; K.box(x, y + 1.5, 157, 50, 7, "rgba(0,0,0,.35)"); K.box(x, y, 157, 50, 7, "#f8ecd4", "#7a5a3a", 1.5); K.box(x + 3.5, y + 3.5, 32, 43, 5, "#3a2a6a"); K.spr(q[0], x + 19.5, y + 25, Math.min(1.6, 30 / a[3], 28 / a[2]), { c: 1 }); K.t(q[1], x + 40, y + 3.5, 13, "#a01818", { w: 113 }); K.p(q[2], x + 40, y + 19, 114, 29, 10.5, "#3a1a10", { lh: 1.22 }); }); }

  DS.dbg = function () { var V = DS.V; return { had: had, foes: foes(V).length, near: near(V)[0], n: canTake(V), boss: fighting(V) ? Math.ceil((V.bhp + V.bhl / 256) / power(V, bossNo(V))) : -1 }; };
  var as = { art: "assets/art.png" }; for (var k0 = 0; k0 < 7; k0++) as["map" + k0] = "assets/map" + k0 + ".png";
  DS.start({
    assets: as, update: update,
    init: function (V) { ["mode", "sub", "clock", "opt", "pause", "stage", "lives", "loop", "sl", "sh", "y", "xl", "xh", "tl", "th", "hp", "room", "bossOn", "clear", "shot", "whip", "hearts", "cnt", "form", "got", "broke", "weapon", "bhl", "bhp", "face", "fr0"].forEach(function (k) { if (!(k in V)) V[k] = k === "hp" || k === "bhp" ? 64 : k === "mode" ? 1 : 0; }); },
    draw: function (g, V) { if (msgT > 0) msgT--; if (flash > 0) flash--; K.begin(); sky(); [play, mapTab, bosses, book][tab](V); K.tabs(TABS, tab, { bg: "#241230", on: "#ffd84a", onT: "#7a1010", off: "#5a3a7a", offT: "#fff", line: "#ffe8c0" }); },
    tap: function (id) { if (!id) return; var k = id.split(":"), v = +k[1]; if (k[0] === "tab") { tab = v; pick = -1; sel = -1; } else if (k[0] === "bk") { pick = v * 3 + 1; sel = -1; } else if (k[0] === "st") { pick = v; sel = -1; } else if (k[0] === "f") sel = v; else if (k[0] === "w") swap(DS.V, v); }
  });
})();
