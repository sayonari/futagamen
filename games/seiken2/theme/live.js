/* 聖剣伝説2：遊んでいるゲームのメモリ・VRAM・ROM から，字，絵，地図，仲間と敵の記録，名前の表を読む（素材のファイルは無い）．番地の確かめ方は NOTES.md
 *   LV.ready                … ROM の表を読み終えたか
 *   LV.where                … "title" まだ冒険が始まっていない／"map" 歩く場面／"fly" 世界の空／"menu" 画面いっぱいのメニューなど
 *   LV.mon(番号)，LV.thing(番号)，LV.place(番号)   … 名前（ゲームの字を，ふつうの字に直した物）．thing は 0〜41 魔法，42〜49 精霊，50〜121 武器（9 ずつ），122〜184 防具，186〜 品物
 *   LV.text(文, x, y, 高さ, 色, {a, max, edge})    … ゲームの字で描く（ゲームに無い字が混ざるときは本体の字）
 *   LV.icon(種類, 番号)     … リングの絵（canvas．item，magic，weapon，armor，spell）
 *   LV.map                  … {c 全体図, w, h（点）, ox, oy（切り取った左上）, id}
 *   LV.hero[3]，LV.foes，LV.marks，LV.exits，LV.f(番号)（話の印），LV.bag */
