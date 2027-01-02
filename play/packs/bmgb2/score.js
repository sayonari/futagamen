/* 音ゲーのスコアの計算（見た目は board.js．画面に触れないので，ほかの音ゲーでもそのまま使える）
 *   点＝GREAT 2・GOOD 1（満点＝音符×2）．段階は満点の 1/9 きざみ．
 *   var R = SCORE.run({sys: 判定の決まり, total: 音符の数, best: {pts, line} か null, last: 同じ か null, goal: "AAA"など})
 *     sys＝{names: 判定の名前, pt: 点, keys: キーの数, mid: 線の高さ（GREAT のまん中）, late: 早い・遅いを数える判定の番号の上限, press: 押した印があるか}．最後の判定が「ミス」
 *       press あり（ビートマニア）：押した印が立った＝打った，印が無いまま消えた＝ミス．press なし（ポップン）：打てば消え，逃しても消えるので，線からの遠さの順に良い判定をあてる
 *     R.feed({j:[判定の数], combo, gauge(0〜1), notes:[{key, h, press, miss}…], slot: 時間の目盛り}) … 新しい値が届くたび
 *     R.view() … 表示に使う数字ひとそろい／ R.line … 判定を順に並べた文字（"0012…"．自己ベストの途中経過として残す）
 *   「同じ所での前回の得点」は，同じ個数の音符を判定し終えたときの点．音符が近づく前に早く押すと，音符は残ったまま POOR だけ増える（実測）ので，それは extra に分け，判定ずみの音符の数（n）には入れない */
