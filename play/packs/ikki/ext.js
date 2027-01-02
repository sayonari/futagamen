/* 村の絵図のもと：全体の地形・小判・自分・近くの敵を，ゲームのメモリから読みとる（自前アプリのとき） */
(function () {
  "use strict";
  var state = {}, selected = -1, before = null, shown = 0;      // shown：「小判×n」の札は 4 コマごとに隠れるので，しばらく見えないときだけ「遊んでいない」とみなす
  function le(a) { return (a || []).reduce(function (s, v, i) { return s + v * Math.pow(256, i); }, 0); }
  function coins(v) { var a = v.xCoins || [], r = []; for (var i = 0; i < 8; i++) { var o = i * 4; if (a[o] & 128) r.push({ id: i, x: a[o + 1] + (a[o] & 1) * 256, y: a[o + 2] + ((a[o] >> 1) & 1) * 256 }); } return r; }
  // いまの画面に出ている敵：同じ配色で縦に並んだ絵の頭を拾い，全体図の位置に直す
  function foes(v) {
    var s = v.xSpr || [], c = v.xCam || [0, 0], p = [], out = [];
    for (var i = 0; i < 64; i++) { var y = s[i * 4], t = s[i * 4 + 1], a = s[i * 4 + 2], x = s[i * 4 + 3]; if (y < 0xEF && (a & 3) === 2 && t !== 150 && t !== 151) p.push([x, y]); }
    p.sort(function (a, b) { return a[1] - b[1]; });
    p.forEach(function (q) { for (var k = 0; k < out.length; k++) if (Math.abs(out[k].sx - q[0]) <= 9 && q[1] - out[k].sy >= 0 && q[1] - out[k].sy <= 18) { out[k].n++; return; } out.push({ sx: q[0], sy: q[1], n: 1 }); });
    return out.filter(function (f) { return f.n >= 4; }).map(function (f) { return { x: f.sx + c[0], y: f.sy + c[1] + 12 }; });
  }
  window.EXT = {
    score: function (v) { return le(v.xScore) * 100; }, stage: function (v) { return (v.xStage || 0) + 1; },
    playing: function (v) { return v.xDemo < 128 && v.xLives < 128 && shown > 0; },
    reset: function () { state = {}; before = null; selected = -1; shown = 0; },
    tick: function (v) { shown = v.hy === 112 && v.koban <= 9 ? 15 : Math.max(0, shown - 1); }, shown: function () { return shown > 0; },
    update: function (v) {
      var cs = coins(v), p = v.xPosition || [], x = le(p.slice(0, 2)), y = le(p.slice(2, 4));
      var near = cs.slice().sort(function (a, b) { return Math.abs(a.x - x) + Math.abs(a.y - y) - Math.abs(b.x - x) - Math.abs(b.y - y); })[0];
      state = { coins: cs, foes: foes(v), stage: this.stage(v), lives: v.xLives, score: this.score(v), x: x, y: y, nearest: near ? near.id : -1, got: null };
      if (before && before.stage === state.stage && before.coins.length === cs.length + 1) state.got = before.coins.filter(function (c) { return !cs.some(function (d) { return d.id === c.id; }); })[0];
      before = state;
      if (!cs.some(function (c) { return c.id === selected; })) selected = -1;
      return state;
    },
    target: function () { var id = selected < 0 ? state.nearest : selected; return (state.coins || []).filter(function (c) { return c.id === id; })[0]; },
    pick: function (id) { selected = selected === id ? -1 : id; }, picked: function () { return selected; },
    debug: function () { return { state: state }; }
  };
})();
