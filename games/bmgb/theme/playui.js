/* 「スコア」の画面の進行（始める前・演奏中・まとめ）．計算は score.js，見た目は board.js．ビートマニアGB 3作と，ポップンミュージックGB 2作で共通
 *   var U = PLAYUI(h)   h＝{ sys: score.js に渡す判定の決まり, c: 色, labels(): ボタンの字, goalLine: 合格の線 0〜1, save, persist(), shown(): 曲の一覧, rec(s): その曲の記録, rank(％),
 *                            st(): {cur, G, tab, note}, advance(): 曲の位置を進める, at(s): 曲のどこか 0〜1, flag(): 「記録なし」などの字, stall(): 止まったままか, tabs(): 見出しを描く }
 *     U.begun(G, 途中からか, いまの判定の数) ／ U.feed(G, 値) ／ U.keep(G, r, いちばんか) … 記録に途中経過を足す ／ U.ending(G, 合格か) ／ U.draw() ／ U.tap(id) → 使ったら true ／ U.begin() ／ U.turn() … 見出しを替えた時 */
window.PLAYUI = function (h) {
  "use strict";
  var U = {}, K = window.DK, SC = window.SCORE, now = function () { return Date.now(); }, tick = window.performance && performance.now ? function () { return performance.now(); } : now, C = Object.assign({}, BOARD.dark, h.c || {}), BD = BOARD({ c: C, labels: h.labels, names: h.sys.names }), GOALS = SC.goals;
  function live() { return !!window.requestAnimationFrame && !DS.q.get("script") && !DS.q.get("mock") && !DS.q.get("data"); }
  var layer = live() && (DS.q.get("layer") === "1" || !!(window.emulink && emulink.peek && !emulink.read)), LC = null, LG = null, endAt = 0, menuT = 0, showT = 0, half = false, slow = 0, slowN = 0, drew = 0, seen = "", ms1 = 0, placed = "";
  function points(r) { return r && r.n ? { pts: r.g[0] * h.sys.pt[0] + r.g[1] * h.sys.pt[1], line: r.line } : null; }
  U.begun = function (G, mid, j) { var s = G.s, r = h.rec(s); G.was = points(r); G.R = SC.run({ sys: h.sys, total: s.total, best: G.was, last: r.last ? { pts: r.last.p, line: r.last.l } : G.was, goal: h.save.goal }); if (mid) { G.R.start(j, false); G.fresh = true; } BD.reset(); endAt = 0; menuT = 0; };
  // f＝{j, combo, gauge, notes, fast, slot}，past＝もう画面に出た音符の数．前の曲の数が残っている間（それより多い）は受けとらない
  U.feed = function (G, f, past) { if (!G.fresh) { if (f.j.reduce(function (a, b) { return a + b; }, 0) > past) return; G.fresh = true; } G.R.feed(f); };
  U.keep = function (G, r, best) { var R = G.R, full = R.whole && R.line.length === G.s.total; if (best) { if (full) r.line = R.line; else delete r.line; } if (full) r.last = { p: R.pts, l: R.line }; G.saved = true; };
  U.ending = function (G, clear) { var R = G.R, s = G.s, c = R.whole && R.line.length === s.total, q = G.was || (R.goal() === "LAST" ? null : { pts: R.rival().final }); G.end = { clear: clear, was: G.help || !R.whole ? null : G.was ? G.was.pts : null, saved: !!G.saved, gap: c && q ? SC.compare(R.line, q, s.total, h.sys) : null, gapName: G.was ? (R.best.est ? "ベストとの差（目安）" : "ベストとの差") : R.goal() + " との差", pos: s.notes.map(function (n) { return n[0] / (s.bars * s.bar); }) }; endAt = now(); menuT = 0; };
  U.old = function () { if (endAt && now() - endAt > 90000) endAt = 0; };
  function scene() { var t = h.st(); return endAt && t.G && t.G.done ? 2 : t.cur && t.G && !t.G.done && !h.stall() ? 1 : 0; }
  U.scene = scene;
  function values(G) { var W = G.R.view(); if (G.demo) { W.best = null; W.diff = null; } return W; }      // デモでは，ベストとの差を出さない
  function paint(g, dt) {
    var m = scene(), t = h.st(), s = t.G && t.G.s; if (m === 0) return idle(g, t); var D = { name: s.name, flag: h.flag(), dens: s.dens, at: Math.max(0, Math.min(1, h.at(s))), line: h.goalLine, demo: !!t.G.demo }, W = values(t.G); if (m === 1) return BD.live(g, W, D, dt); D.at = 1; BD.result(g, W, Object.assign(D, t.G.end), dt);
  }
  function idle(g, t) {      // 曲を始める前：目標をえらぶ．これまでの段階の数
    var T = BD.txt, all = h.shown().filter(function (s) { return h.rec(s).n; }), n = {}, mx = 1, N = SC.names.slice().reverse(), goal = h.save.goal || "AAA"; BD.back(g); g.fillStyle = C.head; g.fillRect(0, 0, 320, 16); T(g, t.note || "曲が はじまると，グラフが うごきます", 160, 3, 10, C.headInk, "center", 300);
    BD.box(g, 4, 20, 312, 74); T(g, "目標を えらぶ", 12, 24, 11, C.ink); T(g, "演奏中も，右の棒を さわると 替わります", 308, 25, 9, C.sub, "right", 200);
    GOALS.forEach(function (q, k) { var x = 11 + k * 60, on = q === goal; g.fillStyle = on ? C.goal : C.chip; K.rr(g, x, 42, 56, 32, C.r + 1); g.fill(); g.fillStyle = on ? "#ffffff55" : "#ffffff18"; g.fillRect(x + 6, 42.5, 44, 1); if (q === "LAST") T(g, "前回", x + 28, 51, 13, on ? "#ffffff" : C.chipInk, "center", 50); else BD.num(g, q, x + 28, 51, 14, on ? "#ffffff" : C.chipInk, "center"); });
    T(g, "段階は 満点の 9分の1 きざみ（AAA＝9分の8）", 12, 79, 9, C.sub, "left", 296);
    BD.box(g, 4, 98, 312, 72); T(g, t.title || "自己ベストの 段階", 12, 102, 11, C.ink); T(g, all.length + " / " + h.shown().length + "曲", 308, 103, 9.5, C.sub, "right", 90); N.forEach(function (q) { n[q] = 0; }); all.forEach(function (s) { n[h.rank(h.rec(s).b / 10)]++; }); N.forEach(function (q) { mx = Math.max(mx, n[q]); });
    N.forEach(function (q, k) { var x = 30 + k * 37, z = n[q] / mx * 24, c = BD.tier(7 - k); g.fillStyle = C.well; g.fillRect(x - 12, 128, 24, 24); g.fillStyle = c; g.fillRect(x - 12, 152 - z, 24, z); BD.num(g, n[q], x, 117, 8, n[q] ? C.num : C.sub, "center"); BD.num(g, q, x, 156, 8.5, c, "center"); });
    BD.box(g, 4, 174, 312, 34); T(g, "点は 判定から数えます：GREAT 2点，GOOD 1点", 160, 178, 10, C.ink, "center", 300); T(g, "上の画面の 得点とは 数え方が ちがいます", 160, 193, 9, C.sub, "center", 300);
  }
  function show(g, k) { var t = tick(), dt = showT ? Math.min(0.1, (t - showT) / 1000) : 0.016; showT = t; BD.busy = false; g.setTransform(k, 0, 0, k, 0, 0); g.globalAlpha = 1; g.imageSmoothingEnabled = BD.sm = k % 3 !== 0; paint(g, dt); g.imageSmoothingEnabled = false; ms1 = ms1 * 0.95 + (tick() - t) * 0.05; drew++; }
  function look() {      // いま画面に出す値のひとまとめ．前と同じで，動いている物も無ければ描かない
    h.advance(); var m = scene(), t = h.st(), R = t.G && t.G.R; return m + "|" + t.tab + (m ? "|" + R.j + "|" + R.combo + "|" + (R.gauge * 100 | 0) + "|" + R.goal() + "|" + R.n + h.flag() + "|" + (m === 1 ? h.at(t.G.s) * 384 | 0 : 0) : "|" + h.save.goal + t.note + t.title);
  }
  U.draw = function () {
    var g = DS.g, m = scene(); if (layer) { place(); g.clearRect(0, 0, 320, 240); } else { h.advance(); show(g, document.getElementById("c").width / 320); }
    if (m === 1) { DS.hit("menu", 0, 0, 132, 17); DS.hit("goal", 96, 18, 36, 219); } else if (m === 0) GOALS.forEach(function (q, k) { DS.hit("goal:" + q, 11 + k * 60, 38, 58, 40); }); else DS.hit("close", 0, 0, 320, 212); if (m !== 1 || now() < menuT) h.tabs();
  };
  U.tap = function (id) {
    if (id === "menu") { menuT = now() + 5000; return true; } if (id === "close") { endAt = 0; return true; } if (id !== "goal" && id.indexOf("goal:")) return false; var G = h.st().G, R = G && G.R;
    h.save.goal = id === "goal" ? GOALS[(GOALS.indexOf(R.goal()) + 1) % GOALS.length] : id.slice(5); if (id === "goal" && h.save.goal === "LAST" && !R.last) h.save.goal = "MAX"; if (R) R.setGoal(h.save.goal); h.persist(); DS.buzz(10); return true;
  };
  // アプリの中では，スコア画面を下に敷いた別の1枚（GPU）に描き，触る所と見出しの層は毎秒15回のまま．部品の絵は普通のメモリに置く（lib/ds.js の注意）．ブラウザ版は，録画が1枚の絵を写すので，同じ1枚に描く
  function place() {      // 大きさは始まったあとで決まるので，描くたびに見比べる
    if (!layer || !LC) return; var tab = h.st().tab, r = document.getElementById("c").getBoundingClientRect(), z = LC.style, k = [tab ? 1 : 0, r.left, r.top, r.width, r.height].join(); if (k === placed) return; placed = k; z.display = tab ? "none" : "block"; z.position = "absolute"; z.left = r.left + "px"; z.top = r.top + "px"; z.width = r.width + "px"; z.height = r.height + "px";
  }
  U.turn = function () { menuT = h.st().tab ? 0 : now() + 1500; showT = 0; place(); };
  U.begin = function () {
    if (!live()) return; var c = document.getElementById("c"), odd = 0, last = 0, was = false, gpu = DS.q.get("gpu") !== "0";
    function sheet() { if (LC) document.body.removeChild(LC); LC = document.createElement("canvas"); LC.width = 960; LC.height = 720; LG = LC.getContext("2d", { willReadFrequently: !gpu, alpha: false }); c.style.position = "relative"; c.style.zIndex = 1; document.body.insertBefore(LC, c); placed = seen = ""; }
    if (layer) sheet();
    (function loop() {
      var t = tick(), gap = t - last, v; last = t; if (was && gap < 400) { if (gap > 21) slow++; if (++slowN >= 90) { if (slow > 45 && !DS.q.get("q")) { if (layer && gpu) { gpu = false; sheet(); } else half = true; } slow = slowN = 0; } }      // 追いつかない端末では，GPU → 普通のメモリ → 2 回に 1 回 と，順に軽くする
      was = false; if (!h.st().tab && !(half && (odd ^= 1))) { try { BD.warm(); v = look(); if (v !== seen || BD.busy) { seen = v; was = true; if (layer) show(LG, 3); else DS.redraw(); } } catch (x) { DS.err = String(x && x.stack || x); } } requestAnimationFrame(loop);
    })();
  };
  U.dbg = function () { var G = h.st().G; return { demo: !!(G && G.demo), scene: scene(), view: G && G.R && values(G), lead2: G && G.R && G.R.line, end: G && G.end, goal: h.save.goal, layer: layer, half: half, drew: drew, drawMs: +ms1.toFixed(2) }; };
  return U;
};
