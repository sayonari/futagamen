/* ランドの地図：歩いた所の本物の景色（カメラ X＝$49/$4A），画面の面表示（HUD の R-1.1），見かけたチーズの場所（スプライトの控え $0200〜．絵 96・97） */
(function () {
  "use strict";
  var data = { round: null, cheese: [] }, was = "";
  STRIP.init({ bank: 1, top: 48, h: 176, key: function (V) { return V.mode === 6 && V.lives <= 9 && V.area < 8 && V.xCam && V.xCam[1] < 16 ? V.story + "-" + V.area : null; }, x: function (V) { return V.xCam[0] + V.xCam[1] * 256; }, row: function () { return 0; } });
  function round(n) { return Array.isArray(n) && n[52] === 27 && n[53] === 40 && n[55] === 46 && n[54] >= 1 && n[54] <= 4 && n[56] >= 1 && n[56] <= 8 ? "R-" + n[54] + "." + n[56] : null; }
  window.EXT = {
    data: data,
    update: function (V, first) {
      if (first || !DS.ext) { STRIP.reset(); data.round = null; data.cheese = []; was = ""; } if (!DS.ext) return;
      data.round = round(V.extNT); STRIP.update(V); var c = STRIP.cur(), s = V.xSpr || []; if (!c) return; if (was !== c.k + V.lives) { was = c.k + V.lives; data.cheese = []; }
      var now = []; for (var i = 0; i < 64; i++) { var y = s[i * 4]; if (y < 0xEF && s[i * 4 + 1] === 96) now.push([c.x + s[i * 4 + 3], y]); }
      data.cheese = data.cheese.filter(function (p) { return p[0] < c.x + 12 || p[0] > c.x + 236 || now.some(function (q) { return Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) < 14; }); });      // 見えているはずの所に無い＝もう取った
      now.forEach(function (q) { if (!data.cheese.some(function (p) { return Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) < 14; })) data.cheese.push(q); });
    },
    debug: function () { var d = STRIP.debug(); d.data = data; return d; }
  };
})();
