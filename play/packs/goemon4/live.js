/* がんばれゴエモン きらきら道中：道中・城・町の全体図を，いま動いているゲームのメモリ・VRAM・カートリッジの中の表から，その場で作る（素材のファイルは無い）．番地は NOTES.md
 *   GO.map … {key, room, c:絵, k:縮尺, w, h, town:町か, box:[左, 上, 右, 下], doors, gates, items}   GO.things(部屋, cb) … 部屋に置く物の表 */
window.GO = (function () {
  "use strict";
  var G = { map: null, icon: {}, things: {} }, busy = false, last = "", still = 0, rec = null, asked = {};
  function u16(b, o) { return b[o] | b[o + 1] << 8; }
  G.town = function (r) { return r >= 0x100 && r < 0x150; }; G.house = function (r) { return r >= 0x170 && r < 0x190; }; G.sky = function (r) { return r >= 0x1B0 && r < 0x1B5; };
  // 行き先の札：$9E8100〜 に 4 バイトずつ（縦／16，横／16，部屋の番号）
  function dest(p) { return p >= 0x8110 && p < 0x8800 && !(p & 3) ? u16(rec, p - 0x8100 + 2) : -1; }
  // 置いてある物：$8E8000 に部屋ごと 3 バイトの場所．頭が横・縦の数，つぎに区切りごとの場所（1 つ前から始まる），1 つ 6 バイト（横／4，縦，種類，向き，数）．図の上では横・縦に 256 を足す
  G.load = function (r, cb) {
    if (G.things[r]) return cb(G.things[r]); if (asked[r] > DS.tick - 60) return cb(null); asked[r] = DS.tick;
    DS.read(0x9E8100, 0x700, function (b0) { if (!b0) return cb(null); rec = b0; DS.read(0x8E8000 + r * 3, 3, function (p) { if (!p) return cb(null); var a = u16(p, 0), len = Math.min(0x1400, 0x10000 - a), T = { w: 0, h: 0, doors: [], gates: [], items: [] }; if (a < 0x8000 || p[2] < 0x80) { G.things[r] = T; return cb(T); }
      DS.read(p[2] << 16 | a, len, function (b) { if (!b) return cb(null); var w = b[0], h = b[1], i, q; if (!w || !h || w * h > 200) { G.things[r] = T; return cb(T); } T.w = w * 256; T.h = h * 256;
        for (i = 1; i <= w * h; i++) { var s = u16(b, 2 + i * 2) - a, e = u16(b, 4 + i * 2) - a; for (q = s; q < e && q + 6 <= len && q > 0; q += 6) { if (!b[q]) continue; var j = i - 1, o = { x: (j % w) * 256 + ((b[q] & 63) << 2) + 256, y: Math.floor(j / w) * 256 + b[q + 1] + 256, t: b[q + 2], p: u16(b, q + 4) }, d = -1;
          if (o.t === 0x36) { d = dest(o.p); if (d >= 0) { o.to = d; o.n = T.doors.length; T.doors.push(o); } } else if (o.t === 0x32 || o.t === 0x33 || o.t === 0x2C || o.t === 0x2F) { d = dest(o.p); if (d >= 0 && d !== r) { o.to = d; T.gates.push(o); } }
          else if (r < 0x100 && (o.t === 0xD7 && o.p >> 8 !== 1 || o.t === 0xD8 || o.t === 0xDD || o.t === 0xE4)) { o.k = o.t === 0xD7 ? (o.p >> 8 ? "up" : "coin") : o.t === 0xD8 ? "fuku" : o.t === 0xDD ? "jar" : "cat" + Math.min(2, o.p >> 8); o.id = o.p & 255; T.items.push(o); } } }
        T.gates.forEach(function (o, i) { o.n = 100 + i; }); G.things[r] = T; cb(T); }); }); });
  };
  function layer(g, a, ptr, W, H, back, v, chr, pal, k, Wm, Hm) {      // 1 枚ぶん：区切り → 32×32 のマス → 8×8 の絵
    var at = VR.pic(512, 512), i, j, x, y, blank = {}; for (i = 0; i < 256; i++) for (j = 0; j < 16; j++) VR.sfc(at, v, chr, u16(a[0], i * 32 + j * 2), 4, pal, (i & 15) * 32 + (j & 3) * 8, (i >> 4) * 32 + (j >> 2) * 8);
    for (i = 0; i < 256; i++) { blank[i] = true; for (j = 0; j < 1024 && blank[i]; j++) if (at.px[((i >> 4) * 32 + (j >> 5)) * 512 + (i & 15) * 32 + (j & 31)]) blank[i] = false; }
    var img = at.done(), box = [1e9, 1e9, 0, 0]; for (y = 0; y < Math.min(H, Hm) * 8; y++) for (x = 0; x < Math.min(W, Wm) * 8; x++) { i = a[1][((ptr[(y >> 3) * W + (x >> 3)] & 127) * 64 + (y & 7) * 8 + (x & 7)) & (a[1].length - 1)]; if (blank[i]) continue; if (back) { g.fillStyle = back; g.fillRect(x * 32 * k, y * 32 * k, 32 * k, 32 * k); } g.drawImage(img, (i & 15) * 32, (i >> 4) * 32, 32, 32, x * 32 * k, y * 32 * k, 32 * k, 32 * k); box[0] = Math.min(box[0], x * 32); box[1] = Math.min(box[1], y * 32); box[2] = Math.max(box[2], x * 32 + 32); box[3] = Math.max(box[3], y * 32 + 32); } return box;
  }
  function build(V, key) {
    var W = V.rw & 255, H = V.rh & 255, r = V.room, lp = V.lpb << 16 | V.lp; if (!W || !H || W * H > 200 || lp < 0x808000) return;
    busy = true; G.load(r, function (T) { if (!T) { busy = false; return; }
      VR.many([[lp, W * H], [0x7FA000, 0x2000], [0x7FC000, 0x1000], [VR.VRAM, 0x10000], [VR.PAL, 512], [VR.REG, 0x50], [0x7E16E6, 24], [0x7E00B6, 2]], function (a) {
        busy = false; if (!a || u16(a[7], 0) !== r || (u16(a[6], 0x14) | a[6][0x16] << 16) !== lp) return;
        var pal = VR.rgb(a[4]), w = W * 256, h = H * 256, k = w * h > 4.2e6 ? 0.5 : 1, cv = DK.mk(w * k, h * k), g = cv.getContext("2d"), b; g.imageSmoothingEnabled = k < 1;
        b = layer(g, [a[1], a[2]], a[0], W, H, 0, a[3], (a[5][11] & 15) << 13, pal, k, W, H); if (b[0] > b[2]) { G.none = r; return; } G.none = -1;
        if (T.w) b = [Math.max(b[0], 256), b[1], Math.min(b[2], T.w + 256), b[3]];
        G.map = { key: key, room: r, c: cv, k: k, w: w, h: h, town: G.town(r), box: b, doors: T.doors, gates: T.gates, items: T.items }; if (!G.icon.face) face();
      }); });
  }
  // 人物の表から，画面の (X, Y) のまわりの絵を切り出す
  function cut(X, Y, x0, y0, w, h, min, cb) { VR.many([[VR.VRAM, 0x10000], [VR.PAL, 512], [VR.OAM, 544], [VR.REG, 2]], function (a) { if (!a) return; var o = a[2], p = VR.pic(w, h), pal = VR.rgb(a[1]), n = 0, i, big = [16, 32, 64][a[3][1] >> 5] || 16; for (i = 127; i >= 0; i--) { var x = o[i * 4], y = o[i * 4 + 1], e = u16(o, i * 4 + 2), hi = o[512 + (i >> 2)] >> (i & 3) * 2 & 3, z = hi & 2 ? big : 8; if (hi & 1 || z > 16 || x < X + x0 - 2 || x + z > X + x0 + w + 2 || y < Y + y0 - 2 || y + z > Y + y0 + h + 2) continue; n++; VR.obj(p, a[0], 0xC000, e & 0x1FF, pal, e >> 9 & 7, x - X - x0, y - Y - y0, { w: hi & 2 ? 2 : 1, flip: e & 0x4000, vflip: e & 0x8000 }); } var f = 0; for (i = 0; i < p.px.length; i++) if (p.px[i]) f++; if (n && f > min) cb(p.done()); }); }
  function keep(k, c) { G.icon[k] = c; DS.save("goemon4.i." + k, c.toDataURL()); }
  function face() { VR.many([[0x7E0409, 6]], function (a) { if (a) cut(u16(a[0], 0), u16(a[0], 4), -12, -34, 24, 24, 180, function (c) { keep("face", c); }); }); }
  // 本物の つぼ・ねこ・福助などの絵：近くに人がいないとき，画面に見えている物から 1 度だけ切り出す
  var KEY = ["face", "jar", "fuku", "coin", "up", "cat0", "cat1", "cat2"];
  function snap(V) { var m = G.map; if (!m || m.room !== V.room || m.town || DS.tick % 6) return; for (var i = 0; i < m.items.length; i++) { var o = m.items[i], X = o.x - V.cx, Y = o.y - V.cy; if (G.icon[o.k] || X < 30 || X > 226 || Y < 30 || Y > 176 || Math.abs(X - V.px) < 34 && Math.abs(Y - V.py) < 40) continue; (function (k) { cut(X, Y, -10, -14, 20, 20, 70, function (c) { if (!G.icon[k]) keep(k, c); }); })(o.k); return; } }
  G.init = function () { KEY.forEach(function (k) { var s = DS.load("goemon4.i." + k, null); if (s) { var im = new Image(); im.onload = function () { G.icon[k] = im; }; im.src = s; } }); };
  G.playing = function (V) { return V.st === 3; };
  G.step = function (V) {
    var key = V.room + "," + V.lpb + "," + V.lp; if (key !== last) { last = key; still = 0; } if (!G.playing(V) || (V.bright & 15) !== 15 || V.room >= 0x150) { still = 0; return; }
    still++; if (G.none === V.room) return; if (G.map && G.map.key === key) { if (!G.icon.face && DS.tick % 40 === 0) face(); snap(V); return; } if (still > 8 && !busy && still % 8 === 1) build(V, key);
  };
  return G;
})();
