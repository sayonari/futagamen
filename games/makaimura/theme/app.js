/* 魔界村 2画面目 ―― 騎士の地図と武器だな
 *  ぼうけん … 上の画面の3つ分の広さで，本物の地形・いまいる敵・かくしツボを出す図．いま することを大きな字で（ボスにあと何発か，効かない武器，かくしヨロイ）．武器5種の持ち替え
 *  ちず … 7つの面の全体図（かくしツボの中身，ボスの場所，再開地点，現在地）     てき … ボスと強い敵の「何発で倒れるか・効かない武器・ねらう所」
 *  きろく … 面ごとのやられた回数など
 * 武器の持ち替え：$0553（絵の色）→ $C5+プレイヤー番号（やられたあとに戻る控え）→ $053A（いまの武器）の順に書く．番地と表は games/makaimura/NOTES.md
 */
(function () {
  "use strict";
  var ITEM5 = DS.tag === "us" ? "盾" : "十字架";      // 5 つめの武器は，米国版では盾の絵（はたらきは同じ）
  var TABS = [["ぼうけん", "hero"], ["ちず", "pot"], ["てき", "red"], ["きろく", "king"]], tab = +(DS.q.get("tab") || 0), pick = -1;
  var WP = [{ id: 0x40, pal: 0, name: "ヤリ", art: "spear", note: "まっすぐ とぶ．2発まで" }, { id: 0x42, pal: 0, name: "短剣", art: "dagger", note: "速くて，つづけて 投げられる" }, { id: 0x44, pal: 2, name: "たいまつ", art: "torch", note: "山なりに とんで，地面で もえる" },
    { id: 0x36, pal: 1, name: "オノ", art: "axe", note: "山なりに とんで，敵を つらぬく" }, { id: 0x4F, pal: 0, name: ITEM5, art: "cross", note: "近くだけ．敵の 弾を けせる" }];
  var STAGE = ["墓場と森", "氷の塔と町", "洞窟", "火の橋", "魔王の城・下", "魔王の城・上", "大魔王の間"], AREA_STAGE = [0, 0, 0, 1, 1, 1, 1, 2, 2, 3, 3, 4, 5, 6];       // エリア番号 → ステージ（ROM の表 $CC72 と同じ並び）
  // 敵：$0631 の種類の番号 → 名前，倒れるまでの発数，効かない武器，ねらい方（ROM のプログラムを読み，verify_boss.py で当てて確かめた）
  var FOE = { 5: { n: "一角獣", art: "uni", hp: 10, ng: 4, tip: "体当たりを さけて うつ" }, 0x15: { n: "ドラゴン", art: "dragon", hp: 6, ng: 0, tip: "顔が 下がったら うつ" }, 9: { n: "サタン", art: "satan", hp: 8, ng: 3, tip: "とびあがったら 下へ にげる" }, 0x1F: { n: "大魔王", art: "maou", hp: 12, ng: -1, tip: "ジャンプして 顔を うつ" }, 2: { n: "レッドアリーマー", art: "red", hp: 4, ng: -1, tip: "おりてくる ところを うつ" }, 8: { n: "大男", art: "big", hp: 10, ng: -1, tip: "はなれて うちつづける" } };
  var BOSS_OF = [5, 5, 0x15, 0x15, 9, 9, 0x1F], ORDER = [5, 0x15, 9, 0x1F, 2, 8], WHERE = { 5: "面1・2", 0x15: "面3・4", 9: "面5・6", 0x1F: "面7", 2: "いろいろな 面", 8: "面2・5・6" };
  var POT = { 1: ["king", "たから"], 2: ["bag", "たから"], 3: ["king", "たから"], 4: ["bag", "たから"], 5: ["armor", "ヨロイ"], 6: ["torch", "たいまつ"], 7: ["axe", "オノ"], 8: ["dagger", "短剣"], 9: ["cross", ITEM5], 10: ["spear", "ヤリ"], 11: ["king", "たから"], 12: ["bag", "たから"], 13: ["bag", "たから"] };
  // ちずの置き方：面ごとに [元の x, y, w, h, 下画面の x, y, 倍率]
  var L3 = 1 / 3, PARTS = [[0, 1, 2].map(function (k) { return [k * 1194.7, 40, 1194.7, 200, 2, 31 + k * 61, 0.2645]; }), [0, 1].map(function (k) { return [k * 1792, 0, 1792, 480, 2, 33 + k * 91, 0.1763]; }), [[0, 720, 1080, 240, 2, 160, 0.2], [1024, 0, 2560, 960, 2, 31, 0.1234]], [0, 1, 2].map(function (k) { return [k * 1024, 56, 1024, 184, 2, 32 + k * 61, 0.3086]; }), [[0, 820, 768, 620, 3, 31, 0.2045], [0, 230, 768, 620, 160, 31, 0.2045]], [[0, 840, 512, 600, 3, 32, 0.297], [0, 240, 512, 600, 162, 32, 0.297]], [[0, 0, 256, 224, 62, 32, 0.78]]];
  var save = DS.load("makaimura_ds", null) || {}; if (!save.deaths) save = fresh();
  var msg = "", msgT = 0, lastLives = -1, lastPl = -1, lastStage = -1, armor = true, lastPos = null, arm = 0, flash = 0;
  function fresh() { return { deaths: [0, 0, 0, 0, 0, 0, 0], seen: {}, spots: {}, swaps: 0, reached: 0, back: 0 }; }
  function persist() { DS.save("makaimura_ds", save); }
  function say(s) { msg = s; msgT = 30; }
  function widx(id) { for (var i = 0; i < WP.length; i++) if (WP[i].id === id) return i; return -1; }
  function playing(V) { return V.mode === 3 && widx(V.weapon) >= 0; }
  function lives(V) { return V.pl ? V.lives2 : V.lives1; }
  function loops(V) { return V.pl ? V.loop2 : V.loop1; }
  function stage(V) { return Math.max(0, Math.min(6, V.stage)); }
  function time(V) { return V.tm * 60 + V.ts10 * 10 + V.ts1; }
  function me(V) { return { x: V.xh * 256 + V.xl, y: V.yh * 240 + Math.min(239, V.yl) }; }

  // ---- 武器の持ち替え ----
  function swap(V, i) {
    var w = WP[i];
    if (!playing(V)) return say("いまは 持ち替えられません"); if (V.demo) return say("デモ中は 持ち替えられません"); if (V.weapon === w.id) return say("もう " + w.name + "を 持っています");
    DS.writes([[0x553, w.pal], [0xC5 + (V.pl ? 1 : 0), w.id], [0x53A, w.id]]); save.swaps++; persist(); flash = 8; say(w.name + "に 持ち替えた！"); if (DS.buzz) DS.buzz(15);
  }
  function update(V) {
    if (V.demo || V.mode !== 3) armor = true; if (V.demo) { lastLives = -1; return; }             // デモ画面の値は記録しない
    var on = playing(V), st = stage(V), lv = lives(V);
    // 鎧：プレイヤー（枠0）のフラグのビット5 が立っていれば はだか．絵を描く処理の途中では枠0 と枠3 が入れ替わっているので，絵の番号が自機のもの（$36 未満）の側を見る
    if (on) { if (V.s0 < 0x36 && V.f0 & 0x80) armor = !(V.f0 & 0x20); else if (V.s3 < 0x36 && V.f3 & 0x80) armor = !(V.f3 & 0x20); }
    if (lastPl === V.pl && lastLives >= 0 && lv === lastLives - 1) { save.deaths[lastStage >= 0 ? lastStage : st]++; if (lastPos) { var k = "s" + lastPos.st, a = save.spots[k] || (save.spots[k] = []); a.push([lastPos.x, lastPos.y]); if (a.length > 40) a.shift(); } persist(); }
    lastLives = lv; lastPl = V.pl;
    if (on) {
      if (lastStage >= 0 && st === 4 && lastStage === 5) { save.back++; persist(); say(ITEM5 + "がなく ステージ5へ 戻された…"); } if (st > save.reached) { save.reached = st; persist(); }
      lastStage = st; lastPos = { st: st, x: V.xh * 256 + V.xl, y: V.yh * 256 + V.yl };
    }
  }

  // ---- いま動いている物（自前アプリだけ）．枠 1〜20 ----
  function foes(V) {
    var a = [], i, m = me(V); if (!V.oty || !playing(V)) return a;
    for (i = 1; i < 21; i++) {
      var f = V.ofl[i], t = V.oty[i], s = V.osp[i]; if (!f || i === 3 && !(V.ofl[0] & 0x80 && f & 0x80)) continue; if (i === 17 || i === 18 || i === 19) continue;
      var x = V.oxh[i] * 256 + V.oxl[i], y = V.oyh[i] * 240 + Math.min(239, V.oyl[i]), n = null;
      if (t === 0x11) { a.push({ t: t, x: x, y: y, dx: x - m.x, dy: y - m.y, c: V.ocn[i], hide: 1 }); continue; } if (!(f & 0x80)) continue;
      if (FOE[t]) n = FOE[t].art; else if (t === 0 && (s >= 0x50 && s <= 0x55 || s >= 0x61 && s <= 0x65 || i === 3)) n = "zombie"; else if (t === 3) n = "knight"; else if (t === 1) n = "plant"; else if (t === 6) n = "ball"; else if (t === 0x32) n = s === 0xB5 ? "skull0" : "skull"; else if (t === 4) n = "eye"; else if (t === 10) n = "bat"; else if (t === 11) n = "tower"; else if (t === 0x10) n = "bag"; else if (t === 0x12) n = "pot"; else if (t === 7) n = "window"; else if (t === 0x0E || t === 0x0D) n = "raft"; else if (t === 0x38) n = "princess"; else if (t === 0x14 || t === 0x13) n = "crow"; else continue;
      a.push({ t: t, x: x, y: y, dx: x - m.x, dy: y - m.y, art: n, hit: V.oht[i], i: i });
    } return a;
  }
  function strong(V, L) { return L.filter(function (q) { return FOE[q.t] && Math.abs(q.dx) < 230 && Math.abs(q.dy) < 220; }).sort(function (a, b) { return (BOSS_OF[stage(V)] === b.t) - (BOSS_OF[stage(V)] === a.t) || Math.abs(a.dx) - Math.abs(b.dx); })[0]; }
  function cross(V) { return (stage(V) === 4 || stage(V) === 5) && V.weapon !== WP[4].id; }

  // ---- 地図の絵：画面（256×240）1枚ずつ作り置き ----
  function size(s) { var G = MK.grid[s]; return [G[0].length / 16, G.length / 15]; }
  function chunk(s, cx, cy, z) {
    var w = size(s); if (cx < 0 || cy < 0 || cx >= w[0] || cy >= w[1] || !DS.img.tiles) return null;
    return K.cache("m" + [s, cx, cy, z], 256 * z, 240 * z, function (g) { g.scale(z, z); g.imageSmoothingEnabled = true; var G = MK.grid[s], u = [cx < 7 ? 0 : cx < 13 ? 1 : 2, cx < 3 ? 3 : cx < 13 ? 4 : 5, 6, cx < 5 ? 7 : 8, 9, 10, 11][s]; for (var r = 0; r < 15; r++) for (var c = 0; c < 16; c++) { var t = G[cy * 15 + r].charCodeAt(cx * 16 + c) - 256; g.drawImage(DS.img.tiles, (t & 15) * 16, u * 256 + (t >> 4) * 16, 16, 16, c * 16, r * 16, 16.3, 16.3); } }, 2.5);
  }
  function land(s, x, y, w, h, dx, dy, z) { for (var cy = Math.floor(y / 240); cy * 240 < y + h; cy++) for (var cx = Math.floor(x / 256); cx * 256 < x + w; cx++) { var c = chunk(s, cx, cy, z); if (c) K.draw(c, dx + (cx * 256 - x) * z, dy + (cy * 240 - y) * z); } }
  function potIcon(c, x, y, big) { var p = POT[c] || POT[2], a = ART[p[0]], z = big / Math.max(a[2], a[3]); DS.g.beginPath(); DS.g.arc(x, y, big * 0.68, 0, 7); DS.g.fillStyle = c === 5 ? "#ffe23c" : "#fff6d8"; DS.g.fill(); DS.g.lineWidth = 1.4; DS.g.strokeStyle = c === 5 ? "#d02818" : "#7a4a10"; DS.g.stroke(); K.spr(p[0], x, y, z, { c: 1 }); }
  function foot(n, x, y, z, flip) { var a = ART[n]; if (a) K.spr(n, x - a[2] * z / 2, y - a[3] * z, z, { flip: flip }); }

  // ---- ぼうけん ----
  function wide(V, L) {
    var g = DS.g, s = stage(V), m = me(V), z = 0.42, W = 316, H = 98, w = W / z, h = H / z, sz = size(s), t = DS.tick, bx = sz[0] * 256, by = sz[1] * 240;
    var x = bx < w ? (bx - w) / 2 : Math.max(0, Math.min(bx - w, m.x - w * 0.42)), y = sz[1] === 1 ? 4 : Math.max(0, Math.min(by - h, m.y - h * 0.62)), X = function (v) { return 2 + (v - x) * z; }, Y = function (v) { return 2 + (v - y) * z; };
    K.box(1, 1, 318, 100, 5, "#10142a", "#ffd84a", 2); g.save(); K.path(g, 2.5, 2.5, 315, 97, 4); g.clip(); land(s, x, y, w, h, 2, 2, z);
    MK.obj.forEach(function (O, a) { if (AREA_STAGE[a] !== s) return; O.forEach(function (o) { if (o[0] === 0x11 && !(o[3] === 5 && armor)) { var q = X(o[1]), r = Y(o[2]); if (q > -8 && q < 328 && r > -8 && r < 108) potIcon(o[3], q, r + Math.sin(t * 0.25 + o[1]) * 1.2, 11); } else if (FOE[o[0]] && !L.some(function (f) { return f.t === o[0] && Math.abs(f.x - o[1]) < 200; })) { var e = FOE[o[0]].art, u = X(o[1]); if (u > -20 && u < 340) { g.globalAlpha = 0.75; foot(e, u, Y(o[2] + 8), 0.6, false); g.globalAlpha = 1; } } }); });
    L.forEach(function (q) { if (q.hide) return; var z2 = q.art === "raft" ? z : FOE[q.t] ? 0.72 : 0.62; foot(q.art, X(q.x), Y(q.y + 8), z2, q.dx < 0 && q.art !== "raft"); if (FOE[q.t]) { var u = X(q.x), r = Y(q.y + 8) - ART[q.art][3] * z2 - 5; K.arrow(g, u, r + (t >> 1 & 1), 1.57, 4.5, "#ff3a1a"); } });
    foot(armor ? "hero" : "naked", X(m.x), Y(m.y + 8), 0.72, false); K.arrow(g, X(m.x), Y(m.y + 8) - 30 + (t >> 1 & 1) * 1.5, 1.57, 5.5, "#ffe23c"); g.restore();
    [-1, 1].forEach(function (d) { var n = L.filter(function (q) { return !q.hide && q.t !== 0x10 && q.t !== 0x12 && q.art !== "raft" && q.art !== "princess" && q.dx * d > 100 && q.dx * d < 420; }).length; if (!n) return; var q = d < 0 ? 5 : 288; K.box(q, 5, 27, 17, 5, "#ffe23c", "#7a1010", 1.4); K.t("" + n, q + (d < 0 ? 18 : 9), 6.5, 13.5, "#a01010", { a: "c" }); K.arrow(g, q + (d < 0 ? 8 : 20), 13.5, d < 0 ? 3.14 : 0, 4.5, "#a01010"); });
  }
  function strip(a, b, col, art) { K.box(2, 105, 316, 33, 7, "rgba(0,0,0,.4)"); K.box(2, 104, 316, 32, 7, col, "#fff", 2); if (art) { if (POT_ART[art]) potIcon(POT_ART[art], 20, 120, 17); else K.spr(art, 20, 120, Math.min(0.9, 26 / Math.max(ART[art][3], ART[art][2] * 0.9)), { c: 1 }); } var w = Math.min(b ? 168 : 272, K.tw(a, 18.5)); K.t(a, 39, 110.5, 18.5, "#fff", { w: w + 1, o: "rgba(0,0,0,.45)", ow: 2.5 }); if (b) K.p(b, 47 + w, 106, 267 - w, 28, 13, "#fff", { v: "m", lh: 1.15 }); }
  var POT_ART = {}; for (var pk in POT) POT_ART["pot" + pk] = +pk;
  function dir(dx, dy) { return dy < -26 && Math.abs(dx) < 24 ? "上" : dx < 0 ? dy < -40 ? "左上" : "左" : dy < -40 ? "右上" : "右"; }
  function coach(V, L, B) {
    var s = stage(V), red = DS.tick >> 1 & 1 ? "#e8301a" : "#b81808", w = widx(V.weapon);
    if (msgT > 0) return strip(msg, "", "#1a7a9a", w >= 0 ? WP[w].art : "hero"); if (V.demo) return strip("デモ中", "START で はじまる", "#5a4a8a", "hero");
    if (!playing(V) && !lives(V)) return strip("START で はじまる", "", "#3a4a9a", "hero"); if (!playing(V)) return strip("ステージ" + (s + 1) + "へ", STAGE[s], "#3a4a9a", "hero");
    if (B && BOSS_OF[s] === B.t || B && FOE[B.t].hp > 6) { var F = FOE[B.t]; if (F.ng === w) return strip(WP[w].name + "は きかない！", "べつの 武器に タッチ", red, F.art); return strip(B.hit < F.hp ? "あと " + (F.hp - B.hit) + "発！" : "たおした！", F.tip, "#8a1a90", F.art); }
    if (time(V) <= 30) return strip("いそげ！", "のこり時間が ない", red, "hero");
    var P = L.filter(function (q) { return q.hide && Math.abs(q.dx) < 190 && Math.abs(q.dy) < 150 && !(q.c === 5 && armor) && POT[q.c]; }).sort(function (a, b) { return (b.c === 5) - (a.c === 5) || Math.abs(a.dx) - Math.abs(b.dx); })[0];
    if (P && !armor && P.c === 5) return strip("かくし ヨロイ！", dir(P.dx, P.dy) + "の しるしに さわる", "#d08000", "pot5"); if (B) return strip(B.hit < FOE[B.t].hp ? "あと " + (FOE[B.t].hp - B.hit) + "発！" : "たおした！", FOE[B.t].tip, "#c83a1a", FOE[B.t].art);
    if (s === 5 && cross(V) && me(V).y < 760) return strip(ITEM5 + "を もとう！", "ないと 先へ すすめない", red, "cross");
    if (P) return strip("かくし ツボ", dir(P.dx, P.dy) + "の しるしに さわる", "#a06a10", "pot" + P.c); if (!armor) return strip("ヨロイが ない！", "もう 当たれない", "#a04a10", "naked");
    if (cross(V)) return strip(ITEM5 + "が いる", "面6の おわりまでに もつ", "#4a4ab0", "cross"); return strip(WP[w].name, WP[w].note, "#2a6a3a", WP[w].art);
  }
  function weapons(V, B) {
    var cur = widx(V.weapon), g = DS.g, i, ng = B ? FOE[B.t].ng : -1;
    for (i = 0; i < 5; i++) {
      var x = 2 + i * 63.6, on = i === cur, a = WP[i].art, z = Math.min(1.9, 46 / ART[a][2], 26 / ART[a][3]); K.box(x, 142, 61, 47, 7, "rgba(0,0,0,.4)"); K.box(x, 140.5, 61, 47, 7, on ? flash > 0 ? "#fff" : "#ffd84a" : "#fff3d0", on ? "#e0301a" : "#7a5a2a", on ? 3 : 1.6); K.spr(a, x + 30.5, 156, z, { c: 1 }); K.t(WP[i].name, x + 30.5, 172, 12.5, "#3a1a10", { a: "c", w: 55 });
      if (i === ng) { g.strokeStyle = "#e0301a"; g.lineWidth = 4; g.beginPath(); g.moveTo(x + 14, 145); g.lineTo(x + 47, 168); g.moveTo(x + 47, 145); g.lineTo(x + 14, 168); g.stroke(); }
      else if (i === 4 && cross(V) && playing(V)) K.arrow(g, x + 30, 139 + (DS.tick >> 2 & 1) * 2, 1.57, 6, "#e0301a"); DS.hit("w:" + i, x - 1, 138, 63, 51);
    }
  }
  function status(V) {
    var on = playing(V), T = time(V), low = on && T <= 30, g = DS.g, bl = DS.tick >> 2 & 1; K.box(2, 191, 316, 21, 6, "#2a1a3a", "#ffd84a", 1.4); K.spr(armor ? "hero" : "naked", 13, 201.5, 0.8, { c: 1 }); K.t(armor ? "ヨロイ あり" : "ヨロイ なし", 24, 195.5, 12, armor ? "#8af0a0" : bl ? "#ff7a5a" : "#ffe23c", { w: 68 });
    K.t("面" + (stage(V) + 1), 98, 195.5, 12, "#ffd84a", { w: 34 }); if (loops(V)) K.t(loops(V) + 1 + "周め", 134, 196.5, 10.5, "#ffb060", { w: 34 }); K.t("時間", 176, 197, 10, "#c8b8e8", { w: 28 }); K.t(V.tm + ":" + V.ts10 + V.ts1, 240, 193, 16, low ? bl ? "#ff5a3a" : "#ffe23c" : "#fff", { a: "r" }); K.t("のこり", 252, 197, 10, "#c8b8e8", { w: 34 }); K.t("×" + Math.max(0, lives(V) - 1), 311, 193, 16, "#fff", { a: "r" });
  }
  function sky() { K.draw(K.cache("sky", 320, 240, function (g) { var q = g.createLinearGradient(0, 0, 0, 240); q.addColorStop(0, "#3a2a7a"); q.addColorStop(0.7, "#7a4a9a"); q.addColorStop(1, "#4a8a4a"); g.fillStyle = q; g.fillRect(0, 0, 320, 240); g.fillStyle = "rgba(255,240,180,.16)"; g.beginPath(); g.arc(262, 46, 34, 0, 7); g.fill(); }), 0, 0); }
  function drawTitle(V) {
    var g = DS.g, t = DS.tick, i; K.box(2, 2, 316, 96, 6, "#10142a", "#ffd84a", 2); g.save(); K.path(g, 3.5, 3.5, 313, 93, 4); g.clip(); var x = (t * 0.6) % 1500; land(0, x, 0, 720, 240, 2, -4, 0.44); [["zombie", 210, 0.9], ["knight", 250, 0.9], ["red", 292, 1]].forEach(function (q) { foot(q[0], q[1], 84, q[2], false); }); foot("hero", 60 + (t >> 2 & 1), 84, 1, false); g.restore();
    K.t("魔界村", 160, 16, 32, "#fff", { a: "c", o: "#a01818", ow: 7, w: 280, f: "serif" });
  }
  function play(V) { var on = V.mode === 3, L = foes(V), B = strong(V, L); if (on || V.demo) wide(V, L); else drawTitle(V); coach(V, L, B); weapons(V, B); status(V); }

  // ---- ちず ----
  function map(V) {
    var g = DS.g, s = pick < 0 ? stage(V) : pick, here = playing(V) && s === stage(V), m = me(V), i, t = DS.tick;
    for (i = 0; i < 7; i++) { var x = 2 + i * 45.4, on = i === s; K.box(x, 2, 43, 25, 6, on ? "#ffd84a" : "#fff3d0", on ? "#e0301a" : "#7a5a2a", on ? 2.4 : 1.3); K.t("" + (i + 1), x + 13, 5.5, 17, "#3a1a10", { a: "c" }); K.spr(FOE[BOSS_OF[i]].art, x + 31, 14.5, 18 / Math.max(ART[FOE[BOSS_OF[i]].art][3], ART[FOE[BOSS_OF[i]].art][2]), { c: 1 }); DS.hit("st:" + i, x, 0, 44, 29); }
    K.box(1, 29.5, 318, 183, 4, "#10142a", "#ffd84a", 1.2);
    PARTS[s].forEach(function (p, k) {
      var z = p[6], X = function (v) { return p[4] + (v - p[0]) * z; }, Y = function (v) { return p[5] + (v - p[1]) * z; }, inn = function (x, y) { return x >= p[0] && x < p[0] + p[2] && y >= p[1] && y < p[1] + p[3]; };
      K.draw(K.cache("part" + s + k, p[2] * z, p[3] * z, function (h) { var g0 = DS.g; DS.g = h; h.imageSmoothingEnabled = true; land(s, p[0], p[1], p[2], p[3], 0, 0, z); DS.g = g0; }), p[4], p[5]);
      MK.obj.forEach(function (O, a) { if (AREA_STAGE[a] !== s) return; if (a && AREA_STAGE[a - 1] === s && START[a] && inn(START[a][0], START[a][1])) flag(X(START[a][0]), Y(START[a][1] + 8)); O.forEach(function (o) { if (!inn(o[1], o[2])) return; if (o[0] === 0x11) potIcon(o[3], X(o[1]), Y(o[2]), 11); else if (FOE[o[0]] && o[0] !== 8 && o[0] !== 2) foot(FOE[o[0]].art, X(o[1]), Y(o[2] + 8), 0.55); }); });
      (save.spots["s" + s] || []).forEach(function (q) { var yy = (q[1] >> 8) * 240 + Math.min(239, q[1] & 255); if (inn(q[0], yy)) K.t("×", X(q[0]), Y(yy) - 5, 9, "#ff6a4a", { a: "c", o: "#300", ow: 2 }); });
      if (here && inn(m.x, m.y)) { var u = X(m.x), v = Y(m.y + 8); g.strokeStyle = "#ffe23c"; g.lineWidth = 2; g.beginPath(); g.arc(u, v - 7, 9 + (t >> 1 & 3), 0, 7); g.stroke(); foot("hero", u, v, 0.62); }
      if (PARTS[s].length > 1) { K.box(p[4] + 1, p[5] + 1, 14, 14, 7, "#ffd84a", "#7a1010", 1); K.t("" + (s === 2 ? [1, 2][k] : k + 1), p[4] + 8, p[5] + 2.5, 10.5, "#7a1010", { a: "c" }); }
    });
    if (s === 4) { K.t("左の 上から 右へ つづく", 160, 163, 12, "#ffe8a8", { a: "c", w: 300 }); K.spr("satan", 40, 193, 0.95, { c: 1 }); K.t("ボスは サタン", 66, 181, 13, "#fff", { w: 110 }); K.t("オノは きかない！", 66, 196, 13, "#ff9a7a", { w: 130 }); K.t("8発", 300, 183, 22, "#ffe23c", { a: "r" }); } if (s === 5) K.t("左の 上から 右へ つづく", 160, 198, 12, "#ffe8a8", { a: "c", w: 300, o: "#10142a", ow: 3 }); if (s === 2) K.t("①から ②の 左下へ つづく", 312, 180, 11.5, "#ffe8a8", { a: "r", w: 88 }); if (s === 6) K.t("ジャンプして 顔を うつ", 160, 196, 13, "#ffe8a8", { a: "c", o: "#10142a", ow: 3 });
  }
  var START = { 1: [0x729, 184], 2: [0xD20, 184], 4: [0x600, 424], 5: [0x910, 424], 6: [0xD20, 424], 8: [0x410, 820], 10: [0x510, 176] };
  function flag(x, y) { var g = DS.g; g.fillStyle = "#fff"; g.fillRect(x - 0.6, y - 14, 1.4, 14); g.fillStyle = "#2ad05a"; g.beginPath(); g.moveTo(x + 0.8, y - 14); g.lineTo(x + 10, y - 10.5); g.lineTo(x + 0.8, y - 7); g.closePath(); g.fill(); g.strokeStyle = "#0a4a1a"; g.lineWidth = 0.8; g.stroke(); }

  // ---- てき ----
  function enemies(V) {
    var L = foes(V), g = DS.g; ORDER.forEach(function (t, i) {
      var F = FOE[t], x = 2 + (i & 1) * 159, y = 2 + (i >> 1) * 70.3, live = L.filter(function (q) { return q.t === t; })[0], left = F.hp - (live ? Math.min(F.hp, live.hit) : 0), j; K.box(x, y + 1.5, 157, 67, 7, "rgba(0,0,0,.35)"); K.box(x, y, 157, 67, 7, live ? "#ffe08a" : "#fff3d0", live ? "#e0301a" : "#7a5a2a", live ? 3 : 1.6);
      K.box(x + 4, y + 4, 44, 44, 5, "#3a3a7a"); K.spr(F.art, x + 26, y + 26, Math.min(1.2, 41 / ART[F.art][3], 41 / ART[F.art][2]), { c: 1 }); K.t(F.n, x + 52, y + 4, 13, "#3a1a10", { w: 101 }); K.t(WHERE[t], x + 52, y + 19.5, 10, "#8a5a30", { w: 52 }); K.t(left + "発", x + 152, y + 17.5, 15, "#c8281a", { a: "r", w: 46 });
      WP.forEach(function (w, k) { var u = x + 61 + k * 19.4, a = ART[w.art]; K.spr(w.art, u, y + 41, Math.min(1, 17 / a[2], 13 / a[3]), { c: 1, al: k === F.ng ? 0.5 : 1 }); if (k === F.ng) { g.strokeStyle = "#e0301a"; g.lineWidth = 2.6; g.beginPath(); g.moveTo(u - 7, y + 34); g.lineTo(u + 7, y + 48); g.moveTo(u + 7, y + 34); g.lineTo(u - 7, y + 48); g.stroke(); } }); K.t(F.tip, x + 7, y + 51, 11.5, "#3a1a10", { w: 144 });
    });
  }
  // ---- きろく ----
  function record(V) {
    var tot = 0, i, max = Math.max.apply(0, save.deaths.concat([1])); K.box(2, 2, 200, 210, 7, "#fff3d0", "#7a5a2a", 1.6); K.t("ステージごとの やられた回数", 11, 7, 12, "#8a1a10", { w: 182 });
    for (i = 0; i < 7; i++) { var y = 26 + i * 26, d = save.deaths[i], F = FOE[BOSS_OF[i]].art; tot += d; if (i === stage(V) && playing(V)) K.box(6, y - 2, 192, 25, 5, "#ffd84a"); K.spr(F, 20, y + 10, 21 / Math.max(ART[F][2], ART[F][3]), { c: 1 }); K.t("" + (i + 1), 36, y + 0.5, 11.5, "#8a1a10"); K.t(STAGE[i], 48, y + 0.5, 11.5, i <= save.reached ? "#3a1a10" : "#a89070", { w: 106 }); K.bar(36, y + 14, 118, 6, d / max, "#e0301a", "#e4d0a0"); K.t("" + d, 192, y + 2, 17, d ? "#c8281a" : "#b8a080", { a: "r" }); }
    [["やられた 合計", tot, "naked"], ["持ち替えた 回数", save.swaps, "axe"], ["いちばん先", (save.reached + 1) + "面", "king"], ["城へ もどされた", save.back, "cross"]].forEach(function (q, k) { var y = 2 + k * 43; K.box(206, y, 112, 40, 7, "#fff3d0", "#7a5a2a", 1.6); K.spr(q[2], 221, y + 25, Math.min(1.1, 20 / ART[q[2]][3], 22 / ART[q[2]][2]), { c: 1 }); K.t(q[0], 312, y + 4, 10.5, "#8a5a30", { a: "r", w: 98 }); K.t("" + q[1], 311, y + 17, 18, "#3a1a10", { a: "r" }); });
    K.btn("reset", 206, 177, 112, 33, arm ? "もう一度で 消える" : "記録を 消す", arm ? "#e0301a" : "#6a5a7a", "#fff", 12);
  }
  DS.dbg = function () { var V = DS.V, L = foes(V); return { foes: L, strong: strong(V, L), armor: armor, playing: playing(V), me: me(V), save: save }; };
  DS.start({
    assets: { art: "assets/art.png", tiles: "assets/tiles.png" },
    init: function (V) { var d = { mode: 2, demo: 0, pl: 0, area: 0, stage: 0, loop1: 0, loop2: 0, weapon: 0, wkeep1: 0x40, wkeep2: 0x40, f0: 0, f3: 0, s0: 0, s3: 0, xh: 0, xl: 0, yh: 0, yl: 0, tm: 0, ts10: 0, ts1: 0, lives1: 3, lives2: 3, boss: 0 }; for (var k in d) if (!(k in V)) V[k] = d[k]; },
    update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; if (flash > 0) flash--; K.begin(); sky(); [play, map, enemies, record][tab](V); K.tabs(TABS, tab, { bg: "#2a1a3a", on: "#ffd84a", onT: "#7a1010", off: "#6a4a9a", offT: "#fff", line: "#ffe8c0" }); },
    tap: function (id) {
      if (id !== "reset") arm = 0; if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); pick = -1; } else if (id.indexOf("st:") === 0) pick = +id.slice(3); else if (id.indexOf("w:") === 0) swap(DS.V, +id.slice(2)); else if (id === "reset") { if (arm) { save = fresh(); persist(); arm = 0; } else arm = 1; }
    }
  });
})();
