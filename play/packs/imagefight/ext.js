/* 編隊のもと：3 つのポッドの有無と色，面，得点を，ゲームのメモリから読みとる（自前アプリのとき） */
(function () {
  "use strict";
  var state = {}, before = 0;
  function dec(a) { return (a || []).reduce(function (s, v, i) { return s + (v <= 9 ? v : 0) * Math.pow(10, i); }, 0); }
  function score(v) { return dec(v.xPlayer === 16 ? v.xScore2 : v.xScore1) * 10; }
  function stage(v) { return v.xStage === 8 ? "補習" : String((v.xStage || 0) + 1); }
  window.EXT = {
    score: score, stage: stage, reset: function () { state = {}; before = 0; },
    // 返り値：ポッドが増えたら true
    update: function (v) {
      var a = v.xPods || [], pods = []; for (var i = 0; i < 3; i++) if (a[i * 4]) pods.push({ slot: i, color: a[i * 4 + 1] === 0 ? "青" : "赤" });
      state = { pods: pods, score: score(v), stage: stage(v) }; var up = pods.length > before; before = pods.length; return up;
    },
    debug: function () { return { state: state }; }
  };
})();
