/* 下画面の飾りつけの部品（紙・木・鉄などの地，ゲームの絵，立体の札，見出し）．絵は build.py が手元の ROM から作った assets/art.png を使う．
 *   DK.art(名, x, y, 倍率, {flip, a, sil}) / DK.artc(名, 中心x, 中心y, 倍率, 同) … ゲームの絵（無ければ何も描かず false）
 *   DK.sticker(名, 中心x, 中心y, 倍率, {rot, edge}) … 白いふちの付いた切り抜き
 *   DK.tex(鍵, 描く関数(g, w, h), w, h) … 一度だけ描いて使い回す絵（3 倍の細かさ）
 *   DK.bg(種類, 設定) … 画面いっぱいの地．種類は paper wood steel stone stars grid cloth
 *   DK.card(x, y, w, h, 設定) … 影つきの札／ DK.tag 小さな見出し／ DK.num 大きな数字／ DK.stamp 判子／ DK.tabs 下の見出し帯 */
window.DK = (function () {
  "use strict";
  var K = {}, cache = {}, TAU = 6.2832;
  function mk(w, h) { var c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  K.mk = mk;
  K.rnd = function (s) { s = s >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
  K.grad = function (g, x0, y0, x1, y1, list) { var q = g.createLinearGradient(x0, y0, x1, y1); if (!q || !q.addColorStop) return list[0]; list.forEach(function (c, i) { q.addColorStop(i / (list.length - 1), c); }); return q; };
  K.rad = function (g, x, y, r0, r1, list) { var q = g.createRadialGradient(x, y, r0, x, y, r1); if (!q || !q.addColorStop) return list[0]; list.forEach(function (c, i) { q.addColorStop(i / (list.length - 1), c); }); return q; };
  K.rr = function (g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  // 3 倍の細かさで一度だけ描く
  K.tex = function (key, w, h, fn) {
    var c = cache[key]; if (!c) { c = cache[key] = mk(w * 3, h * 3); var g = c.getContext("2d"); g.scale(3, 3); fn(g, w, h); } return c;
  };
  K.put = function (key, x, y, w, h, fn) { DS.g.drawImage(K.tex(key, w, h, fn), x, y, w, h); };
  K.drop = function (key) { delete cache[key]; };
  // ---- ゲームの絵 ----
  K.has = function (n) { return !!(window.ART && ART[n] && DS.img.art && DS.img.art.width); };
  function sil(n, c) {
    var k = "sil:" + n + c; if (cache[k]) return cache[k];
    var a = ART[n], t = cache[k] = mk(a[2], a[3]), g = t.getContext("2d"); g.drawImage(DS.img.art, a[0], a[1], a[2], a[3], 0, 0, a[2], a[3]); g.globalCompositeOperation = "source-in"; g.fillStyle = c; g.fillRect(0, 0, a[2], a[3]); return t;
  }
  K.sil = function (n, c) { return K.has(n) ? sil(n, c) : null; };
  K.size = function (n) { return K.has(n) ? [ART[n][2], ART[n][3]] : [0, 0]; };
  K.art = function (n, x, y, s, o) {
    if (!K.has(n)) return false; s = s || 1; o = o || {}; var g = DS.g, a = ART[n], im = o.sil ? sil(n, o.sil) : DS.img.art, sx = o.sil ? 0 : a[0], sy = o.sil ? 0 : a[1];
    g.save(); g.imageSmoothingEnabled = false; if (o.a !== undefined) g.globalAlpha = o.a; g.translate(x, y); if (o.flip) { g.translate(a[2] * s, 0); g.scale(-1, 1); }
    g.drawImage(im, sx, sy, a[2], a[3], 0, 0, a[2] * s, a[3] * s); g.restore(); return true;
  };
  K.artc = function (n, cx, cy, s, o) { var z = K.size(n); s = s || 1; return K.art(n, Math.round((cx - z[0] * s / 2) * 3) / 3, Math.round((cy - z[1] * s / 2) * 3) / 3, s, o); };
  // 足もとをそろえて置く
  K.artb = function (n, cx, by, s, o) { var z = K.size(n); s = s || 1; return K.art(n, Math.round((cx - z[0] * s / 2) * 3) / 3, by - z[1] * s, s, o); };
  // 箱に収まるいちばん大きな倍率（1/3 刻み）
  K.fit = function (n, w, h, max) { var z = K.size(n); if (!z[0]) return 1; var s = Math.min(w / z[0], h / z[1], max || 9); return Math.max(1 / 3, Math.floor(s * 3 + 0.01) / 3); };
  K.sticker = function (n, cx, cy, s, o) {
    if (!K.has(n)) return false; s = s || 1; o = o || {}; var a = ART[n], e = o.edge || 2, ec = o.color || "#fffdf4", k = "st:" + n + ":" + s + ec + e, c = cache[k], P = 6;
    if (!c) {
      c = cache[k] = mk((a[2] * s + P * 2) * 3, (a[3] * s + P * 2) * 3); var g = c.getContext("2d"), q = sil(n, ec); g.scale(3, 3); g.imageSmoothingEnabled = false;
      for (var i = 0; i < 24; i++) g.drawImage(q, P + Math.cos(i / 24 * TAU) * e, P + Math.sin(i / 24 * TAU) * e, a[2] * s, a[3] * s);
      g.drawImage(DS.img.art, a[0], a[1], a[2], a[3], P, P, a[2] * s, a[3] * s);
    }
    var d = DS.g; d.save(); d.translate(cx, cy); if (o.rot) { d.rotate(o.rot); d.imageSmoothingEnabled = true; } if (o.a !== undefined) d.globalAlpha = o.a;
    var w = a[2] * s + P * 2, h = a[3] * s + P * 2; if (!o.flat) { d.shadowColor = "rgba(0,0,0,.45)"; d.shadowBlur = 5; d.shadowOffsetX = 2; d.shadowOffsetY = 4; }
    d.drawImage(c, -w / 2, -h / 2, w, h); d.restore(); return true;
  };
  // ---- 地 ----
  function speck(g, w, h, R, n, cols, a, z) { for (var i = 0; i < n; i++) { g.globalAlpha = a * R(); g.fillStyle = cols[i % cols.length]; var s = R() * (z || 1) + 0.3; g.fillRect(R() * w, R() * h, s, s); } g.globalAlpha = 1; }
  var P = K.paint = {
    paper: function (g, w, h, o) {
      var R = K.rnd(o.seed || 7); g.fillStyle = K.grad(g, 0, 0, w * 0.4, h, [o.c || "#ead9ae", o.c2 || "#dcc690"]); g.fillRect(0, 0, w, h);
      for (var i = 0; i < 9; i++) { var x = R() * w, y = R() * h, r = 14 + R() * 46; g.globalAlpha = 0.16; g.fillStyle = K.rad(g, x, y, 0, r, [o.stain || "#a87c3c", "rgba(168,124,60,0)"]); g.fillRect(x - r, y - r, r * 2, r * 2); }
      g.globalAlpha = 0.12; g.strokeStyle = o.fiber || "#7a5a2c"; g.lineWidth = 0.4; for (i = 0; i < 150 * w * h / 76800; i++) { x = R() * w; y = R() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + R() * 8 - 4, y + R() * 8 - 4, x + R() * 16 - 8, y + R() * 10 - 5); g.stroke(); }
      speck(g, w, h, R, 260 * w * h / 76800, ["#6b4a1c", "#fff8e0"], 0.35);
      if (!o.flat) { g.fillStyle = K.rad(g, w / 2, h / 2, Math.min(w, h) * 0.45, Math.max(w, h) * 0.72, ["rgba(70,35,0,0)", o.edge || "rgba(90,50,10,.42)"]); g.fillRect(0, 0, w, h); }
    },
    wood: function (g, w, h, o) {
      var R = K.rnd(o.seed || 3), n = o.n || 5, ph = h / n, c = o.c || ["#5a3820", "#4d2f1a", "#63402a"];
      for (var i = 0; i < n; i++) {
        g.fillStyle = c[i % c.length]; g.fillRect(0, i * ph, w, ph); g.strokeStyle = o.line || "#2c180a"; g.lineWidth = 0.5;
        for (var k = 0; k < 9; k++) { g.globalAlpha = 0.18 + R() * 0.25; var y = i * ph + R() * ph, a = R() * 3; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + a, w * 0.6, y - a, w, y + a * 0.6); g.stroke(); }
        g.globalAlpha = 0.55; g.fillStyle = "#150a04"; g.fillRect(0, i * ph, w, 1); g.globalAlpha = 0.13; g.fillStyle = "#fff"; g.fillRect(0, i * ph + 1, w, 0.7); g.globalAlpha = 1;
      }
    },
    steel: function (g, w, h, o) {
      var R = K.rnd(o.seed || 5); g.fillStyle = K.grad(g, 0, 0, 0, h, [o.c || "#4a5866", o.c2 || "#27313c"]); g.fillRect(0, 0, w, h);
      for (var i = 0; i < h * 2; i++) { g.globalAlpha = 0.05 * R(); g.fillStyle = i & 1 ? "#fff" : "#000"; g.fillRect(0, i / 2, w, 0.5); } g.globalAlpha = 1;
      speck(g, w, h, R, 90, ["#000", "#fff"], 0.18);
    },
    stone: function (g, w, h, o) {
      var R = K.rnd(o.seed || 9), bh = o.bh || 24, bw = o.bw || 48, r = 0; g.fillStyle = o.gap || "#15121a"; g.fillRect(0, 0, w, h);
      for (var y = 0; y < h; y += bh, r++) for (var x = r & 1 ? -bw / 2 : 0; x < w; x += bw) {
        var v = R(); g.fillStyle = o.c || "#3a3444"; K.rr(g, x + 0.8, y + 0.8, bw - 1.6, bh - 1.6, 2); g.fill(); g.globalAlpha = 0.28 * v; g.fillStyle = "#000"; g.fill(); g.globalAlpha = 0.12; g.fillStyle = "#fff"; g.fillRect(x + 2, y + 1, bw - 4, 1); g.globalAlpha = 0.3; g.fillStyle = "#000"; g.fillRect(x + 2, y + bh - 2.4, bw - 4, 1.6); g.globalAlpha = 1;
      }
      speck(g, w, h, R, 500, ["#000", "#fff"], 0.14, 1.4);
      g.fillStyle = K.rad(g, w / 2, h / 2, 60, 210, ["rgba(0,0,0,0)", "rgba(0,0,0,.6)"]); g.fillRect(0, 0, w, h);
    },
    stars: function (g, w, h, o) {
      var R = K.rnd(o.seed || 11); g.fillStyle = K.grad(g, 0, 0, 0, h, [o.c || "#050818", o.c2 || "#12204a"]); g.fillRect(0, 0, w, h);
      (o.neb || ["#2850a8", "#7028a0"]).forEach(function (c) { var x = R() * w, y = R() * h; g.globalAlpha = 0.3; g.fillStyle = K.rad(g, x, y, 0, 110, [c, "rgba(0,0,0,0)"]); g.fillRect(0, 0, w, h); }); g.globalAlpha = 1;
      for (var i = 0; i < 170; i++) { g.globalAlpha = 0.25 + R() * 0.75; g.fillStyle = ["#fff", "#bcd8ff", "#ffe6b0"][i % 3]; var s = R() < 0.1 ? 1.4 : 0.6; g.fillRect(R() * w, R() * h, s, s); } g.globalAlpha = 1;
    },
    grid: function (g, w, h, o) {
      var i; g.fillStyle = K.grad(g, 0, 0, 0, h, [o.c || "#0c2c54", o.c2 || "#081c38"]); g.fillRect(0, 0, w, h); g.fillStyle = o.line || "#5aa0e0";
      for (i = 0; i <= w; i += 8) { g.globalAlpha = i % 40 ? 0.1 : 0.26; g.fillRect(i, 0, 0.4, h); } for (i = 0; i <= h; i += 8) { g.globalAlpha = i % 40 ? 0.1 : 0.26; g.fillRect(0, i, w, 0.4); } g.globalAlpha = 1;
    },
    cloth: function (g, w, h, o) {
      var z = o.z || 16, x, y; g.fillStyle = o.c || "#fff4f6"; g.fillRect(0, 0, w, h); g.fillStyle = o.c2 || "#ff9ab8"; g.globalAlpha = o.a || 0.35;
      for (x = 0; x < w; x += z * 2) g.fillRect(x, 0, z, h); for (y = 0; y < h; y += z * 2) g.fillRect(0, y, w, z); g.globalAlpha = 0.08; g.fillStyle = "#000";
      for (x = 0; x < w; x += 1.5) g.fillRect(x, 0, 0.4, h); for (y = 0; y < h; y += 1.5) g.fillRect(0, y, w, 0.4); g.globalAlpha = 1;
    }
  };
  K.bg = function (kind, o) { o = o || {}; K.put("bg:" + kind + (o.key || ""), 0, 0, 320, 240, function (g, w, h) { P[kind](g, w, h, o); if (o.more) o.more(g, w, h); }); };
  // ---- 札 ----
  K.card = function (x, y, w, h, o) {
    o = o || {}; var k = "card:" + [w, h, o.kind || "", o.key || "", o.c || "", o.c2 || "", o.line || "", o.r === undefined ? 4 : o.r].join("|"), M = 6;
    DS.g.drawImage(K.tex(k, w + M * 2, h + M * 2, function (g) {
      g.translate(M, M); g.save(); if (!o.flat) { g.shadowColor = "rgba(0,0,0,.5)"; g.shadowBlur = 9; g.shadowOffsetY = 5; g.shadowOffsetX = 1; } K.rr(g, 0, 0, w, h, o.r === undefined ? 4 : o.r); g.fillStyle = o.c || "#222"; g.fill(); g.restore();
      g.save(); K.rr(g, 0, 0, w, h, o.r === undefined ? 4 : o.r); g.clip(); if (o.kind) { P[o.kind](g, w, h, Object.assign({ flat: true }, o)); } else if (o.c2) { g.fillStyle = K.grad(g, 0, 0, 0, h, [o.c, o.c2]); g.fillRect(0, 0, w, h); }
      if (!o.dull) { g.globalAlpha = 0.35; g.fillStyle = "#fff"; g.fillRect(0, 0, w, 0.8); g.fillStyle = "#000"; g.fillRect(0, h - 1, w, 1); g.globalAlpha = 1; } g.restore();
      if (o.line) { g.strokeStyle = o.line; g.lineWidth = o.lw || 1; K.rr(g, (o.in || 0) + 0.5, (o.in || 0) + 0.5, w - 1 - (o.in || 0) * 2, h - 1 - (o.in || 0) * 2, o.r === undefined ? 4 : o.r); g.stroke(); }
      if (o.rivet) [[4, 4], [w - 4, 4], [4, h - 4], [w - 4, h - 4]].forEach(function (p) { g.fillStyle = "#0008"; g.beginPath(); g.arc(p[0] + 0.4, p[1] + 0.6, 1.8, 0, TAU); g.fill(); g.fillStyle = o.rivet; g.beginPath(); g.arc(p[0], p[1], 1.6, 0, TAU); g.fill(); g.fillStyle = "#fff8"; g.fillRect(p[0] - 0.8, p[1] - 0.9, 0.9, 0.6); });
      if (o.more) o.more(g, w, h);
    }), x - M, y - M, w + M * 2, h + M * 2);
  };
  // へこんだ小窓（絵やメーターを置く所）
  K.well = function (x, y, w, h, c, r) {
    var g = DS.g; r = r === undefined ? 3 : r; K.rr(g, x, y, w, h, r); g.fillStyle = c || "#0008"; g.fill(); g.save(); g.clip(); g.globalAlpha = 0.45; g.fillStyle = "#000"; g.fillRect(x, y, w, 1.2); g.fillRect(x, y, 1, h); g.globalAlpha = 0.25; g.fillStyle = "#fff"; g.fillRect(x, y + h - 0.7, w, 0.7); g.restore();
  };
  // ---- 字 ----
  // ふちどりの字（本体フォント）
  K.txt = function (s, x, y, z, c, a, edge, ew) {
    if (edge) { var g = DS.g, t = DS.tr(s), w = DS.sysW(s, z); g.save(); g.font = z + "px 'Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif"; g.textBaseline = "top"; g.textAlign = a || "left"; g.lineJoin = "round"; g.strokeStyle = edge; g.lineWidth = ew || 2.4; g.strokeText(t, x, y, Math.max(8, w)); g.restore(); }
    DS.sys(s, x, y, z, c, a);
  };
  K.bold = function (s, x, y, z, c, a) { DS.sys(s, x, y, z, c, a); DS.sys(s, x + 0.4, y, z, c, a); };
  // 幅 max に収める字（英語のときも，日本語の幅にしばられずに max まで使う）
  K.fitx = function (s, x, y, z, c, a, max, bold) {
    if (DS.lang === "ja" || DS.tr(s) === String(s)) { z = Math.min(z, max / Math.max(1, DS.sysW(s, 10)) * 10); (bold ? K.bold : DS.sys)(s, x, y, z, c, a); return; }
    var g = DS.g, F = "px 'Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif"; g.font = z + F; var t = DS.tr(s), w = g.measureText(t).width, q = Math.max(z * 0.72, Math.min(z, z * max / Math.max(1, w))); g.font = q + F; g.textBaseline = "top"; g.textAlign = a || "left"; g.fillStyle = DS.COLORS[c] || c || "#fff"; g.fillText(t, x, y + (z - q) / 2, max); if (bold) g.fillText(t, x + 0.4, y + (z - q) / 2, max); g.textAlign = "left";
  };
  K.fitw = function (s, z) { if (DS.lang === "ja") return DS.sysW(s, z); var g = DS.g; g.font = z + "px 'Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif"; return g.measureText(DS.tr(s)).width; };
  // ゲームのフォントの大きな字
  K.num = function (s, x, y, k, c, o) {
    o = o || {}; s = String(s); var g = DS.g, w = DS.textW(s) * k, x0 = o.al === "right" ? x - w : o.al === "center" ? Math.round((x - w / 2) * 3) / 3 : x;
    function one(dx, dy, cc) { g.save(); g.translate(x0 + dx, y + dy); g.scale(k, k); DS.text(s, 0, 0, cc); g.restore(); }
    if (o.sh) one(k * 0.75, k * 0.75, o.sh); if (o.edge) [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(function (d) { one(d[0], d[1], o.edge); });
    one(0, 0, c || "w"); return w;
  };
  K.tag = function (s, x, y, o) { o = o || {}; var z = o.z || 10, w = o.w || DS.sysW(s, z) + 12, h = z + 6, g = DS.g; K.rr(g, x, y, w, h, o.r === undefined ? 3 : o.r); g.fillStyle = o.bg || "#a02818"; g.fill(); g.fillStyle = "#ffffff30"; g.fillRect(x + 2, y + 0.6, w - 4, 0.7); K.fitx(s, x + w / 2, y + 2.6, z, o.c || "#fff8e0", "center", w - 4, true); return w; };
  K.stamp = function (s, cx, cy, r, c, rot, z) {
    var g = DS.g; g.save(); g.translate(cx, cy); g.rotate(rot === undefined ? -0.2 : rot); g.globalAlpha = 0.86; g.strokeStyle = c || "#c02818"; g.lineWidth = 1.7; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); g.lineWidth = 0.7; g.beginPath(); g.arc(0, 0, r - 2.6, 0, TAU); g.stroke();
    var t = String(s).split("\n"), q = z || r * 0.72; g.fillStyle = c || "#c02818"; g.textAlign = "center"; g.textBaseline = "middle"; t.forEach(function (l, i) { l = DS.tr(l); g.font = "bold " + q + "px 'Hiragino Kaku Gothic ProN','Noto Sans CJK JP',sans-serif"; g.fillText(l, 0, (i - (t.length - 1) / 2) * q * 1.05 + 0.5, (r - 3) * 1.8); }); g.restore();
  };
  K.star = function (x, y, r, c, rot) { var g = DS.g; g.save(); g.translate(x, y); g.rotate(rot || 0); g.fillStyle = c || "#ffe070"; g.beginPath(); for (var i = 0; i < 10; i++) { var a = i * TAU / 10 - TAU / 4, q = i & 1 ? r * 0.45 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill(); g.restore(); };
  // きらめき（十字の光）
  K.glint = function (x, y, r, c) { var g = DS.g; g.fillStyle = c || "#fff"; g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill(); };
  K.pulse = function (n) { return 0.5 + 0.5 * Math.sin(DS.tick * TAU / (n || 20)); };
  // ---- 出来事の動き： K.kick("鍵") で始め，K.t("鍵", コマ数) が 0→1 を返す（終わったら -1）
  var ev = {}; K.kick = function (k) { ev[k] = DS.tick; }; K.t = function (k, n) { if (!(k in ev)) return -1; var t = (DS.tick - ev[k]) / n; if (t >= 1) { delete ev[k]; return -1; } return t; };
  // ---- ゲームの画面の並び（PPU のタイル）を，本物の絵と配色で描いた絵にする ----
  //   im＝色番号のままの絵 256 枚（build.py の chr.png），nt＝タイル番号（横 w × 縦 h），pal＝16 色，at(x, y)＝配色番号．中身が変わったときだけ作り直す
  function dye(im, pal, key, clear) {
    var c = mk(128, 512), g = c.getContext("2d"), i; for (i = 0; i < 4; i++) g.drawImage(im, 0, 0, 128, 128, 0, i * 128, 128, 128);
    var d = g.getImageData && g.getImageData(0, 0, 128, 512); if (!d || !d.data) return null;
    for (i = 0; i < 65536; i++) { var v = Math.round(d.data[i * 4] / 85), q = DS_PAL[pal[v ? (i >> 14) * 4 + v : 0] & 63]; d.data[i * 4] = q[0]; d.data[i * 4 + 1] = q[1]; d.data[i * 4 + 2] = q[2]; d.data[i * 4 + 3] = v || !clear ? 255 : 0; }
    g.putImageData(d, 0, 0); return c;
  }
  var nts = {};
  K.nt = function (key, im, nt, w, h, pal, at, clear) {
    if (!im || !im.width || !nt || nt.length < w * h || !pal || pal.length < 16) return null;
    var e = nts[key] || (nts[key] = {}), pk = pal.slice(0, 16).join(), i, k = pk; for (i = 0; i < w * h; i++) k += String.fromCharCode(nt[i] * 4 + at(i % w, i / w | 0));
    if (e.k === k) return e.c; e.k = k; if (e.pk !== pk) { e.pk = pk; e.a = dye(im, pal, pk, clear); } if (!e.a) return (e.c = null);
    e.c = mk(w * 8, h * 8); var g = e.c.getContext("2d"); for (i = 0; i < w * h; i++) g.drawImage(e.a, (nt[i] & 15) * 8, (nt[i] >> 4) * 8 + at(i % w, i / w | 0) * 128, 8, 8, i % w * 8, (i / w | 0) * 8, 8, 8); return e.c;
  };
  K.attr = function (a, x, y) { return a[(y >> 2) * 8 + (x >> 2)] >> ((y & 2) * 2 + (x & 2)) & 3; };
  // いまの画面の背景を写真に撮る：nt＝画面の並び 1024，chr＝絵 4096 バイト，pal＝16 色，マスで x0,y0 から w×h
  K.snap = function (nt, chr, pal, x0, y0, w, h) {
    if (!nt || nt.length < 1024 || !chr || chr.length < 4096 || !pal || pal.length < 16) return null; var c = mk(w * 8, h * 8), g = c.getContext("2d"), im = g.createImageData && g.createImageData(w * 8, h * 8); if (!im || !im.data) return null; var d = im.data;
    for (var ty = 0; ty < h; ty++) for (var tx = 0; tx < w; tx++) { var X = x0 + tx, Y = y0 + ty, t = nt[Y * 32 + X] * 16, a = nt[960 + (Y >> 2) * 8 + (X >> 2)] >> ((Y & 2) * 2 + (X & 2)) & 3; for (var y = 0; y < 8; y++) for (var x = 0; x < 8; x++) { var v = (chr[t + y] >> (7 - x) & 1) | (chr[t + y + 8] >> (7 - x) & 1) << 1, q = DS_PAL[pal[v ? a * 4 + v : 0] & 63], o = ((ty * 8 + y) * w * 8 + tx * 8 + x) * 4; d[o] = q[0]; d[o + 1] = q[1]; d[o + 2] = q[2]; d[o + 3] = 255; } }
    g.putImageData(im, 0, 0); return c;
  };
  // 写真にスプライト（人物など）を重ねる：oam＝控え 256 バイト，chr＝その絵の表 4096 バイト，pal＝スプライトの 16 色，(dx, dy)＝写真の左上の画面位置．skip(タイル番号) が true の絵は描かない
  K.overlay = function (c, oam, chr, pal, dx, dy, skip) {
    var g = c && c.getContext("2d"); if (!g || !oam || oam.length < 256 || !chr || chr.length < 4096 || !g.getImageData) return c; var im = g.getImageData(0, 0, c.width, c.height); if (!im || !im.data) return c; var d = im.data;
    for (var i = 63; i >= 0; i--) { var y = oam[i * 4] + 1 - dy, t = oam[i * 4 + 1], a = oam[i * 4 + 2], x = oam[i * 4 + 3] - dx; if (oam[i * 4] >= 0xEF || skip && skip(t)) continue; for (var r = 0; r < 8; r++) for (var q = 0; q < 8; q++) { var rr = a & 128 ? 7 - r : r, qq = a & 64 ? q : 7 - q, v = (chr[t * 16 + rr] >> qq & 1) | (chr[t * 16 + 8 + rr] >> qq & 1) << 1, X = x + q, Y = y + r; if (!v || X < 0 || Y < 0 || X >= c.width || Y >= c.height) continue; var k = DS_PAL[pal[(a & 3) * 4 + v] & 63], o = (Y * c.width + X) * 4; d[o] = k[0]; d[o + 1] = k[1]; d[o + 2] = k[2]; d[o + 3] = 255; } }
    g.putImageData(im, 0, 0); return c;
  };
  // 下の見出し帯．o: {on, off, inkOn, inkOff, line, bg, icons:[絵の名前], kind:"paper"|"plate"}
  K.tabs = function (names, cur, o) {
    var n = names.length, w = 320 / n, y = 214, g = DS.g; o = o || {};
    g.fillStyle = o.bg || "#120c08"; g.fillRect(0, y, 320, 26);
    names.forEach(function (s, i) {
      var x = i * w + 1.5, q = w - 3, on = i === cur, yy = on ? y - 1 : y + 3, h = on ? 27 : 23; g.save(); K.rr(g, x, yy - (o.up ? 0 : 6), q, h + 6, 5); if (!o.up) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x, yy + h - 6); g.arcTo(x, yy + h - 2, x + 5, yy + h - 2, 5); g.lineTo(x + q - 5, yy + h - 2); g.arcTo(x + q, yy + h - 2, x + q, yy + h - 8, 5); g.lineTo(x + q, yy); g.closePath(); }
      g.fillStyle = on ? K.grad(g, 0, yy, 0, yy + h, [o.on || "#f0dfb4", o.on2 || o.on || "#e2cc96"]) : K.grad(g, 0, yy, 0, yy + h, [o.off || "#7c5a34", o.off2 || o.off || "#5e4226"]); g.fill(); if (o.line) { g.strokeStyle = on ? (o.lineOn || o.line) : o.line; g.lineWidth = 1; g.stroke(); } g.restore();
      var z = Math.min(o.z || 12, (q - (n > 6 ? 3 : 8)) / Math.max(1, K.fitw(s, 10)) * 10), ic = o.icons && o.icons[i], tw = K.fitw(s, z), room = ic && K.has(ic) && q > tw + 26, is = 0;
      if (room) { is = Math.min(K.fit(ic, 16, 16, 2), 18 / K.size(ic)[1], 18 / K.size(ic)[0]); K.artc(ic, x + q / 2 - tw / 2 - 5, y + 12, is, { a: on ? 1 : 0.65 }); }
      K.fitx(s, x + q / 2 + (room ? 7 : 0), y + 12 - z / 2 - 0.5, z, on ? (o.inkOn || "#3a2210") : (o.inkOff || "#f0dcb0"), "center", q - (n > 6 ? 2 : 6), on); DS.hit("tab:" + i, i * w, y, w, 26);
    });
  };
  // 吹き出し（しっぽの先は tx, ty）
  K.say = function (s, x, y, w, h, tx, ty, o) { o = o || {}; var g = DS.g; g.fillStyle = o.bg || "#fffdf0"; g.strokeStyle = o.line || "#201018"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(tx, ty); var hx = Math.max(x + 6, Math.min(x + w - 12, tx)), up = ty < y; g.lineTo(hx, up ? y + 1 : y + h - 1); g.lineTo(hx + 7, up ? y + 1 : y + h - 1); g.closePath(); g.fill(); g.stroke(); K.rr(g, x, y, w, h, 5); g.fill(); g.stroke(); g.beginPath(); g.moveTo(tx, ty); g.lineTo(hx + 0.6, up ? y + 1.4 : y + h - 1.4); g.lineTo(hx + 6.4, up ? y + 1.4 : y + h - 1.4); g.closePath(); g.fill(); var z = Math.min(o.z || 10, (w - 8) / Math.max(1, DS.sysW(s, 10)) * 10); K.bold(s, x + w / 2, y + (h - z) / 2 - 1, z, o.c || "#201018", "center"); };
  // 折り返した文（行の高さを返す）
  K.wrap = function (s, x, y, w, z, c, lh) { return DS.sysWrap(s, x, y, w, z, c, lh) * (lh || z + 3); };
  // ふせん
  K.fusen = function (x, y, w, h, c, s, z, rot) { var g = DS.g; g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(rot || 0); g.shadowColor = "rgba(0,0,0,.35)"; g.shadowBlur = 5; g.shadowOffsetY = 3; g.fillStyle = c; g.fillRect(-w / 2, -h / 2, w, h); g.shadowColor = "transparent"; g.fillStyle = "rgba(255,255,255,.25)"; g.fillRect(-w / 2, -h / 2, w, Math.min(5, h * 0.3)); if (s) K.fitx(s, 0, -(z || 9) / 2 - 0.5, z || 9, "#4a3410", "center", w - 4, true); g.restore(); };
  // 押せる札
  K.btn = function (id, x, y, w, h, s, on, o) { o = o || {}; K.card(x, y, w, h, { c: on ? (o.on || "#f8d878") : (o.c || "#7c4a24"), c2: on ? (o.on2 || "#d8a038") : (o.c2 || "#54300f"), line: o.line || "#0006", r: 4, key: "btn" }); var z = Math.min(o.z || 11, (w - 8) / Math.max(1, K.fitw(s, 10)) * 10); K.fitx(s, x + w / 2, y + (h - z) / 2 - 1, z, on ? (o.inkOn || "#3a1c00") : (o.ink || "#fff0c8"), "center", w - 6, true); DS.hit(id, x, y, w, h); };
  // 記録のページ（rec.js・kit.js）の枠と色を，その画面の地に合わせる
  K.skin = function (o) { for (var k in o.colors || {}) DS.COLORS[k] = o.colors[k]; if (o.frame) DS.frame = o.frame; if (o.bar) DS.bar = o.bar; };
  return K;
})();
// ゲーム機の 64 色
window.DS_PAL = "666666002a881412a73b00a45c007e6e00406c0700561d003335000b4800005200004f0800404d000000000000000000adadad155fd94240ff7527fea01accb71e7bb53120994e006b6d003887000c9300008f32007c8d000000000000000000fffeff64b0ff9290ffc676fff36afffe6eccfe8170ea9e22bcbe0088d8005ce43045e08248cdde4f4f4f000000000000fffeffc0dfffd3d2ffe8c8fffbc2fffec4eafeccc5f7d8a5e4e594cfef96bdf4abb3f3ccb5ebf2b8b8b8000000000000".match(/.{6}/g).map(function (s) { return [0, 2, 4].map(function (i) { return parseInt(s.substr(i, 2), 16); }); });
