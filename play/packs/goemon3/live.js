/* がんばれゴエモン3：町・野山・からくり屋敷の全体図を，いま動いているゲームのメモリ・VRAM・カートリッジの中の表から，その場で作る（素材のファイルは無い）．番地は NOTES.md
 *   GO.map … {key, room, c:絵, k:縮尺, w, h, out:外か, box:[左, 上, 右, 下], doors, gates, items}   GO.things(部屋, cb) … 部屋に置く物の表 */
window.GO = (function () {
  "use strict";
  var G = { map: null, icon: {}, things: {} }, busy = false, last = "", still = 0, rec = null, asked = {};
  function u16(b, o) { return b[o] | b[o + 1] << 8; }
  G.outdoor = function (r) { return r >= 0x100 && r < 0x140; }; G.indoor = function (r) { return r >= 0x140 && r < 0x190; }; G.inner = function (r) { return r < 0x100; };
  // 行き先の札：$84F000〜 に 4 バイトずつ（縦，横，部屋の番号）
  function records(cb) { if (rec) return cb(true); DS.read(0x84F000, 0x700, function (b) { rec = b; cb(!!b); }); }
  function dest(p) { return p >= 0xF0C0 && p < 0xF6B0 && !(p & 3) ? u16(rec, p - 0xF000 + 2) : -1; }
  // 置いてある物：$878A10 に部屋ごと 3 バイトの場所．頭が横・縦の数，つぎに区切りごとの場所（1 つ前から始まる），1 つ 6 バイト（横／4，縦，種類，向き，数）
  G.load = function (r, cb) {
    if (G.things[r]) return cb(G.things[r]); if (asked[r] > DS.tick - 60) return cb(null); asked[r] = DS.tick;
    records(function (ok) { if (!ok) return cb(null); DS.read(0x878A10 + r * 3, 3, function (p) { if (!p) return cb(null); var a = u16(p, 0), len = Math.min(0x1400, 0x10000 - a), T = { doors: [], gates: [], items: [] }; if (a < 0x8000 || p[2] < 0x80) { G.things[r] = T; return cb(T); }
      DS.read(p[2] << 16 | a, len, function (b) { if (!b) return cb(null); var w = b[0], h = b[1], add = r < 0x100 ? 256 : 0, i, q; if (!w || !h || w * h > 200) { G.things[r] = T; return cb(T); }
        for (i = 0; i < w * h; i++) { var s = u16(b, 2 + i * 2) - a, e = u16(b, 4 + i * 2) - a; for (q = s; q < e && q + 6 <= len && q > 0; q += 6) { if (!b[q]) continue; var j = i - 1, o = { x: (j % w) * 256 + ((b[q] & 63) << 2) + add, y: Math.floor(j / w) * 256 + b[q + 1] + add, t: b[q + 2], f: b[q + 3], p: u16(b, q + 4) }, d = dest(o.p); if (i < 1 || o.y < 0) continue;
          if (d >= 0) { o.to = d; o.n = T.doors.length; if (G.indoor(d) || r < 0x100) T.doors.push(o); else T.gates.push(o); } else if (r < 0x100 && (o.f === 0xBE || o.f === 0x3E) && (o.t === 4 || o.t >= 10 && o.t <= 12 || o.t === 14)) T.items.push(o); } }
        T.gates.forEach(function (o, i) { o.n = 100 + i; }); G.things[r] = T; cb(T); }); }); });
  };
  function layer(g, a, ptr, W, H, back, v, chr, pal, k, Wm, Hm) {      // 1 枚ぶん：区切り → 32×32 のマス → 8×8 の絵
    var at = VR.pic(512, 512), i, j, x, y, blank = {}; for (i = 0; i < 256; i++) for (j = 0; j < 16; j++) VR.sfc(at, v, chr, u16(a[0], i * 32 + j * 2), 4, pal, (i & 15) * 32 + (j & 3) * 8, (i >> 4) * 32 + (j >> 2) * 8);
    for (i = 0; i < 256; i++) { blank[i] = true; for (j = 0; j < 1024 && blank[i]; j++) if (at.px[((i >> 4) * 32 + (j >> 5)) * 512 + (i & 15) * 32 + (j & 31)]) blank[i] = false; }
    var img = at.done(), box = [1e9, 1e9, 0, 0]; for (y = 0; y < Math.min(H, Hm) * 8; y++) for (x = 0; x < Math.min(W, Wm) * 8; x++) { i = a[1][((ptr[(y >> 3) * W + (x >> 3)] & 127) * 64 + (y & 7) * 8 + (x & 7)) & (a[1].length - 1)]; if (blank[i]) continue; if (back) { g.fillStyle = back; g.fillRect(x * 32 * k, y * 32 * k, 32 * k, 32 * k); } g.drawImage(img, (i & 15) * 32, (i >> 4) * 32, 32, 32, x * 32 * k, y * 32 * k, 32 * k, 32 * k); box[0] = Math.min(box[0], x * 32); box[1] = Math.min(box[1], y * 32); box[2] = Math.max(box[2], x * 32 + 32); box[3] = Math.max(box[3], y * 32 + 32); } return box;
  }
  function build(V, key) {
    var W = V.rw & 255, H = V.rh & 255, W2 = V.w2 & 255, H2 = V.h2 & 255, r = V.room, lp = V.lpb << 16 | V.lp, lq = V.lqb << 16 | V.lq, two = G.outdoor(r) && W2 && H2 && lq >= 0x808000; if (!W || !H || W * H > 200 || lp < 0x808000) return;
    busy = true; G.load(r, function (T) { if (!T) { busy = false; return; }
      VR.many([[lp, W * H], [0x7FA000, 0x2000], [0x7FC000, 0x1000], [VR.VRAM, 0x10000], [VR.PAL, 512], [VR.REG, 0x50], [0x7E16E6, 24], [0x7E008E, 2], [0x7FD000, 0x2000], [0x7FF000, 0x1000], [two ? lq : 0x808000, two ? W2 * H2 : 1]], function (a) {
        busy = false; if (!a || u16(a[7], 0) !== r || (u16(a[6], 0x14) | a[6][0x16] << 16) !== lp) return;
        var pal = VR.rgb(a[4]), w = W * 256, h = H * 256, k = w * h > 4.2e6 ? 0.5 : 1, cv = DK.mk(w * k, h * k), g = cv.getContext("2d"), b, b2 = null; g.imageSmoothingEnabled = k < 1;
        if (two) b2 = layer(g, [a[8], a[9]], a[10], W2, H2, "rgb(" + (pal[0] & 255) + "," + (pal[0] >> 8 & 255) + "," + (pal[0] >> 16 & 255) + ")", a[3], (a[5][11] >> 4 & 15) << 13, pal, k, W, H); b = layer(g, [a[1], a[2]], a[0], W, H, 0, a[3], (a[5][11] & 15) << 13, pal, k, W, H); if (b2) b = [Math.min(b[0], b2[0]), Math.min(b[1], b2[1]), Math.max(b[2], b2[2]), Math.max(b[3], b2[3])]; if (b[0] > b[2]) return;
        G.map = { key: key, room: r, c: cv, k: k, w: w, h: h, out: G.outdoor(r), box: b, doors: T.doors, gates: T.gates, items: T.items }; if (G.onmap) G.onmap(G.map); if (!G.icon.face) face();
      }); });
  }
  // ゴエモンの顔：遊んでいるときの人物の絵から切り出す
  function face() { VR.many([[VR.VRAM, 0x10000], [VR.PAL, 512], [VR.OAM, 544], [0x7E0409, 6]], function (a) { if (!a) return; var o = a[2], X = u16(a[3], 0), Y = u16(a[3], 4), p = VR.pic(24, 24), pal = VR.rgb(a[1]), n = 0; for (var i = 127; i >= 0; i--) { var x = o[i * 4], y = o[i * 4 + 1], e = o[i * 4 + 2] | o[i * 4 + 3] << 8, hi = o[512 + (i >> 2)] >> (i & 3) * 2 & 3; if (hi & 1 || x < X - 16 || x > X + 14 || y < Y - 36 || y > Y - 8) continue; n++; VR.obj(p, a[0], 0xC000, e & 0x1FF, pal, e >> 9 & 7, x - X + 12, y - Y + 34, { w: hi & 2 ? 2 : 1, flip: e & 0x4000, vflip: e & 0x8000 }); } var f = 0; for (i = 0; i < p.px.length; i++) if (p.px[i]) f++; if (n && f > 180) { G.icon.face = p.done(); DS.save("goemon3.face", G.icon.face.toDataURL()); } }); }
  G.init = function () { var s = DS.load("goemon3.face", null); if (s) { var im = new Image(); im.onload = function () { G.icon.face = im; }; im.src = s; } };
  G.playing = function (V) { return V.st === 3 || V.st === 12; };
  G.step = function (V) {
    var key = V.room + "," + V.lpb + "," + V.lp; if (key !== last) { last = key; still = 0; } if (!G.playing(V) || (V.bright & 15) !== 15 || G.indoor(V.room) || V.room > 0x190 || V.pause) { still = 0; return; }
    still++; if (G.map && G.map.key === key) return; if (still > 8 && !busy && still % 8 === 1) build(V, key);
  };
  return G;
})();