window.LV = (function () {
  "use strict";
  var L = { ready: false, where: "title", map: null, hero: [null, null, null], foes: [], marks: [], exits: [], bag: null, pics: {}, world: null }, R = {}, busy = {}, age = 0;
  function u16(b, o) { return b[o] | b[o + 1] << 8; } function u24(b, o) { return b[o] | b[o + 1] << 8 | b[o + 2] << 16; }
  L.u16 = u16;
  var ROMS = { font: [0xD2DC00, 0x2400], ptr: [0xCA0800, 0x402], str: [0xCA57A0, 0x1900], icon: [0xD28400, 0x4200], icol: [0xD2C900, 0x780], itab: [0xD8FD60, 0x1C0], foe: [0xD01C00, 0xE80], spell: [0xD02AC0, 0xA80], armor: [0xD03ED0, 0x280],
    evp: [0xC84000, 0x402], evl: [0xC84400, 0xC00], evm: [0xC88A00, 0x600], door: [0xC83000, 0x1000], lexp: [0xD04B58, 0x129], head: [0xC87000, 0x402] };
  L.init = function () {
    if (busy.rom || L.ready) return; busy.rom = true; var ks = Object.keys(ROMS);
    VR.many(ks.map(function (k) { return ROMS[k]; }), function (a) { busy.rom = false; if (!a) return; ks.forEach(function (k, i) { R[k] = a[i]; }); L.ready = true; });
  };
  L.R = R;
  // ---- 字：128 字ずつ 4 組（1 字 12×12，18 バイト） ----
  var T = "、。！？ー‥「」『』あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわんをっゃゅょぁぃぅぇぉがぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽABCDEFGHIJKLMNOPQRSTUVWXYZ・：；～／［］聖剣伝説　" +
    "0123456789アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワンヲッャュョァィゥェォガギグゲゴザジズゼゾダヂヅデドバビブベボパピプペポabcdefghijklmnopqrstuvwxyzヴ々落悪入手用先安誰音▽" +
    "主人町森来間思合光消形回困長老東西歴史会関係真北南大地石目何林通男後店娘女供帝国私客化行方明皇要塞雨木滅君%生血佐守戦争騎士敵穴向引邪動成功夫丈若流失水外自分身本弱矢械賢者海島話界全死好災古代岩宝父年殿草高強切仲系白毒酸物復点眠宇宙陸少山指滝事当Ｍ↑↓←→" +
    "押以城字十決選定時左右進次戻魔見法力人器避武変名攻始撃消回終防御屋一現最初同上下技面共旅鳴平精和知体氷船中神命前小多世作続界獣金機接近待名勇気愛恵心砂漠底昔震起刀火炎竜天黄胸使聞道着革王冠霊羽母抜出村子砲爆弾針杯薬風大鼓種箱味裏円月輪銀矢弓鉄能巨妖修封印聞";
  var GI = {}; (function () { for (var i = 0; i < T.length; i++) if (!(T[i] in GI)) GI[T[i]] = i; GI[" "] = GI["　"]; GI["，"] = 0; GI["．"] = 1; GI["？"] = 3; GI["！"] = 2; })();
  function str(b, o, n) {
    var s = "", e = o + (n || 60); for (; o < e;) { var c = b[o++], p, k; if (!c || c === 0xFF || c === 0x7F) break; if (c >= 0x80) { s += T[c - 0x80]; continue; } if (c < 0x5F) { continue; } if (c < 0x68) { p = 1; k = (c & 7) + 1; } else { p = c >> 2 & 7; k = (c & 3) + 1; } for (; k > 0; k--) s += T[p * 128 + b[o++] - 128] || ""; }
    return s.replace(/Ｍ/g, "MP");
  }
  L.str = str; var memo = {}; function me(k, f) { return k in memo ? memo[k] : (memo[k] = f()); }
  function nm(at) { return me("n" + at, function () { return str(R.str, u16(R.ptr, at) - 0x57A0); }); }
  L.thing = function (n) { return L.ready && n >= 0 && n < 207 ? nm(n * 2) : ""; };
  L.mon = function (n) { return L.ready && n < 128 ? nm(0x19E + n * 2) : ""; };
  L.place = function (n) { return L.ready && n >= 0 && n < 31 ? nm(0x382 + n * 2) : ""; };
  // 武器の説明（2 行）．本の中では改行の印が 0x7F
  var cut = {}, cutN = 0;
  function adv(s) { var n = 0, i; for (i = 0; i < s.length; i++) n += s[i] === " " ? 5 : 12; return n; }
  function line(s, col, edge) {
    var k = s + "|" + col + (edge || ""); if (cut[k]) return cut[k]; if (++cutN > 700) { cut = {}; cutN = 0; }
    var w = adv(s) + 2, p = VR.pic(w, 14), ink = hex(col), ed = edge ? hex(edge) : 0, i, x, y, X0;
    function dot(x, y, c) { if (x >= 0 && y >= 0 && x < w && y < 14) p.px[y * w + x] = c; }
    for (var pass = edge ? 0 : 1; pass < 2; pass++) for (i = 0, X0 = 1; i < s.length; i++) { if (s[i] === " ") { X0 += 5; continue; } var o = GI[s[i]] * 18; for (y = 0; y < 12; y++) { var a = o + (y >> 1) * 3, v = y & 1 ? (R.font[a + 1] & 15) << 8 | R.font[a + 2] : R.font[a] << 4 | R.font[a + 1] >> 4; for (x = 0; x < 12; x++) if (v >> (11 - x) & 1) { var X = X0 + x, Y = y + 1; if (pass) dot(X, Y, ink); else { for (var q = -1; q < 2; q++) for (var r = -1; r < 2; r++) dot(X + q, Y + r, ed); } } } X0 += 12; }
    return (cut[k] = p.done());
  }
  function hex(c) { var n = parseInt(c.slice(1), 16); return (0xFF000000 | (n & 255) << 16 | n & 0xFF00 | n >> 16) >>> 0; }
  L.can = function (s) { if (DS.lang !== "ja" || !L.ready) return false; for (var i = 0; i < s.length; i++) if (!(s[i] in GI)) return false; return true; };
  L.textW = function (s, h) { s = String(s); return L.can(s) ? adv(s) * h / 12 : Math.min(DK.fitw(s, h * 0.95), 400); };
  L.text = function (s, x, y, h, col, o) {
    o = o || {}; s = String(s); var g = DS.g; if (!s) return 0; if (!L.can(s)) { if (o.edge && o.edge !== "#0a1030") { var z9 = h * 0.94 * Math.min(1, (o.max || 300) / Math.max(1, DK.fitw(s, h * 0.94))); DK.txt(s, x, y + h * 0.06, z9, col, o.a, o.edge, 2); } else DK.fitx(s, x, y + h * 0.06, h * 0.94, col, o.a, o.max || 300, true); return Math.min(o.max || 300, DK.fitw(s, h * 0.94)); }
    var c = line(s, col, o.edge), k = h / 12, w = adv(s) * k, z = o.max && w > o.max ? o.max / w : 1, x0 = o.a === "center" ? x - w * z / 2 : o.a === "right" ? x - w * z : x; x0 = Math.round(x0 * 3) / 3; g.save(); g.imageSmoothingEnabled = k * z * 3 % 1 > 0.01 || k * 3 % 1 > 0.01; g.drawImage(c, x0 - k * z, y - k, c.width * k * z, c.height * k); g.restore(); return w * z;
  };
  // ---- リングの絵：16×16，3 枚重ね，色は 5 つずつ ----
  function draw3(n, set) {
    var p = VR.pic(16, 16), pal = VR.rgb(R.icol.subarray(set * 10, set * 10 + 10)), q, y, x; if (pal.length < 5) return null;
    for (q = 0; q < 4; q++) for (y = 0; y < 8; y++) { var o = n * 96 + q * 24 + y * 3, a = R.icon[o], b = R.icon[o + 1], c = R.icon[o + 2]; for (x = 0; x < 8; x++) { var v = a >> (7 - x) & 1 | (b >> (7 - x) & 1) << 1 | (c >> (7 - x) & 1) << 2; if (v < 5) p.px[((q >> 1) * 8 + y) * 16 + (q & 1) * 8 + x] = pal[v]; else if (v < 7) p.px[((q >> 1) * 8 + y) * 16 + (q & 1) * 8 + x] = 0xFF181008; } }
    return p.done();
  }
  var TAB = { item: 0x190, magic: 0x72, weapon: 0x82, head: 0x112, body: 0x13C, arm: 0x166 };
  L.icon = function (kind, n) {
    if (!L.ready || n < 0) return null; return me("i" + kind + n, function () {
      var w; if (kind === "spell") w = u16(R.itab, u16(R.itab, 0x10 + (n / 6 | 0) * 2) - 0xFD60 + n % 6 * 2) & 0xFF7F; else { if (kind === "armor") { kind = n < 21 ? "head" : n < 42 ? "body" : "arm"; n %= 21; } w = u16(R.itab, TAB[kind] + n * 2); }
      return draw3(w & 255, w >> 8);
    });
  };
  // ---- 表 ----
  L.foe = function (n) { var o = n * 29, b = R.foe; return { lv: b[o], hp: u16(b, o + 1), fam: b[o + 14], el: b[o + 15], xp: u16(b, o + 16), gp: u16(b, o + 27) }; };
  L.cost = function (n) { return R.spell[n * 64 + 31]; };
  L.arm = function (n) { var o = n * 10; return { def: R.armor[o + 1], mdef: R.armor[o + 3], who: R.armor[o + 5] >> 5 }; };      // who：4 男の子，2 女の子，1 妖精
  L.f = function (n) { return L.flags ? L.flags[n] : 0; };
  // ---- 記録 ----
  function rec(b, o, i) {
    var q = { i: i, on: b[o] === 1, x: u16(b, o + 2), y: u16(b, o + 4), face: b[o + 0x10], kind: b[o + 0x180], name: b[o + 0x1E7], sx: u16(b, o + 0x20), sy: u16(b, o + 0x22), lv: b[o + 0x181] + 1, hp: u16(b, o + 0x182), mhp: u16(b, o + 0x184), mp: b[o + 0x186], mmp: b[o + 0x187], st: u16(b, o + 0x190), weak: b[o + 0x1A1], half: b[o + 0x1A3], shield: b[o + 0x1B1], mark: b[o + 0x1FB], step: b[o + 0x1A], chg: b[o + 0x1B], re: b[o + 0x1ED], agi: b[o + 0x189], eff: b[o + 0x60], xp: u24(b, o + 0x18D), next: u24(b, o + 0x17D), wp: b[o + 0x1E3], wt: b[o + 0x1E4] & 15, skill: b[o + 0x19C] & 15, el: b[o + 0x195], elLeft: b[o + 0x19D], up: [b[o + 0x1B7], b[o + 0x1BA], b[o + 0x1BB], b[o + 0x1BC]], wall: b[o + 0x1B8], bar: u16(b, o + 0x1BD), ply: b[o + 0x2C], wsk: [], wpt: [], msk: [], mpt: [], sp: [], gear: [b[o + 0x1E0], b[o + 0x1E1], b[o + 0x1E2]] }, k;
    for (k = 0; k < 8; k++) { q.wsk.push(b[o + 0x1C0 + (k >> 1)] >> (k & 1 ? 0 : 4) & 15); q.wpt.push(b[o + 0x1D0 + k]); q.msk.push(b[o + 0x1C4 + (k >> 1)] >> (k & 1 ? 0 : 4) & 15); q.mpt.push(b[o + 0x1D8 + k]); q.sp.push(b[o + 0x1C8 + k]); }
    q.pow = Math.max(0, Math.min(100, q.re ? 101 - Math.floor(q.re * 100 / ((100 - Math.min(99, q.agi)) / 2 + 50)) : 100)); q.raw = b.subarray(o + 0x80, o + 0xC0); return q;
  }
  L.people = function (b) { var i, o = []; for (i = 0; i < 3; i++) { var h = rec(b, i * 0x200, i); L.hero[i] = h.on && h.mhp > 0 && h.mhp < 1000 && h.lv < 100 ? h : null; if (L.hero[i] && L.bagraw) h.nm = str(L.bagraw, i * 12, 12); } if (L.where === "map") for (i = 3; i < 6; i++) { var e = rec(b, i * 0x200, i); if (e.on && e.kind < 128 && e.kind !== 84 && e.kind !== 85 && e.kind !== 86 && e.mhp > 0 && e.mhp <= 9999) { e.boss = !!(e.mark & 0x40); o.push(e); } } L.foes = o; };
  function people() {
    if (busy.p) return; busy.p = true; DS.read(0x7EE000, 0xC00, function (b) { busy.p = false; if (b && L.where !== "title") { L.people(b); shots(); } });
  }
  function purse() {
    if (busy.b) return; busy.b = true; DS.read(0x7ECC00, 0x400, function (b) {
      busy.b = false; if (!b) return; L.bagraw = b; L.flags = b.subarray(0x300, 0x400); L.money = u24(b, 0x6A); var it = {}, k, g = []; for (k = 0; k < 12; k++) { var v = b[0x48 + k]; if (v !== 0xFF) it[v & 31] = Math.max(1, v >> 5); } for (k = 0; k < 36; k++) { var a = b[0x24 + k]; if (a < 0xFE && (a & 63) < 63) g.push({ n: a & 63, who: (a >> 6) - 1 }); }
      L.bag = { item: it, gear: g, weapon: Array.prototype.slice.call(b, 0x54, 0x5C).map(function (v) { return v === 0xFF ? null : { lv: v & 63, who: (v >> 6) - 1 }; }) };
    });
  }
  // ---- 姿：いまの絵の並び（12 枚まで）を VRAM から組み立てる ----
  function body(raw, v, pal) {
    var n = Math.min(12, raw[3]), i, p = VR.pic(64, 64), x0 = 64, y0 = 64, x1 = 0, y1 = 0; if (!n) return null;
    for (i = 0; i < n; i++) { var o = 0x10 + i * 4, x = raw[o] << 24 >> 24, y = raw[o + 1] << 24 >> 24, a = raw[o + 3]; x += 32; y += 48; if (x < 0 || y < 0 || x > 48 || y > 48) continue; VR.obj(p, v, 0, raw[o + 2] | (a & 1) << 8, pal, a >> 1 & 7, x, y, { w: 2, flip: a & 0x40, vflip: a & 0x80 }); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 16); y1 = Math.max(y1, y + 16); }
    if (x1 <= x0) return null; return crop(p.done(), x0, y0, x1, y1);
  }
  function crop(c, x0, y0, x1, y1) { var d = c.getContext("2d").getImageData(x0, y0, x1 - x0, y1 - y0).data, w = x1 - x0, h = y1 - y0, a = w, b = h, e = 0, f = 0, x, y; for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]) { a = Math.min(a, x); e = Math.max(e, x + 1); b = Math.min(b, y); f = Math.max(f, y + 1); } if (e - a < 6 || f - b < 6) return null; var q = document.createElement("canvas"); q.width = e - a; q.height = f - b; q.getContext("2d").drawImage(c, -x0 - a, -y0 - b); return q; }
  var got = {};
  function shots() {
    if (busy.s || L.where !== "map" || !L.lit) return; var want = [], boss = null; L.hero.forEach(function (h, i) { if (h && !(got["h" + i] > 1) && !(h.st & 0xDFF8) && !h.eff && h.raw[3]) { var front = h.face === 1; if (front || !got["h" + i] || age % 45 === 0) want.push([h, "h" + i, front ? 2 : 1]); } });
    L.foes.forEach(function (e) { if (e.boss) { if (!L.pics["m" + e.kind] || (got["m" + e.kind] || 0) < 14) boss = e; } else if (!got["m" + e.kind] && !e.eff && e.raw[3] && e.sx < 256 && e.sy < 224) want.push([e, "m" + e.kind, 2]); });
    if (!want.length && !boss || age % 3) return; busy.s = true;
    VR.many([[0x7EE000, 0xC00], [VR.VRAM + 0xC000, 0x4000], [VR.PAL, 512], [VR.OAM, 544]], function (a) {
      busy.s = false; if (!a || L.where !== "map") return; var pal = VR.rgb(a[2]), id = L.id;
      want.forEach(function (w) { var o = w[0].i * 0x200, r = a[0].subarray(o + 0x80, o + 0xC0); if (a[0][o + 0x180] !== w[0].kind) return; for (var k = 3; k < 0x40; k++) if (r[k] !== w[0].raw[k]) return; var c = body(r, a[1], pal); if (!c || w[1][0] === "h" && (c.width >= c.height || c.height < 20)) return; L.pics[w[1]] = c; got[w[1]] = w[2]; if (w[1][0] === "h" && w[2] === 2 && L.keep) L.keep(w[1], c); });
      if (boss) giant(boss, a, pal);
    });
  }
  function giant(e, a, pal) {      // 主の姿：いまの画面の人物の絵のうち，絵の番号が前半で，色が後半の組の物（仲間・影・枠は後半の番号か前半の色）
    var m = a[3], p = VR.pic(192, 192), i, n = 0, x0 = 192, y0 = 192, x1 = 0, y1 = 0, k, size = function (k) { return m[512 + (k >> 2)] >> ((k & 3) * 2); };
    var cnt = {}, most = 0; for (i = 0; i < 128; i++) if (m[i * 4 + 1] < 224 && !(m[i * 4 + 3] & 1) && m[i * 4 + 3] & 8) { k = m[i * 4 + 3] >> 1 & 7; cnt[k] = (cnt[k] || 0) + (size(i) & 2 ? 4 : 1); most = Math.max(most, cnt[k]); }
    for (i = 127; i >= 0; i--) { var h = size(i), x = m[i * 4] | (h & 1) << 8, y = m[i * 4 + 1], at = m[i * 4 + 3], w = h & 2 ? 4 : 2, set = at >> 1 & 7; if (x > 255) x -= 512; if (y > 224) y -= 256; if (y > 190 || set < 4 || at & 1 || cnt[set] < most / 3) continue; var X = x - e.sx + 96, Y = y - e.sy + 120; if (X < 0 || Y < 0 || X > 192 - w * 8 || Y > 192 - w * 8) continue; VR.obj(p, a[1], 0, m[i * 4 + 2] | (at & 1) << 8, pal, set, X, Y, { w: w, flip: at & 0x40, vflip: at & 0x80 }); n++; x0 = Math.min(x0, X); y0 = Math.min(y0, Y); x1 = Math.max(x1, X + w * 8); y1 = Math.max(y1, Y + w * 8); }
    got["m" + e.kind] = (got["m" + e.kind] || 0) + 1; if (n < 4) return; var c = crop(p.done(), x0, y0, x1, y1), old = L.pics["m" + e.kind]; if (c && (!old || c.width * c.height > old.width * old.height)) L.pics["m" + e.kind] = c;
  }
  // ---- 場所の全体図：2 枚の並び（7F:0000，7F:4000．横 128 きざみ）＋組み立て表＋VRAM の絵 ----
  function room(id) {
    if (busy.map) return; busy.map = true;
    VR.many([[0x7F0000, 0x8000], [0x7FC000, 0x1000], [VR.VRAM, 0x8000], [VR.PAL, 256], [0x7E0000, 0x130], [0x7EC800, 0x300], [0x7EE00B, 1]], function (a) {
      busy.map = false; if (!a || DS.V.vec !== 0xC0A8 || u16(a[4], 0xDC) !== id || a[4][0xFF] || a[4][0xE6] !== 15 || L.id !== id) return;
      var z = a[4], F = a[0], P = a[1], pal = VR.rgb(a[3]), sum = 0, i, x, y, W1 = z[0x9C], H1 = z[0x9D], W2 = z[0xA0], H2 = z[0xA1], walk = a[6][0] & 0x80 && W2 ? 2 : 1, mv = L.move(id), same = W1 === W2 && H1 === H2; for (i = 2; i < 256; i++) sum += a[3][i];
      if (!W1 && !W2) return; if (sum < 400) return; if (L.map && sum < L.map.sum * 0.97) { L.map.seen = false; return; }
      var W = walk === 2 ? W2 : W1, H = walk === 2 ? H2 : H1, two = W2 && (z[0x21] | z[0x22]) & 2, back = two && walk === 1 && (!mv && same || !(mv && z[0x23] & 2)), front = walk === 2 && !mv && same && W1 && !(z[0x23] & 1); if (!W || !H || W > 128 || H > 128) return;
      var dx = 0, dy = 0; if (back && !(same && !mv)) { dx = Math.round((u16(z, 0xAC) - u16(z, 0xA8)) / 16); dy = Math.round((u16(z, 0xAE) - u16(z, 0xAA)) / 16); }
      var memoT = [{}, {}]; function cell(l, n) { var t = memoT[l]; if (t[n]) return t[n]; var q = { w: 16, h: 16, px: new Uint32Array(256) }, pr = new Uint8Array(4), k; for (k = 0; k < 4; k++) { var e = u16(P, l * 0x800 + n * 8 + k * 2); pr[k] = e >> 13 & 1; if ((e & 1023) * 32 < 0x8000) VR.sfc(q, a[2], 0, e & 0xDFFF, 4, pal, (k & 1) * 8, (k >> 1) * 8); } q.pr = pr; return (t[n] = q); }
      var p = VR.pic(W * 16, H * 16), blank = {}, mix = {}, bx0 = W, by0 = H, bx1 = 0, by1 = 0, void0 = (pal[0] | 0xFF000000) >>> 0;
      function A(l, x, y) { return F[l * 0x4000 + ((y + z[l ? 0xA3 : 0x9F]) & 127) * 128 + ((x + z[l ? 0xA2 : 0x9E]) & 127)]; }
      for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
        var n1 = walk === 1 || front ? A(0, x, y) : -1, n2 = walk === 2 ? A(1, x, y) : back ? A(1, ((x + dx) % W2 + W2) % W2, ((y + dy) % H2 + H2) % H2) : -1, key = n1 * 300 + n2, m = mix[key], r, c, k;
        if (!m) { m = mix[key] = new Uint32Array(256); var q1 = n1 >= 0 ? cell(0, n1) : null, q2 = n2 >= 0 ? cell(1, n2) : null, u = 0, one = -1, flat = true; for (k = 0; k < 256; k++) { var qd = (k >> 7) * 2 + (k >> 3 & 1), v1 = q1 ? q1.px[k] : 0, v2 = q2 ? q2.px[k] : 0, v = v1 && !(v2 && q2.pr[qd] && !q1.pr[qd]) ? v1 : v2 || v1; if (walk === 1 ? v1 : v2) u++; m[k] = v || void0; if (one < 0) one = m[k]; else if (one !== m[k]) flat = false; } blank[key] = flat && (!u || (one & 255) + (one >> 8 & 255) + (one >> 16 & 255) < 70); }
        if (!blank[key]) { bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x + 1); by1 = Math.max(by1, y + 1); }
        for (r = 0; r < 16; r++) { c = (y * 16 + r) * p.w + x * 16; p.px.set(m.subarray(r * 16, r * 16 + 16), c); }
      }
      if (bx1 <= bx0) { bx0 = by0 = 0; bx1 = W; by1 = H; } bx0 = Math.max(0, bx0 - 1); by0 = Math.max(0, by0 - 1); bx1 = Math.min(W, bx1 + 1); by1 = Math.min(H, by1 + 1);
      var full = p.done(), cv = document.createElement("canvas"); cv.width = (bx1 - bx0) * 16; cv.height = (by1 - by0) * 16; cv.getContext("2d").drawImage(full, -bx0 * 16, -by0 * 16);
      // 出入り口：番号が $4D 以上のマス
      var ex = [], first = z[0x4D], add = z[0xB8] & 4 ? 1 : 0, list = L.events(id); [0, 1].forEach(function (l) { var w = l ? W2 : W1, h = l ? H2 : H1; if (!w || l && !(walk === 2 || same)) return; for (y = 0; y < h; y++) for (x = 0; x < w; x++) { var n = A(l, x, y); if (n < first) continue; var e = list[n - first + add]; if (e === undefined) continue; var to = L.to(e); if (to !== null && !ex.some(function (q) { return q.to === to && Math.abs(q.x - x) + Math.abs(q.y - y) < 4; })) ex.push({ x: x + 0.5, y: y + 0.5, to: to }); } });
      L.exits = ex; L.map = { c: cv, w: cv.width, h: cv.height, ox: bx0 * 16, oy: by0 * 16, id: id, sum: sum, cells: F, W: W, H: H, walk: walk, seen: true, first: L.map && L.map.id === id ? L.map.first : DS.tick }; L.things = { n: z[0xBC], b: a[5] }; marks();
    });
  }
  L.move = function (id) { var h = L.heads && L.heads[id]; return h ? h[4] & 31 : 0; };
  L.events = function (id) { var a = u16(R.evp, id * 2), e = u16(R.evp, id * 2 + 2), o = []; if (e < a || e - a > 200) return o; for (; a < e; a += 2) o.push((a < 0x5000 ? u16(R.evl, a - 0x4400) : u16(R.evm, a - 0x8A00)) & 0xFFF); return o; };
  L.to = function (e) { if (e >= 0x800 && e < 0xC00) return u16(R.door, (e - 0x800) * 4) & 0x1FF; var t = window.S2 && S2.EVDOOR[e]; return t === undefined ? null : t.length ? t[0] : t; };
  L.inspan = function (f, lo, hi) { var v = L.f(f); return v >= lo && v <= hi; };
  function marks() { var q = L.things, o = [], i; if (!q || !L.flags) { L.marks = o; return; } for (i = 0; i < Math.min(48, q.n); i++) { var k = i * 16, r = q.b[k + 9]; if (!q.b[k + 10] && !q.b[k + 11] || !L.inspan(q.b[k + 8], r >> 4, r & 15)) continue; o.push({ x: (q.b[k + 10] & 127) + 0.5, y: (q.b[k + 11] & 127) + 0.5, kind: q.b[k + 13], ev: u16(q.b, k + 14) & 0xFFF, f: q.b[k + 8] }); } L.marks = o; }
  function stale() { var M = L.map; if (!M || busy.st) return; busy.st = true; VR.many([[0x7F0000, 0x8000], [VR.PAL, 256]], function (a) { busy.st = false; if (!a || M !== L.map || DS.V.vec !== 0xC0A8 || DS.V.leave || DS.V.fade !== 15) return; var n = 0, i, s = 0; for (i = 2; i < 256; i++) s += a[1][i]; for (i = 0; i < 0x8000; i++) if (a[0][i] !== M.cells[i]) { n = 1; break; } if (n || s > M.sum * 1.05) room(M.id); }); }
  // ---- 世界：1 行 512 マスを，$C0 以上が「次の1マスを何回」の形でつめてある ----
  L.wake = function () {
    if (L.world || busy.w || !L.ready) return; busy.w = true;
    VR.many([[0xC68000, 0x8000], [0xC70000, 0x4400], [0xC67FC0, 64], [0xC64780, 192]], function (a) {
      busy.w = false; if (!a) return; var p = VR.pic(512, 512), c = new Uint32Array(192), i, x, y; for (i = 0; i < 192; i++) { var v = a[3][i], r = (v & 7) * 36.4, g = (v >> 3 & 7) * 36.4, b = (v >> 6) * 85; if (b > 250 && r < 60 && g < 60) { r = 40; g = 96; b = 208; } c[i] = (0xFF000000 | b << 16 | g << 8 | r) >>> 0; }
      for (y = 0; y < 512; y++) { var s = u16(a[0], y * 2), k = a[2][y >> 3] >> (y & 7) & 1, d = k ? a[1] : a[0], o = k ? s : s - 0x8000; for (x = 0; x < 512 && o < d.length;) { var n = d[o++], m = 1; if (n >= 0xC0) { m = (n & 63) + 1; n = d[o++]; } for (; m > 0 && x < 512; m--) p.px[y * 512 + x++] = c[n]; } }
      L.world = p.done();
    });
  };
  function headers() { if (busy.h || L.heads) return; busy.h = true; DS.read(0xC89000, 0x5100, function (b) { busy.h = false; if (!b) return; var o = [], i; for (i = 0; i < 512; i++) { var a = u16(R.head, i * 2) - 0x9000; o.push(a >= 0 && a + 8 <= b.length ? b.subarray(a, a + 8) : null); } L.heads = o; }); }
  // ---- 場面を見分けて，要る物だけ読む ----
  var last = -1, still = 0;
  L.tick = function (V, first) {
    age++; if (!L.ready) { if (age % 5 === 1) L.init(); return; } headers(); if (first) { last = -1; L.map = null; L.foes = []; got = {}; }
    var was = L.where, ok = V.s1 === 0xFE && V.s2 === 0xFE && V.s3 === 0xFE && V.nm >= 0x60 && V.nm !== 0xFF && V.mhp > 0 && V.mhp < 1000; L.where = !ok ? "title" : V.vec === 0xC0A8 ? "map" : V.vec === 0x88CF ? "fly" : "menu"; L.lit = V.fade === 15 && !V.leave;
    if (L.where === "title") { L.hero = [null, null, null]; L.foes = []; L.map = null; last = -1; if (was !== "title") { L.flags = null; L.bag = null; } return; }
    if (age % 2 === 0 || !L.hero[0] || first) people(); if (age % 5 === 0 || !L.flags || first) { purse(); if (L.things) marks(); }
    if (L.where !== "map") { L.foes = []; if (L.where === "fly") { last = -1; L.map = null; } return; }
    L.id = V.map; if (V.map !== last) { last = V.map; still = 0; L.map = null; L.exits = []; L.marks = []; L.things = null; L.foes = []; }
    if (!L.lit || !L.heads) { still = 0; return; } still++; if (!L.map && still > 2 && still % 3 === 0 || L.map && still === 12) room(V.map); else if (L.map && age % 14 === 0) stale();
    if (L.things && age % 20 === 7 && !busy.t) { busy.t = true; DS.read(0x7EC800, 0x300, function (b) { busy.t = false; if (b && L.things && L.id === V.map) { L.things.b = b; marks(); } }); }
  };
  return L;
})();
