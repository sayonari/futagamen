/* 球と線の動きを，作者が公開しているソース（MIT License，Copyright (c) Taylor Woll）のとおりに，1コマずつ計算する部品．下画面の先読みと，確認用の試験の両方で使う
 *  盤は 32×22．0 あき，1 かべ・ぬった所，2 のびている線（+32 右・下へのびる側，+64 2人目，+128 たて）
 *  球は1コマに，横へ1・縦へ1ドット．線は約 17 コマで1マス．先のマスは，うめ終わるまで当たらない */
(function (G) {
  "use strict";
  var W = 32;
  function at(x, y) { return (x >> 3) + (((y >> 3) - 1) << 5); }
  function copy(s) { return { f: s.f.slice(), b: s.b.map(function (b) { return b.slice(); }), l: s.l.map(function (l) { return Object.assign({}, l); }), t: s.t, hit: 0, add: 0, seg: [] }; }
  // 球を1コマ．b＝[横, 縦, 向き（1 左，2 上）]
  function ball(f, b) {
    var d = b[2] & 1, x = b[0] + (d ? -1 : 1), y = b[1]; if (f[at(d ? x : x + 8, y)] === 1) { x = b[0]; b[2] ^= 1; } b[0] = x;
    d = b[2] & 2; y += d ? -1 : 1; if (f[at(x, d ? y : y + 8)] === 1) { y = b[1]; b[2] ^= 2; } b[1] = y;
  }
  // 線を引き始める．p＝何人目，o＝マス，v＝たて
  function place(s, p, o, v) {
    var f = s.f, l = s.l[p], d = v ? W : 1, k = 2 | p << 6 | v << 7; if (l.on || (f[o] & 3) === 1) return false; f[o] = k; l.o = o; l.v = v; l.n = o; l.nd = false; l.pd = (f[o + d] & 3) === 1; if (!l.pd) { f[o + d] = k | 32; l.p = o + d; } l.c = 8; l.first = true; l.on = true; return true;
  }
  function lines(s, p) {
    var f = s.f, l = s.l[p], d = l.v ? W : 1, k = 2 | p << 6 | l.v << 7, i, done = false; if (!l.on) return false; if (l.c !== 8) { if (!(s.t & 1)) l.c++; return false; }
    if (!l.nd) { if (!l.first) f[l.n] = k; if ((f[l.n - d] & 3) === 1) { for (i = l.n; ; i += d) { f[i] = 1; s.add++; if (i === l.o) break; } l.nd = true; done = true; s.seg.push(["n", 1, s.t]); } else l.n -= d; }
    if (!l.pd) { if (!l.first) f[l.p] = k | 32; if ((f[l.p + d] & 3) === 1) { for (i = l.p; ; i -= d) { f[i] = 1; s.add++; if (i === l.o + d) break; } l.pd = true; done = true; s.seg.push(["p", 1, s.t]); } else l.p += d; }
    if (l.nd && l.pd) l.on = false; l.c = 0; l.first = false; return done;
  }
  // 球のいる区画を残して，ほかをぬる
  function paint(s) {
    var f = s.f, m = new Uint8Array(704), i, q = []; s.b.forEach(function (b) { i = at(b[0] + 4, b[1] + 4); if (!(f[i] & 1) && !m[i]) { m[i] = 1; q.push(i); } });
    while (q.length) { i = q.pop(); [i - 1, i + 1, i - W, i + W].forEach(function (j) { if (!(f[j] & 1) && !m[j]) { m[j] = 1; q.push(j); } }); }
    for (i = 34; i < 670; i++) if ((f[i] & 3) === 0 && !m[i]) { f[i] = 1; s.add++; }
  }
  function crash(s) {
    s.b.forEach(function (b) {
      var c = s.f[at(b[0] + 4, b[1] + 4)]; if ((c & 3) !== 2) return; var l = s.l[c >> 6 & 1], d = l.v ? W : 1, i;
      if (c & 32) { for (i = l.p - d; ; i -= d) { s.f[i] = 0; if (i <= l.o + d) break; } l.pd = true; s.seg.push(["p", 0, s.t]); } else { for (i = l.n + d; ; i += d) { s.f[i] = 0; if (i >= l.o) break; } l.nd = true; s.seg.push(["n", 0, s.t]); }
      if (l.nd && l.pd) l.on = false; s.hit++;
    });
  }
  // 1コマ進める
  function step(s) {
    var i, d = false; s.t++; for (i = 0; i < 2 && !d; i++) d = lines(s, i); for (i = 0; i < s.b.length; i++) ball(s.f, s.b[i]);
    if (d) paint(s); else if (s.l[0].on || s.l[1].on) crash(s);
  }
  // ここで線を引くとどうなるか：{n,p：1 できる 0 当たる −1 のびない，add：ふえるマス，t：かかるコマ}
  function test(s, o, v, max) {
    var q = copy(s), r = { n: -1, p: -1, add: 0, hit: 0, t: 0 }, k; if (!place(q, 0, o, v)) return null; for (k = 0; k < (max || 620) && q.l[0].on; k++) step(q);
    q.seg.forEach(function (e) { r[e[0]] = e[1]; }); r.add = q.add; r.hit = q.hit; r.t = k; r.f = q.f; return r;
  }
  G.JZ = { at: at, copy: copy, ball: ball, place: place, step: step, test: test, paint: paint };
})(typeof window === "undefined" ? globalThis : window);
