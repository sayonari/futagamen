/* 絵と字の部品（この下画面だけで使う．ds.js の上に重ねる）
 *  K.t(文, x, y, 大きさ, 色, {a:"c"|"r", w:最大の幅, o:ふちの色, ow:ふちの太さ, b:太さ, f:"serif"|"round"})  1行の字．幅に収まるように縮む
 *  K.p(文, x, y, 幅, 高さ, 大きさ, 色, {lh, a, b, f})  折り返す文．高さに収まる大きさを自分で選ぶ（日本語も英語も）
 *  K.box(x, y, w, h, 角の丸み, 塗り, ふち, 太さ)／K.cache(名前, w, h, 描く関数)  重い絵は1回だけ描いて使い回す
 *  K.spr(絵の名前, x, y, 倍率, {c:中心で置く, flip, al:濃さ, tint:色})  絵は assets/art.png と assets/art.js（build.py が手元の ROM から作る）
 *  K.tabs([[名前, 絵], …], いま, 色)／K.btn(id, x, y, w, h, 文, 色)
 */
window.K = (function () {
  "use strict";
  var K = { hits: [] }, C = {}, order = [];
  var FACE = { sans: "'Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif", serif: "'Hiragino Mincho ProN','Noto Serif CJK JP','Noto Serif JP',serif", round: "'Hiragino Maru Gothic ProN','Kosugi Maru','Noto Sans CJK JP','Noto Sans JP',sans-serif" };
  function font(z, o) { return (o.b || 700) + " " + z + "px " + FACE[o.f || "sans"]; }
  var hit0 = DS.hit; DS.hit = function (id, x, y, w, h) { K.hits.push([id, x, y, w, h]); hit0(id, x, y, w, h); };
  K.begin = function () { K.hits = []; DS.g.globalAlpha = 1; DS.g.imageSmoothingEnabled = false; };
  K.tw = function (s, z, o) { var g = DS.g; g.font = font(z, o || {}); return g.measureText(DS.tr(s)).width; };
  function put(g, s, x, y, col, o, lim) {
    if (o.o) { g.lineJoin = "round"; g.strokeStyle = o.o; g.lineWidth = o.ow || 3; if (lim) g.strokeText(s, x, y, lim); else g.strokeText(s, x, y); }
    g.fillStyle = col; if (lim) g.fillText(s, x, y, lim); else g.fillText(s, x, y);
  }
  K.t = function (str, x, y, z, col, o) {
    o = o || {}; var g = DS.g, s = DS.tr(str); g.textBaseline = "alphabetic"; g.font = font(z, o); var w = g.measureText(s).width, z2 = z, lim = 0;
    if (o.w && w > o.w) { z2 = Math.max(z * 0.72, z * o.w / w); g.font = font(z2, o); w = g.measureText(s).width; if (w > o.w) { lim = o.w; w = o.w; } }
    g.textAlign = "left"; var bx = o.a === "c" ? x - w / 2 : o.a === "r" ? x - w : x; put(g, s, bx, y + z * 0.86 - (z - z2) * 0.36, col || "#fff", o, lim); return w;
  };
  // 空白（文節の切れ目）で折り返す．1つの文節が幅をこえるときだけ，字の途中で折る
  function lines(g, s, w) {
    var out = [], W = function (x) { return g.measureText(x.replace(/ +$/, "")).width; };
    String(s).split("\n").forEach(function (p) {
      var l = ""; (p.match(/[^ ]+ *| +/g) || [""]).forEach(function (t) {
        if (!l || W(l + t) <= w) { if (W(l + t) <= w) { l += t; return; } } else { out.push(l); l = ""; if (W(t) <= w) { l = t; return; } }
        (t.match(/[A-Za-z0-9'’&%$#+\-:;!?.,/()"]+ ?|[\s\S]/g) || []).forEach(function (c) { if (l && W(l + c) > w && !/^[，．、。！？）」』ーっゃゅょ]$/.test(c)) { out.push(l); l = c; } else l += c; }); });
      out.push(l); }); return out;
  }
  K.p = function (str, x, y, w, h, z, col, o) {
    o = o || {}; var g = DS.g, s = DS.tr(str), k = "p|" + s + "|" + w + "|" + h + "|" + z + "|" + (o.b || "") + (o.f || ""), c = C[k], lh = o.lh || 1.32;
    if (!c) { var q = z, L; for (;; q -= 0.5) { g.font = font(q, o); L = lines(g, s, w); if (L.length * q * lh <= h + q * (lh - 1) || q <= z * 0.6) break; } c = keep(k, { z: q, L: L }); }
    g.font = font(c.z, o); g.textBaseline = "alphabetic"; g.textAlign = "left";
    var y0 = o.v === "m" ? y + (h - (c.L.length * c.z * lh - c.z * (lh - 1))) / 2 : y;
    c.L.forEach(function (l, i) { var ww = o.a === "c" ? g.measureText(l).width : 0; put(g, l, o.a === "c" ? x + (w - ww) / 2 : x, y0 + c.z * 0.86 + i * c.z * lh, col || "#fff", o, w); }); return c.L.length * c.z * lh;
  };
  K.path = function (g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  K.box = function (x, y, w, h, r, fill, line, lw, g) { g = g || DS.g; lw = lw || 0; K.path(g, x + lw / 2, y + lw / 2, w - lw, h - lw, r); if (fill) { g.fillStyle = fill; g.fill(); } if (line && lw) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } };
  function keep(k, v) { C[k] = v; order.push(k); if (order.length > 160) delete C[order.shift()]; return v; }
  K.cache = function (k, w, h, fn, scale) {
    var c = C[k]; if (c) return c; scale = scale || 3; c = document.createElement("canvas"); c.width = Math.ceil(w * scale); c.height = Math.ceil(h * scale); c.lw = w; c.lh = h;
    var g = c.getContext("2d"); g.scale(scale, scale); g.imageSmoothingEnabled = false; fn(g); return keep(k, c);
  };
  K.drop = function (pre) { order = order.filter(function (k) { if (k.indexOf(pre) === 0) { delete C[k]; return false; } return true; }); };
  K.draw = function (c, x, y) { DS.g.drawImage(c, x, y, c.lw, c.lh); };
  K.has = function (n) { return !!(window.ART && ART[n] && DS.img.art && DS.img.art.width); };
  K.spr = function (n, x, y, s, o) {
    o = o || {}; if (!K.has(n)) return; var g = o.g || DS.g, a = ART[n], im = DS.img.art, sx = a[0], sy = a[1]; s = s || 1;
    if (o.tint) { im = C["t" + n + o.tint] || keep("t" + n + o.tint, tint(n, o.tint)); sx = sy = 0; }
    if (o.c) { x -= a[2] * s / 2; y -= a[3] * s / 2; }
    var al = g.globalAlpha; if (o.al !== undefined) g.globalAlpha = al * o.al; g.imageSmoothingEnabled = false;
    if (o.flip) { g.save(); g.translate(x + a[2] * s, y); g.scale(-1, 1); g.drawImage(im, sx, sy, a[2], a[3], 0, 0, a[2] * s, a[3] * s); g.restore(); } else g.drawImage(im, sx, sy, a[2], a[3], x, y, a[2] * s, a[3] * s);
    g.globalAlpha = al;
  };
  function tint(n, col) { var a = ART[n], c = document.createElement("canvas"); c.width = a[2]; c.height = a[3]; var g = c.getContext("2d"); g.drawImage(DS.img.art, a[0], a[1], a[2], a[3], 0, 0, a[2], a[3]); g.globalCompositeOperation = "source-in"; g.fillStyle = col; g.fillRect(0, 0, a[2], a[3]); return c; }
  K.bar = function (x, y, w, h, r, col, bg, line) { K.box(x, y, w, h, h / 2, bg || "rgba(0,0,0,.35)", line, line ? 1 : 0); r = Math.max(0, Math.min(1, r)); if (r > 0) { var g = DS.g; g.save(); K.path(g, x + 1, y + 1, w - 2, h - 2, h / 2); g.clip(); g.fillStyle = col; g.fillRect(x + 1, y + 1, (w - 2) * r, h - 2); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(x + 1, y + 1, (w - 2) * r, Math.max(1, (h - 2) * 0.35)); g.restore(); } };
  // 下端のタブ．c＝{on, onT, off, offT, line, bg}
  K.tabs = function (list, cur, c) {
    var n = list.length, w = DS.W / n, y = DS.H - 27, g = DS.g; g.fillStyle = c.bg; g.fillRect(0, y - 1, DS.W, 28);
    list.forEach(function (t, i) {
      var on = i === cur, x = i * w; K.box(x + 1.5, y + (on ? 0 : 2), w - 3, 30, 6, on ? c.on : c.off, c.line, 1.5); var ic = t[1] && K.has(t[1]) ? Math.min(1, 16 / ART[t[1]][3]) : 0, iw = ic ? ART[t[1]][2] * ic + 3 : 0, tw = Math.min(K.tw(t[0], 13), w - iw - 9), x0 = x + (w - tw - iw) / 2;
      if (ic) K.spr(t[1], x0, y + 15 - ART[t[1]][3] * ic / 2, ic, on ? null : { al: 0.75 }); K.t(t[0], x0 + iw, y + 8, 13, on ? c.onT : c.offT, { w: w - iw - 9 }); DS.hit("tab:" + i, x, y - 4, w, 34);
    });
  };
  K.btn = function (id, x, y, w, h, s, col, tcol, z) { K.box(x, y + 1.5, w, h, 6, "rgba(0,0,0,.35)"); K.box(x, y, w, h, 6, col, "rgba(255,255,255,.55)", 1.2); K.t(s, x + w / 2, y + h / 2 - (z || 12) * 0.54, z || 12, tcol || "#fff", { a: "c", w: w - 8 }); DS.hit(id, x - 2, y - 3, w + 4, h + 6); };
  K.arrow = function (g, x, y, a, z, col) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(z, 0); g.lineTo(-z * 0.7, z * 0.8); g.lineTo(-z * 0.3, 0); g.lineTo(-z * 0.7, -z * 0.8); g.closePath(); g.fillStyle = col; g.fill(); g.restore(); };
  return K;
})();
