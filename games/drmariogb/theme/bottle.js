/* ビンの計算（下画面と，問題を作る make_puzzles.js の両方で使う）．マスの値：0 空，0x81〜0x83 ウイルス，0x18＋色 左半分，0x1C 右半分，0x10 上半分，0x14 下半分，1〜3 かけら．色＝下の 2 ビット（1〜3） */
(function (W) {
  "use strict"; var B = W.BTL = {};
  B.vir = function (v) { return v >= 0x80; };
  B.settle = function (f) {
    for (var mv = true; mv;) { mv = false; for (var r = 14; r >= 0; r--) for (var c = 0; c < 8; c++) { var i = r * 8 + c, v = f[i], k = v & 0x1C; if (!v || v >= 0x80 || k === 0x1C || k === 0x10 || f[i + 8]) continue; if (k === 0x18) { if (f[i + 9]) continue; f[i + 8] = v; f[i + 9] = f[i + 1]; f[i] = f[i + 1] = 0; } else { f[i + 8] = v; f[i] = 0; if (k === 0x14) { f[i] = f[i - 8]; f[i - 8] = 0; } } mv = true; } }
  };
  B.lines = function (f) {
    var kill = null, r, c, i, k, n; for (r = 0; r < 16; r++) for (c = 0; c < 8; c++) { i = r * 8 + c; if (!f[i]) continue; var q = f[i] & 3; if (c === 0 || !f[i - 1] || (f[i - 1] & 3) !== q) { n = 1; while (c + n < 8 && f[i + n] && (f[i + n] & 3) === q) n++; if (n > 3) { kill = kill || {}; for (k = 0; k < n; k++) kill[i + k] = 1; } } if (r === 0 || !f[i - 8] || (f[i - 8] & 3) !== q) { n = 1; while (r + n < 16 && f[i + n * 8] && (f[i + n * 8] & 3) === q) n++; if (n > 3) { kill = kill || {}; for (k = 0; k < n; k++) kill[i + k * 8] = 1; } } } return kill;
  };
  // n＝れんさ，v＝消えるウイルスの数，cells＝1 回めに消える所，shots＝けいこ用のコマ
  B.simulate = function (f0, film) {
    var f = f0.slice(), n = 0, v = 0, cells = null, k, shots = []; while ((k = B.lines(f))) { n++; if (!cells) cells = k; if (film) shots.push({ f: f.slice(), gone: k }); Object.keys(k).map(Number).forEach(function (p) { var w = f[p], t = w & 0x1C; if (w >= 0x80) { v++; return; } var q = t === 0x18 ? p + 1 : t === 0x1C ? p - 1 : t === 0x10 ? p + 8 : t === 0x14 ? p - 8 : -1; if (q >= 0 && !k[q]) f[q] &= 3; }); Object.keys(k).forEach(function (p) { f[p] = 0; }); B.settle(f); } return { n: n, v: v, f: f, cells: cells, shots: shots };
  };
  // 列 c に，横（rot 0：a 左 b 右）か縦（rot 1：a 下 b 上）で落とす
  B.put = function (f, c, rot, a, b) { var r = -1, g; if (rot === 0) { if (c > 6 || c < 0) return null; while (r < 15 && !f[(r + 1) * 8 + c] && !f[(r + 1) * 8 + c + 1]) r++; if (r < 0) return null; g = f.slice(); g[r * 8 + c] = 0x18 | a; g[r * 8 + c + 1] = 0x1C | b; return { f: g, at: [r * 8 + c, r * 8 + c + 1] }; } if (c < 0 || c > 7) return null; while (r < 15 && !f[(r + 1) * 8 + c]) r++; if (r < 1) return null; g = f.slice(); g[r * 8 + c] = 0x14 | a; g[r * 8 - 8 + c] = 0x10 | b; return { f: g, at: [r * 8 + c, r * 8 - 8 + c] }; };
  B.tries = function (a, b) { return a === b ? [[0, a, b], [1, a, b]] : [[0, a, b], [0, b, a], [1, a, b], [1, b, a]]; };
  // ウイルスごとに，あと何こ同じ色を置けば消えるか（縦・横の 4 マスの窓のうち，ほかの色が無いもので最小．9＝いまは消せない）
  B.need = function (f) { var o = {}; for (var i = 0; i < 128; i++) if (f[i] >= 0x80) { var q = f[i] & 3, r = i >> 3, c = i & 7, best = 9; for (var d = 0; d < 2; d++) for (var s = -3; s < 1; s++) { var m = 0, ok = true; for (var k = 0; k < 4; k++) { var y = r + (d ? 0 : s + k), x = c + (d ? s + k : 0); if (y < 0 || y > 15 || x < 0 || x > 7) { ok = false; break; } var w = f[y * 8 + x]; if (!w) m++; else if ((w & 3) !== q) { ok = false; break; } } if (ok) best = Math.min(best, m); } o[i] = best; } return o; };
})(typeof window === "undefined" ? globalThis : window);
