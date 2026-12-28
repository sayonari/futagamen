/* 妖怪の里の地図：歩いた所の本物の景色（カメラ X＝$87／上位 $35），画面の「SCENE 01-1」と「アト 07」の表示（自前アプリのとき） */
(function () {
  "use strict";
  var data = { scene: null, left: null };
  STRIP.init({ bank: 1, top: 48, h: 168, key: function (V) { return data.left !== null && V.extNT[427] !== 244 && V.time > 0 && V.xCamH < 32 ? "s" + (data.scene || "") : null; }, x: function (V) { return V.xCamL + V.xCamH * 256; }, row: function () { return 0; } });
  window.EXT = {
    data: data,
    update: function (V, first) {
      if (first || !DS.ext) { STRIP.reset(); data.scene = null; data.left = null; } if (!DS.ext) return; var n = V.extNT; if (!Array.isArray(n)) return;
      if (n[427] === 244 && n[428] === 228 && n[429] === 230 && n[430] === 239 && n[431] === 230 && n[435] === 252 && n[433] <= 9 && n[434] <= 9 && n[436] <= 9) data.scene = "" + n[433] + n[434] + "-" + n[436];
      data.left = (n[155] === 172 && n[156] <= 9 && n[157] <= 9) ? n[156] * 10 + n[157] : null; STRIP.update(V);
    },
    debug: function () { var d = STRIP.debug(); d.data = data; return d; }
  };
})();
