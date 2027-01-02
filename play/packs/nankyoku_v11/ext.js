/* 旅の手帳のもと：旗と魚を取ったこと，自分の得点，いまの区間を，ゲームのメモリから読みとる（自前アプリのとき） */
(function () {
  "use strict";
  var state = {}, flags = 0, fish = 0, last = null;
  function bcd(v) { return (v >> 4) * 10 + (v & 15); }
  function points(a) { return (a || []).reduce(function (s, v, i) { return s + bcd(v) * Math.pow(100, i); }, 0); }
  function sc(v) { var a = v.xScores || []; return points(a.slice((v.xPlayer & 128) ? 3 : 6, (v.xPlayer & 128) ? 6 : 9)); }
  window.EXT = {
    score: sc, reset: function () { state = {}; last = null; flags = 0; fish = 0; },
    // 取った瞬間を見分ける．返り値は "flag"・"fish" か null
    update: function (v) {
      var s = sc(v), running = v.mode === 5, ev = null;
      if (last && running && last.mode === 5 && s >= last.score) {
        var gain = s - last.score;
        if (v.xFlagSeed === ((last.seed + 1) & 255) && gain > 0) { flags++; ev = "flag"; }
        if (last.fish && !v.xFish && last.frame >= 20 && last.frame < 30 && gain > 0) { fish++; ev = "fish"; }
      }
      if (last && (s < last.score || (!running && v.mode < 2))) { flags = 0; fish = 0; }
      last = { mode: v.mode, score: s, seed: v.xFlagSeed, fish: v.xFish, frame: v.xFishFrame };
      state = { flags: flags, fish: fish, score: s, base: (v.xBase || 0) + 1 };
      return ev;
    },
    debug: function () { return { state: state }; }
  };
})();
