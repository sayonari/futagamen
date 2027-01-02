/* おさんぽ地図：飛んだ所の本物の景色（カメラ X＝$84/$85．右から左へ進む）と，風船のふくらみ具合（$3B2） */
STRIP.init({ bank: 1, top: 32, h: 208, key: function (V) { return V.scene === 3 && V.xCam && V.xCam[1] < 32 ? "s" + V.stage : null; }, x: function (V) { return V.xCam[0] + V.xCam[1] * 256; }, row: function () { return 0; } });
window.EXT = { update: function (V, first) { if (first || !DS.ext) STRIP.reset(); if (DS.ext) STRIP.update(V); }, debug: STRIP.debug };