window.SCORE = (function () {
  "use strict";
  var NAMES = ["F", "E", "D", "C", "B", "A", "AA", "AAA"], AT = [0, 2, 3, 4, 5, 6, 7, 8], S = { names: NAMES, goals: ["MAX", "AAA", "AA", "A", "LAST"] };
  S.need = function (i, total) { return Math.ceil(total * 2 * AT[i] / 9); };      // 段階 i に要る点
  S.rank = function (pts, total) { var i = NAMES.length - 1; while (i > 0 && pts < S.need(i, total)) i--; return i; };
  S.ofPct = function (p) { var i = NAMES.length - 1; while (i > 0 && p + 1e-9 < AT[i] / 9 * 100) i--; return NAMES[i]; };      // 保存ずみの％（小数1けた）から
  function sum(line, pt) { var a = [0], i; for (i = 0; i < line.length; i++) a.push(a[i] + (pt[line.charCodeAt(i) - 48] || 0)); return a; }
  // 比べる相手：途中経過（line）があれば本物，無ければ最後の点からの割り算（est＝目安）
  function rival(r, total, pt) { if (!r || !(r.pts >= 0)) return null; var c = r.line && r.line.length === total ? sum(r.line, pt) : null; if (c && c[total] !== r.pts) c = null; return { final: r.pts, est: !c, at: function (n) { n = Math.min(n, total); return c ? c[n] : Math.round(r.pts * n / total); } }; }
  S.run = function (o) {
    var Y = o.sys, K = Y.names.length, M = K - 1, zero = function () { return Y.names.map(function () { return 0; }); };
    var R = { total: o.total, j: zero(), n: 0, pts: 0, combo: 0, max: 0, line: "", keys: null, dir: null, gauge: 0, tr: [], loose: 0, extra: 0, amb: 0, whole: true }, best = rival(o.best, o.total, Y.pt), last = rival(o.last, o.total, Y.pt), goal = o.goal || "AAA", old = {};
    R.best = best; R.last = last; function point(j) { return j.reduce(function (a, v, i) { return a + v * Y.pt[i]; }, 0); }
    R.setGoal = function (g) { goal = g; }; R.goal = function () { return goal === "LAST" && !last ? "AAA" : goal; };
    function rate(g) { return { final: g === "MAX" ? o.total * 2 : S.need(NAMES.indexOf(g), o.total), est: false, at: function (n) { return Math.ceil(this.final * Math.min(n, o.total) / o.total); } }; }
    R.rival = function () { var g = R.goal(); return g === "LAST" ? last : rate(g); };
    R.start = function (j, known) { R.j = j.slice(); R.n = j.reduce(function (a, b) { return a + b; }, 0); R.pts = point(j); if (!known) R.whole = false; };      // 途中から見始めたとき
    function count(e, q, dim) { if (dim) R.amb++; else R.keys[e.key][q]++; if (q === 0) R.dir[1]++; else if (q <= Y.late) R.dir[e.late ? 2 : 0]++; }
    R.feed = function (f) {
      var add = [], i, k; for (i = 0; i < K; i++) { k = f.j[i] - R.j[i]; if (k < 0) k = 0; while (k--) add.push(i); } R.gauge = f.gauge; if (f.slot >= 0) R.tr[f.slot] = f.gauge; // つながり：5 作とも GREAT だけが続き，GOOD でも切れる（実測）．同じ回に GREAT と切れる判定が 1 つ来たら，切れる前にどこまで伸びたかを，いまのつながりから逆算する
      var gr = add.filter(function (q) { return q === 0; }).length, cut = add.length - gr; R.max = Math.max(R.max, f.combo, cut === 1 && R.whole ? R.combo + Math.max(0, gr - f.combo) : 0); R.combo = f.combo; R.j = f.j.slice();
      if (f.notes) {
        if (!R.keys) { R.keys = []; for (i = 0; i < Y.keys; i++) R.keys.push(zero()); R.dir = [0, 0, 0]; } var ev = R.scan(f.notes, f.fast), skip = 0;
        if (Y.press) {      // 押された音符は，線からの遠さの順に．押されずに消えた＝ミス
          var hit = ev.filter(function (e) { return e.press; }).sort(near), gone = ev.filter(function (e) { return !e.press; }), a = add.filter(function (q) { return q < M; }), p = add.length - a.length; a.forEach(function (q, i) { if (hit[i]) count(hit[i], q, twin(hit, a, Math.min(a.length, hit.length), i, f.fast)); else R.loose++; }); for (i = 0; i < p; i++) { if (gone[i]) count(gone[i], M); else skip++; }
        } else {            // 打っても逃しても消える
          // 通りすぎた印がある音符は，必ずミス．残りを近い順に
          var bads = add.filter(function (q) { return q === M; }).length, rest = []; ev.forEach(function (e) { if (e.off > 90 && bads > 0) { count(e, M); bads--; } else if (e.off <= 90) rest.push(e); }); var add0 = add; add = add.filter(function (q) { return q !== M; }); while (bads--) add.push(M); ev = rest.sort(near); var used = Math.min(add.length, ev.length); for (i = 0; i < used; i++) count(ev[i], add[i], twin(ev, add, used, i, f.fast)); for (; i < add.length; i++) { if (add[i] === M) skip++; else R.loose++; } add = add0;
        }
        if (skip) { R.extra += skip; for (i = 0; i < skip; i++) add.splice(add.lastIndexOf(M), 1); }      // 音符が残ったままのミス（早すぎる押し）
      }
      add.forEach(function (q) { R.line += q; }); R.n = Math.min(o.total, R.n + add.length); R.pts = point(R.j); return add;
    };
    // 近い高さの音符が，同じ回に別々の判定になったとき，どちらがどちらかは分からない．キーごとには数えず，amb に残す
    function twin(ev, add, n, i, fast) { for (var k = 0; k < n; k++) if (add[k] !== add[i] && ev[k].off < 90 && ev[i].off < 90 && Math.abs(ev[k].off - ev[i].off) < fast * 3.2) return true; return false; }
    function near(a, b) { return a.off - b.off; }
    // 音符の入れ物を前回と比べる
    R.scan = function (notes, fast) {
      var out = [], mid = (fast || 1) * 1.5; notes.forEach(function (q, i) {
        var p = old[i], f = function (v) { return v - Y.mid; }; if (Y.press) {
          if (p && p.key >= 0 && !p.press) { if (q.press && (q.key === p.key || q.key < 0)) out.push({ key: p.key, press: true, off: q.key < 0 ? 9 : Math.abs(f(q.h - mid)), late: q.key < 0 || f(q.h - mid) > 0 }); else if (!q.press && (q.key < 0 || q.h < p.h - 8)) out.push({ key: p.key, press: false }); } else if (q.key >= 0 && q.press && (!p || p.key < 0)) out.push({ key: q.key, press: true, off: Math.abs(f(q.h - mid)), late: f(q.h - mid) > 0 });
        } else if (p && p.key >= 0 && (q.key < 0 || q.h < p.h - 8)) { var v = f(p.h + (p.hold ? 0 : mid)); out.push({ key: p.key, off: q.miss ? 99 : p.hold ? 0 : Math.abs(v), late: v > 0 }); }
        old[i] = q; }); return out;      // 届くのは 3 コマごとなので，その半分だけ戻して（進めて）見る
    };
    R.acc = function () { return R.n ? R.pts / (R.n * 2) * 100 : 0; };
    R.view = function () {
      var n = R.n, t = o.total, g = R.rival(), v = { total: t, full: t * 2, n: n, left: Math.max(0, t - n), pts: R.pts, j: R.j, combo: R.combo, max: R.max, fc: R.j.every(function (q, i) { return Y.pt[i] || !q; }), names: Y.names, acc: R.acc(), lost: n * 2 - R.pts, keys: R.keys, dir: R.dir, gauge: R.gauge, tr: R.tr, whole: R.whole, loose: R.loose, extra: R.extra, amb: R.amb };
      v.best = best ? { now: best.at(n), final: best.final, est: best.est } : null; v.diff = best ? R.pts - v.best.now : null; v.goal = { name: R.goal(), now: g.at(n), final: g.final, est: g.est }; v.gdiff = R.pts - v.goal.now;
      v.rank = S.rank(R.pts, t); v.proj = n >= Math.min(8, t) ? Math.round(R.pts / n * t) : null; v.prank = v.proj === null ? null : S.rank(v.proj, t); v.reach = t * 2 - v.lost; var x = v.rank + 1; v.next = x < NAMES.length ? { name: NAMES[x], left: S.need(x, t) - R.pts, can: S.need(x, t) <= v.reach } : { name: "MAX", left: t * 2 - R.pts, can: v.lost === 0 }; return v;
    };
    return R;
  };
  S.compare = function (line, r, total, sys) { var a = sum(line, sys.pt), q = rival(r, total, sys.pt), out = []; if (!q) return null; for (var i = 0; i < a.length; i++) out.push(a[i] - q.at(i)); return out; };
  return S;
})();
