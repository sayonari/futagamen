/* パネルの動きの計算（画面とは切り離した部品．node からも試験する）
 *   盤面は Uint8Array(72)＝12 段×6 列，上の段から．0 なし，1 赤ハート，2 緑まる，3 水色三角，4 黄ほし，5 紫ひしがた，6 青三角，7 びっくり，WALL（9）おじゃまなど動かせない物
 *   SV.sim(f)              … 落として消して，を最後まで進める → {n 連鎖の数, cnt [1 連鎖ごとの枚数], step {もとの場所: 何連鎖目に消えるか}, f 残り}
 *   SV.swap(f, i)          … i と i+1 を入れ替えた盤面（入れ替えられなければ null）
 *   SV.hints(f, top)       … いま 1 回の入れ替えで消える所を，良い順に → [{i, n, cnt, sum, step}]（top 段より下だけ）
 *   SV.Hinter(f, おじゃまの印, いちばん上の段) … hints を少しずつ計算する．h.run(ミリ秒) を呼び，h.done になったら h.out
 *   SV.Live(f)             … 1 コマずつ動く盤面（けいこ帳の見本と，自分で動かす盤面）．l.step()，l.swap(i)，l.chain，l.best
 *   SV.Solver(f, 手数)     … パズルの解き方さがし．s.run(ミリ秒) を少しずつ呼ぶ．s.done になったら s.ans（入れ替える場所の並び．無ければ null） */
