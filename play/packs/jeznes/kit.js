/* 同梱作品の専用下画面で使う，描く道具．論理の大きさは 320×240．絵はすべて線と色で描く（作品の絵は使わない）．GPL-3.0-or-later
 *  KT.txt は y が字の中央．幅 w を渡すと，越えるときだけ字を小さくして収める（6割まで）．KT.para は折り返し
 *  KT.spr(鍵, 幅, 高さ, 描く関数) … 一度だけ描いて使い回す絵 */
window.KT = (function () {
  "use strict";
  var K = {}, FONT = "px 'Hiragino Maru Gothic ProN','Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif", cache = {}, nCache = 0, og = null;
  function G() { return og || DS.g; }
  K.g = G;
  K.V = function (k, d) { var v = DS.V[k]; return v === undefined ? (d || 0) : v; };
  K.now = function () { return Date.now() / 1000; };
  K.rng = function (s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
  K.rect = function (x, y, w, h, c) { var g = G(); g.fillStyle = c; g.fillRect(x, y, w, h); };
  K.rr = function (x, y, w, h, r) { var g = G(); r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  K.fill = function (c) { var g = G(); g.fillStyle = c; g.fill(); };
  K.line = function (c, w) { var g = G(); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
  K.circ = function (x, y, r) { var g = G(); g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 7); };
  K.poly = function (p, open) { var g = G(); g.beginPath(); for (var i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[0], p[1]); if (!open) g.closePath(); };
  K.txt = function (s, x, y, z, c, al, w, edge) {
    s = DS.tr(s); var g = G(); g.font = "bold " + z + FONT; g.textBaseline = "middle"; g.textAlign = al || "left";
    if (w) { var m = g.measureText(s).width; if (m > w) { z = Math.max(z * .62, z * w / m); g.font = "bold " + z + FONT; } }
    if (edge) { g.lineJoin = "round"; g.strokeStyle = edge; g.lineWidth = Math.max(2, z * .24); g.strokeText(s, x, y, w || 320); }
    g.fillStyle = c; g.fillText(s, x, y, w || 320); g.textAlign = "left";
  };
  K.width = function (s, z) { var g = G(); g.font = "bold " + z + FONT; return g.measureText(DS.tr(s)).width; };
  K.para = function (s, x, y, w, z, c, lh, max) {      // 語の切れ目で折り返し，max 行に収まるまで字を小さくする
    s = DS.tr(s); var g = G(), en = DS.lang !== "ja", out, k = 0;
    do {
      g.font = "bold " + z + FONT; out = []; var l = "";
      (en ? s.split(/(?<=[ \n])/) : s.match(/[A-Za-z0-9.,%]+|[\s\S]/g) || []).forEach(function (q) { if (q === "\n") { out.push(l); l = ""; return; } if (g.measureText(l + q.replace(/\s+$/, "")).width > w && l && !/^[，．）」！？]$/.test(q)) { out.push(l); l = ""; } l += q; }); if (l) out.push(l);
      if (!max || out.length <= max) break; z -= .5;
    } while (k++ < 8);
    g.textBaseline = "middle"; g.textAlign = "left"; g.fillStyle = c; out.forEach(function (t, i) { g.fillText(t, x, y + i * (lh || z * 1.4)); }); return out.length;
  };
  K.spr = function (key, w, h, fn) {
    var e = document.getElementById("c"), s = e ? (e.width / 320 || 3) : 3; key += "@" + s; var c = cache[key]; if (c) return c; if (++nCache > 160) { cache = {}; nCache = 1; }
    c = document.createElement("canvas"); c.width = Math.ceil(w * s); c.height = Math.ceil(h * s); var o = og; og = c.getContext("2d"); og.setTransform(s, 0, 0, s, 0, 0); try { fn(og); } finally { og = o; } c.lw = c.width / s; c.lh = c.height / s; return (cache[key] = c);
  };
  K.put = function (c, x, y) { G().drawImage(c, x, y, c.lw, c.lh); };
  // 影つきの札
  K.card = function (x, y, w, h, r, c, edge, sh) { var g = G(); K.rr(x, y + 2, w, h, r); K.fill(sh || "rgba(60,30,0,.22)"); K.rr(x, y, w, h, r); K.fill(c); if (edge) K.line(edge, 1.5); };
  // 押せるボタン．on は選ばれている，off は今は押せない
  var press = {};
  K.pressed = function (id) { press[id] = K.now(); };
  K.btn = function (id, x, y, w, h, s, o) {
    o = o || {}; var d = !o.off && K.now() - (press[id] || -9) < .14 ? 2 : 0, c = o.off ? "#d8d4cc" : o.c || "#ffffff", t = o.off ? "#8c867a" : o.t || "#3a2a1a";
    K.rr(x, y + 3, w, h, 7); K.fill(o.off ? "#b8b2a6" : o.d || "rgba(60,30,0,.45)"); K.rr(x, y + d, w, h, 7); K.fill(c); K.line(o.off ? "#a8a296" : o.e || t, 1.4);
    if (o.icon) { o.icon(x + 14, y + h / 2 + d); K.txt(s, x + 25, y + h / 2 + d + .5, o.z || 12, t, "left", w - 30); } else K.txt(s, x + w / 2, y + h / 2 + d + .5, o.z || 12, t, "center", w - 8);
    if (!o.off) DS.hit(id, x, y - 2, w, h + 5);
  };
  return K;
})();
