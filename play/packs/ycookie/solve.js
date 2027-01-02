/* ヨッシーのクッキー：並べ方をさがす．盤面は [列の数, 行の数, マスの並び（下の行から）]．種類 1〜5，6 は何にでもなる（ヨッシーのクッキー．ゲームの中では 15）
 *   YC.shift(b, "r"|"c", 番目, ±1) … 1 手動かした盤面（r：行を右へ＋1，c：列を上へ＋1）
 *   YC.clear(b) … そろった行と列を消した盤面と，消えた線（続けてそろえば，なくなるまで）
 *   YC.solve(b, 手数, 秒) … その手数までで全部消える手順（パズル用）．無ければ null
 *   YC.plan(b) … どこか 1 本そろえる短い手順（アクション用）．{path, line, t}
 * きまり（本物で確かめた）：そろった行と列は同時に消え，詰まったあとにまたそろえば続けて消える．マスが 1 つだけの行・列は，そろったことにならない */
window.YC = (function () {
  "use strict";
  var Y = {};
  Y.shift = function (b, k, i, d) { var w = b[0], h = b[1], g = b[2].slice(), j; if (k === "r") for (j = 0; j < w; j++) g[i * w + (j + d + w) % w] = b[2][i * w + j]; else for (j = 0; j < h; j++) g[(j + d + h) % h * w + i] = b[2][j * w + i]; return [w, h, g]; };
  function line(g, at, n, step) { var t = 0; for (var j = 0; j < n; j++) { var v = g[at + j * step]; if (v === 6) continue; if (!t) t = v; else if (t !== v) return 0; } return t || 6; }
  // 1 つだけの列や行は，そろったことにならない
  Y.lines = function (b) {
    var w = b[0], h = b[1], g = b[2], R = [], C = [], i; if (w > 1) for (i = 0; i < h; i++) if (line(g, i * w, w, 1)) R.push(i); if (h > 1) for (i = 0; i < w; i++) if (line(g, i, h, w)) C.push(i); return R.length || C.length ? [R, C] : null;
  };
  Y.clear = function (b) { var all = [], l; while ((l = Y.lines(b))) { all.push(l); var g = [], w = b[0] - l[1].length, h = b[1] - l[0].length; for (var y = 0; y < b[1]; y++) if (l[0].indexOf(y) < 0) for (var x = 0; x < b[0]; x++) if (l[1].indexOf(x) < 0) g.push(b[2][y * b[0] + x]); b = w && h ? [w, h, g] : [0, 0, []]; } return [b, all]; };
  function moves(b) { var o = []; ["r", "c"].forEach(function (q) { var n = q === "r" ? b[1] : b[0], len = q === "r" ? b[0] : b[1]; if (len > 1) for (var i = 0; i < n; i++) { o.push([q, i, 1]); if (len > 2) o.push([q, i, -1]); } }); return o; }
  // あと何手より少なくは，そろえられないか（1 手で線の中の 1 マスしか変わらない）
  function least(b) { var w = b[0], h = b[1], m = 99; function one(at, n, st) { var c = [0, 0, 0, 0, 0, 0, 0], x = 0; for (var j = 0; j < n; j++) c[b[2][at + j * st]]++; for (j = 1; j < 6; j++) x = Math.max(x, c[j]); m = Math.min(m, n - x - c[6]); } if (w > 1) for (var y = 0; y < h; y++) one(y * w, w, 1); if (h > 1) for (var i = 0; i < w; i++) one(i, h, w); return m; }
  Y.solve = function (b0, max, sec) {
    var end = Date.now() + (sec || 3) * 1000, late = false, seen; function dfs(b, left, last, path) { if (!b[0]) return path; if (!left || late || b[0] * b[1] < 2) return null; if (left > 1) { var key = b[0] + ":" + b[2].join(""); if (seen[key] >= left) return null; seen[key] = left; } if (Date.now() > end) { late = true; return null; } if (least(b) > left) return null; var ms = moves(b), i; for (i = 0; i < ms.length; i++) { var m = ms[i], c = Y.shift(b, m[0], m[1], m[2]), l = Y.lines(c); if (left === 1 && !l) continue; var r = l ? Y.clear(c)[0] : c, a = dfs(r, left - 1, null, path.concat([m])); if (a) return a; } return null; }
    for (var d = 1; d <= max; d++) { seen = {}; var r = dfs(b0, d, null, []); if (r) return r; if (late) return null; } return null;
  };
  // 1 本そろえる手順：ある行を同じ種類でそろえるには，列ごとに，その種類がいちばん近い所から行まで回せばよい（ほかの列は動かない）．
  // 足りない種類は，先にほかの行を 1 本だけ回して列へ運ぶ．列をそろえる時は，たてと横を入れかえて同じ計算をする
  function flip(b) { var g = []; for (var x = 0; x < b[0]; x++) for (var y = 0; y < b[1]; y++) g.push(b[2][y * b[0] + x]); return [b[1], b[0], g]; }
  function rot(n, k) { k = (k % n + n) % n; return k * 2 > n ? k - n : k; }
  function rowPlan(b) {
    var w = b[0], h = b[1], best = null; if (w < 2) return null;
    function look(g, pre) { for (var r = 0; r < h; r++) for (var t = 1; t < 6; t++) { var cost = Math.abs(pre ? pre[1] : 0), at = [], x, own = 0; for (x = 0; x < w && cost < (best ? best.n : 99); x++) { var m = 99, y, k; for (y = 0; y < h; y++) { var v = g[y * w + x]; if (v === t || v === 6) { k = rot(h, r - y); if (Math.abs(k) < Math.abs(m)) m = k; } } if (m === 99) { cost = 99; break; } if (g[r * w + x] === t) own++; cost += Math.abs(m); at.push(m); } if (cost < 99 && at.length === w && (!best || cost < best.n)) best = { n: cost, pre: pre, at: at, line: r, t: t }; } }
    look(b[2], null); for (var y = 0; y < h; y++) for (var s = 1; s < w; s++) { var d = rot(w, s), g = b[2].slice(); for (var x = 0; x < w; x++) g[y * w + (x + s) % w] = b[2][y * w + x]; look(g, [y, d]); }
    if (!best) return null; var p = [], i; if (best.pre) for (i = 0; i < Math.abs(best.pre[1]); i++) p.push(["r", best.pre[0], best.pre[1] > 0 ? 1 : -1]); best.at.forEach(function (k, x) { for (i = 0; i < Math.abs(k); i++) p.push(["c", x, k > 0 ? 1 : -1]); }); return { path: p, line: ["r", best.line], t: best.t };
  }
  Y.plan = function (b) { var a = rowPlan(b), c = rowPlan(flip(b)); if (c && (!a || c.path.length < a.path.length)) { c.path.forEach(function (m) { m[0] = m[0] === "r" ? "c" : "r"; }); c.line[0] = "c"; return c; } return a; };
  return Y;
})();
if (typeof module !== "undefined") module.exports = window.YC;
