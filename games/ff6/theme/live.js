/* ファイナルファンタジーVI：遊んでいるゲームのメモリ・VRAM・ROM から，字，似顔絵，地図，宝箱，敵の姿と数字，魔石の表を読む（素材のファイルは無い）．番地の確かめ方は NOTES.md
 *   LV.ready                … ROM の表を読み終えたか
 *   LV.enemy(番号)，LV.item，LV.magic，LV.esper，LV.blitz，LV.who(仲間)  … 名前（ゲームの字の番号を，ふつうの字に直した物）
 *   LV.big(場所の名前の番号, x, y, 高さ, 色, {a, max})   … 場所の名前をゲームの大きな字（漢字つき）で描く
 *   LV.face(仲間)，LV.pic(敵)，LV.epic(魔石)      … 絵（canvas）．できるまで null
 *   LV.map                  … {c 全体図, w, h（点）, z（1マスの点）, world, id}
 *   LV.party，LV.all，LV.foes，LV.chests，LV.exits，LV.sw(番号)，LV.have(品物) */
window.LV = (function () {
  "use strict";
  var L = { ready: false, map: null, chests: [], foes: [], party: [], all: [], exits: [], bag: null, near: [] }, R = {}, age = 0, busy = {};
  function u16(b, o) { return b[o] | b[o + 1] << 8; }
  var ROMS = { small: [0xC47FC0, 0x1000], big: [0xC494C0, 0x6B40], item: [0xE6F700, 0x900], magic: [0xED7400, 0x10E], ename: [0xED750E, 0xD8], attack: [0xED75E6, 0x578], mname: [0xCFC800, 0xC00], mprop: [0xCF0000, 0x3600], box: [0xED82F4, 0xB67], maps: [0xED8F00, 0x3580], title: [0xE68400, 0x310], door: [0xDFBB00, 0x1F00], gate: [0xEDF480, 0x980], mgfx: [0xD27000, 0x820], mpal: [0xD27820, 0x2A00], sten: [0xD2A820, 0xA04], genju: [0xE6F567, 0x129], blitz: [0xC47A40, 0x60], face: [0xED1D00, 0x3B60], fpal: [0xED5860, 0x260], ftile: [0xC051DA, 25], bonus: [0xCFFEAE, 0x88], wtrig: [0xC40000, 0x400], wev: [0xCA5E00, 0x900] };
  var romBusy = false;
  L.init = function () {
    if (romBusy || L.ready) return; romBusy = true; var ks = Object.keys(ROMS);
    VR.many(ks.map(function (k) { return ROMS[k]; }), function (a) {
      romBusy = false; if (!a) return; ks.forEach(function (k, i) { R[k] = a[i]; });
      var f = VR.pic(128, 128), one = [0, 0xFF303858, 0xFF303858, 0xFFFFFFFF], i; for (i = 0; i < 256; i++) VR.gb(f, R.small, i * 16, one, (i & 15) * 8, (i >> 4) * 8, 0, 0, true);
      L.sheet = f.done(); DS.font(L.sheet, { rows: ["", "", "", "", "", "\u0000\u0000\u00000123456789MHP", "", "", "", "", "", "", "", "\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000!\u0000?\u0000%/:"], daku: "none" });
      L.ready = true;
    });
  };
  // ---- 字 ----
  var KANA = "バばビびブぶベべボぼガがギぎグぐゲげゴごザざジじズずゼぜゾぞダだヂぢヅづデでドどヴパぱピぴプぷペぺポぽ0123456789MHPハはヒひフふヘへホほカかキきクくケけコこサさシしスすセせソそタたチちツつテてトとウうアあイいエえオおナなニにヌぬネねノのマまミみムむメめモもラらリりルるレれロろヤやユゆヨよワわンんヲをッっャゃュゅョょァーィ＿ゥ！ェ？ォ%/:「」。＋↑→↙×";
  function str(b, o, n) { var s = "", i; for (i = 0; i < n; i++) { var c = b[o + i]; if (c === 0xFF || c === 0xFE || c >= 0xE1 || c < 0x20) continue; s += c === 0xE0 ? "・" : KANA[c - 0x20] || ""; } return s; }
  var memo = {}; function me(k, f) { return k in memo ? memo[k] : (memo[k] = f()); }
  L.enemy = function (n) { return L.ready && n < 384 ? me("m" + n, function () { return str(R.mname, n * 8, 8); }) : ""; };
  L.item = function (n) { return L.ready && n < 255 ? me("i" + n, function () { return str(R.item, n * 9, 9); }) : ""; };
  L.magic = function (n) { return L.ready ? me("a" + n, function () { return str(R.magic, n * 5, 5); }) : ""; };
  L.esper = function (n) { return L.ready ? me("e" + n, function () { return str(R.ename, n * 8, 8); }) : ""; };
  L.blitz = function (n) { return L.ready ? me("b" + n, function () { return str(R.attack, (12 + n) * 8, 8); }) : ""; };
  L.bonus = function (n) { return L.ready && n < 17 ? me("o" + n, function () { return str(R.bonus, n * 8, 8); }) : ""; };
  L.who = function (c) { var b = L.names, k; if (!b) return ""; for (k = 0; k < 16; k++) if (b[k * 37] === c) return str(b, k * 37 + 2, 6); return ""; };
  L.icon = function (n, x, y, s) { if (!L.ready || n > 254) return; var c = R.item[n * 9], g = DS.g; if (c < 0xE3 || c > 0xF7) return; g.save(); g.imageSmoothingEnabled = false; g.drawImage(L.sheet, (c & 15) * 8, (c >> 4) * 8, 8, 8, x, y, s || 8, s || 8); g.restore(); };
  L.input = function (n) { var o = [], i; for (i = 0; i < 11 && R.blitz[n * 12 + i]; i++) o.push(R.blitz[n * 12 + i]); return o; };      // 1 A 2 B 3 X 4 Y 5 L 6 R 7↙ 8↓ 9↘ 10→ 11↗ 12↑ 13↖ 14←
  // 大きな字（場所の名前）：16×11．番号 0x100〜 が漢字
  function titleCodes(n) { return me("t" + n, function () { var p = 0xC0 + u16(R.title, n * 2), o = [], c; while (p < R.title.length && (c = R.title[p++])) { if (c >= 0x1C && c <= 0x1F) o.push((c - 0x1B) << 8 | R.title[p++]); else if (c >= 0x20) o.push(c); } return o; }); }
  var gly = {}; function glyph(c, col) {
    var k = c + col; if (gly[k]) return gly[k]; var p = VR.pic(16, 12), n = parseInt(col.slice(1), 16), ink = (0xFF000000 | (n & 255) << 16 | (n & 0xFF00) | n >> 16) >>> 0, y, x, o = (c - 32) * 22;
    for (y = 0; y < 11; y++) { var v = R.big[o + y * 2] | R.big[o + y * 2 + 1] << 8; for (x = 0; x < 16; x++) if (v >> (15 - x) & 1) p.px[y * 16 + x] = ink; } return (gly[k] = p.done());
  }
  L.titled = function (n) { return L.ready && n > 0 && n < 73 && titleCodes(n).length > 0; };
  L.big = function (n, x, y, h, col, o) {
    o = o || {}; if (!L.titled(n)) return 0; if (DS.lang !== "ja" && window.FF6 && FF6.PLACE[n]) { DK.fitx(FF6.PLACE[n], x, y, h * 0.86, col, o.a, o.max || 200, true); return DK.fitw(FF6.PLACE[n], h * 0.86); }
    var c = titleCodes(n), s = h / 12, w = c.length * 12 * s, i, g = DS.g, z; if (o.max && w > o.max) { z = o.max / w; } else z = 1; w *= z; if (o.a === "center") x -= w / 2; else if (o.a === "right") x -= w;
    x = Math.round(x * 3) / 3; g.save(); g.imageSmoothingEnabled = s % 1 !== 0 || z !== 1; for (i = 0; i < c.length; i++) { if (o.edge) [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (q) { g.drawImage(glyph(c[i], o.edge), x + i * 12 * s * z + q[0] * 0.8, y + q[1] * 0.8, 16 * s * z, 12 * s); }); g.drawImage(glyph(c[i], col), x + i * 12 * s * z, y, 16 * s * z, 12 * s); } g.restore(); return w;
  };
  // ---- 似顔絵・敵と魔石の姿 ----
  L.face = function (c) { if (!L.ready || c > 18) return null; return me("f" + c, function () { var p = VR.pic(40, 40), pal = VR.rgb(R.fpal.subarray(c * 32, c * 32 + 32)), i; for (i = 0; i < 25; i++) VR.sfc(p, R.face, c * 0x320, R.ftile[i], 4, pal, i % 5 * 8, (i / 5 | 0) * 8); return p.done(); }); };
  var pics = {}, want = 0;
  L.pic = function (id) {
    if (!L.ready || id >= 416) return null; if (pics[id]) return pics[id]; if (pics[id] === 0 || want > 1) return null; pics[id] = 0; want++;
    var o = id * 5, idx = R.mgfx[o] | (R.mgfx[o + 1] & 0x7F) << 8, three = R.mgfx[o + 1] & 0x80, large = R.mgfx[o + 2] & 0x80, pn = (R.mgfx[o + 2] & 3) << 8 | R.mgfx[o + 3], sn = R.mgfx[o + 4], N = large ? 16 : 8, S = R.sten, at = u16(S, large ? 2 : 0) - 0xA820 + sn * (large ? 32 : 8), i, cells = [], z = three ? 24 : 32;
    for (i = 0; i < N * N; i++) if (S[at + (i >> 3)] >> (7 - (i & 7)) & 1) cells.push(i); if (!cells.length) { want--; return null; }
    DS.read(0xE97000 + idx * 8, cells.length * z, function (b) {
      want--; if (!b) { delete pics[id]; return; } var p = VR.pic(N * 8, N * 8), pal = VR.rgb(R.mpal.subarray(pn * 16, pn * 16 + (three ? 16 : 32))), t = new Uint8Array(32), k, x0 = 99, y0 = 99, x1 = 0, y1 = 0;
      cells.forEach(function (c, j) { var s = b.subarray(j * z, j * z + z); if (three) { t.fill(0); t.set(s.subarray(0, 16)); for (k = 0; k < 8; k++) t[16 + k * 2] = s[16 + k]; } else t.set(s); VR.sfc(p, t, 0, 0, 4, pal, c % N * 8, (c / N | 0) * 8); x0 = Math.min(x0, c % N); y0 = Math.min(y0, c / N | 0); x1 = Math.max(x1, c % N + 1); y1 = Math.max(y1, (c / N | 0) + 1); });
      var full = p.done(), q = document.createElement("canvas"); q.width = (x1 - x0) * 8; q.height = (y1 - y0) * 8; q.getContext("2d").drawImage(full, -x0 * 8, -y0 * 8); pics[id] = q;
    }); return null;
  };
  // 魔石の姿．コマ割りのまま入っている物は，1つの姿だけを切り出す（イフリートは敵の絵，ジハードは出たあとの絵，ラグナロックは絵が無い）
  var CUT = { 10: [80, 80], 13: [96, 96], 14: [80, 96] }, cuts = {};
  L.epic = function (n) { if (n === 16) return null; if (cuts[n]) return cuts[n]; var c = L.pic(n === 1 ? 265 : n === 15 ? 413 : 384 + n); if (!c || !CUT[n]) return c; var q = document.createElement("canvas"); q.width = CUT[n][0]; q.height = CUT[n][1]; q.getContext("2d").drawImage(c, 0, 0); return (cuts[n] = q); };
  // ---- 表 ----
  L.foe = function (id) { var o = id * 32, e = R.mprop, t = 0x3000 + id * 4; return { hp: u16(e, o + 8), mp: u16(e, o + 10), xp: u16(e, o + 12), gil: u16(e, o + 14), lv: e[o + 16], flag: e[o + 18], absorb: e[o + 23], nul: e[o + 24], weak: e[o + 25], rare: e[t], steal: e[t + 1], rdrop: e[t + 2], drop: e[t + 3] }; };
  L.teach = function (n) { var o = n * 11, a = [], i; for (i = 0; i < 5; i++) if (R.genju[o + i * 2 + 1] < 54) a.push({ rate: R.genju[o + i * 2], m: R.genju[o + i * 2 + 1] }); return { list: a, bonus: R.genju[o + 10] }; };
  L.titleOf = function (m) { return m < 415 ? R.maps[m * 33] : 0; };
  // ---- 宝箱 ----
  function boxes(m) { var o = [], p = u16(R.box, m * 2), e = u16(R.box, m * 2 + 2), B = 0x340; for (; p + 5 <= e; p += 5) { var v = u16(R.box, B + p + 2); o.push({ x: R.box[B + p], y: R.box[B + p + 1], n: v & 0x1FF, kind: v >> 8 & 0xF8, c: R.box[B + p + 4], map: m }); } return o; }
  L.boxesOf = function (m) { return L.ready ? boxes(m) : []; };
  L.opened = function (c) { return !!(L.boxbits && L.boxbits[c.n >> 3] >> (c.n & 7) & 1); };
  L.sw = function (n) { return !!(L.bits && L.bits[n >> 3] >> (n & 7) & 1); };
  L.inside = function (c) { return c.kind === 0x80 ? c.c * 100 + " ギル" : c.kind === 0x40 ? L.item(c.c) : c.kind === 0x20 ? "てき！" : c.kind === 0x10 ? L.magic(c.c) : "からっぽ"; };
  // ---- 出入り口 ----
  function doors(m) {
    var o = [], p, e, i; function add(x, y, w, d) { var to = d & 0x1FF; o.push({ x: x, y: y, to: to, t: to < 415 && d & 0x800 ? L.titleOf(to) : 0, w: w }); }
    for (p = u16(R.door, m * 2), e = u16(R.door, m * 2 + 2); p < e && p + 6 <= R.door.length; p += 6) add(R.door[p], R.door[p + 1], 0, u16(R.door, p + 2));
    for (p = u16(R.gate, m * 2) , e = u16(R.gate, m * 2 + 2); p < e; p += 7) { i = p; if (i + 7 > R.gate.length) break; var n = R.gate[i + 2], v = n & 0x80; n &= 0x7F; add(R.gate[i] + (v ? 0 : n / 2), R.gate[i + 1] + (v ? n / 2 : 0), n, u16(R.gate, i + 3)); }
    return o;
  }
  // 世界の地図の「踏むと話が動く」場所のうち，場所へ入る物（フィガロ城など）
  function events(m) { var o = [], p = u16(R.wtrig, m * 2), e = u16(R.wtrig, m * 2 + 2); for (; p < e && p + 5 <= R.wtrig.length; p += 5) { var a = (R.wtrig[p + 2] | R.wtrig[p + 3] << 8 | R.wtrig[p + 4] << 16) - 0x5E00, i; if (a < 0 || a > R.wev.length - 20) continue; for (i = 0; i < 16; i++) if (R.wev[a + i] === 0xD2 || R.wev[a + i] === 0xD3) { var to = u16(R.wev, a + i + 1) & 0x1FF; if (to > 2 && to < 415 && L.titleOf(to)) o.push({ x: R.wtrig[p], y: R.wtrig[p + 1], to: to, t: L.titleOf(to), w: 0 }); break; } } return o; }
  function uniq(a) { var o = []; a.forEach(function (d) { if (!o.some(function (q) { return q.t === d.t && Math.abs(q.x - d.x) < 6 && Math.abs(q.y - d.y) < 6; })) o.push(d); }); return o; }
  // ---- 町・洞窟の全体図（いまの RAM のマス＋VRAM の絵＋いまの色） ----
  function room(id) {
    if (busy.map) return; busy.map = true;
    VR.many([[0x7F0000, 0x8000], [0x7FC000, 0x1000], [VR.VRAM, 0x6000], [VR.PAL, 256], [0x7E0086, 4], [0x7E0520, 0x21], [0x7E0082, 3], [VR.REG + 0x2C, 6], [0x7F8000, 0x4000], [0x7FD000, 64], [VR.VRAM + 0x6000, 0x1000], [0x7E008A, 2]], function (a) {
      busy.map = false; if (!a || (u16(a[6], 0) !== id) || a[6][2] || DS.V.bank !== 0xC0) return; var W = a[4][0] + 1, H = Math.min(64, a[4][1] + 1), W2 = a[4][2], H2 = a[4][3], P = a[5]; if (P[30] && P[30] + 1 < W) W = P[30] + 1; if (P[31] && P[31] + 1 < H) H = P[31] + 1;
      var pal = VR.rgb(a[3]), sum = 0, i, p = VR.pic(W * 16, H * 16), ox = P[0x12] << 24 >> 24, oy = P[0x13] << 24 >> 24; for (i = 0; i < 256; i++) sum += a[3][i]; if (sum < 900) return; pal[0] = pal[0] || 0xFF000000; p.px.fill(pal[0]);
      function set(f) { var t = {}; return function (n) { if (n in t) return t[n]; var q = { w: 16, h: 16, px: new Uint32Array(256) }, any = false, k; for (k = 0; k < 4; k++) { var e = u16(a[1], f + n * 2 + k * 512); if ((e & 1023) < 768) VR.sfc(q, a[2], 0, e, 4, pal, (k & 1) * 8, (k >> 1) * 8); } for (k = 0; k < 256; k++) if (q.px[k]) { any = true; break; } return (t[n] = any ? q.px : null); }; }
      function sea(half) {      // 水面・雲：奥の背景に，BG3 を色で重ねる場面
        var t = {}, x, y, k; for (y = 0; y < H; y++) for (x = 0; x < W; x++) { var n = a[8][(y & a[11][1] & 63) * 256 + (x & a[11][0])], q = t[n]; if (!q) { q = t[n] = { w: 16, h: 16, px: new Uint32Array(256) }; for (k = 0; k < 4; k++) VR.sfc(q, a[10], 0, (n & 63) * 4 + k | (a[9][n & 63] & 0x1C) << 8 | (n & 0xC0) << 8, 2, pal, ((k & 1) ^ (n >> 6 & 1)) * 8, ((k >> 1) ^ (n >> 7)) * 8); }
          for (k = 0; k < 256; k++) { var c = q.px[k]; if (!c) continue; var o = (y * 16 + (k >> 4)) * p.w + x * 16 + (k & 15), b = p.px[o], r = (b & 255) + (c & 255), g = (b >> 8 & 255) + (c >> 8 & 255), u = (b >> 16 & 255) + (c >> 16 & 255); if (half) { r >>= 1; g >>= 1; u >>= 1; } p.px[o] = (0xFF000000 | Math.min(255, u) << 16 | Math.min(255, g) << 8 | Math.min(255, r)) >>> 0; } }
      }
      function lay(base, f, wm, hm, dx, dy) { var t = set(f), x, y; for (y = 0; y < H; y++) for (x = 0; x < W; x++) { var n = a[0][base + ((y + dy) & hm) * 256 + ((x + dx) & wm)], q = t(n); if (!q) continue; for (var r = 0; r < 16; r++) for (var c = 0, o = (y * 16 + r) * p.w + x * 16, s = r * 16; c < 16; c++) if (q[s + c]) p.px[o + c] = q[s + c]; } }
      if (a[7][0] & 2 || a[7][1] & 2) lay(0x4000, 0x800, W2, H2 & 63, ox, oy); if ((a[7][5] & 0x82) === 2 && a[7][1] & 4) sea(a[7][5] & 0x40); lay(0, 0, a[4][0], a[4][1] & 63, 0, 0);
      var old = L.map; L.map = { c: p.done(), w: W * 16, h: H * 16, z: 16, id: id, sum: sum, cells: a[0].slice(0, 0x4000), title: P[0], first: old && old.id === id ? old.first : DS.tick };
    });
  }
  function world(id) {
    if (busy.map) return; busy.map = true;
    VR.many([[0x7F0000, 0x10000], [0x7E6F50, 0x400], [VR.VRAM, 0x8000], [VR.PAL, 512], [0x7E1503, 1], [0x7E1F64, 2]], function (a) {
      busy.map = false; if (!a || a[4][0] !== 0xEE) return; var pal = VR.rgb(a[3]), i, sum = 0, Z = 4, p = VR.pic(256 * Z, 256 * Z), t = []; for (i = 0; i < 256; i++) sum += a[3][i]; if (sum < 900) return;
      for (i = 0; i < 256; i++) { var q = new Uint32Array(Z * Z); for (var j = 0; j < Z * Z; j++) { var r = 0, g = 0, b = 0, sx = (j % Z) * 4, sy = (j / Z | 0) * 4; for (var k = 0; k < 16; k++) { var x = sx + (k & 3), y = sy + (k >> 2), n = a[1][i * 4 + (x >> 3) + (y >> 3) * 2], c = pal[a[2][(n * 64 + (y & 7) * 8 + (x & 7)) * 2 + 1]]; r += c & 255; g += c >> 8 & 255; b += c >> 16 & 255; } q[j] = (0xFF000000 | (b >> 4) << 16 | (g >> 4) << 8 | r >> 4) >>> 0; } t.push(q); }
      for (i = 0; i < 65536; i++) { var u = t[a[0][i]], X = (i & 255) * Z, Y = (i >> 8) * Z; for (var h = 0; h < Z * Z; h++) p.px[(Y + (h / Z | 0)) * p.w + X + h % Z] = u[h]; }
      var old = L.map; L.map = { c: p.done(), w: 256 * Z, h: 256 * Z, z: Z, id: id, world: true, sum: sum, title: 0, first: old && old.id === id ? old.first : DS.tick };
    });
  }
  function stale() { var M = L.map; if (!M || busy.st) return; busy.st = true; VR.many(M.world ? [[VR.PAL, 256]] : [[VR.PAL, 256], [0x7F0000, 0x4000]], function (a) { busy.st = false; if (!a || M !== L.map || DS.V.bank !== (M.world ? 0xEE : 0xC0)) return; var s = 0, i, n = 0; for (i = 0; i < 256; i++) s += a[0][i]; if (a[1]) for (i = 0; i < 0x4000; i++) if (a[1][i] !== M.cells[i]) { n = 1; break; } if (n || Math.abs(s - M.sum) > M.sum * 0.12) (M.world ? world : room)(M.id); }); }
  // ---- 記録（仲間・持ち物・魔石・話の印） ----
  function people() {
    if (busy.p) return; busy.p = true;
    DS.read(0x7E1600, 0xA00, function (b) {
      busy.p = false; if (!b) return; L.names = b.subarray(0, 0x250); L.raw = b; L.bits = b.subarray(0x880, 0x960); L.boxbits = b.subarray(0x840, 0x880); L.owned = b[0x469] | b[0x46A] << 8 | b[0x46B] << 16 | b[0x46C] << 24; L.gil = b[0x260] | b[0x261] << 8 | b[0x262] << 16; L.blitzes = b[0x728]; L.swords = b[0x6F7];
      var party = [], all = [], cur = b[0x46D] & 7, avail = u16(b, 0x8DE) & 0x3FFF, i; for (i = 0; i < 16; i++) { var o = i * 37, f = b[0x250 + i], lv = b[o + 8]; if (!(f & 0x40) && !(avail >> i & 1) || lv < 1 || lv > 99 || b[o] > 40) continue; var m = { i: i, c: b[o], lv: lv, hp: u16(b, o + 9), mhp: boost(u16(b, o + 11)), mp: u16(b, o + 13), mmp: boost(u16(b, o + 15)), st: b[o + 20], es: b[o + 30] < 27 ? b[o + 30] : -1, cmd: [b[o + 22], b[o + 23], b[o + 24], b[o + 25]], pos: f >> 3 & 3, on: (f & 0x47) === (0x40 | cur) && cur > 0, gear: b.subarray(o + 31, o + 37), name: str(b, o + 2, 6) }; all.push(m); if (m.on) party.push(m); }
      party.sort(function (p, q) { return p.pos - q.pos; }); L.party = party.slice(0, 4); L.all = all; L.have = function (n) { for (var k = 0; k < 256; k++) if (b[0x269 + k] === n && b[0x369 + k]) return b[0x369 + k]; return 0; };
    });
  }
  function boost(v) { var h = v & 0x3FFF; return Math.min(9999, h + [0, h >> 2, h >> 1, h >> 3][v >> 14]); }
  L.know = function (i, m) { return L.raw && i < 12 ? L.raw[0x46E + i * 54 + m] : 0; };      // 覚えた割合．255 で覚えた
  // ---- 戦い ----
  function fight() {
    if (busy.f) return; busy.f = true;
    VR.many([[0x7E3000, 0xF00], [0x7E2EAE, 0x80], [0x7E617A, 4]], function (q) { busy.f = false; if (!q || DS.V.bank !== 0xC1) return; var b = q[0], out = [], i, w = function (a, k) { return u16(b, a - 0x3000 + k); }, B = function (a, k) { return b[a - 0x3000 + k]; };
      for (i = 0; i < 6; i++) { var k = 8 + i * 2, id = w(0x33A8, k), hp = w(0x3BF4, k), mx = w(0x3C1C, k); if (id >= 384 || !mx || !(B(0x3AA0, k) & 1)) continue; out.push({ slot: i, id: id, hp: hp, mhp: mx, lv: B(0x3B18, k), weak: B(0x3BE0, k), half: B(0x3BE1, k), absorb: B(0x3BCC, k), nul: B(0x3BCD, k), rare: B(0x3308, k), steal: B(0x3309, k), st: B(0x3EE4, k), show: q[2][1] >> i & 1 }); }
      var ch = [], alive = 0; for (i = 0; i < 4; i++) { if (!(B(0x3AA0, i * 2) & 1)) continue; var h = w(0x3BF4, i * 2), s = B(0x3EE4, i * 2); ch.push({ slot: i, c: B(0x3ED8, i * 2), hp: h, mhp: w(0x3C1C, i * 2), mp: w(0x3C08, i * 2), st: s }); if (h && !(s & 0xC2)) alive++; }
      L.fighters = ch; if (out.length || L.foes.length) L.foes = out; L.lost = ch.length > 0 && !alive; });
  }
  L.on = function (V) { return L.ready && L.party.length > 0 && (V.bank === 0xC0 || V.bank === 0xEE || V.bank === 0xC1 || V.bank === 0xC3); };
  var last = -1, still = 0, was = 0;
  L.tick = function (V, first) {
    age++; if (!L.ready) { if (age % 5 === 1) L.init(); return; } if (first) { last = -1; L.foes = []; L.lost = false; was = 0; }
    var field = V.bank === 0xC0, over = V.bank === 0xEE; L.fight = V.bank === 0xC1;
    if (field || over || V.bank === 0xC3 || !L.raw) { if (age % 5 === 0 || first || !L.raw) people(); } else if (!L.fight) { if (age % 20 === 0) people(); }
    if (L.fight) { if (!was) { L.foes = []; L.lost = false; } was = 1; if (age % 2 === 0) fight(); return; } if (was) { was = 0; still = 0; }
    var id = over ? V.dest & 1 ? 1 : V.dest & 2 ? 2 : 0 : field ? V.map & 0x1FF : last; if (!field && !over) { still = 0; return; }
    if (id !== last) { last = id; still = 0; L.map = null; L.chests = id < 415 ? boxes(id) : []; L.exits = uniq(doors(id).concat(id < 2 ? events(id) : [])); }
    if (over ? V.wfade < 8 : V.load || V.fade < 0x80) { if (still < 6) still = 0; return; } still++;
    if (!L.map && still > 3 && still % 3 === 0 || L.map && (still === 9 || still === 20)) (over ? world : room)(id); else if (L.map && age % 14 === 0) stale();
  };
  L.R = R; return L;
})();
