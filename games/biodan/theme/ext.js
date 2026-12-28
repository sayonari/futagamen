/* 探索の記録：歩いた所の本物の景色（カメラ X＝$04/$05，$25＝扉・通路の中か），画面上の武器の絵と EN の数字（自前アプリのとき） */
(function () {
  "use strict";
  var data = { en: null, w: null, w2: null }, sig = "";
  STRIP.init({ bank: 0, top: 48, h: 184, key: function (V) { return V.lives >= 1 && V.lives <= 9 && V.life <= 16 && V.xCam && V.xCam[1] < 64 ? (V.sub ? "in" : "out") : null; }, x: function (V) { return V.xCam[0] + V.xCam[1] * 256; }, row: function () { return 0; } });
  window.EXT = {
    data: data,
    update: function (V, first) {
      if (first || !DS.ext) { STRIP.reset(); data.en = null; } if (!DS.ext) return; STRIP.update(V); var n = V.extNT; if (!Array.isArray(n)) return;
      var a = n.slice(123, 126); data.en = n[120] === 13 && n[121] === 15 && a.every(function (x) { return x === 255 || x <= 9; }) ? a.reduce(function (s, x) { return s * 10 + (x === 255 ? 0 : x); }, 0) : null;
      var s = [112, 113, 144, 145, 116, 117, 148, 149].map(function (i) { return n[i]; }).join() + V.extPal.slice(0, 16).join(); if (data.en !== null && s !== sig) { sig = s; var nt = n.slice(0, 1024), c = V.extCHR.slice(0, 4096); data.w = DK.snap(nt, c, V.extPal, 16, 3, 2, 2); data.w2 = DK.snap(nt, c, V.extPal, 20, 3, 2, 2); }
    },
    debug: function () { var d = STRIP.debug(); d.data = { en: data.en }; return d; }
  };
})();
