/* 極上パロディウス：遊んでいるゲームの RAM・VRAM・ROM から，いる物・この先に出る物・敵の絵を読む（素材のファイルは無い）
 *   GP.tick(V)   … 値が届くたびに呼ぶ
 *   GP.objs      … いる物 [{s: 席, t: 種類, x, y, hp, col, w, h}]
 *   GP.list[面]  … その面で出る物の表 [{at: 出る所（面のはじめからの長さ）, x, y, t: 種類}]．画面の動きが 途中で はじめに戻る面は seg で区切る／GP.goal[面] … 最後の番地／GP.span[面] … 表の [頭, 終わり, 区切りの数]
 *   GP.pic[種類] … 敵の絵（遊びながら 1 枚ずつ写す）／GP.bar … 上の画面の パワーアップの帯／GP.drops … 落とし物の順番 */
window.GP = (function () {
  "use strict";
  var L = { objs: [], list: {}, goal: {}, span: {}, pic: {}, bar: null, drops: null }, age = 0, ob = false, pb = false, wait = {}, bb = false;
  function u16(b, o) { return b[o] | b[o + 1] << 8; } function s16(b, o) { var v = u16(b, o); return v > 32767 ? v - 65536 : v; }
  L.play = function (V) { return V.ship !== 0 && V.ptr >= 0x8000 && V.stg < 10; };
  function load(st) {      // 面ごとの「何が どこで出るか」の表（番地は ROM の $86:8154，中身は $89）
    wait[st] = 1; DS.read(0x868154, 20, function (a) { if (!a) { delete wait[st]; return; } var p = u16(a, st * 2), n = Math.min(0x1C00, 0x10000 - p); DS.read(0x890000 | p, n, function (b) {
      delete wait[st]; if (!b) return; var E = [], o, last = 0, seg = 0, max = 0; for (o = 0; o + 14 <= n; o += 14) { var at = u16(b, o); if (at >= 0xFF00) break; if (at < last) seg++; last = at; max = Math.max(max, at); var t = u16(b, o + 8), x = u16(b, o + 2); if (t < 0x8000 && t > 0 && x !== 0xDDDD) E.push({ p: p + o, seg: seg, at: at, x: s16(b, o + 2), y: s16(b, o + 4), t: t }); } L.list[st] = E; L.goal[st] = max || 1; L.span[st] = [p, p + o, seg]; }); });
  }
  function table(b) { var o = []; for (var a = 0; a + 0x50 <= b.length; a += 0x50) { var t = u16(b, a + 0x12); if (!t || !(b[a] | b[a + 1]) && t < 0x200) continue; o.push({ s: a, t: t, x: s16(b, a + 0xA), y: s16(b, a + 0xE), w: b[a + 0x14], h: b[a + 0x16], hp: s16(b, a + 0x40), col: b[a + 0x24] }); } L.objs = o; }
  var SKIP = { 0x1B8: 1, 2: 1, 0x4C: 1, 0x1C: 1, 4: 1, 6: 1, 0x30: 1, 0x2E: 1, 0x18: 1, 0x1A: 1, 0x1E: 1, 0x10: 1, 0x12: 1 };
  L.skip = SKIP;
  function shoot() {      // まわりに ほかの物が いない敵を1つ選んで 絵を写す
    var E = L.list[DS.V.stg] || [], c = L.objs.filter(function (o) { return !L.pic[o.t] && E.some(function (e) { return e.t === o.t; }) && !SKIP[o.t] && o.t < 0x200 && o.x > 24 && o.x < 232 && o.y > 34 && o.y < 190 && o.w > 3 && !L.objs.some(function (q) { return q !== o && q.t !== 0x1B8 && Math.abs(q.x - o.x) < o.w + q.w + 8 && Math.abs(q.y - o.y) < o.h + q.h + 8; }) && Math.abs(DS.V.sx - o.x) > 34; })[0]; if (!c || pb) return; pb = true;
    VR.many([[VR.OAM, 544], [VR.VRAM + 0xC000, 0x4000], [VR.PAL, 512], [0x7E0D00 + c.s, 0x50], [VR.OAM, 512]], function (a) {
      pb = false; if (!a || u16(a[3], 0x12) !== c.t) return; var o = a[0], i, X = s16(a[3], 0xA), Y = s16(a[3], 0xE), R = Math.min(22, Math.max(c.w, c.h) + 9), p = VR.pic(48, 48), pal = VR.rgb(a[2]), n = 0;
      for (i = 127; i >= 0; i--) { var h = o[512 + (i >> 2)] >> (i & 3) * 2 & 3, z = h & 2 ? 16 : 8, x = o[i * 4] - (h & 1 ? 256 : 0), y = o[i * 4 + 1] + 1, at = o[i * 4 + 3]; if (Math.abs(x + z / 2 - X) > R || Math.abs(y + z / 2 - Y) > R) continue; n++; if (o[i * 4 + 2] !== a[4][i * 4 + 2] || at !== a[4][i * 4 + 3]) return; VR.obj(p, a[1], 0, o[i * 4 + 2] | (at & 1) << 8, pal, at >> 1 & 7, x - X + 24, y - Y + 24, { flip: at & 64, vflip: at & 128, w: z >> 3 }); }
      var m = 0; for (i = 0; i < 2304; i++) if (p.px[i]) m++; if (n && m > 50) { L.pic[c.t] = p.done(); if (L.gotPic) L.gotPic(c.t, p.c, c.hp); }
    });
  }
  function bar() {      // 下のパワーアップの帯（背景3）を そのまま写す
    if (bb) return; bb = true; VR.many([[VR.VRAM + 0x8000, 0x4000], [VR.PAL, 64], [VR.REG, 0x50]], function (a) {
      bb = false; if (!a || (a[2][5] & 7) !== 1) return; var r = a[2], map = ((r[9] >> 2 & 63) << 11) - 0x8000, chr = ((r[12] & 15) << 13) - 0x8000; if (map < 0 || chr < 0) return; var bx = r[0x48] & 255, by = r[0x4A] & 255, p = VR.pic(256, 16), pal = VR.rgb(a[1]), y0 = (208 + by) & 255, x, y, m = 0;
      for (y = 0; y < 3; y++) for (x = 0; x < 33; x++) { var q = map + (((y0 >> 3) + y & 31) * 32 + ((bx >> 3) + x & 31)) * 2, e = a[0][q] | a[0][q + 1] << 8, k = (e & 1023) * 16 + chr; if (k + 16 > 0x4000) continue; VR.sfc(p, a[0], chr, e, 2, pal, x * 8 - (bx & 7), y * 8 - (y0 & 7)); } for (x = 0; x < p.px.length; x += 3) if (p.px[x]) m++; L.bar = m > 200 ? p.done() : null;
    });
  }
  L.tick = function (V) {
    age++; if (!L.drops) { L.drops = []; DS.read(0x86A3BE, 40, function (b) { if (!b) { L.drops = null; return; } for (var i = 0; i < 20; i++) { var t = u16(b, i * 2); if (t === 0xFFFF) break; L.drops.push(t); } }); }
    if (!L.play(V)) { L.objs = []; L.bar = null; return; } if (!L.list[V.stg] && !wait[V.stg]) load(V.stg);
    if (!ob) { ob = true; DS.read(0x7E0D00, 0x50 * 38, function (b) { ob = false; if (b) { table(b); if (age % 3 === 0) shoot(); } }); } if (age % 5 === 0) bar();
  };
  return L;
})();
