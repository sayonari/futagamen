/* 忍者龍剣伝 1〜3 の下画面（3本とも同じ物．本ごとの違いは app.js の CFG だけ．直すときは3つとも同じにする）
 *  たたかう … この先 2画面半ぶんの本物の地形に，斬れる物の中身・出てくる敵・自分を出す．つぎの中身3つ．忍術の持ち替え
 *             ボスの部屋では，ボスの絵と「あと何発」・よけ方・効いた忍術
 *  ちず     … いまいる場面の全体図（中身つき）．◀ ▶ で ほかの場面も見られる     ボス … 全部のボスの倒し方     きろく … 章ごとの やられた回数など
 * 絵と表は build.py が手元の ROM から作る（window.ART，window.NJ）．番地は NOTES.md
 */
window.NINJA = function (CFG) {
  "use strict";
  var TABS = [["たたかう", "hero"], ["ちず", "lamp"], ["ボス", CFG.bosses[0].spr], ["きろく", "i" + CFG.lifeItem]], tab = +(DS.q.get("tab") || 0);
  var NACT = CFG.nact, C = CFG.col, KAN = "一二三四五六七八";
  function fresh() { var d = []; for (var i = 0; i < NACT; i++) d.push(0); return { stock: [], deaths: d, swaps: 0, reached: 0, clears: 0 }; }
  var save = DS.load(CFG.key, null) || fresh();
  var queue = [], msg = "", msgT = 0, last = null, pending = null, arm = 0, flash = -1, flashT = 0, sawTitle = false, look = -1, pick = -1, dir = 1, lastX = -999, hurtT = 0, lastHp = 16, offT = 99;

  function persist() { DS.save(CFG.key, save); }
  function say(s) { msg = s; msgT = 40; }
  function aidx(id) { for (var i = 0; i < CFG.arts.length; i++) if (CFG.arts[i].id === id) return i; return -1; }
  function playing(V) { return CFG.playing(V); }
  // 画面に出すかどうか：敵に当たった直後などは，プレイ中の印が 1〜2 秒だけ消える（書き込みはそのあいだ断る）．それで題名の画面にもどって見えないようにする
  function show(V) { return playing(V) || offT < 25 && !CFG.isTitle(V) && !V.over; }
  function room(V) { return Math.max(0, Math.min(47, CFG.room(V))); }
  function nameOf(r) { return CFG.names[r]; }
  function act(r) { return +nameOf(r)[0] - 1; }
  function owned(i) { return save.stock.indexOf(CFG.arts[i].id) >= 0; }
  function bossOf(r) { for (var i = 0; i < CFG.bosses.length; i++) if (CFG.bosses[i].room === r) return i; return -1; }

  // ---- 忍術の持ち替え ----
  function canWrite(V) {
    if (!playing(V)) return "いまは 持ち替えられません";
    if (queue.length) return "持ち替えの途中です";
    if (CFG.special && V.art === CFG.special.id) return CFG.special.name + "の最中は 持ち替えられません";
    if (CFG.busy(V)) return "wait";                       // 忍術の弾が残っている → 消えるまで待つ
    return "";
  }
  function doSwap(V, i) {
    var w = CFG.writes(i, V);
    if (!w) { say("いまは 持ち替えられません"); return; }
    queue = w.slice(); flush(); save.swaps++; persist(); say(CFG.arts[i].name + "に 持ち替えた！"); flash = i; flashT = 10; if (DS.buzz) DS.buzz(15);
  }
  // 書き込みは値が届くたびに5バイト（物体の枠1つぶん）まで．最後の1バイトで忍術が切り替わる順に並んでいる．途中で術を使われたら，弾が消えるまで続きを待つ
  function flush(V) { if (queue.length && !(V && CFG.busy(V))) DS.writes(queue.splice(0, 5)); }
  function swap(V, i) {
    var a = CFG.arts[i];
    if (!owned(i)) return say("まだ 手に入れていません"); if (V.art === a.id) return say("もう " + a.name + "です");
    var why = canWrite(V);
    if (why === "wait") { pending = { i: i, t: 25 }; return say("術が消えたら 持ち替えます…"); }
    if (why) return say(why); doSwap(V, i);
  }
  function update(V, first) {
    var on = playing(V); offT = on ? 0 : offT + 1;
    // あたらしいゲーム（タイトルなどを通ってから，1-1・得点 0・忍術なしで始まった）ならストックを空にする．やられたあとの再開はここには来ない
    if (CFG.isTitle(V)) sawTitle = true; if (!on) queue = []; else flush(V); if (on && CFG.after) CFG.after(V);
    if (on) { if (sawTitle && CFG.newGame(V) && save.stock.length) { save.stock = []; persist(); } sawTitle = false; }
    var k = aidx(V.art);
    if (on && k >= 0 && !owned(k)) { save.stock.push(V.art); persist(); if (!first) { say(CFG.arts[k].name + "を ストックした！"); flash = k; flashT = 14; } }
    if (pending) { var why = canWrite(V); if (!why) { doSwap(V, pending.i); pending = null; } else if (why !== "wait" || --pending.t <= 0) { pending = null; say("持ち替えを とりやめました"); } }
    // やられた回数：残機が 1 減った／残機 0 でやられてコンティニューした（プレイ画面をいったん離れてから残機が増えた）
    if (on) {
      var a = act(room(V)), x = CFG.cam(V).x + CFG.me(V).x; if (Math.abs(x - lastX) > 90) { dir = x < size(room(V)).w / 2 ? 1 : -1; lastX = x; } else if (Math.abs(x - lastX) > 2) { dir = x > lastX ? 1 : -1; lastX = x; } if (V.hp < lastHp) hurtT = 6; lastHp = V.hp;
      if (last && (V.lives === last.lives - 1 || (last.lives === 0 && V.lives > 0 && last.off))) { save.deaths[last.act]++; persist(); }
      if (a > save.reached) { save.reached = a; persist(); } last = { lives: V.lives, act: a, off: false };
    } else if (last && (offT > 30 || V.over)) last.off = true;
  }

  // ---- 地図 ----
  function R(r) { return NJ.rooms[r]; }
  function size(r) { var m = R(r).m; return { w: m[0].length * 32, h: m.length * 32 }; }
  function chunk(r, cx, cy, z) {
    var s = size(r), cw = Math.min(256, s.w - cx * 256), ch = Math.min(256, s.h - cy * 256); if (cx < 0 || cy < 0 || cw <= 0 || ch <= 0 || !DS.img.tiles || !DS.img.tiles.width) return null;
    return K.cache("m" + [r, cx, cy, z], cw * z, ch * z, function (g) {
      g.scale(z, z); g.imageSmoothingEnabled = z < 0.34; var m = R(r).m;
      for (var y = 0; y < ch / 32; y++) for (var x = 0; x < cw / 32; x++) { var b = m[cy * 8 + y].charCodeAt(cx * 8 + x) - 256; g.drawImage(DS.img.tiles, (b & 31) * 32, (b >> 5) * 32, 32, 32, x * 32, y * 32, 32.6, 32.6); }
    }, z < 0.34 ? 4 : 3);
  }
  function land(r, x, y, w, h, dx, dy, z) { for (var cy = Math.floor(y / 256); cy * 256 < y + h; cy++) for (var cx = Math.floor(x / 256); cx * 256 < x + w; cx++) { var c = chunk(r, cx, cy, z); if (c) K.draw(c, dx + (cx * 256 - x) * z, dy + (cy * 256 - y) * z); } }
  function at(n, x, y, z, o) { var a = window.ART && ART[n]; if (a) K.spr(n, x - (a[4] || 0) * z, y - (a[5] || 0) * z, z, o); }
  function orb(t, x, y, d, dim) { var g = DS.g; g.beginPath(); g.arc(x, y, d * 0.62, 0, 7); g.fillStyle = dim ? "rgba(255,246,216,.6)" : CFG.good.indexOf(t) >= 0 ? "#ffe23c" : "#fff6dc"; g.fill(); g.lineWidth = Math.max(1, d * 0.08); g.strokeStyle = "#5a2a10"; g.stroke(); K.spr("i" + t, x, y, d / 18, { c: 1 }); }
  // 中身がもう出た物は，ゲームの「出した印」では地図の外の物まで分からないので，取ったかどうかは描かない
  function wide(V, r, x0, y0, W, H, z) {
    var g = DS.g, s = size(r), c = CFG.cam(V), m = CFG.me(V), on = show(V), w = W / z, h = H / z, mx = c.x + m.x, my = c.y + m.y - CFG.top, t = DS.tick, vert = R(r).v;
    var x = s.w <= w ? (s.w - w) / 2 : Math.max(0, Math.min(s.w - w, mx - w * (dir > 0 ? 0.3 : 0.7))), y = s.h <= h ? (s.h - h) / 2 : Math.max(0, Math.min(s.h - h, my - h * 0.6)); if (!on) x = s.w <= w ? x : (t * 3) % Math.max(1, s.w - w);
    var X = function (v) { return x0 + (v - x) * z; }, Y = function (v) { return y0 + (v - y) * z; }, i;
    K.box(x0 - 1.5, y0 - 1.5, W + 3, H + 3, 6, "#0a0a18", "#fff", 2); g.save(); K.path(g, x0, y0, W, H, 4.5); g.clip(); land(r, Math.max(0, x), Math.max(0, y), Math.min(w, s.w - Math.max(0, x)), Math.min(h, s.h - Math.max(0, y)), X(Math.max(0, x)), Y(Math.max(0, y)), z);
    // いま上の画面に見えている範囲
    if (on && bossOf(r) < 0) { g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 1.2; g.setLineDash && g.setLineDash([4, 3]); g.strokeRect(X(c.x), Y(c.y) + 1, 256 * z, Math.min(192, s.h) * z - 2); g.setLineDash && g.setLineDash([]); }
    R(r).fo.forEach(function (f) { var q = X(f[0]), u = Y(f[1]), n = "f" + f[2]; if (q < x0 - 20 || q > x0 + W + 20 || u < y0 - 20 || u > y0 + H + 20) return; if (!K.has(n)) { if (bossOf(r) < 0) { K.box(q - 5, u - 12, 10, 10, 5, "#e8301a", "#fff", 1.5); } return; } at(n, q, u, z * 1.05, { al: 0.95, flip: false }); });
    R(r).it.forEach(function (o) { var q = X(o[0]), u = Y(o[1]); if (q > x0 - 9 && q < x0 + W + 9 && u > y0 - 9 && u < y0 + H + 9) orb(o[2], q, u + Math.sin(t * 0.22 + o[0]) * 1.1, CFG.good.indexOf(o[2]) >= 0 ? 17 : 14); });
    if (on) { at("hero", X(mx), Y(my), z * 1.25, { flip: dir < 0 }); K.arrow(g, X(mx), Math.max(y0 + 7, Y(my) - 30 * z * 1.25 - 7 + (t >> 1 & 1) * 1.5), 1.57, 6, "#ffe23c"); }
    g.restore();
    if (on && !vert && s.w > 300) { K.box(x0 + 4, y0 + H - 6, W - 8, 4, 2, "rgba(0,0,0,.6)", "rgba(255,255,255,.5)", 0.6); K.box(x0 + 4 + (W - 8) * Math.max(0, Math.min(1, mx / s.w)) - 3, y0 + H - 7.5, 7, 7, 3.5, "#ffe23c", "#5a2a10", 1); }
  }
  function nextItems(V, r) {
    var c = CFG.cam(V), m = CFG.me(V), mx = c.x + m.x, my = c.y + m.y - CFG.top, v = R(r).v;
    return R(r).it.map(function (o) { return { t: o[2], d: v ? my - o[1] : (o[0] - mx) * dir }; }).filter(function (o) { return o.d > -24; }).sort(function (a, b) { return a.d - b.d; }).slice(0, 3);
  }

  // ---- たたかう ----
  function strip(x, y, w, h, a, b, col, ic) {
    K.box(x, y + 1.5, w, h, 7, "rgba(0,0,0,.4)"); K.box(x, y, w, h, 7, col, "#fff", 2); var q = ic ? 34 : 9; if (ic) { if (ic[0] === "i") orb(+ic.slice(1), x + 19, y + h / 2, 19); else if (K.has(ic)) K.spr(ic, x + 19, y + h / 2, Math.min(1.1, (h - 6) / ART[ic][3], 28 / ART[ic][2]), { c: 1 }); }
    if (w < 230 && b) { K.t(a, x + q, y + 4, 14, "#fff", { w: w - q - 6, o: "rgba(0,0,0,.4)", ow: 2 }); K.p(b, x + q, y + 20, w - q - 6, h - 22, 11.5, "#fff", { lh: 1.12 }); return; }
    var tw = Math.min(b ? w * 0.5 : w - q - 6, K.tw(a, 17)); K.t(a, x + q, y + h / 2 - 9, 17, "#fff", { w: tw + 1, o: "rgba(0,0,0,.4)", ow: 2.5 }); if (b) K.p(b, x + q + tw + 9, y + 2, w - q - tw - 15, h - 4, 13, "#fff", { v: "m", lh: 1.14 });
  }
  function coach(V, r, x, y, w, h) {
    var red = DS.tick >> 1 & 1 ? "#e8301a" : "#b81808", cur = aidx(V.art), sp = CFG.special && V.art === CFG.special.id;
    if (msgT > 0) return strip(x, y, w, h, msg, "", "#1a7a9a", flash >= 0 && flashT > 0 ? "i" + CFG.arts[flash].icon : "hero");
    if (!show(V)) return strip(x, y, w, h, CFG.isTitle(V) ? "START で はじまる" : V.over ? "ゲームオーバー" : nameOf(r) + " へ", "", C.main, "hero");
    if (V.pause) return strip(x, y, w, h, "ポーズ中", CFG.pauseNote || "忍術は いま 持ち替えられる", "#4a5a8a", "hero");
    if (V.hp <= 4 && DS.tick % 40 < 24) return strip(x, y, w, h, "体力が ない！", "", red, "hero"); if (V.time <= 30) return strip(x, y, w, h, "いそげ！", "のこり時間が ない", red, "hero"); if (sp) return strip(x, y, w, h, "むてき！", "いまのうちに 進もう", "#d08000", "i" + CFG.special.icon);
    var L = nextItems(V, r), i; if (!L.length) { if (cur >= 0) return strip(x, y, w, h, CFG.arts[cur].name, CFG.arts[cur].note, C.main, "i" + CFG.arts[cur].icon); return strip(x, y, w, h, nameOf(r), "この先に 斬れる物は ない", C.main, "hero"); }
    K.box(x, y + 1.5, w, h, 7, "rgba(0,0,0,.4)"); K.box(x, y, w, h, 7, C.paper, C.main, 2); var nar = w < 230, n = nar ? 2 : 3, cw = (w - (nar ? 6 : 38)) / n; if (!nar) K.t("つぎ", x + 7, y + h / 2 - 7, 13, C.main, { w: 30 });
    for (i = 0; i < Math.min(n, L.length); i++) { var q = x + (nar ? 4 : 37) + i * cw; orb(L[i].t, q + 13, y + h / 2, 17); K.p(CFG.items[L[i].t], q + 27, y + 2, cw - 29, h - 4, 12.5, "#3a1a10", { v: "m", lh: 1.1 }); }
  }
  function arts(V, x, y, w, h, cols) {
    var n = CFG.arts.length, cw = w / cols, cur = aidx(V.art), B = CFG.bosses[bossOf(room(V))];
    for (var i = 0; i < n; i++) {
      var a = CFG.arts[i], bx = x + i % cols * cw, by = y + Math.floor(i / cols) * (h + 3), bw = cw - 3, on = i === cur, has = owned(i), c = bx + bw / 2, u = Math.floor(V.ninpo / a.cost);
      K.box(bx, by + 1.5, bw, h, 7, "rgba(0,0,0,.4)"); K.box(bx, by, bw, h, 7, flash === i && flashT & 2 ? "#fff" : on ? "#ffd84a" : has ? C.paper : "#8a86a0", on ? "#e0301a" : "#5a3a2a", on ? 3 : 1.5);
      K.spr("i" + a.icon, c - 11, by + h * 0.27, Math.min(1.45, h * 0.46 / 16), { c: 1, al: has ? 1 : 0.35 }); K.t(has ? "" + u : "–", c + 19, by + h * 0.27 - 8, 16, !has ? "#5a566a" : u ? "#1a5a9a" : "#d02a10", { a: "c", w: 24 });
      if (on) K.t("回", c + 19, by + h * 0.27 + 7, 8, "#6a4a2a", { a: "c", w: 24 });
      K.t(has ? a.name : "まだ ない", c, by + h - 16, 12, has ? "#3a1a10" : "#4a465a", { a: "c", w: bw - 6 }); DS.hit("a:" + i, bx - 1, by - 2, cw, h + 5);
      if (B && B.best === i && has && !on) K.arrow(DS.g, bx + bw - 9, by + 7 + (DS.tick >> 2 & 1) * 1.5, 1.57, 6, "#e0301a");
    }
  }
  function cells(x, y, w, h, v, max, col) { var cw = w / max; for (var i = 0; i < max; i++) K.box(x + i * cw, y, cw - 1, h, 1.5, i < v ? col : "rgba(255,255,255,.18)"); }
  function status(V, x, y, w, nar) {
    var low = V.hp <= 4, bl = DS.tick >> 2 & 1, tl = show(V) && V.time <= 30, h = nar ? 43 : 21; K.box(x, y, w, h, 6, C.dark, C.line, 1.4);
    var hc = hurtT > 0 ? "#fff" : low ? bl ? "#ff4a2a" : "#ffe23c" : "#ff8ab8"; if (hurtT > 0) hurtT--;
    K.t("体力", x + 7, y + 5, 11, "#fff", { w: 24 }); cells(x + 33, y + 5, nar ? w - 66 : 88, 11, V.hp, 16, hc); K.t("" + V.hp, nar ? x + w - 8 : x + 141, y + 4, 13, low ? hc : "#fff", { a: "r" });
    var y2 = nar ? y + 22 : y, X = nar ? x + 7 : x + 150; K.t("忍力", X, y2 + 5, 11, "#8ae8ff", { w: 24 }); K.t(V.ninpo + (V.ninpomax ? "/" + V.ninpomax : ""), X + 27, y2 + 4, 13, "#8ae8ff", { w: 42 });
    K.t("時間", X + (nar ? 76 : 74), y2 + 6, 10, "#c8b8e8", { w: 22 }); K.t("" + V.time, X + (nar ? 100 : 98), y2 + 3.5, 14, tl ? bl ? "#ff5a3a" : "#ffe23c" : "#fff", { w: 28 }); at("hero", x + w - 30, y2 + 14, 0.42); K.t("×" + (V.lives > 99 ? 0 : V.lives), x + w - 7, y2 + 4, 13, "#fff", { a: "r", w: 20 });
  }
  function bossPanel(V, r, b) {
    var B = CFG.bosses[b], p = CFG.boss && CFG.boss(V), g = DS.g, z = 0.51; wide(V, r, 4, 4, 130, 97, z);
    if (p && show(V)) { g.save(); K.path(g, 4, 4, 130, 97, 4.5); g.clip(); at(B.spr, 4 + p.x * z, 4 + (p.y - CFG.top) * z, z); g.restore(); }
    K.box(139, 2, 179, 101, 7, "#4a1030", "#ffd84a", 2); K.t(B.name, 147, 7, 14, "#ffd84a", { w: 163 }); var bl = V.bosshp > 0; K.t(bl ? "あと" : "たおした！", 147, 30, 13, "#fff", { w: 120 }); if (bl) { K.t("" + V.bosshp, 178, 22, 27, "#fff", { o: "#d02a10", ow: 5 }); K.t("発", 178 + K.tw("" + V.bosshp, 27) + 6, 30, 13, "#fff", { w: 22 }); }
    cells(238, 30, 74, 13, V.bosshp, 16, "#ff6a3a"); K.p(B.tip, 147, 51, 165, 49, 13.5, "#fff", { v: "m", lh: 1.16 });
    if (msgT > 0) coach(V, r, 2, 106, 316, 30); else if (V.hp <= 4) coach(V, r, 2, 106, 316, 30); else if (B.best >= 0) strip(2, 106, 316, 30, CFG.arts[B.best].name + (!owned(B.best) ? "が あれば" : B.why ? "が よい" : "が はやい"), B.why || "ためした中で いちばん 早く たおせた", "#b03a10", "i" + CFG.arts[B.best].icon); else strip(2, 106, 316, 30, B.why ? "剣で 斬る" : "剣で じゅうぶん", B.why || "忍術より 早く たおせた", "#b03a10", "hero");
  }
  // 分身の数（2作目）・長い剣（3作目）．地図の右上の札
  function badge(V, xr, y) { var a = CFG.extra ? CFG.extra(V) : 0, s = CFG.sword && CFG.sword(V), t = a ? "分身 " + a + "人" : s ? "長い剣" : ""; if (!t) return; var w = K.tw(t, 12) + 30; K.box(xr - w, y, w, 19, 5, "rgba(20,10,30,.78)", "#ffd84a", 1.2); orb(a ? 10 : 5, xr - w + 12, y + 9.5, 12); K.t(t, xr - w + 23, y + 3.5, 12, "#fff"); }
  function fight(V) {
    var r = room(V), b = bossOf(r), on = show(V), v = R(r).v;
    if (!on && CFG.isTitle(V)) { wide(V, 0, 4, 4, 312, 96, 0.5); K.t(CFG.title, 160, 22, 30, "#fff", { a: "c", o: C.main, ow: 8, w: 290, f: "serif" }); if (CFG.sub) K.t(CFG.sub, 160, 62, 17, "#ffe23c", { a: "c", o: "#1a0a1a", ow: 5, w: 280, f: "serif" }); at("hero", 40, 82, 1.1); at(CFG.bosses[0].spr, 280, 82, 1, { flip: 1 }); }
    else if (b >= 0) return bossPanel(V, r, b), arts(V, 2, 140, 318, 49, CFG.arts.length), status(V, 2, 192, 316);
    else if (v) { wide(V, r, 4, 4, 100, 205, 0.392); badge(V, 316, 2); K.t(nameOf(r), 112, 3, 15, "#fff", { o: C.dark, ow: 3, w: 200 }); coach(V, r, 110, 22, 208, 34); arts(V, 110, 61, 210, 49, 3); status(V, 110, 167, 208, 1); return; }
    else { wide(V, r, 4, 4, 312, 96, 0.5); K.box(7, 7, 14 + K.tw(nameOf(r), 14), 19, 5, "rgba(20,10,30,.78)", "#ffd84a", 1.2); K.t(nameOf(r), 14, 9.5, 14, "#ffd84a"); }
    if (on) badge(V, 312, 7); var warn = CFG.warn && on && msgT <= 0 && CFG.warn(V); if (warn && DS.tick % 60 < 26) strip(2, 105, 316, 31, "注意", warn, "#b81808", "hero"); else coach(V, r, 2, 105, 316, 31);
    arts(V, 2, 140, 318, 49, CFG.arts.length); status(V, 2, 192, 316);
  }

  // ---- ちず ----
  function map(V) {
    var now = room(V), r = look >= 0 ? look : now, s = size(r), g = DS.g, on = show(V), me = CFG.me(V), c = CFG.cam(V), v = R(r).v, W = 312, H = 146, best = null, k, z;
    K.btn("rm:-1", 3, 4, 42, 24, "◀", C.main, "#fff", 15); K.btn("rm:1", 275, 4, 42, 24, "▶", C.main, "#fff", 15); K.box(49, 3, 222, 26, 7, C.paper, C.main, 2); K.t(nameOf(r), 58, 7.5, 17, "#3a1a10", { w: 60 });
    var same = CFG.names.map(function (n, i) { return i; }).filter(function (i) { return nameOf(i).slice(0, 3) === nameOf(r).slice(0, 3); }); if (same.length > 1) K.t((same.indexOf(r) + 1) + " / " + same.length + " 部屋目", 122, 9.5, 13, "#6a4a2a", { w: 74 });
    if (r === now && on) K.t("いま ここ", 262, 9.5, 13, "#d02a10", { a: "r", w: 62 }); else if (on) K.btn("rm:now", 202, 6, 65, 20, "いまの所へ", "#d08000", "#fff", 11);
    // 横の部屋は何段かに折り返し，縦の部屋は何列かに分ける
    for (k = 1; k <= 6; k++) { z = v ? Math.min((W / k - 4) / s.w, H / (s.h / k)) : Math.min(W / (s.w / k), (H / k - 4) / s.h); if (!best || z > best.z) best = { k: k, z: z }; } k = best.k; z = Math.min(best.z, 0.72);
    var pw = v ? s.w : Math.ceil(s.w / k / 32) * 32, ph = v ? Math.ceil(s.h / k / 32) * 32 : s.h, gx = v ? (W - pw * z * k) / k : 0, gy = v ? 0 : (H - ph * z * k) / k; if (v) z = Math.min(z, H / ph); else z = Math.min(z, W / pw); z = Math.round(z * 1000) / 1000;
    for (var i = 0; i < k; i++) {
      var sx = v ? 0 : i * pw, sy = v ? i * ph : 0, w = Math.min(pw, s.w - sx), h = Math.min(ph, s.h - sy); if (w <= 0 || h <= 0) continue; var dx = 4 + (v ? i * (pw * z + gx) + gx / 2 : (W - pw * z) / 2), dy = 34 + (v ? 0 : i * (ph * z + gy) + gy / 2);
      K.box(dx - 1.5, dy - 1.5, w * z + 3, h * z + 3, 3, "#0a0a18", "#fff", 1.5); g.save(); g.beginPath(); g.rect(dx, dy, w * z, h * z); g.clip(); land(r, sx, sy, w, h, dx, dy, z);
      var inn = function (x, y) { return x >= sx - 8 && x < sx + w + 8 && y >= sy - 8 && y < sy + h + 8; }; g.restore();
      R(r).it.forEach(function (o) { if (inn(o[0], o[1]) && o[0] < sx + w && o[1] < sy + h) orb(o[2], Math.max(8, dx + (o[0] - sx) * z), dy + (o[1] - sy) * z, 12.5); });
      var B = CFG.bosses[bossOf(r)]; if (B && K.has(B.spr)) K.spr(B.spr, dx + 190 * z, dy + 110 * z, z * 1.1, { c: 1 });
      if (r === now && on) { var X = c.x + me.x, Y = c.y + me.y - CFG.top; if (X >= sx && X < sx + w && Y >= sy - 20 && Y < sy + h) { var qx = dx + (X - sx) * z, qy = dy + (Y - sy) * z; at("hero", qx, qy, Math.max(z, 0.5)); K.box(qx - 10, qy - 20, 20, 22, 11, "", DS.tick >> 1 & 1 ? "#ffe23c" : "#e0301a", 2); } }
    }
    // この場面の中身のまとめ
    var cnt = {}, ks; R(r).it.forEach(function (o) { cnt[o[2]] = (cnt[o[2]] || 0) + 1; }); ks = Object.keys(cnt).map(Number).sort(function (a, b) { return (CFG.good.indexOf(b) >= 0) - (CFG.good.indexOf(a) >= 0) || a - b; }); K.box(2, 185, 316, 27, 6, C.dark, C.line, 1.4);
    if (!ks.length) K.t(bossOf(r) >= 0 ? "ボスの部屋" : "この部屋に 斬れる物は ない", 160, 191, 14, "#fff", { a: "c", w: 300 }); var cw = Math.min(42, 308 / Math.max(1, ks.length)); ks.forEach(function (t, j) { var q = 6 + j * cw; orb(t, q + 9, 198.5, cw < 30 ? 12 : 15); K.t("" + cnt[t], q + (cw < 30 ? 18 : 21), 192, 13, "#fff", { w: cw - 20 }); });
  }
  // ---- ボス ----
  function bosses(V) {
    var n = CFG.bosses.length, r = room(V), i, p = pick; if (p < 0) { p = n - 1; for (i = 0; i < n; i++) if (CFG.bosses[i].room >= r) { p = i; break; } if (!show(V)) p = 0; }
    var cw = 316 / n; for (i = 0; i < n; i++) { var B = CFG.bosses[i], x = 2 + i * cw, on = i === p, a = window.ART && ART[B.spr]; K.box(x, 4, cw - 3, 58, 7, on ? "#ffd84a" : C.paper, on ? "#e0301a" : "#5a3a2a", on ? 3 : 1.5); if (a) K.spr(B.spr, x + cw / 2 - 1.5, 27, Math.min(0.95, (cw - 9) / a[2], 38 / a[3]), { c: 1 }); K.t(nameOf(B.room).slice(0, 3), x + cw / 2 - 1.5, 47, 12, "#3a1a10", { a: "c", w: cw - 6 }); DS.hit("b:" + i, x - 1, 2, cw, 62); }
    B = CFG.bosses[p]; a = window.ART && ART[B.spr]; K.box(2, 67, 316, 145, 8, "#4a1030", "#ffd84a", 2); K.box(9, 74, 92, 92, 8, "rgba(255,255,255,.12)"); if (a) K.spr(B.spr, 55, 120, Math.min(1.9, 84 / a[2], 84 / a[3]), { c: 1 });
    K.t(B.name, 110, 73, 17, "#ffd84a", { w: 200 }); K.t("16発で たおれる", 110, 96, 12.5, "#ffb8a0", { w: 200 }); K.p(B.tip, 110, 115, 200, 52, 14.5, "#fff", { lh: 1.2 });
    K.box(9, 171, 302, 34, 7, "#fff4d8", "#e0301a", 1.6); if (B.best >= 0) { orb(CFG.arts[B.best].icon, 28, 188, 20); K.t(CFG.arts[B.best].name, 46, 180, 15, "#3a1a10", { w: 98 }); } else { at("hero", 28, 199, 0.75); K.t("剣", 46, 180, 15, "#3a1a10"); } K.p(B.why || "ためした中で いちばん 早く たおせた", 150, 174, 156, 28, 12, "#7a3a1a", { v: "m", lh: 1.12 });
  }
  // ---- きろく ----
  function record(V) {
    var total = 0, i, on = show(V), hi = Math.max.apply(null, save.deaths.concat([5])), rh = 142 / NACT; for (i = 0; i < NACT; i++) total += save.deaths[i]; K.box(2, 4, 316, 164, 8, C.paper, C.main, 2); K.t("章ごとの やられた回数", 12, 9, 14, C.main, { w: 210 }); K.t("ぜんぶで " + total + "回", 308, 9, 13, "#d02a10", { a: "r", w: 90 });
    for (i = 0; i < NACT; i++) {
      var y = 27 + i * rh, d = save.deaths[i], cur = on && act(room(V)) === i, sp = null; CFG.bosses.forEach(function (b) { if (act(b.room) === i && !sp) sp = b.spr; }); if (cur) K.box(6, y, 308, rh - 1, 5, "#ffd84a"); K.t("第" + KAN[i] + "章", 12, y + rh / 2 - 7.5, 14, i <= save.reached ? "#3a1a10" : "#a89a80", { w: 50 });
      if (sp && K.has(sp)) K.spr(sp, 78, y + rh / 2, Math.min((rh - 2) / ART[sp][3], 26 / ART[sp][2]), i <= save.reached ? { c: 1 } : { c: 1, tint: "#a89a80" }); K.bar(98, y + rh / 2 - 5, 160, 10, d / hi, "#e8402a", "rgba(60,30,10,.18)"); K.t(d + "回", 308, y + rh / 2 - 7.5, 14, d ? "#3a1a10" : "#a89a80", { a: "r", w: 44 });
    }
    K.box(2, 172, 216, 40, 7, C.dark, C.line, 1.4); K.t("持ち替えた回数", 10, 177, 12, "#fff", { w: 150 }); K.t("" + save.swaps, 210, 176, 14, "#ffe23c", { a: "r" }); K.t("ためた忍術", 10, 195, 12, "#fff", { w: 150 }); K.t(save.stock.length + " / " + CFG.arts.length, 210, 194, 14, "#ffe23c", { a: "r" }); K.btn("reset", 224, 175, 92, 34, arm ? "もう一度で 消す" : "記録を 消す", arm ? "#d02a10" : "#6a5a7a", "#fff", 12);
  }
  function sky() {
    K.draw(K.cache("sky", 320, 240, function (g) {
      var q = g.createLinearGradient(0, 0, 0, 240), i; C.sky.forEach(function (c, k) { q.addColorStop(k / (C.sky.length - 1), c); }); g.fillStyle = q; g.fillRect(0, 0, 320, 240); g.fillStyle = "rgba(255,244,200,.5)"; g.beginPath(); g.arc(258, 60, 40, 0, 7); g.fill();
      [["rgba(20,10,50,.35)", 150, 26, 47], ["rgba(20,10,50,.5)", 178, 20, 31]].forEach(function (m, j) { g.fillStyle = m[0]; g.beginPath(); g.moveTo(0, 240); for (i = 0; i <= 320; i += 8) g.lineTo(i, m[1] - Math.abs(Math.sin(i / m[3] + j)) * m[2] - Math.sin(i / 13) * 3); g.lineTo(320, 240); g.fill(); });
    }), 0, 0);
  }
  DS.dbg = function () { return { stock: save.stock, deaths: save.deaths, pending: pending, room: room(DS.V), next: playing(DS.V) ? nextItems(DS.V, room(DS.V)) : [], tab: tab, best: (CFG.bosses[bossOf(room(DS.V))] || {}).name }; };
  DS.start({
    assets: { art: "assets/art.png", tiles: "assets/tiles.png" },
    init: function (V) { for (var k in CFG.defaults) if (!(k in V)) V[k] = CFG.defaults[k]; },
    update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; if (flashT > 0) flashT--; K.begin(); sky(); [fight, map, bosses, record][tab](V); K.tabs(TABS, tab, { bg: C.dark, on: "#ffd84a", onT: "#7a1010", off: C.main, offT: "#fff", line: "#ffe8c0" }); },
    tap: function (id) {
      if (id !== "reset") arm = 0; if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); look = pick = -1; }
      else if (id.indexOf("a:") === 0) swap(DS.V, +id.slice(2)); else if (id === "rm:now") look = -1; else if (id.indexOf("rm:") === 0) look = ((look >= 0 ? look : room(DS.V)) + +id.slice(3) + 48) % 48; else if (id.indexOf("b:") === 0) pick = +id.slice(2);
      else if (id === "reset") { if (arm) { save = fresh(); persist(); arm = 0; } else arm = 1; }
    }
  });
};
