/* ラウンド（$E5 & $3F）・装備（$CB〜$CE）・ゲームのハイスコア（$018D〜）と，ラウンドごとの最高得点（自前アプリのとき） */
(function () {
  "use strict";
  var state = {}, prev = null, KEY = "insectorx_ext_v1", ar = DS.load(KEY, { stages: {} }); if (!ar || !ar.stages) ar = { stages: {} };
  function bcd(v) { return (v >> 4) * 10 + (v & 15); } function points(a) { return (a || []).reduce(function (s, v, i) { return s + bcd(v) * Math.pow(100, i); }, 0); }
  var E = window.EXT = {
    reset: function () { prev = null; state = {}; }, stage: function (V) { return (V.xRound || 0) & 63; }, high: function (V) { return points(V.xHigh) * 100; }, row: function (s) { return ar.stages[String(s)] || null; },
    update: function (V) {
      var a = V.xEquip || [0, 0, 0, 0], eq = [a[1], a[2] & 3, a[3]], s = E.stage(V), was = state.eq, up = was && eq.join() !== was.join(); state.eq = eq; state.sub = !!(a[0] & 128); state.girl = !!(a[0] & 1); state.stage = s; state.high = E.high(V);
      if (state.cont !== undefined && V.cont === state.cont - 1 && V.lives === 0) state.over = true; if (V.lives > 0) state.over = false; state.cont = V.cont;
      if (!(V.mode < 128 && V.lives < 10 && s > 0 && !state.over)) { prev = null; return false; } var sc = points([V.sc0, V.sc1, V.sc2]) * 100, k = String(s), r = ar.stages[k] || { best: 0, deaths: 0, gain: 0 }, ch = !ar.stages[k];
      if (sc > r.best) { r.best = sc; ch = true; } if (prev && prev.s === s && sc > prev.sc) { r.gain += sc - prev.sc; ch = true; } if (prev && prev.s === s && V.lives === prev.l - 1) { r.deaths++; ch = true; } ar.stages[k] = r; if (ch) DS.save(KEY, ar); prev = { s: s, sc: sc, l: V.lives }; return !!up;
    },
    debug: function () { return { state: state, records: ar.stages }; }
  };
})();
