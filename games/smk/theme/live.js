/* スーパーマリオカート：遊んでいるゲームのメモリと VRAM から，コースの図（1024×1024）と8人の顔を，その場で本物の絵のまま組み立てる（素材のファイルは無い）．
 *   KL.tick(V)  … 値が届くたびに呼ぶ
 *   KL.course   … いまのコース {c, trk, edge:外側の色}．レースの外では最後に走ったコース
 *   KL.head(番号)… 顔の絵が使えるか（ART の h0〜h7：マリオ・ルイージ・クッパ・ピーチ・ドンキーJr・ノコノコ・キノピオ・ヨッシー） */
window.KL = (function () {
  "use strict";
  var L = { course: null, art: false }, busy = false, key = "", steady = 0, age = 0, full = false;
  var PAL = [1, 2, 0, 3, 3, 2, 1, 0];
  window.ART = window.ART || {}; for (var i = 0; i < 8; i++) window.ART["h" + i] = [i * 16, 0, 16, 16];
  function toImg(u, cb) { var im = new Image(); im.onload = function () { cb(im); }; im.src = u; }
  L.init = function () { var s = DS.load("smk_head", null); if (s) toImg(s, function (im) { DS.img.art = im; L.art = true; }); };
  L.racing = function (V) { return V.mode === 2 && (V.sub === 4 || V.sub === 6); };
  function tile(C, n, x, y) { var w = 1024, o = n * 64, j, i, v = C.v; for (j = 0; j < 8; j++) for (i = 0; i < 8; i++) C.px[(y * 8 + j) * w + x * 8 + i] = C.pal[v[(o + j * 8 + i) * 2 + 1]]; }
  function load(V) {
    busy = true; var k = key, trk = V.trk;
    VR.many([[0x7F0000, 0x4000], [VR.VRAM, 0x8000], [VR.PAL, 512], [VR.VRAM + 0xC400, 0x400]], function (a) {
      busy = false; if (!a || k !== key) return; var p = VR.pic(1024, 1024), C = { px: p.px, v: a[1], pal: VR.rgb(a[2]), m: a[0], trk: trk, p: p }, x, y; for (y = 0; y < 128; y++) for (x = 0; x < 128; x++) tile(C, a[0][y * 128 + x], x, y);
      C.c = p.done(); C.g = C.c.getContext("2d"); var e = C.px[3 * 1024 + 1020]; C.edge = "rgb(" + (e & 255) + "," + (e >> 8 & 255) + "," + (e >> 16 & 255) + ")"; L.course = C; thumb(C);
      heads(a[3], a[2]);
    });
  }
  function heads(d, pb) { var p = VR.pic(128, 16), pal = VR.rgb(pb), i, n = 0; for (i = 0; i < 8; i++) for (var t = 0; t < 4; t++) VR.obj(p, d, 0, (t >> 1) * 16 + i * 2 + (t & 1), pal, PAL[i], i * 16 + (t & 1) * 8, (t >> 1) * 8); for (i = 0; i < 8; i++) { var bg = p.px[i * 16]; for (var q = 0; q < 256; q++) { var at = (q >> 4) * 128 + i * 16 + (q & 15); if (p.px[at] === bg) p.px[at] = 0; else if (p.px[at]) n++; } } /* 札の地の色は抜く */ if (n < 600) return; DS.img.art = p.done(); L.art = true; for (i = 0; i < 8; i++) { DK.drop("st:h" + i); } try { DS.save("smk_head", p.c.toDataURL()); } catch (e) {} }
  L.thumbs = {}; var stored = DS.load("smk_thumb", {}); Object.keys(stored).forEach(function (k) { toImg(stored[k], function (im) { L.thumbs[k] = im; }); });
  function thumb(C) { var c = document.createElement("canvas"); c.width = c.height = 96; var g = c.getContext("2d"); g.imageSmoothingEnabled = true; if ("imageSmoothingQuality" in g) g.imageSmoothingQuality = "high"; g.drawImage(C.c, 0, 0, 96, 96); L.thumbs[C.trk] = c; try { stored[C.trk] = c.toDataURL(); DS.save("smk_thumb", stored); } catch (e) {} }
  function refresh() {      // 取ったコインや，押された ? を写す
    var C = L.course; if (busy || !C) return; busy = true; DS.read(0x7F0000, 0x4000, function (m) { busy = false; if (!m || C !== L.course || !key) return; var n = 0, i; for (i = 0; i < 0x4000; i++) if (m[i] !== C.m[i]) { C.m[i] = m[i]; tile(C, m[i], i & 127, i >> 7); n++; } if (n) C.p.done(); });
  }
  L.tick = function (V) {
    age++; if (!L.racing(V)) { steady = 0; key = ""; return; } if (key && key.split(":")[0] !== String(V.trk)) { steady = 0; key = ""; } /* レース中に，別のコースの保存へ飛んだとき */ if (steady < 3) { steady++; return; }
    if (!key) { key = V.trk + ":" + age; full = V.sub === 6; load(V); } else if (!full && V.sub === 6 && !busy) { full = true; load(V); } else if (age % 10 === 0) refresh();
  };
  return L;
})();
