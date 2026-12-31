/* ご近所冒険隊：いまいる場所の地図・上に出ている人・会話の窓・たたかいの相手を，遊んでいるゲームから読む．町の絵だけは build.py の assets/t<横>_<縦>.png（512×512）と tall.png（全体 800×800）
 *   GK.mode(V) … "walk" 歩いている／"fight" たたかい／"" ほか
 *   GK.town(V) … 町の中か／ GK.room … 部屋の全体図 {c, w, h}／ GK.spr … いま上に出ている人の絵 {c, x, y（地図の上の左上）}
 *   GK.talk … 会話の窓の絵 [{c, day}]（新しいものが後ろ）／ GK.foe … たたかいの場面の絵（256×90） */
window.GK = (function () {
  "use strict";
  var L = { room: null, spr: null, talk: [], foe: null, open: false }, age = 0, busy = false, sb = false, tb = false, key = "", still = 0, last = "", same = 0, seen = {}, tile = {};
  L.mode = function (V) { return V.scr === 0x51 ? "walk" : V.scr === 0x46 && V.x5 > 0 ? "fight" : ""; };
  L.town = function (V) { return V.bank === 0xDE && V.map === 0; };
  L.tile = function (x, y) { var k = x + "_" + y; if (x < 0 || y < 0 || x > 4 || y > 4) return null; if (!tile[k]) { tile[k] = new Image(); tile[k].src = "assets/t" + k + ".png"; } return tile[k].width ? tile[k] : null; };
  L.all = function () { if (!tile.all) { tile.all = new Image(); tile.all.src = "assets/tall.png"; } return tile.all.width ? tile.all : null; };
  function u16(b, o) { return b[o] | b[o + 1] << 8; }
  function crc(b, n) { var h = 7, i; for (i = 0; i < (n || b.length); i++) h = (h * 31 + b[i]) >>> 0; return h; }
  // 部屋の全体図：並び（16×16 の部品の番号）→ 部品（8×8 の絵 4 枚）→ VRAM の絵
  function room(V) {
    busy = true; var p = V.bank << 16 | V.map; DS.read(0x7F8993, 4, function (hd) {
      var w = hd ? u16(hd, 0) >> 1 : 0, h = hd ? u16(hd, 2) : 0; if (!w || !h || w > 160 || h > 160 || w * h > 16384) { busy = false; return; }
      VR.many([[p, w * h * 2], [0x7F6993, 0x2000], [VR.VRAM, 0x8000], [VR.PAL, 256]], function (a) {
        busy = false; if (!a || L.mode(DS.V) !== "walk" || L.town(DS.V) || (DS.V.bank << 16 | DS.V.map) !== p) return; var k = [w, h, crc(a[0]), crc(a[1], 0x800), crc(a[3])].join(); if (k === key && L.room) return; key = k;
        var P = VR.pic(w * 16, h * 16), pal = VR.rgb(a[3]), y, x, q, i, x0 = w, y0 = h, x1 = 0, y1 = 0, c0 = u16(a[0], 0) & 0x1FF8; for (i = 0; i < P.px.length; i++) P.px[i] = pal[0];
        for (y = 0; y < h; y++) for (x = 0; x < w; x++) { var v = u16(a[0], (y * w + x) * 2), d = v & 0x1FF8; if (d !== c0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } for (q = 0; q < 4; q++) { var s = q ^ (v & 1) ^ (v & 2), e = u16(a[1], (d + s * 2) & 0x1FFF) ^ (v & 1 ? 0x4000 : 0) ^ (v & 2 ? 0x8000 : 0); VR.sfc(P, a[2], 0, e, 4, pal, x * 16 + (q & 1) * 8, y * 16 + (q >> 1) * 8); } }
        if (x1 < x0) { x0 = y0 = 0; x1 = w - 1; y1 = h - 1; } L.room = { c: P.done(), w: w * 16, h: h * 16, box: [x0 * 16, y0 * 16, (x1 + 1) * 16, (y1 + 1) * 16] };
      });
    });
  }
  function people(V, fight) {      // 上に出ている人の絵
    sb = true; VR.many([[VR.OAM, 544], [VR.VRAM + 0xC000, 0x4000], [VR.PAL, 512], [0x7F6973, 4]].concat(fight ? [[VR.VRAM, 0xA000]] : []), function (a) {
      sb = false; if (!a || L.mode(DS.V) !== (fight ? "fight" : "walk")) return; var o = a[0], pal = VR.rgb(a[2]), p = VR.pic(256, 232), i, b = L.buf || (L.buf = new Uint8Array(65536)); b.set(a[1], 0xC000);
      if (fight) { b.set(a[4], 0); for (var y = 7; y < 18; y++) for (var x = 0; x < 32; x++) { var e = u16(b, 0x8800 + (y * 32 + x) * 2); VR.sfc(p, b, 0, e, 4, pal, x * 8, y * 8); } }
      for (i = 127; i >= 0; i--) { var oy = o[i * 4 + 1]; if (oy >= 224) continue; var hi = o[512 + (i >> 2)] >> (i & 3) * 2 & 3, ox = o[i * 4] - (hi & 1 ? 256 : 0), at = o[i * 4 + 3]; if (fight ? oy > 134 : L.open && oy < 88 && ox < 84) continue; VR.obj(p, b, 0xC000, o[i * 4 + 2] | (at & 1) << 8, pal, at >> 1 & 7, ox, oy + 1, { flip: at & 64, vflip: at & 128, w: hi & 2 ? 2 : 1 }); }
      if (fight) { L.foe = p.done(); L.spr = null; } else L.spr = { c: p.done(), x: u16(a[3], 0), y: u16(a[3], 2) + 1 };
    });
  }
  // 会話の窓（背景3）：字が出そろって止まったら，窓の絵を1枚とっておく
  function talk(V) {
    tb = true; DS.read(VR.VRAM + 0xB800, 0x700, function (b) {
      tb = false; if (!b || L.mode(DS.V) !== "walk") return; var i, r0 = 99, r1 = -1, n = 0; for (i = 32; i < 27 * 32; i++) if (u16(b, i * 2)) { n++; var r = i >> 5; if (r < r0) r0 = r; if (r > r1) r1 = r; } L.open = n > 60; if (!L.open) { last = ""; same = 0; return; }
      var k = crc(b); if (k !== last) { last = k; same = 0; return; } if (++same !== 3) return;
      VR.many([[VR.VRAM + 0x8000, 0x4000], [VR.PAL, 512], [VR.OAM, 544], [VR.VRAM + 0xC000, 0x4000]], function (a) {
        if (!a) return; var v = L.b2 || (L.b2 = new Uint8Array(65536)), pal = VR.rgb(a[1]), o = a[2], h = Math.min(8, r1 - r0 + 1), p = VR.pic(256, h * 8), x, y; v.set(a[0], 0x8000); v.set(a[3], 0xC000); if (crc(v.subarray(0xB800, 0xBF00)) !== k) return;
        for (x = 127; x >= 0; x--) { var oy = o[x * 4 + 1] + 1 - r0 * 8, hi = o[512 + (x >> 2)] >> (x & 3) * 2 & 3, ox = o[x * 4], at = o[x * 4 + 3]; if (o[x * 4 + 1] >= 224 || oy < 4 || oy > h * 8 - 20 || ox < 10 || ox > 56 || hi & 1) continue; VR.obj(p, v, 0xC000, o[x * 4 + 2] | (at & 1) << 8, pal, at >> 1 & 7, ox, oy, { flip: at & 64, vflip: at & 128, w: hi & 2 ? 2 : 1 }); }
        for (y = 0; y < h; y++) for (x = 0; x < 32; x++) { var f = u16(v, 0xB800 + ((r0 + y) * 32 + x) * 2); if (f) VR.sfc(p, v, 0x8000, f, 2, pal, x * 8, y * 8); }
        var c = p.done(); var t = crc(b.slice((r0 + 1) * 64, (r0 + 6) * 64)); if (L.talk.length && L.talk[L.talk.length - 1].k === t) return; L.talk.push({ c: c, k: t, day: DS.V.day, h: h * 8 }); if (L.talk.length > 60) L.talk.shift(); if (L.onTalk) L.onTalk();
      });
    });
  }
  L.tick = function (V) {
    age++; var m = L.mode(V); if (m !== "walk") L.open = false; if (!m) { still = 0; L.spr = null; return; } if (still < 3) { still++; return; } if (!sb && age % 2 === 0) people(V, m === "fight"); if (m === "fight") return;
    if (!tb) talk(V); if (L.town(V)) { L.room = null; key = ""; } else if (!busy && (!L.room || age % 8 === 0)) room(V);
  };
  return L;
})();
