/* 大冒険の地図：歩いた所の本物の景色（カメラ X＝$AC／上位 $AE），エリアの写真，物を持ち上げているか（$02E4 の bit6）（自前アプリのとき） */
(function () {
  "use strict";
  var data = {}, shots = {}, pic = { k: "", n: 0 };
  STRIP.init({ bank: 0, top: 0, h: 232, key: function (V) { return V.credit > 0 && V.credit <= 9 && V.hp <= 9 && V.scene < 50 && V.xCam && V.xCam[2] < 32 ? "s" + V.scene : null; }, x: function (V) { return V.xCam[0] + V.xCam[2] * 256; }, row: function () { return 0; } });
  window.EXT = {
    data: data, area: function () { return -1; },
    photo: function (i) { if (i in shots) return shots[i]; var u = DS.load("chipdale2_ph_" + i, null); if (!u) return (shots[i] = null); var im = new Image(); im.src = u; return (shots[i] = im); },
    update: function (V, first) {
      if (first || !DS.ext) { STRIP.reset(); delete data.carry; delete data.scene; data.releases = 0; } if (!DS.ext) return; STRIP.update(V);
      var c = !!(V.extCarry & 64); if (data.carry === true && !c && data.scene === V.scene) data.releases = (data.releases || 0) + 1; data.carry = c; data.scene = V.scene;
      var a = EXT.area(V), nt = V.extNT; if (a < 0 || !V.xCam || !STRIP.cur() || shots[a] && shots[a].fresh) return; var k = a + ":" + V.scene; if (k !== pic.k) { pic = { k: k, n: 0 }; return; } if (++pic.n !== 10) return;      // エリアに入って落ち着いた景色を 1 枚
      var q = V.xCam[2] & 1, s = DK.snap(nt.slice(q * 1024, q * 1024 + 1024), V.extCHR.slice(0, 4096), V.extPal, 0, 0, 32, 28); if (!s) return; var t = DK.mk(64, 56), g = t.getContext("2d"); g.imageSmoothingEnabled = true; g.drawImage(s, 0, 0, 64, 56); t.fresh = true; shots[a] = t; if (t.toDataURL) DS.save("chipdale2_ph_" + a, t.toDataURL("image/png"));
    },
    debug: function () { var d = STRIP.debug(); d.data = data; return d; }
  };
})();
