/* ファイナルファンタジーIV：遊んでいるゲームのメモリ・VRAM・ROM から，字，似顔絵，地図，宝箱，敵と召喚獣の姿，カウンターの台本，覚える魔法の表を読む（素材のファイルは無い）．番地の確かめ方は NOTES.md
 *   LV.enemy(番号)，LV.item，LV.spell，LV.attack，LV.cmd … 名前　LV.gt(文字列, x, y, 倍率, 色, {a, max}) … ゲームの 8×8 の字で描く（濁点は上の段）
 *   LV.face(職), LV.pic(敵), LV.call(召喚獣 0〜14) … 絵　LV.region(地図) … どこの建物・洞窟か（場所の名前の番号）
 *   LV.map … {c 全体図, w, h, z（1マスの点）, x0, y0, world, id, hid かくし道}　LV.party，LV.foes，LV.chests，LV.exits，LV.ships，LV.sw(番号)，LV.counters(敵) */
window.LV = (function () {
  "use strict";
  var L = { ready: false, map: null, chests: [], foes: [], party: [], exits: [], ships: [] }, R = {}, age = 0, busy = {};
  function u16(b, o) { return b[o] | b[o + 1] << 8; }
  var ROMS = { font: [0x0AF000, 0x1000], item: [0x0F8000, 0x900], spell: [0x0F8900, 0x1B0], att: [0x0F8AB0, 0x5C0], cmd: [0x0FA7B8, 0xA0], cls: [0x0FA764, 0x54], mname: [0x0E9800, 0x700], mptr: [0x0EA6A0, 0x1C0], mprop: [0x0EA860, 0xBE0], mitem: [0x0E9F00, 0x100], mgfx: [0x0FCA00, 0x540], msize: [0x0DFF5E, 0x56], bmap: [0x0ECF00, 0x1060], mpal: [0x1CEE00, 0xF00], ai: [0x0EE000, 0x10C0], aim: [0x0EB6C0, 0x2D0], bat: [0x0E8000, 0x1000], grp: [0x0EC500, 0x600], lvup: [0x0FB500, 0xED0], learn: [0x0FC700, 0x100], face: [0x1DD3C0, 0x1980], fpal: [0x0D86D0, 0x110], cmds: [0x13FD55, 0x6E], wear: [0x0F9100, 0x580], aprop: [0x0F97A0, 0x1B0], sg: [0x0D87F0, 0x28], st: [0x0DF260, 0x3E8], sf: [0x0DF660, 0x180], title: [0x159880, 0x3F8], mapp: [0x159C84, 0x1373], trig: [0x158000, 0x1820] };
  var romBusy = false;
  L.init = function () {
    if (romBusy || L.ready) return; romBusy = true; var ks = Object.keys(ROMS);
    VR.many(ks.map(function (k) { return ROMS[k]; }), function (a) { romBusy = false; if (!a) return; ks.forEach(function (k, i) { R[k] = a[i]; }); sheets(); places(); L.ready = true; });
  };
  // ---- 字 ----
  var HI = "がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽガギグゲゴザジズゼゾダヂヅデドバビブベボパピプペポ", AB = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz", KA = "『』をっゃゅょ0123456789あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわんァィ「ェォッャュョ゛。ー…！？％／：」アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン", K = {}, BACK = {};
  (function () { var i; K[15] = "ヴ"; for (i = 0; i < HI.length; i++) K[16 + i] = HI[i]; for (i = 0; i < 52; i++) K[0x42 + i] = AB[i]; for (i = 0; i < KA.length; i++) K[0x79 + i] = KA[i]; for (i in K) if (!(K[i] in BACK)) BACK[K[i]] = +i; })();
  function str(b, o, n, icon) { var s = "", i; for (i = icon ? 1 : 0; i < n; i++) { var c = b[o + i]; if (c === 0) break; s += c === 0xFF ? " " : K[c] || ""; } return s.trim(); }
  var memo = {}; function me(k, f) { return k in memo ? memo[k] : (memo[k] = f()); }
  L.enemy = function (n) { return L.ready && n < 224 ? me("m" + n, function () { return str(R.mname, n * 8, 8); }) : ""; };
  L.item = function (n) { return L.ready && n > 0 && n < 256 ? me("i" + n, function () { return str(R.item, n * 9, 9, true); }) : ""; };
  L.spell = function (n) { return L.ready && n < 72 ? me("s" + n, function () { return str(R.spell, n * 6, 6, true); }) : ""; };
  L.attack = function (n) { return !L.ready ? "" : n < 72 ? L.spell(n) : n < 192 ? me("a" + n, function () { return str(R.att, (n - 72) * 8, 8); }) : ""; };
  L.cmd = function (n) { return L.ready && n < 30 ? me("c" + n, function () { return str(R.cmd, n * 5, 5); }) : ""; };
  L.cls = function (n) { return L.ready && n < 14 ? me("j" + n, function () { return str(R.cls, n * 6, 6); }) : ""; };
  L.kindOf = function (n) { return R.item ? R.item[n * 9] : 0; };
  function sheets() { var f = VR.pic(128, 128), i; for (i = 0; i < 256; i++) VR.gb(f, R.font, i * 16, [0, 0, 0xFFB0B0B0, 0xFFFFFFFF], (i & 15) * 8, (i >> 4) * 8, false, false, true); L.sheet = f.done(); }
  L.icon = function (n, x, y, s) { var c = L.ready && n > 0 && n < 256 ? R.item[n * 9] : 0, g = DS.g; if (c < 0x21 || c > 0x41) return false; g.save(); g.imageSmoothingEnabled = false; g.drawImage(L.sheet, (c & 15) * 8, (c >> 4) * 8, 8, 8, x, y, s || 8, s || 8); g.restore(); return true; };
  var tints = {}; function tint(c) { if (tints[c]) return tints[c]; var t = document.createElement("canvas"); t.width = t.height = 128; var g = t.getContext("2d"); g.drawImage(L.sheet, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = c; g.fillRect(0, 0, 128, 128); return (tints[c] = t); }
  function cell(ch) { var c = BACK[ch === "/" ? "／" : ch], m = 0; if (c === undefined) return null; if (c === 15) { c = 0xCC; m = 0xC0; } else if (c >= 16 && c < 16 + HI.length) { var k = c - 16, kata = k >= 25, j = kata ? k - 25 : k; m = j >= 20 ? 0xC1 : 0xC0; c = (kata ? 0xCF : 0x8F) + (j < 15 ? j : j < 20 ? j + 5 : j); } return [c, m]; }
  // y は字のマスの上端．濁点は 8 点ぶん上の段に出る
  L.gt = function (s, x, y, k, col, o) {
    o = o || {}; if (!L.ready) return 0; var t = DS.tr(s), cs = Array.from(t), w = cs.length * 8 * k, g = DS.g, z = 1, T = tint(col || "#ffffff"), i; if (o.max && w > o.max) { z = o.max / w; w = o.max; } if (o.a === "center") x -= w / 2; else if (o.a === "right") x -= w; x = Math.round(x * 3) / 3; y = Math.round(y * 3) / 3; if (o.dry) return w;
    function put(T, dx, dy) { for (i = 0; i < cs.length; i++) { var c = cell(cs[i]); if (!c) continue; g.drawImage(T, (c[0] & 15) * 8, (c[0] >> 4) * 8, 8, 8, x + i * 8 * k * z + dx, y + dy, 8 * k * z, 8 * k); if (c[1]) g.drawImage(T, (c[1] & 15) * 8, (c[1] >> 4) * 8, 8, 8, x + i * 8 * k * z + dx, y - 8 * k + dy, 8 * k * z, 8 * k); } }
    g.save(); var S = g.canvas.width / DS.W * k; g.imageSmoothingEnabled = z !== 1 || Math.abs(S - Math.round(S)) > 0.02;      /* 画面の画素に割り切れない倍率では，線が抜けないよう なめらかに縮める */ if (o.edge) { var E = tint(o.edge); [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (q) { put(E, q[0] * 0.8, q[1] * 0.8); }); } else if (!o.flat) put(tint("#000018"), k * 0.8, k * 0.8); put(T, 0, 0); g.restore(); return w;
  };
  // ---- 絵 ----
  function three(b, o, out) { out.fill(0); out.set(b.subarray(o, o + 16)); for (var k = 0; k < 8; k++) out[16 + k * 2] = b[o + 16 + k]; return out; }
  L.face = function (j) { return L.ready && j < 17 ? me("F" + j, function () { var p = VR.pic(32, 32), pal = VR.rgb(R.fpal.subarray(j * 16, j * 16 + 16)), t = new Uint8Array(32), i; p.px.fill(pal[0]); for (i = 0; i < 16; i++) VR.sfc(p, three(R.face, j * 0x180 + i * 24, t), 0, 0, 4, pal, (i & 3) * 8, (i >> 2) * 8); return p.done(); }) : null; };
  var pics = {}, want = 0, ALIAS = { 194: 170, 198: 197, 213: 197, 201: 200, 214: 200, 206: 0 };
  L.pic = function (id) {
    if (!L.ready || id >= 224) return null; if (id in ALIAS) id = ALIAS[id]; if (pics[id]) return pics[id]; if (pics[id] === 0 || want > 1) return null;
    var G = R.mgfx, o = id * 4, f = G[o], boss = f & 0x80, pn = G[o + 1], three3 = G[o + 3] & 0x80, z = three3 ? 24 : 32, bank = G[o + 3] >> 4 & 7, w, h, cells = [], i, k; pics[id] = 0;
    if (f & 0x40 && !boss) return hero(id, f & 31, pn);
    if (boss) { var b = 0x400 + (f & 63) * 5, s = (G[b + 1] & 63) * 2, msb = G[b + 1] & 0x40 ? 256 : 0, p = u16(R.bmap, G[b + 4] * 2) - 0xCF00; pn = G[b + 2]; w = R.msize[s]; h = R.msize[s + 1]; while (cells.length < w * h) { k = R.bmap[p++]; if (k === 0xFF || k === undefined) cells.push(-1); else if (k === 0xFE) { for (i = R.bmap[p++]; i > 0; i--) cells.push(-1); } else cells.push(k + msb); } cells.length = w * h; }
    else { w = R.msize[(f & 63) * 2]; h = R.msize[(f & 63) * 2 + 1]; for (i = 0; i < w * h; i++) cells.push(i); }
    var top = Math.max.apply(null, cells) + 1; if (top < 1) return null; want++;
    DS.read([0x098000, 0x0A8000, 0x0B8000, 0x0C8000, 0x0D8000][bank] + (G[o + 2] | (G[o + 3] & 15) << 8) * 8, top * z, function (d) {
      want--; if (!d) { delete pics[id]; return; } var p = VR.pic(w * 8, h * 8), pal = VR.rgb(R.mpal.subarray(pn * 16, pn * 16 + 32)), t = new Uint8Array(32); cells.forEach(function (c, j) { if (c < 0) return; VR.sfc(p, three3 ? three(d, c * 24, t) : d.subarray(c * 32, c * 32 + 32), 0, 0, 4, pal, j % w * 8, (j / w | 0) * 8); }); pics[id] = p.done();
    }); return null;
  };
  // 人の姿の敵（仲間と同じ絵）．似顔絵で出す
  function hero(id, n) { var j = { 0: 0, 1: 1, 2: 2, 4: 4, 6: 6 }[n]; if (j === undefined) { return null; } return (pics[id] = L.face(j)); }
  var calls = {}, FR = [0, 1, 2, 3, 4, 6, 8, 10, 12, 14, 16, 19, 22, 24, 27], DIM = [[2, 2], [2, 2], [3, 2], [3, 3], [2, 2], [3, 3], [3, 3], [4, 3], [3, 4], [5, 4], [1, 5], [4, 5], [3, 5], [4, 5], [5, 4]], SP = [0, 0x55, 0x24, 0x3F, 0xCD, 0xCE, 0xCF, 0xD0, 0xD1, 0xA1, 0xD2, 0xBC, 0xBD, 0xC0, 0xBE];
  L.call = function (n) {
    if (!L.ready) return null; if (calls[n]) return calls[n]; if (calls[n] === 0 || want > 1) return null; calls[n] = 0; want++; var m = n === 14 ? 16 : n;
    DS.read(0x0D0000 | u16(R.sg, m * 2), 120 * 24, function (d) {
      want--; if (!d) { delete calls[n]; return; } var q = u16(R.st, m * 2) - 0xF260, at = {}, k = 0, c, w = DIM[n][0], h = DIM[n][1], f = u16(R.sf, FR[n] * 2) - 0xF660, cells = [], i, p = VR.pic(w * 16, h * 16), pal = VR.rgb(R.mpal.subarray(SP[n] * 16, SP[n] * 16 + 16)), t = new Uint8Array(32);
      while ((c = R.st[q++]) !== 0xFF && c !== undefined) if (c < 128) at[c] = k++;
      while (cells.length < w * h) { c = R.sf[f++]; if (c === 0xFE) { for (i = R.sf[f++]; i > 0; i--) cells.push(-1); } else cells.push(c === 0xFF || c === undefined ? -1 : c & 127); }
      cells.forEach(function (c, j) { if (c < 0 || j >= w * h) return; for (i = 0; i < 4; i++) { k = at[c + (i & 1) + (i >> 1) * 16]; if (k !== undefined) VR.sfc(p, three(d, k * 24, t), 0, 0x4000, 4, pal, j % w * 16 + 8 - (i & 1) * 8, (j / w | 0) * 16 + (i >> 1) * 8); } }); calls[n] = p.done();
    }); return null;
  };
  // ---- 敵の表 ----
  L.foe = function (id) { return me("P" + id, function () { var o = u16(R.mptr, id * 2) - 0xA860, b = R.mprop, f = b[o + 9], y = o + 10, d = { lv: b[o] & 127, boss: !!(b[o] & 128), hp: u16(b, o + 1), weak: 0, str: 0, kind: 0, cnt: 0 }, it = (b[o + 7] & 63) * 4; if (f & 128) y += 3; if (f & 64) { d.str = b[y]; y += 3; } if (f & 32) d.weak = b[y++]; if (f & 16) y++; if (f & 8) d.kind = b[y++]; if (f & 4) d.cnt = b[y]; d.steal = R.mitem[it]; d.rare = b[o + 7] >> 6 ? R.mitem[it + 3] : 0; d.drop = b[o + 7] >> 6 ? R.mitem[it] : 0; return d; }); };
  function seq(b, o, n) { while (n > 0 && o < b.length) if (b[o++] === 255) n--; var e = o; while (b[e] !== 255 && e < b.length) e++; return b.subarray(o, e); }
  // カウンターの台本：何をされると（how：fight magic call jump any dead egg），どの属性で（el），何をしてくるか
  L.counters = function (id, moon) {
    return me("C" + id + (moon ? "m" : ""), function () {
      var c = L.foe(id).cnt, o = [], s, i; if (!c) return o; s = seq(R.ai, 0x30, c);
      for (i = 0; i + 1 < s.length; i += 2) {
        var cs = seq(R.ai, 0x600, s[i]), how = null, el = 0, self = false, j; for (j = 0; j < cs.length; j++) { var q = 0x700 + cs[j] * 4, k = R.ai[q], a = R.ai[q + 2]; if (k === 7 || k === 8) { how = { 192: "fight", 194: "magic", 196: "call", 222: "jump" }[a] || how; el = R.ai[q + 3]; } else if (k === 10) how = how || "any"; else if (k === 1) self = true; else if (k === 0 && R.ai[q + 1] === 0x17 && a === 2 && R.ai[q + 3] === 0x20) how = "egg"; }
        if (self) how = "dead"; if (!how) continue; var A = moon ? seq(R.aim, 0, s[i + 1]) : seq(R.ai, 0x900, s[i + 1]), act = "", me2 = false; for (j = 0; j < A.length && !act; j++) { c = A[j]; if (c >= 0xE8 && c <= 0xFA) { if (c === 0xF9) me2 = A[j + 1] === 0x16; j++; continue; } if (c > 0xE0) continue; if (c < 192) { act = L.attack(c); if (/^モンスター|^あんこくかいき|^ふか$/.test(act)) act = act === "ふか" ? "たまごが かえる" : ""; else if (me2) act += "（自分に）"; } else if (c === 192) act = "たたかう"; }
        if (act && !o.some(function (v) { return v.how === how && v.el === el && v.act === act; })) o.push({ how: how, el: el, act: act });
      } return o;
    });
  };
  // ---- この地図に出る敵 ----
  L.wild = function (id, x, y, kind) {
    if (!L.ready) return []; var G = R.grp, g, t, hi = id > 255 ? 256 : 0; if (kind < 3) { g = kind === 0 ? G[0x42 + (y >> 5) * 8 + (x >> 5)] : kind === 1 ? G[0x82 + (y >> 6) * 4 + (x >> 6)] : G[0x92 + (y >> 5) * 2 + (x >> 5)]; t = 0x296 + g * 8; hi = kind ? 256 : 0; } else { g = G[0x96 + id]; t = 0x316 + g * 8; if (!L.risky(id)) return []; }
    return me("w" + [t, hi], function () { var o = [], i, j; for (i = 0; i < 8; i++) { var b = (R.grp[t + i] + hi) * 8; for (j = 1; j < 4; j++) { var m = R.bat[b + j]; if (m < 224 && o.indexOf(m) < 0) o.push(m); } } return o; });
  };
  L.risky = function (id) { return L.rate ? L.rate[id] > 0 : false; };
  // ---- 場所の名前 ----
  var tnames = [], fnames = {}, region = {}, INN = [0x17, 0];
  function places() {
    var s = [], i, k, m; for (i = 0; i < R.title.length; i++) { if (R.title[i]) s.push(R.title[i]); else { var nn = str(s, 0, s.length), f1 = nn.match(/^(.+?) ((?:ちか)?1かい)$/); if (f1) { nn = f1[1]; fnames[tnames.length] = f1[2]; } tnames.push(nn); s = []; } }
    // 名前の付いた場所から扉をたどり，「1かい」だけの部屋がどこの建物かを決める
    function proper(m) { var t = R.mapp[m * 13 + 11]; return !(t & 128) && t >= 32 && t < 121 && [33, 34, 35, 61].indexOf(t) < 0 || SEED[m] ? SEED[m] || t : 0; }
    var SEED = { 21: 0, 152: 75, 167: 74, 173: 74, 289: 74, 42: 32, 1: 40, 13: 0, 109: 0, 264: 77, 256: 87, 316: 111, 352: 95, 359: 97, 366: 104, 367: 104, 368: 104, 369: 104, 370: 104, 181: 76, 185: 76, 186: 76, 183: 76, 182: 76, 188: 76, 189: 76, 50: 32, 53: 32, 265: 77, 63: 45, 71: 51, 85: 64, 94: 72, 288: 77, 286: 74, 330: 90, 311: 89, 112: 43, 117: 44, 120: 47, 133: 60, 134: 60, 135: 60, 127: 49, 141: 71, 200: 73, 58: 55, 62: 55 }, q = []; for (k in SEED) if (!SEED[k]) delete SEED[k];
    for (m = 0; m < 383; m++) { var t = proper(m); if (t) { region[m] = t; q.push(m); } }
    while (q.length) { m = q.shift(); doors(m).forEach(function (d) { if (d.kind !== "map" || region[d.to]) return; region[d.to] = region[m]; q.push(d.to); }); }
  }
  L.region = function (m) { return region[m] || 0; };
  L.tname = function (t) { return tnames[t] || ""; };
  L.floorOf = function (m) { var t = R.mapp[m * 13 + 11]; return t & 128 ? "" : t >= 32 ? fnames[t] || "" : tnames[t] || ""; };
  // ---- 宝箱・出入り口 ----
  function trigs(m) { var T = R.trig, p = u16(T, 0x200 + m * 2), e = m < 382 ? u16(T, 0x202 + m * 2) : 0x131A, o = []; for (; p + 5 <= e; p += 5) o.push(T.subarray(0x500 + p, 0x505 + p)); return o; }
  function boxes(m) { var b = R.mapp[m * 13 + 12], n = m < 382 ? R.mapp[m * 13 + 25] - b & 255 : 0, o = []; trigs(m).slice(0, n).forEach(function (t, i) { if (t[2] === 0xFE) o.push({ x: t[0], y: t[1], n: b + i + (m > 255 ? 256 : 0), k: t[3], c: t[4], map: m }); }); return o; }
  L.boxesOf = function (m) { return L.ready ? me("b" + m, function () { return boxes(m); }) : []; };
  L.opened = function (c) { return !!(L.raw && L.raw[0x2A0 + (c.n >> 3)] >> (c.n & 7) & 1); };
  L.sw = function (n) { return !!(L.raw && L.raw[0x280 + (n >> 3)] >> (n & 7) & 1); };
  L.inside = function (c) { if (!(c.k & 0xC0)) return (c.c & 127) * (c.c & 128 ? 1000 : 10) + " ギル"; return L.item(c.c) + (c.k & 0x40 ? "＋てき！" : ""); };
  function doors(m) { return trigs(m).filter(function (t) { return t[2] < 0xFE && t[0] < 32 && t[1] < 32; }).map(function (t) { return t[2] >= 0xFB ? { x: t[0], y: t[1], kind: "out", to: t[2] - 0xFB } : { x: t[0], y: t[1], kind: "map", to: t[2] + (m > 255 ? 256 : 0) }; }); }
  function gates(w) { var o = [], a = [0, 58, 75][w], e = [58, 75, 82][w], i; for (i = a; i < e; i++) { var t = R.trig.subarray(6 + i * 5, 11 + i * 5), to = t[2] === 255 ? { 16: 65, 88: 289, 54: 352 }[t[3]] : t[2] + (w ? 256 : 0); if (to === undefined) continue; var r = to === 65 ? 45 : region[to] || 0; if (!o.some(function (q) { return q.t === r && Math.abs(q.x - t[0]) < 5 && Math.abs(q.y - t[1]) < 5; })) o.push({ x: t[0], y: t[1], kind: "map", to: to, t: r }); } return o; }
  // 入ってくる場所（かくし道を調べる起点）
  function arrivals(m) { return me("A" + m, function () { var o = [], k, hi = m > 255; for (k = hi ? 256 : 0; k < (hi ? 383 : 256); k++) trigs(k).forEach(function (t) { if (t[2] < 0xFB && t[2] + (hi ? 256 : 0) === m) o.push([t[3] & 63, t[4]]); }); for (k = 0; k < 82; k++) { var t = R.trig.subarray(6 + k * 5, 11 + k * 5); if (t[2] !== 255 && t[2] + (k > 57 ? 256 : 0) === m) o.push([t[3] & 63, t[4]]); } return o; }); }
  // ---- 町・洞窟の全体図 ----
  function room(id) {
    if (busy.map) return; busy.map = true;
    VR.many([[0x7F5C71, 0x2000], [0x7F4800, 0x400], [VR.VRAM, 0x8000], [0x7E0CDB, 256], [0x7E0FDB, 13], [0x7E0EDB, 256], [VR.REG, 0x35], [0x7E1700, 8], [VR.PAL, 2]], function (a) {
      busy.map = false; if (!a || idOf(a[7][0], a[7][1], a[7][2]) !== id || (a[6][5] & 7) !== 1 || DS.V.bank) return; var m = a[0], T = a[1], V = a[2], pal = VR.rgb(a[3]), P = a[4], on2 = a[6][0x2C] & 2, add = P[9] & 1, x, y, i, s = 0; for (i = 32; i < 256; i++) s += a[3][i]; if (s < 300) return;
      pal[0] = VR.rgb(a[8])[0]; function at(x, y) { return m[y * 256 + x]; } var K = {}, x0 = 0, y0 = 0, x1 = 32, y1 = 32; K[P[4] & 127] = 1; K[at(0, 0)] = 1; K[at(31, 31)] = 1; K[at(31, 0)] = 1;
      function row(y) { for (var x = 0; x < 32; x++) if (!K[at(x, y)]) return false; return true; } function col(x) { for (var y = 0; y < 32; y++) if (!K[at(x, y)]) return false; return true; } while (y0 < 20 && row(y0)) y0++; while (y1 > y0 + 8 && row(y1 - 1)) y1--; while (x0 < 20 && col(x0)) x0++; while (x1 > x0 + 10 && col(x1 - 1)) x1--; x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(32, x1 + 1); y1 = Math.min(32, y1 + 1);
      var W = (x1 - x0) * 16, H = (y1 - y0) * 16, p = VR.pic(W, H), t1 = { w: 8, h: 8, px: new Uint32Array(64) }, t2 = { w: 8, h: 8, px: new Uint32Array(64) }; p.px.fill(pal[0]);
      for (y = 0; y < H / 8; y++) for (x = 0; x < W / 8; x++) {
        var X = x + x0 * 2, Y = y + y0 * 2, q = (X & 1) + (Y & 1) * 2, e1 = u16(T, q * 256 + (at(X >> 1, Y >> 1) & 127) * 2), mp = 0x6000 + ((X & 31) + (Y & 31) * 32 + (X & 32 ? 1024 : 0) + (Y & 32 ? 2048 : 0)) * 2, e2 = u16(V, mp); t1.px.fill(0); t2.px.fill(0); VR.sfc(t1, V, 0, e1, 4, pal, 0, 0); if (on2) VR.sfc(t2, V, 0, e2, 4, pal, 0, 0);
        var p1 = e1 & 0x2000, p2 = e2 & 0x2000, over = p2 && !p1; for (i = 0; i < 64; i++) { var c1 = t1.px[i], c2 = t2.px[i], c = over ? c2 || c1 : c1 || c2; if (!c) continue; if (add && c1 && c !== c1) c = (0xFF000000 | ((c & 0xFEFEFE) >>> 1) + ((c1 & 0xFEFEFE) >>> 1)) >>> 0; p.px[(y * 8 + (i >> 3)) * W + x * 8 + (i & 7)] = c; }
      }
      L.map = { c: p.done(), w: W, h: H, z: 16, x0: x0, y0: y0, id: id, sum: s, cells: m.slice(0), hid: secret(id, m, T, a[5], P), mag: P[0] & 128 };
    });
  }
  // かくし道：歩いて行けるのに，壁や木の絵が人の上にかぶさって見えないマス
  function secret(id, m, T, A, P) {
    if ((P[2] & 15) === 7 || (P[2] & 15) === 0) return []; var seen = {}, st = [], hid = {}, o = [], k; arrivals(id).concat([[DS.V.px, DS.V.py]], doors(id).map(function (d) { return [d.x, d.y]; })).forEach(function (q) { if (q[0] < 32 && q[1] < 32) st.push([q[0], q[1], 1], [q[0], q[1], 2]); });
    function tl(x, y) { return m[y * 256 + x] & 127; } while (st.length) { var q = st.pop(), x = q[0], y = q[1], z = q[2], key = y * 32 + x; if ((seen[key] || 0) & z) continue; seen[key] = (seen[key] || 0) | z; var a = A[tl(x, y) * 2], br = a & 4, zz = br ? z : a & 3; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var X = x + d[0], Y = y + d[1]; if (X < 0 || Y < 0 || X > 31 || Y > 31) return; var b = A[tl(X, Y) * 2]; if (br ? b & 3 & z : b & (zz | 4)) { if (zz & 1) st.push([X, Y, 1]); if (zz & 2) st.push([X, Y, 2]); } }); }
    for (k in seen) { var t = tl(k & 31, k >> 5), b1 = A[t * 2 + 1]; if (b1 & 0x88) continue; if ([0, 1, 2, 3].every(function (q) { return T[q * 256 + t * 2 + 1] & 0x20; })) hid[k] = b1 & 0x40 ? 2 : 1; }
    for (k in hid) { k = +k; if (hid[k] === 2 || hid[k - 1] && k & 31 || hid[k + 1] && (k + 1) & 31) o.push([k & 31, k >> 5]); }
    // 3マス続かない物（扉のわきなど）は 道ではない
    var G = {}, big = {}; o.forEach(function (q) { G[q[1] * 32 + q[0]] = 1; }); function near(k, f) { [-33, -32, -31, -1, 1, 31, 32, 33].forEach(function (d) { var n = k + d; if (G[n] && Math.abs((n & 31) - (k & 31)) < 2) f(n); }); } for (k in G) { k = +k; if (big[k] !== undefined) continue; var g = [k], i = 0; big[k] = false; while (i < g.length) near(g[i++], function (n) { if (big[n] === undefined) { big[n] = false; g.push(n); } }); if (g.length > 2) g.forEach(function (n) { big[n] = true; }); }
    return o.filter(function (q) { return big[q[1] * 32 + q[0]]; });
  }
  function idOf(kind, hi, n) { return kind < 3 ? 1000 + kind : n + (hi ? 256 : 0); }
  // ---- 世界の地図：ROM の圧縮したマスをほどき，話で変わる所を直し，1マス 4 点（月は 8 点）に縮める ----
  var worlds = {};
  function world(w) {
    var key = w + (L.sw(0x14) ? "a" : "") + (L.sw(0x0E) ? "b" : "") + (L.sw(0x30) ? "c" : ""); if (worlds[key]) { L.map = worlds[key]; return; } if (busy.map) return; busy.map = true;
    VR.many([[0x168000, 0x6C00], [0x148000 + w * 0x200, 0x200], [0x148600 + w * 256, 256], [0x148900 + w * 128, 128], [0x1D8000 + w * 0x2000, 0x2000]], function (a) {
      busy.map = false; if (!a) return; var N = w === 2 ? 64 : 256, Z = w === 2 ? 8 : 4, D = 16 / Z, M = new Uint8Array(N * N), b = a[0], base = [0x480, 0x4480, 0x6180][w], ptr = [0, 0x200, 0x400][w], x, y, i, k, pal = VR.rgb(a[3]), t = [];
      for (y = 0; y < N; y++) { var o = base + u16(b, ptr + y * 2); x = 0; while (x < N) { var v = b[o++]; if (v & 128) { for (k = b[o++] + 1; k > 0 && x < N; k--) M[y * N + x++] = v & 127; } else { M[y * N + x++] = v; if (w === 0 && !(v & 15) && v < 64) { var q = (v >> 4) * 3 + 0x70; for (k = 0; k < 3 && x < N; k++) M[y * N + x++] = q + k; } } } }
      if (w === 0) { var put = function (x, y, s) { s.forEach(function (v, i) { M[y * 256 + x + i] = v; }); }; if (L.sw(0x14)) { put(118, 57, [0x2D, 0x2E]); put(118, 58, [0x3D, 0x3E]); } if (L.sw(0x0E)) { put(97, 118, [0x13, 0x13, 0x13, 0x13, 0x13]); put(97, 119, [0x12, 0x13, 0x13, 0x13, 0x14]); put(97, 120, [0x13, 0x13, 0x13, 0x13, 0x13]); } if (!L.sw(0x30)) { put(106, 210, [0x13]); put(105, 211, [0x13, 0x13, 0x13]); put(104, 212, [0x13, 0x13, 0x13, 0x13, 0x13]); put(105, 213, [0x13, 0x13, 0x13]); put(106, 214, [0x13]); } }
      for (i = 0; i < 128; i++) { var c = new Uint32Array(Z * Z); for (k = 0; k < Z * Z; k++) { var r = 0, g = 0, u = 0; for (y = 0; y < D; y++) for (x = 0; x < D; x++) { var X = k % Z * D + x, Y = (k / Z | 0) * D + y, n = a[1][i + (X >> 3) * 128 + (Y >> 3) * 256], e = a[4][n * 32 + (Y & 7) * 4 + ((X & 7) >> 1)]; e = X & 1 ? e >> 4 : e & 15; var cc = pal[e + a[2][n] & 63]; r += cc & 255; g += cc >> 8 & 255; u += cc >> 16 & 255; } var d = D * D; c[k] = (0xFF000000 | (u / d | 0) << 16 | (g / d | 0) << 8 | (r / d | 0)) >>> 0; } t.push(c); }
      var p = VR.pic(N * Z, N * Z); for (i = 0; i < N * N; i++) { var s = t[M[i] & 127], xx = i % N * Z, yy = (i / N | 0) * Z; for (k = 0; k < Z * Z; k++) p.px[(yy + (k / Z | 0)) * N * Z + xx + k % Z] = s[k]; }
      worlds[key] = { c: p.done(), w: N * Z, h: N * Z, z: Z, x0: 0, y0: 0, id: 1000 + w, world: true, no: w, hid: [] }; if (DS.V.kind === w) L.map = worlds[key];
    });
  }
  function stale() { var M = L.map; if (!M || busy.st) return; if (M.world) { world(M.no); return; } busy.st = true; VR.many([[0x7E0CDB, 256], [0x7F5C71, 0x2000], [VR.REG, 8]], function (a) { busy.st = false; if (!a || M !== L.map || DS.V.bank || (a[2][5] & 7) !== 1) return; var s = 0, i, n = 0; for (i = 32; i < 256; i++) s += a[0][i]; for (i = 0; i < 0x2000; i++) if (i % 256 < 32 && a[1][i] !== M.cells[i]) { n = 1; break; } if (n || Math.abs(s - M.sum) > M.sum * 0.25) room(M.id); }); }
  // ---- 記録 ----
  var NAME = [0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 3, 0, 3, 6, 9, 1, 5, 2, 10, 11, 1, 12, 13], BOOK = { 1: [], 3: [2, 3, 4], 4: [5, 6], 6: [7], 8: [8], 9: [9], 10: [5, 6], 11: [0], 12: [5, 6], 16: [7], 17: [3, 4], 18: [12], 19: [10, 11] };
  function people() {
    if (busy.p) return; busy.p = true;
    DS.read(0x7E1000, 0x800, function (b) {
      busy.p = false; if (!b) return; var p = [], i, bad = false; for (i = 0; i < 5; i++) { var o = i * 64, c = b[o] & 31, lv = b[o + 2], mh = u16(b, o + 9); if (!c) continue; if (c > 22 || lv < 1 || lv > 99 || !mh || mh > 9999 || (b[o + 1] & 15) > 15) { bad = true; continue; }
        var q = R.lvup, lp = u16(q, (c - 1) * 2) - 0xB500 + (Math.min(lv, 69) - 1) * 5, need = c < 21 ? u16(q, lp + 3) + (q[lp + 2] >> 5) * 65536 : 0, xp = b[o + 0x37] | b[o + 0x38] << 8 | b[o + 0x39] << 16, base = b[o + 0x3D] | b[o + 0x3E] << 8 | b[o + 0x3F] << 16;
        p.push({ i: i, c: c, job: b[o + 1] & 15, back: !!(b[o + 1] & 128), lv: lv, st: b[o + 3], st2: b[o + 4], hp: u16(b, o + 7), mhp: mh, mp: u16(b, o + 11), mmp: u16(b, o + 13), atk: b[o + 0x1D], hits: b[o + 0x1B], def: b[o + 0x2A], mdef: b[o + 0x24], wear: [b[o + 0x33], b[o + 0x35], b[o + 0x30], b[o + 0x31], b[o + 0x32]], left: lv > 98 ? 0 : Math.max(0, base + need - xp), need: need, books: BOOK[c] || [], name: str(b, 0x500 + NAME[c] * 6, 6) || "？？？", stat: b.slice(o + 0x14, o + 0x19) }); }
      if (bad || !p.length) { if (!p.length) L.party = []; return; } p.forEach(function (m) { m.pos = m.i; }); p.sort(function (x, y) { return [1, 3, 0, 4, 2].indexOf(x.i) - [1, 3, 0, 4, 2].indexOf(y.i); }); L.raw = b; L.party = p;
      L.ships = [["チョコボ", 0x70F, -1], ["黒チョコボ", 0x712, -1], ["ホバー船", 0x718, 0x71B], ["エンタープライズ", 0x71C, 0x71F], ["ファルコン", 0x720, 0x723], ["魔導船", 0x724, 0x727]].map(function (s, i) { return { n: s[0], k: i + 1, on: b[s[1]] === 1, x: b[s[1] + 1], y: b[s[1] + 2], w: s[2] < 0 ? 0 : b[s[2]] }; }).filter(function (s) { return s.on && (s.x || s.y); });
    });
  }
  L.knows = function (book, s) { if (!L.raw) return false; for (var i = 0; i < 24; i++) if (L.raw[0x560 + book * 24 + i] === s) return true; return false; };
  L.spells = function (book) { var o = [], i; for (i = 0; i < 24 && L.raw; i++) { var s = L.raw[0x560 + book * 24 + i]; if (s && s < 72) o.push(s); } return o; };
  // これから レベルで覚える魔法
  L.next = function (m) { var o = []; m.books.forEach(function (k) { var r = seq(R.learn, 0, k), i; for (i = 0; i + 1 < r.length; i += 2) if (r[i] > m.lv && !L.knows(k, r[i + 1])) o.push({ lv: r[i], s: r[i + 1] }); }); return o.sort(function (a, b) { return a.lv - b.lv; }); };
  L.has = function (n) { if (!L.raw) return 0; for (var i = 0; i < 48; i++) if (L.raw[0x440 + i * 2] === n) return L.raw[0x441 + i * 2]; return 0; };
  L.cmdsOf = function (c) { var o = [], i; for (i = 0; i < 5; i++) { var v = R.cmds[(c - 1) * 5 + i]; if (v < 30) o.push(v); } return o; };
  L.metal = function (n) { return n > 0 && n < 176 && n !== 0x60 && !!(R.wear[n * 8] & 128); };
  L.mp = function (s) { return R.aprop[s * 6 + 5] & 127; };
  // ---- 戦い ----
  function fight() {
    if (busy.f) return; busy.f = true;
    VR.many([[0x7E2000, 0x680], [0x7E299C, 0x30], [0x7E3540, 13], [0x7E38EF, 1]], function (q) {
      busy.f = false; if (!q || DS.V.bank !== 2) return; var b = q[0], t = q[1], out = [], i, alive = 0, n = 0; L.moonAi = !!q[3][0];
      for (i = 0; i < 8; i++) { var o = 0x280 + i * 128, k = t[0x21 + i], id = k < 3 ? t[0x11 + k] : 255, mx = u16(b, o + 9); if (id > 223 || !mx || mx > 65530) continue; out.push({ slot: i, id: id, hp: u16(b, o + 7), mhp: mx, lv: b[o + 2], st: b[o + 3], st4: b[o + 6], egg: !!(b[o + 5] & 0x20), weak: b[o + 0x20], str: b[o + 0x25] | b[o + 0x26], kind: b[o + 0x40], gone: q[2][5 + i] !== 0 || t[0x19 + i] === 255 }); }
      for (i = 0; i < 5; i++) { if (!(b[i * 128] & 31) || q[2][i] || !u16(b, i * 128 + 9)) continue; n++; if (u16(b, i * 128 + 7) && !(b[i * 128 + 3] & 0xC0)) alive++; }
      if (out.length) L.had = true; if (out.length || L.foes.length) L.foes = out; L.lost = n > 0 && !alive;
    });
  }
  L.on = function () { return L.ready && L.party.length > 0 && !!L.seen; };
  var last = -1, still = 0, was = 0;
  L.tick = function (V, first) {
    age++; if (!L.ready) { if (age % 5 === 1) L.init(); return; } if (!L.rate && !busy.r) { busy.r = true; DS.read(0x0EC342, 383, function (b) { busy.r = false; L.rate = b; }); }
    if (first) { last = -1; L.foes = []; L.lost = false; was = 0; L.seen = false; L.party = []; L.raw = null; L.map = null; }
    L.fight = V.bank === 2; if (L.fight) { if (!was) { L.foes = []; L.lost = L.had = false; } was = 1; if (!L.raw) people(); if (L.raw) L.seen = true; if (age % 2 === 0) fight(); return; }
    if (age % 5 === 0 || first || !L.raw) people(); if (was) { was = 0; still = 0; } if (V.bank !== 0) { still = 0; return; }
    if (!L.party.length) { L.seen = false; L.map = null; last = -1; return; }
    var id = idOf(V.kind, V.under, V.map); if (V.kind > 3 || V.kind === 3 && id > 382) return; if (id !== last) { last = id; still = 0; L.map = null; L.id = id; L.chests = id < 1000 ? L.boxesOf(id) : []; L.exits = id < 1000 ? doors(id) : gates(id - 1000); }
    if (V.fade !== 15 || (V.mode & 7) !== (id < 1000 ? 1 : 7) || !L.raw) { if (still < 6) still = 0; return; } still++; L.seen = true;
    if (!L.map && still > 2 && still % 3 === 0 || L.map && !L.map.world && (still === 9 || still === 20)) (id < 1000 ? room : world)(id < 1000 ? id : id - 1000); else if (L.map && age % 14 === 0) stale();
  };
  L.R = R; return L;
})();
