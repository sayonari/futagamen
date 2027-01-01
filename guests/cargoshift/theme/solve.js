/* 荷物押しの道さがし（この下画面のために書いた物）．盤＝80 マス（10×8），1 壁 / 2 置き場 / 4 荷物．GPL-3.0-or-later
 *   var s = SOLVE.start(盤, 人の場所); SOLVE.run(s, ミリ秒) … 少しずつ進める．s.done が真になったら，s.path＝押す順 [[荷物の場所, 向き], …]（解けないなら null）
 *   押した回数が少なめの道をさがす．いちばん短いとは限らない．向き 0 上 1 下 2 左 3 右 */
window.SOLVE = (function () {
  "use strict";
  var D = [-10, 10, -1, 1], INF = 99;
  function dists(wall, goals) {      // 置き場ごとに，荷物をそこまで押していく回数．押していけない場所は INF
    return goals.map(function (t) { var d = new Uint8Array(80).fill(INF), q = [t]; d[t] = 0; for (var i = 0; i < q.length; i++) for (var k = 0; k < 4; k++) { var a = q[i] - D[k], b = a - D[k]; if (a >= 0 && a < 80 && b >= 0 && b < 80 && !wall[a] && !wall[b] && d[a] === INF) { d[a] = d[q[i]] + 1; q.push(a); } } return d; });
  }
  function start(board, player) {
    var wall = new Uint8Array(80), goal = new Uint8Array(80), goals = [], bx = [], i; for (i = 0; i < 80; i++) { wall[i] = board[i] & 1; if (board[i] & 2) { goal[i] = 1; goals.push(i); } if (board[i] & 4) bx.push(i); }
    var s = { wall: wall, goal: goal, goals: goals, dist: dists(wall, goals), done: false, path: null, nodes: 0, seen: new Map(), q: [], lo: 0, box: new Uint8Array(80), reach: new Int32Array(80), mark: 0, st: new Int16Array(80), par: [], n: bx.length };
    var h = cost(s, bx); if (h >= INF) { s.done = true; return s; } push(s, bx, player, 0, h, -1, 0); return s;
  }
  function cost(s, b) {      // どの荷物をどの置き場へ，の組み合わせで いちばん安い回数
    var n = b.length, f = 1 << n, c = new Uint16Array(f).fill(999); c[0] = 0; for (var m = 0; m < f; m++) { if (c[m] >= 999) continue; var i = 0; for (var x = m; x; x &= x - 1) i++; if (i >= n) break; for (var j = 0; j < n; j++) if (!(m >> j & 1)) { var v = s.dist[j][b[i]]; if (v < INF && c[m] + v < c[m | 1 << j]) c[m | 1 << j] = c[m] + v; } } return Math.min(INF, c[f - 1]);
  }
  function flood(s, p) { var m = ++s.mark, r = s.reach, st = s.st, n = 1, lo = p; r[p] = m; st[0] = p; for (var i = 0; i < n; i++) { var c = st[i]; if (c < lo) lo = c; for (var k = 0; k < 4; k++) { var a = c + D[k]; if (r[a] !== m && !s.wall[a] && !s.box[a]) { r[a] = m; st[n++] = a; } } } return lo; }
  function set(s, b, v) { for (var i = 0; i < b.length; i++) s.box[b[i]] = v; }
  function push(s, b, p, g, h, from, mv) {
    set(s, b, 1); var lo = flood(s, p); set(s, b, 0); var k = lo; for (var i = 0; i < b.length; i++) k = k * 80 + b[i];
    var o = s.seen.get(k); if (o !== undefined && o <= g) return; s.seen.set(k, g); var f = g + h * 2; s.par.push([from, mv, b, p, g, k]); (s.q[f] = s.q[f] || []).push(s.par.length - 1); if (f < s.lo) s.lo = f;
  }
  // いま押した荷物が，もう動かせないか（縦も横も，壁か動かない荷物でふさがる）
  function stuck(s, c, seen) {
    var ax = [[-1, 1], [-10, 10]]; for (var i = 0; i < 2; i++) { var a = c + ax[i][0], b = c + ax[i][1]; if (s.wall[a] || s.wall[b]) continue; if (bad(s, a) && bad(s, b)) continue; seen[c] = 1; var f = s.box[a] && (seen[a] || stuck(s, a, seen)) || s.box[b] && (seen[b] || stuck(s, b, seen)); if (!f) return false; } seen[c] = 1; return true;
  }
  function bad(s, c) { for (var i = 0; i < s.goals.length; i++) if (s.dist[i][c] < INF) return false; return true; }
  function frozen(s, c) { var seen = {}; if (!stuck(s, c, seen)) return false; for (var k in seen) if (!s.goal[k]) return true; return false; }
  function run(s, ms) {
    var t = Date.now(), n = 0; while (!s.done) {
      if (!(++n & 31) && Date.now() - t >= ms) return; while (s.lo < s.q.length && !(s.q[s.lo] && s.q[s.lo].length)) s.lo++; if (s.lo >= s.q.length) { s.done = true; return; }
      var id = s.q[s.lo].pop(), z = s.par[id], b = z[2], g = z[4]; if (s.seen.get(z[5]) < g) continue; s.nodes++;
      if (b.every(function (c) { return s.goal[c]; })) { var out = []; for (var i = id; s.par[i][0] >= 0; i = s.par[i][0]) out.push([s.par[i][1] >> 2, s.par[i][1] & 3]); s.path = out.reverse(); s.done = true; return; }
      set(s, b, 1); flood(s, z[3]); var m = s.mark, todo = []; for (var j = 0; j < b.length; j++) for (var k = 0; k < 4; k++) { var c = b[j], a = c + D[k]; if (s.reach[c - D[k]] !== m || s.wall[a] || s.box[a] || bad(s, a)) continue; s.box[c] = 0; s.box[a] = 1; if (!frozen(s, a)) { var u = b.slice(); u[j] = a; u.sort(function (x, y) { return x - y; }); todo.push([u, c, c << 2 | k]); } s.box[a] = 0; s.box[c] = 1; } set(s, b, 0);
      for (var q = 0; q < todo.length; q++) { var h = cost(s, todo[q][0]); if (h < INF) push(s, todo[q][0], todo[q][1], g + 1, h, id, todo[q][2]); }
    }
  }
  // もう決して解けない形か，だけを すぐに調べる
  function dead(board) {
    var i, b = [], s = { wall: new Uint8Array(80), goal: new Uint8Array(80), goals: [], box: new Uint8Array(80) }; for (i = 0; i < 80; i++) { s.wall[i] = board[i] & 1; if (board[i] & 2) { s.goal[i] = 1; s.goals.push(i); } if (board[i] & 4) { s.box[i] = 1; b.push(i); } }
    s.dist = dists(s.wall, s.goals); return cost(s, b) >= INF || b.some(function (c) { return frozen(s, c); });
  }
  // 人が歩ける道（荷物と壁をよける）．向きの列
  function walk(board, from, to) { var pr = new Int8Array(80).fill(-1), q = [from]; if (from === to) return []; pr[from] = 9; for (var i = 0; i < q.length; i++) for (var k = 0; k < 4; k++) { var a = q[i] + D[k]; if (pr[a] === -1 && !(board[a] & 5)) { pr[a] = k; if (a === to) { var o = []; for (var c = a; c !== from; c -= D[pr[c]]) o.push(pr[c]); return o.reverse(); } q.push(a); } } return null; }
  return { start: start, run: run, dead: dead, walk: walk, D: D };
})();
