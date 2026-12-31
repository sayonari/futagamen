/* 初代（赤・緑・青・ピカチュウ）の決まりごと：メモリの読み方，ダメージ・相性・捕まえやすさの計算．表はすべて ROM から（assets/data.js）．
 * 本体 RAM の番地は 4 本とも同じ（NOTES.md） */
window.GEN = (function () {
  "use strict";
  var P = window.PK || { mons: [], moves: [], chart: [], items: [], maps: [], towns: [], pals: [], tiles: [], slots: [], tm: [], cls: [] }, G = { data: P, n: 151, R: null, BASE: 0xCFC0, LEN: 0x850 };
  G.TYPE = { 0: "ノーマル", 1: "かくとう", 2: "ひこう", 3: "どく", 4: "じめん", 5: "いわ", 7: "むし", 8: "ゴースト", 20: "ほのお", 21: "みず", 22: "くさ", 23: "でんき", 24: "エスパー", 25: "こおり", 26: "ドラゴン" };
  G.TCOL = { 0: "#a8a488", 1: "#c03828", 2: "#8c98e8", 3: "#a040a0", 4: "#c8a040", 5: "#a89038", 7: "#90a818", 8: "#705898", 20: "#f07830", 21: "#4888f0", 22: "#58b040", 23: "#e8b818", 24: "#f05888", 25: "#60c0c8", 26: "#6848f0" };
  G.STAT = ["こうげき", "ぼうぎょ", "すばやさ", "とくしゅ"];
  G.dex = {}; P.mons.forEach(function (m, i) { if (m) G.dex[m[0]] = i + 1; });
  function u8(a) { return G.R[a - G.BASE]; }
  function u16(a) { return u8(a) << 8 | u8(a + 1); }
  function bit(a, n) { return u8(a + (n >> 3)) >> (n & 7) & 1; }
  G.u8 = u8;
  G.mon = function (sp) { var m = P.mons[sp - 1]; return m ? { sp: sp, dex: m[0], name: m[1], base: m[2], type: m[3], rate: m[4], exp: m[5], growth: m[6], evo: m[7], learn: m[8], tm: m[9] } : null; };
  G.move = function (id) { var m = P.moves[id - 1]; return m ? { id: id, name: m[0], eff: m[1], pow: m[2], type: m[3], acc: m[4], pp: m[5] } : null; };
  G.item = function (n) { if (n >= 201) return "わざマシン" + (n - 200 < 10 ? "0" : "") + (n - 200); if (n >= 196) return "ひでんマシン0" + (n - 195); return P.items[n - 1] || "？"; };
  G.tmMove = function (n) { return n >= 201 ? P.tm[n - 201] : n >= 196 ? P.tm[50 + n - 196] : 0; };
  G.canLearn = function (m, n) { var k = n >= 201 ? n - 201 : n >= 196 ? 50 + n - 196 : -1; return k >= 0 && (m.tm[k >> 3] >> (k & 7) & 1); };
  G.expAt = function (g, l) { var c = l * l * l; return Math.max(0, g === 3 ? Math.floor(6 * c / 5) - 15 * l * l + 100 * l - 140 : g === 4 ? Math.floor(4 * c / 5) : g === 5 ? Math.floor(5 * c / 4) : c); };
  G.status = function (s) { return !s ? "" : s & 7 ? "ねむり" : s & 8 ? "どく" : s & 16 ? "やけど" : s & 32 ? "こおり" : "まひ"; };
  // 手持ち（控えの 44 バイトの並び）
  function party(i) {
    var a = 0xD12B + 44 * i, m = G.mon(u8(a)); if (!m) return null;
    var o = { m: m, hp: u16(a + 1), st: u8(a + 4), exp: u8(a + 14) << 16 | u16(a + 15), lv: u8(a + 33), mhp: u16(a + 34), s: [u16(a + 36), u16(a + 38), u16(a + 40), u16(a + 42)], mv: [] };
    for (var k = 0; k < 4; k++) if (u8(a + 8 + k)) o.mv.push([u8(a + 8 + k), u8(a + 29 + k) & 63]); o.nick = nick(0xD257 + 6 * i); return o;
  }
  var CH = {}; [[0x05, "ガギグゲゴザジズゼゾダヂヅデド"], [0x19, "バビブボ"], [0x26, "がぎぐげござじずぜぞだぢづでど"], [0x3A, "ばびぶベぼ"], [0x40, "パピプポぱぴぷペぽ"], [0x80, "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフホマミムメモヤユヨラルレロワヲンッャュョィあいうえおかきくけこさしすせそたちつてとなにぬねのはひふヘほまみむめもやゆよらリるれろわをんっゃゅょー゜゛？！。ァゥェ"], [0xEF, "♂円×．／ォ♀0123456789"]].forEach(function (r) { Array.from(r[1]).forEach(function (c, i) { CH[r[0] + i] = c; }); });
  function nick(a) { var s = ""; for (var i = 0; i < 5; i++) { var c = u8(a + i); if (c === 0x50) break; s += CH[c] || "？"; } return s; }
  // 戦っている側（29 バイトの並び）
  function fighter(a) {
    var m = G.mon(u8(a)); if (!m) return null; var o = { m: m, hp: u16(a + 1), st: u8(a + 4), type: [u8(a + 5), u8(a + 6)], lv: u8(a + 14), mhp: u16(a + 15), s: [u16(a + 17), u16(a + 19), u16(a + 21), u16(a + 23)], mv: [] };
    for (var k = 0; k < 4; k++) if (u8(a + 8 + k)) o.mv.push([u8(a + 8 + k), u8(a + 25 + k) & 63]); return o;
  }
  G.state = function (V) {
    var n = Math.min(6, u8(0xD123)), s = { party: [], bag: [], own: 0, see: 0 }, i; for (i = 0; i < n; i++) { var p = party(i); if (p) s.party.push(p); }
    for (i = 0; i < 20; i++) { var it = u8(0xD2A2 + i * 2); if (it === 255 || !it) break; s.bag.push([it, u8(0xD2A3 + i * 2)]); }
    s.isOwn = function (d) { return bit(0xD27B, d - 1); }; s.isSeen = function (d) { return bit(0xD28E, d - 1); }; for (i = 1; i <= 151; i++) { s.own += s.isOwn(i); s.see += s.isSeen(i); }
    if (V.btl === 1 || V.btl === 2) { s.foe = fighter(0xCFCC); s.me = fighter(0xCFFB); s.wild = V.btl === 1; if (s.foe) s.foe.rate = u8(0xCFEE); if (s.foe && (!s.foe.mhp || !s.foe.lv || s.foe.lv > 100)) s.foe = null; if (s.me && (!s.me.mhp || s.me.lv > 100)) s.me = null; }
    return s;
  };
  G.got = function (flag) { return bit(0xD525, flag); };
  G.gotHidden = function (n) { return bit(0xD66F, n); };
  G.won = function (a, b) { return a ? u8(a) >> b & 1 : 0; };
  G.badges = function (V) { var n = 0; for (var i = 0; i < 8; i++) n += V.badges >> i & 1; return n; };
  G.BLOCKS = 0xC6E8; G.BORDER = 3;

  // ---- 相性：ROM の表を頭から順に見て，当たるたびに掛ける（初代のやり方そのまま） ----
  G.mult = function (t, d) { var k = 1; P.chart.forEach(function (c) { if (c[0] === t && (c[1] === d[0] || c[1] === d[1])) k *= c[2] / 10; }); return k; };
  G.weak = function (d) { var o = { x4: [], x2: [], half: [], zero: [] }; Object.keys(G.TYPE).forEach(function (t) { t = +t; var k = G.mult(t, d); if (k >= 4) o.x4.push(t); else if (k > 1) o.x2.push(t); else if (!k) o.zero.push(t); else if (k < 1) o.half.push(t); }); return o; };
  // わざ1回のダメージ（急所でないとき）[少ない, 多い]．決まった量のわざは note に
  G.dmg = function (mv, me, foe) {
    var k = G.mult(mv.type, foe.type || foe.m.type), r = { k: k, lo: 0, hi: 0, note: "", hits: mv.eff === 0x1D ? [2, 5] : mv.eff === 0x2C || mv.eff === 0x4D ? [2, 2] : [1, 1] };
    if (!mv.pow) { r.note = "へんか"; r.k = 1; r.st = true; return r; }
    if (mv.eff === 0x26) { r.note = k ? "いちげき" : ""; return r; }
    if (mv.eff === 0x28) { r.lo = r.hi = Math.max(1, foe.hp >> 1); r.k = 1; return r; }
    if (mv.eff === 0x29) { r.k = 1; if (mv.id === 149) { r.lo = 1; r.hi = Math.floor(me.lv * 1.5) - 1; } else r.lo = r.hi = mv.id === 49 ? 20 : mv.id === 82 ? 40 : me.lv; return r; }
    if (!k || mv.id === 68) { r.note = mv.id === 68 ? "うけた2倍" : ""; if (mv.id === 68) { r.k = 1; r.st = true; } return r; }
    var sp = mv.type >= 20, a = me.s[sp ? 3 : 0], d = foe.s[sp ? 3 : 1]; if (mv.eff === 7) d = Math.max(1, d >> 1); if (a > 255 || d > 255) { a = Math.max(1, a >> 2); d = Math.max(1, d >> 2); }
    var x = Math.min(997, Math.floor(Math.floor((Math.floor(2 * me.lv / 5) + 2) * mv.pow * a / d) / 50)) + 2, T = me.type || me.m.type; if (mv.type === T[0] || mv.type === T[1]) x += x >> 1; var t = foe.type || foe.m.type;
    P.chart.forEach(function (c) { if (c[0] === mv.type && (c[1] === t[0] || c[1] === t[1])) x = Math.floor(x * c[2] / 10); });
    r.hi = Math.max(1, x); r.lo = Math.max(1, Math.floor(x * 217 / 255)); r.lo *= r.hits[0]; r.hi *= r.hits[1]; return r;
  };
  // 急所の出やすさ：初代は 元のすばやさ で決まる（きりさくなどは 8 倍）
  G.crit = function (mv, me) { var b = me.m.base[3] >> 1; b = [2, 75, 152, 163].indexOf(mv.id) >= 0 ? Math.min(255, b * 8) : b; return b / 256; };
  G.BALLS = [4, 3, 2, 1, 8];
  // 捕まえやすさ（初代の決め方を，乱数の全部の場合で足し合わせた確率）
  G.catchRate = function (ball, foe, st) {
    if (ball === 1) return 1; var N = ball === 3 ? 201 : ball === 4 ? 256 : 151, s = st === undefined ? foe.st : st, S = !s ? 0 : s & 0x27 ? 25 : 12, C = foe.rate;
    var W = Math.floor(Math.floor(foe.mhp * 255 / (ball === 3 ? 8 : 12)) / Math.max(1, foe.hp >> 2)); W = Math.min(255, W); return Math.min(1, S / N + Math.max(0, Math.min(C + 1, N - S)) / N * (W + 1) / 256);
  };
  // 並べかえ：i 番目と j 番目の，種類・中身・親の名前・なまえを入れ替える書き込み
  G.swap = function (i, j) { var w = []; function sw(a, b, n) { for (var k = 0; k < n; k++) { w.push([a + k, u8(b + k)]); w.push([b + k, u8(a + k)]); } } sw(0xD12B + 44 * i, 0xD12B + 44 * j, 44); sw(0xD233 + 6 * i, 0xD233 + 6 * j, 6); sw(0xD257 + 6 * i, 0xD257 + 6 * j, 6); sw(0xD124 + i, 0xD124 + j, 1); return w; };
  G.REPEL = 0xD0B8;
  // 出会い：[{who, lo, hi, p, how}]
  G.wild = function (m) {
    var q = P.maps[m], out = []; if (!q) return out;
    (q.g || []).forEach(function (r, w) { if (!r) return; var by = {}; r[1].forEach(function (x, i) { var e = by[x[1]] || (by[x[1]] = { sp: x[1], lo: 99, hi: 0, p: 0, how: w }); e.lo = Math.min(e.lo, x[0]); e.hi = Math.max(e.hi, x[0]); e.p += P.slots[i] / 256; }); Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.p - a.p; }).forEach(function (e) { out.push(e); }); });
    var f = {}; (q.r || []).forEach(function (x) { var e = f[x[2]] || (f[x[2]] = { sp: x[2], lo: 99, hi: 0, p: 0, how: 2 }); e.lo = Math.min(e.lo, x[1]); e.hi = Math.max(e.hi, x[1]); e.p += x[0] / 256; }); Object.keys(f).map(function (k) { return f[k]; }).sort(function (a, b) { return b.p - a.p; }).forEach(function (e) { out.push(e); });
    return out;
  };
  G.how = function (m, w) { return w === 2 ? "すごいさお" : w ? "なみのり" : P.maps[m].t === 0 || P.maps[m].t === 3 || P.maps[m].t === 23 ? "くさむら" : "あるく"; };
  // ほかの つりざおは，どの水辺でも同じ
  G.anywhere = function (d) { return d === 129 ? [{ n: "どこの 水べでも", rod: "ボロのさお", how: 9, lo: 5, hi: 5, p: 1 }] : d === 60 || d === 118 ? [{ n: "どこの 水べでも", rod: "いいさお", how: 9, lo: 10, hi: 10, p: 0.5 }] : []; };
  G.GYM = [0x2D, 0x36, 0x41, 0x5C, 0x86, 0x9D, 0xA6, 0xB2];
  G.sign = function (m) { var q = P.maps[m]; return !q ? "" : G.GYM.indexOf(m) >= 0 ? "G" : q.t === 6 ? "P" : q.t === 2 ? "M" : ""; };
  // 地図の色（スーパーゲームボーイの配色．決め方はゲームのプログラムと同じ）
  G.mapPal = function (m, last) { var q = P.maps[m], t = q ? q.t : 0, k = m; if (t === 15) return 25; if (t === 17) return 35; if (m >= 37) k = last < 37 ? last : 0; return k <= 10 ? k + 1 : 0; };
  G.isTown = function (m) { return m <= 10; }; G.XY = 0xD2E0; G.POINTS = ["map", "my", "mx", "lastmap", "tset", "mh", "mw", "btl", "pcount", "repel", "badges", "bgp", "scx", "scy", "lcdc", "wy"];
  G.quiet = function (V) { return !V.btl && V.wy >= 144; };
  return G;
})();
