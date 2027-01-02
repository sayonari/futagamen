/* 城の中身：部屋の名前，隠し物の一覧，部屋の絵（いまのゲームの升目をそのまま写す）．番地の意味は NOTES.md */
window.CASTLE = (function () {
  "use strict";
  var C = {}, D = window.MK || { rooms: {}, outer: [], shops: [], boss: [], bossx: [], order: [], omap: "" }, BIT = [128, 64, 32, 16, 8, 4, 2, 1];
  C.D = D;
  // 小部屋は「楽章」，奥の部屋は見た目から付けた呼び名（ゲームの中に部屋の名前は無い）
  C.MOVE = [1, 2, 4, 5, 6, 7, 8];
  C.NAME = { 1: ["第1楽章", "レンガの間"], 2: ["第2楽章", "はしごの間"], 4: ["第3楽章", "文字の間"], 5: ["第4楽章", "階段の間"], 6: ["第5楽章", "むらさきの間"], 7: ["第6楽章", "柱の間"], 8: ["第7楽章", "石の間"],
    10: ["間奏曲", "迷路 その1"], 19: ["間奏曲", "迷路 その2"], 20: ["間奏曲", "迷路 その3"], 11: ["間奏曲", "青の間 上"], 18: ["間奏曲", "青の間 下"], 12: ["間奏曲", "左の塔"], 13: ["間奏曲", "右の塔"], 14: ["間奏曲", "井戸の底"], 16: ["間奏曲", "井戸の奥"], 15: ["間奏曲", "火の間"],
    21: ["終楽章", "魔人の間 青"], 22: ["終楽章", "魔人の間 桃"], 23: ["終楽章", "魔人の間 緑"], 24: ["終楽章", "魔人の間 茶"] };
  C.INNER = [10, 11, 12, 13, 14, 15, 21];
  // 道具：ゲームに名前が出ない物は，絵とはたらきから付けた呼び名
  C.ITEM = { 0: ["ばねのくつ", "ばねのある所で 高く とべる"], 1: ["とびあがりぐつ", "いつでも どこでも 高く とべる"], 2: ["のこぎり", "窓から 城に はいれる"], 3: ["ちぢみ薬", "敵のボグに さわると 小さくなる"], 5: ["ランプ", "暗い部屋が 明るくなる"], 6: ["ハンマー", "見えない 外の扉を あける"],
    8: ["お金の箱", "お金が 10ドル もらえる"], 9: ["チョッキ", "火の部屋で 体を守る"], 10: ["羽", "体が軽くなり エレベーターに乗れる"], 11: ["目薬", "見えない物が 見える"], 12: ["ふわふわ傘", "ゆっくり 落ちる"], 13: ["剣", "シャボン玉を 強くする"], 14: ["水筒", "水で 火を消せる"] };
  C.ITEMS = [0, 3, 2, 6, 5, 9, 10, 12, 11, 13, 1, 14];
  // 店の番号 → [部屋（0＝城の外）, 場所の言葉, 品物の番号]
  C.SHOP = { 0: [1, "第1楽章の 隠し扉", 0], 1: [1, "第1楽章の 左上の扉", 1], 2: [0, "外 1階の 見えない扉（ハンマーで）", 2], 3: [0, "外 1階の まん中", 3], 4: [5, "第4楽章の 隠し扉", 0], 6: [15, "火の間の 番人のあと", 6], 7: [2, "第2楽章の 隠し扉", 5], 8: [4, "第3楽章の 隠し扉", 8], 9: [4, "第3楽章の 右下", 9],
    10: [6, "第5楽章の 右上", 10], 11: [0, "外 まん中の 窓（のこぎりで）", 11], 12: [8, "第7楽章の 隠し扉", 12], 13: [7, "第6楽章の 隠し扉", 13], 14: [18, "青の間の 番人のあと", 14] };
  C.SELL = { 0: [0, 4], 1: [1], 2: [2], 3: [3], 5: [7], 6: [6], 8: [8], 9: [9], 10: [10], 11: [11], 12: [12], 13: [13], 14: [14] };
  // 番人 1〜7：居る所と，水晶玉のはたらき（はたらきはプログラムで分かった物だけ）
  C.BOSS = [null, [0, "外 1階の 扉"], [15, "火の間の 右下"], [0, "外 2階の 窓"], [10, "迷路 その1の 下"], [8, "第7楽章の 右下"], [18, "青の間の 右下"], [0, "外 上の 扉"]];
  C.POWER = [null, "", "シャボン玉が 強くなる", "シャボン玉が 遠くへ とぶ", "シャボン玉を 2つ うてる", "シャボン玉を 2つ うてる", "", "シャボン玉を 3つ うてる"];

  C.has = function (V, i) { return !!(i === 0 || i === 4 ? V.i0 || V.i4 : i === 5 || i === 7 ? V.i5 || V.i7 : V["i" + i]); };
  function bit(V, name, k) { return !!((V[name + (k >> 3)] || 0) & BIT[k & 7]); }
  C.keyDone = function (V, k) { return bit(V, "kd", k); }; C.musicDone = function (V, k) { return bit(V, "mu", k); }; C.beeDone = function (V, k) { return bit(V, "bee", k); };
  C.taken = function (V, x, y) { var t = V.taken; return !!(t && t.length >= 120 && t[y * 4 + (x >> 3)] & BIT[x & 7]); };
  C.crystal = function (V, b) { return !!(V.cryb & BIT[b - 1]); };
  C.instruments = function (V) { for (var n = 0, i = 0; i < 8; i++) if (V.instr >> i & 1) n++; return n; };
  C.money = function (V) { return V.m0 * 100 + V.m1 * 10 + V.m2; };
  C.px = function (V) { return V.px0 + V.px1 * 256; }; C.py = function (V) { var y = V.py0 + V.py1 * 256; return y > 60000 ? y - 65536 : y; };
  // いまの場面：title / out / room / shop / boss / song
  C.scene = function (V) {
    if (!V.lmax) return "title";
    if (V.shop === 1) return "shop";
    if (V.song === 1) return V.pal1 === 0x19 ? "song" : "title";
    if (V.boss >= 1 && V.boss <= 7) return "boss";
    if (V.out === 1) return "out";
    return D.rooms[V.room] ? "room" : V.room === 25 ? "end" : "title";
  };
  C.power = function (V) { return (V.pow & 0x18) >> 3; };       // シャボン玉の強さ 0〜3（水晶玉 2 で ＋1，剣で ＋2）
  C.hits = function (V, n) { return Math.ceil(Math.max(0, n) / (1 + (C.power(V) >> 1))); };       // 番人に あと何発（$CB7A：1 発で 1＋強さ÷2）
  C.bossMax = function (V, b) { return (V.loop || 0) * 8 + D.boss[b]; };
  C.bossHit = function (V, type) { var t = V.typ || [], o = V.obj || []; for (var i = 0; i < 16; i++) if (t[i] === type) return { n: o[i * 12 + 9], x: o[i * 12 + 2] + o[i * 12 + 3] * 256, y: o[i * 12 + 4] + o[i * 12 + 5] * 256, st: o[i * 12] }; return null; };

  // ---- 隠し物 ----
  // [{t:種類, x, y, done, name, how}]．t：shop exit music bee honey key coin
  C.secrets = function (V, k, live) {
    var r = D.rooms[k], L = []; if (!r) return L;
    var HOW = [["シャボン玉で うつと 扉が出る"], ["まず 下の岩を よこへ押す．それから うつ"], ["まず 下の壁を こわす．それから うつ"]];
    var now = live ? C.liveTiles(V, k) : null, how = function (q) { return HOW[now && now[(q[1] + 1) * 32 + q[0]] < 10 ? 0 : q[2]][0]; };      // 岩をどけたら，出し方の文も変わる
    if (r.shop) L.push({ t: "shop", x: r.shop[0], y: r.shop[1], done: live && V.dr1 > 0, name: "隠し扉（店）", how: live && V.dr1 > 0 ? "中に 魔法使いが いる" : how(r.shop) });
    if (r.exit) L.push({ t: "exit", x: r.exit[0], y: r.exit[1], done: live ? V.dr0 > 0 : C.keyDone(V, k), name: "隠し扉（出口）", how: live && V.keyst >= 2 ? "ここから 外へ 出る" : how(r.exit) + "．はいるには 鍵が いる" });
    if (r.music && r.music[0] < 32) L.push({ t: "music", x: r.music[0], y: r.music[1], done: C.musicDone(V, k), name: "音符の箱", how: "真下から とんで 頭で つく" });
    if (r.bee) L.push({ t: "bee", x: r.bee[0], y: r.bee[1], done: C.beeDone(V, k), name: "ハチ", how: "うつと 出てくる．さわると 体を 守ってくれる" });
    r.honey.forEach(function (h) { L.push({ t: "honey", x: h[0], y: h[1], done: C.taken(V, h[0], h[1]), name: "はちみつ", how: "壁を うって 取る．体力の わくが ふえる" }); });
    // 見えている扉と，端の抜け道（同じ行き先が並んでいる所は 1 つにまとめる）
    var seen = {}; r.out.forEach(function (o) {
      if (r.shop && o[0] === r.shop[0] && o[1] === r.shop[1] || r.exit && o[0] === r.exit[0] && o[1] === r.exit[1]) return; var key = o[2] + ":" + o[5] + ":" + o[6] + (k >= 14 && o[2] === 0 ? "" : ":" + o[1]); if (seen[key]) return; seen[key] = 1;
      if (o[6]) { var b = 0; for (var i = 0; i < 7; i++) if (D.bossx[i] === o[3]) b = i + 1; L.push({ t: "boss", b: b, x: o[0], y: o[1], done: C.crystal(V, b), name: "第" + b + "の番人", how: C.POWER[b] ? "たおすと 水晶玉．" + C.POWER[b] : "たおすと 水晶玉が 手に入る" }); }
      else if (o[5]) L.push({ t: "store", x: o[0], y: o[1], done: false, name: "店の入口", how: "中に 魔法使いが いる" });
      else L.push({ t: "way", x: o[0], y: o[1], done: false, to: o[2], name: o[2] ? (C.NAME[o[2]] || ["", "?"])[1] : "城の外", how: "この先に つながっている" });
    });
    if (r.key && live && V.keyst < 2 && !C.keyDone(V, k)) {
      var a = V.brk >= 15 ? 0 : 1; if (V.got >= 4 && (V.brk >= 15 || V.kill >= 5) || V.keyst === 1) L.push({ t: "key", x: r.key[a][0], y: r.key[a][1], done: false, name: "鍵", how: "取ると 出口の扉が 使える" });
    }
    return L;
  };
  C.coins = function (V, k) { return (D.rooms[k] ? D.rooms[k].coin : []).filter(function (c) { return !C.taken(V, c[0], c[1]); }); };
  // 出ている鍵は，本当に居る所を使う
  C.keyAt = function (V) { var t = V.typ || [], o = V.obj || []; for (var i = 1; i < 16; i++) if (t[i] === 0x1B) return [(o[i * 12 + 2] + o[i * 12 + 3] * 256) / 16, (o[i * 12 + 4] + o[i * 12 + 5] * 256) / 16]; return null; };

  // ---- 部屋の絵 ----
  var cv = {}, base = {};
  function dec(s) { var a = []; for (var i = 0; i < s.length; i += 2) a.push(parseInt(s.substr(i, 2), 16)); return a; }
  C.tiles = function (k) { return base[k] || (base[k] = dec(D.rooms[k] ? D.rooms[k].map : D.omap)); };
  var memo = {};
  C.liveTiles = function (V, k) {
    if (V.map && memo.m === V.map && memo.b === V.bits && memo.k === k) return memo.a;            // 値が届くまでは同じ物を使い回す
    memo = { m: V.map, b: V.bits, k: k, a: read(V, k) }; return memo.a;
  };
  function read(V, k) {
    var m = V.map, b = V.bits; if (!m || m.length < 480 || !b || b.length < 120) return null; var s = C.tiles(k), a = new Array(960), same = 0;
    for (var i = 0; i < 960; i++) { var v = m[i >> 1]; v = (i & 1 ? v & 15 : v >> 4) | (b[i >> 3] >> (7 - (i & 7)) & 1) << 4; a[i] = v; if (v === s[i]) same++; }
    return same > 620 ? a : null;            // 部屋の切り替え中は，前の部屋の升目が残っているので使わない
  }
  C.room = function (V, k, live) {
    var im = DS.img.tiles, row = D.order.indexOf(k); if (!im || !im.width || row < 0) return null;
    var id = k + (live ? "L" : "S"), e = cv[id] || (cv[id] = { c: DK.mk(512, 480), a: [] }), a = live ? C.liveTiles(V, k) : null, g = e.c.getContext("2d");
    if (!a) { if (live && e.a.length) return e.c; a = C.tiles(k); }
    for (var i = 0; i < 960; i++) { var v = a[i]; if (!live && v >= 0x1C && V.taken && C.taken(V, i & 31, i >> 5)) v = 0; if (e.a[i] === v) continue; e.a[i] = v; g.drawImage(im, v * 16, row * 16, 16, 16, (i & 31) * 16, (i >> 5) * 16, 16, 16); }
    return e.c;
  };
  C.leave = function () { for (var k in cv) if (/L$/.test(k)) cv[k].a = []; };
  // 部屋に居る者（絵の番号はゲームが使っている物をそのまま）
  C.actors = function (V) {
    var t = V.typ || [], o = V.obj || [], L = []; if (o.length < 192) return L;
    for (var i = 1; i < 16; i++) { if (!t[i] || o[i * 12] & 0x7F && t[i] !== 0x1F && t[i] !== 0x20) continue; var x = o[i * 12 + 2] + o[i * 12 + 3] * 256, y = o[i * 12 + 4] + o[i * 12 + 5] * 256; if (x > 512 || y > 480 || !x && !y || !o[i * 12 + 1] || o[i * 12 + 1] > 0x69) continue; L.push({ t: t[i], a: o[i * 12 + 1], x: x, y: y, f: o[i * 12 + 6] & 1 }); }
    return L;
  };
  return C;
})();
