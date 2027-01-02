/* 面の札「STAGE1_1」を読む：文字はスプライト（Y＝96，X＝96〜152）で出る．絵 177・179・181・183・185＝S T A G E，187＝_，数字は 147＋2×数（149＝1 を実測） */
(function () {
  "use strict";
  var data = { stage: null };
  window.EXT = {
    data: data,
    // 返り値：札が出ていれば "1-1" の形
    update: function (V, first) {
      if (!DS.ext) { data.stage = null; return null; } var a = V.xSpr, r = {}, i; if (!Array.isArray(a) || a.length !== 256) return null;
      for (i = 0; i < 256; i += 4) if (a[i] === 96) r[a[i + 3]] = a[i + 1]; if (r[96] !== 177 || r[104] !== 179 || r[112] !== 181 || r[120] !== 183 || r[128] !== 185 || r[144] !== 187) return null;
      var x = (r[136] - 147) / 2, y = (r[152] - 147) / 2; if (x < 1 || x > 9 || y < 1 || y > 9 || x % 1 || y % 1) return null; data.stage = x + "-" + y; return data.stage;
    },
    debug: function () { return { data: data }; }
  };
})();
