/* 何周目か（$061D．0〜2 で，3 周目から先は 2 のまま）と，こまかい距離（$061E/$061F），周ごとの最高得点（自前アプリのとき） */
(function () {
  "use strict";
  var state = {}, prev = null, KEY = "seicross_ext_v1", ar = DS.load(KEY, { stages: {} }); if (!ar || !ar.stages) ar = { stages: {} };
  var E = window.EXT = {
    reset: function () { prev = null; state = {}; }, stage: function (V) { return (V.xCycle || 0) + 1; }, row: function (s) { return ar.stages[String(s)] || null; },
    update: function (V) {
      var sc = 0, d = V.xDistance || [0, 0], i; for (i = 0; i < 7; i++) sc += (V["d" + i] || 0) * Math.pow(10, i); state = { stage: E.stage(V), distance: d[0] + d[1] * 256, score: sc }; if (V.play !== 1) { prev = null; return; }
      var s = state.stage, k = String(s), r = ar.stages[k] || { best: 0, deaths: 0, gain: 0 }, ch = !ar.stages[k]; if (sc > r.best) { r.best = sc; ch = true; } if (prev && prev.s === s && sc > prev.sc) { r.gain += sc - prev.sc; ch = true; } if (prev && prev.s === s && V.lives === prev.l - 1) { r.deaths++; ch = true; } ar.stages[k] = r; if (ch) DS.save(KEY, ar); prev = { s: s, sc: sc, l: V.lives };
    },
    debug: function () { return { state: state, records: ar.stages }; }
  };
})();
