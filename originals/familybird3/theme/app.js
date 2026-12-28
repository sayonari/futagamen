/* FamilyBird 3・おんぷの地図．GPL-3.0-or-later
 * 切り紙と五線紙の絵本．遊んでいる間は，さわるだけで羽ばたき，この先の関門と，取ったおんぷの五線譜が見える．
 * ゲームへ書くのは $0104〜$010C だけ（さわった回数と，面・言葉・やさしさの頼み）． */
(function () {
  "use strict";
  var PAPER = "#f7eed6", INK = "#3d2c3e", PINK = "#f0709c", PDK = "#b93a68", GOLD = "#f2b53a", GDK = "#a56a10", TEAL = "#3f9c9a", RED = "#d9483b";
  var NAME = ["そよかぜの空", "ゆうやけの街", "水晶の洞くつ", "ほしぞらの宇宙", "にじの空"], PIN = [[42, 124], [100, 76], [160, 122], [220, 74], [279, 118]];
  var NC = ["#8f5bd0", "#5b6fe0", "#3a9fd8", "#2fae8e", "#7bb03a", "#e0a522", "#ee7a3a", "#e8527a"];      // 音の高さの色（低い→高い）
  var SKY = [["#7cc4f2", "#d9f0fb", "#ffffff", "#d9b04a"], ["#f58a6a", "#fbd79a", "#5a3f97", "#f7cf5a"], ["#123c44", "#0c222c", "#2d8a8c", "#f49ad0"], ["#0b1030", "#232a5c", "#a9adb9", "#57d3c8"], ["#2a3fb8", "#6f8df0", "#ffffff", "#e8527a"]];
  var STORY = { 1: ["ここは，歌が大好きな星の国．", "夜空にはいつも「おんぷの星」が", "きらきらと流れていました．"], 2: ["ある夜，音を食べる雲「モヤ」が，", "星をのみこんでしまいます．", "ピヨは，星をさがす旅に出ました．"], 3: ["洞くつのあるじを追いはらったピヨ．", "残りの星は，空のずっと上，", "宇宙の向こうにあるようです．"], 4: ["おんぷの星が，空に戻りました．", "星の国に，また歌声が", "ひびきはじめます．"], 5: ["遊んでくれて，ありがとう！", "あなたの曲は，地図の国に", "さわると聴けます．"] };
  var g, T = 0, bg = {}, bgS = 0, scene = -1, tune = [], book = [[], [], [], [], []], reach = 0, stars = 0, lastN = -1, sel = 0, playI = -1, playT = 0, flapT = -1e9, dashT = -1e9, ngT = -1e9, hop = -1e9, ring = [], cnt = {}, asked = false, dev = "ja", camV = 0, camT = 0, camS = 0, secT = 0, pop = [], sayT = -1e9;
  var now = function () { return Date.now(); };
  function V(k) { var v = DS.V[k]; return v === undefined ? 0 : v; }
  function ok() { var s = DS.V.sig; return !!s && s[0] === 70 && s[1] === 66 && s[2] === 51; }
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rng(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function score() { var a = DS.V.score, s = 0; if (a) for (var i = 0; i < 6; i++) s = s * 10 + a[i]; return s; }
  function bump(k, more) { if (cnt[k] === undefined) { var c = DS.V.cf || [0, 0, 0, 0]; cnt.tk_flap = c[0]; cnt.tk_dash = c[1]; cnt.tk_start = c[2]; cnt.tk_notec = c[3]; } cnt[k] = (cnt[k] + 1) & 255; DS.writes((more || []).concat([[AT[k], cnt[k]]])); }
  function note(stg, i) { bump("tk_notec", [[AT.tk_nstg, stg], [AT.tk_note, i]]); }

  // ---------- 描く道具 ----------
  function P(p) { g.beginPath(); for (var i = 0; i < p.length; i += 2) g[i ? "lineTo" : "moveTo"](p[i], p[i + 1]); g.closePath(); }
  function C(x, y, r, ry) { g.beginPath(); if (ry) g.ellipse(x, y, r, ry, 0, 0, 7); else g.arc(x, y, r, 0, 7); }
  function RR(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function fs(f, s, w) { if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = w || 1; g.lineJoin = "round"; g.lineCap = "round"; g.stroke(); } }
  function dash(c, w, d) { g.setLineDash(d || [3, 2.4]); fs(null, c, w); g.setLineDash([]); }
  function txt(s, x, y, z, c, al, o, mx) {
    s = DS.tr(s); g.font = "800 " + z + "px 'Hiragino Maru Gothic ProN','Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif"; g.textBaseline = "middle"; g.textAlign = al || "center";
    var lim = mx || (al === "left" ? 314 - x : al === "right" ? x - 6 : 2 * Math.min(x, 320 - x) - 6); if (o) { g.lineJoin = "round"; g.lineWidth = z / 3.6; g.strokeStyle = o; g.strokeText(s, x, y, lim); } g.fillStyle = c; g.fillText(s, x, y, lim); g.textAlign = "left";
  }
  function star(x, y, r, f, s, w, rot) { g.beginPath(); for (var i = 0; i < 10; i++) { var a = i * Math.PI / 5 - Math.PI / 2 + (rot || 0), q = i & 1 ? r * 0.5 : r; g[i ? "lineTo" : "moveTo"](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); fs(f, s, w); }
  function heart(x, y, r, f, s) { g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - r * 1.9, y - r * 0.3, x - r * 0.9, y - r * 1.35, x, y - r * 0.35); g.bezierCurveTo(x + r * 0.9, y - r * 1.35, x + r * 1.9, y - r * 0.3, x, y + r); fs(f, s, 0.9); }
  function onpu(x, y, r, c) { g.save(); g.translate(x, y); g.rotate(-0.35); C(0, 0, r, r * 0.74); fs(c, INK, 0.8); g.restore(); g.beginPath(); g.moveTo(x + r * 0.86, y - r * 0.3); g.lineTo(x + r * 0.86, y - r * 3.3); g.quadraticCurveTo(x + r * 1.2, y - r * 2.4, x + r * 2.1, y - r * 1.8); fs(null, INK, r * 0.3); }
  function piyo(x, y, s, wing, sad) {      // 主人公：紙を重ねた小鳥
    g.save(); g.translate(x, y); g.scale(s, s); P([-15, -2, -23, -7, -19, 0, -24, 3, -17, 5, -20, 9, -12, 6]); fs(PDK, INK, 1); P([-2, -13, -5, -21, 0, -16, 2, -23, 4, -15, 9, -19, 7, -12]); fs("#f58fb2", INK, 1); C(0, 0, 16, 14); fs(PINK, INK, 1.2);
    g.save(); C(0, 0, 15.4, 13.4); g.clip(); C(5, 9, 13, 8.5); fs("#fff6ec"); g.restore(); P([14, -3, 24, 1, 14, 5]); fs(GOLD, INK, 1); C(8, -4, 4, 4.6); fs("#fff", INK, 0.9); if (sad) { g.beginPath(); g.moveTo(5.5, -4); g.lineTo(10.5, -4); fs(null, INK, 1.4); } else { C(9.2, -3.6, 2); fs(INK); C(9.9, -4.5, 0.7); fs("#fff"); } C(9, 3.5, 2.6, 1.7); fs("#ff9f9f");
    g.save(); g.translate(-3, 1); g.rotate(wing ? -0.9 : 0.25); g.beginPath(); g.moveTo(4, 0); g.quadraticCurveTo(0, wing ? -13 : 11, -12, wing ? -9 : 7); g.quadraticCurveTo(-9, 0, 4, 0); fs(PDK, INK, 1); g.restore(); g.restore();
  }
  function path(t) { var s = cl(t, 0, 3.9999), i = Math.floor(s), u = s - i, a = PIN[i], b = PIN[i + 1], e = u * u * (3 - 2 * u); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * e + Math.sin(u * Math.PI) * (i & 1 ? 5 : -5)]; }
  function land(i, x, y, r, on) {      // 国の絵（丸い切り紙）
    var c = SKY[i], q, k, R = rng(50 + i * 7); C(x + 1.5, y + 2.4, r + 2); fs("rgba(61,44,62,.28)"); C(x, y, r + 2.4); fs("#fffaf0", INK, 0.9); g.save(); C(x, y, r); g.clip(); q = g.createLinearGradient(0, y - r, 0, y + r); q.addColorStop(0, c[0]); q.addColorStop(1, c[1]); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2);
    if (i === 0) { [[-12, 6], [2, -5], [14, 3]].forEach(function (p) { g.fillStyle = "#fff"; g.fillRect(x + p[0] - 3.5, y + p[1], 7, r * 2); g.fillStyle = "#cfdcec"; g.fillRect(x + p[0] + 1, y + p[1], 1.4, r * 2); g.fillStyle = c[3]; g.fillRect(x + p[0] - 5, y + p[1] - 3, 10, 3.4); }); [[-16, -12, 6], [10, -15, 7]].forEach(function (p) { C(x + p[0], y + p[1], p[2], p[2] * 0.6); fs("#fff"); C(x + p[0] + 6, y + p[1] + 1, p[2] * 0.8, p[2] * 0.5); fs("#fff"); }); for (k = -2; k < 3; k++) { C(x + k * 13, y + r, 11, 9); fs("#fff"); } }
    else if (i === 1) { C(x + 8, y - 4, 9); fs("#ffe08a"); for (k = -4; k < 5; k++) { var h = 10 + R() * 20, bx = x + k * 7 - 3; g.fillStyle = k & 1 ? "#5a3f97" : "#41307a"; g.fillRect(bx, y + r - h, 7.4, h); g.fillStyle = "#f7cf5a"; for (var j = 3; j < h - 2; j += 5) { if (R() < 0.7) g.fillRect(bx + 1.4, y + r - h + j, 1.6, 2); if (R() < 0.6) g.fillRect(bx + 4.4, y + r - h + j, 1.6, 2); } } }
    else if (i === 2) { for (k = -4; k < 5; k++) { P([x + k * 8 - 5, y - r, x + k * 8 + 5, y - r, x + k * 8, y - r + 9 + R() * 13]); fs("#2d8a8c"); P([x + k * 8 - 5, y + r, x + k * 8 + 5, y + r, x + k * 8, y + r - 8 - R() * 11]); fs("#1f6a70"); } [[-9, 9, 5], [10, 11, 7], [2, -10, 4]].forEach(function (p) { P([x + p[0], y + p[1] - p[2] * 1.6, x + p[0] + p[2] * 0.7, y + p[1], x + p[0], y + p[1] + p[2], x + p[0] - p[2] * 0.7, y + p[1]]); fs("#f49ad0", "#fff", 0.6); }); }
    else if (i === 3) { for (k = 0; k < 24; k++) { g.fillStyle = k % 5 ? "#dfe6ff" : "#ffe08a"; g.fillRect(x - r + R() * r * 2, y - r + R() * r * 1.6, 1, 1); } C(x + 7, y - 7, 8); fs("#e7c56b"); g.beginPath(); g.ellipse(x + 7, y - 7, 14, 3.6, -0.35, 0, 7); fs(null, "#fbeec2", 1.5); C(x - 4, y + r + 5, 26, 15); fs("#a9adb9"); C(x - 10, y + r - 6, 4, 1.6); fs("#7f8494"); C(x + 6, y + r - 4, 5, 2); fs("#7f8494"); }
    else { ["#e8527a", "#f2994a", "#f7d44c", "#6fcf74", "#57d3e6"].forEach(function (cc, n) { C(x, y + 16, r * 0.98 - n * 3.4); fs(null, cc, 3.6); }); for (k = -2; k < 3; k++) { C(x + k * 12, y + r + 1, 10, 8); fs(k & 1 ? "#ffd3e4" : "#fff"); } }
    g.restore(); if (on) { C(x, y, r + 2.4); fs(null, PINK, 2.2); }
  }
  function layer(kind) {      // 動かない紙の台
    var S = g.getTransform().a, k = kind + S; if (bg[k]) return bg[k]; var keep = g, c = document.createElement("canvas"); c.width = 320 * S; c.height = 240 * S; g = c.getContext("2d"); g.setTransform(S, 0, 0, S, 0, 0); g.fillStyle = PAPER; g.fillRect(0, 0, 320, 240); var r = rng(9), i, j;
    for (i = 0; i < 700; i++) { g.fillStyle = r() < 0.5 ? "rgba(150,110,60,.08)" : "rgba(255,255,255,.35)"; g.fillRect(r() * 320, r() * 240, 0.6 + r() * 2.2, 0.5); }
    if (kind === "map") {
      for (j = 0; j < 5; j++) { g.beginPath(); for (i = -14; i <= 414; i++) { var t = i / 100, p = path(t), x = t < 0 ? p[0] + t * 60 : t > 4 ? PIN[4][0] + (t - 4) * 60 : p[0], y = p[1]; g[i === -14 ? "moveTo" : "lineTo"](x, y - 8 + j * 4); } fs(null, "rgba(61,44,62,.55)", 0.7); }
      for (i = 0; i < 5; i++) land(i, PIN[i][0], PIN[i][1], 25);
      RR(6, 160, 308, 46, 7); fs("#fffdf4", "#c8b184", 1);
    } else { RR(4, 23, 312, 78, 6); fs("rgba(61,44,62,.25)"); RR(4, 105, 312, 42, 6); fs("#fffdf4", "#c8b184", 1); }
    bg[k] = c; g = keep; return c;
  }
  function staffLines(x, y, w, gap) { g.strokeStyle = "rgba(61,44,62,.6)"; g.lineWidth = 0.6; g.beginPath(); for (var i = 0; i < 5; i++) { g.moveTo(x, y + i * gap); g.lineTo(x + w, y + i * gap); } g.stroke(); txt("♪", x + 6, y + gap * 2, gap * 4.2, INK); }
  function staff(arr, x, y, w, gap, stg, hit) {      // 五線譜：高さ 0-7 を線と間に置く．hit なら さわると鳴る
    staffLines(x, y, w, gap); var n = arr.length, st = Math.min(16, (w - 32) / Math.max(1, n)); arr.forEach(function (v, i) { var nx = x + 24 + i * st, ny = y + gap * 4 + gap * 0.5 - v * gap * 0.62, on = playI === i && hit; onpu(nx, ny - (on ? 3 : 0), on ? 4.6 : 3.4, NC[v]); if (hit) DS.hit("note:" + i, nx - st / 2, y - 12, st, gap * 4 + 26); });
  }
  function btn(id, x, y, w, h, s, f, z, c) { RR(x + 1, y + 2, w, h, 7); fs("rgba(61,44,62,.3)"); RR(x, y, w, h, 7); fs(f || "#fff8e6", INK, 1); RR(x + 2.4, y + 2.4, w - 4.8, h - 4.8, 5); dash(c === "#fff" ? "rgba(255,255,255,.75)" : "rgba(61,44,62,.35)", 0.8); txt(s, x + w / 2, y + h / 2 + 0.5, z || 10, c || INK, "center", 0, w - 8); DS.hit(id, x, y, w, h); }

  // ---------- この先の関門：いまの地形（ゲームの RAM）＋台本の先読み ----------
  function ahead(n) {
    var out = [], c0 = V("cam") >> 3, gc = V("gcol"), rt = DS.V.rt, rb = DS.V.rb, mt = V("mt"), mb = V("mb"), i; if (!rt || !rb) return out; for (i = c0; i < gc && out.length < n; i++) out.push([rt[i & 63], rb[i & 63], 0]);
    var s = STG[V("stage")]; if (!s) return out; var p = V("gptr") - s.a, ty = V("gtype"), ct = V("gcnt"), k = V("gk"), c = V("gc"), gap = V("ggap"), w = V("gw"), sp = V("gsp"), h = V("gh"), q = DS.V.gq || [], used = 0, B = s.s, ez = V("easy") ? 2 : 0, R0 = (DS.V.tr || [1, 1])[0], R1 = (DS.V.tr || [1, 1])[1], done = V("gdone"), guard = 0;
    while (out.length < n && !done && guard++ < 400) {
      if (!ct) { ty = B[p]; if (!ty || p < 0 || ty > 4) break; if (ty === 1) { ct = B[p + 1]; p += 2; } else if (ty === 2) { ct = B[p + 1]; gap = B[p + 2] + ez; w = B[p + 3]; sp = B[p + 4]; k = 0; p += 6; } else if (ty === 3) { ct = B[p + 1]; gap = B[p + 2] + ez; k = 0; p += 4; } else p += 3; continue; }
      if (ty === 1) { out.push([mt, mb, 0]); ct--; continue; }
      if (ty === 2) {
        if (k < sp) out.push([mt, mb, 0]); else { if (k === sp) { if (used < 8) c += GDELTA[q[(h + used++) & 7] || 0]; c = clamp(c, gap, mt, mb); } out.push([c - (gap >> 1), c - (gap >> 1) + gap, 1]); }
        if (++k === sp + w) { k = 0; ct--; } continue;
      }
      if (!(k & 1)) { var lo = R0 & 1, c1 = R1 & 1; R0 >>= 1; R1 = R1 >> 1 | lo << 7; if (c1) R0 ^= 0xB4; c = clamp(c + [-1, 0, 0, 1][(R0 ^ R1) & 3], gap, mt, mb); }      // 本体の tun_rand と同じ計算
      out.push([c - (gap >> 1), c - (gap >> 1) + gap, 2]); k++; ct--;
    }
    while (out.length < n) out.push([mt, mb, 3]); return out;
  }
  function clamp(c, gap, mt, mb) { var lo = (gap >> 1) + mt + 1, hi = mb - 1 - (gap - (gap >> 1)); if (c < lo) c = lo; if (c > hi) c = hi; return c; }
  function drawAhead(x0, y0, W, H) {
    var st = V("stage"), c = SKY[st] || SKY[0], n = 100, u = W / n, a = ahead(n + 1), mt = V("mt"), mb = V("mb") || 27, off = (V("cam") & 7) / 8, ry = function (r) { return y0 + (r - mt) / (mb - mt) * H; }, i, q = g.createLinearGradient(0, y0, 0, y0 + H);
    g.save(); RR(x0, y0, W, H, 5); g.clip(); q.addColorStop(0, c[0]); q.addColorStop(1, c[1]); g.fillStyle = q; g.fillRect(x0, y0, W, H);
    var R = rng(st + 3); for (i = 0; i < 26; i++) { var sx = ((R() * W - V("cam") * 0.02) % W + W) % W; g.fillStyle = st === 0 ? "rgba(255,255,255,.7)" : "rgba(255,245,210,.6)"; if (st === 0) { if (i < 7) { C(x0 + sx, y0 + R() * H * 0.8, 9, 3.4); g.fill(); } } else g.fillRect(x0 + sx, y0 + R() * H, 1, 1); }
    for (i = 0; i < a.length;) {      // 同じ形の列はまとめて1枚の紙に
      var j = i; while (j < a.length && a[j][0] === a[i][0] && a[j][1] === a[i][1]) j++; var X = x0 + (i - off) * u, w = (j - i) * u + 0.3; if (a[i][0] > mt || a[i][1] < mb) {
        g.fillStyle = "rgba(40,25,50,.35)"; g.fillRect(X + 1.4, y0, w, ry(a[i][0]) - y0 + 1.4); g.fillRect(X + 1.4, ry(a[i][1]) + 1.4, w, H); g.fillStyle = c[2]; g.fillRect(X, y0 - 1, w, ry(a[i][0]) - y0 + 1); g.fillRect(X, ry(a[i][1]), w, y0 + H - ry(a[i][1])); g.fillStyle = c[3]; g.fillRect(X - 0.6, ry(a[i][0]) - 2, w + 1.2, 2.2); g.fillRect(X - 0.6, ry(a[i][1]), w + 1.2, 2.2); g.globalAlpha = 1; } i = j;
    }
    // 通り道の点線
    g.beginPath(); var first = true, tx, ty; for (i = 10; i < a.length; i++) if (a[i][2] !== 3 && (a[i][0] > mt || a[i][1] < mb)) { tx = x0 + (i - off + 0.5) * u; ty = ry((a[i][0] + a[i][1]) / 2); if (first) { g.moveTo(x0 + 11 * u, y0 + cl((V("py") + 8 - mt * 8) / ((mb - mt) * 8), 0, 1) * H); first = false; } g.lineTo(tx, ty); } g.setLineDash([2, 3]); fs(null, st === 0 || st === 1 ? "rgba(185,58,104,.9)" : "rgba(255,226,122,.95)", 1.5); g.setLineDash([]);
    // いるもの
    var o = DS.V.obj; if (o) for (i = 0; i < 12; i++) { var t = o[i]; if (!t || t === 4 || t > 8 && t !== 11) continue; var ox = (((o[12 + i] | o[24 + i] << 8) - V("cam")) << 16 >> 16) / 8; if (ox < 0 || ox > n) continue; var px = x0 + (ox + 0.8) * u, y = y0 + cl((o[36 + i] + 8 - mt * 8) / ((mb - mt) * 8), 0.03, 0.97) * H; if (t === 1) onpu(px, y + 2, 2.6, "#ffd34d"); else if (t === 2) star(px, y, 4.5, "#ffd34d", INK, 0.7); else if (t === 3) heart(px, y, 3.6, RED, "#fff"); else if (t === 11) { C(px, y, 5, 9); fs(null, "#ffd34d", 2); } else { C(px, y, 4, 3.4); fs("#6a3fa8", "#fff", 0.8); } }
    if (V("wind")) { for (i = 0; i < 3; i++) { var wy = y0 + H - ((now() / 14 + i * 23) % H); txt("↑", x0 + 24 + i * 34, wy, 10, "rgba(255,255,255,.8)"); } }
    g.fillStyle = "rgba(30,18,40,.2)"; g.fillRect(x0 + 32 * u, y0, W, H); g.fillStyle = "rgba(255,255,255,.9)"; g.fillRect(x0 + 32 * u - 0.5, y0, 1, H);
    piyo(x0 + 10.2 * u, y0 + cl((V("py") + 8 - mt * 8) / ((mb - mt) * 8), 0, 1) * H, 0.36, now() - flapT < 120, V("mode") === 3); g.restore(); RR(x0, y0, W, H, 5); fs(null, INK, 1.1);
    RR(x0 + 32 * u + 3, y0 + 3, 40, 10, 4); fs("rgba(255,250,235,.92)"); txt("この先", x0 + 32 * u + 23, y0 + 8.3, 7.5, PDK);
  }
  function drawBoss(x0, y0, W, H) {
    var by = V("by") - 64 + 40, py = V("py") + 8, hp = V("bhp"), mx = [0, 6, 8][V("bid")] || 8, i, near = Math.abs(by - py) < 34, ready = V("gauge") >= 4, yy = function (v) { return y0 + cl((v - 24) / 190, 0.06, 0.94) * H; }; g.save(); RR(x0, y0, W, H, 5); g.clip(); var q = g.createLinearGradient(0, y0, 0, y0 + H); q.addColorStop(0, "#2a1440"); q.addColorStop(1, "#5b2464"); g.fillStyle = q; g.fillRect(x0, y0, W, H);
    if (near) { g.fillStyle = "rgba(255,214,90," + (0.3 + 0.15 * Math.sin(now() / 90)) + ")"; g.fillRect(x0, yy(by) - 13, W, 26); } var rush = V("boss") === 2 && V("br") & 1 && V("bt") > 60 && V("bt") < 192, bx = x0 + 60 + cl((V("bx") - 72) / 84, -0.1, 1) * (W - 130); if (rush) { g.fillStyle = "rgba(255,70,70," + (0.28 + 0.18 * Math.sin(now() / 60)) + ")"; g.fillRect(x0, yy(by) - 19, W, 38); } var gy = yy(by); if (V("bid") === 1) { [-1, 1].forEach(function (d) { P([bx + d * 9, gy - 6, bx + d * 28, gy - 15, bx + d * 27, gy, bx + d * 20, gy - 1, bx + d * 18, gy + 7, bx + d * 11, gy + 5]); fs("#9a2fc4", INK, 1); P([bx + d * 5, gy - 10, bx + d * 10, gy - 20, bx + d * 13, gy - 6]); fs("#f7a0e0", INK, 1); }); C(bx, gy, 15, 14); fs("#f06fe0", INK, 1.2); [-1, 1].forEach(function (d) { C(bx + d * 5.5, gy - 2, 4); fs("#fff", INK, 0.8); C(bx + d * 4.5, gy - 1.6, 1.8); fs(INK); g.beginPath(); g.moveTo(bx + d * 10, gy - 9); g.lineTo(bx + d * 2, gy - 6); fs(null, INK, 1.6); }); g.beginPath(); g.moveTo(bx - 4, gy + 7); g.lineTo(bx + 4, gy + 7); fs(null, INK, 1.4); }
    else { star(bx, gy, 21, "#e8733a", "#fff", 1.2, now() / 900); star(bx, gy, 15, INK, 0, 0, now() / 900); C(bx, gy, 9); fs("#fff", INK, 1); C(bx, gy, 5.5); fs("#f06fa8"); C(bx, gy, 2.6); fs(INK); } piyo(x0 + 60, yy(py), 0.62, now() - flapT < 120); g.beginPath(); g.moveTo(x0 + 82, yy(py)); g.lineTo(bx - 24, yy(py)); g.setLineDash([3, 3]); fs(null, near && ready ? "#ffe27a" : "rgba(255,255,255,.35)", 1.6); g.setLineDash([]); g.restore(); RR(x0, y0, W, H, 5); fs(null, INK, 1.1);
    for (i = 0; i < mx; i++) heart(x0 + W - 12 - i * 11, y0 + 9, 4, i < hp ? "#ff6f8d" : "rgba(255,255,255,.18)", "#fff"); txt(rush ? "つっこんでくる！ 高さをずらして" : near ? ready ? "いまだ！ ★をさわる" : "★をためよう" : "同じ高さに合わせて", x0 + 92, y0 + 9, 9.5, rush ? "#ffb3a8" : near && ready ? "#ffe27a" : "#fff", "left", "#2a1440", 142);
  }

  // ---------- 遊んでいるとき ----------
  function drawPlay() {
    var t = now(), st = V("stage"), i, S = STG[st] || STG[0]; g.drawImage(layer("play"), 0, 0, 320, 240); txt((st + 1) + "　" + DS.tr(NAME[st] || ""), 6, 11.5, 10, INK, "left", 0, 92);
    var pr = V("boss") ? 1 : cl((V("cam") >> 3) / S.n, 0, 1); g.beginPath(); g.moveTo(104, 12); g.lineTo(206, 12); fs(null, "#cdb98f", 3.4); g.beginPath(); g.moveTo(104, 12); g.lineTo(104 + 102 * pr, 12); fs(null, PINK, 3.4); star(210, 11, 7, GOLD, INK, 0.9); piyo(104 + 102 * pr, 9, 0.34, t % 400 < 200);
    for (i = 0; i < 5; i++) heart(229 + i * 13, 11.5, 5, i < V("hp") ? RED : "rgba(61,44,62,.14)", i < V("hp") ? INK : "rgba(61,44,62,.3)"); btn("pause", 295, 2, 21, 18, V("mode") === 4 ? "▶" : "Ⅱ", "#fff8e6", 9);
    if (V("boss") >= 2) drawBoss(4, 22, 312, 78); else drawAhead(4, 22, 312, 78);
    // 五線譜
    staff(tune.slice(-18), 10, 117, 300, 5, st, false); if (!tune.length) txt("取ったおんぷが，高さのとおりにならびます", 172, 127, 9, "#9a855c"); else if (V("combo") > 1) { RR(260, 107, 52, 12, 5); fs("#fff3cf", GDK, 0.8); txt(V("combo") + "れんぞく", 286, 113.4, 7.5, GDK); }
    // 羽ばたきと星
    var f = cl(1 - (t - flapT) / 180, 0, 1), d = cl(1 - (t - dashT) / 220, 0, 1), rd = V("gauge") >= 4, y = 152 + f * 2.5; RR(6, 155, 208, 82, 14); fs("rgba(61,44,62,.32)"); RR(4, y, 208, 80, 14); var q = g.createLinearGradient(0, y, 0, y + 80); q.addColorStop(0, f ? "#ffb3cc" : "#f790b3"); q.addColorStop(1, PINK); fs(q, INK, 1.3); RR(8, y + 4, 200, 72, 11); dash("rgba(255,255,255,.8)", 1.1, [4, 3]);
C(58, y + 41, 33); fs("rgba(255,255,255,.35)"); piyo(56, y + 45 - f * 7, 1.75, f > 0.05 || t % 900 < 160); txt("はばたく", 149, y + 33, 19, "#fff", "center", PDK, 118); txt("ここならどこでも", 149, y + 54, 8.5, "#fff", "center", PDK, 118);
    y = 152 + d * 2.5; RR(220, 155, 96, 82, 14); fs("rgba(61,44,62,.32)"); RR(218, y, 98, 80, 14); q = g.createLinearGradient(0, y, 0, y + 80); q.addColorStop(0, rd ? "#ffe79a" : "#e9dfc6"); q.addColorStop(1, rd ? GOLD : "#cfc0a0"); fs(q, INK, 1.3); RR(222, y + 4, 90, 72, 11); dash("rgba(255,255,255,.85)", 1.1, [4, 3]); star(267, y + 25, 18 + (rd ? Math.sin(t / 140) * 1.6 : 0), rd ? "#fff" : "#f3ead2", INK, 1.2, d * 1.2); txt(rd ? "ダッシュ" : "ためよう", 267, y + 51, 11, rd ? "#7a4a05" : "#8a7650", "center", 0, 80);
    for (i = 0; i < 8; i++) { C(236 + i * 9, y + 67, 3.5); fs(i < V("gauge") ? i < 4 ? "#fff" : "#ff8fb3" : "rgba(61,44,62,.18)", INK, 0.7); }
    ring = ring.filter(function (e) { return t - e.t < 350; }); ring.forEach(function (e) { var k = (t - e.t) / 350; g.globalAlpha = 1 - k; C(e.x, e.y, 6 + k * 26); fs(null, e.c, 3 * (1 - k)); g.globalAlpha = 1; });
    if (t - ngT < 500) txt("★が4つたまったら", 267, 146, 8, RED, "center", PAPER, 96);
    var m = V("mode"); if (m === 0 || m === 2 || m === 4) { RR(62, 112, 196, 30, 9); fs("rgba(61,44,62,.92)", "#fff8e6", 1.2); txt(m === 0 ? "さわると羽ばたくよ．よーい…" : m === 2 ? "おんぷの星を見つけた！" : "おやすみ中．どこかをさわると再開", 160, 127.5, 11, "#fff8e6", "center", 0, 186); }
  }
  // ---------- 地図 ----------
  function drawMap(kind) {
    var t = now(), i, st = V("stage"), at = kind === 0 ? sel : st; g.drawImage(layer("map"), 0, 0, 320, 240); txt("おんぷの地図", 9, 13, 13, INK, "left"); if (kind === 0) { btn("lang", 262, 4, 52, 18, V("lang") ? "日本語" : "English", "#e9f3ef", 8.5); btn("easy", 194, 4, 63, 18, V("easy") ? "やさしい" : "ふつう", V("easy") ? "#ffd3e4" : "#fff8e6", 9.5); } else txt("得点 " + score(), 312, 13, 10, GDK, "right");
    for (i = 0; i < 5; i++) {
      var p = PIN[i], open = i <= reach; if (i === at) { C(p[0], p[1], 29 + Math.sin(t / 200)); fs(null, PINK, 2.6); } if (!open) { C(p[0], p[1], 25); fs("rgba(247,238,214,.62)"); txt("？", p[0], p[1], 20, "rgba(61,44,62,.55)"); }
      if (stars >> i & 1) star(p[0] + 19, p[1] - 19, 9, GOLD, INK, 1, Math.sin(t / 500 + i) * 0.2); RR(p[0] - 31, p[1] + 25, 62, 11, 4); fs(i === at ? PDK : "#fff8e6", INK, 0.7); txt(open ? NAME[i] : "まだ見ぬ国", p[0], p[1] + 30.8, 7.5, i === at ? "#fff" : INK, "center", 0, 58); if (kind === 0) DS.hit("land:" + i, p[0] - 30, p[1] - 28, 60, 64);
    }
    var pb = path(kind === 5 ? 4 : at); piyo(PIN[at][0] - 2, PIN[at][1] - 30 + Math.abs(Math.sin(t / 260)) * -3 - (t - hop < 300 ? 5 : 0), 0.62, t % 500 < 250, kind === 4);
    var y = 160;
    if (kind === 1 || kind === 5) { var L = STORY[kind === 5 ? 5 : V("pic")] || STORY[1]; for (i = 0; i < 3; i++) txt(L[i], 18, y + 10 + i * 13, 10.5, INK, "left"); btn("next", 100, 212, 120, 24, "つぎへ", PINK, 12, "#fff"); return; }
    if (kind === 4) { txt("おっとっと．", 18, y + 13, 12, PDK, "left"); txt("同じ国を，もういちど飛べます．" + (V("easy") ? "" : ""), 18, y + 31, 10, INK, "left"); btn("retry", 12, 210, 190, 27, "もういちど飛ぶ", PINK, 13, "#fff"); btn("tomap", 210, 210, 98, 27, "地図へ", "#fff8e6", 11); return; }
    var B = book[sel]; if (B.length) { staff(B.slice(0, 18), 12, y + 13, 296, 5.2, sel, true); } else { staffLines(12, y + 13, 296, 5.2); txt(sel <= reach ? "この国で取ったおんぷが，あなたの曲になります" : "前の国の星を見つけると行けます", 172, y + 24, 9.5, "#7d6840", "center", PAPER, 262); }
    if (B.length) btn("play", 12, 211, 74, 25, playI >= 0 ? "■ とめる" : "♪ 聴く", "#e9f3ef", 10.5); btn("go", B.length ? 94 : 60, 211, B.length ? 214 : 200, 25, sel <= reach ? "この国から飛ぶ" : "まだ行けません", sel <= reach ? PINK : "#cfc0a0", 13, "#fff");
  }
  function draw(q) {
    g = q; T++; var t = now(); if (playI >= 0 && t - playT > 210) { playT = t; playI++; var b = book[sel].slice(0, 18); if (playI >= b.length || scene !== 0) playI = -1; else note(sel, b[playI]); }
    if (!ok()) { g.fillStyle = PAPER; g.fillRect(0, 0, 320, 240); txt("ゲームにつないでいます", 160, 120, 12, INK); return; }
    var s = V("st"); if (s === 2) drawPlay(); else drawMap(s === 3 ? 1 : s);
  }
  function update(v, first) {
    if (!ok()) return; var s = V("st"), q; if (first) cnt = {}; if (!asked && s === 0) { asked = true; if (dev !== "ja" !== !!V("lang")) DS.writes([[AT.tk_lang, dev === "ja" ? 1 : 2]]); } DS.lang = V("lang") ? "en" : "ja";
    if (s !== scene || first) { if (s === 2 && scene !== 2) { tune = []; lastN = V("nseq"); } if (s === 0) sel = cl(V("stage"), 0, reach); if (s !== scene) playI = -1; scene = s; }
    if (s === 2) {
      q = V("nseq"); var n = (q - lastN) & 255; if (q < lastN && q === 0 || n > 60) { tune = []; n = 0; } for (var i = Math.min(n, 8); i > 0; i--) tune.push((v.ring || [])[(q - i) & 7] || 0); if (tune.length > 64) tune.shift(); lastN = q;
      if (V("mode") === 2 && !(stars >> V("stage") & 1 && book[V("stage")] === tune)) { var st = V("stage"); if (tune.length) book[st] = tune; stars |= 1 << st; reach = Math.max(reach, Math.min(4, st + 1)); DS.save("fb3_book", { b: book.map(function (x) { return x.slice(0, 32); }), r: reach, s: stars }); }
      if (V("stage") > reach) { reach = V("stage"); DS.save("fb3_book", { b: book, r: reach, s: stars }); }
    }
  }
  function flap(x, y) { flapT = now(); ring.push({ x: x, y: y, t: flapT, c: "#fff" }); bump("tk_flap"); }
  function tap(id, x, y) {
    if (!ok()) return; var s = V("st"), a = String(id || "").split(":"), n = +a[1];
    if (s === 2) { if (V("mode") === 4) { bump("tk_start"); return; } if (id === "pause") { bump("tk_start"); return; } if (V("mode") !== 1) return; if (x > 215 && y > 148) { if (V("gauge") >= 4) { dashT = now(); ring.push({ x: x, y: y, t: dashT, c: GOLD }); DS.buzz(15); } else ngT = now(); bump("tk_dash"); } else flap(x, y); return; }
    if (id === "next") bump("tk_start"); else if (id === "retry") bump("tk_flap"); else if (id === "tomap") bump("tk_start"); else if (id === "lang") DS.writes([[AT.tk_lang, V("lang") ? 1 : 2]]); else if (id === "easy") DS.writes([[AT.tk_easy, V("easy") ? 1 : 2]]);
    else if (a[0] === "land") { sel = n; hop = now(); playI = -1; } else if (id === "go") { if (sel <= reach) DS.writes([[AT.tk_go, sel + 1]]); } else if (id === "play") { if (playI >= 0) playI = -1; else { playI = 0; playT = now(); note(sel, book[sel][0]); } }
    else if (a[0] === "note") { playI = n; playT = now() + 1e7; note(sel, book[sel][n]); setTimeout(function () { if (playT > now() + 1e6) playI = -1; }, 220); }
  }
  dev = DS.q.get("lang") || (window.emulink && emulink.lang ? emulink.lang() : "") || "ja";
  DS.start({ w: 320, h: 240, init: function () { var s = DS.load("fb3_book", null); if (s) { book = s.b || book; reach = s.r || 0; stars = s.s || 0; } }, update: function (v, f) { update(v, f); }, draw: draw, tap: tap });
  DS.dbg = function () { return { scene: scene, tune: tune, book: book, reach: reach, stars: stars, sel: sel, lang: DS.lang, ahead: ahead(100) }; };
})();
