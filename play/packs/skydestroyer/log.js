/* 戦績の数え方（シューティング 4 本で同じ部品）：残機の減りで「やられた」を数え，直前の装備・面ごとの回数・最近のゲーム・自己ベストを端末に残す．
 *   LOG.init({key, stages, word, defaults, playing(V), lives(V), stage(V), score(V), equip(V):[[名, 値(true/文字/0)]…], finalDeath, grace, dying(V), start(sess), update(V, 前のV, プレイ中か)})
 *   LOG.save / LOG.sess / LOG.play(V) / LOG.hits() …「やられた」直後は DK.kick("dead")
 *   LOG.page(見た目) … 戦績のページ．{card(x,y,w,h), ink, sub, hot, acc, icon, best, none} */
window.LOG = (function () {
  "use strict";
  var L = { save: null, sess: null }, C, prev = null, eqPrev = null, eqPrev2 = null, arm = 0;
  function blank() { return { total: 0, best: 0, bestStage: 0, games: [], sdeaths: {}, hist: [], x: {} }; }
  L.persist = function () { DS.save(C.key, L.save); };
  L.init = function (c) { C = c; L.save = DS.q.get("fresh") ? blank() : DS.load(c.key, blank()); var b = blank(); for (var k in b) if (L.save[k] === undefined) L.save[k] = b[k]; };
  L.play = function (V) { return C.playing(V); };
  function eqText(V) { return (C.equip ? C.equip(V) : []).filter(function (e) { return e[1]; }).map(function (e) { return e[0] + (e[1] === true ? "" : " " + e[1]); }).join("・"); }
  function newSess() { L.sess = { score: 0, stage: 1, deaths: 0, n: 0, x: {} }; if (C.start) C.start(L.sess); }
  function died(st) { var s = L.save; s.total++; s.sdeaths[st] = (s.sdeaths[st] || 0) + 1; s.hist.unshift({ st: st, eq: eqPrev2 || eqPrev || "" }); s.hist.length = Math.min(s.hist.length, 6); if (L.sess) L.sess.deaths++; if (window.DK) DK.kick("dead"); DS.buzz(60); L.persist(); }
  L.update = function (V, first) {
    if (first) { prev = null; eqPrev = null; eqPrev2 = null; L.sess = null; }
    var s = L.save, play = C.playing(V), sc = C.score(V), st = C.stage(V), lv = C.lives(V);
    if (prev) {
      if (play && !prev.play) newSess();
      if (play && prev.play && lv === prev.lives - 1 && L.sess && L.sess.n > (C.grace || 0)) died(prev.stage);      // やられた：残機が 1 減った（面と装備は少し前の値）
      if (prev.play && !play && L.sess && C.finalDeath && prev.lives === 0) died(prev.stage);                         // 最後の 1 機がやられた（残機は 0 のまま減らない）
      if (prev.play && !play && L.sess) { s.games.unshift(L.sess); s.games.length = Math.min(s.games.length, 6); L.sess = null; L.persist(); }
    }
    if (play) {
      if (!L.sess) newSess(); L.sess.score = sc; L.sess.stage = st; L.sess.n++;
      if (sc > s.best || st > s.bestStage) { s.best = Math.max(s.best, sc); s.bestStage = Math.max(s.bestStage, +st || 0); L.persist(); }
      if (!C.dying || !C.dying(V)) { eqPrev2 = eqPrev; eqPrev = eqText(V); }
    }
    if (C.update) C.update(V, prev && prev.V, play);
    var c = {}; for (var k in V) c[k] = V[k]; prev = { play: play, lives: lv, stage: st, V: c };
  };
  L.page = function (o) {
    var g = DS.g, s = L.save, i, n = C.stages, mx = 1, w = 288 / n; for (i = 1; i <= n; i++) mx = Math.max(mx, s.sdeaths[i] || 0);
    o.card(5, 5, 152, 64); DS.sys(o.best || "自己ベスト", 14, 11, 10, o.sub); DK.num(s.best, 148, 25, 2, o.acc, { al: "right" }); DS.sys("いちばん遠く", 14, 51, 10, o.sub); DK.bold(s.bestStage ? C.word + " " + s.bestStage : "-", 148, 50, 11, o.ink, "right");
    o.card(161, 5, 154, 64); DS.sys(o.runs || "最近の 出撃", 170, 11, 10, o.sub); if (!s.games.length) DS.sys(o.none || "まだ ありません", 238, 34, 10, o.sub, "center"); s.games.slice(0, 3).forEach(function (m, j) { DK.num(m.score, 226, 27 + j * 13, 1, o.ink, { al: "right" }); DS.sys(C.word + " " + m.stage, 232, 26 + j * 13, 9, o.sub); if (o.icon) DK.artc(o.icon, 288, 31 + j * 13, 0.45); DS.sys("× " + m.deaths, 308, 26 + j * 13, 9, o.hot, "right"); });
    o.card(5, 73, 310, 72); DS.sys("やられた所", 14, 78, 10, o.sub); DS.sys("ぜんぶで " + s.total, 306, 78, 10, o.hot, "right");
    for (i = 1; i <= n; i++) { var v = s.sdeaths[i] || 0, x = 16 + (i - 1) * w, h = 32 * v / mx, y = 131; g.fillStyle = o.sub; g.globalAlpha = 0.4; g.fillRect(x + 1, y - 1, w - 4, 1); g.globalAlpha = 1; if (v) { g.fillStyle = DK.grad(g, 0, y - 32, 0, y, ["#ffd040", o.hot]); g.fillRect(x + 2, y - 1 - h, w - 6, h); if (o.icon) DK.artc(o.icon, x + w / 2 - 1, y - 2 - h, 0.6); DS.sys(v, x + w / 2 - 1, y - 12, 9, "#fff", "center"); } DS.sys(i, x + w / 2 - 1, y + 2, 8, L.sess && L.sess.stage === i ? o.acc : o.sub, "center"); }
    o.card(5, 149, 310, 61); DS.sys(o.gear || "やられる直前の 装備", 14, 154, 10, o.sub); if (!s.hist.length) DS.sys(o.clean || "まだ 一度も 落とされていない", 160, 178, 11, o.ink, "center");
    s.hist.slice(0, 3).forEach(function (e, j) { DS.sys(C.word + " " + e.st, 14, 169 + j * 13, 10, o.acc); var xx = 78; (e.eq || "そのまま").split("・").forEach(function (q) { DS.sys(q, xx, 169 + j * 13, 10, o.ink); xx += DK.fitw(q, 10) + 9; }); });
    var a = arm && DS.tick - arm < 45; DS.hit("reset", 226, 188, 88, 22); DS.sys(a ? "本当に 消す？" : "戦績を 消す", 306, 195, 9, a ? o.hot : o.sub, "right");
  };
  L.tap = function (id) { if (id !== "reset") { arm = 0; return; } if (arm && DS.tick - arm < 45) { L.save = blank(); L.persist(); arm = 0; } else arm = DS.tick; };
  L.dbg = function () { var s = L.save; return { total: s.total, sdeaths: s.sdeaths, hist: s.hist, games: s.games, best: s.best, bestStage: s.bestStage, sess: L.sess, x: s.x }; };
  return L;
})();
