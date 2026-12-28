/* 役のもと：カード・数字の的・卵・ボーナス面の色を，ゲームのメモリから読みとる（自前アプリのとき） */
(function () {
  "use strict";
  var state = {}, before = null;
  function bits(n, len) { var a = []; for (var i = 0; i < len; i++) a.push(!!(n & (128 >> i))); return a; }
  window.EXT = {
    reset: function () { state = {}; before = null; },
    update: function (v) {
      state = { board: v.xBoard, cards: bits(v.xCards, 5), targets: bits(v.xTargets, 7), eggs: (v.xEggs || []).slice().reverse(), guards: v.xGuards || [], bonus: v.xBonusColors || [], prog: v.xBonusProgress || [] };
      // 前と変わった所（札が裏返る・的が光る・卵がかえる）
      var ev = []; if (before) { ["cards", "targets", "eggs", "bonus", "prog"].forEach(function (k) { state[k].forEach(function (x, i) { if (before[k][i] !== undefined && before[k][i] !== x) ev.push(k + i); }); }); }
      before = state; return ev;
    },
    debug: function () { return { state: state }; }
  };
})();
