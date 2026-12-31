/* F-ZERO：遊んでいるゲームのメモリと VRAM から，コース全体の図（1/4 の大きさで 2048×1024）と道すじの表を，その場で組み立てる（素材のファイルは無い）．
 *   FL.tick(V)  … 値が届くたびに呼ぶ
 *   FL.course   … {c: canvas, id, n: 点の数, p: [[x, y], …], cum: 頭からの道のり, len: 1周, box, curves: [{at, end, ang, x, y}]}
 *   FL.col[k]   … 人物の色の組 k を代表する色（ほかの車の印に使う） */
window.FL = (function () {
  "use strict";
  var L = { course: null, col: [] }, busy = false, key = "", age = 0, steady = 0;
  var PRAC = [0, 1, 2, 3, 4, 8, 12];
  L.id = function (V) { return V.prac ? (V.crs < 7 ? PRAC[V.crs] : -1) : V.crs < 15 ? V.crs : -1; };
  L.racing = function (V) { return V.mode === 2 && V.sub === 3; };
  function hex(e) { return "rgb(" + (e & 255) + "," + (e >> 8 & 255) + "," + (e >> 16 & 255) + ")"; }
  function wrap(a) { while (a > Math.PI) a -= 6.283185; while (a < -Math.PI) a += 6.283185; return a; }
  L.wrap = wrap;
  function edge(d) { var r = 0, g = 0, b = 0, i; for (i = 0; i < 4096; i++) { var e = d[i * 511]; r += e & 255; g += e >> 8 & 255; b += e >> 16 & 255; } return "rgb(" + (r >> 12) + "," + (g >> 12) + "," + (b >> 12) + ")"; }      // 図の外の色：全体の平均
  function build(a, id, n) {
    var f = a[0], v = a[1], pal = VR.rgb(a[2]), p = VR.pic(2048, 1024), W = 2048, small = new Uint32Array(1024), t, i, j, k, x, y;
    for (t = 0; t < 256; t++) for (j = 0; j < 2; j++) for (i = 0; i < 2; i++) { var r = 0, g = 0, b = 0; for (y = 0; y < 4; y++) for (x = 0; x < 4; x++) { var c = pal[v[(t * 64 + (j * 4 + y) * 8 + i * 4 + x) * 2 + 1]]; r += c & 255; g += c >> 8 & 255; b += c >> 16 & 255; } small[t * 4 + j * 2 + i] = (0xFF000000 | (b >> 4) << 16 | (g >> 4) << 8 | r >> 4) >>> 0; }
    function u16(o) { return f[o] | f[o + 1] << 8; }
    var done = {};      // 256×256 の部品（番号ごとに1つ）→ 64×64
    for (y = 0; y < 16; y++) for (x = 0; x < 32; x++) {
      var q = f[0x4C00 + y * 32 + x], S = done[q];
      if (!S) { S = done[q] = new Uint32Array(4096); for (j = 0; j < 16; j++) { var ro = u16(0x5000 + q * 32 + j * 2); for (i = 0; i < 16; i++) { var m = u16(ro + i * 2); for (k = 0; k < 4; k++) { t = f[m + k]; var px = (i * 2 + (k >> 1)) * 2, py = (j * 2 + (k & 1)) * 2, o = py * 64 + px; S[o] = small[t * 4]; S[o + 1] = small[t * 4 + 1]; S[o + 64] = small[t * 4 + 2]; S[o + 65] = small[t * 4 + 3]; } } } }
      for (j = 0; j < 64; j++) p.px.set(S.subarray(j * 64, j * 64 + 64), (y * 64 + j) * W + x * 64);
    }
    var C = { c: p.done(), id: id, n: n + 1, p: [], cum: [0], edge: edge(p.px) }, z = a[3];
    for (i = 0; i <= n; i++) C.p.push([z[i * 2] | z[i * 2 + 1] << 8, z[512 + i * 2] | z[513 + i * 2] << 8]);
    route(C); return C;
  }
  function route(C) {      // 道のり，囲み，カーブの一覧
    var n = C.n, i, q = C.p, x0 = 9e9, y0 = 9e9, x1 = 0, y1 = 0, tot = 0; C.cum = [0];
    for (i = 0; i < n; i++) { var b = q[(i + 1) % n]; tot += Math.hypot(b[0] - q[i][0], b[1] - q[i][1]); C.cum.push(tot); x0 = Math.min(x0, q[i][0]); y0 = Math.min(y0, q[i][1]); x1 = Math.max(x1, q[i][0]); y1 = Math.max(y1, q[i][1]); }
    C.len = tot; C.box = [x0, y0, x1, y1]; C.curves = [];
    // 道すじを 128 ごとにならし，前後 384 の向きの差が続く所をひとつのカーブとする
    var N = Math.max(24, Math.round(tot / 128)), H = [], T = []; function at(d) { return L.at(C, d); }
    for (i = 0; i < N; i++) { var d = i / N * tot, a = at(d - 260), c = at(d), e = at(d + 260); H.push(wrap(Math.atan2(e[0] - c[0], c[1] - e[1]) - Math.atan2(c[0] - a[0], a[1] - c[1]))); }
    var s0 = 0; while (s0 < N && Math.abs(H[s0]) > 0.1) s0++;
    for (i = 0; i < N; ) { var k = (s0 + i) % N; if (Math.abs(H[k]) < 0.16) { i++; continue; } var sg = H[k] > 0, j = 0, sum = 0, top = 0, tp = k; while (j < N && Math.abs(H[(k + j) % N]) >= 0.16 && (H[(k + j) % N] > 0) === sg) { var h = H[(k + j) % N]; sum += h; if (Math.abs(h) > top) { top = Math.abs(h); tp = (k + j) % N; } j++; } var ang = sum * (tot / N) / 260; if (Math.abs(ang) > 0.6) { var m = at(tp / N * tot); C.curves.push({ at: k / N * tot, end: (k + j) % N / N * tot, ang: ang, top: top, x: m[0], y: m[1], mid: tp / N * tot }); } i += j; }
    C.curves.sort(function (a, b) { return a.at - b.at; });
  }
  // 道のり d の所の位置
  L.at = function (C, d) { d = (d % C.len + C.len) % C.len; var lo = 0, hi = C.n; while (hi - lo > 1) { var m = lo + hi >> 1; if (C.cum[m] <= d) lo = m; else hi = m; } var a = C.p[lo], b = C.p[(lo + 1) % C.n], f = (d - C.cum[lo]) / Math.max(1, C.cum[lo + 1] - C.cum[lo]); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };
  // 目標の点 s へ向かっている車の，1周の中の道のり
  L.along = function (C, s, x, y) { s = s % C.n; var i = (s + C.n - 1) % C.n, a = C.p[i], b = C.p[s], dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1, f = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)); return (C.cum[i] + f * (C.cum[i + 1] - C.cum[i])) % C.len; };
  function colors(pb) { var c = VR.rgb(pb), k; for (k = 0; k < 8; k++) L.col[k] = hex(c[128 + k * 16 + (k < 4 ? 5 : 4)]); }      // どの組も 3〜6 番が車体の濃淡
  function load(V) {
    busy = true; var k = key, id = L.id(V), n = V.nsec;
    VR.many([[0x7F0000, 0x10000], [VR.VRAM, 0x8000], [VR.PAL, 512], [0x7E1200, 0x400]], function (a) { busy = false; if (!a || k !== key) return; colors(a[2]); L.course = build(a, id, n); });
  }
  L.tick = function (V) {
    age++; if (!L.racing(V) || !V.nsec) { steady = 0; if (V.mode !== 2) key = ""; return; } if (steady < 2) { steady++; return; }
    var k = L.id(V) + ":" + V.nsec; if (k !== key && !busy) { key = k; load(V); } else if (age % 12 === 0 && !busy) DS.read(VR.PAL, 512, function (b) { if (b) colors(b); });
  };
  return L;
})();
