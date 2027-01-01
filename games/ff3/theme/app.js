/* ファイナルファンタジーIII 2画面目 ―― 光の戦士の手帳
 *  ちず … 世界の地図（入口の名前，いまの場所，次の目当て）／町・洞窟の全体図（宝箱，出口と行き先，いまの場所）   たたかい … 始まると自動で出る．敵のHPと弱点
 *  ジョブ … 4人の熟練度と次までの量，ジョブ 22 種のひとこと，かえるのに要るキャパシティ   しるべ … 次の目当てを3段階で
 * 書き込みはしない．番地と表は games/ff3/NOTES.md．名前と世界の地図は手元の ROM から build.py が作る（window.F3）．町・洞窟の地図は，メモリと画面の絵からその場で組み立てる
 */
(function () {
  "use strict";
  var TABS = [["ちず", "j9"], ["たたかい", "j7"], ["ジョブ", "j18"], ["しるべ", "j16"]], tab = +(DS.q.get("tab") || 0), auto = -1;
  var EL = [["聖", "#f8e878", "#5a4a10"], ["地", "#b87a3a", "#fff"], ["風", "#5ac878", "#0a3a1a"], ["炎", "#f0502a", "#fff"], ["氷", "#6ac8f8", "#0a3a5a"], ["雷", "#f8c81a", "#5a3a00"], ["闇", "#5a3a7a", "#fff"], ["回復", "#f8a8c8", "#6a1a3a"]];
  var JOB = ["装備が そろうと 化ける．はじめの 姿", "序盤の 前衛．剣と 盾で まもる", "素手で 強い．レベルが 上がるほど", "回復の かなめ．序盤は 必ず 1人", "攻撃の 魔法．弱点を つこう", "剣と 両方の 魔法．中盤まで 便利", "弓矢と 低い 白魔法．後ろから", "かばう 盾．聖なる 剣が 使える", "ぬすむ・鍵あけ．すばやい", "しらべる で HPと 弱点．本で なぐる", "地形の 力．お金も MPも いらない", "ジャンプ．飛ぶ敵に 強い", "おの・ハンマー．打たれ強い", "ためて うつ．素手の 大技", "闇の剣．分裂する 敵に 効く", "召喚 入門．白黒 どちらかが 出る", "歌と たて琴．守りを 助ける", "黒魔法の 上位．終盤の 火力", "白魔法の 上位．終盤の 回復", "召喚の 力を 全部 引き出す", "白も 黒も 全部．最強の 魔法使い", "どの 武器も 装備できる 最強の 前衛"];
  // ジョブがふえる時（$6021 のビット．-1＝はじめから）
  var WHEN = [-1, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 4, 4], GOT = ["風", "火", "水", "土", "禁断の地"];
  // 次の目当て：[話の印, 世界, 場所の番号, くわしい手がかり]．後ろの印が立っていれば，前のものは済んだとみなす
  var GOAL = [[0x08, 0, 0x6F, "北の 洞窟の いちばん奥へ．光る 石に 近づこう"], [0x12, 0, 0x67, "カズスの 村と サスーン城で 話を 聞く．お姫様と 洞窟へ．とどめは 姫の 指輪"], [0x13, 0, 0x0A, "のろいの とけた 村で，じいさんが 乗り物を なおしてくれる"], [0x02, 0, 0x9C, "カナーンの 町で うわさを 聞いて 北の 山へ．頂上では むりに 戦わず 逃げ道を さがす"], [0x18, 0, 0x60, "トーザスは こびとの 町．ぬけ道の 先の 海の 男たちに 会い，こびとに なって 神殿へ"], [0x09, 0, 0x6B, "オーエンの 塔を のぼったあと，ドワーフの 角を とりかえして 炎の 洞窟へ．氷の 魔法が 効く"], [0x19, 0, 0xAD, "アーガスの 兵が いない わけを 調べる．動く 城の 主は 弱点を 変える ので 学者が 便利"], [0x04, 0, 0x4E, "王に 会って 歯車を もらい，カナーンの シドへ．船が 空を とぶ"], [0x0A, 2, 0x143, "大陸の はしから 外へ．難破船の 少女を 助け，水の 神殿で かけらを もらって 洞窟へ"], [0x2A, 3, 0x100, "目を さました 町の 下水道へ．4人の じいさんを 助けた 先で くつを もらう"], [0x41, 3, 0x15B, "くつで 沼を わたる．金色の 館の 主が くさりの 鍵を 持つ"], [0x2B, 3, 0x116, "4つに 分かれた 町で 少年を 助け，いっしょに 城へ．夜の 敵には 竜騎士の ジャンプ"], [0x07, 3, 0x139, "館の 魔法使いに 会い，こびとの 洞窟へ．船が 海に もぐれるように なる"], [0x49, 4, 0x17A, "海の 底の 神殿で，ふしぎな 楽器を 取る．鍵あけの できる シーフが いると よい"], [0x44, 3, 0x13E, "楽器で 眠る人を 起こし，遺跡の 奥で 大きな 船に 乗る"], [0x0B, 3, 0x189, "山を とびこえる 船で 行く．分裂する 敵には 闇の剣．奥に 土の クリスタル"], [0x37, 3, 0x139, "館の 奥の 洞窟で 2人が 待つ．つらい 戦いの あと 鍵を もらう"], [0x46, 3, 0x1BB, "迷宮を ぬけて 塔の 頂上へ．横道の 禁断の地には，強い 武器と 新しい ジョブ"], [999, 3, 0x1BB, "闇の 世界で，4つの 黒い クリスタルの 番人を 先に たおす．それから 最後の 相手へ"]];
  var save = DS.load("ff3_ds", null) || {}; if (!save.hint) save = { hint: {}, box: 1, peek: 0 };
  var live = null, want = 0, cv = null, key = "", zoom = 0, lastTitle = "", seen = false, jobSel = -1, who = 0, pos = null, tickR = 0, wsel = -1;
  function persist() { DS.save("ff3_ds", save); }
  function sw(V, n) { return V.sw && V.sw[n >> 3] >> (n & 7) & 1; }
  function battle(V) { return V.nmi === 0x57; }
  function field(V) { return V.nmi === 0x2A && V.win === 0 && V.irq !== 0x30 && !!(V.kind | V.nx | V.ny | V.wx | V.wy | V.map); }      // すべて 0 は，電源を入れた直後（名前を決める前）
  function playing(V) { return seen && V.p1 && (V.p1[14] | V.p1[15] << 8) > 0; }      // 最大 HP．レベルは「−1」の値なので，はじめは 0
  function inTown(V) { return V.kind & 1; }
  function str(a) { var s = ""; for (var i = 0; i < a.length; i++) { if (a[i] < 0x20) continue; s += F3.text[a[i]] || ""; } return s.replace(/　+$/, ""); }
  function hero(V, i) { var a = V.p1, b = V.p2, o = i * 64; if (!a) return null; return { name: str(a.slice(o + 6, o + 12)), job: a[o] & 31, lv: a[o + 1] + 1, st: a[o + 2], hp: a[o + 12] | a[o + 13] << 8, mx: a[o + 14] | a[o + 15] << 8, jl: a[o + 16], jx: a[o + 17], levels: b ? b.slice(o + 16, o + 60) : [] }; }
  function item(i) { return en() && window.F3_EN && F3_EN.item[i] || F3.item[i] || ""; }
  function en() { return DS.lang === "en"; }
  function title(m) { var s = (F3.map[m] || "").replace(/　/g, ""); if (!s) return ""; return en() && window.F3_EN ? F3_EN.place[F3.mapid[m]] || "?" : s; }
  function mname(i) { return en() && window.F3_EN && F3_EN.mon[i] || F3.mon[i] || "？"; }
  function goal(V) { for (var i = GOAL.length - 2; i >= 0; i--) if (sw(V, GOAL[i][0])) return i + 1; return 0; }
  function mapNo(V) { return V.map + (V.world >= 1 ? 256 : 0); }

  // ---- 町・洞窟の全体図：メモリのマス（$7400）と組み立て表，画面の絵から作る ----
  function fetch(V) {
    if (!DS.ext || want) return; want = 1; var o = { no: mapNo(V) }, n = 5, done = function () { if (--n) return; want = 0; var W = DS.V; if (field(W) && inTown(W) && mapNo(W) === o.no) build(o); };
    DS.read(0x7200, 0x100, function (b) { o.br = b; done(); }); DS.read(0x7400, 0x400, function (b) { o.t = b; done(); }); DS.read(0x7C00, 0x300, function (b) { o.q = b; done(); }); DS.read(0x0400, 0x340, function (b) { o.p = b; done(); }); DS.read(0x10000, 0x1000, function (b) { o.g = b; DS.read(0x13F00, 16, function (c) { o.c = c; done(); }); });
  }
  var NES = ["666666", "002a88", "1412a7", "3b00a4", "5c007e", "6e0040", "670600", "561d00", "333500", "0b4800", "005200", "004f08", "00404d", "000000", "000000", "000000", "adadad", "155fd9", "4240ff", "7527fe", "a01acc", "b71e7b", "b53120", "994e00", "6b6d00", "388700", "0c9300", "008f32", "007c8d", "000000", "000000", "000000", "fffeff", "64b0ff", "9290ff", "c676ff", "f36aff", "fe6ecc", "fe8170", "ea9e22", "bcbe00", "88d800", "5ce430", "45e082", "48cdde", "4f4f4f", "000000", "000000", "fffeff", "c0dfff", "d3d2ff", "e8c8ff", "fbc2ff", "fec4ea", "feccc5", "f7d8a5", "e4e594", "cfef96", "bdf4ab", "b3f3cc", "b5ebf2", "b8b8b8", "000000", "000000"].map(function (h) { var v = parseInt(h, 16); return [v >> 16, v >> 8 & 255, v & 255]; });
  function build(o) {
    if (!o.br || !o.t || !o.q || !o.p || !o.g || !o.c) return; var h = 0, i, x, y; for (i = 0; i < 1024; i++) h = (h * 31 + o.t[i]) | 0; for (i = 0; i < 16; i++) h = (h * 31 + o.c[i]) | 0; var k = o.no + ":" + h; if (k === key && live) return; key = k;
    cv = document.createElement("canvas"); cv.width = cv.height = 512; var g = cv.getContext("2d"), im = g.createImageData(512, 512), d = im.data, cnt = {}, com = 0;
    for (i = 0; i < 1024; i++) { var t = o.t[i]; cnt[t] = (cnt[t] || 0) + 1; var pl = o.p[0x200 + t] & 3, Q = [o.q[t], o.q[256 + t], o.q[512 + t], o.br[t]], bx = (i & 31) * 16, by = (i >> 5) * 16; for (var q = 0; q < 4; q++) for (y = 0; y < 8; y++) { var a = o.g[Q[q] * 16 + y], b = o.g[Q[q] * 16 + 8 + y]; for (x = 0; x < 8; x++) { var v = a >> (7 - x) & 1 | (b >> (7 - x) & 1) << 1, c = NES[o.c[v ? pl * 4 + v : 0] & 63], n = ((by + (q >> 1) * 8 + y) * 512 + bx + (q & 1) * 8 + x) * 4; d[n] = c[0]; d[n + 1] = c[1]; d[n + 2] = c[2]; d[n + 3] = 255; } } }
    g.putImageData(im, 0, 0); for (i in cnt) if (cnt[i] > (cnt[com] || 0)) com = +i;
    // 使われている範囲（いちばん多いマス＝外の壁 をのぞく）
    var X0 = 31, X1 = 0, Y0 = 31, Y1 = 0, B = [], E = []; for (i = 0; i < 1024; i++) { t = o.t[i]; x = i & 31; y = i >> 5; if (t !== com) { X0 = Math.min(X0, x); X1 = Math.max(X1, x); Y0 = Math.min(Y0, y); Y1 = Math.max(Y1, y); } if (t >= 0x80 && o.p[t] & 0x80) { var ty = o.p[0x100 + t] >> 4, id = o.p[0x100 + t] & 15; if (ty === 12 || ty === 13) B.push({ x: x, y: y, no: o.p[0x310 + id], hide: ty === 13 }); else if (ty >= 4 && ty <= 6) E.push({ x: x, y: y, to: o.p[0x300 + id] + (o.no & 256), lock: ty === 6 }); } else if (t >= 0x64 && t < 0x70 && o.p[t] & 0x80) E.push({ x: x, y: y, out: o.p[0x100 + t] >> 4 === 1 }); }
    if (X1 < X0) { X0 = Y0 = 0; X1 = Y1 = 31; } o.box = [Math.max(0, X0 - 1), Math.max(0, Y0 - 1), Math.min(31, X1 + 1), Math.min(31, Y1 + 1)]; o.chest = B; o.exit = E.filter(function (e, j) { return !E.some(function (f, q) { return q < j && f.to === e.to && f.out === e.out && Math.abs(f.x - e.x) + Math.abs(f.y - e.y) < 4; }); }); live = { no: o.no, box: o.box, chest: o.chest, exit: o.exit };
  }
  function opened(V, no) { var w = V.world ? 32 : 0; return !(V.tsw && V.tsw[(no >> 3) + w] >> (no & 7) & 1); }      // 立っている＝まだある
  function inside(V, c) { return !c.hide && V.gilbox && V.gilbox[0] ? "お金" : item(F3.tre[V.world ? 1 : 0][c.no]); }

  function update(V) {
    if (V.nmi === 0x2A && V.win && V.irq === 0x30) { seen = false; live = null; key = ""; }
    if (field(V)) { seen = true; tickR++; if (inTown(V)) { var T = title(mapNo(V)); if (T) lastTitle = T; if (!live || live.no !== mapNo(V)) { if (live && live.no !== mapNo(V)) { live = null; key = ""; } if (tickR % 2 === 0) fetch(V); } else if (tickR % 10 === 0) fetch(V); pos = { x: V.nx + 7 & 63, y: V.ny + 7 & 63 }; } else { live = null; key = ""; lastTitle = ""; pos = { x: V.wx + 7 & 255, y: V.wy + 7 & 255 }; } }
    if (battle(V)) { if (auto < 0 && seen) { auto = tab; tab = 1; } } else if (auto >= 0) { if (tab === 1) tab = auto; auto = -1; }
  }
  // ---- 絵の部品 ----
  function win(x, y, w, h, hot) { K.box(x, y, w, h, 7, "#1a2a9a", hot ? "#ffd84a" : "#fff", hot ? 2.6 : 2); }
  function bg() { K.draw(K.cache("bg", 320, 240, function (g) { var q = g.createLinearGradient(0, 0, 0, 240), i; q.addColorStop(0, "#2a5ad8"); q.addColorStop(0.55, "#5aa8f0"); q.addColorStop(1, "#a8e0f8"); g.fillStyle = q; g.fillRect(0, 0, 320, 240); [[34, 34, 20], [286, 50, 26], [160, 210, 30], [60, 180, 16], [250, 168, 18]].forEach(function (c) { g.fillStyle = "rgba(255,255,255,.16)"; g.beginPath(); g.moveTo(c[0], c[1] - c[2] * 1.5); g.lineTo(c[0] + c[2] * 0.6, c[1]); g.lineTo(c[0], c[1] + c[2] * 1.5); g.lineTo(c[0] - c[2] * 0.6, c[1]); g.closePath(); g.fill(); g.fillStyle = "rgba(255,255,255,.2)"; g.beginPath(); g.moveTo(c[0], c[1] - c[2] * 1.5); g.lineTo(c[0] - c[2] * 0.6, c[1]); g.lineTo(c[0], c[1]); g.fill(); }); }), 0, 0); }
  function ring(x, y, r, col) { var g = DS.g; g.strokeStyle = "#fff"; g.lineWidth = 3.6; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); }
  function me(x, y, V) { var h = hero(V, 0); ring(x, y, 9 + (DS.tick >> 1 & 3), "#e0281a"); K.spr("j" + (h ? h.job : 0), x - 8, y - 9, 1); }
  function tag(s, x, y, hot, lo, hi) { var w = Math.min(96, K.tw(s, 10) + 7); x = Math.max(lo + w / 2 + 1, Math.min(hi - w / 2 - 1, x)); K.box(x - w / 2, y, w, 13.5, 4, hot ? "#e0281a" : "rgba(20,30,110,.88)", hot ? "#ffe23c" : "#fff", 1); K.t(s, x, y + 1.3, 10, "#fff", { a: "c", w: w - 5 }); return [x - w / 2, y, w, 13.5]; }

  // ---- ちず ----
  function worldView(V) {
    var g = DS.g, w = V.world === 1 ? 0 : V.world, im = DS.img["w" + w], zs = w === 0 ? 4 : 3, n = w === 0 ? 128 : 256, W = 314, H = 158, z = zoom === 1 ? 6 : zoom === 2 ? H / n : 2.47, vw = W / z, vh = H / z, x = Math.max(0, Math.min(n - vw, pos.x + 0.5 - vw / 2)), y = Math.max(0, Math.min(n - vh, pos.y + 0.5 - vh / 2));
    if (vw > n) x = (n - vw) / 2; if (vh > n) y = (n - vh) / 2; var X = function (v) { return 3 + (v + 0.5 - x) * z; }, Y = function (v) { return 30 + (v + 0.5 - y) * z; }, i = goal(V), G = GOAL[i], lv = save.hint[i] || 0; K.box(1, 28, 318, 162, 5, "#3a5ad8", "#fff", 2); g.save(); K.path(g, 3, 30, W, H, 4); g.clip(); if (im && im.width) { g.imageSmoothingEnabled = z < zs; var x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(n, x + vw), y1 = Math.min(n, y + vh); g.drawImage(im, x0 * zs, y0 * zs, (x1 - x0) * zs, (y1 - y0) * zs, 3 + (x0 - x) * z, 30 + (y0 - y) * z, (x1 - x0) * z, (y1 - y0) * z); }
    var used = [], E = (F3.ent[w] || []).slice().sort(function (a, b) { return (Math.abs(a[0] - pos.x) + Math.abs(a[1] - pos.y)) - (Math.abs(b[0] - pos.x) + Math.abs(b[1] - pos.y)); });
    E.forEach(function (e) { var u = X(e[0]), v = Y(e[1]); if (u < 4 || u > 316 || v < 32 || v > 186) return; var hot = lv > 0 && G[1] === w && e[2] === G[2] && near(G, e); K.box(u - 3, v - 3, 6, 6, 3, hot ? "#ffe23c" : "#fff", "#a01818", 1.3); if (hot) ring(u, v, 8 + (DS.tick >> 2 & 1) * 2, "#e0281a"); var s = title(e[2]); if (!s || zoom === 2 && !hot || /かい$|^\d/.test(F3.map[e[2]])) return; var tw = Math.min(96, K.tw(s, 10) + 7), bx = Math.max(4, Math.min(316 - tw, u - tw / 2)), by = v + 5; if (by > 173) by = v - 19; if (!hot && used.some(function (q) { return bx < q[0] + q[2] + 1 && bx + tw + 1 > q[0] && by < q[1] + 14 && by + 14 > q[1]; })) return; used.push(tag(s, u, by, hot, 3, 317)); });
    me(X(pos.x), Y(pos.y), V); g.restore(); DS.hit("zoom", 3, 30, W, H);
  }
  function near(G, e) { return !(G[2] === 0x100 && e[0] < 120) && !(G[2] === 0x116 && e[0] > 150) && !(G[2] === 0x13E && e[0] > 100) && !(G[2] === 0x189 && e[0] < 180) && !(G[2] === 0x60 && e[1] < 40); }
  function townView(V) {
    var g = DS.g, o = live; K.box(1, 28, 318, 162, 5, "#101a4a", "#fff", 2); if (!o || !cv) { K.t(DS.ext ? "地図を よんでいます" : "自前アプリで 使えます", 160, 100, 16, "#fff", { a: "c" }); return; }
    var b = o.box, bw = (b[2] - b[0] + 1), bh = (b[3] - b[1] + 1), z = Math.min(16, 314 / bw, 158 / bh), x = b[0], y = b[1], out = pos.x > 31 || pos.y > 31; if (zoom === 1) { z = Math.max(z, 13); x = Math.max(b[0], Math.min(b[2] + 1 - 314 / z, pos.x + 0.5 - 157 / z)); y = Math.max(b[1], Math.min(b[3] + 1 - 158 / z, pos.y + 0.5 - 79 / z)); }
    var w = Math.min(bw, 314 / z), h = Math.min(bh, 158 / z), dx = 3 + (314 - w * z) / 2, dy = 30 + (158 - h * z) / 2, X = function (v) { return dx + (v + 0.5 - x) * z; }, Y = function (v) { return dy + (v + 0.5 - y) * z; }; g.save(); K.path(g, 3, 30, 314, 158, 4); g.clip(); g.imageSmoothingEnabled = z < 16; g.drawImage(cv, x * 16, y * 16, w * 16, h * 16, dx, dy, w * z, h * z);
    var used = []; o.exit.forEach(function (e) { var u = X(e.x), v = Y(e.y); if (u < 0 || u > 320) return; K.arrow(g, u, v - z * 0.2, -1.57, 6.5, "#fff"); K.arrow(g, u, v - z * 0.2, -1.57, 5, e.lock ? "#f0b01a" : "#1a8af0"); var s = e.to !== undefined ? title(e.to) : ""; if (!s || used.some(function (q) { return q[3] === s && Math.abs(q[0] - u) < 62 && Math.abs(q[1] - v) < 22; })) return; var ww = Math.min(96, K.tw(s, 10) + 7), yy = [v + 4, v - 21, v + 19].filter(function (q) { return q > 30 && q < 172 && !used.some(function (r) { return Math.abs(r[0] - u) < (r[2] + ww) / 2 + 1 && Math.abs(r[1] - q) < 14; }); })[0]; if (yy === undefined) return; used.push([u, yy, ww, s]); tag(s, u, yy, false, 3, 317); });
    var lab = used; if (save.box) o.chest.forEach(function (c) { if (opened(V, c.no)) return; var u = X(c.x), v = Y(c.y) + Math.sin(DS.tick * 0.3 + c.x) * 1; if (u < 0 || u > 320) return; chest(u, v, c.hide); if (save.peek) { var nm = inside(V, c), ww = Math.min(96, K.tw(nm, 10) + 7), v0 = Y(c.y), ys = [v0 + 6, v0 - 21, v0 + 21, v0 - 36], yy = ys.filter(function (q) { return q > 30 && q < 176 && !lab.some(function (r) { return Math.abs(r[0] - u) < (r[2] + ww) / 2 + 1 && Math.abs(r[1] - q) < 14; }); })[0]; if (yy === undefined) yy = v0 + 6; lab.push([u, yy, ww]); tag(nm, u, yy, false, 3, 317); } });
    if (!out) me(X(pos.x), Y(pos.y), V); g.restore(); DS.hit("zoom", 3, 30, 314, 158);
  }
  function chest(x, y, hide) { var g = DS.g; K.box(x - 6.5, y - 6, 13, 11.5, 2.5, hide ? "#9a5ad8" : "#f0a01a", "#fff", 1.6); g.fillStyle = "#7a3a00"; g.fillRect(x - 5, y - 1, 10, 1.4); g.fillStyle = "#fff3a0"; g.fillRect(x - 1.3, y - 2, 2.6, 3.4); }
  function map(V) {
    if (!playing(V) || !pos) return opening(V); var town = inTown(V), T = town ? title(mapNo(V)) || lastTitle || (mapNo(V) === 0xB5 ? "北の 洞窟の 底" : "この場所") : ["浮遊大陸", "浮遊大陸", "水に しずんだ 世界", "地上の 世界", "海の 底"][V.world] || ""; win(1, 1, 318, 25); K.t(T, 10, 5.5, 15, "#fff", { w: 150 });
    if (town) { var L = live ? live.chest.filter(function (c) { return !opened(V, c.no); }).length : 0; chest(178, 14, false); K.t("のこり " + L, 190, 7, 12.5, L ? "#ffe23c" : "#a8b8f8", { w: 54 }); K.btn("box", 247, 3.5, 34, 20, save.box ? "かくす" : "出す", "#3a5ad8", "#fff", 10.5); K.btn("peek", 284, 3.5, 33, 20, save.peek ? "とじる" : "中身", save.peek ? "#e0a01a" : "#3a5ad8", "#fff", 10.5); townView(V); } else { K.t(["さわると 大きく", "さわると 全体", "さわると もどす"][zoom], 310, 7, 11, "#a8c8ff", { a: "r", w: 130 }); worldView(V); }
    party(V, 192);
  }
  function party(V, y) { for (var i = 0; i < 4; i++) { var h = hero(V, i), x = 1 + i * 79.6, low = h && h.hp < h.mx / 4; if (!h) continue; K.box(x, y, 78.4, 20.5, 5, "#1a2a9a", low ? "#ff6a4a" : "#fff", 1.4); K.spr("j" + h.job, x + 2.5, y + 2, 1); K.t(h.hp + "", x + 47, y + 2.5, 11.5, low ? "#ff8a6a" : "#fff", { a: "r", w: 27 }); K.t("/" + h.mx, x + 48, y + 4, 9.5, "#a8c8ff", { w: 28 }); K.bar(x + 21, y + 14.5, 53, 3.8, h.hp / Math.max(1, h.mx), low ? "#ff5a3a" : "#4ae07a", "#0a1450"); } }
  function opening(V) { var t = DS.tick, im = DS.img.w0; win(1, 1, 318, 130); if (im && im.width) { DS.g.save(); K.path(DS.g, 4, 4, 312, 124, 5); DS.g.clip(); DS.g.globalAlpha = 0.75; DS.g.drawImage(im, 20 + Math.sin(t * 0.01) * 20, 60, 440, 175, 4, 4, 312, 124); DS.g.globalAlpha = 1; DS.g.restore(); } K.t("FINAL FANTASY III", 160, 24, 24, "#fff", { a: "c", o: "#1a2a9a", ow: 6, w: 296, f: "serif" }); for (var i = 0; i < 22; i++) K.spr("j" + i, 24 + (i % 11) * 25, 72 + (i / 11 | 0) * 26 + ((t >> 3) + i & 1), 1.25); win(1, 136, 318, 75); K.p("歩くと 地図が 出る．戦いが 始まると 敵の HPと 弱点に 変わる．ジョブの 育ち具合と，次の 目当ても ここで．", 14, 147, 292, 56, 14, "#fff", { lh: 1.35 }); }

  // ---- たたかい ----
  // ゲームの計算順：吸収 → 弱点（4倍）→ 強い（1倍）→ ふつう（2倍）．弱点と重なった「強い」は効かないので出さない．値が2だけのときは全部に強い（31/B88F）
  function strong(a, w, eat) { return eat ? a : (a === 2 ? 0xFE : a) & ~w; }
  function foes(V) { var L = []; if (!V.mon || !V.mty) return L; for (var i = 0; i < 8; i++) { var t = V.mty[i], o = i * 64, mx = V.mon[o + 5] | V.mon[o + 6] << 8; if (t > 3 || !mx) continue; L.push({ id: V.mid[t], lv: V.mon[o] + 0, hp: V.mon[o + 3] | V.mon[o + 4] << 8, mx: mx, weak: V.mon[o + 0x12], abs: strong(V.mon[o + 0x20], V.mon[o + 0x12], V.mon[o + 0x24] & 1), eat: V.mon[o + 0x24] & 1, st: V.mon[o + 1] }); } return L.filter(function (q) { return q.hp > 0 && !(q.st & 0x80); }); }
  function fight(V) {
    if (!battle(V)) { win(1, 1, 318, 210); K.spr("j7", 120, 34, 5); K.t("戦いが 始まると", 160, 126, 17, "#fff", { a: "c" }); K.t("敵の HPと 弱点が ここに 出る", 160, 150, 15, "#ffe23c", { a: "c", w: 300 }); return; }
    var L = foes(V), n = L.length, rows = n <= 4 ? 1 : 2, h = n === 1 ? 84 : n <= 4 ? 208 / n : 51; if (!n) { win(1, 1, 318, 210); K.t("勝った！", 160, 86, 26, "#ffe23c", { a: "c" }); return; }
    L.forEach(function (q, i) {
      var w = rows === 1 ? 318 : 157.5, x = 1 + (rows === 1 ? 0 : (i & 1) * 160.5), y = 1 + (rows === 1 ? i : i >> 1) * (h + 1.5), big = rows === 1; win(x, y, w, h); K.t(mname(q.id), x + 9, y + 5, big ? 16 : 13, "#fff", { w: big ? 150 : 92 }); K.t("" + q.hp, x + w - 9, y + 4, big ? 18 : 14, q.hp < q.mx / 4 ? "#ffb04a" : "#fff", { a: "r", w: 60 }); K.bar(x + 9, y + (big ? 26 : 22), big ? 300 : 139, big ? 8 : 6, q.hp / q.mx, q.hp < q.mx / 4 ? "#ffb04a" : "#5ae07a", "#0a1450");
      var u = x + 9, yy = y + h - (big ? 20 : 19); K.t("弱点", u, yy + 2, 11, "#ffe23c", { w: 28 }); u += 30; var any = 0; EL.forEach(function (e, k) { if (q.weak & 0x80 >> k) { any = 1; var ww = K.tw(e[0], 12) + 9; K.box(u, yy, ww, 16, 5, e[1], "#fff", 1); K.t(e[0], u + ww / 2, yy + 1.5, 12, e[2], { a: "c" }); u += ww + 3; } }); if (!any) { K.t("なし", u, yy + 2, 11.5, "#a8c8ff"); u += 30; }
      if (q.abs && u < x + w - 62) { K.t(q.eat ? "吸収" : "強い", u + 4, yy + 2, 11, "#ff9a8a", { w: 34 }); u += 38; EL.forEach(function (e, k) { if (k < 7 && q.abs & 0x80 >> k && u < x + w - 16) { K.t(e[0], u, yy + 1.5, 12, k === 6 ? "#c8a8f8" : e[1]); u += K.tw(e[0], 12) + 2; } }); }
    });
    if (n === 1) { win(1, 88, 318, 123); for (var p = 0; p < 4; p++) { var h1 = hero(V, p); if (h1) { K.spr("j" + h1.job, 8, 94 + p * 29, 1.4); K.t(jname(h1.job), 38, 95 + p * 29, 12, "#ffe23c", { w: 110 }); K.t(JOB[h1.job], 38, 109 + p * 29, 11, "#fff", { w: 272 }); } } }
  }
  // ---- ジョブ ----
  function cost(h, j) { var a = F3.cost[h.job], b = F3.cost[j], d = (Math.abs((a >> 4) - (b >> 4)) + Math.abs((a & 15) - (b & 15))) * 4 - (h.levels[j * 2] || 0); return j === h.job ? 0 : Math.max(0, d); }
  function open(V, j) { return WHEN[j] < 0 || sw(V, 8 + WHEN[j]); }
  function jobs(V) {
    var on = playing(V), sel = jobSel, g = DS.g; if (!on) { opening(V); return; }
    for (var i = 0; i < 4; i++) { var h = hero(V, i), y = 1 + i * 53, a = i === who; win(1, y, 148, 51, a); K.spr("j" + h.job, 6, y + 8, 2); g.font = "700 12.5px 'Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif"; g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillStyle = "#fff"; g.fillText(h.name, 43, y + 15.5, 60); K.t("Lv " + h.lv, 142, y + 5, 12, "#a8e0ff", { a: "r" }); K.t(jname(h.job), 43, y + 19.5, 11.5, "#ffe23c", { w: 72 }); K.t("" + (h.jl + 1), 142, y + 18, 15, "#fff", { a: "r" }); K.bar(43, y + 37, 72, 7, h.jx / 100, "#ffb04a", "#0a1450"); K.t("あと " + (100 - h.jx), 142, y + 35.5, 9.5, "#a8c8ff", { a: "r", w: 26 }); DS.hit("who:" + i, 1, y, 148, 52); }
    var H = hero(V, who), cp = V.cp ? V.cp[0] : 0; if (sel < 0) sel = H.job; win(151, 1, 168, 210); K.t("キャパシティ", 159, 5.5, 11, "#a8c8ff", { w: 72 }); K.t("" + cp, 250, 4, 14.5, "#ffe23c", { a: "r" });
    for (var j = 0; j < 22; j++) { var x = 156 + (j % 6) * 26.6, yy = 22 + (j / 6 | 0) * 27, ok = open(V, j); K.box(x, yy, 25, 25, 5, j === sel ? "#ffd84a" : ok ? "#3a5ad8" : "#16205e", j === H.job ? "#fff" : "#5a7ae8", j === H.job ? 2 : 1); K.spr("j" + j, x + 12.5, yy + 12.5, 1.25, { c: 1, al: ok ? 1 : 0.28 }); DS.hit("job:" + j, x, yy, 26, 27); }
    K.box(155, 132, 160, 76, 5, "#0e1a6a"); K.t(jname(sel), 161, 135, 14, "#ffe23c", { w: 100 }); var lv = H.levels[sel * 2]; K.t("熟練 " + ((sel === H.job ? H.jl : lv || 0) + 1), 310, 137, 11.5, "#fff", { a: "r", w: 44 }); K.p(JOB[sel], 161, 153, 150, 30, 11.5, "#fff", { lh: 1.25 }); var c = cost(H, sel), okk = open(V, sel); K.t(!okk ? GOT[WHEN[sel]] + "の 力で ふえる" : sel === H.job ? "いまの ジョブ" : H.lv <= F3.minlv[sel] ? "レベル " + (F3.minlv[sel] + 1) + " から" : "かえるのに " + c, 161, 190, 12, !okk ? "#a8c8ff" : c > cp || H.lv <= F3.minlv[sel] ? "#ff9a8a" : "#8af0a0", { w: 148 });
  }
  function jname(j) { return en() && window.F3_EN ? F3_EN.job[j] : F3.job[j]; }
  // ---- しるべ ----
  function guide(V) {
    if (!playing(V)) return opening(V); var i = goal(V), G = GOAL[i], lv = save.hint[i] || 0, g = DS.g, e = (F3.ent[G[1]] || []).filter(function (q) { return q[2] === G[2] && near(G, q); })[0], w = V.world === 1 ? 0 : V.world, same = w === G[1], x, y;
    win(1, 1, 318, 24); K.t("次の 目当て", 11, 5, 14.5, "#ffe23c", { w: 120 }); for (var k = 0; k < 5; k++) { var on = sw(V, 8 + k); g.save(); g.globalAlpha = on ? 1 : 0.35; g.fillStyle = ["#7af0a0", "#ff6a4a", "#5ab8ff", "#e8b04a", "#c88aff"][k]; x = 148 + k * 24; g.beginPath(); g.moveTo(x, 4); g.lineTo(x + 7, 13); g.lineTo(x, 22); g.lineTo(x - 7, 13); g.closePath(); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.2; g.stroke(); g.restore(); }
    var L = [["だいたいの 方角", "方角"], ["行き先の 名前", "名前"], ["くわしい 手がかり", "くわしく"]];
    L.forEach(function (q, n) {
      var yy = [28, 76, 124][n], h = [45, 45, 87][n], op = lv > n; win(1, yy, 318, h, op); K.t("" + (n + 1), 19, yy + 9, 22, op ? "#ffe23c" : "#7a9af0", { a: "c" }); if (!op) { K.t(q[0], 42, yy + (n === 2 ? 34 : 14), 14.5, "#a8c8ff", { w: 170 }); K.btn("hint:" + (n + 1), 226, yy + (n === 2 ? 27 : 7), 84, 31, "見る", "#e0a01a", "#fff", 15); return; }
      if (n === 0) { if (e && same && !inTown(V) && pos) { x = e[0] - pos.x; y = e[1] - pos.y; var s = (Math.abs(y) > 5 ? y < 0 ? "北" : "南" : "") + (Math.abs(x) > 5 ? x < 0 ? "西" : "東" : ""); K.arrow(g, 56, yy + 22, Math.atan2(y, x), 12, "#ffe23c"); K.t(s ? s + "の 方へ" : "すぐ 近く", 78, yy + 13, 17, "#fff", { w: 220 }); } else K.t(same ? "外に 出ると 矢印が 出る" : ["浮遊大陸の どこか", "", "地上の 世界の どこか", "地上の 世界の どこか", "海の 底"][G[1]], 42, yy + 13, 16, "#fff", { w: 262 }); }
      else if (n === 1) { K.t(i === GOAL.length - 1 ? "闇の 世界" : title(G[2]) || "？", 42, yy + 11, 19, "#fff", { w: 180 }); K.btn("show", 236, yy + 7, 74, 31, "地図", "#3a5ad8", "#fff", 14); }
      else K.p(G[3], 42, yy + 8, 266, h - 14, 15, "#fff", { v: "m", lh: 1.35 });
    });
    if (lv) K.btn("close", 270, 3, 46, 20, "とじる", "#3a5ad8", "#fff", 10.5);
  }
  DS.dbg = function () { var V = DS.V; return { field: field(V), battle: battle(V), goal: goal(V), foes: foes(V), chest: live && live.chest, exit: live && live.exit, pos: pos, hero: hero(V, 0), map: mapNo(V), t: live && title(live.no) }; };
  DS.start({
    assets: { art: "assets/art.png", w0: "assets/w0.png", w2: "assets/w2.png", w3: "assets/w3.png", w4: "assets/w4.png" }, update: update,
    init: function (V) { ["nmi", "irq", "kind", "wx", "wy", "nx", "ny", "ride", "map", "world", "face", "fill"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); if (!("win" in V)) V.win = 1; },
    draw: function (g, V) { K.begin(); bg(); [map, fight, jobs, guide][tab](V); K.tabs(TABS, tab, { bg: "#0e1a6a", on: "#ffd84a", onT: "#1a2a7a", off: "#2a3ab0", offT: "#fff", line: "#fff" }); },
    tap: function (id) { if (!id) return; var k = id.split(":"), v = +k[1], V = DS.V; if (k[0] === "tab") { tab = v; if (auto >= 0 && v !== 1) auto = v; } else if (id === "zoom") zoom = inTown(V) ? zoom === 1 ? 0 : 1 : (zoom + 1) % 3; else if (id === "box") { save.box = save.box ? 0 : 1; persist(); } else if (id === "peek") { save.peek = save.peek ? 0 : 1; if (save.peek) save.box = 1; persist(); } else if (k[0] === "who") { who = v; jobSel = -1; } else if (k[0] === "job") jobSel = v; else if (k[0] === "hint") { save.hint[goal(V)] = v; persist(); } else if (id === "close") { save.hint[goal(V)] = 0; persist(); } else if (id === "show") { tab = 0; zoom = 0; } }
  });
})();
