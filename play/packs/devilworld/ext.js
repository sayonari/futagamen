/* 迷路のもと：全体の迷路・残り・タマゴンと敵の居場所を，ゲームのメモリから読みとる（自前アプリのとき） */
(function () {
  "use strict";
  var state = {};
  function bcd(v) { return (v >> 4) * 10 + (v & 15); }
  // ゲーム自身の当たり判定で使う「中央のマス」の番地を，迷路（32×22 マス）の中の位置に直す．$2000 側は 8 行ずれている
  function xy(a, o) { var address = (a[o + 12] || 0) * 256 + (a[o + 13] || 0), row = Math.floor((address & 1023) / 32); if (address < 0x2800) row -= 8; return [(address & 31) * 8 + 4, ((row % 22 + 22) % 22) * 8 + 4]; }
  window.EXT = {
    reset: function () { state = {}; },
    playing: function (v) { return v.xDemo === 0 && v.lives >= 1 && v.lives <= 9 && v.st > 0; },
    round: function (v) { return bcd(v.st || 0); },
    update: function (v) {
      var a = v.xMaze || [], dots = 0, books = 0, c = v.xCells || [], en = v.xEnemies || [];
      a.forEach(function (t) { if (t === 40) dots++; if (t >= 114 && t <= 117) books++; });
      state = { dots: dots, books: books, round: bcd(v.st || 0), phase: v.xPhase, player: xy(c, 0), enemies: [xy(c, 30), xy(c, 45), xy(c, 60)], alive: [0, 32, 64].map(function (o) { return en[o] === 1 || en[o] === 15; }) };
      return state;
    },
    debug: function () { return { state: state }; }
  };
})();
