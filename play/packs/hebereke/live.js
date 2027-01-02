/* すごいへべれけ：人物の絵を，遊んでいるゲームの VRAM から写す（素材のファイルは無い）
 *   HB.fight(V) … たたかいの画面か／ HB.pic[番号] … 人物の絵（選ぶ画面で写す．32×32）／ HB.face[番号] … 顔の絵（たたかいの下の帯で写す．16×16）
 *   HB.snap(cb) … いまの1Pのまわりの絵（64×64）を撮る */
window.HB = (function () {
  "use strict";
  var L = { pic: {}, face: {} }, busy = false, age = 0;
  L.fight = function (V) { return V.sc1 === 0x6F && (V.mode & 7) === 1 && (V.h0 > 0 || V.h1 > 0); };
  function objs(cb) { VR.many([[VR.OAM, 544], [VR.VRAM, 0x10000], [VR.PAL, 512], [VR.REG, 16]], function (a) { if (!a) return cb(null); cb({ o: a[0], v: a[1], pal: VR.rgb(a[2]), base: (a[3][1] & 7) << 14 & 0xFFFF, gap: ((a[3][1] >> 3 & 3) + 1) << 13, size: a[3][1] >> 5 }); }); }
  function draw(p, d, x0, y0, test) { var BIG = [2, 4, 8, 4, 8, 8][d.size] || 2, SM = [1, 1, 1, 2, 2, 4][d.size] || 1, n = 0; for (var i = 127; i >= 0; i--) { var y = d.o[i * 4 + 1]; if (y >= 224) continue; var h = d.o[512 + (i >> 2)] >> (i & 3) * 2 & 3, x = d.o[i * 4] - (h & 1 ? 256 : 0), at = d.o[i * 4 + 3], w = h & 2 ? BIG : SM; if (!test(x, y, w * 8, at)) continue; n++; VR.obj(p, d.v, d.base + (at & 1 ? d.gap - 0x2000 : 0), d.o[i * 4 + 2] | (at & 1) << 8, d.pal, at >> 1 & 7, x - x0, y + 1 - y0, { flip: at & 64, vflip: at & 128, w: w }); } return n; }
  function select() {      // 人物を選ぶ画面：8つの枠の中の絵がそろっている時だけ写す
    busy = true; objs(function (d) {
      busy = false; if (!d || DS.V.sc1 !== 0x74) return; var got = [], i; for (i = 0; i < 8; i++) { var bx = 28 + (i & 3) * 56, by = 51 + (i >> 2) * 96, p = VR.pic(32, 32), n = draw(p, d, bx, by + 1, function (x, y, w) { return w === 16 && (x === bx || x === bx + 16) && (y === by || y === by + 16); }); if (n !== 4) return; got.push(p.done()); }
      got.forEach(function (c, k) { L.pic[k] = c; if (L.gotPic) L.gotPic(k, c); });
    });
  }
  function faces(V) { busy = true; objs(function (d) { busy = false; if (!d || !L.fight(DS.V)) return; for (var i = 0; i < 4; i++) (function (i) { var c = DS.V["c" + i], x0 = [8, 64, 144, 200][i]; if (c > 7 || L.face[c]) return; var p = VR.pic(16, 16), n = draw(p, d, x0, 201, function (x, y) { return Math.abs(x - x0) < 5 && y > 194 && y < 206; }), k = 0; for (var q = 0; q < 256; q++) if (p.px[q]) k++; if (n && k > 90) { L.face[c] = p.done(); if (L.gotFace) L.gotFace(c, p.c); } })(i); }); }
  // 人物の絵は VRAM の頭から（下の帯だけ $C000 から．画面の途中で切りかわる）
  L.snap = function (cb) { var V = DS.V, x0 = V.x0 - 24; objs(function (d) { if (!d) return cb(null); d.base = 0; d.gap = 0x2000; var me = null, i; for (i = 0; i < 128; i++) { var y = d.o[i * 4 + 1], at = d.o[i * 4 + 3]; if (y < 176 && Math.abs(d.o[i * 4] - V.x0 + 8) < 20) { me = me === null ? y : (me + y) / 2; } } var p = VR.pic(64, 64), n = draw(p, d, x0, (me === null ? 80 : me) - 33, function (x, y) { return y < 164; }); cb(n ? p.done() : null); }); };
  L.tick = function (V) { age++; if (busy || age % 5) return; if (V.sc1 === 0x74 && !L.pic[7]) select(); else if (L.fight(V) && V.time < 99) for (var i = 0; i < 4; i++) if (V["h" + i] > 0 && V["c" + i] < 8 && !L.face[V["c" + i]]) { faces(V); break; } };
  return L;
})();
