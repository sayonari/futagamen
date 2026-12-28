/* 冒険マップの控え：マップの画面（mode 6）の景色と人物を写しておき，面の中でも見られるようにする．「1-2 CLEAR」の文字から話数も合わせる（自前アプリのとき） */
(function () {
  "use strict";
  var data = { clear: null }, shot = null, pos = null, sig = "", n = 0, got = 0;
  try { var u = DS.load("taruruuto1_map", null); if (u) { shot = new Image(); shot.src = u.u; pos = u.p; } } catch (e) {}
  window.EXT = {
    data: data, map: function () { return shot; }, pos: function () { return pos; },
    update: function (V, first) {
      if (first) { sig = ""; n = 0; } if (!DS.ext) return; got++; var a = V.extOAM, row = {}, i; if (!Array.isArray(a)) return;
      for (i = 0; i < 256; i += 4) if (a[i] === 95 && (a[i + 2] & 3) === 1) row[a[i + 3]] = a[i + 1];
      if (row[124] === 233 && row[132] === 234 && row[140] === 235 && row[148] === 236 && row[156] === 237 && row[100] === 248 && row[92] >= 224 && row[92] <= 231 && row[108] >= 224 && row[108] <= 230) {
        data.clear = (row[92] - 223) + "-" + (row[108] - 223); if (KIT.save && KIT.save.chap !== row[92] - 224) { KIT.save.chap = row[92] - 224; KIT.persist(); }      // 画面に出た話数に合わせる
      }
      if (V.mode !== 6 || !Array.isArray(V.extNT) || !Array.isArray(V.extCHR)) { n = 0; return; }
      // マップの上：タルるート（絵 64〜67）の居場所と，落ち着いた景色の写し
      for (i = 0; i < 256; i += 4) if (a[i + 1] === 64 && !(a[i + 2] & 64) && a[i] < 0xEF) pos = [a[i + 3] - 16 + 8, a[i] + 1 - 48 + 12];
      var h = 7, nt = V.extNT; for (i = 192; i < 960; i++) h = (h * 31 + nt[i]) >>> 0; for (i = 0; i < 16; i++) h = (h * 31 + V.extPal[i]) >>> 0; if (nt[6 * 32 + 3] === nt[8 * 32 + 9] && nt[12 * 32 + 5] === nt[20 * 32 + 20]) { n = 0; return; }
      if (h !== +sig) { sig = h; n = 0; return; } if (++n !== 4 && n % 60) return; var c = DK.snap(nt.slice(0, 1024), V.extCHR.slice(0, 4096), V.extPal, 2, 6, 28, 22); if (!c) return; DK.overlay(c, a, V.extCHR.slice(4096), V.extPal.slice(16), 16, 48, function (t) { return t >= 64 && t <= 67; }); shot = c; if (c.toDataURL) DS.save("taruruuto1_map", { u: c.toDataURL("image/png"), p: pos });
    },
    debug: function () { return { received: got, data: data, pinned: !!shot, mark: pos, mapLanes: 0, mapWidth: 0 }; }
  };
})();
