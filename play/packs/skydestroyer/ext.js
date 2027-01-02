/* 得点とハイスコア（24 ビット×10），いまの空と海の色（パレット），シーンごとの最高得点（自前アプリのとき） */
(function () {
  "use strict";
  var state = {}, prev = null, KEY = "skydestroyer_ext_v1", ar = DS.load(KEY, { stages: {} }); if (!ar || !ar.stages) ar = { stages: {} };
  function le(a) { return (a || []).reduce(function (s, v, i) { return s + v * Math.pow(256, i); }, 0); }
  var E = window.EXT = {
    reset: function () { prev = null; state = {}; }, score: function (V) { return le(V.xScore) * 10; }, high: function (V) { return le(V.xHigh) * 10; }, row: function (s) { return ar.stages[String(s)] || null; },
    sky: function (V) { var a = V.xSky; if (!DS.ext || !Array.isArray(a) || a.length < 8) return null; function c(i) { return "rgb(" + DS_PAL[a[i] & 63].slice(0, 3).join() + ")"; } if (a[5] === a[6] && a[6] === a[7]) return { sky: c(0), sea: c(5), sea2: "#9290ff", raw: a[0] & 63 }; return { sky: c(0), sea: c(5), sea2: c(a[7] !== a[5] ? 7 : 6), raw: a[0] & 63 }; },
    update: function (V) {
      var sc = E.score(V), s = (V.scene || 0) + 1, k = String(s), r, ch; state = { score: sc, high: E.high(V), scene: s }; if (!(V.play & 128)) { prev = null; return; } r = ar.stages[k] || { best: 0, deaths: 0, gain: 0 }; ch = !ar.stages[k];
      if (sc > r.best) { r.best = sc; ch = true; } if (prev && prev.s === s && sc > prev.sc) { r.gain += sc - prev.sc; ch = true; } if (prev && prev.s === s && V.lives === prev.l - 1) { r.deaths++; ch = true; } ar.stages[k] = r; if (ch) DS.save(KEY, ar); prev = { s: s, sc: sc, l: V.lives };
    },
    debug: function () { return { state: state, records: ar.stages }; }
  };
})();
