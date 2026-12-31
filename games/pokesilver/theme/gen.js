/* 金・銀・クリスタルの決まりごと：メモリの読み方，ダメージ・相性・捕まえやすさの計算．表はすべて ROM から（assets/data.js）．
 * 番地は，本体 RAM の頭からの通し番号（$C000〜$DFFF をそのまま並べた物）に X を足して使う．クリスタルだけ番地が違う（NOTES.md） */
window.GEN = (function () {
  "use strict";
  var P = window.PK || { mons: [], moves: [], chart: [], items: [], maps: [], towns: [], tiles: [], tm: [], ids: [], fish: [], trees: [], day: [] }, C = P.ver === "crystal", X = 0x5000000 - 0xC000, G = { data: P, n: 251, R: null, cgb: true, NB: 16, BASE: X + 0xD000, LEN: 0x1000 };
  var MAP = C ? 0xDC7B : 0xD9C6, A = { party: MAP + 0x22, dex: C ? 0xDE2D : 0xDB78, seen: C ? 0xDE4D : 0xDB98, ev: C ? 0xDA65 : 0xD7AA, fruit: C ? 0xDBED : 0xD937, foe: C ? 0xD237 : 0xD0E1, me: C ? 0xC622 : 0xCB02, items: C ? 0xD885 : 0xD5AA, balls: C ? 0xD8CA : 0xD5EF, tm: C ? 0xD84C : 0xD571, repel: C ? 0xDC67 : 0xD9B1 };
  G.TYPE = { 0: "ノーマル", 1: "かくとう", 2: "ひこう", 3: "どく", 4: "じめん", 5: "いわ", 7: "むし", 8: "ゴースト", 9: "はがね", 20: "ほのお", 21: "みず", 22: "くさ", 23: "でんき", 24: "エスパー", 25: "こおり", 26: "ドラゴン", 27: "あく" };
  G.TCOL = { 0: "#a8a488", 1: "#c03828", 2: "#8c98e8", 3: "#a040a0", 4: "#c8a040", 5: "#a89038", 7: "#90a818", 8: "#705898", 9: "#8890a8", 20: "#f07830", 21: "#4888f0", 22: "#58b040", 23: "#e8b818", 24: "#f05888", 25: "#60c0c8", 26: "#6848f0", 27: "#584840" };
  G.STAT = ["こうげき", "ぼうぎょ", "すばやさ", "とくこう", "とくぼう"]; G.REGION = "ぜんこく"; G.TIME = ["あさ", "ひる", "よる"];
  G.dex = {}; P.mons.forEach(function (m, i) { G.dex[m[0]] = i + 1; }); var IX = {}; P.ids.forEach(function (v, i) { IX[v] = i; });
  function u8(a) { return G.R[a - 0xD000]; }
  function u16(a) { return u8(a) << 8 | u8(a + 1); }
  function bit(a, n) { return u8(a + (n >> 3)) >> (n & 7) & 1; }
  G.u8 = u8;
  // 地図は（組，番号）の2つで決まる．通しの番号に直しておく
  G.pre = function (V) { var i = IX[V.mg << 8 | V.mn]; V.map = i === undefined ? -1 : i; var q = P.maps[V.map]; V.mw = q ? q.w : 0; V.mh = q ? q.h : 0; V.lastmap = -1; };
  G.mon = function (sp) { var m = P.mons[sp - 1]; return m ? { sp: sp, dex: m[0], name: m[1], base: m[2], type: m[3], rate: m[4], exp: m[5], growth: m[6], evo: m[7], learn: m[8], tm: m[9] } : null; };
  G.move = function (id) { var m = P.moves[id - 1]; return m ? { id: id, name: m[0], eff: m[1], pow: m[2], type: m[3], acc: m[4], pp: m[5] } : null; };
  G.item = function (n) { return P.items[n - 1] || "？"; };
  var TM = {}; (function () { var k = 0; for (var i = 1; i <= 255; i++) if (/^(わざ|ひでん)マシン/.test(P.items[i - 1] || "")) TM[i] = k++; })();
  G.tmMove = function (n) { return n in TM ? P.tm[TM[n]] : 0; };
  G.canLearn = function (m, n) { var k = TM[n]; return k !== undefined && (m.tm[k >> 3] >> (k & 7) & 1); };
  G.expAt = function (g, l) { var c = l * l * l; return Math.max(0, g === 3 ? Math.floor(6 * c / 5) - 15 * l * l + 100 * l - 140 : g === 4 ? Math.floor(4 * c / 5) : g === 5 ? Math.floor(5 * c / 4) : c); };
  G.status = function (s) { return !s ? "" : s & 7 ? "ねむり" : s & 8 ? "どく" : s & 16 ? "やけど" : s & 32 ? "こおり" : "まひ"; };
  G.evoHow = function (e) { return e[0] === 1 ? "Lv" + e[1] : e[0] === 2 ? G.item(e[1]) : e[0] === 3 ? e[1] === 255 ? "つうしん こうかん" : "こうかん＋" + G.item(e[1]) : e[0] === 4 ? ["", "なつき", "なつき（ひる）", "なつき（よる）"][e[1]] : "Lv" + e[1] + ["", " こうげきが上", " ぼうぎょが上", " おなじ"][e[3]]; };
  var CH = {}; [[0x05, "ガギグゲゴザジズゼゾダヂヅデド"], [0x19, "バビブボ"], [0x26, "がぎぐげござじずぜぞだぢづでど"], [0x3A, "ばびぶベぼ"], [0x40, "パピプポぱぴぷペぽ"], [0x80, "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフホマミムメモヤユヨラルレロワヲンッャュョィあいうえおかきくけこさしすせそたちつてとなにぬねのはひふヘほまみむめもやゆよらリるれろわをんっゃゅょー゜゛？！。ァゥェ"], [0xEF, "♂円×．／ォ♀0123456789"]].forEach(function (r) { Array.from(r[1]).forEach(function (c, i) { CH[r[0] + i] = c; }); });
  function nick(a) { var s = ""; for (var i = 0; i < 5; i++) { var c = u8(a + i); if (c === 0x50) break; s += CH[c] || "？"; } return s; }
  function shiny(d) { return (d >> 8 & 15) === 10 && (d & 255) === 0xAA && (d >> 12 & 2) > 0; }
  // 手持ち（48 バイトの並び）
  function party(i) {
    var a = A.party + 8 + 48 * i, m = G.mon(u8(a)); if (!m || u8(A.party + 1 + i) === 0xFD) return m && { m: m, egg: true, nick: "タマゴ", hp: 0, mhp: 1, st: 0, exp: 0, lv: u8(a + 31), s: [0, 0, 0, 0, 0], mv: [], left: u8(a + 27) };
    var o = { m: m, item: u8(a + 1), exp: u8(a + 8) << 16 | u16(a + 9), dv: u16(a + 21), happy: u8(a + 27), lv: u8(a + 31), st: u8(a + 32), hp: u16(a + 34), mhp: u16(a + 36), s: [u16(a + 38), u16(a + 40), u16(a + 42), u16(a + 44), u16(a + 46)], mv: [] };
    for (var k = 0; k < 4; k++) if (u8(a + 2 + k)) o.mv.push([u8(a + 2 + k), u8(a + 23 + k) & 63]); o.nick = nick(A.party + 8 + 288 + 36 + 6 * i); o.shiny = shiny(o.dv); return o;
  }
  // 戦っている側（32 バイトの並び）
  function fighter(b, a) {
    function r(i) { return b[a + i]; } var m = G.mon(r(0)); if (!m) return null; var o = { m: m, item: r(1), dv: r(6) << 8 | r(7), happy: r(12), lv: r(13), st: r(14), hp: r(16) << 8 | r(17), mhp: r(18) << 8 | r(19), s: [20, 22, 24, 26, 28].map(function (i) { return r(i) << 8 | r(i + 1); }), type: [r(30), r(31)], mv: [] };
    for (var k = 0; k < 4; k++) if (r(2 + k)) o.mv.push([r(2 + k), r(8 + k) & 63]); o.shiny = shiny(o.dv); return o;
  }
  // 戦いのこちら側だけは $C000 台にある
  G.more = [X + (C ? 0xC622 : 0xCB02), 32]; G.R2 = null;
  function pocket(a, max) { var l = []; for (var i = 0; i < max; i++) { var n = u8(a + 1 + i * 2); if (n === 255 || !n) break; l.push([n, u8(a + 2 + i * 2)]); } return l; }
  G.state = function (V) {
    var n = Math.min(6, u8(A.party)), s = { party: [], bag: [], own: 0, see: 0 }, i; for (i = 0; i < n; i++) { var p = party(i); if (p) s.party.push(p); }
    s.bag = pocket(A.items, 20).concat(pocket(A.balls, 12)); for (var t in TM) if (u8(A.tm + TM[t])) s.bag.push([+t, u8(A.tm + TM[t])]);
    s.isOwn = function (d) { return bit(A.dex, d - 1); }; s.isSeen = function (d) { return bit(A.seen, d - 1); }; for (i = 1; i <= 251; i++) { s.own += s.isOwn(i); s.see += s.isSeen(i); }
    if (V.btl === 1 || V.btl === 2) { s.foe = fighter(G.R, A.foe - 0xD000); s.me = G.R2 ? fighter(G.R2, 0) : null; s.wild = V.btl === 1; if (s.foe) s.foe.rate = u8(A.foe + 37); [["foe"], ["me"]].forEach(function (k) { var f = s[k[0]]; if (f && (!f.mhp || !f.lv || f.lv > 100 || f.hp > f.mhp)) s[k[0]] = null; }); if (s.me) { s.me.own = true; s.me.bad = V.badges | V.badges2 << 8; } }
    return s;
  };
  G.got = function (f) { return bit(A.ev, f); }; G.gotHidden = G.got; G.won = function (f) { return f ? bit(A.ev, f - 1) : 0; }; G.picked = function (n) { return bit(A.fruit, n); };
  G.badges = function (V) { var n = 0, b = V.badges | V.badges2 << 8; for (var i = 0; i < 16; i++) n += b >> i & 1; return n; };
  G.BLOCKS = X + (C ? 0xC800 : 0xC700); G.BORDER = 3;

  // ---- 相性・ダメージ ----
  G.mult = function (t, d) { var k = 1; P.chart.forEach(function (c) { if (c[0] === t && (c[1] === d[0] || c[1] === d[1])) k *= c[2] / 10; }); return k; };
  G.weak = function (d) { var o = { x4: [], x2: [], half: [], zero: [] }; Object.keys(G.TYPE).forEach(function (t) { t = +t; var k = G.mult(t, d); if (k >= 4) o.x4.push(t); else if (k > 1) o.x2.push(t); else if (!k) o.zero.push(t); else if (k < 1) o.half.push(t); }); return o; };
  var BADGE = [2, 7, 0, 8, 9, 1, 25, 26, 5, 21, 23, 22, 3, 24, 20, 4], HP = [1, 2, 3, 4, 5, 7, 8, 9, 20, 21, 22, 23, 24, 25, 26, 27];
  G.moveOf = function (mv, me) {      // 使う人で変わるわざ：めざめるパワー，おんがえし，やつあたり
    var o = Object.assign({}, mv), d = me.dv === undefined ? 0x9888 : me.dv, a = d >> 12 & 15, f = d >> 8 & 15, s = d >> 4 & 15, c = d & 15;
    if (mv.id === 237) { o.type = HP[(a & 3) * 4 + (f & 3)]; o.pow = Math.floor((5 * ((c >> 3) + (s >> 3) * 2 + (f >> 3) * 4 + (a >> 3) * 8) + (c & 3)) / 2) + 31; } else if (mv.id === 216) o.pow = Math.max(1, Math.floor((me.happy || 0) * 10 / 25)); else if (mv.id === 218) o.pow = Math.max(1, Math.floor((255 - (me.happy || 0)) * 10 / 25)); return o;
  };
  G.dmg = function (mv, me, foe) {
    mv = G.moveOf(mv, me); var t = foe.type || foe.m.type, k = G.mult(mv.type, t), r = { k: k, lo: 0, hi: 0, note: "", hits: mv.eff === 0x1D ? [2, 5] : mv.eff === 0x2C || mv.eff === 0x4D ? [2, 2] : [1, 1], type: mv.type };
    if (!mv.pow) { r.note = "へんか"; r.k = 1; r.st = true; return r; }
    if (mv.eff === 0x26) { r.note = !k ? "" : foe.lv > me.lv ? "レベルが 上で きかない" : "いちげき"; if (foe.lv > me.lv) r.st = true; return r; }
    if (!k) return r;
    if (mv.eff === 0x28) { r.lo = r.hi = Math.max(1, foe.hp >> 1); r.k = 1; return r; }
    if (mv.eff === 0x29) { r.k = 1; r.lo = r.hi = mv.pow; return r; } if (mv.eff === 0x57) { r.k = 1; r.lo = r.hi = me.lv; return r; } if (mv.eff === 0x58) { r.k = 1; r.lo = 1; r.hi = Math.floor(me.lv * 1.5) - 1; return r; }
    if (mv.pow <= 1) { r.note = "ばあいに よる"; if (k === 1) r.st = true; return r; }
    var sp = mv.type >= 20, a = me.s[sp ? 3 : 0], d = foe.s[sp ? 4 : 1]; if (mv.eff === 7) d = Math.max(1, d >> 1); while (a > 255 || d > 255) { a = Math.max(1, a >> 2); d = Math.max(1, d >> 2); }
    var x = Math.min(997, Math.floor(Math.floor((Math.floor(2 * me.lv / 5) + 2) * mv.pow * a / d) / 50)) + 2; if (me.own && me.bad && BADGE.some(function (b, i) { return b === mv.type && me.bad >> i & 1; })) x += Math.max(1, x >> 3); var T = me.type || me.m.type; if (mv.type === T[0] || mv.type === T[1]) x += x >> 1;
    P.chart.forEach(function (c) { if (c[0] === mv.type && (c[1] === t[0] || c[1] === t[1])) x = Math.max(1, Math.floor(x * c[2] / 10)); });
    r.hi = Math.max(1, x); r.lo = Math.max(1, Math.floor(x * 217 / 255)); r.lo *= r.hits[0]; r.hi *= r.hits[1]; return r;
  };
  G.BALLS = [5, 4, 2, 1, 159, 164]; G.BCOL = { 5: "#e83030", 4: "#3070d8", 2: "#303030", 1: "#9040b0", 159: "#e0a020", 164: "#40b060" };
  // 捕まえやすさ：残りの体力で決まる値以下の乱数（0〜255）なら捕まる．眠り・氷は +10．まひ・どく・やけどは，このゲームでは足されない
  G.catchRate = function (ball, foe, st, S) {
    if (ball === 1) return 1; var b = foe.rate, L = S && S.me ? S.me.lv : 0; if (ball === 4) b += b >> 1; if (ball === 2) b *= 2; if (ball === 159 && L) b *= L >> 2 > foe.lv ? 8 : L >> 1 > foe.lv ? 4 : L > foe.lv ? 2 : 1; b = Math.min(255, b); var m = foe.mhp * 3, c = foe.hp * 2; if (m > 255) { m >>= 2; c >>= 2; c = c || 1; } m &= 255;
    var v = Math.max(1, Math.floor((m - c) * b / m)), s = st === undefined ? foe.st : st; if (s & 0x27) v = Math.min(255, v + 10); return Math.min(1, (v + 1) / 256);
  };
  G.swap = function (i, j) { var w = []; function sw(a, b, n) { for (var k = 0; k < n; k++) { w.push([X + a + k, u8(b + k)]); w.push([X + b + k, u8(a + k)]); } } var p = A.party; sw(p + 8 + 48 * i, p + 8 + 48 * j, 48); sw(p + 296 + 6 * i, p + 296 + 6 * j, 6); sw(p + 332 + 6 * i, p + 332 + 6 * j, 6); sw(p + 1 + i, p + 1 + j, 1); return w; };
  G.REPEL = X + A.repel;
  // ---- 出会い：how 0＝草むら（洞くつ） 1＝なみのり 2〜4＝つりざお 5＝木に頭突き．tm＝出る時間（1 朝，2 昼，4 夜） ----
  G.wild = function (m, V, t) {
    var q = P.maps[m], out = []; if (!q) return out; if (t === undefined) t = V ? V.tod > 2 ? 2 : V.tod : -1;
    function put(how, l, tm) { var by = {}; l.forEach(function (x) { var e = by[x[0]] || (by[x[0]] = { sp: x[0], lo: 99, hi: 0, p: 0, how: how, tm: tm }); e.lo = Math.min(e.lo, x[1]); e.hi = Math.max(e.hi, x[1]); e.p += x[2]; }); Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.p - a.p; }).forEach(function (e) { var o = t < 0 && out.filter(function (y) { return y.sp === e.sp && y.how === how; })[0]; if (o) { o.tm |= tm; o.p = Math.max(o.p, e.p); o.lo = Math.min(o.lo, e.lo); o.hi = Math.max(o.hi, e.hi); } else out.push(e); }); }
    for (var k = 0; k < 3; k++) if ((t < 0 || t === k) && q.g) put(0, q.g[1][k].map(function (x, i) { return [x[1], x[0], P.slots[i] / 100]; }), 1 << k);
    if (q.wa) put(1, q.wa[1].map(function (x, i) { return [x[1], x[0], P.wslots[i] / 100]; }), 7);
    if (q.f && q.wt && P.fish[q.f - 1]) P.fish[q.f - 1].forEach(function (l, r) { if (t < 0 || t < 2) put(2 + r, l.map(function (x) { return [x[1], x[2], x[0] / 256]; }), 3); if (t < 0 || t === 2) put(2 + r, l.map(function (x) { return [x[3], x[4], x[0] / 256]; }), 4); });
    if (q.hb) put(5, P.trees[q.hb].map(function (x) { return [x[1], x[2], x[0] / 100]; }), 7); return out;
  };
  G.wildAll = true;
  G.how = function (m, w) { return ["くさむら", "なみのり", "ボロのさお", "いいさお", "すごいさお", "ずつき"][w === 0 && P.maps[m] && P.maps[m].env > 2 ? 6 : w] || "あるく"; };
  G.sign = function (m) { return P.maps[m] ? P.maps[m].z || "" : ""; };
  G.isTown = function (m) { return P.maps[m].env === 1; }; G.XY = X + MAP + 2; G.POINTS = ["mg", "mn", "my", "mx", "btl", "pcount", "repel", "badges", "badges2", "tod", "scx", "scy", "lcdc", "wy"];
  G.quiet = function (V) { return !V.btl && V.wy >= 144; };

  // ---- 地図の色と絵：いまの場所は，ゲームの画面の色と絵（時間で変わる空の色，町ごとの屋根）をそのまま使う ----
  var pal = null, palKey = "day", out = null, live = {};
  function pals(b) { return VR.rgb(Uint8Array.from(b)); }
  G.look = function (V) {
    var m = V.map; VR.many([[VR.PAL, 64], [VR.VRAM + 0x1000, 0x600], [VR.VRAM + 0x3000, 0x600]], function (a) {
      if (!a || DS.V.map !== m || !G.quiet(DS.V)) return; var l = 0; for (var i = 0; i < 64; i += 8) l += (a[0][i] | a[0][i + 1] << 8) === 0x7FFF ? 1 : 0; if (l >= 7) return; var same = 0, t = tile(P.maps[m].t); for (i = 0; i < 0x200; i++) same += a[1][i] === t.g[i]; if (same < 0x140) return;      // 場面の切り替えで白い間や，メニューの絵の間は写さない
      var s = 7; for (i = 0; i < 56; i++) s = (s * 31 + a[0][i]) >>> 0; pal = pals(a[0]); palKey = s.toString(36); if (P.maps[m].at) out = { pal: pal, key: palKey }; if (!live[m]) { var g = new Uint8Array(3072); g.set(a[1], 0); g.set(a[2], 1536); live[m] = g; }
    });
  };
  function b64(s) { var q = atob(s), a = new Uint8Array(q.length); for (var i = 0; i < q.length; i++) a[i] = q.charCodeAt(i); return a; }
  function tile(n) { var t = P.tiles[n]; if (!t.g) { t.g = b64(t[0]); t.k = b64(t[1]); t.p = b64(t[2]); } return t; }
  G.palKey = function (m) { return (P.maps[m].at ? out ? out.key : "day" : palKey) + (live[m] ? "L" : ""); };
  G.render = function (q, blk) {
    var t = tile(q.t), p = VR.pic(q.w * 32, q.h * 32), c = q.at || !pal ? out ? out.pal : pals(P.day) : pal, m = P.maps.indexOf(q), g = live[m >= 0 ? m : DS.V.map] && (m >= 0 || P.maps[DS.V.map].t === q.t) ? live[m >= 0 ? m : DS.V.map] : t.g;
    for (var i = 0; i < q.w * q.h; i++) for (var j = 0; j < 16; j++) { var n = t.k[blk[i] * 16 + j], o = (n >= 0x80 ? n - 0x20 : n) * 16; if (o + 16 > g.length || n >= 0x60 && n < 0x80) continue; var a = t.p[n >> 1] >> (n & 1 ? 4 : 0) & 7; VR.gb(p, g, o, c.subarray(a * 4, a * 4 + 4), (i % q.w) * 32 + (j & 3) * 8, (i / q.w | 0) * 32 + (j >> 2) * 8); }
    return p.done();
  };
  return G;
})();
