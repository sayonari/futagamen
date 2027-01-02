/* 部品：縦書きの字，紙・印・糸の描き方，絵の読みこみ．座標はすべて論理ドット（320×240）．文字列はすべて T() を通す（英語は en.js の辞書で差し替えられる） */
window.K = (function () {
  "use strict";
  var K = {}, FACE = "px 'Hiragino Mincho ProN','Noto Serif CJK JP','Noto Serif JP','Source Han Serif',serif";
  var C = K.C = { ink: "#2a1f1a", sub: "#6b5644", red: "#b8321e", deep: "#7c1d12", gold: "#b98f45", pale: "#f3e8cf", blue: "#2c4a78", green: "#3f6b52", night: "#0c0a10" };
  var T = K.T = function (s) { return window.DS && DS.tr ? DS.tr(s) : s; };
  K.font = function (g, size, w) { g.font = (w || 600) + " " + size + FACE; g.textBaseline = "alphabetic"; };
  // ---- 縦書き：1字を，まん中 cx・上端 y の四角に描く
  var ROT = "ー—―…‥～〜（）「」『』【】〔〕〈〉《》－＝：；｜→-", SHIFT = "、。，．", SMALL = "ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ", kind = {};
  ROT.split("").forEach(function (c) { kind[c] = 1; }); SHIFT.split("").forEach(function (c) { kind[c] = 2; }); SMALL.split("").forEach(function (c) { kind[c] = 3; }); kind["ー"] = kind["～"] = kind["〜"] = 4;
  K.ch = function (g, c, cx, y, z) {
    var k = kind[c]; g.textAlign = "center";
    if (!k) { g.fillText(c, cx, y + z * 0.88); return; }
    if (k === 2) { g.fillText(c, cx + z * 0.62, y + z * 0.30); return; }
    if (k === 3) { g.fillText(c, cx + z * 0.10, y + z * 0.79); return; }
    g.save(); g.translate(cx, y + z / 2); g.rotate(Math.PI / 2); if (k === 4) g.scale(1, -1); g.fillText(c, 0, z * 0.38); g.restore();
  };
  // 半角の英数字は 3 字まで 1 マスに（縦中横）．ほかは 1 字 1 マス
  K.cells = function (s) { return String(s).match(/[0-9A-Za-z.%]{1,3}|[\uD800-\uDBFF][\uDC00-\uDFFF]|[\s\S]/g) || []; };
  function put(g, c, cx, y, z) { if (c.length > 1 && /^[0-9A-Za-z.%]+$/.test(c)) { g.textAlign = "center"; g.fillText(c, cx, y + z * 0.85, z); } else if (c !== " " && c !== "　") K.ch(g, c, cx, y, z); }
  // 1 行を縦に．max を越えるときは字を詰める．戻り値は下端
  K.v = function (g, s, cx, y, z, col, op) {
    op = op || {}; var a = K.cells(T(s)), p = op.pitch || z * 1.08, h = a.length * p; if (op.max && h > op.max) { var q = op.max / a.length; if (q < z) z = Math.max(z * 0.72, q); p = op.max / a.length; }
    K.font(g, z, op.w); g.fillStyle = col || C.ink; for (var i = 0; i < a.length; i++) put(g, a[i], cx, y + i * p, z); return y + a.length * p;
  };
  // 折り返して縦に（右から左へ）．x＝最初の行のまん中．戻り値は行数．draw=false なら数えるだけ
  var NOHEAD = "、。，．」』）】〕？！ー—…ゝゞ々ぁぃぅぇぉっゃゅょァィゥェォッャュョ", NOTAIL = "「『（【〔";
  K.wrap = function (s, n) {
    var out = []; T(s).split("\n").forEach(function (l) { var a = K.cells(l), i = 0; if (!a.length) out.push([]); while (i < a.length) { var j = Math.min(a.length, i + n); if (j < a.length) { var t = j; while (t > i + 1 && (NOHEAD.indexOf(a[t]) >= 0 || NOTAIL.indexOf(a[t - 1]) >= 0) && j - t < 3) t--; if (t > i + 1) j = t; } out.push(a.slice(i, j)); i = j; } }); return out;
  };
  K.vw = function (g, s, x, y, z, h, cp, col, op) {
    op = op || {}; var p = op.pitch || z * 1.1, L = K.wrap(s, Math.max(2, Math.floor(h / p))); if (op.cols && L.length > op.cols) L = L.slice(0, op.cols); K.font(g, z, op.w); g.fillStyle = col || C.ink;
    L.forEach(function (a, k) { for (var i = 0; i < a.length; i++) put(g, a[i], x - k * cp, y + i * p, z); }); return L.length;
  };
  // 横書き
  K.h = function (g, s, x, y, z, col, al, w, max) { K.font(g, z, w); g.fillStyle = col || C.ink; g.textAlign = al || "left"; s = T(s); if (max) { var m = g.measureText(s).width; if (m > max) { g.fillText(s, x, y + z * 0.88, max); return max; } } g.fillText(s, x, y + z * 0.88); };
  K.hw = function (g, s, x, y, z, width, lh, col, w, maxl) {      // 折り返して横に．戻り値は行数
    K.font(g, z, w); var L = [], l = ""; K.cells(T(s)).forEach(function (c) { if (c === "\n") { L.push(l); l = ""; return; } if (g.measureText(l + c).width > width && l && NOHEAD.indexOf(c) < 0) { L.push(l); l = ""; } l += c; }); if (l) L.push(l); if (maxl) L = L.slice(0, maxl); g.fillStyle = col || C.ink; g.textAlign = "left"; L.forEach(function (q, i) { g.fillText(q, x, y + i * lh + z * 0.88); }); return L.length;
  };
  // ---- 絵：要るときに読みこむ．読めたら画面を描き直す
  var imgs = {}; K.onload = function () {};
  K.img = function (n) { var o = imgs[n]; if (!o) { o = imgs[n] = { im: new Image(), ok: false }; o.im.onload = function () { o.ok = true; K.onload(n); }; o.im.onerror = function () {}; o.im.src = "assets/" + n; } return o.ok ? o.im : null; };
  K.bg = function (g, n, x, y, w, h) { var im = K.img(n + ".jpg"); if (x === undefined) { x = 0; y = 0; w = 320; h = 240; } if (im) { var q = im.naturalWidth / 320; g.drawImage(im, x * q, y * q, w * q, h * q, x, y, w, h); } else { g.fillStyle = "#1a120e"; g.fillRect(x, y, w, h); } };
  K.face = function (g, n, cx, cy, r, op) {
    op = op || {}; var im = K.img("faces.jpg"), i = DGD.faces.indexOf(n); g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fillStyle = "#cbb68c"; g.fill(); g.clip();
    if (im && i >= 0) { g.globalAlpha = op.a || 1; g.drawImage(im, (i % 8) * 120, (i >> 3) * 120, 120, 120, cx - r, cy - r, r * 2, r * 2); g.globalAlpha = 1; }
    else { var q = g.createRadialGradient(cx, cy - r * 0.2, r * 0.1, cx, cy, r); q.addColorStop(0, "#6b5644"); q.addColorStop(1, "#b39c72"); g.fillStyle = q; g.fillRect(cx - r, cy - r, r * 2, r * 2); g.fillStyle = "#2f2420"; g.beginPath(); g.arc(cx, cy - r * 0.18, r * 0.36, 0, 7); g.fill(); g.beginPath(); g.ellipse(cx, cy + r * 0.85, r * 0.72, r * 0.62, 0, 0, 7); g.fill(); }
    if (op.dim) { g.fillStyle = "rgba(226,211,176,.62)"; g.fillRect(cx - r, cy - r, r * 2, r * 2); }
    g.restore(); g.lineWidth = op.lw || 1.1; g.strokeStyle = op.c || "#5a4230"; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); g.lineWidth = 0.4; g.beginPath(); g.arc(cx, cy, r + 1.6, 0, 7); g.stroke();
  };
  // ---- 紙・印・糸
  K.rr = function (g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; } K.seed = function (n) { seed = (n * 7919 + 13) % 2147483647 || 1; };
  // 手でちぎった縁の四角
  function torn(g, x, y, w, h, j) {
    var s = 7, i, n; g.beginPath(); g.moveTo(x, y); for (n = Math.ceil(w / s), i = 1; i < n; i++) g.lineTo(x + w * i / n, y + (rnd() - 0.5) * j); g.lineTo(x + w, y); for (n = Math.ceil(h / s), i = 1; i < n; i++) g.lineTo(x + w + (rnd() - 0.5) * j, y + h * i / n); g.lineTo(x + w, y + h);
    for (n = Math.ceil(w / s), i = n - 1; i > 0; i--) g.lineTo(x + w * i / n, y + h + (rnd() - 0.5) * j); g.lineTo(x, y + h); for (n = Math.ceil(h / s), i = n - 1; i > 0; i--) g.lineTo(x + (rnd() - 0.5) * j, y + h * i / n); g.closePath();
  }
  K.slip = function (g, x, y, w, h, op) {      // 紙切れ．op.t＝色，op.j＝ちぎれ，op.s＝影
    op = op || {}; K.seed(op.seed || Math.round(x * 3 + y * 7 + w)); var im = K.img("note.jpg"); g.save(); if (op.s !== 0) { g.fillStyle = "rgba(20,10,4,.30)"; var d = op.s || 2; K.rr(g, x + d * 0.7, y + d, w, h, 1.5); g.fill(); g.fillStyle = "rgba(20,10,4,.16)"; K.rr(g, x + d * 0.2, y + d * 0.2, w + d, h + d * 1.5, 2); g.fill(); }
    torn(g, x, y, w, h, op.j === undefined ? 0.9 : op.j); g.fillStyle = op.t || "#efe4c8"; g.fill(); g.clip(); if (im) { g.globalAlpha = op.tex === undefined ? 0.55 : op.tex; var sx = 40 + rnd() * Math.max(1, 820 - w * 3), sy = rnd() * Math.max(1, 640 - h * 3); g.drawImage(im, sx, sy, Math.min(820, w * 3), Math.min(640, h * 3), x, y, w, h); g.globalAlpha = 1; }
    if (op.t && op.tint !== 0) { g.globalCompositeOperation = "multiply"; g.fillStyle = op.t; g.fillRect(x - 2, y - 2, w + 4, h + 4); g.globalCompositeOperation = "source-over"; }
    g.restore(); g.lineWidth = 0.5; g.strokeStyle = "rgba(90,60,30,.55)"; K.seed(op.seed || Math.round(x * 3 + y * 7 + w)); torn(g, x, y, w, h, op.j === undefined ? 0.9 : op.j); g.stroke();
  };
  K.seal = function (g, s, cx, cy, z, op) {      // 朱印：白抜き（op.line なら朱の線書き）
    op = op || {}; var w = z * 1.34, n = T(s).length, h = op.v ? w + (n - 1) * z * 1.05 : w; if (!op.v && n > 1) w = z * 1.34 + (n - 1) * z; var c = op.c || C.red; g.save(); g.translate(cx, cy); if (op.r) g.rotate(op.r);
    K.rr(g, -w / 2, -h / 2, w, h, z * 0.18); if (op.line) { g.lineWidth = Math.max(0.6, z * 0.08); g.strokeStyle = c; g.stroke(); } else { g.fillStyle = c; g.fill(); }
    var ink = op.line ? c : (op.ink || "#f7ead0"); if (op.v) K.v(g, s, 0, -h / 2 + z * 0.17, z, ink, { pitch: z * 1.05, w: 700 }); else K.h(g, s, 0, -z / 2, z, ink, "center", 700); g.restore();
  };
  K.thread = function (g, x0, y0, x1, y1, c, sag, w) {      // 糸：たるみのある曲線
    var mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + (sag === undefined ? 10 : sag); g.lineCap = "round"; g.lineWidth = (w || 1.2) + 0.9; g.strokeStyle = "rgba(30,10,6,.25)"; g.beginPath(); g.moveTo(x0 + 0.6, y0 + 1.2); g.quadraticCurveTo(mx + 0.6, my + 1.2, x1 + 0.6, y1 + 1.2); g.stroke();
    g.lineWidth = w || 1.2; g.strokeStyle = c || C.red; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx, my, x1, y1); g.stroke(); g.lineWidth = (w || 1.2) * 0.35; g.strokeStyle = "rgba(255,235,210,.55)"; g.setLineDash([1.2, 1.6]); g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx, my, x1, y1); g.stroke(); g.setLineDash([]);
  };
  K.knot = function (g, x, y, c) { g.fillStyle = c || C.red; g.beginPath(); g.ellipse(x, y, 2.3, 1.7, 0.4, 0, 7); g.fill(); g.fillStyle = "rgba(255,235,210,.5)"; g.beginPath(); g.arc(x - 0.6, y - 0.5, 0.6, 0, 7); g.fill(); };
  K.brush = function (g, x0, y0, x1, y1, w, c) {      // 筆の線：入りが太く，かすれて抜ける
    var n = 14, dx = (x1 - x0) / n, dy = (y1 - y0) / n, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, a = [], b = []; for (var i = 0; i <= n; i++) { var t = i / n, q = w / 2 * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.6 + 0.25))) * (t > 0.85 ? (1 - t) / 0.15 * 0.8 + 0.2 : 1) * (0.9 + rnd() * 0.2); a.push([x0 + dx * i + nx * q, y0 + dy * i + ny * q]); b.unshift([x0 + dx * i - nx * q, y0 + dy * i - ny * q]); }
    g.fillStyle = c || C.ink; g.beginPath(); a.concat(b).forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath(); g.fill();
  };
  K.btn = function (g, s, x, y, w, h, op) { op = op || {}; K.slip(g, x, y, w, h, { j: 0.5, s: 1.4, t: op.on ? "#e7b9a0" : "#eadbb6", seed: op.seed || 5 }); var z = op.z || 9.5; K.h(g, s, x + w / 2, y + (h - z) / 2, z, op.off ? "#a08c70" : op.on ? C.deep : C.ink, "center", 700, w - 6); };
  return K;
})();
