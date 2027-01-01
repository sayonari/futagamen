/* がんばれゴエモン ゆき姫救出絵巻：町と道中の絵図・店の品書き・迷路を，いま動いているゲームのメモリ・VRAM・カートリッジの中の表から，その場で作る（素材のファイルは無い）．番地は NOTES.md
 *   GO.map … {key, c:絵, k:絵の縮尺, w, h, rowH:1段の高さ（町は 192 に詰める）, town, shops, gates, outs}
 *   GO.maze … {w, h, c:[マスの値]}      GO.icon … HUD の絵（16×16）
 *   GO.toMap(x, y) … 部屋の座標 → 絵図の座標 */
window.GO = (function () {
  "use strict";
  var G = { map: null, maze: null, icon: {}, mazeIcon: null, rom: false, room: [], goods: [], wait: "" }, T = null, S = null, R = null, busy = false, last = "", still = 0, age = 0, mazeAge = 0;
  function u16(b, o) { return b[o] | b[o + 1] << 8; }
  function yen(b) { return (b >> 4) * 100 + (b & 15) * 10; }
  // ---- カートリッジの中の表 ----
  // 1.2版：町の表は $10，迷路と店の表は 7 後ろ．本体のメモリも一部ずれる（games/goemon1/alt.json）
  var V12 = DS.tag === "v12", BASE = V12 ? 0x81D410 : 0x81D400, D0 = BASE & 0xFFFF, R0 = V12 ? 0x9CE8 : 0x9CE1;
  G.init = function () { VR.many([[BASE, 0xD00], [V12 ? 0x82C2E5 : 0x82C2DE, 216], [0x820000 | R0, 0x428]], function (a) { if (!a) return; T = a[0]; S = a[1]; R = a[2]; G.rom = true; for (var i = 0; i < 24; i++) G.goods.push([0, 1, 2].map(function (k) { var o = i * 9 + k * 3; return { id: S[o + 2], p1: yen(S[o]), p2: yen(S[o + 1]) }; })); }); };
  function t16(a) { return u16(T, a - D0); }
  function size(s, r) { var p = u16(R, s * 2) - R0 + r * 12; return [R[p], R[p + 1]]; }
  // 店・家の入口：(横, 縦, 番号) の並び．番号 → 種類と品ぞろえ
  var TOWN = { "0,0": 1, "0,5": 1, "1,0": 1, "2,1": 1, "3,0": 1, "4,3": 1, "5,2": 1, "6,0": 1, "6,1": 1, "7,0": 1, "8,0": 1 };
  G.shops = function (s, r) {
    var out = [], q, n = 0; if (!T || !TOWN[s + "," + r]) return out; q = t16(t16(D0 + 0xA44 + s * 2) + r * 2) - D0;
    while (T[q] !== 0xFF && n++ < 40) { var x = T[q], i = T[q + 2], t = T[0xD51A - 0xD400 + i * 2], a = T[0xD51B - 0xD400 + i * 2]; out.push({ x: (x & 127) * 32 + (x & 128 ? 32 : 16), y: T[q + 1] * 32 + 32, t: t, a: a, row: t === 1 ? a & 15 : t === 2 ? 14 + (a & 15) : -1, n: out.length }); q += 3; }
    return out;
  };
  // 町の中の道のつながり：同じ番号の札どうしがつながる
  function gates(key) {
    var a = [], q = 0xDA23 - 0xD400, n = 0; while (T[q] !== 0xFF && n++ < 99) { if (T[q] === key) { var b = T.slice(q, q + 8); a.push({ x: b[1] * 32 + 16, y: b[2] * 32 + 16, tx: ((b[5] << 1 | b[4] & 1) << 3) + (b[3] & 0xF8), ty: ((b[6] << 2 | b[4] & 2) << 2) + (b[4] & 0xF8) }); } q += 8; }
    var c = 0; a.forEach(function (g) { if (g.n) return; g.n = ++c; a.forEach(function (h) { if (!h.n && Math.abs(h.x - g.tx) < 96 && Math.abs(h.y - g.ty) < 96) h.n = g.n; }); }); return a;
  }
  function outs(key, W, H) {
    var a = [], q = 0xD6B9 - 0xD400, n = 0; while (T[q] !== 0xFF && n++ < 200) { if (T[q] === key) a.push({ x: T[q + 1] === 0xFF ? 0 : Math.min(W, T[q + 1] * 32 + 16), y: T[q + 2] >= 0x80 ? -1 : T[q + 2] * 32 + 16, to: T[q + 3] }); q += 9; } return a;
  }
  // ---- 絵図 ----
  function build(V, key) {
    var s = V.stage, r = V.room, z = size(s, r), W = z[0], H = z[1]; if (!W || !H || W * 256 !== V.rw || H * 256 !== V.rh) return;
    busy = true;
    VR.many([[0x7F8E00, 0x100], [0x7F9000, 0x2000], [0x7FB000, 0x4000], [VR.VRAM, 0x10000], [VR.PAL, 512], [VR.REG, 0x50], [0x7E0070, 0x20]], function (a) {
      busy = false; if (!a) return; var c = a[6]; if (u16(c, 0) !== 10 || u16(c, 0x12) !== s || u16(c, 0x1A) !== r || u16(c, 0x1C) === 2) return;
      var pal = VR.rgb(a[4]), chr = (a[5][11] & 15) << 13, at = VR.pic(512, 512), i, k, used = {}, low = false, x, y, mx, my;
      for (i = 0; i < 256; i++) for (k = 0; k < 16; k++) VR.sfc(at, a[3], chr, u16(a[1], i * 32 + k * 2), 4, pal, (i & 15) * 32 + (k & 3) * 8, (i >> 4) * 32 + (k >> 2) * 8);
      var img = at.done(), cell = function (x, y) { return a[2][(a[0][(y >> 3) * W + (x >> 3)] * 64 + (y & 7) * 8 + (x & 7)) & 0x3FFF]; }, blank = {};
      for (i = 0; i < 256; i++) { blank[i] = true; for (k = 0; k < 1024 && blank[i]; k++) if (at.px[((i >> 4) * 32 + (k >> 5)) * 512 + (i & 15) * 32 + (k & 31)]) blank[i] = false; }
      for (y = 0; y < H * 8 && !low; y++) if ((y & 7) > 5) for (x = 0; x < W * 8; x++) if (!blank[cell(x, y)]) { low = true; break; }
      var rowH = low ? 256 : 192, w = W * 256, h = H * rowH, sc = w * h > 2600000 ? 0.5 : 1, cv = DK.mk(w * sc, h * sc), g = cv.getContext("2d"); g.imageSmoothingEnabled = sc < 1;
      for (y = 0; y < H * 8; y++) { if (!low && (y & 7) > 5) continue; for (x = 0; x < W * 8; x++) { i = cell(x, y); if (!blank[i]) g.drawImage(img, (i & 15) * 32, (i >> 4) * 32, 32, 32, x * 32 * sc, ((y >> 3) * rowH + (y & 7) * 32) * sc, 32 * sc, 32 * sc); } }
      var id = s << 4 | r; var none = true, one = cell(0, 0); for (y = 0; y < H * 8 && none; y++) for (x = 0; x < W * 8; x++) { i = cell(x, y); if (i !== one && !(blank[i] && blank[one])) { none = false; break; } } if (none) g.clearRect(0, 0, cv.width, cv.height);
      G.map = { none: none, key: key, stage: s, room: r, c: cv, k: sc, w: w, h: h, rowH: rowH, town: !!TOWN[s + "," + r], shops: G.shops(s, r), gates: gates(id), outs: outs(id === 0 ? 5 : id, w, H * 256) };
      icons(a[3], a[4]);
    });
  }
  G.toMap = function (x, y) { var m = G.map, r = Math.floor(y / 256); return [x, m.rowH === 256 ? y : r * m.rowH + Math.min(m.rowH - 4, y - r * 256)]; };
  // ---- HUD の絵 ----
  var ICON = { k1: [0x139E, 0x139F, 0x139C, 0x139D], k2: [0xB9A, 0xB9B, 0xB9C, 0xB9D], k3: [0x1F96, 0x1F97, 0x1F98, 0x1F99], y1: [0x13A8, 0x13A9, 0x13AA, 0x13AB], y2: [0xBA4, 0xBA5, 0xBA6, 0xBA7], y3: [0x1FA0, 0x1FA1, 0x1FA2, 0x1FA3], wara: [0x1FE0, 0x1FE1, 0x1FE2, 0x1FE3], ume: [0x17B4, 0x17B5, 0x17B6, 0x17B7], oni: [0x17B0, 0x17B1, 0x17B2, 0x17B3], teg: [0x1FD4, 0x1FD5, 0x1FD6, 0x1FD7], jis: [0x1BD0, 0x1BD1, 0x1BD2, 0x1BD3], face: [0x2711, 0x2713, 0x2715, 0x2717], ebi: [0x2719, 0x271B, 0x271D, 0x271F] };
  function icons(v, pb) {
    var pal = VR.rgb(pb), ok = false, k; for (k in ICON) { var p = VR.pic(16, 16); ICON[k].forEach(function (e, i) { VR.sfc(p, v, 0x8000, e, 2, pal, (i & 1) * 8, (i >> 1) * 8); }); G.icon[k] = p.done(); ok = true; }
    // 「もちもの」の店がまえ（ゲームが止めたときの絵）
    var q = VR.pic(256, 160), y, x; for (y = 0; y < 20; y++) for (x = 0; x < 32; x++) { var o = 0xA000 + ((y + 4) * 32 + x) * 2, e = u16(v, o); if (e !== 0x4300) VR.sfc(q, v, 0x8000, e, 2, pal, x * 8, y * 8); } G.front = q.done();
    if (ok) { var s = {}; for (k in G.icon) s[k] = G.icon[k].toDataURL(); s.front = G.front.toDataURL(); DS.save("goemon1.icon", s); }
  }
  G.loadIcons = function () { var s = DS.load("goemon1.icon", null); if (!s) return; Object.keys(s).forEach(function (k) { var im = new Image(); im.onload = function () { if (k === "front") { if (!G.front) G.front = im; } else if (!G.icon[k]) G.icon[k] = im; }; im.src = s[k]; }); };
  // ---- ひみつの めいろ ----  $7E1924 縦の数，$7E1925 1段のバイト数，$7E1926〜 1マス4ビット（15 は壁）
  function readMaze(V) {
    if (V.mw > 16 || !V.mw || !V.mh || V.mh > 32 || busy) return; busy = true; var w = V.mw, h = V.mh;
    VR.many([[V12 ? 0x7E1956 : 0x7E1926, w * h]], function (a) { busy = false; if (!a) return; var c = [], i; for (i = 0; i < w * h; i++) c.push(a[0][i] >> 4, a[0][i] & 15); G.maze = { w: w * 2, h: h, c: c }; });
    if (!G.mazeIcon) VR.many([[VR.VRAM, 0x10000], [VR.PAL, 512], [VR.OAM, 544]], function (a) {
      if (!a) return; var pal = VR.rgb(a[1]), o = a[2], out = [], k; for (k = 0; k < 5; k++) out.push(VR.pic(16, 16));
      for (var i = 127; i >= 0; i--) { var x = o[i * 4], y = o[i * 4 + 1], e = o[i * 4 + 2] | o[i * 4 + 3] << 8, hi = o[512 + (i >> 2)] >> (i & 3) * 2 & 3; if (hi & 1 || x > 124 || y < 170 || y > 190) continue; k = Math.floor((x - 8) / 24); if (k < 0 || k > 4) continue; VR.obj(out[k], a[0], 0xC000, e & 0x1FF, pal, e >> 9 & 7, x - 8 - k * 24, y - 172, { w: hi & 2 ? 2 : 1, flip: e & 0x4000, vflip: e & 0x8000 }); }
      G.mazeIcon = out.map(function (p) { return p.done(); });
    });
  }
  G.inMaze = function (V) { return V.st === 0x10; };
  G.step = function (V) {
    if (!G.rom) { if (DS.tick % 30 === 1) G.init(); return; }
    if (G.inMaze(V)) { if (++mazeAge % 6 === 1) readMaze(V); return; } if (V.st !== 0x10) { G.maze = null; mazeAge = 0; }
    var key = V.stage + "," + V.room; if (key !== last) { last = key; still = 0; age = 0; }
    if (V.st !== 10 || V.typ === 2 || (V.bright & 15) !== 15 || V.stage > 9) { still = 0; return; }
    still++; if (G.map && G.map.key === key) { return; }
    if (still > 8 && !busy && still % 8 === 1) build(V, key);
  };
  return G;
})();
