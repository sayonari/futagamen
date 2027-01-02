/* 冒険の道：横へ歩いた区間の本物の背景を，面ごと・段ごとにつなぐ．カメラ X＝$13/$14，段＝$16（縦に動いている間は休む） */
STRIP.init({ bank: 1, top: 48, h: 192, key: function (V) { return V.hud === 65 && V.hp > 0 && V.stage < 5 && V.cyl === 0 && V.cxp < 32 ? "s" + V.stage : null; }, x: function (V) { return V.cxp * 256 + V.cxl; }, row: function (V) { return V.cyp; } });
window.EXT = { update: function (V, first) { if (first || !DS.ext) STRIP.reset(); if (DS.ext) STRIP.update(V); }, debug: STRIP.debug };
