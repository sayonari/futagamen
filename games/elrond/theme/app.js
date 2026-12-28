/* 伝説の騎士エルロンド 2画面目 ―― 騎士の旅じたく
 *  旅の地図 … ゲームに出てくる「THE MAP」の絵．体力・宝石・鍵．いまいるエリア
 *  持ち物   … 手に入れた武器と道具（本物の絵）
 *  歩いた道 … エリアごとに，歩いた画面が石だたみになっていく
 *  武勲     … やられた数と記録
 * 読むだけ（書き込みなし）．番地は games/elrond/NOTES.md */
(function () {
  "use strict";
  var K = KIT, INK = "#f4e8c8", SUB = "#a89468", GOLD = "#ffd860", RED = "#ff6048", prevLife = -1, prevArea = 0, wasI = "";
  var ITEMS = [["i0", "投げる短剣", "dagger"], ["i4", "戦いのオノ", "axe"], ["i1", "守りの盾", "shield"], ["i2", "羽　ふわりと落ちる", "feather"], ["i3", "浮かぶ薬", "potion"]], KEYS = [["k0", "青の鍵"], ["k1", "赤の鍵"], ["k2", "桃の鍵"]];
  var SLOT = { 5: "ふしぎの杖", 6: "やみのマント", 7: "力のブーツ", 8: "溶岩のブーツ", 10: "角笛", 12: "力の杖" };      // 特別な道具の名前は Data Crystal の表から（日本版で取って確かめたものではない）
  function playing(V) { return V.life > 0 && V.life <= 99; } function gems(V) { return V.gh * 100 + V.gl; } function px(V) { return V.xh * 256 + V.xl; } function py(V) { return V.yh * 256 + V.yl; }
  function aname(a) { return +a === 0 ? "はじまりの森" : "エリア " + a; }
  var walk = K.walk({ key: function (V) { return "a" + V.area; }, cell: function (V) { return playing(V) ? [px(V) >> 8, Math.floor(py(V) / 192)] : null; } });
  function bg() { DK.put("bg", 0, 0, 320, 240, function (g, w, h) { DK.paint.wood(g, w, h, { c: ["#3c2816", "#33210f", "#442e1a"], n: 7, line: "#1a0e04" }); }); }
  function card(x, y, w, h) { DK.card(x, y, w, h, { c: "#1c2c1c", c2: "#0e180e", line: "#58d838", lw: 1.6, r: 2, key: "c", more: function (g) { [[0, 0], [w, 0], [0, h], [w, h]].forEach(function (p) { g.fillStyle = "#101010"; g.beginPath(); g.arc(Math.min(w - 4, Math.max(4, p[0])), Math.min(h - 4, Math.max(4, p[1])), 4.4, 0, 6.3); g.fill(); g.fillStyle = "#58d838"; g.beginPath(); g.arc(Math.min(w - 4, Math.max(4, p[0])), Math.min(h - 4, Math.max(4, p[1])), 3.3, 0, 6.3); g.fill(); g.fillStyle = "#c8ff90"; g.fillRect(Math.min(w - 5, Math.max(3, p[0] - 1)), Math.min(h - 5, Math.max(3, p[1] - 1)), 1.4, 1.2); }); } }); }      // ゲーム画面の下にある，鋲つきの緑の枠
  function drawMap(V) {
    var g = DS.g, on = playing(V), i, S = 0.86, X = 8, Y = 8, low = on && V.life <= 3; bg(); card(4, 4, 206, 207); DK.put("night", 9, 9, 196, 197, function (q, w, h) { q.fillStyle = DK.grad(q, 0, 0, 0, h, ["#141c44", "#2c2448", "#0c0a14"]); q.fillRect(0, 0, w, h); q.fillStyle = "#f4ecc0"; q.beginPath(); q.arc(74, 22, 9, 0, 6.3); q.fill(); q.fillStyle = "#1a2048"; q.beginPath(); q.arc(78, 20, 8, 0, 6.3); q.fill(); var R = DK.rnd(4); q.fillStyle = "#fff"; for (var k = 0; k < 40; k++) { q.globalAlpha = R(); q.fillRect(R() * w, R() * 80, 0.8, 0.8); } q.globalAlpha = 1; q.fillStyle = "#140e10"; q.fillRect(0, 84, w, h - 84); });
    g.imageSmoothingEnabled = false; DK.art("castle", X + 136 * S, Y, S); DK.art("map", X, Y + 48 * S, S); if ((DS.tick % 50) < 8) DK.glint(X + 163 * S, Y + 10, 8, "#ffe8a0");
    if (on && V.area === 0) DK.sticker(DS.tick & 8 ? "kn" : "walk", X + 24 * S, Y + 84 - (DS.tick & 8 ? 1 : 0), 0.75, { edge: 1.3 });
    card(214, 4, 102, 82); DS.sys("体力", 222, 10, 10, SUB); DK.bold(on ? V.life * 100 : "-", 309, 8, 17, low ? (DS.tick & 4 ? "#fff" : RED) : INK, "right"); for (i = 0; i < 30; i++) { g.fillStyle = on && i < V.life ? (low ? RED : i < 15 ? "#ff8860" : "#ffc060") : "#2c3828"; g.fillRect(222 + (i % 15) * 5.8, 31 + (i / 15 | 0) * 9, 4.6, 7); } DK.artc("gem", 230, 68, 1); DK.bold(on ? gems(V) : "-", 309, 60, 16, "#ff9cf0", "right");
    card(214, 90, 102, 56); DS.sys("いまの場所", 222, 96, 9, SUB); DK.fitx(on ? aname(V.area) : "冒険の前", 265, 108, 13, GOLD, "center", 90, true); DS.sys(on ? "ここで やられた " + (K.save.ad[V.area] || 0) : "姫を 助けに 行こう", 265, 128, 9, INK, "center");
    card(214, 150, 102, 61); DS.sys("鍵", 222, 156, 9, SUB); KEYS.forEach(function (k, j) { var h = V[k[0]] > 0; DK.artc("k" + j, 236 + j * 29, 176, 1.67, h ? {} : { sil: "#2c3828" }); if (h && (DS.tick + j * 13) % 44 < 7) DK.glint(230 + j * 29, 172, 6, "#fff"); }); DS.sys("合う色の 扉が ひらく", 265, 194, 8.5, INK, "center");
  }
  function drawBag(V) {
    var g = DS.g, on = playing(V), i; bg(); card(4, 4, 108, 207); DK.put("hb", 9, 9, 98, 197, function (q, w, h) { q.fillStyle = DK.rad(q, w / 2, 90, 6, 100, ["#5c4420", "#140e08"]); q.fillRect(0, 0, w, h); }); DK.artb("hero", 58, 168, 1.33); DS.sys("特別な 道具", 58, 176, 9, SUB, "center"); DK.fitx(on ? SLOT[V.slot] || (V.slot ? "なぞの道具" : "なし") : "-", 58, 189, 11, GOLD, "center", 92, true);
    card(116, 4, 200, 207); ITEMS.forEach(function (it, j) { var h = on && V[it[0]] > 0, y = 11 + j * 39; DK.well(124, y, 34, 34, h ? "#2c48a8" : "#101810", 3); g.strokeStyle = h ? "#6890ff" : "#2c3c2c"; g.lineWidth = 1.2; g.strokeRect(124.5, y + 0.5, 33, 33); DK.artc(it[2], 141, y + 17, 1.67, h ? {} : { sil: "#28342c" }); if (h && (DS.tick + j * 11) % 60 < 7) DK.glint(150, y + 8, 7, "#fff"); DK.bold(h ? it[1] : "？？？", 168, y + 10, 12.5, h ? INK : "#5c6858"); });
  }
  function drawWalk(V) {
    var g = DS.g, on = playing(V), n; bg(); card(4, 4, 312, 207); DK.bold(on ? aname(V.area) : "歩いた道", 160, 11, 13, GOLD, "center"); n = walk.draw(V, 14, 32, 292, 170, function (x, y, w, h, me, p) {
      DS.rect(x + 1, y + 1, w - 2, h - 2, me ? "#8a6a24" : "#4c5444"); g.fillStyle = me ? "#c89c40" : "#6c7860"; for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) g.fillRect(x + 2.5 + c * (w - 4) / 3 - (r & 1 ? 2 : 0), y + 2.5 + r * (h - 4) / 3, (w - 4) / 3 - 1.5, (h - 4) / 3 - 1.5); g.fillStyle = GOLD; if (p[2] & 2) g.fillRect(x + w - 2, y + h / 2 - 2, 4, 4); if (p[2] & 4) g.fillRect(x - 2, y + h / 2 - 2, 4, 4); if (p[2] & 8) g.fillRect(x + w / 2 - 2, y + h - 2, 4, 4); if (p[2] & 16) g.fillRect(x + w / 2 - 2, y - 2, 4, 4);
      if (me) DK.sticker(DS.tick & 4 ? "walk" : "walk2", x + w / 2, y + h / 2 - 2, Math.min(1, h / 30), { edge: 1.3 });
    }, 46, 40); if (!n) { DK.artb("kn", 160, 130, 2); DS.sys("歩いた所が 石だたみに なっていく", 160, 144, 12, INK, "center"); }
  }
  K.start({
    key: "elrond_ds", defaults: { life: 0, gh: 0, gl: 0, slot: 0, area: 0, xl: 0, xh: 0, yl: 0, yh: 0, i0: 0, i1: 0, i2: 0, i3: 0, i4: 0, k0: 0, k1: 0, k2: 0 },
    stages: ["冒険ぜんたい"], stage: function () { return 0; }, playing: playing, lives: null, fresh: function () { return { ad: {}, maxGem: 0, areas: {} }; },
    update: function (V, first, K) {
      if (!first && prevLife > 0 && V.life === 0) { K.save.ad[prevArea] = (K.save.ad[prevArea] || 0) + 1; K.save.deaths[0]++; K.persist(); K.say("無念… " + DS.tr(aname(prevArea)), 60); DS.buzz(70); }      // 体力が 0 になった瞬間を「やられた」と数える（直前にいたエリアへ足す）
      prevLife = V.life; if (!playing(V)) { wasI = ""; return; } prevArea = V.area; var s = ITEMS.concat(KEYS).map(function (t) { return V[t[0]] > 0 ? 1 : 0; }).join(""); if (wasI && !first && s !== wasI) ITEMS.concat(KEYS).forEach(function (t, i) { if (s[i] === "1" && wasI[i] === "0") { K.say(DS.tr(t[1].split("　")[0]) + DS.tr(" を 手に入れた！"), 50); DS.buzz(30); } }); wasI = s;
      if (!K.save.areas[V.area]) { K.save.areas[V.area] = 1; K.persist(); } if (gems(V) > K.save.maxGem && gems(V) < 10000) { K.save.maxGem = gems(V); K.persist(); }
    },
    record: function (K) { var r = Object.keys(K.save.ad).map(function (a) { return [+a, K.save.ad[a]]; }).sort(function (a, b) { return b[1] - a[1]; }), out = [["足をふみいれた場所", Object.keys(K.save.areas).length], ["いちばん 集めた宝石", K.save.maxGem]]; r.slice(0, 4).forEach(function (e) { out.push([aname(e[0]), "× " + e[1]]); }); return out; },
    tabs: [{ name: "旅の地図", draw: drawMap }, { name: "持ち物", draw: drawBag }, { name: "歩いた道", update: walk.update, draw: drawWalk }],
    skin: { bg: bg, card: card, ink: INK, sub: SUB, hot: GOLD, acc: "#58a838", face: "blue", dead: "blue", record: "武勲", none: "まだ 一度も たおれていない", btn: { c: "#7c3418", c2: "#50200c" }, tabs: { bg: "#140c04", on: "#58c838", on2: "#2c8018", off: "#4c4024", off2: "#322a16", inkOn: "#0c2004", inkOff: "#e0d0a0", line: "#1c1408", icons: ["castle", "axe", "walk", "blue"], z: 12.5 } }
  });
})();
