/* からくり迷路の道の計算．盤面 bd は 16×16 の番号（y*16+x．0 なら床が無い）
 *  道の形：1 よこ 2 たて 3 交差（まっすぐ通る） 4〜7 曲がり角 $10〜$13 行き止まり $14・$15 くずれる床 $8C〜$8F やじるしパネル（どこから入っても，矢印の向きへ出る）
 *  holes … {ます: 出る先のます}．穴から出たあとも向きは変わらない（すべて本物で確かめた） */
window.EM = (function () {
  "use strict";
  var M = {}, DX = { R: 1, L: -1, U: 0, D: 0 }, DY = { R: 0, L: 0, U: -1, D: 1 }, OP = { R: "L", L: "R", U: "D", D: "U" }, SH = { 1: "LR", 2: "UD", 4: "LD", 5: "LU", 6: "RU", 7: "RD", 16: "L", 17: "U", 18: "R", 19: "D", 20: "LR", 21: "UD" }, AR = { 0x8C: "R", 0x8D: "D", 0x8E: "L", 0x8F: "U" }, ORD = "LDRU";
  M.SH = SH; M.AR = AR; M.DX = DX; M.DY = DY; M.turns = function (now, want) { return (ORD.indexOf(want) - ORD.indexOf(now) + 4) % 4; };      // Y を押す回数（左→下→右→上 の順に回る）
  // ます t に向き d で入った時に出る向き
  M.out = function (t, d) { if (AR[t]) return AR[t]; if (t === 3) return d; var s = SH[t]; if (!s) return null; var e = OP[d]; return s.indexOf(e) < 0 ? null : s.replace(e, "") || e; };
  function step(bd, p, d) { var x = (p & 15) + DX[d], y = (p >> 4) + DY[d]; if (x < 0 || x > 15 || y < 0 || y > 15) return -1; var q = y * 16 + x; return bd[q] ? q : -1; }
  function first(bd, p, d) { var t = bd[p]; if (d) return M.out(t, d) || (SH[t] || "R")[0]; return AR[t] || (SH[t] || "R")[0]; }
  // このまま歩くと通るます．end：goal ゴール，loop 同じ所を回る，stop 道が無い
  M.walk = function (bd, p, d, goal, holes) { var P = [p], seen = {}, o = first(bd, p, d), i; for (i = 0; i < 400; i++) { var q = step(bd, p, o); if (q < 0) return { path: P, end: "stop" }; P.push(q); if (q === goal) return { path: P, end: "goal" }; if (holes[q] !== undefined) { q = holes[q]; P.push(q); } var n = M.out(bd[q], o), k = q + n; if (!n) return { path: P, end: "stop" }; if (seen[k]) return { path: P, end: "loop" }; seen[k] = 1; p = q; o = n; } return { path: P, end: "loop" }; };
  // ゴールへの道：歩く長さと，パネルを回す回数が少ない道
  M.route = function (bd, p, d, goal, holes) {
    var heap = [[0, 0, p, first(bd, p, d), {}, [p], 0]], best = {}, g = 0; function push(e) { var i = heap.length; heap.push(e); while (i) { var u = i - 1 >> 1; if (heap[u][0] <= heap[i][0]) break; var t = heap[u]; heap[u] = heap[i]; heap[i] = t; i = u; } } function pop() { var r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; var i = 0; for (;;) { var a = i * 2 + 1, b = a + 1, m = i; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === i) break; var t = heap[m]; heap[m] = heap[i]; heap[i] = t; i = m; } } return r; }
    while (heap.length && g++ < 20000) {
      var e = pop(), q = step(bd, e[2], e[3]), o = e[3]; if (q < 0) continue; var path = e[5].concat([q]); if (q === goal) return { path: path, set: e[4], n: e[6], len: e[1] + 1 }; if (holes[q] !== undefined) { q = holes[q]; path.push(q); } var k = q + o; if (best[k] !== undefined && best[k] <= e[0]) continue; best[k] = e[0]; var t = bd[q];
      if (AR[t]) { var fix = e[4][q], opts = fix ? [fix] : ["L", "D", "R", "U"]; opts.forEach(function (w) { var c = fix ? 0 : M.turns(AR[t], w), s = e[4]; if (!fix) { s = Object.assign({}, s); s[q] = w; } push([e[1] + 1 + (e[6] + c) * 0.3, e[1] + 1, q, w, s, path, e[6] + c]); }); }
      else { var n = M.out(t, o); if (n) push([e[1] + 1 + e[6] * 0.3, e[1] + 1, q, n, e[4], path, e[6]]); }
    } return null;
  };
  return M;
})();
if (typeof module !== "undefined") module.exports = window.EM;
