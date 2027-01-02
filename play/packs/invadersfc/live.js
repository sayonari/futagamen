/* スペースインベーダー：敵の並び（$7E0B00〜 種類，$0C00〜 横，$0C80〜 縦）と，字・敵の絵を，遊んでいるゲームから読む
 *   IV.grid … [{k:種類 0〜2, x, y, a:生きているか}] 55 匹（下の段の左から）／ IV.pic[名前] … 16×8 の白い絵（inv0 inv1 inv2 ship ufo） */
window.IV = (function () {
  "use strict";
  var L = { grid: [], pic: {}, font: false }, busy = false, age = 0;
  var ROWS = [" !\"#$%&'()*+,-./", "0123456789:;<=>?", " ABCDEFGHIJKLMNO", "PQRSTUVWXYZ[¥]^_"];
  L.tick = function (V) {
    age++; if (V.on !== 1) return; if (!L.fontC && !busy) { busy = true; VR.many([[VR.VRAM + 0x8000, 0x600], [VR.VRAM + 0xC000, 0x2000]], function (a) {
      busy = false; if (!a) return; var i, bits = 0, f = a[0]; for (i = 0x30 * 16; i < 0x3A * 16; i++) if (f[i]) bits++; if (bits < 60) return; var p = VR.pic(128, 32), pal = [0, 0xFFFFFFFF, 0xFFFFFFFF, 0xFFFFFFFF]; for (i = 0; i < 64; i++) VR.gb(p, f, (i + 32) * 16, pal, (i & 15) * 8, (i >> 4) * 8, 0, 0, true); L.fontC = p.done(); DS.font(L.fontC, { rows: ROWS, daku: "none" });
      function pic(t, w) { var q = VR.pic(w * 8, 16), k; for (k = 0; k < w * 2; k++) VR.obj(q, big(a[1]), 0xC000, t + (k % w) + (k / w | 0) * 16, WHITE, 0, (k % w) * 8, (k / w | 0) * 8, {}); return q.done(); }
      L.pic.inv0 = pic(0x42, 2); L.pic.inv1 = pic(0x46, 2); L.pic.inv2 = pic(0x4A, 2); L.pic.ship = pic(0x60, 2); L.pic.ufo = pic(0x68, 3); if (L.got) L.got();
    }); }
    if (age % 2 === 0 && !L.gb) { L.gb = true; DS.read(0x7E0B00, 0x1B7, function (b) { L.gb = false; if (!b) return; var g = [], i; for (i = 0; i < 55; i++) g.push({ k: i < 22 ? 0 : i < 44 ? 1 : 2, x: b[0x100 + i], y: b[0x180 + i], a: b[i] !== 0 }); L.grid = g; }); }
  };
  var WHITE = new Uint32Array(256); WHITE.fill(0xFFFFFFFF); function big(b) { var v = new Uint8Array(65536); v.set(b, 0xC000); return v; }
  L.rows = ROWS; return L;
})();
