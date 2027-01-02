/* ファイナルファンタジーV：遊んでいるゲームのメモリ・VRAM・ROM から，字，仲間のジョブ姿，地図，宝箱，敵の姿と数字，アビリティ・青魔法の表を読む（素材のファイルは無い）．番地の確かめ方は NOTES.md
 *   LV.enemy(番号)，LV.item，LV.attack，LV.job，LV.abil  … 名前　LV.big(場所の名前の番号, …) … 場所の名前をゲームの漢字で
 *   LV.man(仲間, ジョブ) … 仲間の姿 16×24　LV.pic(敵) … 敵の姿
 *   LV.map … {c 全体図, w, h, z（1マスの点）, x0, y0, world, id}　LV.party，LV.foes，LV.chests，LV.exits，LV.sw(番号)，LV.blue(番号)，LV.users(青魔法) */
window.LV = (function () {
  "use strict";
  var L = { ready: false, map: null, chests: [], foes: [], party: [], exits: [] }, R = {}, age = 0, busy = {};
  function u16(b, o) { return b[o] | b[o + 1] << 8; }
  var ROMS = { small: [0xD1F000, 0x1000], kbig: [0xC3EB00, 0x1300], jbig: [0xDBD000, 0x2800], item: [0xD11380, 0x900], attack: [0xD11E8A, 0x5F0], magic: [0xD11C80, 0x20A], mname: [0xD05C00, 0xC00], job: [0xD15600, 0xB0], cmd: [0xD15800, 0x1E0], pas: [0xD16200, 0x108], mprop: [0xD00000, 0x3000], mitem: [0xD05000, 0x600], mctl: [0xD05600, 0x600], ai: [0xD09C00, 0x2C00], box: [0xD13000, 0x600], maps: [0xCE9C00, 0x3400], title: [0xD07000, 0x670], door: [0xCE36C0, 0x2220], mgfx: [0xD4B180, 0x780], mpal: [0xCED000, 0x2280], sten: [0xD0D000, 0xBE0], abil: [0xD152C0, 0x16C], ppal: [0xD4A3C0, 0xDC0], wtile: [0xCFF0C0, 0xF00], wptr: [0xCFE000, 0xA00], wmod: [0xC0726C, 0x500], grp: [0xD06800, 0x800], bat: [0xD03000, 0x2000], wgrp: [0xD07A00, 0xA00] };
  var romBusy = false;
  L.init = function () {
    if (romBusy || L.ready) return; romBusy = true; var ks = Object.keys(ROMS);
    VR.many(ks.map(function (k) { return ROMS[k]; }), function (a) {
      romBusy = false; if (!a) return; ks.forEach(function (k, i) { R[k] = a[i]; });
      var f = VR.pic(128, 128), one = [0xFF102048, 0, 0xFFB0B8D0, 0xFFFFFFFF], i; for (i = 0; i < 256; i++) VR.gb(f, R.small, i * 16, i > 226 && i < 245 ? one : [0, 0, one[2], one[3]], (i & 15) * 8, (i >> 4) * 8); L.sheet = f.done(); learn(); L.ready = true;
    });
  };
  // ---- 字 ----
  var KANA = "バばビびブぶベべボぼガがギぎグぐゲげゴごザざジじズずゼぜゾぞダだヂぢヅづデでドどヴパぱピぴプぷペぺポぽ0123456789mhpハはヒひフふヘへホほカかキきクくケけコこサさシしスすセせソそタたチちツつテてトとウうアあイいエえオおナなニにヌぬネねノのマまミみムむメめモもラらリりルるレれロろヤやユゆヨよワわンんヲをッっャゃュゅョょァーィ＿ゥ！ェ？ォ%/:「」。ABXYLREHMPSCT←→＋";
  function str(b, o, n) { var s = "", i; for (i = 0; i < n; i++) { var c = b[o + i]; if (c === 0xFF || c === 0xFE || c > 0xE2 || c < 0x20) { if (c === 0xF5) s += "U"; continue; } s += KANA[c - 0x20] || ""; } return s; }
  var memo = {}; function me(k, f) { return k in memo ? memo[k] : (memo[k] = f()); }
  L.enemy = function (n) { return L.ready && n < 384 ? me("m" + n, function () { return str(R.mname, n * 8, 8); }) : ""; };
  L.item = function (n) { return L.ready && n > 0 && n < 256 ? me("i" + n, function () { return str(R.item, n * 9, 9); }) : ""; };
  L.attack = function (n) { return L.ready ? me("a" + n, function () { return str(R.attack, (n - 87) * 9, 9); }) : ""; };      // 0x82〜0x9F が青魔法
  L.magic = function (n) { return L.ready ? me("g" + n, function () { return str(R.magic, n * 6, 6); }) : ""; };
  L.job = function (n) { return L.ready ? me("j" + n, function () { return str(R.job, n * 8, 8); }) : ""; };
  var RANK = [[0x26, 6], [0x2C, 6], [0x32, 6], [0x38, 6], [0x3E, 5], [0x43, 3]];
  L.abil = function (n) { return L.ready ? me("b" + n, function () { if (n > 127) return str(R.pas, (n - 128) * 8, 8); var s = str(R.cmd, n * 5, 5); RANK.forEach(function (r) { if (n >= r[0] && n < r[0] + r[1]) s += " LV" + (n - r[0] + 1); }); return s; }) : ""; };
  L.icon = function (n, x, y, s) { if (!L.ready || !n || n > 255) return; var c = R.item[n * 9], g = DS.g; if (c < 0xE3 || c > 0xF4) return; g.save(); g.imageSmoothingEnabled = false; g.drawImage(L.sheet, (c & 15) * 8, (c >> 4) * 8, 8, 8, x, y, s || 8, s || 8); g.restore(); };
  function titleCodes(n) { return me("t" + n, function () { var p = 0x200 + u16(R.title, n * 2), e = n < 163 ? 0x200 + u16(R.title, n * 2 + 2) : p + 3, o = [], c; while (p < e) { c = R.title[p++]; if (c === 0x1E || c === 0x1F) o.push((c - 0x1D) << 8 | R.title[p++]); else if (c >= 0x20 && c < 0xEB) o.push(c); } return o; }); }
  var gly = {}; function glyph(c, col) {
    var k = c + col; if (gly[k]) return gly[k]; var p = VR.pic(16, 12), n = parseInt(col.slice(1), 16), ink = (0xFF000000 | (n & 255) << 16 | (n & 0xFF00) | n >> 16) >>> 0, y, x, b = c > 255 ? R.jbig : R.kbig, o = c > 255 ? (c - 256) * 24 : (c - 32) * 24;
    for (y = 0; y < 12; y++) { var v = b[o + y] << 8 | b[o + y + 12]; for (x = 0; x < 16; x++) if (v >> (15 - x) & 1) p.px[y * 16 + x] = ink; } return (gly[k] = p.done());
  }
  L.titled = function (n) { return L.ready && n > 0 && n < 164 && titleCodes(n).length > 0; };
  L.big = function (n, x, y, h, col, o) {
    o = o || {}; if (!L.titled(n)) return 0; if (DS.lang !== "ja" && window.FF5 && FF5.PLACE[n]) { DK.fitx(FF5.PLACE[n], x, y, h * 0.86, col, o.a, o.max || 200, true); return DK.fitw(FF5.PLACE[n], h * 0.86); }
    var c = titleCodes(n), s = h / 12, w = c.length * 12 * s, i, g = DS.g, z; if (o.max && w > o.max) { z = o.max / w; } else z = 1; w *= z; if (o.a === "center") x -= w / 2; else if (o.a === "right") x -= w;
    x = Math.round(x * 3) / 3; g.save(); g.imageSmoothingEnabled = s % 1 !== 0 || z !== 1; for (i = 0; i < c.length; i++) { if (o.edge) [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (q) { g.drawImage(glyph(c[i], o.edge), x + i * 12 * s * z + q[0] * 0.8, y + q[1] * 0.8, 16 * s * z, 12 * s); }); g.drawImage(glyph(c[i], col), x + i * 12 * s * z, y, 16 * s * z, 12 * s); } g.restore(); return w;
  };
  // ---- 仲間・敵の姿 ----
  var men = {};
  L.man = function (c, j) { if (!L.ready || c > 4 || j > 21) return null; var k = c * 22 + j; if (men[k]) return men[k]; if (men[k] === 0) return null; men[k] = 0; DS.read(0xD20000 + k * 1536, 192, function (b) { if (!b) { delete men[k]; return; } var p = VR.pic(16, 24), pal = VR.rgb(R.ppal.subarray(k * 32, k * 32 + 32)), i; for (i = 0; i < 6; i++) VR.sfc(p, b, 0, i, 4, pal, (i & 1) * 8, (i >> 1) * 8); men[k] = p.done(); }); return null; };
  var pics = {}, want = 0;
  L.pic = function (id) {
    if (!L.ready || id >= 384) return null; if (pics[id]) return pics[id]; if (pics[id] === 0 || want > 1) return null; pics[id] = 0; want++;
    var o = id * 5, idx = (R.mgfx[o] & 0x7F) << 8 | R.mgfx[o + 1], three = R.mgfx[o] & 0x80, large = R.mgfx[o + 2] & 0x80, pn = (R.mgfx[o + 2] & 3) << 8 | R.mgfx[o + 3], sn = R.mgfx[o + 4], N = large ? 16 : 8, S = R.sten, at = u16(S, large ? 2 : 0) - 0xD000 + sn * (large ? 32 : 8), i, cells = [], z = three ? 24 : 32;
    for (i = 0; i < N * N; i++) if (S[at + (i >> 3)] >> (7 - (i & 7)) & 1) cells.push(i); if (!cells.length) { want--; return null; }
    DS.read(0xD50000 + idx * 8, cells.length * z, function (b) {
      want--; if (!b) { delete pics[id]; return; } var p = VR.pic(N * 8, N * 8), pal = VR.rgb(R.mpal.subarray(pn * 16, pn * 16 + (three ? 16 : 32))), t = new Uint8Array(32), k, x0 = 99, y0 = 99, x1 = 0, y1 = 0;
      cells.forEach(function (c, j) { var s = b.subarray(j * z, j * z + z); if (three) { t.fill(0); t.set(s.subarray(0, 16)); for (k = 0; k < 8; k++) t[16 + k * 2] = s[16 + k]; } else t.set(s); VR.sfc(p, t, 0, 0, 4, pal, c % N * 8, (c / N | 0) * 8); x0 = Math.min(x0, c % N); y0 = Math.min(y0, c / N | 0); x1 = Math.max(x1, c % N + 1); y1 = Math.max(y1, (c / N | 0) + 1); });
      var occ = {}, gap = 0, cut = -1, k2; cells.forEach(function (c) { occ[c % N] = (occ[c % N] || 0) + 1; }); for (k2 = x0; k2 < x1; k2++) { if (occ[k2]) { if (gap > 2) cut = k2; gap = 0; } else gap++; } if (cut > 0) { var lf = 0, rt = 0; for (k2 = x0; k2 < x1; k2++) if (k2 < cut) lf += occ[k2] || 0; else rt += occ[k2] || 0; if (lf * 4 < rt) x0 = cut; else if (rt * 4 < lf) { x1 = cut; while (!occ[x1 - 1]) x1--; } }      // はなれた小さな部品は落とす
      var full = p.done(), q = document.createElement("canvas"); q.width = (x1 - x0) * 8; q.height = (y1 - y0) * 8; q.getContext("2d").drawImage(full, -x0 * 8, -y0 * 8); pics[id] = q;
    }); return null;
  };
  // ---- 表 ----
  L.foe = function (id) { var o = id * 32, e = R.mprop, t = id * 4; return { hp: u16(e, o + 8), xp: u16(e, o + 12), gil: u16(e, o + 14), nul: e[o + 17], absorb: e[o + 21], weak: e[o + 23], kind: e[o + 24], lv: e[o + 31], rare: R.mitem[t], steal: R.mitem[t + 1], rdrop: R.mitem[t + 2], drop: R.mitem[t + 3] }; };
  L.need = function (j) { var p = u16(R.abil, j * 2) - 0x52C0, n = R.abil[0x2A + j], o = [], i; for (i = 0; i < n && p >= 0; i++) o.push({ abp: u16(R.abil, p + i * 3), id: R.abil[p + i * 3 + 2] }); return o; };
  L.titleOf = function (m) { return m < 512 ? R.maps[m * 26 + 2] : 0; };
  // だれが青魔法を使うか：敵の動きの台本と，あやつったときの技の表から
  var uses = {}, ctls = {}, land = {};
  function learn() {
    var i, x, k; function put(o, a, m) { if (a > 0x81 && a < 0xA0) { o = o[a] = o[a] || []; if (o.indexOf(m) < 0) o.push(m); } }
    var ps = []; for (i = 0; i < 384; i++) ps.push(u16(R.ai, i * 2) - 0x9C00); var ends = ps.slice().sort(function (a, b) { return a - b; });
    for (i = 0; i < 384; i++) { var p = ps[i], e = ends.filter(function (v) { return v > p; })[0] || 0x2C00, act = false; if (p < 0x300) continue; while (p < e) { x = R.ai[p]; if (!act) { if (x === 0xFE) { act = true; p++; } else if (x === 0xFF) break; else p += 4; } else if (x === 0xFD) { if (R.ai[p + 1] < 0xF0) for (k = 1; k < 4; k++) put(uses, R.ai[p + k], i); else if (R.ai[p + 1] === 0xF3) put(uses, R.ai[p + 3], i); p += 4; } else if (x >= 0xFE) { act = false; p++; } else { put(uses, x, i); p++; } } }
    for (i = 0; i < 1536; i++) put(ctls, R.mctl[i], i >> 2);
    for (i = 0; i < 768; i++) { var g = u16(R.wgrp, i * 2); if (g > 255) continue; for (k = 0; k < 4; k++) { var b = u16(R.grp, g * 8 + k * 2) * 16; for (x = 4; x < 12; x++) if (R.bat[b + x] < 255) land[R.bat[b + x]] = (land[R.bat[b + x]] || 0) | 1 << (i >> 8); } }
  }
  L.users = function (a) { var o = (uses[a] || []).filter(function (m) { return L.enemy(m) && L.pic(m) !== undefined; }).map(function (m) { return { id: m, ctl: false }; }); (ctls[a] || []).forEach(function (m) { if (L.enemy(m) && !o.some(function (q) { return q.id === m; })) o.push({ id: m, ctl: true }); }); var seen = {}; return o.filter(function (q) { var n = L.enemy(q.id); if (seen[n]) return false; seen[n] = 1; q.land = land[q.id] || 0; q.boss = q.id > 255; return true; }).sort(function (p, q) { return p.boss - q.boss || p.ctl - q.ctl || L.foe(p.id).lv - L.foe(q.id).lv; }); };
  L.blues = function (id) { var o = [], a; for (a = 0x82; a < 0xA0; a++) if ((uses[a] || []).indexOf(id) >= 0) o.push({ a: a, ctl: false }); else if ((ctls[a] || []).indexOf(id) >= 0) o.push({ a: a, ctl: true }); return o; };
  L.blue = function (a) { return !!(L.raw && L.raw[0x450 + (a >> 3)] >> (7 - (a & 7)) & 1); };
  // ---- 宝箱・出入り口 ----
  function boxes(m) { var o = [], p = R.box[m], e = R.box[m + 1], B = 0x210; for (; p < e; p++) { var q = B + p * 4; o.push({ x: R.box[q] & 63, y: R.box[q + 1] & 63, n: p, kind: R.box[q + 2], c: R.box[q + 3], map: m }); } return o; }
  L.boxesOf = function (m) { return L.ready ? boxes(m) : []; };
  L.opened = function (c) { return !!(L.raw && L.raw[0x4D4 + (c.n >> 3)] >> (c.n & 7) & 1); };
  L.sw = function (n) { return !!(L.raw && L.raw[0x514 + (n >> 3)] >> (n & 7) & 1); };
  L.inside = function (c) { var k = c.kind, sp = k & 0x80 ? k & 0x40 : (k & 0xE0) === 0x20; if (!(k & 0xE0)) return c.c * [1, 10, 100, 1000, 10000, 1, 1, 1][k & 7] + " ギル"; return (sp ? L.magic(c.c) : L.item(c.c)) + (k & 0x80 ? "＋てき！" : ""); };
  function doors(m) { var o = [], p = u16(R.door, m * 2), e = u16(R.door, m * 2 + 2); for (; p < e && p + 6 <= R.door.length; p += 6) { var to = u16(R.door, p + 2) & 0x3FF; o.push({ x: R.door[p], y: R.door[p + 1], to: to, t: to > 4 && (m < 5 || R.door[p + 3] & 8) ? L.titleOf(to) : 0 }); } var u = []; o.forEach(function (d) { if (!u.some(function (q) { return q.t === d.t && Math.abs(q.x - d.x) < 5 && Math.abs(q.y - d.y) < 5; })) u.push(d); }); return u; }
  // ---- 町・洞窟の全体図 ----
  function room(id) {
    if (busy.map) return; busy.map = true;
    VR.many([[0x7F0000, 0x3000], [0x7F6E22, 0x800], [VR.VRAM, 0xA000], [VR.PAL, 256], [0x7E110C, 26], [0x7E0AD4, 4], [VR.REG + 0x2C, 6]], function (a) {
      busy.map = false; if (!a || u16(a[5], 0) !== id || DS.V.bank !== 0xC0 || (DS.V.mode & 7) !== 1) return; var pal = VR.rgb(a[3]), sum = 0, i, m = a[0], P = a[4]; for (i = 0; i < 256; i++) sum += a[3][i]; if (sum < 900) return;
      // まわりの同じ絵だけの所を切り落とす
      var K = {}, x, y, x0 = 0, y0 = 0, x1 = 64, y1 = 64, on = (a[6][0] | a[6][1]) & 2; function key(x, y) { return m[y * 64 + x] << 8 | m[4096 + y * 64 + x]; } for (y = 0; y < 5; y++) for (x = 0; x < 5; x++) { K[key(x, y)] = 1; }
      function row(y) { for (var x = 0; x < 64; x++) if (!K[key(x, y)]) return false; return true; } function col(x) { for (var y = 0; y < 64; y++) if (!K[key(x, y)]) return false; return true; }
      while (y0 < 40 && row(y0)) y0++; while (y1 > y0 + 14 && row(y1 - 1)) y1--; while (x0 < 40 && col(x0)) x0++; while (x1 > x0 + 18 && col(x1 - 1)) x1--; x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(64, x1 + 1); y1 = Math.min(64, y1 + 1);
      var W = x1 - x0, H = y1 - y0, p = VR.pic(W * 16, H * 16), t = {}, b; p.px.fill(pal[0]); function tile(n) { if (n in t) return t[n]; var q = { w: 16, h: 16, px: new Uint32Array(256) }, any = false, k; for (k = 0; k < 4; k++) VR.sfc(q, a[2], 0, u16(a[1], n * 2 + k * 512), 4, pal, (k & 1) * 8, (k >> 1) * 8); for (k = 0; k < 256; k++) if (q.px[k]) { any = true; break; } return (t[n] = any ? q.px : null); }
      var top = new Uint8Array(W * H * 256); for (b = on ? 1 : 0; b >= 0; b--) for (y = 0; y < H; y++) for (x = 0; x < W; x++) { var q = tile(m[b * 4096 + (y + y0) * 64 + x + x0]); if (!q) continue; for (var r = 0; r < 16; r++) for (var c = 0, o = (y * 16 + r) * p.w + x * 16, s = r * 16; c < 16; c++) if (q[s + c]) { p.px[o + c] = q[s + c]; top[o + c] = b + 1; } }
      // 水面・光：BG3 を色で重ねる場面
      var cg = a[6][5], tw = {}; if (a[6][1] & 4 && !(cg & 0x80) && cg & 3) for (y = 0; y < H; y++) for (x = 0; x < W; x++) { var n3 = m[8192 + ((y + y0) & 63) * 64 + ((x + x0) & 63)], w = tw[n3]; if (w === undefined) { w = { w: 16, h: 16, px: new Uint32Array(256) }; for (var k = 0; k < 4; k++) VR.sfc(w, a[2], 0x8000, u16(a[1], n3 * 2 + k * 512) & 0xFDFF, 2, pal, (k & 1) * 8, (k >> 1) * 8); w = tw[n3] = w.px.some(function (v) { return v; }) ? w.px : null; } if (!w) continue; for (k = 0; k < 256; k++) { var v = w[k]; if (!v) continue; o = (y * 16 + (k >> 4)) * p.w + x * 16 + (k & 15); if (!(cg >> (top[o] - 1) & 1) || !top[o]) continue; var u = p.px[o], hh = cg & 0x40 ? 1 : 0, R1 = (u & 255) + (v & 255) >> hh, G1 = (u >> 8 & 255) + (v >> 8 & 255) >> hh, B1 = (u >> 16 & 255) + (v >> 16 & 255) >> hh; p.px[o] = (0xFF000000 | Math.min(255, B1) << 16 | Math.min(255, G1) << 8 | Math.min(255, R1)) >>> 0; } }
      L.map = { c: p.done(), w: W * 16, h: H * 16, z: 16, x0: x0, y0: y0, id: id, sum: sum, cells: m.slice(0, 0x2000), title: P[2] };
    });
  }
  // ---- 世界の地図：ROM のマス（圧縮）をほどき，1 マス 4 点に縮める ----
  var worlds = {};
  function world(id) {
    var key = id + ":" + Array.prototype.slice.call(L.raw, 0x54E, 0x554).join(); if (worlds[key]) { L.map = worlds[key]; return; } if (busy.map) return; busy.map = true; var T = [0, 1, 0, 2, 2][id];
    VR.many([[0xC70000, 0x12400], [0xDB8000 + T * 0x2000, 0x2000]], function (a) {
      busy.map = false; if (!a) return; var i, Z = 4, p = VR.pic(1024, 1024), pal = VR.rgb(R.wtile.subarray(0xC00 + T * 256, 0xD00 + T * 256)), g = a[1], t = [], S = T * 768, m = new Uint8Array(65536);
      for (i = 0; i < 192; i++) { var q = new Uint32Array(16); for (var j = 0; j < 16; j++) { var r = 0, gg = 0, b = 0; for (var k = 0; k < 16; k++) { var x = (j & 3) * 4 + (k & 3), y = (j >> 2) * 4 + (k >> 2), n = R.wtile[S + i + (x >> 3) * 192 + (y >> 3) * 384], v = g[n * 32 + (y & 7) * 4 + ((x & 7) >> 1)]; v = x & 1 ? v >> 4 : v & 15; var c = pal[v | R.wtile[0x900 + T * 256 + n] & 0xF0]; r += c & 255; gg += c >> 8 & 255; b += c >> 16 & 255; } q[j] = (0xFF000000 | (b >> 4) << 16 | (gg >> 4) << 8 | r >> 4) >>> 0; } t.push(q); }
      for (var Y = 0; Y < 256; Y++) { var e = (id * 256 + Y) * 2, o = u16(R.wptr, e); if (id * 256 + Y >= 1024 && o < 0x8000) o += 0x10000; var X = 0; while (X < 256) { var v2 = a[0][o++]; if (v2 >= 0xC0) { var len = v2 - 0xC0; v2 = a[0][o++]; for (; len >= 0 && X < 256; len--) m[Y * 256 + X++] = v2; } else if (v2 === 12 || v2 === 28 || v2 === 44) { for (k = 0; k < 3 && X < 256; k++) m[Y * 256 + X++] = v2 + k; } else m[Y * 256 + X++] = v2; } }
      var N = [61, 53, 205], s0 = id < 3 ? N.slice(0, id).reduce(function (p, q) { return p + q; }, 0) : 0; if (id < 3) for (i = s0; i < s0 + N[id]; i++) { var w = i * 6; if (!L.sw(256 + ((R.wmod[w + 3] + 0xD0) & 255))) continue; var from = u16(R.wmod, w + 4) - 0x726C; for (k = 0; k < R.wmod[w + 2]; k++) m[R.wmod[w] * 256 + R.wmod[w + 1] + k] = R.wmod[from + k]; }
      for (i = 0; i < 65536; i++) { var u = t[m[i]] || t[0], xx = (i & 255) * Z, yy = (i >> 8) * Z; for (var h = 0; h < 16; h++) p.px[(yy + (h >> 2)) * 1024 + xx + (h & 3)] = u[h]; }
      worlds[key] = { c: p.done(), w: 1024, h: 1024, z: Z, x0: 0, y0: 0, id: id, world: true, title: 0 }; if (DS.V.map === id) L.map = worlds[key];
    });
  }
  function stale() { var M = L.map; if (!M || busy.st) return; if (M.world) { world(M.id); return; } busy.st = true; VR.many([[VR.PAL, 256], [0x7F0000, 0x2000]], function (a) { busy.st = false; if (!a || M !== L.map || DS.V.bank !== 0xC0) return; var s = 0, i, n = 0; for (i = 0; i < 256; i++) s += a[0][i]; for (i = 0; i < 0x2000; i++) if (a[1][i] !== M.cells[i]) { n = 1; break; } if (n || Math.abs(s - M.sum) > M.sum * 0.15) room(M.id); }); }
  // ---- 記録 ----
  function people() {
    if (busy.p) return; busy.p = true;
    DS.read(0x7E0500, 0x600, function (b) {
      busy.p = false; if (!b) return; var p = [], i, bad = false; for (i = 0; i < 4; i++) { var o = i * 80, f = b[o], c = f & 7, lv = b[o + 2]; if (f & 0x40) continue; if (c > 4 || lv < 1 || lv > 99 || b[o + 1] > 21 || !u16(b, o + 8) || u16(b, o + 8) > 9999) { bad = true; continue; } p.push({ i: i, c: c, job: b[o + 1], lv: lv, hp: u16(b, o + 6), mhp: u16(b, o + 8), jl: b[o + 0x3A], abp: u16(b, o + 0x3B), cmd: b.subarray(o + 0x16, o + 0x1A), pas: b[o + 0x20], name: str(b, 0x490 + c * 6, 6) || "？？？" }); }
      if (bad) return; L.raw = b; L.party = p; L.gil = b[0x447] | b[0x448] << 8 | b[0x449] << 16;
    });
  }
  L.hasJob = function (j) { return !!(L.raw && L.raw[0x340 + (j >> 3)] >> (7 - (j & 7)) & 1); };
  L.jobOf = function (i, j) { if (!L.raw || j > 21) return { lv: 0, abp: 0 }; var m = L.party.filter(function (q) { return q.i === i; })[0]; if (m && m.job === j) return { lv: m.jl, abp: m.abp }; var v = u16(L.raw, 0x343 + i * 44 + j * 2); return { lv: v >> 12, abp: v & 4095 }; };
  // ---- 戦い ----
  function fight() {
    if (busy.f) return; busy.f = true;
    VR.many([[0x7E2000, 0x600], [0x7E4008, 0x41]], function (q) { busy.f = false; if (!q || DS.V.bank !== 0xC1) return; var b = q[0], out = [], i, alive = 0, n = 0; for (i = 0; i < 8; i++) { var o = 0x200 + i * 128, id = u16(q[1], i * 2), mx = u16(b, o + 8); if (id > 383 || !mx || mx === 65535 || !L.enemy(id)) continue; out.push({ slot: i, id: id, hp: u16(b, o + 6), mhp: mx, lv: b[o + 2], absorb: b[o + 0x30], nul: b[o + 0x32], weak: b[o + 0x34], st: b[o + 0x1A], hid: b[o + 0x1D] & 1 || !(q[1][0x40] >> (7 - i) & 1), got: b[o + 0x6B], kind: b[o + 0x65] }); }
      for (i = 0; i < 4; i++) { if (b[i * 128] & 0x40 || !u16(b, i * 128 + 8)) continue; n++; if (u16(b, i * 128 + 6) && !(b[i * 128 + 0x1A] & 0xC0)) alive++; } if (out.length || L.foes.length) L.foes = out; L.lost = n > 0 && !alive; });
  }
  L.on = function (V) { return L.ready && L.party.length > 0 && (L.seen || V.bank !== 0xC0) && (V.bank === 0xC0 || V.bank === 0xC1 || V.bank === 0xC2); };
  var last = -1, still = 0, was = 0;
  L.tick = function (V, first) {
    age++; if (!L.ready) { if (age % 5 === 1) L.init(); return; } if (first) { last = -1; L.foes = []; L.lost = false; was = 0; L.seen = false; } var field = V.bank === 0xC0; if (V.bank === 0x7F) L.seen = false; L.fight = V.bank === 0xC1;
    if (V.bank !== 0x7F && (!L.raw || !L.fight && (age % 5 === 0 || first))) people();
    if (L.fight) { if (!was) { L.foes = []; L.lost = false; } was = 1; if (age % 2 === 0) fight(); return; } if (was) { was = 0; still = 0; } if (!field) { still = 0; return; }
    var id = V.real < 5 ? V.real : V.map; if (id > 511) return; if (id !== last) { last = id; still = 0; L.map = null; L.chests = boxes(id); L.exits = doors(id); }
    if (V.fade < 0x80 || (V.mode & 7) !== (id < 5 ? 7 : 1) || !L.raw) { if (still < 6) still = 0; return; } still++; L.seen = true;
    if (!L.map && still > 3 && still % 3 === 0 || L.map && !L.map.world && (still === 9 || still === 20)) (id < 5 ? world : room)(id); else if (L.map && age % 14 === 0) stale();
  };
  L.R = R; return L;
})();
