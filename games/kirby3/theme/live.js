/* 星のカービィ3：部屋の全体図・とびら・星・アイテムと，面を選ぶ画面の「おねがいする人」の絵を，遊んでいるゲームから組み立てる（素材のファイルは無い）．番地は NOTES.md
 *   LV.room … {w, h, cv:全体図, doors:[{x, y}], items:[{x, y, k, s}], ready}
 *   LV.hearts … 35 個（7×レベル＋面）の印 ／ LV.icon[能力] ／ LV.onface(レベル, canvas) */
window.LV = (function () {
  "use strict";
  var L = { room: null, hearts: null, icon: {} }, C0 = 0x4000000, busy = false, age = 0, key = "", still = 0, tryI = 0;
  function u16(b, o) { return b[o] | b[o + 1] << 8; }
  L.stage = function (V) { return V.sc === 0x38 && V.sc2 === 0x49 && V.w > 8 && V.w < 1200 && V.ph >= 160 && V.ph < 5000 && V.stg >= 0; };
  L.select = function (V) { return V.sc === 0x41 && V.sc2 === 0x48; };
  function bake(R, i) {      // 16×16 のマス：左上，右上，左下，右下の4つの表
    if (i in R.pics) return R.pics[i]; var p = { w: 16, h: 16, px: new Uint32Array(256) }, k; if (i < 512) for (k = 0; k < 4; k++) VR.sfc(p, R.vram, 0, u16(R.tab, k * 0x400 + i * 2), 4, R.pal, (k & 1) * 8, (k >> 1) * 8); for (k = 0; k < 256; k++) if (p.px[k]) return (R.pics[i] = p.px); return (R.pics[i] = null);
  }
  function paint(R) {
    if (!R.cv) { R.cv = DK.mk(R.w, R.h); R.g = R.cv.getContext("2d"); R.im = R.g.createImageData ? R.g.createImageData(16, 16) : null; if (R.im && R.im.data) R.buf = new Uint32Array(R.im.data.buffer); } if (!R.buf) { R.todo = []; R.ready = true; return; }
    for (var n = 700; n && R.todo.length; n--) { var i = R.todo.pop(), x = i % R.cw * 16, y = (i / R.cw | 0) * 16, px = bake(R, R.map[i] >> 1); if (px) { R.buf.set(px); R.g.putImageData(R.im, x, y); } else R.g.clearRect(x, y, 16, 16); } if (!R.todo.length) R.ready = true;
  }
  L.step = function () { var R = L.room; if (R && R.todo.length) paint(R); };
  function back(R) {      // 遠景（背景 2）．色は遊ぶ画面のもの
    var p = VR.pic(512, 256), v = R.vram, x, y; for (y = 0; y < 32; y++) for (x = 0; x < 64; x++) VR.sfc(p, v, 0x4000, u16(v, 0x9000 + ((x & 31) + y * 32 + (x > 31 ? 1024 : 0)) * 2), 4, R.pal, x * 8, y * 8); R.bg = p.done(); R.sky = R.pal[0];
  }
  function words(b) { var o = new Uint16Array(b.length >> 1), i; for (i = 0; i < o.length; i++) o[i] = u16(b, i * 2); return o; }
  var GFX = [[VR.VRAM, 0x10000], [C0 + 0x6300, 256], [0x7EE800, 0x1000]];
  function load(V) {
    var k = key, cw = V.w, ch = V.ph >> 4, lp = V.listb << 16 | V.listp, dp = V.doorb << 16 | V.doorp; busy = true; if (cw * ch * 2 > 0xC000) { busy = false; return; }
    VR.many(GFX.concat([[0x7F4000, cw * ch * 2], [lp, 0x600], [dp, 0x80], [0xCB3CAC, 0xC0]]), function (a) {
      busy = false; if (!a || k !== key) return; var R = { cw: cw, ch: ch, w: cw * 16, h: ch * 16, vram: a[0], pal: VR.rgb(a[1]), tab: a[2], pics: {}, map: words(a[3]), todo: [], doors: [], items: [] }, i, o; for (i = R.map.length - 1; i >= 0; i--) R.todo.push(i);
      for (o = 0; o + 10 <= a[5].length && u16(a[5], o) !== 0xFFFF && R.doors.length < 12; o += 10) { var x = u16(a[5], o + 2), y = u16(a[5], o + 4); if (x < cw && y < ch) R.doors.push({ x: x * 16 + 8, y: y * 16 + 8 }); }
      for (o = 0; o + 8 <= a[4].length && u16(a[4], o) !== 0xFFFF; o += 8) { var X = u16(a[4], o), Y = u16(a[4], o + 2), q = u16(a[4], o + 4), s = u16(a[4], o + 6); if (X < R.w && Y < R.h) R.items.push({ x: X, y: Y, k: q === 0x10 ? "foe" : q === 0x16 ? "item" : q === 0x17 && s >> 8 === 0x0E ? "star" : "", s: s, a: q === 0x10 && s >> 8 < 0x60 ? u16(a[6], (s >> 8) * 2) : 0 }); }
      R.items = R.items.filter(function (e) { return e.k; }); back(R); L.room = R;
    });
  }
  function reread(V) { var R = L.room, k = key; if (!R || busy) return; DS.read(0x7F4000, R.cw * R.ch * 2, function (b) { if (!b || R !== L.room || k !== key) return; for (var i = 0; i < R.map.length; i++) { var v = u16(b, i * 2); if (v !== R.map[i]) { R.map[i] = v; R.todo.push(i); } } }); }
  // ---- 能力の札：カートリッジの $D82F1B から，1つ 12 枚（4×3）．色は下の札のもの ----
  function icons() { VR.many([[0xD82F1B, 0x180 * 8], [VR.PAL, 256]], function (a) { if (!a || !L.stage(DS.V)) return; var pal = VR.rgb(a[1]); for (var k = 0; k < 8; k++) { var p = VR.pic(32, 24), i; for (i = 0; i < 12; i++) VR.sfc(p, a[0], 0, 0x800 | k * 12 + i, 4, pal, (i & 3) * 8, (i >> 2) * 8); L.icon[k + 1] = p.done(); } if (L.onicon) L.onicon(); }); }
  // ---- おねがいする人：面を選ぶ画面の人物の絵（横 56〜199，縦 167〜198） ----
  var faceTry = ""; function faces(V) {
    var w = V.wld; VR.many([[VR.OAM, 544], [VR.VRAM + 0xC000, 0x4000], [VR.PAL + 256, 256], [VR.REG, 2]], function (a) {
      if (!a || !L.select(DS.V) || DS.V.wld !== w) return; var o = a[0], p = VR.pic(144, 32), c = new Uint32Array(256), i, n = 0, seen = {}, sum = 0; c.set(VR.rgb(a[2]), 128);
      for (i = 127; i >= 0; i--) { var x = o[i * 4], y = o[i * 4 + 1] + 1, big = o[512 + (i >> 2)] >> (i & 3) * 2 & 2, at = o[i * 4 + 3]; if (x < 56 || x > 199 || y < 167 || y > 198) continue; VR.obj(p, a[1], at & 1 ? 0x2000 : 0, o[i * 4 + 2], c, at >> 1 & 7, x - 56, y - 167, { flip: at & 64, vflip: at & 128, w: big ? 2 : 1 }); seen[(x - 56) / 24 | 0] = 1; }
      for (i = 0; i < p.px.length; i++) if (p.px[i]) { n++; sum = sum * 31 + p.px[i] >>> 0; } if (n < 200) return; var sig = w + ":" + sum; if (sig !== faceTry) { faceTry = sig; return; } var cv = p.done(); cv.n = Object.keys(seen).length; if (L.onface) L.onface(w, cv, seen);
    });
  }
  L.tick = function (V, first) {
    age++; if (first) { key = ""; L.room = null; } if (age % 10 === 1) DS.read(C0 + 0x53A7, 35, function (b) { if (b) L.hearts = b; });
    if (L.stage(V) && (V.bright & 143) === 15) { var k = V.w + ":" + V.ph + ":" + V.listp + ":" + V.listb; if (k !== key) { key = k; still = 0; L.room = null; } else still++; if (still >= 4 && !L.room && !busy && (still - 4) % 6 === 0) load(V); else if (L.room && still % 10 === 0) reread(V); if (!L.icon[8] && tryI++ % 10 === 5) icons();
      var R = L.room; if (R && still === 40) VR.many(GFX, function (a) { if (a && R === L.room) { R.vram = a[0]; R.pal = VR.rgb(a[1]); R.tab = a[2]; R.pics = {}; for (var i = R.map.length - 1; i >= 0; i--) R.todo.push(i); back(R); } }); }
    else if (!L.stage(V)) { key = ""; L.room = null; if (L.select(V) && age % 6 === 0) faces(V); }
  };
  L.draw = function (x, y, w, h, s, ox, oy) {
    var g = DS.g, R = L.room; if (!R) return; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); var v = R.sky; g.fillStyle = "rgb(" + (v & 255) + "," + (v >> 8 & 255) + "," + (v >> 16 & 255) + ")"; g.fillRect(x, y, w, h); g.imageSmoothingEnabled = s < 1;
    if (R.bg) { var z = Math.max(s, h / 224), bw = 512 * z, X = -((ox * s * 0.5) % bw); if (X > 0) X -= bw; for (; X < w; X += bw) g.drawImage(R.bg, 0, 18, 512, 214, x + X, y, bw + 0.5, 224 * z); g.fillStyle = "rgba(255,255,255,.28)"; g.fillRect(x, y, w, h); }
    if (R.cv) g.drawImage(R.cv, x - ox * s, y - oy * s, R.w * s, R.h * s); g.restore();
  };
  return L;
})();
