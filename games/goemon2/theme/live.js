/* がんばれゴエモン2：道中・町の全体図と，置いてある物・店の入口を，いま動いているゲームのメモリ・VRAM・カートリッジの中の表から，その場で作る（素材のファイルは無い）．番地は NOTES.md
 *   GO.map … {key, c:絵, k:縮尺, w, h, town, doors, items, goal}   GO.info(部屋, cb) … 部屋の中の物と店（下見用．絵は無い） */
window.GO = (function () {
  "use strict";
  var G = { map: null, icon: {}, infos: {}, node: null }, busy = false, last = "", still = 0, iconT = 0, asked = {};
  function u16(b, o) { return b[o] | b[o + 1] << 8; }
  G.isTown = function (r) { return r >= 0x30 && r < 0x5F; };
  // 品ぞろえは，店の番号ごとに画面の字を写した
  // 物の表：$89BBBB に，部屋ごとの場所（3 バイト）．頭が 横・縦の数，つぎに区切りごとの場所，1つ 6 バイト（横，縦，種類，向き，数 2 つ）
  function objects(r, cb) {
    DS.read(0x89BBBB + r * 3, 3, function (p) { if (!p) return cb(null); var bank = p[2] << 16, a = u16(p, 0); if (a < 0x8000 || p[2] < 0x80) return cb(null); var len = Math.min(0x2400, 0x10000 - a);
      DS.read(bank | a, len, function (b) { if (!b) return cb(null); var w = b[0], h = b[1], out = [], i, q; if (!w || !h || w * h > 700) return cb(null);
        for (i = 0; i < w * h; i++) { var s = u16(b, 2 + i * 2) - a, e = u16(b, 4 + i * 2) - a; for (q = s; q < e && q + 6 <= len; q += 6) if ((b[q + 3] & 0x1C) === 0x1C) out.push({ x: (i % w) * 256 + b[q], y: Math.floor(i / w) * 256 + b[q + 1], t: b[q + 2] }); }
        cb({ w: w, h: h, l: out }); }); });
  }
  // 店の入口と道：$81C06B に通りごとの場所．縦／16，横のはじめ・終わり／16，番号．番号の上の桁が立っていれば店（下 7 ビット → $81C3C4 に 3 バイト：種類，品ぞろえ），
  // 立っていなければ となりの通りへの道（1 と 2，3 と 4 … が組）
  var streets = null, roadRoom = {};
  function allDoors(cb) {
    if (streets) return cb(true);
    VR.many([[0x81C06B, 0x359], [0x81C3C4, 0x180]], function (a) { if (!a) return cb(false); var S = {}, r;
      for (r = 0x30; r < 0x5F; r++) { var q = u16(a[0], (r - 0x30) * 2) - 0xC06B, o = [], d = [], n = 0; while (q >= 0 && q < 0x355 && a[0][q] !== 0xFF && n++ < 24) { var v = a[0][q + 3], i = v & 127, x = (a[0][q + 1] + a[0][q + 2]) * 8 + 8, y = a[0][q] * 16; if (v & 128) o.push({ x: x, y: y, k: a[1][i * 3] & 127, s: a[1][i * 3 + 1] & 127, n: o.length }); else if (v < 100) { d.push({ x: x, y: y, i: v }); roadRoom[v] = r; } q += 4; } S[r] = { doors: o, roads: d }; }
      for (r in S) S[r].roads.forEach(function (d) { d.to = roadRoom[d.i & 1 ? d.i + 1 : d.i - 1]; }); streets = S; cb(true); });
  }
  function doors(r, cb) { if (!G.isTown(r)) return cb({ doors: [], roads: [] }); allDoors(function (ok) { cb(ok ? streets[r] : null); }); }
  // 町じゅうの店：道をたどって集める → [{room, far, d}]
  G.town = function (r) { if (!streets || !streets[r]) return []; var seen = {}, q = [r], out = []; seen[r] = 0; while (q.length) { var c = q.shift(); streets[c].doors.forEach(function (d) { out.push({ room: c, far: seen[c], d: d }); }); streets[c].roads.forEach(function (d) { if (d.to && !(d.to in seen)) { seen[d.to] = seen[c] + 1; q.push(d.to); } }); } return out; };
  G.info = function (r) { if (G.infos[r]) return G.infos[r]; if (!asked[r]) { asked[r] = true; objects(r, function (o) { doors(r, function (d) { G.infos[r] = { l: o ? o.l : [], w: o ? o.w : 0, h: o ? o.h : 0, doors: d ? d.doors : [], roads: d ? d.roads : [] }; }); }); } return null; };
  function build(V, key) {
    var W = V.rw & 255, H = V.rh & 255, r = V.room, lp = V.lpb << 16 | V.lp; if (!W || !H || W * H > 700 || lp < 0x808000) return; var I = G.info(r); if (!I) return; busy = true;
    VR.many([[lp, W * H], [0x7FA000, 0x2000], [0x7FC000, 0x2000], [VR.VRAM, 0x10000], [VR.PAL, 512], [VR.REG, 0x50], [0x7E1786, 24]], function (a) {
      busy = false; if (!a) return; if ((u16(a[6], 0x14) | a[6][0x16] << 16) !== lp || a[6][0] !== W) return;
      var pal = VR.rgb(a[4]), chr = (a[5][11] & 15) << 13, at = VR.pic(512, 512), i, k, x, y;
      for (i = 0; i < 256; i++) for (k = 0; k < 16; k++) VR.sfc(at, a[3], chr, u16(a[1], i * 32 + k * 2), 4, pal, (i & 15) * 32 + (k & 3) * 8, (i >> 4) * 32 + (k >> 2) * 8);
      var img = at.done(), blank = {}, w = W * 256, h = H * 256, sc = w * h > 16e6 ? 0.25 : w * h > 2600000 ? 0.5 : 1, cv = DK.mk(w * sc, h * sc), g = cv.getContext("2d"), top = h, bot = 0, lf = w, rt = 0; g.imageSmoothingEnabled = sc < 1;
      for (i = 0; i < 256; i++) { blank[i] = true; for (k = 0; k < 1024 && blank[i]; k++) if (at.px[((i >> 4) * 32 + (k >> 5)) * 512 + (i & 15) * 32 + (k & 31)]) blank[i] = false; }
      for (y = 0; y < H * 8; y++) for (x = 0; x < W * 8; x++) { i = a[2][((a[0][(y >> 3) * W + (x >> 3)] & 127) * 64 + (y & 7) * 8 + (x & 7))]; if (blank[i]) continue; g.drawImage(img, (i & 15) * 32, (i >> 4) * 32, 32, 32, x * 32 * sc, y * 32 * sc, 32 * sc, 32 * sc); if (y * 32 < top) top = y * 32; if (y * 32 + 32 > bot) bot = y * 32 + 32; if (x * 32 < lf) lf = x * 32; if (x * 32 + 32 > rt) rt = x * 32 + 32; }
      var oy = (H - I.h) * 256, goal = null, items = I.l.map(function (o) { var q = { x: o.x, y: o.y + oy, t: o.t }; if (o.t === 0x1F) goal = q; return q; });
      G.map = { key: key, room: r, c: cv, k: sc, w: w, h: h, top: Math.max(0, top - (G.isTown(r) ? 32 : 64)), bot: Math.min(h, bot), x0: G.isTown(r) ? lf : 0, x1: G.isTown(r) ? rt : w, town: G.isTown(r), doors: I.doors, roads: I.roads, items: items, goal: goal }; icons(a[3], pal);
    });
  }
  // ---- 本物の絵：下の枠（背景3）の顔・持ち物と，道中の物（人物の絵） ----
  var IC = { helm1: [0x3128, 0x3129, 0x3138, 0x3139], helm2: [0x292C, 0x692C, 0x293C, 0x693C], helm3: [0x312D, 0x712D, 0x313D, 0x713D], arm1: [0x312A, 0x312B, 0x313A, 0x313B], arm2: [0x292E, 0x692E, 0x293E, 0x693E], arm3: [0x312F, 0x712F, 0x313F, 0x713F], oni1: [0x290A, 0x290B, 0x291A, 0x291B], oni2: [0x2D0C, 0x290D, 0x291C, 0x291D], oni3: [0x2D0E, 0x2D0F, 0x2D1E, 0x2D1F] };
  function icons(v, pal) {
    var OBJ = 0xC000;
    function bg(l) { var p = VR.pic(16, 16); l.forEach(function (e, i) { VR.sfc(p, v, 0x8000, e, 2, pal, (i & 1) * 8, (i >> 1) * 8); }); return p.done(); }
    function sp(t) { var p = VR.pic(16, 16); [0, 1].forEach(function (y) { VR.obj(p, v, OBJ, t + y * 16, pal, 3, 0, y * 8); VR.obj(p, v, OBJ, t + y * 16, pal, 3, 8, y * 8, { flip: true }); }); return p.done(); }
    for (var k in IC) G.icon[k] = bg(IC[k]); var m = 0xA000 + (26 * 32 + 4) * 2; var f = bg([0, 2, 64, 66].map(function (o) { return u16(v, m + o); })), d = f.getContext("2d").getImageData(0, 0, 16, 16).data, c = {}, n = 0; for (k = 0; k < 1024; k += 4) if (d[k + 3]) { n++; c[d[k] << 16 | d[k + 1] << 8 | d[k + 2]] = 1; } if (n > 120 && Object.keys(c).length > 2) G.icon.face = f; else iconT = 1; G.icon.taru = sp(0xC2); G.icon.fuku = sp(0xCB); G.icon.tubo = sp(0xCC);
    var s = {}; for (k in G.icon) s[k] = G.icon[k].toDataURL(); DS.save("goemon2.icon", s);
  }
  G.loadIcons = function () { var s = DS.load("goemon2.icon", null); if (s) Object.keys(s).forEach(function (k) { var im = new Image(); im.onload = function () { if (!G.icon[k]) G.icon[k] = im; }; im.src = s[k]; }); };
  G.step = function (V) {
    var key = V.lpb + "," + V.lp + "," + V.room; if (key !== last) { last = key; still = 0; } if (V.st === 8 || V.st === 13) G.info(V.room);
    if (V.st !== 3 || (V.bright & 15) !== 15) { still = 0; return; } still++; if (G.map && G.map.key === key) { if (iconT && !busy && still % 40 === 0) { iconT = 0; busy = true; VR.many([[VR.VRAM, 0x10000], [VR.PAL, 512]], function (a) { busy = false; if (a) icons(a[0], VR.rgb(a[1])); }); } return; } if (still > 8 && !busy && still % 8 === 1) build(V, key);
  };
  return G;
})();
