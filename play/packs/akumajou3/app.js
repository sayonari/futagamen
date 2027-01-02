/* 悪魔城伝説 2画面目 ―― 狩人の地図帳
 *  ぼうけん … 上の画面の2つ半の広さの本物の部屋に，いまの敵・ロウソクの中身・かくし壁・先へ進む出口．いま することを1行で．ボス戦では「あと何発」
 *  ちず … いまのブロックの全部の部屋（135 部屋どこでも見られる）  分かれ道 … 15 の面のつながり，分かれ道の選び方，ボスと仲間，ヒント3段階
 *  仲間 … 4人の得意なことと，武器の効き目   合言葉 … ゲームオーバーで出た合言葉を自動で写しておき，入れるときに出す
 * 書き込みはしない．番地と表は games/akumajou3/NOTES.md
 */
(function () {
  "use strict";
  var TABS = [["ぼうけん", "trevor"], ["ちず", "candle"], ["分かれ道", ""], ["仲間", "f_syfa"], ["合言葉", "p2"]], tab = +(DS.q.get("tab") || 0);
  var sel = null, pick = null, node = -1, hint = 0, who = -1, slot = 0, spin = 0, per = 0, lastB = 64, lastBoss = 0, dir = 1, lastX = -1, entry = false, auto = false, hurt = 0, lastHp = 64, offT = 99;
  var save = DS.load("akumajou3_ds", null) || { pw: [] };
  // 面：名前，上の画面の数字，ブロックの数え方，図の場所，ボス [番号, ブロック]，仲間，説明，ヒント2つ
  var ST = [
    { n: "ワラキアの村", d: "1", f: 1, p: [20, 62], b: [[1, 3]], t: "はじまりの 村．ボスのあと 道が 2つに 分かれる", h: ["右へ 右へ．教会は 階段を 上へ", "ボスは どの武器でも 10発ほど．打ったら はなれる"] },
    { n: "時計塔", d: "2", f: 1, p: [58, 30], b: [[3, 2]], m: "grant", t: "歯車の 塔を 上まで のぼり，同じ道を おりて 森へ", h: ["大きな 歯車は 歯に 乗って 運んでもらう", "はねる ボスは 下りた所を 打つ．たおすと 仲間に できる"] },
    { n: "まよいの森", d: "3", f: 0, p: [96, 62], b: [[2, 4]], m: "syfa", t: "3-02 の 先で 道が 2つ．上は 船へ，下は 沼へ", h: ["木の上の ふくろうは はなれて たおす", "巨人には 頭しか 効かない．ジャンプして 打つ"] },
    { n: "幽霊船", d: "4", f: "A", p: [136, 28], b: [[10, 2], [9, 4]], t: "ゆれる 船の 中．ボスが 2回 出る", h: ["船の 外は 下が 海．あわてて とばない", "床の ヘビに 近づくと メドゥーサに なる"] },
    { n: "恐怖の塔", d: "5", f: "A", p: [176, 28], b: [[7, 2]], t: "階段を のぼって 城を めざす．トゲに 注意", h: ["落ちると あぶない．階段の 上では 止まらない", "ボスには ムチより 投げる 武器が 当てやすい"] },
    { n: "水道橋", d: "6", f: "A", p: [216, 28], b: [[8, 3]], t: "水の 流れに おしもどされる 橋を 右へ", h: ["6-0Bは 止まると 左へ 流される．歩きつづける", "竜は 2ひき．口を あけた 頭を ねらう"] },
    { n: "沼地", d: "4", f: 1, p: [124, 98], b: [[4, 2]], t: "沼は 足が しずむ．とびつづけて 進む", h: ["沼に 入ったら Aを くりかえし おす", "大コウモリは 小さく 分かれて また 集まる"] },
    { n: "洞くつ", d: "5", f: 1, p: [160, 98], b: [[5, 4], [1, 6]], m: "alucard", t: "5-05 の 先で 道が また 2つに 分かれる", h: ["天井の トゲの 下では とばない", "ボスは 消えて 出る．炎を よけて すがたを 打つ"] },
    { n: "水びたしの都", d: "6", f: 1, p: [198, 82], b: [[6, 2], [6, 4]], t: "水に 落ちると たおれる．6-04 から 水が 上がり下がり する", h: ["6-04 からは 水面を 見て 高い 足場へ", "骨の 竜は 頭だけを ねらう"] },
    { n: "地下の坑道", d: "6", f: 1, p: [198, 112], b: [[7, 1]], t: "短い 道．天井から しずくが 落ちる", h: ["しずくは 落ちる 所が きまっている", "投げる 武器が よく 当たる"] },
    { n: "がけの砦", d: "7", f: 1, p: [236, 98], b: [[4, 3], [19, 6]], t: "長い 道．さいごは ボスが 3人 つづけて 出る", h: ["左へ 進み，7-05 からは 上へ のぼる", "3連戦．肉を 先に 見つけておく"] },
    { n: "城の入口", d: "7", f: "A", p: [252, 28], b: [[19, 2]], t: "さいごは ボスが 3人 つづけて 出る", h: ["7-0C では 橋を わたってから 塔を おりる", "3連戦．体力を のこして 入る"] },
    { n: "大広間", d: "8", f: 1, p: [250, 62], b: [[12, 2]], t: "どの道からも ここへ 来る．長い 廊下の 先に ボス", h: ["8-03 の 長い 廊下の 右はしに ボス", "飛んでくる カマを 消しながら 打つ．2回 戦う"] },
    { n: "城の奥", d: "9", f: 1, p: [277, 62], b: [[11, 3]], t: "水と 塔を ぬけて 歯車の 部屋へ", h: ["9-03 は 下から 上へ 長く のぼる", "ボスは いまの人と 同じ すがた・武器に なる"] },
    { n: "最上階", d: "A", f: 1, p: [304, 62], b: [[13, 2]], t: "橋を わたり 月の見える 階段の 先へ", h: ["A-01 は 画面が ひとりでに 下がる．下の 足場へ", "頭を ねらう．すがたが かわっても あきらめない"] }];
  var ROAD = [[0, 1], [0, 2], [1, 2], [2, 3], [2, 6], [3, 4], [4, 5], [5, 11], [11, 12], [6, 7], [7, 8], [7, 9], [8, 10], [9, 10], [10, 12], [12, 13], [13, 14]];
  var BOSS = { 1: ["がいこつ騎士", "b1", "打ったら はなれる"], 2: ["サイクロプス", "b2", "頭だけに 効く．とんで 打つ"], 3: ["グラント", "b3", "下りてきた 所を 打つ"], 4: ["大コウモリ", "b4", "小さく 分かれて また 集まる"], 5: ["アルカード", "b5", "コウモリに なって 消える．出た所を 打つ"], 6: ["ボーンドラゴン", "b6", "先の 頭を ねらう"], 7: ["フランケン", "b7", "はなれて 武器を 投げる"], 8: ["水の竜", "b8", "2ひき．頭を 打つ"], 9: ["ミイラ男", "b9", "布を 飛ばしてくる．1人ずつ"], 10: ["メドゥーサ", "b10", "弓で ねらってくる．近づいて 打つ"], 11: ["ドッペルゲンガー", "b11", "いまの人と 同じ 動きを する"], 12: ["死神", "b12", "カマを 消しながら 打つ"], 13: ["ドラキュラ", "b13", "頭を 打つ"], 14: ["ミイラ男", "b9", "布を 飛ばしてくる．1人ずつ"], 19: ["3連戦", "wisp", "ひつぎから 3人 つづけて"] };
  var MEN = [{ n: "ラルフ", a: "trevor", k: "ムチ", t: "ムチが 長くて 強い．短剣・オノ・聖水・十字架・時計を 使える", good: "ボス戦と 階段の 上り下り" }, { n: "サイファ", a: "syfa", k: "つえと 魔法", t: "火・氷・いなずまの 魔法．つえは 短いので 魔法の本を 先に 取る", good: "氷で 敵や 水を こおらせ 足場に する" }, { n: "グラント", a: "grant", k: "投げる短剣", t: "かべと 天井に はりつく．空中でも 向きを かえられる", good: "高い所の 近道．足場の 悪い所" }, { n: "アルカード", a: "alucard", k: "火の玉", t: "コウモリに なって 飛べる（↓＋A）．その間 ハートが へる", good: "落ちると あぶない 所を 飛びこす" }];
  var SUB = { 1: ["オノ", "axe", "ななめ上に 飛ぶ．高い所の 敵に"], 2: ["十字架", "boom", "帰りにも 当たる．まよったら これ"], 3: ["短剣", "dagger", "まっすぐ 速い．遠くの 敵に"], 4: ["聖水", "holy", "地面で もえる．足もとの 敵に"], 5: ["火の 魔法", "fire", "つえの 先で もえる．近い 敵に"], 6: ["氷の 魔法", "ice", "敵と 水を こおらせる"], 7: ["いなずま", "bolt", "光の玉が 3つ 飛ぶ"], 8: ["オノ", "axe", "ななめ上に 飛ぶ"], 9: ["十字架", "boom", "帰りにも 当たる"], 10: ["短剣", "dagger", "まっすぐ 速い"], 11: ["時計", "watch", "敵を しばらく 止める"] };
  var SHORT = { 1: "上へ 飛ぶ", 2: "帰りにも 当たる", 3: "まっすぐ 速い", 4: "地面で もえる", 11: "敵を 止める" };
  var IT = { 0x83: "axe", 0x84: "boom", 0x85: "dagger", 0x86: "holy", 0x87: "watch", 0x88: "fire", 0x89: "ice", 0x8A: "bolt", 0x91: "potion", 0x92: "rosary", 0x9C: "up", 0x9D: "bigheart", 0x9E: "heart" }, ITN = { axe: "オノ", boom: "十字架（ブーメラン）", dagger: "短剣", holy: "聖水", watch: "時計．敵を 止める", potion: "とうめいの薬．しばらく 当たらない", rosary: "ロザリオ．画面の 敵を 全部 たおす", up: "1UP", bigheart: "大きな ハート", meat: "肉．体力が 半分 もどる", two: "連射の 石．武器を 続けて 投げられる", bag: "お金．点数だけ", empty: "中身は ない" };
  var WALL = ["meat", "bigheart", "empty", "two", "up"];
  function wallArt(w) { return WALL[w[2]]; }

  // ---- いまの様子 ----
  function playing(V) { return V.mode === 4 && !!AD[key(V.stage, V.block, V.room)]; }
  function show(V) { return playing(V) || offT < 20 && !!AD[key(V.stage, V.block, V.room)] && V.mode !== 0 && V.mode !== 6; }
  function key(s, b, r) { return s + "." + b + "." + r; }
  function blk(s, b) { var S = ST[s]; return S ? S.d + "-0" + (typeof S.f === "string" ? "ABCDEFG"[b] : b + S.f) : "?"; }
  function nblk(s) { var n = 0; while (AD[key(s, n, 0)]) n++; return n; }
  function size(k) { var m = AD[k].m; return { w: m[0].length * 16, h: m.length * 16 }; }
  function camX(V) { return V.camH * 256 + V.camL; }
  function toMap(V, k, sx, sy) { return AD[k].v ? { x: sx, y: V.camH * 240 + V.camL + sy - 51 } : { x: camX(V) + sx, y: sy - 32 }; }
  function me(V) { return toMap(V, key(V.stage, V.block, V.room), V.x, V.y); }
  function now(V) { return V.act && V.p2 < 4 ? V.p2 : V.p1 < 4 ? V.p1 : 0; }
  function bossNow(V) { if (!playing(V) || !V.boss || !BOSS[V.boss] || V.bhp === 0) return 0; for (var i = 1; i < 13; i++) { var o = V.obj && V.obj[i]; if (o === V.boss || o === 14 && V.boss === 9) return o === 14 ? 14 : V.boss === 9 && (V.stage === 10 || V.stage === 11) ? 19 : V.boss; } return 0; }
  function taken(V, k, c) { if (AD[k].v || !V.cand) return false; var n = (c[0] >> 6) + 1; return !!(V.cand[n >> 3] >> (n & 7) & 1); }
  function here(V, k) { return show(V) && k === key(V.stage, V.block, V.room); }
  // 部屋に残っている物．g：大事な物（かくし壁・武器・めずらしい品）
  function finds(V, k) {
    var L = [], live = here(V, k); AD[k].w.forEach(function (w) { if (w[2] === 2 || live && V.walls && V.walls[w[4]]) return; L.push({ x: w[0], y: w[1], a: wallArt(w), wall: 1, g: 1, t: w[3] }); });
    AD[k].c.forEach(function (c) { var a = IT[c[3]] || "bag"; if (live && taken(V, k, c)) return; L.push({ x: c[0], y: c[1], a: a, g: a !== "heart" && a !== "bag" && a !== "bigheart" }); }); return L;
  }
  function update(V, first) {
    var on = playing(V); offT = on ? 0 : offT + 1;
    if (on) { var x = me(V).x; if (lastX < 0 || Math.abs(x - lastX) > 100) { lastX = x; dir = V.face ? -1 : 1; } else if (Math.abs(x - lastX) > 10) { dir = x > lastX ? 1 : -1; lastX = x; } if (V.hp < lastHp) hurt = 6; lastHp = V.hp; }
    if (V.boss !== lastBoss || V.bhp > lastB) { lastBoss = V.boss; lastB = V.bhp; per = 0; } if (V.bhp < lastB) { var d = lastB - V.bhp; if (d >= 2 && d <= 24) per = d > 11 ? d / 2 : d; lastB = V.bhp; }
    if (V.mode === 11 && V.pw && V.pw.some(function (q) { return q; })) {          // 合言葉が出ている画面
      var g = grid(V.pw), nm = (V.name || []).slice(); if (g && (!save.pw.length || save.pw[0].g !== g || save.pw[0].nm !== nm.join())) { save.pw = [{ g: g, s: V.stage, b: V.block, p: V.p2, nm: nm.join(), h: V.hard }].concat(save.pw.filter(function (q) { return q.g !== g; })).slice(0, 6); DS.save("akumajou3_ds", save); slot = 0; } if (!first && !entry && tab !== 4) { tab = 4; auto = true; } entry = true;
    } else if (V.mode === 10 && V.sub >= 8 && save.pw.length) { if (!entry && tab !== 4) { tab = 4; auto = true; } entry = true; } else { entry = false; if (on && auto) { if (tab === 4) tab = 0; auto = false; } }
  }
  // 1バイト＝場所×4＋しるし（1 ムチ，2 十字架，3 ハート）
  function grid(a) { var o = "................".split(""); for (var i = 0; i < 10; i++) { if (a[i] > 63) return null; if (a[i] & 3) o[a[i] >> 2] = "" + (a[i] & 3); } return o.join(""); }

  // ---- 部屋の絵 ----
  function chunk(k, cx, cy, z) {
    var s = size(k), cw = Math.min(256, s.w - cx * 256), ch = Math.min(256, s.h - cy * 256), im = DS.img.tiles; if (cx < 0 || cy < 0 || cw <= 0 || ch <= 0 || !im || !im.width) return null;
    return K.cache("m" + [k, cx, cy, z], cw * z, ch * z, function (g) { g.scale(z, z); g.imageSmoothingEnabled = z < 0.34; var m = AD[k].m; for (var y = 0; y < ch / 16; y++) for (var x = 0; x < cw / 16; x++) { var b = m[cy * 16 + y].charCodeAt(cx * 16 + x) - 0x4E00; g.drawImage(im, (b & 63) * 16, (b >> 6) * 16, 16, 16, x * 16, y * 16, 16.3, 16.3); } }, z < 0.34 ? 4 : 3);
  }
  function land(k, x, y, w, h, dx, dy, z) { for (var cy = Math.max(0, Math.floor(y / 256)); cy * 256 < y + h; cy++) for (var cx = Math.max(0, Math.floor(x / 256)); cx * 256 < x + w; cx++) { var c = chunk(k, cx, cy, z); if (c) K.draw(c, dx + (cx * 256 - x) * z, dy + (cy * 256 - y) * z); } }
  // 上の画面に出ている人物を，そのまま小さく描く（人物の表 $0200 と CHR）
  var chr = null, HEX = "666666 002a88 1412a7 3b00a4 5c007e 6e0040 670600 561d00 333500 0b4800 005200 004f08 00404d 000000 000000 000000 adadad 155fd9 4240ff 7527fe a01acc b71e7b b53120 994e00 6b6d00 388700 0c9300 008f32 007c8d 000000 000000 000000 fffeff 64b0ff 9290ff c676ff f36aff fe6ecc fe8170 ea9e22 bcbe00 88d800 5ce430 45e082 48cdde 4f4f4f 000000 000000 fffeff c0dfff d3d2ff e8c8ff fbc2ff fec4ea feccc5 f7d8a5 e4e594 cfef96 bdf4ab b3f3cc b5ebf2 b8b8b8 000000 000000".split(" ");
  var PAL0 = [15, 8, 38, 55, 15, 15, 34, 52, 15, 15, 19, 37, 15, 15, 22, 37];
  function oam(V, k, X, Y, z) {
    if (!V.oam || !V.chr || !window.CHR) return; if (!chr) { var s = atob(CHR); chr = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) chr[i] = s.charCodeAt(i); } var P = V.pal && V.pal.length === 16 ? V.pal : PAL0, g = DS.g;
    for (var n = 63; n >= 0; n--) {
      var y = V.oam[n * 4], t = V.oam[n * 4 + 1], a = V.oam[n * 4 + 2], x = V.oam[n * 4 + 3]; if (y > 230 || y < 46) continue; var bank = V.chr[(t & 1) * 4 + (t >> 6)], o = bank * 1024 + (t & 62) * 16, p = (a & 3) * 4, c = [P[p + 1] & 63, P[p + 2] & 63, P[p + 3] & 63]; if (o + 32 > chr.length) continue;
      var im = tall(o, c), q = toMap(V, k, x, y + 1); g.save(); g.translate(X(q.x) + (a & 64 ? 8 * z : 0), Y(q.y) + (a & 128 ? 16 * z : 0)); g.scale(a & 64 ? -1 : 1, a & 128 ? -1 : 1); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, 8 * z + 0.2, 16 * z + 0.2); g.restore();
    }
  }
  function tall(o, c) { return K.cache("o" + o + "." + c, 8, 16, function (g) { for (var h = 0; h < 2; h++) for (var y = 0; y < 8; y++) { var A = chr[o + h * 16 + y], B = chr[o + h * 16 + 8 + y]; for (var x = 0; x < 8; x++) { var v = A >> (7 - x) & 1 | (B >> (7 - x) & 1) << 1; if (v) { g.fillStyle = "#" + HEX[c[v - 1]]; g.fillRect(x, h * 8 + y, 1, 1); } } } }, 1); }
  function badge(a, x, y, d, wall, g) { var c = DS.g; c.beginPath(); c.arc(x, y, d * 0.64, 0, 7); c.fillStyle = wall ? "#ffb0a0" : g ? "#ffe89a" : "#f0e8f8"; c.fill(); c.lineWidth = Math.max(0.8, d * 0.1); c.strokeStyle = wall ? "#a01010" : "#3a2040"; c.stroke(); var q = ART[a]; if (q) K.spr(a, x, y, Math.min(d * 0.85 / q[2], d * 0.85 / q[3]), { c: 1 }); }
  var ANG = { U: -1.57, D: 1.57, L: 3.14, R: 0 };
  function gate(e, x, y, d, t) { var on = e[5], m = on ? (t >> 2 & 1) * 1.5 : 0, a = ANG[e[2]], g = DS.g; x += Math.cos(a) * m; y += Math.sin(a) * m; K.arrow(g, x, y, a, d + 2, on ? "#0a4a1a" : "#2a2a4a"); K.arrow(g, x, y, a, d, on ? "#5af08a" : "#a8b0d8"); }

  // ---- ぼうけん ----
  function wide(V, k, x0, y0, W, H, z) {
    var g = DS.g, s = size(k), v = AD[k].v, m = me(V), w = W / z, h = H / z, t = DS.tick, b = bossNow(V);
    var x = s.w <= w ? (s.w - w) / 2 : Math.max(0, Math.min(s.w - w, b ? camX(V) + 128 - w / 2 : m.x - w * (dir > 0 ? 0.34 : 0.66))), y = s.h <= h ? (s.h - h) / 2 : Math.max(0, Math.min(s.h - h, m.y - h * 0.55)), X = function (q) { return x0 + (q - x) * z; }, Y = function (q) { return y0 + (q - y) * z; };
    K.box(x0 - 2, y0 - 2, W + 4, H + 4, 5, "#08040c", "#c83018", 2); g.save(); K.path(g, x0, y0, W, H, 3); g.clip(); land(k, Math.max(0, x), Math.max(0, y), Math.min(w, s.w), Math.min(h, s.h), X(Math.max(0, x)), Y(Math.max(0, y)), z);
    if (!v) { g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 1; g.strokeRect(X(camX(V)) + 0.5, y0 + 1, 256 * z - 1, H - 2); }
    finds(V, k).forEach(function (f) { var u = X(f.x), q = Y(f.y); if (u < x0 - 9 || u > x0 + W + 9 || q < y0 - 9 || q > y0 + H + 9) return; badge(f.a, u, Math.max(y0 + 6, Math.min(y0 + H - 6, q)) + (f.g ? Math.sin(t * 0.25 + f.x) * 1.1 : 0), f.wall ? 14 : f.g ? 12 : 8, f.wall, f.g); });
    oam(V, k, X, Y, z); AD[k].x.forEach(function (e) { var u = X(e[0]), q = Y(e[1]); if (u < x0 - 4 || u > x0 + W + 4 || q < y0 - 4 || q > y0 + H + 4) return; gate(e, Math.max(x0 + 7, Math.min(x0 + W - 7, u)), Math.max(y0 + 7, Math.min(y0 + H - 7, q)), 7, t); });
    K.arrow(g, X(m.x), Math.max(y0 + 6, Y(m.y) - 22 * z - 7 + (t >> 1 & 1) * 1.5), 1.57, 5.5, "#ffe23c"); g.restore();
  }
  function strip(x, y, w, h, a, b, col, art) { K.box(x, y + 1.5, w, h, 6, "rgba(0,0,0,.5)"); K.box(x, y, w, h, 6, col, "#ffd8b0", 1.6); var q = 8; if (art && ART[art]) { K.spr(art, x + 19, y + h / 2, Math.min(1.5, (h - 7) / ART[art][3], 28 / ART[art][2]), { c: 1 }); q = 38; } if (h > 40) { K.t(a, x + q, y + 5, 15, "#fff", { w: w - q - 6, o: "rgba(0,0,0,.5)", ow: 2.5 }); K.p(b, x + q, y + 24, w - q - 6, h - 27, 12, "#fff", { lh: 1.15 }); return; } var tw = Math.min(b ? w * 0.48 : w - q - 6, K.tw(a, 17)); K.t(a, x + q, y + h / 2 - 9, 17, "#fff", { w: tw + 1, o: "rgba(0,0,0,.5)", ow: 2.5 }); if (b) K.p(b, x + q + tw + 9, y + 2, w - q - tw - 15, h - 4, 13, "#fff", { v: "m", lh: 1.14 }); }
  function side(dx, dy) { var v = dy < -40 ? "上" : dy > 40 ? "下" : ""; return Math.abs(dx) < 20 ? v || "すぐ そこ" : (dx < 0 ? "左" : "右") + (v ? "の " + v : ""); }
  function coach(V, x, y, w, h) {
    var red = DS.tick >> 1 & 1 ? "#d8281a" : "#a01810", a = MEN[now(V)].a;
    if (!show(V)) { var z = { 0: ["START で はじまる", "OPENING か PASSWORD を えらぶ"], 2: ["物語の はじまり", ""], 9: ["物語の はじまり", "START で とばせる"], 10: V.sub >= 8 ? ["合言葉を 入れる", "「合言葉」に 控えが ある"] : ["名前を 入れる", "合言葉の 一部に なる．おぼえておこう"], 5: ["もう一度！", ""], 6: ["ゲームオーバー", "PASSWORD を 見ると ここに 写しておく"], 11: ["合言葉を 写した！", "「合言葉」で いつでも 見られる"], 8: ["地図で 道を えらぶ", "「分かれ道」に くわしい 説明"], 12: ["おわりの 物語", ""], 13: ["おわりの 物語", ""], 14: ["よみこみ中", ""], 3: ["よみこみ中", ""] }[V.mode] || ["よみこみ中", ""]; return strip(x, y, w, h, z[0], z[1], "#5a2a6a", "trevor"); }
    var b = bossNow(V); if (b && !(b === 11 && DS.tick >> 6 & 3) || b) { var B = BOSS[b]; if (b === 13 && V.form) B = ["本当の すがた！", "b13", "あせらず 頭を ねらう"]; if (b === 19) return strip(x, y, w, h, "3連戦！", "ひつぎの 前で 待つ．肉は 取ってある？", "#7a1a8a", "wisp"); return strip(x, y, w, h, B[0] + "に あと " + Math.ceil(V.bhp / (per || 6.5)) + "発", B[2], "#7a1a8a", B[1]); }
    if (V.st === 0x17 || V.st === 0x1E || V.st === 0x1F) return strip(x, y, w, h, "道を えらぶ", "「分かれ道」に くわしい 説明", "#1a6a8a", "candle"); if (V.bst >= 2 && V.bst < 128) return strip(x, y, w, h, "たおした！", "光る玉を 取ろう", "#1a7a4a", "three"); if (V.pause) return strip(x, y, w, h, "ポーズ中", "", "#4a4a7a", a);
    var k = key(V.stage, V.block, V.room), m = me(V), L = finds(V, k), W = L.filter(function (f) { return f.wall; }), T = (V.th & 15) * 100 + (V.tl >> 4) * 10 + (V.tl & 15), D = function (f) { return Math.abs(f.x - m.x) + Math.abs(f.y - m.y); }, meat = W.filter(function (f) { return f.a === "meat"; })[0];
    W.sort(function (p, q) { return D(p) - D(q); }); if (T && T < 30) return strip(x, y, w, h, "いそげ！", "のこり時間が ない", red, "watch"); if (V.hp <= 24 && meat) return strip(x, y, w, h, "壁に 肉！", side(meat.x - m.x, meat.y - m.y) + (meat.t ? "．立って1回，しゃがんで1回 打つ" : "の 壁を 打つと 出る"), "#b04a10", "meat"); if (V.hp <= 16) return strip(x, y, w, h, "体力が ない！", "この部屋に 肉は ない．むりを しない", red, a);
    if (W[0] && D(W[0]) < 200) return strip(x, y, w, h, "こわれる壁！", side(W[0].x - m.x, W[0].y - m.y) + (W[0].t ? "．立って1回，しゃがんで1回 打つ" : "を 打つ") + "．" + ITN[W[0].a].split("．")[0], "#a8401a", W[0].a);
    var G = L.filter(function (f) { return f.g && !f.wall && D(f) < 300; }).sort(function (p, q) { return D(p) - D(q); })[0], E = AD[k].x.filter(function (e) { return e[5]; })[0]; if (G && DS.tick % 90 < 45) return strip(x, y, w, h, side(G.x - m.x, G.y - m.y) + "に", ITN[G.a], "#6a5a10", G.a);
    if (E) return strip(x, y, w, h, side(E[0] - m.x, AD[k].v || E[2] === "U" || E[2] === "D" ? E[1] - m.y : 0) + "へ 進む", E[3] < 0 ? "この先で 道が 分かれる" : E[3] !== V.block ? "つぎは " + blk(V.stage, E[3]) : E[2] === "U" ? "階段で 上の 部屋へ" : E[2] === "D" ? "階段で 下の 部屋へ" : "", "#1a5a3a", a);
    var q = ST[V.stage].b.filter(function (p) { return p[1] === V.block; })[0]; if (q) return strip(x, y, w, h, "この先に ボス", BOSS[q[0]][0] + "が 待つ", "#7a1a5a", BOSS[q[0]][1]); return strip(x, y, w, h, blk(V.stage, V.block), "", "#1a5a3a", a);
  }
  function cells(x, y, w, h, v, col) { for (var i = 0; i < 16; i++) K.box(x + i * w / 16, y, w / 16 - 1, h, 1, v > i * 4 ? col : "rgba(255,255,255,.16)"); }
  function cards(V, x, y, w) {      // いまの人と，控えの仲間
    var on = show(V), n = now(V), bl = DS.tick >> 2 & 1, low = on && V.hp <= 16, wp = V.act ? V.w2 : V.w1, mu = V.act ? V.m2 : V.m1, S = SUB[wp], oth = V.p2 < 4 ? (V.act ? V.p1 : V.p2) : -1; if (hurt > 0) hurt--;
    K.box(x, y, w, 76, 7, "#1c0c22", "#c83018", 1.6); K.box(x + 4, y + 4, 34, 46, 4, "#000", "#f8b8a0", 1.2); K.spr("f_" + MEN[n].a, x + 21, y + 27, 1.75, { c: 1 }); K.t(MEN[n].n, x + 43, y + 5, 14, "#ffe0c0", { w: 76 });
    K.t("体力", x + 43, y + 23, 10, "#fff", { w: 24 }); cells(x + 68, y + 23.5, w - 76, 10, on ? V.hp : 64, hurt ? "#fff" : low ? bl ? "#ff3a2a" : "#ffe23c" : "#f05a40"); K.spr("bigheart", x + 50, y + 43, 0.9, { c: 1 }); K.t("" + (on ? (V.hearts >> 4) * 10 + (V.hearts & 15) : "-"), x + 60, y + 36, 14, "#fff", { w: 24 }); K.t("のこり " + (on ? V.lives : "-") + "人", x + w - 8, y + 6, 11, "#e8c8d8", { a: "r", w: 52 });
    K.box(x + 86, y + 37, w - 92, 14, 4, "rgba(255,255,255,.1)"); if (S && on) { K.spr(S[1], x + 96, y + 44, Math.min(1, 12 / ART[S[1]][3]), { c: 1 }); K.t(S[0], x + 107, y + 38.5, 10.5, "#ffe89a", { w: w - 136 }); if (mu) K.spr(mu > 1 ? "three" : "two", x + w - 16, y + 44, 0.75, { c: 1 }); } else K.t("サブウェポン なし", x + 92, y + 38.5, 10, "#b8a8c0", { w: w - 102 });
    K.p(S && on ? "↑＋B：" + S[2] : on ? "武器の 絵の ロウソクを 打とう" : "", x + 6, y + 54, w - 14 - (oth >= 0 ? 0 : 0), 20, 11.5, "#d8e8ff", { v: "m", lh: 1.1 }); return oth;
  }
  function mate(V, x, y, w, oth) { K.box(x, y, w, 76, 7, "#1c0c22", "#8a6a9a", 1.4); if (oth < 0 || !show(V)) { K.t("仲間", x + w / 2, y + 6, 12, "#c8a8d8", { a: "c", w: w - 8 }); K.p("まだ いない． 「分かれ道」で 会える 所が 分かる", x + 7, y + 23, w - 14, 50, 11.5, "#e8d8f0", { lh: 1.2 }); DS.hit("tab:2", x, y, w, 76); return; } K.spr("f_" + MEN[oth].a, x + 18, y + 24, 1.5, { c: 1 }); K.t(MEN[oth].n, x + 34, y + 6, 12.5, "#ffe0c0", { w: w - 40 }); K.t("SELECT で 交代", x + 34, y + 23, 9.5, "#8ae8ff", { w: w - 40 }); K.p(MEN[oth].good, x + 7, y + 45, w - 14, 29, 11, "#fff", { v: "m", lh: 1.12 }); DS.hit("tab:3", x, y, w, 76); }
  function play(V) {
    var g = DS.g; if (!show(V)) { title(V); coach(V, 2, 101, 316, 31); var q0 = cards(V, 2, 136, 206); mate(V, 211, 136, 107, q0); return; }
    var k = key(V.stage, V.block, V.room), lab = function (x, y) { var t = blk(V.stage, V.block) + " " + DS.tr(ST[V.stage].n), w = Math.min(150, K.tw(t, 12) + 12); K.box(x, y, w, 17, 4, "rgba(16,4,20,.82)", "#ffd8b0", 1); K.t(t, x + 6, y + 2.5, 12, "#ffe0c0", { w: w - 11 }); };
    if (AD[k].v) { wide(V, k, 4, 4, 102, 205, 0.398); lab(112, 2); coach(V, 110, 22, 208, 50); var o = cards(V, 110, 76, 208); K.box(110, 155, 208, 57, 7, "#1c0c22", "#8a6a9a", 1.4); legend(V, k, 114, 158, 200); return; }
    wide(V, k, 4, 4, 312, 94, 0.49); lab(6, 6); coach(V, 2, 101, 316, 31); var oth = cards(V, 2, 136, 206); mate(V, 211, 136, 107, oth);
  }
  function legend(V, k, x, y, w) { var L = finds(V, k).filter(function (f) { return f.g; }).sort(function (a, b) { return a.y - b.y; }).slice(0, 6); K.t("この部屋の いいもの", x + 4, y + 1, 11, "#ffe89a", { w: w - 8 }); if (!L.length) { K.t("ロウソクの ハートだけ", x + 4, y + 22, 12, "#d8c8e0", { w: w - 8 }); return; } L.forEach(function (f, i) { var u = x + 4 + i % 3 * (w / 3), q = y + 17 + (i / 3 | 0) * 18; badge(f.a, u + 8, q + 7, 12, f.wall, 1); K.t(ITN[f.a].split(/[．（]/)[0], u + 19, q + 1.5, 11, "#fff", { w: w / 3 - 21 }); }); }
  function title(V) { var g = DS.g, t = DS.tick, k = "0.0.0", x = 64 + (Math.sin(t / 90) + 1) * 30; K.box(2, 2, 316, 98, 5, "#08040c", "#c83018", 2); g.save(); K.path(g, 4, 4, 312, 94, 3); g.clip(); land(k, x, 0, 640, 192, 4, 4, 0.49); ["trevor", "syfa", "grant", "alucard"].forEach(function (n, i) { K.spr(n, 110 + i * 34, 76, 1, { c: 1 }); }); g.restore(); K.t("悪魔城伝説", 160, 14, 34, "#ffe0d0", { a: "c", o: "#8a0a20", ow: 7, w: 290, f: "serif" }); }

  // ---- ちず ----
  function cur(V) { if (pick) return pick; return show(V) ? [V.stage, V.block] : [0, 0]; }
  function mapTab(V) {
    var g = DS.g, c = cur(V), s = c[0], b = c[1], n = 0, R = [], t = DS.tick, L = [], on = show(V); while (AD[key(s, b, n)]) R.push(key(s, b, n++));
    K.btn("mv:-1", 3, 4, 34, 25, "◀", "#a02818", "#fff", 15); K.btn("mv:1", 283, 4, 34, 25, "▶", "#a02818", "#fff", 15); K.box(41, 3, 238, 27, 6, "#f8e8d8", "#a02818", 2); K.t(blk(s, b), 50, 7.5, 18, "#3a0a1a", { w: 52 }); K.t(ST[s].n, 104, 9.5, 14, "#5a2a3a", { w: 86 });
    if (on && V.stage === s && V.block === b) K.t("いま ここ", 272, 10, 13, "#c81a10", { a: "r", w: 62 }); else if (on) K.btn("mv:0", 204, 6, 70, 21, "いまの所へ", "#c07010", "#fff", 11);
    // 横の部屋は縦に重ね（上の部屋ほど上），縦の部屋はわきに置く
    var H = R.filter(function (k) { return !AD[k].v; }), T = R.filter(function (k) { return AD[k].v; }); K.box(1, 33, 318, 147, 4, "#12081a", "#c83018", 1.2);
    var pos = {}, x0 = 5, wT = 0; T.forEach(function (k) { var q = size(k), z = Math.min(0.4, 139 / q.h); pos[k] = { x: x0, y: 37 + (139 - q.h * z) / 2, z: z }; x0 += q.w * z + 6; wT = x0; });
    // 出口の向きから上下の順を決める
    var rank = {}; R.forEach(function (k) { rank[k] = 0; }); for (var it = 0; it < 4; it++) R.forEach(function (k) { AD[k].x.forEach(function (e) { if (e[3] !== b) return; var q = key(s, b, e[4]); if (e[2] === "U" && !(rank[q] > rank[k])) rank[q] = rank[k] + 1; }); });
    H.sort(function (p, q) { return rank[q] - rank[p]; }); var W = 315 - x0, hh = H.length ? 141 / H.length : 0; H.forEach(function (k, i) { var q = size(k), rows = 1, z, best = 0; for (var r = 1; r <= 3; r++) { z = Math.min(W / Math.ceil(q.w / r / 32) / 32, (hh - 3 - (r - 1) * 2) / (q.h * r), 0.72); if (z > best + 0.02) { best = z; rows = r; } } pos[k] = { x: x0, y: 36 + i * hh, z: best, rows: rows, pw: Math.ceil(q.w / rows / 32) * 32, hh: hh }; });
    R.forEach(function (k) {
      var q = pos[k], S = size(k), rows = q.rows || 1, pw = q.pw || S.w, z = q.z, yy = q.y + (q.hh ? Math.max(0, (q.hh - rows * S.h * z - (rows - 1) * 2) / 2) : 0);
      for (var r = 0; r < rows; r++) {
        var sx = r * pw, w = Math.min(pw, S.w - sx), dx = q.x + (q.rows ? (W - pw * z) / 2 : 0), dy = yy + r * (S.h * z + 2); g.save(); g.beginPath(); g.rect(dx, dy, w * z, S.h * z); g.clip(); land(k, sx, 0, w, S.h, dx, dy, z); g.restore();
        finds(V, k).forEach(function (f) { if (f.x < sx || f.x >= sx + w || !f.g && f.a === "bag") return; L.push({ x: Math.max(dx + 5, Math.min(dx + w * z - 5, dx + (f.x - sx) * z)), y: dy + f.y * z, f: f }); }); AD[k].x.forEach(function (e) { if (e[0] >= sx && e[0] < sx + w) { var u = dx + (e[0] - sx) * z; gate(e, Math.max(dx + 5, Math.min(dx + w * z - 5, u)), Math.max(dy + 4, Math.min(dy + S.h * z - 4, dy + e[1] * z)), 5.5, t); } });
        if (here(V, k)) { var m = me(V); if (m.x >= sx && m.x < sx + w) L.me = [dx + (m.x - sx) * z, dy + m.y * z]; }
      }
    });
    L.sort(function (p, q) { return (p.f.g || 0) - (q.f.g || 0) || (p.f.wall || 0) - (q.f.wall || 0); }); L.forEach(function (q, i) { badge(q.f.a, q.x, q.y, q.f.wall ? 12 : q.f.g ? 10 : 5, q.f.wall, q.f.g); if (q.f.g) DS.hit("f:" + i, q.x - 9, q.y - 9, 18, 18); });
    if (L.me) { K.spr(MEN[now(V)].a, L.me[0], L.me[1], 0.5, { c: 1 }); g.strokeStyle = t >> 1 & 1 ? "#ffe23c" : "#ff4a2a"; g.lineWidth = 2; g.beginPath(); g.arc(L.me[0], L.me[1], 9, 0, 7); g.stroke(); }
    var G = L.filter(function (q) { return q.f.g; }), p = sel !== null && L[sel] && L[sel].f.g ? L[sel] : G.length ? G[G.length - 1 - (t >> 6) % G.length] : null, B = ST[s].b.filter(function (q) { return q[1] === b; })[0]; K.box(2, 183, 316, 29, 6, "#f8e8d8", "#a02818", 1.5);
    if (p) { g.strokeStyle = "#fff"; g.lineWidth = 1.6; g.beginPath(); g.arc(p.x, p.y, 10 + (t >> 2 & 1), 0, 7); g.stroke(); badge(p.f.a, 18, 197.5, 17, p.f.wall, 1); K.t(p.f.wall ? "こわれる壁" : "ロウソク", 36, 190, 12.5, "#a01810", { w: 66 }); K.t((p.f.t ? DS.tr(ITN[p.f.a].split("．")[0]) + DS.tr("．立ち打ちと しゃがみ打ち") : ITN[p.f.a]), 106, 189.5, 13.5, "#3a0a1a", { w: B ? 136 : 206 }); } else K.t("かくし壁と 武器は ない．小さい丸は ハート", 10, 190, 13, "#3a0a1a", { w: B ? 230 : 300 });
    if (B) { K.spr(BOSS[B[0]][1], 262, 197.5, Math.min(1, 24 / ART[BOSS[B[0]][1]][3], 26 / ART[BOSS[B[0]][1]][2]), { c: 1 }); K.t("ボス", 312, 190, 12.5, "#7a1a5a", { a: "r", w: 32 }); }
  }

  // ---- 分かれ道 ----
  function road(V) {
    var g = DS.g, on = show(V), cs = on || V.mode === 8 ? V.stage : -1, n = node >= 0 ? node : cs >= 0 ? cs : 0, t = DS.tick, S = ST[n], near = function (i) { var p = ST[i].p; return p; }; K.box(1, 2, 318, 131, 5, "#e8cfa0", "#7a3a1a", 2);
    K.draw(K.cache("parch", 314, 127, function (c) { c.fillStyle = "rgba(122,58,26,.10)"; for (var i = 0; i < 60; i++) { c.beginPath(); c.ellipse((i * 97) % 314, (i * 53) % 127, 9 + i % 7 * 3, 4 + i % 5, i, 0, 7); c.fill(); } c.strokeStyle = "rgba(90,40,20,.35)"; c.lineWidth = 1; for (i = 0; i < 9; i++) { var x = 12 + i * 36, y = 118 - i % 3 * 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 7, y - 8); c.lineTo(x + 14, y); c.stroke(); } }, 2), 3, 4);
    ROAD.forEach(function (r) { var a = near(r[0]), b = near(r[1]), out = r[0] === n; g.strokeStyle = out ? "#c81a10" : "#8a5a3a"; g.lineWidth = out ? 3 : 2; g.setLineDash && g.setLineDash(out ? [] : [3, 2.5]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.setLineDash && g.setLineDash([]); if (out) { var u = Math.atan2(b[1] - a[1], b[0] - a[0]), d = Math.hypot(b[0] - a[0], b[1] - a[1]) - 15; K.arrow(g, a[0] + Math.cos(u) * d, a[1] + Math.sin(u) * d, u, 5.5, "#c81a10"); } });
    ST.forEach(function (q, i) {
      var p = q.p, a = BOSS[q.b[q.b.length - 1][0]][1], on2 = i === n, w = 21; K.box(p[0] - w / 2, p[1] - 12, w, 24, 4, on2 ? "#ffe23c" : "#3a1a3a", on2 ? "#c81a10" : "#f8e8d8", on2 ? 2 : 1); K.spr(a, p[0], p[1] - 3, Math.min(0.6, 14 / ART[a][3], 17 / ART[a][2]), { c: 1 }); K.t(blk(i, 0).replace(/-0\w/, "") + (typeof q.f === "string" ? "A" : ""), p[0], p[1] + 2.5, 9, on2 ? "#3a0a1a" : "#fff", { a: "c", w: 18, o: on2 ? "#ffe23c" : "#3a1a3a", ow: 2 });
      if (q.m) { K.box(p[0] + 4, p[1] - 22, 14, 18, 3, "#000", "#5af08a", 1); K.spr("f_" + q.m, p[0] + 11, p[1] - 13, 0.68, { c: 1 }); } DS.hit("n:" + i, p[0] - 13, p[1] - 15, 26, 30);
    });
    if (cs >= 0) { var q = ST[cs].p; K.arrow(g, q[0], q[1] + 18 - (t >> 1 & 1) * 1.5, -1.57, 6.5, "#1a7a3a"); }
    K.arrow(g, 12, 101, -1.57, 5, "#1a7a3a"); K.t("いま ここ", 20, 95, 10, "#3a1a0a", { w: 80 }); K.box(7, 110, 10, 12, 2, "#000", "#5af08a", 1); K.t("仲間に 会える", 20, 110, 10, "#3a1a0a", { w: 84 });
    K.box(2, 136, 316, 76, 7, "#1c0c22", "#c83018", 1.6); K.t(blk(n, 0) + "〜" + blk(n, nblk(n) - 1), 10, 140, 14, "#ffe23c", { w: 84 }); K.t(S.n, 98, 140, 15, "#ffe0c0", { w: 120 });
    var m = hint ? ["①" + S.h[0], "②" + S.h[1], "③" + secret(n)][hint - 1] : S.t; K.p(m, 10, 159, hint ? 300 : 210, 30, 12.5, hint ? "#8ae8ff" : "#fff", { lh: 1.18 });
    if (!hint) S.b.slice(0, 2).forEach(function (q, i) { var B = BOSS[q[0]], x = 226 + i * 45; if (S.b.length === 1) x = 248; K.spr(B[1], x + 18, 163, Math.min(1, 32 / ART[B[1]][3], 38 / ART[B[1]][2]), { c: 1 }); K.t(B[0], x + 18, 181, 9.5, "#ffb8a0", { a: "c", w: S.b.length === 1 ? 84 : 43 }); });
    K.btn("hint", 10, 192, 96, 17, hint ? "ヒント " + hint + "／3" : "ヒントを 見る", "#2a5a8a", "#fff", 11); K.btn("go", 112, 192, 96, 17, "ちずを 見る", "#7a3a1a", "#fff", 11); if (S.m) K.t(DS.tr(MEN[["trevor", "syfa", "grant", "alucard"].indexOf(S.m)].n) + DS.tr("に 会える"), 214, hint ? 195 : 195, 11.5, "#5af08a", { w: 98 });
  }
  function secret(s) { var o = [], b, r, k; for (b = 0; b < nblk(s); b++) for (r = 0; AD[k = key(s, b, r)]; r++) AD[k].w.forEach(function (w) { if (w[2] === 0 || w[2] === 4) o.push(blk(s, b) + " " + (w[2] ? "1UP" : DS.tr("肉"))); }); return DS.tr("かくし壁：") + (o.length ? o.join("・") : DS.tr("ない")); }

  // ---- 仲間 ----
  function men(V) {
    var on = show(V), c = who >= 0 ? who : on ? now(V) : 0, g = DS.g; MEN.forEach(function (m, i) { var x = 2 + i * 79.6, w = 77, s = i === c, h = on && (V.p1 === i || V.p2 === i); K.box(x, 4, w, 66, 7, s ? "#ffe0a0" : "#f0e0e8", s ? "#c81a10" : "#5a2a4a", s ? 3 : 1.5); K.box(x + 6, 9, 30, 40, 4, "#000"); K.spr("f_" + m.a, x + 21, 29, 1.5, { c: 1 }); K.spr(m.a, x + 56, 30, 1.15, { c: 1 }); K.t(m.n, x + w / 2, 52.5, 13, "#3a0a1a", { a: "c", w: w - 6 }); if (h) { K.box(x + 40, 6, 34, 13, 4, now(V) === i ? "#c81a10" : "#1a6a8a"); K.t(now(V) === i ? "いま" : "ひかえ", x + 57, 7.5, 10, "#fff", { a: "c", w: 31 }); } DS.hit("who:" + i, x, 2, 79, 70); });
    var M = MEN[c]; K.box(2, 74, 316, 62, 7, "#1c0c22", "#c83018", 1.6); K.t(M.k, 10, 79, 15, "#ffe23c", { w: 120 }); K.p(M.t, 10, 98, 300, 20, 12.5, "#fff", { lh: 1.12 }); K.t("向いている所", 10, 120, 10.5, "#5af08a", { w: 66 }); K.t(M.good, 80, 118.5, 12.5, "#d8ffe0", { w: 232 });
    var W = c === 1 ? [5, 6, 7] : c === 2 ? [3, 1] : c === 3 ? [] : [3, 1, 2, 4, 11], have = on && c === now(V) ? V.act ? V.w2 : V.w1 : 0; K.t(c === 3 ? "サブウェポンは 使わない．ロウソクの 石で 火の玉が ふえる" : "使える サブウェポン（↑＋B）", 8, 140, 11.5, "#ffe0c0", { w: 300 });
    if (c === 3) { K.spr("alucard", 60, 186, 1.6, { c: 1 }); K.p("↓＋A で コウモリに なって 飛ぶ． ハートは 1秒に 1こくらい へる", 110, 160, 196, 48, 13, "#fff", { v: "m" }); return; }
    var n = W.length, w = Math.min(104, 316 / n), x0 = 160 - w * n / 2; W.forEach(function (q, i) { var S = SUB[q], x = x0 + i * w, s = have === q || q === 1 && have === 8 || q === 2 && have === 9 || q === 3 && have === 10; K.box(x + 1, 156, w - 3, 56, 6, s ? "#ffe23c" : "#f8e8d8", s ? "#c81a10" : "#7a3a1a", s ? 2.6 : 1.3); K.spr(S[1], x + w / 2 - 1, 166, 1.1, { c: 1 }); K.t(S[0], x + w / 2 - 1, 174.5, 11.5, "#a01810", { a: "c", w: w - 7 }); K.p(n > 3 ? SHORT[q] : S[2], x + 4, 188, w - 9, 23, 10.5, "#3a0a1a", { lh: 1.1, a: "c" }); });
  }
  // ---- 合言葉 ----
  function letters(a) { return String(a).split(",").map(function (c) { c = +c; return c >= 0x50 && c < 0x6A ? String.fromCharCode(c - 0x50 + 65) : c === 0x6A ? "!" : c === 0x6B ? "?" : c === 0x4B ? "." : " "; }).join("").trim(); }
  function pass(V) {
    var P = save.pw, g = DS.g; if (slot >= P.length) slot = 0; K.box(2, 4, 196, 208, 8, "#14141c", "#1a6a3a", 3);
    if (!P.length) { for (var i = 0; i < 16; i++) K.box(20 + i % 4 * 41, 28 + (i >> 2) * 41, 38, 38, 2, "", "#1a5a2a", 2); ["p1", "p2", "p3"].forEach(function (a, i) { K.spr(a, 80 + i * 41, 88 + i * 41, 1.7, { c: 1, al: 0.35 }); }); K.p("まだ 控えが ない． ゲームオーバーの PASSWORD の 画面を 開くと， ここに 自動で 写しておく", 206, 12, 108, 150, 13.5, "#fff", { lh: 1.4 }); return; }
    var q = P[slot], nm = letters(q.nm); K.t("NAME", 16, 10, 11, "#8ab8d8"); K.t(nm || "−", 58, 7.5, 16, "#8ae8ff", { w: 136 }); for (i = 0; i < 16; i++) { var x = 18 + i % 4 * 41, y = 29 + (i >> 2) * 41; K.box(x, y, 39, 39, 2, "#000", "#2a8a3a", 2); var c = q.g[i]; if (c !== ".") K.spr("p" + c, x + 19.5, y + 19.5, 1.9, { c: 1 }); }
    ["ムチ", "十字架", "ハート"].forEach(function (s, i) { K.spr("p" + (i + 1), 30 + i * 58, 203, 0.7, { c: 1 }); K.t(s, 40 + i * 58, 197.5, 10.5, "#c8d8c8", { w: 40 }); });
    K.t("控え", 206, 6, 14, "#ffe23c", { w: 50 }); P.forEach(function (p, i) { var y = 24 + i * 27, on = i === slot; K.box(204, y, 114, 25, 5, on ? "#ffe0a0" : "#3a1a3a", on ? "#c81a10" : "#8a6a9a", on ? 2.4 : 1.2); K.t(blk(p.s, p.b), 210, y + 5, 14, on ? "#3a0a1a" : "#fff", { w: 44 }); K.spr("f_trevor", 268, y + 12.5, 0.8, { c: 1 }); if (p.p < 4 && p.p > 0) K.spr("f_" + MEN[p.p].a, 286, y + 12.5, 0.8, { c: 1 }); if (p.h) K.t("2周", 314, y + 7, 9, on ? "#a01810" : "#ffb8a0", { a: "r", w: 20 }); DS.hit("slot:" + i, 203, y - 1, 116, 27); });
    K.p("名前も 同じ 字に すること", 206, 188, 110, 24, 11.5, "#ffb8a0", { v: "m", lh: 1.15 });
  }
  function sky() { K.draw(K.cache("sky", 320, 240, function (g) { var q = g.createLinearGradient(0, 0, 0, 240), i, x; q.addColorStop(0, "#0c0820"); q.addColorStop(0.55, "#3a1040"); q.addColorStop(1, "#7a1a20"); g.fillStyle = q; g.fillRect(0, 0, 320, 240); g.fillStyle = "rgba(255,230,160,.35)"; g.beginPath(); g.arc(250, 130, 34, 0, 7); g.fill(); g.fillStyle = "rgba(10,4,20,.6)"; for (i = 0; i < 10; i++) { x = i * 36 - 8; var h = [50, 86, 66, 110, 74, 126, 92, 60, 80, 54][i]; g.fillRect(x, 240 - h, 22, h); g.beginPath(); g.moveTo(x - 3, 240 - h); g.lineTo(x + 11, 240 - h - 24); g.lineTo(x + 25, 240 - h); g.fill(); } }), 0, 0); }
  DS.dbg = function () { var V = DS.V, k = key(V.stage, V.block, V.room); return { k: k, show: show(V), boss: bossNow(V), per: per, pw: save.pw, me: AD[k] ? me(V) : null, tab: tab, taken: AD[k] ? AD[k].c.filter(function (c) { return taken(V, k, c); }) : 0 }; };
  function move(d) { var c = cur(DS.V).slice(); sel = null; if (!d) { pick = null; return; } c[1] += d; if (c[1] < 0) { c[0] = (c[0] + 14) % 15; c[1] = nblk(c[0]) - 1; } else if (c[1] >= nblk(c[0])) { c[0] = (c[0] + 1) % 15; c[1] = 0; } pick = c; }
  DS.start({
    assets: { art: "assets/art.png", tiles: "assets/tiles.png" }, update: update,
    init: function (V) { ["mode", "sub", "st", "pause", "stage", "block", "room", "lives", "p1", "act", "camL", "camH", "ori", "tl", "th", "hearts", "w1", "w2", "m1", "m2", "whip", "pw2", "boss", "y", "x", "face", "obj0", "form", "bst", "hard"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); if (!("p2" in V)) V.p2 = 255; if (!("hp" in V)) V.hp = 64; if (!("bhp" in V)) V.bhp = 64; },
    draw: function (g, V) { K.begin(); sky(); [play, mapTab, road, men, pass][tab](V); K.tabs(TABS, tab, { bg: "#14081c", on: "#ffe0a0", onT: "#8a1010", off: "#5a1a3a", offT: "#fff", line: "#ffd8b0" }); },
    tap: function (id) { if (!id) return; var k = id.split(":"), v = +k[1]; if (k[0] === "tab") { tab = v; pick = sel = null; node = who = -1; hint = 0; } else if (k[0] === "mv") move(v); else if (k[0] === "f") sel = v; else if (k[0] === "n") { node = v; hint = 0; } else if (id === "hint") hint = (hint + 1) % 4; else if (id === "go") { var V = DS.V; pick = [node >= 0 ? node : show(V) ? V.stage : 0, 0]; if (show(V) && pick[0] === V.stage) pick = null; tab = 1; sel = null; } else if (k[0] === "who") who = v; else if (k[0] === "slot") slot = v; }
  });
})();
