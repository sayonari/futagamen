/* 阿修羅ノ章の旅の地図：背景をそのまま世界の位置（ページ X＝$75・Y＝$74，中の位置 X＝$41・Y＝$42）につないで残す．面の表示（SCENE 1-B）も読む（自前アプリのとき） */
(function () {
  "use strict";
  var data = { scene: null }, pages = {}, cur = null, dark = {}, seen = null, n = 0, dirty = {}, W = 256, H = 240, TW = 64, TH = 60, KEY = "ninjakun2_map";
  function thumb(id) { var t = pages["t" + id]; if (!t) { t = pages["t" + id] = DK.mk(TW, TH); } return t; }
  function shrink(id) { var t = thumb(id), g = t.getContext("2d"); g.imageSmoothingEnabled = true; if (pages[id]) g.drawImage(pages[id], 0, 0, TW, TH); return t; }
  function load() { seen = DS.load(KEY, {}); Object.keys(seen).forEach(function (id) { if (typeof Image === "undefined") return; var im = new Image(); im.onload = function () { var t = thumb(id), g = t.getContext("2d"); if (!pages[id]) g.drawImage(im, 0, 0); }; im.src = seen[id]; }); }
  function keep() { var any = false; Object.keys(dirty).forEach(function (id) { var t = shrink(id); if (t.toDataURL) { seen[id] = t.toDataURL("image/png"); any = true; } }); dirty = {}; if (any) DS.save(KEY, seen); }
  window.EXT = {
    data: data, cur: function () { return cur; }, seen: function () { return seen || {}; },
    thumb: function (id) { return pages[id] && dirty[id] ? shrink(id) : thumb(id); }, clear: function () { seen = {}; pages = {}; dirty = {}; DS.save(KEY, {}); },
    update: function (V, first, on) {
      if (first) { load(); cur = null; data.scene = null; } if (!DS.ext) { cur = null; return; }
      var a = V.extOAM, r = {}, i; if (Array.isArray(a)) { for (i = 0; i < 256; i += 4) if (a[i] === 124) r[a[i + 3]] = a[i + 1]; if (r[84] === 13 && r[92] === 14 && r[100] === 15 && r[108] === 16 && r[116] === 15 && r[152] === 19 && r[144] >= 1 && r[144] <= 9 && (r[160] === 17 || r[160] === 18)) data.scene = r[144] + "-" + (r[160] === 17 ? "A" : "B"); }
      if (!on || !Array.isArray(V.extNT) || V.extNT.length !== 2048 || !Array.isArray(V.extCHR) || V.extCHR.length !== 8192 || !V.xCamX || !V.xRoom || V.xRoom[0] > 15 || V.xRoom[1] > 15 || V.xCamX[1] >= H) { cur = null; return; } n++;
      var lum = 0; for (i = 0; i < 16; i++) lum += (V.extPal[i] & 15) > 12 ? 0 : (V.extPal[i] & 63) >> 4; if (lum < 6) { cur = null; return; }      // 暗転の途中は写さない
      var chr = V.extCHR.slice(4096), s = [DK.snap(V.extNT.slice(0, 1024), chr, V.extPal, 0, 0, 32, 30), DK.snap(V.extNT.slice(1024), chr, V.extPal, 0, 0, 32, 30)], X = V.xRoom[1] * W + V.xCamX[0], Y = V.xRoom[0] * H + V.xCamX[1]; cur = { x: X, y: Y }; if (!s[0]) return;
      for (var y = 0; y < H;) { var wy = Y + y, py = Math.floor(wy / H), oy = wy % H, h = Math.min(H - y, H - oy); for (var x = 0; x < W;) { var wx = X + x, px = Math.floor(wx / W), ox = wx % W, w = Math.min(W - x, W - ox), id = px + "," + py, c = pages[id] || (pages[id] = DK.mk(W, H)); if (w > 8 && h > 8) { c.getContext("2d").drawImage(s[px & 1], ox, oy, w, h, ox, oy, w, h); if (w * h > 9000) dirty[id] = 1; } x += w; } y += h; }
      if (n % 80 === 0) keep();
    },
    // いまいる所のまわりを箱の中に描く（zoom 倍）
    draw: function (x, y, w, h, z) { var g = DS.g; if (!cur) return false; var ox = x + w / 2 - (cur.x + W / 2) * z, oy = y + h / 2 - (cur.y + H / 2) * z; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.imageSmoothingEnabled = true; for (var py = Math.floor((y - oy) / z / H); py <= (y + h - oy) / z / H; py++) for (var px = Math.floor((x - ox) / z / W); px <= (x + w - ox) / z / W; px++) { var id = px + "," + py, c = pages[id] || (seen[id] && thumb(id)); if (c) g.drawImage(c, ox + px * W * z, oy + py * H * z, W * z + 0.3, H * z + 0.3); } g.imageSmoothingEnabled = false; g.strokeStyle = "#ff4fa8"; g.lineWidth = 2; g.strokeRect(ox + cur.x * z + 1, oy + cur.y * z + 1, W * z - 2, H * z - 2); g.restore(); return true; },
    debug: function () { return { received: n, pages: Object.keys(pages).length, seen: Object.keys(seen || {}).length, cur: cur, data: data }; }
  };
})();
