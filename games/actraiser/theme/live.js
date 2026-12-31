/* アクトレイザー：遊んでいるゲームのメモリと VRAM から，戦いの場面の全体図と，町の全景を，本物の絵で組み立てる（素材のファイルは無い）．
 *   戦いの場面：$7E8000 に 16×16 のマスの番号（256×256 ごと），$7E2100 にマスの絵（4 枚）．奥の背景は $7EC000 と $7E2900
 *   AR.tick(V) … 値が届くたびに呼ぶ／AR.stage … {w, h, c0, c1: 256×256 ごとの絵を返す関数, over: 縮図}／AR.town … 町の全景 512×512
 *   AR.objs … 場面にいる物ぜんぶ [{a, x, y, hp, c, fl}]（画面の外の敵もはじめから入っている）／AR.spr … 上に出ている人物の絵 */
window.AR = (function () {
  "use strict";
  var L = { stage: null, town: null, objs: [], spr: null }, busy = false, key = "", age = 0, steady = 0, vr = null, chunk = {}, sig = 0, ob = false, sb = false;
  function u16(b, o) { return b[o] | b[o + 1] << 8; }
  L.act = function (V) { return V.area >= 1 && V.area <= 7 && V.next === 0 && V.w >= 256 && V.h >= 256; };
  L.build = function (V) { return V.area === 0 && V.room >= 1 && V.room <= 6 && V.next === 0; };
  function load(V) {
    busy = true; var k = key, w = V.w >> 8, h = V.h >> 8, w1 = V.w1 >> 8, h1 = V.h1 >> 8; VR.many([[0x7E8000, 0x8000], [0x7E2100, 0x1000]], function (a) { busy = false; if (!a || k !== key) return; L.stage = { w: w, h: h, w1: w1, h1: h1, m: a[0], t: a[1], over: null }; chunk = {}; vram(true); });
  }
  function vram(first) {
    if (busy) return; busy = true; var k = key; VR.many([[VR.VRAM, 0x10000], [VR.PAL, 512], [VR.REG, 0x50]], function (a) {
      busy = false; if (!a || k !== key) return; var s = 0, i, v = a[0]; for (i = 0; i < 0x8000; i += 41) s = (s * 31 + v[i]) >>> 0; for (i = 0; i < 256; i += 3) s = (s * 31 + (a[1][i] >> 3)) >>> 0; vr = { v: v, pal: VR.rgb(a[1]), r: a[2] };
      if (L.build(DS.V)) { town(); return; } if (!L.stage) return; if (s !== sig || first) { sig = s; chunk = {}; L.stage.over = null; } if (!L.stage.over) over();
    });
  }
  function word(n, q) { var S = L.stage, o = (n ? 0x800 : 0) + q * 2; return (u16(S.t, o) & 0xFDFF) + (n ? 0x100 : 0x1000) & 0xFFFF; }      // 表の値に，背景ごとの決まった数を足したものが，画面の並びになる
  // 256×256 の1画面ぶん（n＝0 手前，1 奥）
  L.chunk = function (n, sx, sy) {
    var S = L.stage, W = n ? S.w1 : S.w, H = n ? S.h1 : S.h, k = n + ":" + sx + ":" + sy; if (!vr || sx < 0 || sy < 0 || sx >= W || sy >= H) return null; if (chunk[k]) return chunk[k]; var p = VR.pic(256, 256), b = (n ? 0x4000 : 0) + (sy * W + sx) * 256, i, j; for (i = 0; i < 256; i++) { var c = S.m[b + i]; for (j = 0; j < 4; j++) VR.sfc(p, vr.v, 0, word(n, c * 4 + j), 4, vr.pal, (i & 15) * 16 + (j & 1) * 8, (i >> 4) * 16 + (j >> 1) * 8); } return (chunk[k] = p.done());
  };
  // 縮図：マス（16×16）を 4×4 の点に
  function over() {
    var S = L.stage, W = S.w * 16, H = S.h * 16, p = VR.pic(W * 4, H * 4), v = vr.v, done = {}, x, y, i, j, q; function tile(c) { var o = new Uint32Array(16); for (q = 0; q < 4; q++) { var e = word(0, c * 4 + q), t = (e & 1023) * 32, pl = (e >> 10 & 7) * 16; for (j = 0; j < 2; j++) for (i = 0; i < 2; i++) { var r = 0, g = 0, b = 0, n = 0; for (var yy = 0; yy < 4; yy++) for (var xx = 0; xx < 4; xx++) { var X = i * 4 + xx, Y = j * 4 + yy; if (e & 0x4000) X = 7 - X; if (e & 0x8000) Y = 7 - Y; var a = t + Y * 2, s = 7 - X, z = (v[a] >> s & 1) | (v[a + 1] >> s & 1) << 1 | (v[a + 16] >> s & 1) << 2 | (v[a + 17] >> s & 1) << 3; if (z) { var cc = vr.pal[pl + z]; r += cc & 255; g += cc >> 8 & 255; b += cc >> 16 & 255; n++; } } if (n > 4) o[((q >> 1) * 2 + j) * 4 + (q & 1) * 2 + i] = (0xFF000000 | (b / n) << 16 | (g / n) << 8 | r / n) >>> 0; } } return o; }
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) { var c = S.m[((y >> 4) * S.w + (x >> 4)) * 256 + (y & 15) * 16 + (x & 15)], o = done[c] || (done[c] = tile(c)); for (j = 0; j < 4; j++) for (i = 0; i < 4; i++) if (o[j * 4 + i]) p.px[(y * 4 + j) * W * 4 + x * 4 + i] = o[j * 4 + i]; } S.over = p.done();
  }
  // 町：背景1の並び（64×64）が，そのまま町の全景になっている
  function town() { var r = vr.r, sc = r[7]; if ((r[5] & 7) !== 1 || (sc & 3) !== 3) return; var map = (sc >> 2 & 63) << 11, p = VR.pic(512, 512), x, y; for (y = 0; y < 64; y++) for (x = 0; x < 64; x++) { var m = (map + ((x & 31) + (y & 31) * 32 + (x > 31 ? 1024 : 0) + (y > 31 ? 2048 : 0)) * 2) & 0xFFFF; VR.sfc(p, vr.v, (r[11] & 15) << 13, u16(vr.v, m), 4, vr.pal, x * 8, y * 8); } L.town = { c: p.done(), n: DS.V.room }; if (L.gotTown) L.gotTown(L.town); }
  var SZ = [[1, 2], [1, 4], [1, 8], [2, 4], [2, 8], [4, 8], [2, 4], [2, 4]];
  function sprites(o) { if (!vr) return; var ob = vr.r[1], base = (ob & 7) << 14 & 0xFFFF, gap = ((ob >> 3 & 3) + 1) << 13, z = SZ[ob >> 5], p = VR.pic(256, 224), i, V = DS.V; for (i = 127; i >= 0; i--) { var y = o[i * 4 + 1], h = o[512 + (i >> 2)] >> (i & 3) * 2 & 3, x = o[i * 4] - (h & 1 ? 256 : 0), at = o[i * 4 + 3], w = z[h >> 1]; if (y >= 224 && y < 256 - w * 8 || x <= -w * 8) continue; if (y > 224) y -= 256; if (V.area === 0 && y < 28 && x > 142 && x < 176) continue; VR.obj(p, vr.v, at & 1 ? base + gap & 0xFFFF : base, o[i * 4 + 2], vr.pal, at >> 1 & 7, x, y + 1, { flip: at & 64, vflip: at & 128, w: w }); } L.spr = { c: p.done(), x: V.cx, y: V.cy }; }
  function table(b) { var o = [], a; for (a = 0; a < 0xD40; a += 0x40) { var f = u16(b, a); if (f & 0x4000 || a === 0x200) continue; o.push({ a: a, fl: f, x: u16(b, a + 2), y: u16(b, a + 4), hp: u16(b, a + 0x2C), c: u16(b, a + 0x20) }); } L.objs = o; }
  L.tick = function (V) {
    age++; var act = L.act(V), bl = L.build(V); if (!act && !bl) { steady = 0; key = ""; L.objs = []; L.spr = null; if (V.area) L.stage = null; return; } if (steady < 4) { steady++; return; } var k = V.area + ":" + V.room + ":" + V.w + ":" + V.h; if (k !== key) { if (busy) return; key = k; L.objs = []; L.spr = null; if (act) { L.stage = null; load(V); } else vram(true); } else if (age % (bl ? 6 : 8) === 0) vram();
    if (!sb && vr) { sb = true; DS.read(VR.OAM, 544, function (o) { sb = false; if (o && key) sprites(o); }); } if (act && !ob) { ob = true; DS.read(0x7E06A0, 0xD40, function (b) { ob = false; if (b && key) table(b); }); }
  };
  return L;
})();
