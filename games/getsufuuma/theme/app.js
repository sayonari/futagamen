/* 月風魔伝 2画面目 ―― 風魔の道しるべ
 *  いま … 世界地図では まわりの地図と道あんない．迷宮では 地図と いまの向き，行きたい所までの曲がり方．アクション面では 面の全体図と まだ取っていない宝．店では 品物の使い道．魔神とは「あと何発」
 *  せかい … 4つの島の全体図．店・ほこら・迷宮をさわると，そこまでの道を引く（鳥居や階段の つながりは ROM の表のまま）．「つぎは どこ？」は3段階
 *  迷宮 … 3つの迷宮の全体図と 奥の魔神   どうぐ … 武器の強さ・道具の使い道・買える店   呪文 … ふっかつの じゅもんの控え
 * 書き込みはしない．番地と表は games/getsufuuma/NOTES.md
 */
(function () {
  "use strict";
  var TABS = [["いま", "fuma"], ["せかい", "hero"], ["迷宮", "i5"], ["どうぐ", "w0"], ["呪文", "i1"]], tab = +(DS.q.get("tab") || 0);
  var goal = null, mgoal = null, hint = 0, mz = -1, pick = null, slot = 0, auto = false, entry = false, route = null, rkey = "", mroute = null, mkey = "", chr = null, chrKey = "", chrT = 0, last = 0, hitP = 0, hurt = 0, lastHp = 64;
  var save = DS.load("getsufuuma_ds", null) || { pw: [] };
  var W = [["守り太鼓", "「力」の字が 遠くへ 飛ぶ", 10], ["岩の剣", "岩を こわす．三途の川で かならず 要る", 0], ["魔性のコマ", "まわりながら とぶ．まわる間は 当たらない", 40], ["手裏剣", "3つ ならんで 飛ぶ．上の 敵にも", 24], ["呪いの爆薬", "地面を ころがって はじける", 16], ["呪いの衣", "しばらく 当たらない．さわると たおす", 0], ["波動剣", "3本 そろうと 炎が 広がる", 64], ["刀", "敵を たおすと「けん」が のびて 強くなる", -1]];
  var I = [["お守り", "持つと 受ける傷が へる"], ["霊薬", "いのちが 半分 もどる"], ["呪いの赤玉", "迷宮の 敵を 1回で たおす"], ["呪いの青玉", "面の 敵を 全部 たおす"], ["ろうそく", "迷宮の 品や 敵が 遠くから 見える"], ["方位石", "迷宮で 向きが 分かる"], ["守り玉", "まわりに バリアを はる"]];
  // 店の品 [道具か, 番号, ねだん]．店の番号順（10 けん全部に入って，買って確かめた）
  var SHOP = [[["i", 1, 100], ["i", 3, 100], ["i", 6, 100]], [["i", 1, 100], ["i", 3, 100], ["w", 5, 100]], [["i", 1, 150], ["i", 6, 150], ["w", 5, 150]], [["i", 1, 100], ["i", 3, 100], ["w", 1, 200]], [["i", 1, 150], ["i", 3, 150], ["i", 6, 150]], [["i", 1, 200], ["i", 6, 200], ["w", 5, 200]], [["i", 1, 250], ["i", 2, 250], ["w", 4, 500]], [["i", 5, 250], ["i", 4, 200], ["i", 0, 600]], [["i", 6, 300], ["w", 5, 900], ["w", 3, 900]], [["i", 1, 400], ["i", 3, 400], ["i", 6, 400]]];
  var ISLE = ["狂鬼島", "鬼顔島", "獄門島", "三首島"], BOSS = [{ n: "独眼独頭", a: "b0", hp: 511, t: "はじめに 頭の骨が 降る．左はしで 待つ", u: "大きな首は うしろへ 回って 打つ．体には さわらない" }, { n: "凶骨牛骸", a: "b1", hp: 1152, t: "4本の 剣が まわりを 飛ぶ", u: "はじめに 呪いの青玉を 使うと 剣が 止まる" }, { n: "竜頭鬼尾", a: "b2", hp: 1280, t: "3人の 忍者が 合体して 竜に なる", u: "コマで ぶつかる．竜になると 体力は 1664" }];
  var DIR = ["北", "東", "南", "西"], DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  function playing(V) { return V.mode === 1; }
  function money(V) { return V.ml + V.mh * 256; }
  function hasW(V, i) { return i === 6 ? V.swords >= 3 : !!(V.wb >> (7 - i) & 1); }
  function hasI(V, i) { return !!(V.ib >> (7 - i) & 1); }
  function power(V, i) { return W[i][2] < 0 ? V.ken : W[i][2]; }
  function best(V) { var b = 7; [0, 4, 3, 2, 6].forEach(function (i) { if (hasW(V, i) && power(V, i) > power(V, b)) b = i; }); return b; }
  function pos(V) { var y = V.syh * 240 + V.syl + V.y; return { x: (V.sxh * 256 + V.sxl + V.x) / 16, y: y / 16 }; }
  function typing(V) { return V.mode === 0 && !!V.pw && V.pw.length === 16 && V.pw.every(function (c) { return c >= 0x40 && c <= 0x6E; }); }      // 呪文を入れる画面（$0600〜 が かなか 空き $6E）
  function inWorld(V) { return playing(V) && V.kind === 0 && V.sxh < 10 && V.syh < 10 && V.sub > 0; }
  function inMaze(V) { return playing(V) && V.kind === 1 && V.area < 3 && V.sub >= 8 && V.mx < 32 && V.my < 25; }
  function stKey(V) { return V.area + "." + V.de; }
  function inStage(V) { return playing(V) && V.kind === 2 && !!GF.st[stKey(V)]; }
  function bossNow(V) { if (!playing(V) || V.kind !== 2 && V.kind !== 5 && V.kind !== 6) return -1; var o = V.obj, h = V.bl + V.bh * 256; if (!h) return -1; return o === 0x41 && V.area === 0 && V.de === 12 ? 0 : o === 0x42 && V.de === 13 ? 1 : o === 0x43 && V.de === 14 ? 2 : o === 0x40 && V.kind !== 2 ? 3 : -1; }
  var LAND = null;      // 3つの島の歩ける所（迷宮の入口から つながる所）．ほかは 狂鬼島
  function isle(x, y) { if (!LAND) { LAND = {}; EV.forEach(function (e) { if (e[2] !== 1) return; var k = e[3] + 1, q = [[e[0], e[1]]]; while (q.length) { var c = q.pop(), n = c[0] + c[1] * 160; if (LAND[n]) continue; if (LAND[n]) continue; LAND[n] = k; for (var d = 0; d < 4; d++) if (walk(c[0] + DX[d], c[1] + DY[d])) q.push([c[0] + DX[d], c[1] + DY[d]]); } }); } x = Math.round(x); y = Math.round(y); return LAND[x + y * 160] || LAND[x + 1 + y * 160] || LAND[x + (y + 1) * 160] || LAND[x + (y - 1) * 160] || LAND[x - 1 + y * 160] || 0; }
  function place(e) { return ISLE[isle(e[0], e[1])]; }

  // ---- 道あんない：歩ける所と，鳥居・階段のつながりを ROM の表どおりに たどる ----
  var EV = GF.ev, AT = {}; EV.forEach(function (e, i) { AT[e[0] + e[1] * 160] = i; });
  function walk(x, y) { return x >= 0 && y >= 0 && x < 160 && y < 150 && GF.walk[y][x] === "1"; }
  var BRIDGE = 43 + 91 * 160;      // 北の山へ渡る所．波動剣が 1本 あると 橋が かかる（$8D5A）
  function need(e) { return e[2] === 0 && e[4] & 128 ? (e[4] & 31) - 7 : 0; }       // 門番の鬼：鬼面符の枚数
  function find(V, sx, sy, gi) {
    var from = new Int32Array(24000).fill(-1), s = sx + sy * 160, q = [s], h = 0, g = EV[gi], gk = g[0] + g[1] * 160, far = {}; from[s] = s;
    while (h < q.length) {
      var c = q[h++], x = c % 160, y = c / 160 | 0; if (c === gk) break; var i = AT[c];
      if (i !== undefined && c !== s) {
        var e = EV[i]; if (e[2] === 0 && need(e) <= V.fu) { var d = e[6] + e[7] * 160; for (var w = 0; w < 1; w++) if (from[d] < 0) { far[d] = i; from[d] = c; q.push(d); } }
        else if (e[2] === 6 && V.swords >= 3) { d = 53 + 117 * 160; if (from[d] < 0) { from[d] = c; q.push(d); } }
        if (e[2] !== 7 && e[2] !== 8 && e[2] !== 9 && e[2] !== 10 && e[2] !== 11) continue;
      }
      for (var k = 0; k < 4; k++) { var nx = x + DX[k], ny = y + DY[k], n = nx + ny * 160; if (walk(nx, ny) && from[n] < 0 && !(c === BRIDGE && k === 0 && V.swords < 1)) { from[n] = c; q.push(n); } }
    }
    if (from[gk] < 0) return null; var P = [], a = gk, legs = []; for (;;) { P.push([a % 160, a / 160 | 0]); if (a === s) break; if (far[a] !== undefined) { P[P.length - 1].push(far[a]); legs.unshift(far[a]); } a = from[a]; } P.reverse(); return { p: P, legs: legs };
  }
  function plan(V) {
    if (goal === null) { route = null; return; } var o = inWorld(V) ? pos(V) : lastW; if (!o) { route = null; return; } var x = Math.round(o.x), y = Math.round(o.y), k = [x, y, goal, V.fu, V.swords].join(); if (k === rkey) return; rkey = k;
    if (!walk(x, y)) { if (route) return; for (var r = 0; r < 4; r++) if (walk(x + DX[r], y + DY[r])) { x += DX[r]; y += DY[r]; break; } } var t = find(V, x, y, goal); route = t || { none: 1, p: [], legs: [] };
    if (!route.none && route.p.length < 3 && inWorld(V)) { goal = null; route = null; }
  }
  var lastW = null;
  // つぎの目当て：持っている鬼面符と波動剣から決める
  function idx(t, a, b) { for (var i = 0; i < EV.length; i++) if (EV[i][2] === t && EV[i][4] === a && (b === undefined || EV[i][3] === b)) return i; return 0; }
  function next(V) {
    var s = V.swords, f = V.fu, rock = hasW(V, 1) || s >= 3;
    if (s >= 3) return { g: idx(2, 0), a: "w6", h: ["波動剣が そろった．川の 中の 小島へ", "狂鬼島の 南．小島の 南の 岸で 橋が かかる", "小島の 鳥居を ぬけて 竜骨鬼の 城へ"] };
    if (f <= s && f === 0) return { g: idx(4, 3), a: "fu", h: ["島を 渡るには 鬼面符が いる", "狂鬼島の まん中で 鬼に 勝つと もらえる", "東の 道から 西へ．ほこらの 鬼に 勝つ"] };
    if (f > s && !rock) return { g: idx(3, 3), a: "w1", h: ["三途の川の 奥は 岩で ふさがっている", "岩を こわす 剣が 店に ある．200", "狂鬼島の 南東の 店で 岩の剣を 買う"] };
    if (f === 1 && s === 0) return { g: idx(1, 1, 0), a: "b0", h: ["南の 砂地に 門番の 鬼が いる", "東南の 鬼顔島へ．地下の 迷宮に 魔神", "島の 奥の 階段から 迷宮に 入る"] };
    if (f === 1) return { g: idx(4, 11), a: "fu", h: ["2まい目は 北の 山の 中", "山の 西の 階段を たどる．金が 200 いる", "骨の男に 200 はらい 鬼に 勝つ"] };
    if (f === 2 && s === 1) return { g: idx(1, 1, 1), a: "b1", h: ["北西の 迷路の 奥に 門番", "西の 獄門島へ．店で 手裏剣が 買える", "島の 東がわの 階段から 迷宮へ"] };
    if (f === 2) return { g: idx(4, 12), a: "fu", h: ["3まい目は 山の 東がわ", "骨の男は すぐには くれない", "ほこらに 何度も 入りなおすと くれる"] };
    return { g: idx(1, 1, 2), a: "b2", h: ["北東の 迷路の 奥に 門番", "北の 三首島へ．コマが あると 楽", "島の まん中の 階段から 迷宮へ"] };
  }

  // ---- 迷宮：いまの盤は RAM $0400 に 4 ビットずつ ----
  function cell(V, k, x, y) { if (x < 0 || y < 0 || x > 31 || y > 24) return 1; if (V && inMaze(V) && V.area === k && V.mem && V.mem.length >= 400) { var b = V.mem[y * 16 + (x >> 1)]; return x & 1 ? b & 15 : b >> 4; } if (GF.mz[k].w[y][x] === "1") return 1; var o = obj(k, x, y); return o ? o[2] : 0; }
  function obj(k, x, y) { var L = GF.mz[k].ob; for (var i = 0; i < L.length; i++) if (L[i][0] === x && L[i][1] === y) return L[i]; return null; }
  function mfind(V, k, sx, sy, gx, gy) { var from = {}, q = [[sx, sy]], h = 0; from[sx + "," + sy] = null; while (h < q.length) { var c = q[h++]; if (c[0] === gx && c[1] === gy) { var P = [c], f; while ((f = from[P[0][0] + "," + P[0][1]])) P.unshift(f); return P; } var t = cell(V, k, c[0], c[1]); if (h > 1 && (t === 5 || t === 7 || t === 8)) continue; for (var d = 0; d < 4; d++) { var x = c[0] + DX[d], y = c[1] + DY[d], n = x + "," + y; if (!(n in from) && cell(V, k, x, y) !== 1) { from[n] = c; q.push([x, y]); } } } return null; }
  function mtarget(V, k, t) { var L = GF.mz[k].ob.filter(function (o) { return o[2] === t && (t !== 6 && t !== 8 || cell(V, k, o[0], o[1]) === t); }), b = null; L.forEach(function (o) { var p = mfind(V, k, V.mx, V.my, o[0], o[1]); if (p && (!b || p.length < b.length)) b = p; }); return b; }
  function mplan(V) { if (!inMaze(V)) { mroute = null; mkey = ""; return; } var g = mgoal === null ? 7 : mgoal, k = [V.area, V.mx, V.my, g, V.mem && V.mem.length].join(); if (k !== mkey || DS.tick % 30 === 0) { mkey = k; mroute = mtarget(V, V.area, g); } }
  function turn(V) { if (!mroute || mroute.length < 2) return null; var d = -1, n = 0, i; for (i = 1; i < mroute.length; i++) { var x = mroute[i][0] - mroute[i - 1][0], y = mroute[i][1] - mroute[i - 1][1], e = x ? (x > 0 ? 1 : 3) : y > 0 ? 2 : 0; if (d < 0) d = e; if (e !== d) break; n++; } return { d: d, r: (d - V.md + 4) % 4, n: n, door: cell(V, V.area, mroute[1][0], mroute[1][1]) === 2, foe: cell(V, V.area, mroute[1][0], mroute[1][1]) === 3 ? (obj(V.area, mroute[1][0], mroute[1][1]) || [0, 0, 0, 0, 0])[4] >= 240 ? 2 : 1 : 0 }; }

  function update(V, first) {
    if (inWorld(V)) lastW = pos(V); if (V.mode === 0) { lastW = null; goal = null; hint = 0; } if (V.hp < lastHp && playing(V)) hurt = 6; lastHp = V.hp; plan(V); mplan(V);
    var h = V.bl + V.bh * 256; if (bossNow(V) >= 0) { if (h < last && last - h <= 130) hitP = last - h; last = h; } else { last = 0; hitP = 0; }
    if (V.mode === 3 && V.sub === 5 && V.pw && V.pw.every(function (c) { return c >= 0x40 && c < 0x6E; })) { var s = V.pw.map(kana).join(""); if (!save.pw.length || save.pw[0].t !== s) { save.pw = [{ t: s, s: V.swords, f: V.fu, k: V.ken, m: money(V) >> 1 }].concat(save.pw.filter(function (q) { return q.t !== s; })).slice(0, 6); DS.save("getsufuuma_ds", save); slot = 0; } if (!entry && !first && tab !== 4) { tab = 4; auto = true; } entry = true; }
    else if (typing(V) && save.pw.length) { if (!entry && tab !== 4) { tab = 4; auto = true; } entry = true; } else { entry = false; if (playing(V) && auto) { if (tab === 4) tab = 0; auto = false; } }
    var k = [V.mode, V.kind, V.area, V.de].join(); if (k !== chrKey) { chrKey = k; chrT = 12; } if (chrT > 0 && --chrT % 6 === 0) { var want = chrKey; DS.read(0x10000, 0x2000, function (b) { if (b && want === chrKey) { chr = b; K.drop("o"); } }); }
  }
  var KA = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん"; function kana(c) { return KA[c - 0x40] || "・"; }

  // ---- 絵 ----
  function chunk(id, m, cx, cy, z) { var w = m[0].length * 16, h = m.length * 16, cw = Math.min(256, w - cx * 256), ch = Math.min(256, h - cy * 256), im = DS.img.tiles; if (cx < 0 || cy < 0 || cw <= 0 || ch <= 0 || !im || !im.width) return null; return K.cache("m" + [id, cx, cy, z], cw * z, ch * z, function (g) { g.scale(z, z); g.imageSmoothingEnabled = z < 0.34; for (var y = 0; y < ch / 16; y++) for (var x = 0; x < cw / 16; x++) { var b = m[cy * 16 + y].charCodeAt(cx * 16 + x) - 0x4E00; g.drawImage(im, (b & 63) * 16, (b >> 6) * 16, 16, 16, x * 16, y * 16, 16.3, 16.3); } }, z < 0.2 ? 4 : 3); }
  function land(id, m, x, y, w, h, dx, dy, z) { for (var cy = Math.max(0, Math.floor(y / 256)); cy * 256 < y + h; cy++) for (var cx = Math.max(0, Math.floor(x / 256)); cx * 256 < x + w; cx++) { var c = chunk(id, m, cx, cy, z); if (c) K.draw(c, dx + (cx * 256 - x) * z, dy + (cy * 256 - y) * z); } }
  var HEX = "666666 002a88 1412a7 3b00a4 5c007e 6e0040 670600 561d00 333500 0b4800 005200 004f08 00404d 000000 000000 000000 adadad 155fd9 4240ff 7527fe a01acc b71e7b b53120 994e00 6b6d00 388700 0c9300 008f32 007c8d 000000 000000 000000 fffeff 64b0ff 9290ff c676ff f36aff fe6ecc fe8170 ea9e22 bcbe00 88d800 5ce430 45e082 48cdde 4f4f4f 000000 000000 fffeff c0dfff d3d2ff e8c8ff fbc2ff fec4ea feccc5 f7d8a5 e4e594 cfef96 bdf4ab b3f3cc b5ebf2 b8b8b8 000000 000000".split(" ");
  function oam(V, X, Y, z) {      // 上の画面の人物を そのまま小さく
    if (!V.oam || !chr || !V.pal) return; var g = DS.g, P = V.pal; for (var n = 63; n >= 0; n--) { var y = V.oam[n * 4] + 1, t = V.oam[n * 4 + 1], a = V.oam[n * 4 + 2], x = V.oam[n * 4 + 3]; if (y > 232 || y < 41 && inStage(V) || y < 4) continue; var p = (a & 3) * 4, im = tall((t & 1) * 4096 + (t & 254) * 16, [P[p + 1] & 63, P[p + 2] & 63, P[p + 3] & 63]); g.save(); g.translate(X(x) + (a & 64 ? 8 * z : 0), Y(y) + (a & 128 ? 16 * z : 0)); g.scale(a & 64 ? -1 : 1, a & 128 ? -1 : 1); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, 8 * z + 0.2, 16 * z + 0.2); g.restore(); }
  }
  function tall(o, c) { return K.cache("o" + o + "." + c, 8, 16, function (g) { for (var h = 0; h < 2; h++) for (var y = 0; y < 8; y++) { var A = chr[o + h * 16 + y], B = chr[o + h * 16 + 8 + y]; for (var x = 0; x < 8; x++) { var v = A >> (7 - x) & 1 | (B >> (7 - x) & 1) << 1; if (v) { g.fillStyle = "#" + HEX[c[v - 1]]; g.fillRect(x, h * 8 + y, 1, 1); } } } }, 1); }
  var LET = { 店: "S", 祠: "H", 迷: "M", 城: "C", 宝: "I", 出: "E", 霊: "G", 福: "B", 魔: "D", 強: "!" }; function sign(c) { return DS.lang === "ja" ? c : LET[c]; }      // 英語では 頭文字
  // 地図の印．種類 1 迷宮 2 城 3 店 4 ほこら
  var MK = { 1: ["迷", "#7a1a9a"], 2: ["城", "#1a1a1a"], 3: ["店", "#b0500a"], 4: ["祠", "#1a6a8a"] };
  function mark(e, x, y, r) { var g = DS.g, m = MK[e[2]]; if (!m) return; var gate = 0; g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = m[1]; g.fill(); g.lineWidth = Math.max(0.8, r * 0.16); g.strokeStyle = "#fff"; g.stroke(); K.t(sign(m[0]), x, y - r * 0.78, r * 1.45, "#fff", { a: "c" }); }
  function torii(x, y, r, c) { var g = DS.g; g.strokeStyle = "#3a0808"; g.lineWidth = r * 0.62; line(g, x, y, r); g.strokeStyle = c || "#ff4a2a"; g.lineWidth = r * 0.34; line(g, x, y, r); }
  function line(g, x, y, r) { g.beginPath(); g.moveTo(x - r, y - r * 0.7); g.lineTo(x + r, y - r * 0.7); g.moveTo(x - r * 0.8, y - r * 0.15); g.lineTo(x + r * 0.8, y - r * 0.15); g.moveTo(x - r * 0.55, y - r * 0.7); g.lineTo(x - r * 0.55, y + r * 0.8); g.moveTo(x + r * 0.55, y - r * 0.7); g.lineTo(x + r * 0.55, y + r * 0.8); g.stroke(); }
  function path(X, Y, w) { if (!route || !route.p.length) return; var g = DS.g, P = route.p; [["#5a0a0a", w + 1.6], ["#ffe23c", w]].forEach(function (s) { g.strokeStyle = s[0]; g.lineWidth = s[1]; g.lineJoin = "round"; g.beginPath(); P.forEach(function (p, i) { var x = X(p[0] * 16 + 8), y = Y(p[1] * 16 + 8); if (!i || p.length > 2) g.moveTo(x, y); else g.lineTo(x, y); }); g.stroke(); }); }
  function strip(x, y, w, h, a, b, col, art) { K.box(x, y + 1.5, w, h, 6, "rgba(0,0,0,.45)"); K.box(x, y, w, h, 6, col, "#ffe8b0", 1.6); var q = 9; if (art && ART[art]) { K.spr(art, x + 19, y + h / 2, Math.min(1.5, (h - 6) / ART[art][3], 29 / ART[art][2]), { c: 1 }); q = 38; } var tw = Math.min(b ? w * 0.5 : w - q - 6, K.tw(a, 17)); K.t(a, x + q, y + h / 2 - 9, 17, "#fff", { w: tw + 1, o: "rgba(0,0,0,.5)", ow: 2.5 }); if (b) K.p(b, x + q + tw + 9, y + 2, w - q - tw - 15, h - 4, 13, "#fff", { v: "m", lh: 1.14 }); }
  function nameOf(e) { return e[2] === 3 ? "店" : e[2] === 4 ? ([3, 11, 12].indexOf(e[4]) >= 0 ? "鬼のほこら" : "ほこら") : e[2] === 1 ? "迷宮の 入口" : e[2] === 2 ? "竜骨鬼の 城" : ""; }
  function side8(dx, dy) { var a = Math.abs(dx), b = Math.abs(dy); return a > b * 2 ? (dx > 0 ? "右" : "左") : b > a * 2 ? (dy > 0 ? "下" : "上") : (dx > 0 ? "右" : "左") + (dy > 0 ? "下" : "上"); }

  // ---- いま ----
  function bars(V, y) {
    var on = playing(V), low = on && V.hp <= 16, bl = DS.tick >> 2 & 1, b = best(V), cur = V.ws < 8 ? V.ws : 7; if (hurt > 0) hurt--; K.box(2, y, 316, 46, 7, "#1a1010", "#c8a04a", 1.5);
    K.t("いのち", 9, y + 5, 11, "#fff", { w: 36 }); K.bar(47, y + 5, 78, 11, (on ? V.hp : 64) / 64, hurt ? "#fff" : low ? bl ? "#ff3a2a" : "#ffe23c" : "#e04028", "#4a3030"); K.t("けん", 9, y + 24, 11, "#fff", { w: 36 }); K.bar(47, y + 24, 78, 11, (on ? V.ken : 5) / 64, "#f0e8d0", "#4a3030"); K.t("" + (on ? V.ken : ""), 122, y + 24.5, 10, "#ffe8b0", { a: "r", o: "#1a1010", ow: 2 });
    K.t("金 " + (on ? money(V) : "-"), 131, y + 4, 13, "#ffe23c", { w: 57 }); K.spr("doll", 138, y + 30, 1.3, { c: 1 }); K.t("" + (on ? V.lives : "-"), 147, y + 22.5, 13, "#fff", { w: 18 }); K.spr("fu", 166, y + 30, 1.3, { c: 1 }); K.t("" + (on ? V.fu : "-"), 175, y + 22.5, 13, "#fff", { w: 14 });
    for (var i = 0; i < 3; i++) K.spr("w6", 200 + i * 17, y + 13, 0.95, { c: 1, al: on && V.swords > i ? 1 : 0.22 }); if (!on) return; var p = power(V, b), low2 = power(V, cur) < p && cur !== 1 && cur !== 5; if (W[b] && ART["w" + b]) K.spr("w" + b, 200, y + 34, 0.85, { c: 1 }); else K.spr("fuma", 200, y + 34, 0.5, { c: 1 }); K.t("いちばん 強い", 211, y + 25, 8.5, "#8ae8ff", { w: 100 }); K.t(DS.tr(W[b][0]) + " " + p, 211, y + 33, 11.5, low2 && V.kind === 2 ? bl ? "#ffe23c" : "#fff" : "#fff", { w: 102 });
  }
  function around(V) {
    var g = DS.g, o = pos(V), z = 0.44, W0 = 312, H0 = 127, w = W0 / z, h = H0 / z, x = Math.max(200, Math.min(2360 - w, o.x * 16 + 8 - w / 2)), y = Math.max(200, Math.min(2200 - h, o.y * 16 + 8 - h / 2)), X = function (v) { return 4 + (v - x) * z; }, Y = function (v) { return 4 + (v - y) * z; }, t = DS.tick;
    K.box(2, 2, 316, 131, 5, "#0a0a3a", "#c8a04a", 2); g.save(); K.path(g, 4, 4, W0, H0, 3); g.clip(); land("w", GF.world, x, y, w, h, 4, 4, z); path(X, Y, 2.6); EV.forEach(function (e, i) { var u = X(e[0] * 16 + 8), v = Y(e[1] * 16 + 8); if (u < -5 || u > 325 || v < -5 || v > 140) return; if (e[2] === 0) { if (e[3] < 3) torii(u, v, 5); else if (need(e)) { torii(u, v, 6, "#c84aff"); K.t("" + need(e), u + 6, v - 9, 10, "#fff", { o: "#3a0a4a", ow: 2.5 }); } else { K.box(u - 3.5, v - 3.5, 7, 7, 1, "#1a0a0a", "#ffe8b0", 1); } } else mark(e, u, v, 6.5); });
    oam(V, function (v) { return X(V.sxh * 256 + V.sxl + v); }, function (v) { return Y(V.syh * 240 + V.syl + v); }, z); var hx = X(o.x * 16 + 8), hy = Y(o.y * 16); K.arrow(g, hx, hy - 6 + (t >> 1 & 1) * 1.5, 1.57, 6, "#ffe23c"); g.restore(); var n = DS.tr(ISLE[isle(o.x, o.y)]); K.box(7, 7, K.tw(n, 13) + 13, 18, 4, "rgba(10,6,30,.82)", "#ffe8b0", 1); K.t(n, 13, 9.5, 13, "#ffe8b0");
  }
  function guide(V, y) {
    if (goal !== null && route) {
      var e = EV[goal]; if (route.none) return strip(2, y, 316, 30, "まだ 行けない", "鬼面符か 波動剣が 足りない", "#7a2a1a", "fu"); var P = route.p, a = Math.min(6, P.length - 1), dx = P[a][0] - P[0][0], dy = P[a][1] - P[0][1], L = route.legs.length, f = L ? EV[route.legs[0]] : e, n = 0; for (var i = 1; i < P.length && P[i].length < 3; i++) n = i;
      return strip(2, y, 316, 30, "まず " + DS.tr(side8(dx, dy)) + DS.tr("へ"), L ? DS.tr(need(f) ? "門番の 鳥居へ" : f[3] === 3 ? "階段へ" : "鳥居へ") + DS.tr("．のこり " + L) + "\n" + DS.tr("行き先 ") + DS.tr(nameOf(e)) : nameOf(e) + "まで すぐ", "#1a5a3a", "hero");
    } var q = next(V); if (hint) return strip(2, y, 316, 30, "ヒント " + hint, q.h[hint - 1], "#2a4a8a", q.a); strip(2, y, 316, 30, "つぎは どこ？", "さわると ヒント（3段階）", "#4a3a7a", "hero");
  }
  function stage(V) {
    var g = DS.g, k = stKey(V), S = GF.st[k], w0 = S.m[0].length * 16, o = { x: (V.ch - S.p) * 256 + V.cl + V.x, y: V.y - 40 }, t = DS.tick, z = 0.49, w = 312 / z, dir = V.face === 1 ? -1 : 1, x = Math.max(0, Math.min(w0 - w, o.x - w * (dir > 0 ? 0.36 : 0.64))), X = function (v) { return 4 + (v - x) * z; }, Y = function (v) { return 4 + v * z; };
    if (w0 < w) x = (w0 - w) / 2; K.box(2, 2, 316, 98, 5, "#08060c", "#c8a04a", 2); g.save(); K.path(g, 4, 4, 312, 94, 3); g.clip(); land(k, S.m, Math.max(0, x), 0, Math.min(w, w0), 192, X(Math.max(0, x)), 4, z); S.it.forEach(function (q) { treasure(V, q, X(q[0] * 16 + 8), Y(q[1] + 8), 13); }); oam(V, function (v) { return X((V.ch - S.p) * 256 + V.cl + v); }, function (v) { return Y(v - 40); }, z); K.arrow(g, X(o.x), Math.max(9, Y(o.y) - 15 + (t >> 1 & 1) * 1.5), 1.57, 5.5, "#ffe23c"); g.restore();
    var s = 312 / w0, h = Math.min(30, 192 * s); K.box(2, 104, 316, 29, 4, "#08060c", "#8a6a3a", 1); var z2 = Math.min(s, 27 / 192), ox = 160 - w0 * z2 / 2; z2 = Math.round(z2 * 1000) / 1000; land(k, S.m, 0, 0, w0, 192, ox, 118.5 - 96 * z2, z2); S.it.forEach(function (q) { treasure(V, q, ox + (q[0] * 16 + 8) * z2, 118.5 + (q[1] + 8 - 96) * z2, 10); }); var u = ox + o.x * z2; g.strokeStyle = t >> 1 & 1 ? "#ffe23c" : "#ff4a2a"; g.lineWidth = 1.8; g.strokeRect(u - 4, 105.5, 8, 26);
  }
  function got(V, n) { return !!((n < 8 ? V.t0 : n < 16 ? V.t1 : V.t2) >> (7 - (n & 7)) & 1); }
  var TR = { 2: ["w0", "守り太鼓"], 3: ["i1", "霊薬"], 4: ["w2", "魔性のコマ"], 5: ["doll", "ワラ人形（1UP）"] };
  function treasure(V, q, x, y, d) { var T = TR[q[2]], g = DS.g; if (q[2] === 0) { K.spr("w1", x, y, d / 20, { c: 1 }); return; } if (!T || got(V, q[3])) return; g.beginPath(); g.arc(x, y, d * 0.62, 0, 7); g.fillStyle = "#fff0b0"; g.fill(); g.strokeStyle = "#8a1a0a"; g.lineWidth = 1.2; g.stroke(); K.spr(T[0], x, y, d * 0.8 / Math.max(ART[T[0]][2], ART[T[0]][3]), { c: 1 }); }
  function stageSay(V, y) {
    var S = GF.st[stKey(V)], x = ((V.ch - S.p) * 256 + V.cl + V.x) / 16, w = S.m[0].length, T = S.it.filter(function (q) { return TR[q[2]] && !got(V, q[3]); }).sort(function (a, b) { return Math.abs(a[0] - x) - Math.abs(b[0] - x); })[0], low = V.hp <= 16; if (low && hasI(V, 1)) return strip(2, y, 316, 30, "いのちが ない！", "STARTを おし Aで 霊薬を 選んで 使う", DS.tick >> 1 & 1 ? "#c82010" : "#8a1808", "i1");
    if (V.area === 0 && V.de >= 12 && V.de <= 14) return strip(2, y, 316, 30, "三途の川", x > w - 48 && hasW(V, 1) ? "岩の剣で 岩を こわす．立って1回，しゃがんで1回" : hasW(V, 1) ? "右はしの 岩の 向こうに 魔神" : "右はしは 岩の剣が ないと 通れない", "#2a3a8a", hasW(V, 1) ? "w1" : "fuma"); var web = T && S.it.some(function (q) { return q[2] === 0 && Math.abs(q[0] - T[0]) < 40; }) && !hasW(V, 1); if (T) return strip(2, y, 316, 30, (T[0] > x ? "右に " : "左に ") + DS.tr(TR[T[2]][1].split("（")[0]), web ? "とちゅうの じゃま物は 岩の剣で こわす" : "あと " + Math.max(1, Math.round(Math.abs(T[0] - x) / 16)) + " 画面", "#7a5a08", TR[T[2]][0]);
    var right = V.side === 1, b = best(V); if (power(V, V.ws < 8 ? V.ws : 7) < power(V, b) && V.ws !== 1 && V.ws !== 5) return strip(2, y, 316, 30, DS.tr(W[b][0]) + DS.tr("に かえよう"), "STARTを おして Bで 選ぶ", "#8a4a0a", ART["w" + b] ? "w" + b : "fuma"); strip(2, y, 316, 30, V.area === 3 ? right ? "右の 出口へ" : "左の 出口へ" : right ? "右の 鳥居へ" : "左の 鳥居へ", "道の 向こうがわへ ぬける", "#1a5a3a", "fuma");
  }
  function boss(V, k) {
    var g = DS.g, B = k === 3 ? { n: "竜骨鬼", a: "w6", hp: 704, t: "3回 すがたを かえる．城は 強い武器で", u: "コマで とびこみ，赤い 心臓を ねらう" } : BOSS[k], h = V.bl + V.bh * 256, p = V.pow || V.ken || 1, n = Math.ceil(h / p), b = best(V), dim = Math.max(B.hp, k === 2 && h > 1280 ? 1664 : B.hp); K.box(2, 2, 316, 98, 6, "#2a0a1a", "#ffd84a", 2); K.box(7, 7, 96, 88, 5, "#0a0610"); var a = ART[B.a]; K.spr(B.a, 55, 51, Math.min(1.9, 90 / a[2], 82 / a[3]), { c: 1 });
    K.t(B.n, 110, 7, 17, "#ffd84a", { w: 200 }); K.t("あと", 110, 36, 14, "#fff"); K.t("" + n, 142, 26, 30, "#fff", { o: "#c82010", ow: 6 }); K.t("発", 146 + K.tw("" + n, 30), 36, 14, "#fff"); K.t("体力 " + h, 312, 38, 12, "#ffb8a0", { a: "r", w: 90 }); K.bar(110, 57, 202, 9, h / dim, "#e04028", "#5a2030"); K.p(B.t, 110, 70, 202, 28, 12, "#fff", { lh: 1.16 });
    K.box(2, 104, 316, 29, 6, "#3a1a4a", "#ffe8b0", 1.4); K.t("コツ", 10, 111, 13, "#ffe23c", { w: 30 }); K.p(B.u, 42, 106, 272, 26, 13, "#fff", { v: "m" }); if (power(V, b) > p) strip(2, 136, 316, 30, DS.tr(W[b][0]) + DS.tr("なら ") + Math.ceil(h / power(V, b)) + DS.tr("発"), "STARTを おして Bで 選ぶ", "#8a4a0a", ART["w" + b] ? "w" + b : "fuma"); else strip(2, 136, 316, 30, "いちばん 強い 武器！", V.hp <= 20 && hasI(V, 1) ? "霊薬を 使おう" : "1発で " + p + " へる", "#1a5a3a", ART["w" + b] ? "w" + b : "fuma");
  }
  function shop(V) { var L = SHOP[V.shop & 15] || [], m = money(V); K.box(2, 2, 316, 164, 7, "#3a1a08", "#ffd84a", 2); K.spr("shop", 34, 36, 0.62, { c: 1 }); K.t("どれを 買う？", 66, 10, 17, "#ffe23c", { w: 150 }); K.t("金 " + m, 308, 12, 15, "#fff", { a: "r", w: 90 }); K.p(V.swords < 1 && !hasW(V, 1) ? "岩の剣が ないと 魔神の 所へ 行けない" : "同じ物は 1つしか 持てない", 66, 33, 244, 26, 12.5, "#ffe8c8"); L.forEach(function (q, i) { var y = 64 + i * 34, D = q[0] === "w" ? W[q[1]] : I[q[1]], has = q[0] === "w" ? hasW(V, q[1]) : hasI(V, q[1]), ok = m >= q[2] && !has, key = q[0] === "w" && q[1] === 1 && !has; K.box(7, y, 306, 31, 6, key ? "#ffe0a0" : "#f8ecd8", key ? "#c82010" : "#7a4a1a", key ? 2.4 : 1.3); K.spr(q[0] + q[1], 24, y + 15.5, 1.4, { c: 1 }); K.t(D[0], 42, y + 2.5, 13.5, "#8a1a0a", { w: 120 }); K.t(D[1], 42, y + 17, 11, "#3a1a0a", { w: 206 }); K.t("" + q[2], 307, y + 3, 14, ok ? "#3a1a0a" : "#b0a090", { a: "r" }); K.t(has ? "もう ある" : m < q[2] ? "足りない" : "買える", 307, y + 18, 9.5, ok ? "#1a7a3a" : "#a05a4a", { a: "r", w: 52 }); }); bars(V, 167); }
  function now(V) {
    var b = bossNow(V); if (b >= 0) { boss(V, b); bars(V, 167); return; } if (inMaze(V)) return mazeNow(V);
    if (playing(V) && V.kind === 3) return shop(V); if (inStage(V)) { stage(V); stageSay(V, 136); bars(V, 167); return; }
    if (inWorld(V)) { around(V); DS.hit("hint", 2, 134, 316, 33); guide(V, 136); bars(V, 167); return; }
    title(V); var s = typing(V) ? ["呪文を 入れる", save.pw.length ? "「呪文」に 控えが ある" : "16文字の 呪文"] : V.mode === 0 ? ["STARTで はじまる", "「つづける」は 呪文を 入れる"] : V.mode === 3 ? V.sub === 5 ? ["呪文を 写した！", "「呪文」で いつでも 見られる"] : ["よみがえる？", "「よみがえらない」で 呪文が 出る"] : V.mode === 5 ? ["波動剣を とりかえした！", ""] : V.mode === 2 ? ["やられた…", ""] : V.kind === 4 ? [[3, 11, 12].indexOf(V.shop) >= 0 ? "鬼の ほこら" : "ほこら", V.shop === 11 ? "200 はらって 鬼に 勝つと 鬼面符" : V.shop === 12 ? "何度も 入りなおすと 鬼面符" : V.shop === 3 ? "鬼に 勝つと 鬼面符が もらえる" : "いのちが もどり，話が 聞ける"] : ["よみこみ中", ""]; strip(2, 136, 316, 30, s[0], s[1], "#5a2a6a", V.kind === 4 ? "old" : "fuma"); bars(V, 167);
  }
  function title(V) { var g = DS.g, t = DS.tick, x = 900 + Math.sin(t / 110) * 420; K.box(2, 2, 316, 131, 5, "#0a0a3a", "#c8a04a", 2); g.save(); K.path(g, 4, 4, 312, 127, 3); g.clip(); land("w", GF.world, x, 1080, 624, 254, 4, 4, 0.5); g.fillStyle = "rgba(10,6,30,.25)"; g.fillRect(0, 0, 320, 140); K.spr("b0", 62, 92, 0.9, { c: 1 }); K.spr("b1", 250, 94, 0.9, { c: 1 }); K.spr("fuma", 160, 104, 1.5, { c: 1 }); g.restore(); K.t("月風魔伝", 160, 18, 42, "#fff", { a: "c", o: "#a01810", ow: 8, w: 290, f: "serif" }); }

  // ---- 迷宮の地図 ----
  var MC = { 2: "#c8a04a", 3: "#ff5a4a", 4: "#8ae8ff", 5: "#5af08a", 6: "#ffe23c", 7: "#c84aff", 8: "#ff9ad0" };
  function mzmap(V, k, x0, y0, z, cw, ch, vx, vy) {      // vx, vy＝左上のマス
    var g = DS.g, live = inMaze(V) && V.area === k, t = DS.tick, sh = live && V.mem ? V.mem : null; g.fillStyle = "#1c1428"; g.fillRect(x0, y0, cw * z, ch * z);
    for (var y = Math.floor(vy); y < vy + ch; y++) for (var x = Math.floor(vx); x < vx + cw; x++) { if (x < 0 || y < 0 || x > 30 || y > 23) continue; var c = cell(V, k, x, y); if (c === 1) continue; g.fillStyle = "#d8cdb8"; g.fillRect(x0 + (x - vx) * z, y0 + (y - vy) * z, z + 0.3, z + 0.3); }
    if (live && mroute) { g.strokeStyle = "#2a8a4a"; g.lineWidth = Math.max(2, z * 0.34); g.lineJoin = "round"; g.beginPath(); mroute.forEach(function (p, i) { var X = x0 + (p[0] - vx + 0.5) * z, Y = y0 + (p[1] - vy + 0.5) * z; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.stroke(); }
    GF.mz[k].ob.forEach(function (o) { var c = cell(V, k, o[0], o[1]); if (c !== o[2]) return; var X = x0 + (o[0] - vx + 0.5) * z, Y = y0 + (o[1] - vy + 0.5) * z; if (X < x0 || Y < y0 || X > x0 + cw * z || Y > y0 + ch * z) return; var r = Math.max(2.2, z * 0.34);
      if (o[2] === 2) { var v = cell(V, k, o[0] - 1, o[1]) === 1; g.fillStyle = "#8a4a1a"; if (v) g.fillRect(X - z / 2, Y - z * 0.14, z, z * 0.28); else g.fillRect(X - z * 0.14, Y - z / 2, z * 0.28, z); return; } if (o[2] === 3) { var big = o[4] >= 240; g.beginPath(); g.arc(X, Y, r * (big ? 1.25 : 0.8), 0, 7); g.fillStyle = big ? "#c81010" : MC[3]; g.fill(); if (big && z > 8) K.t(sign("強"), X, Y - r, r * 1.8, "#fff", { a: "c" }); return; }
      r *= 1.35; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fillStyle = o[2] === 7 ? (t >> 2 & 1 ? "#c84aff" : "#7a1a9a") : MC[o[2]]; g.fill(); g.strokeStyle = "#1a0a1a"; g.lineWidth = 1; g.stroke(); if (z > 5.5) K.t(sign({ 4: "霊", 5: "出", 6: "宝", 7: "魔", 8: "福" }[o[2]]), X, Y - r * 0.82, r * 1.5, o[2] === 7 ? "#fff" : "#1a0a1a", { a: "c" }); });
    if (live) { var X = x0 + (V.mx - vx + 0.5) * z, Y = y0 + (V.my - vy + 0.5) * z, a = (V.md - 1) * Math.PI / 2; K.arrow(g, X, Y, a, Math.max(6, z * 0.72), "#8a0a0a"); K.arrow(g, X, Y, a, Math.max(4.5, z * 0.56), t >> 1 & 1 ? "#ff4a2a" : "#ffb03a"); }
  }
  var TO = [[7, "魔神"], [5, "出口"], [6, "宝"], [8, "福の神"], [4, "亡霊"]];
  function mazeNow(V) {
    var g = DS.g, k = V.area, z = 13.5, cw = 15, ch = 15.6, vx = Math.max(-0.5, Math.min(31.5 - cw, V.mx + 0.5 - cw / 2)), vy = Math.max(-0.5, Math.min(24.5 - ch, V.my + 0.5 - ch / 2)), u = turn(V), G = mgoal === null ? 7 : mgoal; K.box(1, 1, 207, 211.5, 5, "#1c1428", "#c8a04a", 2); g.save(); g.beginPath(); g.rect(3, 3, cw * z, 208); g.clip(); mzmap(V, k, 3, 3, z, cw, ch, vx, vy); g.restore();
    // 方位
    var cx = 263, cy = 36; K.box(211, 1, 107, 70, 7, "#f4e8cc", "#7a3a1a", 1.8); g.beginPath(); g.arc(cx - 22, cy, 28, 0, 7); g.fillStyle = "#3a1a2a"; g.fill(); DIR.forEach(function (d, i) { var a = (i - 1) * Math.PI / 2; K.t(d, cx - 22 + Math.cos(a) * 20, cy + Math.sin(a) * 20 - 5.5, 10.5, i === V.md ? "#ffe23c" : "#b8a8a0", { a: "c" }); }); K.arrow(g, cx - 22, cy, (V.md - 1) * Math.PI / 2, 10, "#ff4a2a"); K.t("いま", 293, 12, 11, "#7a3a1a", { a: "c", w: 44 }); K.t(DS.tr(DIR[V.md]), 293, 25, 24, "#a01810", { a: "c", w: 44 }); K.t("むき", 293, 51, 11, "#7a3a1a", { a: "c", w: 44 });
    // つぎの一手
    K.box(211, 74, 107, 62, 7, "#1a5a3a", "#ffe8b0", 1.8); if (u) { K.arrow(g, 231, 98, (u.r - 1) * Math.PI / 2, 15, "#0a2a1a"); K.arrow(g, 231, 98, (u.r - 1) * Math.PI / 2, 12.5, "#ffe23c"); K.t(["まっすぐ", "右を むく", "うしろを むく", "左を むく"][u.r], 251, 82, 14, "#fff", { w: 63 }); K.t("そこから " + u.n + "歩", 251, 100, 11, "#d8ffe0", { w: 63 }); K.p(u.r === 0 && u.door ? "とびらは Bで ひらく" : u.foe === 2 ? "強い敵！ 赤玉なら 1回" : u.foe ? "敵が いる．身がまえて" : "あと " + (mroute.length - 1) + "歩", 217, 116, 96, 18, 11.5, "#ffe8b0", { a: "c", v: "m" }); } else K.p("もう 無い．ほかを 選ぼう", 217, 80, 95, 50, 13, "#fff", { a: "c", v: "m" });
    TO.forEach(function (q, i) { var x = 211 + i % 3 * 36, y = 139 + (i / 3 | 0) * 23, on = G === q[0]; K.box(x, y, 34.5, 21, 5, on ? "#ffe23c" : "#3a2a4a", on ? "#c82010" : "#c8b8d8", on ? 2 : 1); K.t(q[1], x + 17, y + 4.5, 11, on ? "#3a0a0a" : "#fff", { a: "c", w: 31 }); DS.hit("mg:" + q[0], x - 1, y - 1, 36, 23); });
    K.box(211, 186, 107, 26.5, 6, "#1a1010", "#c8a04a", 1.2); K.t("いのち", 216, 188.5, 9.5, "#fff", { w: 30 }); K.bar(249, 189.5, 64, 8, V.hp / 64, V.hp <= 16 ? "#ffe23c" : "#e04028", "#4a3030"); K.t("金 " + money(V), 216, 200, 10, "#ffe23c", { w: 50 }); K.spr("doll", 275, 205.5, 0.9, { c: 1 }); K.t("" + V.lives, 281, 199.5, 11, "#fff"); K.spr("fu", 296, 205.5, 0.9, { c: 1 }); K.t("" + V.fu, 302, 199.5, 11, "#fff");
  }
  function mazes(V) {
    var k = mz >= 0 ? mz : inMaze(V) ? V.area : Math.min(2, V.mode === 1 ? V.swords : 0), B = BOSS[k], z = 6.72, i; for (i = 0; i < 3; i++) { var x = 2 + i * 106, on = i === k; K.box(x, 2, 104, 24, 6, on ? "#ffe0a0" : "#4a2a3a", on ? "#c82010" : "#c8a04a", on ? 2.6 : 1.2); K.t(ISLE[i + 1], x + 52, 6.5, 14, on ? "#5a0a0a" : "#fff", { a: "c", w: 96 }); DS.hit("mz:" + i, x - 1, 0, 106, 28); }
    K.box(1, 29, 212, 166, 4, "#1c1428", "#c8a04a", 1.6); mzmap(V, k, 3, 31, z, 31, 24, 0, 0); var L = [["", 7, "魔神"], ["", 5, "出口"], ["", 6, "宝"], ["", 8, "福の神"], ["", 4, "亡霊"]], g = DS.g; L.forEach(function (q, i) { var x = 10 + i * 42; g.beginPath(); g.arc(x, 204, 5, 0, 7); g.fillStyle = MC[q[1]]; g.fill(); K.t(q[2], x + 7, 198.5, 10, "#e8e0f0", { w: 31 }); });
    K.box(216, 29, 102, 184, 6, "#2a0a1a", "#ffd84a", 1.6); var a = ART[B.a]; K.box(220, 33, 94, 62, 4, "#0a0610"); K.spr(B.a, 267, 64, Math.min(1.5, 88 / a[2], 58 / a[3]), { c: 1 }); K.t(B.n, 267, 98, 14, "#ffd84a", { a: "c", w: 94 }); var b = best(V), p = V.mode === 1 ? power(V, b) : 10; K.t(DS.tr(W[V.mode === 1 ? b : 0][0]) + DS.tr("で ") + Math.ceil(B.hp / p) + DS.tr("発"), 267, 115, 12, "#ffb8a0", { a: "c", w: 94 }); K.p(hint > 3 ? B.u : B.t, 221, 131, 93, 54, 11, "#fff", { lh: 1.16 }); K.btn("tip", 221, 190, 92, 18, hint > 3 ? "もどす" : "倒し方の ヒント", "#2a5a8a", "#fff", 11);
  }

  // ---- せかい ----
  function world(V) {
    var g = DS.g, z = 0.0985, x0 = 256, y0 = 236, X = function (v) { return 3 + (v - x0) * z; }, Y = function (v) { return 3 + (v - y0) * z; }, t = DS.tick, q = next(V); K.box(1, 1, 206, 211.5, 4, "#0a0a5a", "#c8a04a", 1.8); g.save(); g.beginPath(); g.rect(2.5, 2.5, 203, 208.5); g.clip(); land("w", GF.world, x0, y0, 2070, 2130, 3, 3, z); path(X, Y, 2.3);
    EV.forEach(function (e, i) { var u = X(e[0] * 16 + 8), v = Y(e[1] * 16 + 8); if (e[2] === 0) { if (need(e)) { torii(u, v, 4.6, "#e86aff"); K.t("" + need(e), u + 4, v - 8, 9, "#fff", { o: "#3a0a4a", ow: 2.4 }); } return; } if (!MK[e[2]]) return; mark(e, u, v, i === pick ? 6 : 4.6); if (i === goal) { g.strokeStyle = t >> 2 & 1 ? "#ffe23c" : "#ff4a2a"; g.lineWidth = 2; g.beginPath(); g.arc(u, v, 8.5, 0, 7); g.stroke(); } DS.hit("ev:" + i, u - 9, v - 9, 18, 18); });
    var o = inWorld(V) ? pos(V) : playing(V) ? lastW : null; if (o) { var u = X(o.x * 16 + 8), v = Y(o.y * 16 + 8); K.spr("hero", u, v - 2, 0.55, { c: 1 }); g.strokeStyle = t >> 1 & 1 ? "#ffe23c" : "#ff4a2a"; g.lineWidth = 2; g.beginPath(); g.arc(u, v, 8, 0, 7); g.stroke(); } g.restore();
    [[0, 78, 92], [1, 158, 178], [2, 4, 133], [3, 62, 8]].forEach(function (s) { K.t(ISLE[s[0]], s[1], s[2], 9.5, "#fff", { o: "rgba(10,10,60,.85)", ow: 2.5, w: 46 }); });
    var R = 210, e = pick !== null ? EV[pick] : null;
    if (e) { K.box(R, 1, 108, 142, 7, "#f8ecd8", "#7a3a1a", 1.8); K.t(nameOf(e), R + 8, 6, 15, "#a01810", { w: 76 }); K.t(place(e), R + 8, 24, 10.5, "#7a4a2a", { w: 92 }); K.btn("back", R + 86, 4, 19, 18, "×", "#7a5a4a", "#fff", 12); if (e[2] === 3) SHOP[e[4]].forEach(function (s, i) { var y = 41 + i * 33, D = s[0] === "w" ? W[s[1]] : I[s[1]]; K.spr(s[0] + s[1], R + 15, y + 12, 1.1, { c: 1 }); K.t(D[0], R + 27, y, 11.5, "#3a1a0a", { w: 77 }); K.t("" + s[2], R + 27, y + 14, 12, "#a0500a", { w: 50 }); }); else K.p(e[2] === 4 ? e[4] === 3 ? "鬼に 勝つと 1まい目の 鬼面符" : e[4] === 11 ? "金 200 と 鬼との 勝負で 2まい目の 鬼面符" : e[4] === 12 ? "何度も 入りなおすと 3まい目の 鬼面符" : "いのちが もどる． 話が 聞ける" : e[2] === 1 ? "奥の 三途の川に 魔神が いる．岩の剣を わすれずに" : "波動剣 3本で 入れる．さいごの 戦い", R + 8, 42, 93, 98, 12.5, "#3a1a0a", { lh: 1.28 }); K.btn("goto", R, 147, 108, 24, goal === pick ? "道を けす" : "ここへ 行く", goal === pick ? "#8a3a2a" : "#1a6a3a", "#fff", 13); }
    else { K.box(R, 1, 108, 142, 7, "#1a1430", "#c8a04a", 1.8); K.t("つぎは どこ？", R + 54, 6, 14, "#ffe23c", { a: "c", w: 100 }); K.spr(q.a, R + 54, 38, Math.min(1.5, 30 / ART[q.a][3], 40 / ART[q.a][2]), { c: 1 }); if (hint && hint < 4) { K.t("ヒント " + hint + "／3", R + 54, 57, 10.5, "#8ae8ff", { a: "c", w: 96 }); K.p(q.h[hint - 1], R + 7, 72, 95, 68, 12.5, "#fff", { lh: 1.24 }); } else K.p("地図の 印を さわると そこまでの 道が 出る", R + 7, 62, 95, 74, 12.5, "#d8d0f0", { lh: 1.28 }); K.btn("hint", R, 147, 108, 24, hint === 3 ? "ここへ 行く" : hint ? "つぎの ヒント" : "ヒントを 見る", hint === 3 ? "#1a6a3a" : "#2a5a8a", "#fff", 13); }
    K.box(R, 175, 108, 37, 6, "#1a1010", "#c8a04a", 1.2); if (goal !== null && route) { K.t(route.none ? "まだ 行けない" : DS.tr(nameOf(EV[goal])) + DS.tr("まで"), R + 7, 178, 12, "#ffe23c", { w: 95 }); K.t(route.none ? "鬼面符の 数を 見て" : "鳥居・階段 " + route.legs.length + "つ", R + 7, 194, 11.5, "#fff", { w: 95 }); } else { K.t("紫の 数字＝門番の", R + 7, 178, 10.5, "#e8c8ff", { w: 95 }); K.t("鬼に 見せる 鬼面符", R + 7, 193, 10.5, "#e8c8ff", { w: 95 }); }
  }
  // ---- どうぐ ----
  function goods(V) {
    var on = playing(V), b = best(V); K.t("攻　Bで 投げる・使う武器", 6, 3, 12, "#ffe23c", { w: 200 }); K.t("強さ", 198, 4, 10, "#ffb8a0", { a: "r" }); W.forEach(function (w, i) { var y = 18 + i * 24.2, has = !on || hasW(V, i), p = on || w[2] >= 0 ? power(V, i) : 5; K.box(2, y, 200, 22.6, 5, has ? "#f8ecd8" : "#5a4a50", on && i === b ? "#c82010" : "#7a3a1a", on && i === b ? 2.4 : 1); if (ART["w" + i]) K.spr("w" + i, 14, y + 11.3, 1, { c: 1, al: has ? 1 : 0.4 }); else K.spr("fuma", 14, y + 11.3, 0.6, { c: 1 }); K.t(w[0], 26, y + 1.5, 11.5, has ? "#8a1a0a" : "#e8dce0", { w: 66 }); K.t(w[1], 26, y + 13, 8.8, has ? "#3a1a0a" : "#d0c4c8", { w: 146 }); if (w[2]) { K.bar(96, y + 3.5, 74, 7, p / 64, has ? "#e04028" : "#8a7a80", "rgba(60,20,20,.25)"); K.t("" + p, 197, y + 5, 13, has ? "#3a1a0a" : "#c8b8c0", { a: "r" }); } });
    K.t("防　Aで 使う道具", 208, 3, 12, "#8ae8ff", { w: 108 }); I.forEach(function (w, i) { var y = 18 + i * 27.7, has = !on || hasI(V, i); K.box(205, y, 113, 26, 5, has ? "#e4ecf8" : "#4a4a5a", "#2a3a6a", 1); K.spr("i" + i, 217, y + 13, 1, { c: 1, al: has ? 1 : 0.4 }); K.t(w[0], 229, y + 1.5, 11, has ? "#1a2a6a" : "#dcdcf0", { w: 86 }); K.p(w[1], 229, y + 13.5, 87, 12, 8.2, has ? "#1a1a3a" : "#c8c8dc", {}); });
  }
  // ---- 呪文 ----
  function pass(V) {
    var P = save.pw; if (slot >= P.length) slot = 0; K.box(2, 2, 316, 96, 8, "#0a0814", "#c8a04a", 3); if (!P.length) { K.spr("old", 50, 60, 0.9, { c: 1 }); K.p("まだ 控えが ない． やられて「よみがえらない」を 選ぶと 出る 呪文を， ここに 自動で 写しておく", 98, 14, 212, 76, 14, "#fff", { lh: 1.35 }); K.p("呪文では 金が 半分に なる．買い物を してから 休もう", 10, 112, 300, 40, 13.5, "#ffe8b0", {}); return; }
    var q = P[slot], i; for (i = 0; i < 16; i++) { var x = 20 + i % 8 * 35.5, y = 10 + (i >> 3) * 42; K.box(x, y, 32, 38, 4, "#f8ecd8", "#7a3a1a", 1.4); K.t(q.t[i], x + 16, y + 5, 26, "#3a0a0a", { a: "c" }); }
    P.forEach(function (p, i) { var x = 2 + i % 2 * 159.5, y = 103 + (i >> 1) * 36.5, on = i === slot; K.box(x, y, 156.5, 34, 6, on ? "#ffe0a0" : "#2a1a3a", on ? "#c82010" : "#8a6a9a", on ? 2.4 : 1.2); K.t(p.t.slice(0, 4) + "…", x + 8, y + 4, 12.5, on ? "#5a0a0a" : "#fff", { w: 62 }); for (var j = 0; j < 3; j++) K.spr("w6", x + 84 + j * 16, y + 11, 0.8, { c: 1, al: p.s > j ? 1 : 0.2 }); K.spr("fu", x + 136, y + 11, 1.1, { c: 1 }); K.t("" + p.f, x + 143, y + 4.5, 12, on ? "#3a0a0a" : "#fff"); K.t("けん " + p.k, x + 8, y + 19, 10.5, on ? "#7a3a1a" : "#c8b8d8", { w: 60 }); K.t("金 " + p.m, x + 84, y + 19, 10.5, on ? "#7a3a1a" : "#ffe23c", { w: 66 }); DS.hit("slot:" + i, x, y, 158, 35); });
  }
  function sky() { K.draw(K.cache("sky", 320, 240, function (g) { var q = g.createLinearGradient(0, 0, 0, 240), i; q.addColorStop(0, "#1a0a2a"); q.addColorStop(0.6, "#5a1a2a"); q.addColorStop(1, "#b0501a"); g.fillStyle = q; g.fillRect(0, 0, 320, 240); g.fillStyle = "rgba(255,90,40,.35)"; g.beginPath(); g.arc(250, 150, 44, 0, 7); g.fill(); g.fillStyle = "rgba(10,4,10,.55)"; g.beginPath(); g.moveTo(0, 240); for (i = 0; i <= 320; i += 8) g.lineTo(i, 196 - Math.abs(Math.sin(i / 37)) * 30 - Math.sin(i / 11) * 4); g.lineTo(320, 240); g.fill(); }), 0, 0); }
  DS.dbg = function () { var V = DS.V; return { goal: goal, legs: route && route.legs.length, none: route && route.none, len: route && route.p.length, path: route && route.p, pw: save.pw, turn: turn(V), m: mroute && mroute.length, boss: bossNow(V), pos: inWorld(V) ? pos(V) : 0, next: next(V).g, hit: hitP, kind: V.kind }; };
  DS.start({
    assets: { art: "assets/art.png", tiles: "assets/tiles.png" }, update: update,
    init: function (V) { ["mode", "sub", "kind", "area", "de", "sxl", "sxh", "syl", "syh", "x", "y", "face", "cl", "ch", "mx", "my", "md", "ml", "mh", "swords", "fu", "fub", "bl", "bh", "pow", "obj", "shop", "side", "t0", "t1", "t2"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); if (!("hp" in V)) V.hp = 64; if (!("ken" in V)) V.ken = 5; if (!("wb" in V)) V.wb = 1; if (!("ib" in V)) V.ib = 1; if (!("ws" in V)) V.ws = 7; if (!("its" in V)) V.its = 7; if (!("lives" in V)) V.lives = 3; },
    draw: function (g, V) { K.begin(); sky(); [now, world, mazes, goods, pass][tab](V); K.tabs(TABS, tab, { bg: "#1a0a10", on: "#ffe0a0", onT: "#8a1010", off: "#6a2a1a", offT: "#fff", line: "#ffe8b0" }); },
    tap: function (id) {
      if (!id) return; var V = DS.V, k = id.split(":"), v = +k[1]; if (k[0] === "tab") { tab = v; auto = false; pick = null; mz = -1; if (hint > 3) hint = 0; } else if (id === "hint") { if (tab === 0 && goal !== null) { goal = null; route = null; hint = 0; rkey = ""; return; } if (hint >= 3) { goal = next(V).g; rkey = ""; hint = 0; plan(V); } else hint++; } else if (k[0] === "ev") pick = v; else if (id === "back") pick = null; else if (id === "goto") { goal = goal === pick ? null : pick; rkey = ""; route = null; plan(V); } else if (k[0] === "mz") { mz = v; if (hint > 3) hint = 0; } else if (id === "tip") hint = hint > 3 ? 0 : 4; else if (k[0] === "mg") { mgoal = v; mkey = ""; mplan(V); } else if (k[0] === "slot") slot = v;
    }
  });
})();
