/* ゲームボーイの下画面で共通に使う小さな部品（ミロン・忍者龍剣伝・スパルタンX・じゃじゃ丸・セーラームーンの下画面が使う）
 *   GK.b64(文字) → Uint8Array ／ GK.rgb("#rrggbb") → 絵に書く色 ／ GK.tone(["#明るい", …4つ])
 *   GK.people(4色, cb, {skip}) … いま画面に出ている人物（OAM）を 160×144 の透明な絵に．cb({c, o（OAM）, lc})
 *   GK.camera() … なめらかに追う窓：cam.go(目標 x, y, 窓の幅, 高さ, 地図の幅, 高さ) → [左, 上] */
window.GK = (function () {
  "use strict";
  var G = {};
  G.b64 = function (s) { var q = atob(s || ""), a = new Uint8Array(q.length); for (var i = 0; i < q.length; i++) a[i] = q.charCodeAt(i); return a; };
  G.rgb = function (h) { return (0xFF000000 | parseInt(h.substr(5, 2), 16) << 16 | parseInt(h.substr(3, 2), 16) << 8 | parseInt(h.substr(1, 2), 16)) >>> 0; };
  G.tone = function (l) { return l.map(G.rgb); };
  G.people = function (tone, cb, op) {
    op = op || {}; VR.many([[0xFE00, 160], [VR.VRAM, 0x1000], [0xFF48, 2], [0xFF40, 1]], function (a) {
      if (!a) return cb(null); var p = VR.pic(160, 144), o = a[0], pal = [VR.shade(a[2][0], tone), VR.shade(a[2][1], tone)], tall = a[3][0] & 4;
      for (var i = 39; i >= 0; i--) {
        var y = o[i * 4] - 16, x = o[i * 4 + 1] - 8, n = o[i * 4 + 2], f = o[i * 4 + 3], c = pal[f >> 4 & 1]; if (y <= -16 || y >= (op.bottom || 144) || x <= -8 || x >= 160 || op.skip && op.skip(x, y, n, f)) continue;
        if (tall) { n &= 254; VR.gb(p, a[1], (n + (f & 64 ? 1 : 0)) * 16, c, x, y, f & 32, f & 64, true); VR.gb(p, a[1], (n + (f & 64 ? 0 : 1)) * 16, c, x, y + 8, f & 32, f & 64, true); } else VR.gb(p, a[1], n * 16, c, x, y, f & 32, f & 64, true);
      }
      cb({ c: p.done(), o: o, lc: a[3][0] });
    });
  };
  G.camera = function () {
    var cam = null; return { reset: function () { cam = null; }, go: function (tx, ty, vw, vh, w, h) {
      tx = w <= vw ? (w - vw) / 2 : Math.max(0, Math.min(w - vw, tx - vw / 2)); ty = h <= vh ? (h - vh) / 2 : Math.max(0, Math.min(h - vh, ty - vh / 2));
      if (!cam || Math.abs(cam[0] - tx) + Math.abs(cam[1] - ty) > 400) cam = [tx, ty]; cam[0] += (tx - cam[0]) * 0.3; cam[1] += (ty - cam[1]) * 0.3; return cam;
    } };
  };
  return G;
})();
