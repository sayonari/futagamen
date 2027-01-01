/* 下画面の描く道具（この作品の下画面だけで使う）．GPL-3.0-or-later */
window.K = (function () {
  "use strict";
  var FACE = "px 'Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif", K = { INK: "#1d2a33" };
  K.rr = function (x, y, w, h, r) { var g = DS.g; r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  K.box = function (x, y, w, h, r, c, e, lw) { K.rr(x, y, w, h, r); DS.g.fillStyle = c; DS.g.fill(); if (e) { DS.g.strokeStyle = e; DS.g.lineWidth = lw || 1; DS.g.stroke(); } };
  K.circ = function (x, y, r, c, e, lw) { var g = DS.g; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 7); if (c) { g.fillStyle = c; g.fill(); } if (e) { g.strokeStyle = e; g.lineWidth = lw || 1; g.stroke(); } };
  K.line = function (p, c, w, close) { var g = DS.g; g.beginPath(); for (var i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[0], p[1]); if (close) g.closePath(); g.strokeStyle = c; g.lineWidth = w; g.lineJoin = g.lineCap = "round"; g.stroke(); };
  K.poly = function (p, c, e, w) { var g = DS.g; g.beginPath(); for (var i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[0], p[1]); g.closePath(); g.fillStyle = c; g.fill(); if (e) { g.strokeStyle = e; g.lineWidth = w || 1; g.lineJoin = "round"; g.stroke(); } };
  // 1行の文．y は字の中心．w を渡すと，その幅に入るまで字を小さくする
  K.txt = function (s, x, y, z, c, al, w) { var g = DS.g; s = DS.tr(s); g.font = "bold " + z + FACE; g.textBaseline = "middle"; g.textAlign = al || "left"; if (w) { var m = g.measureText(s).width; if (m > w) { z = Math.max(z * 0.68, z * w / m); g.font = "bold " + z + FACE; } } g.fillStyle = c || K.INK; g.fillText(s, x, y, w || 320); g.textAlign = "left"; };
  K.width = function (s, z) { DS.g.font = "bold " + z + FACE; return DS.g.measureText(DS.tr(s)).width; };
  // 折り返す文．n 行をこえるときは字を小さくする
  K.para = function (s, x, y, w, z, c, n, lh) {
    var g = DS.g, out; s = DS.tr(s);
    for (;;) { g.font = "bold " + z + FACE; out = []; var l = "", u = DS.lang !== "ja" ? s.split(/(?<= )/) : Array.from(s); u.forEach(function (k) { if (g.measureText(l + k.trimEnd()).width > w && l && !/^[，．）」！？]$/.test(k)) { out.push(l); l = ""; } l += k; }); if (l) out.push(l); if (!n || out.length <= n || z < 8) break; z -= 0.5; }
    g.textBaseline = "middle"; g.textAlign = "left"; g.fillStyle = c || K.INK; out.forEach(function (t, i) { g.fillText(t, x, y + i * (lh || z * 1.4)); }); return out.length;
  };
  var down = {}; K.press = function (id) { down = { id: id, t: Date.now() }; };
  K.btn = function (id, x, y, w, h, s, c, o) {      // o：{z 字の大きさ, off 押せない, ink 字の色, r 角の丸み}
    o = o || {}; var on = down.id === id && Date.now() - down.t < 160, z = o.z || 12; if (o.off) DS.g.globalAlpha = 0.45;
    if (!on) K.box(x, y + 2, w, h, o.r || 7, "rgba(0,20,40,.28)"); K.box(x, y + (on ? 2 : 0), w, h, o.r || 7, c); if (s) K.txt(s, x + w / 2, y + h / 2 + (on ? 2 : 0) + 0.5, z, o.ink || "#fff", "center", w - 6); DS.g.globalAlpha = 1; if (!o.off) DS.hit(id, x, y, w, h);
  };
  K.now = function () { return Date.now() / 1000; };
  return K;
})();