(function (G) {
  "use strict";
  var W = 6, N = 72, WALL = 9, mk = new Uint8Array(N);
  // 列ごとに下へ詰める．おじゃまは，その段の下が全部空いているかを見ないと動かせないので，動かない物として扱う
  function fall(f, tag) {
    for (var x = 0; x < W; x++) for (var w = 66 + x, a = w; a >= 0; a -= W) {
      var v = f[a]; if (v === WALL) { w = a - W; continue; } if (!v) continue;
      if (a !== w) { f[w] = v; f[a] = 0; if (tag) { tag[w] = tag[a]; tag[a] = -1; } } w -= W;
    }
  }
  // 3 枚以上ならんだ所に印．戻り値＝枚数
  function match(f) {
    var n = 0, i, v; mk.fill(0);
    for (i = 0; i < N; i++) {
      v = f[i]; if (!v || v === WALL) continue;
      if (i % W < 4 && f[i + 1] === v && f[i + 2] === v) mk[i] = mk[i + 1] = mk[i + 2] = 1;
      if (i < 60 && f[i + 6] === v && f[i + 12] === v) mk[i] = mk[i + 6] = mk[i + 12] = 1;
    }
    for (i = 0; i < N; i++) n += mk[i]; return n;
  }
  function sim(f0) {
    var f = f0.slice(), tag = new Int16Array(N), step = {}, n = 0, cnt = [], i, c; for (i = 0; i < N; i++) tag[i] = i;
    for (fall(f, tag); (c = match(f)); fall(f, tag)) { n++; cnt.push(c); for (i = 0; i < N; i++) if (mk[i]) { step[tag[i]] = n; f[i] = 0; } }
    return { n: n, cnt: cnt, step: step, f: f };
  }
  function swap(f, i) { var a = f[i], b = f[i + 1]; if (i % W > 4 || a === b || a === WALL || b === WALL) return null; var g = f.slice(); g[i] = b; g[i + 1] = a; return g; }
  // bad[i]＝おじゃまのある所．消える所がとなり合うと，おじゃまが くずれる（h.hit）
  function Hinter(f, bad, top) {
    var h = { done: false, out: [] }, i = (top || 0) * W;
    h.run = function (ms) {
      var t = Date.now(); while (!h.done) {
        if (i >= N) { h.done = true; h.out.sort(function (a, b) { return b.n - a.n || b.sum - a.sum || b.i - a.i; }); return; }
        var g = swap(f, i); if (g) {
          var s = sim(g); if (s.n) { var hit = false; if (bad) for (var k in s.step) if (s.step[k] === 1) { var p = +k, c = p % W; if (p > 5 && bad[p - 6] || p < 66 && bad[p + 6] || c && bad[p - 1] || c < 5 && bad[p + 1]) hit = true; } h.out.push({ i: i, n: s.n, cnt: s.cnt, sum: s.cnt.reduce(function (a, b) { return a + b; }, 0), step: s.step, hit: hit }); }
        } i++; if (Date.now() - t >= ms) return;
      }
    }; return h;
  }
  // 1 手で消える所が無いときだけ使う：2 手で消える組み合わせ．いちばん良い物 1 つ → h.out＝null か {i, j, n, cnt, sum}
  function Pair(f, top) {
    var h = { done: false, out: null }, i = (top || 0) * W, j = i, a = null;
    h.run = function (ms) {
      var t = Date.now(), k = 0; while (!h.done) {
        if (!a) { if (i >= N) { h.done = true; return; } a = swap(f, i); if (!a) { i++; continue; } fall(a); j = (top || 0) * W; }
        if (j >= N) { a = null; i++; continue; }
        var g = swap(a, j); if (g) { fall(g); var c = match(g); if (c) { var s = sim(g), u = s.cnt.reduce(function (x, y) { return x + y; }, 0), b = h.out; if (!b || s.n > b.n || s.n === b.n && u > b.sum) h.out = { i: i, j: j, n: s.n, cnt: s.cnt, sum: u, step: {} }; } }
        j++; if ((++k & 7) === 0 && Date.now() - t >= ms) return;
      }
    }; return h;
  }
  function hints(f, top) { var h = Hinter(f, null, top); while (!h.done) h.run(99); return h.out; }
  // ---- 1 コマずつ動く盤面 ----  s：0 ふつう，1 入れ替え中，2 そろった，3 落ちる前の待ち，4 落ちる
  var T_SWAP = 4, T_FLASH = 71, T_POP = 9, T_HANG = 13;
  function Live(f0) {
    var l = { f: Uint8Array.from(f0), s: new Uint8Array(N), t: new Uint8Array(N), ch: new Uint8Array(N), from: new Int8Array(N), groups: [], chain: 0, best: 0, combo: 0, last: 0, quiet: 0, time: 0 }, f = l.f, s = l.s;
    l.can = function (i) { return i >= 0 && i % W < 5 && f[i] !== f[i + 1] && s[i] === 0 && s[i + 1] === 0 && !(i > 5 && (s[i - 6] === 3 || s[i - 5] === 3)); };
    l.swap = function (i) { if (!l.can(i)) return false; var a = f[i]; f[i] = f[i + 1]; f[i + 1] = a; s[i] = s[i + 1] = 1; l.t[i] = l.t[i + 1] = T_SWAP; l.from[i] = 1; l.from[i + 1] = -1; return true; };
    function hang(i, c) { for (; i >= 0 && f[i] && (s[i] === 0); i -= W) { s[i] = 3; l.t[i] = T_HANG; if (c) l.ch[i] = 1; } }
    l.step = function () {
      var i, k, g, busy = l.groups.length > 0; l.time++;
      for (i = 0; i < N; i++) if (s[i] === 1) { busy = true; if (--l.t[i] === 0) { s[i] = 0; l.from[i] = 0; } }
      for (k = l.groups.length - 1; k >= 0; k--) { g = l.groups[k]; if (++g.t < T_FLASH + T_POP * g.c.length) continue; l.groups.splice(k, 1); g.c.forEach(function (p) { f[p] = 0; s[p] = 0; l.ch[p] = 0; }); g.c.forEach(function (p) { if (p > 5) hang(p - 6, true); }); }
      for (i = N - 1; i >= 0; i--) {
        if (!f[i]) continue; var b = i + W, free = b < N && !f[b] && s[b] !== 1;
        if (s[i] === 0 && free) hang(i, false); else if (s[i] === 3) { busy = true; if (--l.t[i] === 0) s[i] = free || s[b] === 4 ? 4 : 0; }
        if (s[i] === 4) { busy = true; if (b < N && !f[b] && s[b] !== 1) { f[b] = f[i]; s[b] = 4; l.ch[b] = l.ch[i]; f[i] = 0; s[i] = 0; l.ch[i] = 0; } else if (b >= N || s[b] !== 4) s[i] = 0; }
      }
      // ならんだ所を調べる（止まっている物だけ）
      mk.fill(0); var n = 0, c = false, v; for (i = 0; i < N; i++) { v = f[i]; if (!v || v === WALL || s[i]) continue; if (i % W < 4 && f[i + 1] === v && f[i + 2] === v && !s[i + 1] && !s[i + 2]) mk[i] = mk[i + 1] = mk[i + 2] = 1; if (i < 60 && f[i + 6] === v && f[i + 12] === v && !s[i + 6] && !s[i + 12]) mk[i] = mk[i + 6] = mk[i + 12] = 1; }
      for (i = 0; i < N; i++) if (mk[i]) { n++; if (l.ch[i]) c = true; }
      if (n) { g = { t: 0, c: [] }; for (i = 0; i < N; i++) if (mk[i]) { g.c.push(i); s[i] = 2; } l.groups.push(g); l.chain = c ? l.chain + 1 : Math.max(1, l.chain); g.n = l.chain; l.combo = Math.max(l.combo, n); l.last = n; l.best = Math.max(l.best, l.chain); busy = true; }
      var any = l.groups.length; for (i = 0; i < N; i++) { if (!s[i] && l.ch[i]) l.ch[i] = 0; if (l.ch[i]) any = 1; } if (!any) l.chain = 0;
      l.quiet = busy ? 0 : l.quiet + 1;
    };
    return l;
  }
  // ---- パズル：全部消す手順 ----
  function left(f) { for (var i = 0; i < N; i++) if (f[i]) return 1; return 0; }
  function dead(f) { var c = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], i; for (i = 0; i < N; i++) c[f[i]]++; for (i = 1; i < 8; i++) if (c[i] === 1 || c[i] === 2) return 1; return 0; }
  function run(f) { for (fall(f); match(f); fall(f)) for (var i = 0; i < N; i++) if (mk[i]) f[i] = 0; }
  function Solver(f, moves) {
    var s = { done: false, ans: null, nodes: 0, max: moves }, d = 1, st, seen; f = Uint8Array.from(f); run(f);
    function begin() { st = [{ f: f, i: 0 }]; seen = {}; }
    if (!left(f) || dead(f) || moves < 1) { s.done = true; s.ans = left(f) ? null : []; } else begin();
    s.run = function (ms) {
      var t = Date.now(), k = 0; while (!s.done) {
        if ((++k & 31) === 0 && Date.now() - t >= ms) return;
        var e = st[st.length - 1]; if (e.i >= N) { st.pop(); if (!st.length) { if (++d > moves) { s.done = true; return; } begin(); } continue; }
        var i = e.i++, a = e.f[i], b = e.f[i + 1]; if (i % W > 4 || a === b || a === WALL || b === WALL) continue;
        var g = e.f.slice(); g[i] = b; g[i + 1] = a; run(g); s.nodes++;
        if (st.length === d) { if (!left(g)) { s.done = true; s.ans = st.map(function (q) { return q.i - 1; }); return; } continue; }
        if (!left(g) || dead(g)) continue; var key = String.fromCharCode.apply(null, g) + st.length; if (seen[key]) continue; seen[key] = 1; st.push({ f: g, i: 0 });
      }
    };
    return s;
  }
  G.SV = { sim: sim, swap: swap, hints: hints, Hinter: Hinter, Pair: Pair, Live: Live, POP: [T_FLASH, T_POP], fall: fall, match: match, Solver: Solver, WALL: WALL };
})(typeof window !== "undefined" ? window : globalThis);
