/* カエルの為に鐘は鳴る（ゲームボーイ）：つながった全体図，宝箱，いまの強さで勝てるかの見込み，たから帳，ハートのビン */
(function () {
  "use strict";
  var K = KR, INK = "#24401c", SUB = "#7c8a5c", RED = "#c03428", GRN = "#2f8a3c", TAB = ["ちず", "たたかい", "たから", "ようす"], NF = Object.keys(K.foe).map(Number);
  var TINT = [["fffdf0", "e8c070", "a0502c", "2c1410"], ["f4fff0", "a8dc80", "3c8c44", "102818"], ["f4f8ff", "a0c4f0", "4468b8", "141c44"], ["fff4fa", "f0a8c8", "a84480", "30102c"], ["fffce0", "f4d860", "b87c20", "38240c"]];
  var S = { tab: 0, view: -1, z: DS.load("z", 0), sel: null, ok: false, note: "", nt: 0, hide: false, page: 0, mark: DS.load("mark", true), pan: 0 }, PIC = DS.load("pic", {}), JAR = DS.load("jar", 0), IMG = {}, tm = 0;
  function B(a, i) { return a && a.length > i ? a[i] : 0; }
  function st(a) { return B(DS.V.st, a - 0xCBC3); }
  function flag(n) { return B(DS.V.fl, n >> 3) >> (n & 7) & 1; }
  function opened(n) { return B(DS.V.fl, 32 + (n >> 3)) >> (n & 7) & 1; }
  function area() { return st(0xCBC6); }
  function form() { return st(0xCBCE); }      // 0 王子，1 カエル，2 ヘビ
  function item(v) { return K.item[v] || "？"; }
  function note(s) { S.note = s; S.nt = DS.tick; }
  // ---- 戦いの計算（$05:4909〜 を読んで，本物の戦いと照らした） ----
  function me() {
    var f = form(), w = B(DS.V.it, 3), a = B(DS.V.it, 0); return { p: f === 1 ? 1 : st(0xCBC9) + (f === 0 && w >= 0x18 && w <= 0x1B ? [2, 4, 6, 9][w - 0x18] : 0), sp: f ? 1 : st(0xCBCA), ar: a < 4 ? a + 1 : 0, hp: st(0xCBCC), mx: st(0xCBCD), f: f };
  }
  function foe(t, hp) { var e = K.foe[t], f = form(), pw = e[0]; if (f === 2 && (t === 0x62 || t === 0x63) || f === 1 && t === 0x64) pw *= 2; return { pw: pw, sp: e[1], df: e[2], fst: Math.min(1, (e[3] + 1) / 99), hp: hp === undefined ? e[4] : hp, mx: e[4] }; }
  function fight(m, e, mine, left) {      // mine＝先になぐる → {w: 勝つか, l: 残り}
    var a = Math.max(0, m.p - e.df), b = Math.max(0, e.pw - m.ar), l = m.hp, h = e.hp; if (left === undefined && a >= h && m.f !== 2) return { w: true, l: l, one: true }; if (!a && !b) return { w: false, l: l, draw: true };
    for (var k = 0; k < 500; k++) { var n = left || (mine ? a ? m.sp : 1 : b ? e.sp : 1); left = 0; while (n-- > 0) { if (mine) h -= a; else l -= b; if (h <= 0) return { w: true, l: l }; if (l <= 0) return { w: false, l: 0, h: h }; } mine = !mine; } return { w: false, l: l, draw: true };
  }
  function judge(m, e) {
    var x = fight(m, e, true), y = fight(m, e, false); if (x.one) return { t: "いちげき！", c: "#d89010", l: m.hp, s: 3 }; if (x.w && (y.w || e.fst >= 1)) return { t: "かてる", c: GRN, l: y.w ? Math.min(x.l, y.l) : x.l, s: 2 }; if (x.draw || Math.max(0, m.p - e.df) === 0) return { t: "きかない", c: "#70509c", l: 0, s: 0 };
    if (x.w || y.w) return { t: "先になぐれば かてる", c: "#d07818", l: 0, s: 1, p: Math.round((x.w ? e.fst : 1 - e.fst) * 100) }; return { t: "まける", c: RED, l: 0, s: 0 };
  }
  // あとどれだけ強くなれば，どちらが先でも勝てるか
  function need(m, e) { var o = []; [["p", "ちから"], ["sp", "スピード"], ["hp", "ハート"]].forEach(function (q) { for (var n = 1; n <= 24; n++) { var z = Object.assign({}, m); z[q[0]] += q[0] === "hp" ? n * 4 : n; var x = fight(z, e, true), y = fight(z, e, false); if (x.w && y.w) { o.push([q[1], n]); return; } } }); return o; }

  // ---- 部品 ----
  function T(s, x, y, z, c, a, max, bold) { DK.fitx(String(s), x, y, z, c || INK, a || "left", max || 300, bold); }
  function page(x, y, w, h) { DK.card(x, y, w, h, { c: "#fffdf0", c2: "#f2ecc8", line: "#4c7a34", r: 6, lw: 1.4 }); }
  function head(s, r) { DK.card(4, 3, 312, 19, { c: "#4c8a3c", c2: "#2c5c2c", line: "#f0d878", r: 6 }); T(s, 13, 6.5, 11, "#fff8d8", "left", r ? 190 : 290, true); if (r) T(r, 307, 7, 10, "#ffe88c", "right", 112); }
  function btn(id, x, y, w, h, s, o) { DK.btn(id, x, y, w, h, s, false, Object.assign({ c: "#58984a", c2: "#336a30", ink: "#fffce0", line: "#1c3c18", z: 10 }, o)); }
  function heart(x, y, z, q) {      // q＝0〜4
    var g = DS.g; function p() { g.beginPath(); g.moveTo(x, y + z * 0.9); g.bezierCurveTo(x - z * 1.1, y + z * 0.2, x - z * 0.62, y - z * 0.55, x, y); g.bezierCurveTo(x + z * 0.62, y - z * 0.55, x + z * 1.1, y + z * 0.2, x, y + z * 0.9); g.closePath(); }
    p(); g.fillStyle = "#e8d8c0"; g.fill(); if (q > 0) { g.save(); p(); g.clip(); g.fillStyle = "#e83848"; g.fillRect(x - z, y - z, z * 2 * q / 4, z * 2.2); g.fillStyle = "#ffffff70"; g.beginPath(); g.arc(x - z * 0.36, y + 0.06 * z, z * 0.15, 0, 7); g.fill(); g.restore(); } p(); g.lineWidth = 0.9; g.strokeStyle = "#5c1420"; g.stroke();
  }
  function hearts(x, y, v, m, z, n) { n = n || 10; var c = Math.ceil(m / 4); for (var i = 0; i < c; i++) heart(x + i % n * z * 1.75, y + (i / n | 0) * z * 1.75, z, Math.max(0, Math.min(4, v - i * 4))); }
  function pic(t, cx, cy, s) { var p = PIC[t], im; if (p) { im = IMG[t]; if (!im) { im = IMG[t] = new Image(); im.src = p; } if (im.width) { var g = DS.g; g.imageSmoothingEnabled = false; g.drawImage(im, cx - im.width * s / 2, cy - im.height * s / 2, im.width * s, im.height * s); return true; } } T("？", cx, cy - 6 * s, 12 * s, "#b8b890", "center"); return false; }
  function mapImg(a) { var k = "a" + a; if (!DS.img[k]) { DS.img[k] = new Image(); DS.img[k].src = "assets/" + k + ".png"; } return DS.img[k]; }
  function icon(g, x, y, s, v) {
    g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#1c1408"; DK.rr(g, -7.5, -6.5, 15, 13, 2.4); g.fill(); var c = v === 0x1C ? ["#e04058", "#ff98a8"] : v === 0x1D ? ["#d89018", "#ffd860"] : v === 0x1E ? ["#3878c8", "#90c8ff"] : v === 0xFF ? ["#888", "#bbb"] : ["#a86428", "#e0a050"]; g.fillStyle = c[0]; DK.rr(g, -6.5, -5.5, 13, 11, 1.8); g.fill(); g.fillStyle = c[1]; g.fillRect(-6, -5, 12, 3.4); g.fillStyle = "#fff2b0"; g.fillRect(-6.5, -1.4, 13, 1.2);
    if (v === 0x1C) heart(0, -0.5, 4, 4); else if (v === 0x1D) DK.star(0, 1.4, 4, "#fff8c0"); else if (v === 0x1E) { g.fillStyle = "#e8f6ff"; g.beginPath(); g.moveTo(-4, 1.5); g.lineTo(1, -2); g.lineTo(0, 0.6); g.lineTo(4, 0.6); g.lineTo(-1, 4.4); g.lineTo(0, 1.5); g.closePath(); g.fill(); } else { g.fillStyle = "#fff2b0"; g.fillRect(-1.6, -2.4, 3.2, 4.4); } g.restore();
  }

  // ---- ちず ----
  function drawMap(g) {
    var here = S.view < 0 || S.view === area(), a = here ? area() : S.view, A = K.area[a], im = mapImg(a), VX = 5, VY = 24, VW = 310, VH = 188, W = A[1] * 160, H = A[2] * 128, X = st(0xCBC7), Y = st(0xCBC8), px = X * 160 + st(0xCBC3), py = Y * 128 + st(0xCBC4), z = here ? S.z : 2;
    var u = {}, U = A[4].filter(function (q) { if (q[4] === 255 || u[q[5]]) return false; return (u[q[5]] = 1); }), left = U.filter(function (q) { return !opened(q[5]); }).length, all = U.length; head(A[0], all ? left ? "たからばこ あと " + left : "たからばこ コンプリート" : "");
    DK.well(VX - 1, VY - 1, VW + 2, VH + 2, "#101814", 5); g.save(); DK.rr(g, VX, VY, VW, VH, 4); g.clip(); var fit = Math.min(VW / W, VH / H), s = z === 0 ? 1 : z === 1 ? Math.max(fit, 0.45) : fit, ox, oy;
    ox = W * s <= VW ? VX + (VW - W * s) / 2 : Math.min(VX, Math.max(VX + VW - W * s, VX + VW / 2 - px * s)); oy = H * s <= VH ? VY + (VH - H * s) / 2 : Math.min(VY, Math.max(VY + VH - H * s, VY + VH / 2 - py * s)); if (z === 0) { ox = Math.round(ox); oy = Math.round(oy); }
    if (im.width) { g.imageSmoothingEnabled = s < 1; g.imageSmoothingQuality = "high"; var sx = Math.max(0, (VX - ox) / s), sy = Math.max(0, (VY - oy) / s), sw = Math.min(W - sx, VW / s + 2), sh = Math.min(H - sy, VH / s + 2); g.drawImage(im, sx, sy, sw, sh, ox + sx * s, oy + sy * s, sw * s, sh * s); alts(a).forEach(function (q) { var x = ox + q[1] * 160 * s, y = oy + q[2] * 128 * s; if (x > 320 || y > 220 || x + 160 * s < 0 || y + 128 * s < 0 || !DS.img.alt.width) return; g.drawImage(DS.img.alt, q[4] % 8 * 160, (q[4] >> 3) * 128, 160, 128, x, y, 160 * s, 128 * s); }); g.imageSmoothingEnabled = false; }
    if (S.mark) {
      var lab = []; if (a === 0 && z) K.sign.forEach(function (q) { var x = ox + (q[0] * 160 + 80) * s, y = oy + (q[1] * 128 + 64) * s, t = DS.tr(q[2]), w = Math.min(64, DS.sysW(t, 7.5) + 5); if (x < VX - 10 || x > VX + VW + 10 || y < VY || y > VY + VH) return; x = Math.max(VX + w / 2 + 1, Math.min(VX + VW - w / 2 - 1, x)); if (lab.some(function (l) { return Math.abs(l[0] - x) < (l[2] + w) / 2 && Math.abs(l[1] - y) < 10; })) return; lab.push([x, y, w]); DK.rr(g, x - w / 2, y - 5, w, 10, 3); g.fillStyle = "rgba(255,252,232,.88)"; g.fill(); g.lineWidth = 0.6; g.strokeStyle = "#4c7a34"; g.stroke(); T(t, x, y - 4, 7.5, INK, "center", w - 3, true); });
      A[4].forEach(function (q, k) { if (opened(q[5]) || q[4] === 255 && z) return; var x = ox + (q[0] * 160 + q[2]) * s, y = oy + (q[1] * 128 + q[3]) * s; if (x < 0 || y < 14 || x > 324 || y > 222) return; icon(g, x, y, Math.max(0.42, Math.min(1, s * 1.1)), q[4]); DS.hit("box:" + k, x - 9, y - 9, 18, 18); });
    }
    if (here && (z || !A[3] || 1)) { var x = ox + px * s, y = oy + py * s, r = 6 + 3 * DK.pulse(14), R = z === 0 ? 12 + r / 5 : r; if (z === 0 && PIC["me" + form()]) pic("me" + form(), x, y, 1); g.lineWidth = 2.6; g.strokeStyle = "#fff"; g.beginPath(); g.arc(x, y, R, 0, 7); g.stroke(); g.lineWidth = 1.4; g.strokeStyle = "#e02040"; g.beginPath(); g.arc(x, y, R, 0, 7); g.stroke(); if (z) { g.fillStyle = "#e02040"; g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill(); } }
    g.restore(); var q = S.sel; if (q && q.a === a) { DK.card(60, 27, 180, 20, { c: "#fffdf0", c2: "#f2ecc8", line: "#4c7a34", r: 6 }); icon(g, 74, 37, 1, q.q[4]); T(item(q.q[4]), 88, 31, 11, INK, "left", 146, true); }
    if (here) btn("zoom", 262, 27, 50, 17, ["ひろく", "ぜんたい", "ちかく"][z]); else btn("here", 252, 27, 60, 17, "いまの場所", { c: "#d05840", c2: "#98301c" }); btn("mark", 262, 47, 50, 17, S.mark ? "しるし けす" : "しるし だす", { z: 9 });
  }
  function alts(a) {      // 話が進んで変わった部屋（印は $CBFD から）．つながりの途中で切れたら，そこまで
    var o = {}, L = K.alt.filter(function (q) { return q[0] === a; }), stop = {}; L.forEach(function (q) { var k = q[1] + "," + q[2]; if (stop[k]) return; if (flag(q[3])) o[k] = q; else stop[k] = 1; }); return Object.keys(o).map(function (k) { return o[k]; });
  }
  // ---- たたかい ----
  function here() { var a = DS.V.ob, o = {}; for (var i = 0; i < 10; i++) { var t = B(a, i * 8); if (K.foe[t] && B(a, i * 8 + 7) === 255 && B(a, i * 8 + 1) < 200) (o[t] = o[t] || []).push([B(a, i * 8 + 1), B(a, i * 8 + 2), B(a, i * 8 + 4)]); } return o; }
  function drawFoes(g) {
    if (S.fight) return drawFight(g); var o = here(), L = Object.keys(o).map(Number), m = me(), book = S.page > 0, P = 4;
    if (book || !L.length) return drawBook(g, m); head("この部屋の テキ", L.length > 3 ? "" : ["おうじ", "カエル", "ヘビ"][m.f]); if (L.length <= 2) { L.forEach(function (t, k) { big(g, t, 4, 25 + k * 80, m, o[t].length); }); strip(g, m, 187); if (L.length === 1) tips(g, m, foe(L[0])); } else { L.slice(0, P).forEach(function (t, k) { card(g, t, 4, 25 + k * 47, m, o[t].length); }); if (L.length < P) strip(g, m, 25 + L.length * 47); } btn("book", 266, L.length > 3 ? 4 : 190, 46, 17, "ずかん", { z: 10 });
  }
  function strip(g, m, y) { page(4, y, 312, 24); T("いまの つよさ", 12, y + 7, 9, SUB); T("ちから " + m.p, 78, y + 6, 11, INK, "left", 60, true); T("スピード " + m.sp, 140, y + 6, 11, INK, "left", 70, true); T("まもり " + m.ar, 214, y + 6, 11, INK, "left", 60, true); }
  function big(g, t, x, y, m, n) {
    var e = foe(t), j = judge(m, e), a = Math.max(0, m.p - e.df), b = Math.max(0, e.pw - m.ar), f = [fight(m, e, true), fight(m, e, false)]; page(x, y, 312, 77); DK.well(x + 6, y + 6, 64, 64, "#dfe8b8", 6); pic(t, x + 38, y + 38, 3); if (n > 1) T("×" + n, x + 67, y + 56, 11, INK, "right", 26, true); DK.rr(g, x + 78, y + 7, 112, 20, 10); g.fillStyle = j.c; g.fill(); T(j.t, x + 134, y + 10.5, 13, "#fff", "center", 104, true);
    T("たいりょく", x + 200, y + 12, 9, SUB); T(e.hp, x + 262, y + 8, 14, INK, "right", 40, true); if (j.p) T(j.p + "%", x + 304, y + 9, 13, "#d07818", "right", 36, true); T("あたえる", x + 200, y + 31, 9, SUB); T(a + " ×" + (a ? m.sp : 1), x + 306, y + 28, 13, a ? GRN : RED, "right", 60, true); T("くらう", x + 200, y + 49, 9, SUB); T(b + " ×" + (b ? e.sp : 1), x + 306, y + 46, 13, b ? RED : GRN, "right", 60, true);
    if (j.s === 3) { T("さわるだけで たおせる", x + 78, y + 38, 11, INK, "left", 118); return; } if (j.s >= 1 && !j.p) { T("たたかった あとの ハート", x + 78, y + 32, 9, SUB, "left", 118); hearts(x + 84, y + 47, j.l, m.mx, 5.4, 12); return; }
    if (j.p) { T("先に なぐれる 見こみは", x + 78, y + 32, 9, SUB, "left", 118); T("オレンジの ％", x + 78, y + 45, 10.5, "#d07818", "left", 118, true); return; } var z = need(m, e); if (!z.length) { T("いまは さけよう", x + 78, y + 38, 11, INK); return; } T("こうなれば かてる", x + 78, y + 31, 9, SUB); z.slice(0, 3).forEach(function (q, k) { T(DS.tr(q[0]) + " +" + q[1], x + 78 + (k % 2) * 62, y + 43 + (k >> 1) * 14, 10.5, INK, "left", 58, true); });
  }
  function tips(g, m, e) {
    page(4, 105, 312, 78); T("なぐりあいの なりゆき", 12, 109, 9, SUB); [["じぶんが 先", true], ["あいてが 先", false]].forEach(function (q, i) { var y = 122 + i * 30, r = fight(m, e, q[1]); T(q[0], 12, y + 8, 10, INK, "left", 62, true); if (r.one) { T("いちげきで おわり", 82, y + 8, 10, INK); return; } var a = Math.max(0, m.p - e.df), b = Math.max(0, e.pw - m.ar), l = m.hp, h = e.hp, me1 = q[1], x = 80, k = 0; while (k < 12 && l > 0 && h > 0 && (a || b)) { var n = me1 ? a ? m.sp : 1 : b ? e.sp : 1, w = 0; while (n-- > 0 && l > 0 && h > 0) { if (me1) { h -= a; w += a; } else { l -= b; w += b; } } DK.rr(g, x, y + 4, 15, 18, 3); g.fillStyle = me1 ? "#58a848" : "#d85840"; g.fill(); T(w, x + 7.5, y + 7.5, 9.5, "#fff", "center", 14, true); x += 17; me1 = !me1; k++; } if (l > 0 && h > 0) T("…", x, y + 6, 10, SUB); T(r.draw ? "きまらない" : r.w ? "かち" : "まけ", 308, y + 7, 12, r.w ? GRN : RED, "right", 42, true); });
  }
  function card(g, t, x, y, m, n) {
    var e = foe(t), j = judge(m, e), a = Math.max(0, m.p - e.df), b = Math.max(0, e.pw - m.ar); page(x, y, 312, 44); DK.well(x + 5, y + 5, 36, 34, "#dfe8b8", 5); pic(t, x + 23, y + 22, 1.8); if (n > 1) T("×" + n, x + 40, y + 31, 9, INK, "right", 20, true);
    DK.rr(g, x + 46, y + 5, 86, 16, 8); g.fillStyle = j.c; g.fill(); T(j.t, x + 89, y + 7.5, 10.5, "#fff", "center", 80, true);
    if (j.s >= 2) { T("のこり", x + 48, y + 26, 9, SUB); hearts(x + 82, y + 27, j.l, m.mx, 4.6, 12); } else if (j.p) { T("先に なぐれる見こみ " + j.p + "%", x + 48, y + 26, 9.5, INK, "left", 130); } else { var z = need(m, e); T(z.length ? z.slice(0, 2).map(function (q) { return DS.tr(q[0]) + "+" + q[1]; }).join(DS.tr(" か ")) + DS.tr(" で かてる") : "いまは さけよう", x + 48, y + 26, 9.5, INK, "left", 134); }
    T("じぶん", x + 184, y + 7, 8.5, SUB); T(a + " ×" + (a ? m.sp : 1), x + 218, y + 6, 10.5, a ? GRN : RED, "left", 34, true); T("あいて", x + 184, y + 24, 8.5, SUB); T(b + " ×" + (b ? e.sp : 1), x + 218, y + 23, 10.5, b ? RED : GRN, "left", 34, true); T("たいりょく", x + 258, y + 7, 8.5, SUB, "left", 48); T(e.hp, x + 304, y + 20, 14, INK, "right", 40, true);
  }
  function drawBook(g, m) {
    head("テキの ずかん", NF.filter(function (t) { return PIC[t]; }).length + " / " + NF.length); if (Object.keys(here()).length) btn("room", 238, 4, 74, 17, "この部屋へ", { c: "#d05840", c2: "#98301c" }); NF.forEach(function (t, k) { var x = 4 + k % 7 * 44.8, y = 25 + (k / 7 | 0) * 46.5, j = judge(m, foe(t)); page(x, y, 43, 44); if (pic(t, x + 21.5, y + 17, 1.4)) { DK.rr(g, x + 3, y + 31, 37, 10, 5); g.fillStyle = j.c; g.fill(); T(["まける", "あぶない", "かてる", "いちげき"][j.s === 0 && j.t === "きかない" ? 0 : j.s], x + 21.5, y + 32.3, 7.5, "#fff", "center", 34, true); } }); if (!NF.some(function (t) { return PIC[t]; })) { page(40, 98, 240, 36); T("テキに 出会うと，絵と 見こみが のる", 160, 109, 12, INK, "center", 224, true); }
  }
  function drawFight(g) {
    var m = me(), c = DS.V.cur, t = B(c, 0); if (!K.foe[t]) { head("たたかい"); return; } var e = foe(t, B(c, 4)), bt = DS.V.bt, turn = B(bt, 12), lf = B(bt, 0), a = Math.max(0, m.p - e.df), b = Math.max(0, e.pw - m.ar), r = fight(m, e, !turn, Math.max(1, Math.min(lf, 20))); head("たたかいの さいちゅう", r.draw ? "" : r.w ? "このまま かち" : "このままだと まけ");
    page(4, 25, 152, 118); page(164, 25, 152, 118); DK.well(12, 33, 60, 60, "#dfe8b8", 6); if (!pic("me" + m.f, 42, 63, 3)) { } T(["おうじ", "カエル", "ヘビ"][m.f], 80, 34, 12, INK, "left", 70, true); T(a + " ×" + (a ? m.sp : 1), 80, 52, 14, a ? GRN : RED, "left", 70, true); T("ずつ あたえる", 80, 70, 9, SUB); hearts(17, 103, m.hp, m.mx, 6, 13);
    DK.well(172, 33, 60, 60, "#f0d8c0", 6); pic(t, 202, 63, 3); T("たいりょく " + e.hp, 240, 34, 11, INK, "left", 70, true); T(b + " ×" + (b ? e.sp : 1), 240, 52, 14, b ? RED : GRN, "left", 70, true); T("ずつ くらう", 240, 70, 9, SUB); DK.rr(g, 172, 104, 136, 10, 5); g.fillStyle = "#38200c"; g.fill(); if (e.hp > 0) { DK.rr(g, 173.5, 105.5, Math.max(7, 133 * Math.min(1, e.hp / e.mx)), 7, 3.5); g.fillStyle = "#e86838"; g.fill(); }
    page(4, 147, 312, 64); var st0 = r.draw ? ["しょうぶが つかない", "#70509c"] : r.w ? ["このまま いけば かてる", GRN] : ["このままだと まけてしまう", RED]; T(st0[0], 160, 154, 17, st0[1], "center", 290, true); if (r.w) { T("のこる ハート", 82, 184, 11, SUB, "right"); hearts(96, 184, r.l, m.mx, 6.4, 18); } else T(m.f === 0 ? "Bで にげるか，ワインで かいふくを" : "Bで にげよう", 160, 184, 12, INK, "center", 290);
  }
  // ---- たから ----
  function drawBox(g) {
    var c = {}, all = 0, got = 0; K.area.forEach(function (A) { A[4].forEach(function (q) { if (q[4] === 255) return; var k = q[4]; c[k] = c[k] || [0, 0, {}]; if (c[k][2][q[5]]) return; c[k][2][q[5]] = 1; c[k][1]++; all++; if (opened(q[5])) { c[k][0]++; got++; } }); });
    head("たからばこ", got + " / " + all); [[0x1C, "ハートが ふえる"], [0x1D, "ちからが あがる"], [0x1E, "スピードが あがる"]].forEach(function (q, k) { var x = 4 + k * 105, v = c[q[0]] || [0, 0]; page(x, 25, 102, 62); icon(g, x + 18, 45, 1.7, q[0]); T(item(q[0]), x + 34, 32, 10, INK, "left", 64, true); T(v[0] + " / " + v[1], x + 66, 47, 14, v[0] === v[1] ? GRN : INK, "center", 60, true); T(q[1], x + 51, 70, 9, SUB, "center", 96); });
    page(4, 91, 312, 121); T("ばしょごとの のこり（さわると 地図へ）", 12, 95, 9, SUB); var j = 0; K.area.forEach(function (A, a) { var s = {}, L = A[4].filter(function (q) { if (q[4] === 255 || s[q[5]]) return false; return (s[q[5]] = 1); }); if (!L.length) return; var n = L.filter(function (q) { return opened(q[5]); }).length, x = 12 + (j & 1) * 154, y = 111 + (j >> 1) * 22; j++; DK.rr(g, x, y - 2, 146, 19, 4); g.fillStyle = "rgba(90,140,60,.12)"; g.fill(); T(A[0], x + 5, y + 2, 10.5, n === L.length ? SUB : INK, "left", 76); T(n + "/" + L.length, x + 141, y + 2, 11, n === L.length ? GRN : INK, "right", 34, true); DK.rr(g, x + 82, y + 6, 26, 5, 2.5); g.fillStyle = "#c8c8a0"; g.fill(); if (n) { DK.rr(g, x + 82, y + 6, 26 * n / L.length, 5, 2.5); g.fillStyle = "#58a848"; g.fill(); } DS.hit("area:" + a, x, y - 2, 146, 20); });
  }
  // ---- ようす ----
  function drawMe(g) {
    var m = me(); head("ようす", ["おうじ", "カエル", "ヘビ"][m.f]); page(4, 25, 312, 74); DK.well(12, 32, 60, 60, "#dfe8b8", 6); pic("me" + m.f, 42, 62, 3); hearts(86, 38, m.hp, m.mx, 6.4, 18); T(m.f ? "カエルや ヘビの 間は 力が かわる" : "つるぎと たてを 入れた つよさ", 82, 62, 9, SUB, "left", 220); [["ちから", m.p], ["スピード", m.sp], ["まもり", m.ar]].forEach(function (q, k) { T(q[0], 82 + k * 78, 79, 9, SUB); T(q[1], 128 + k * 78, 76, 14, INK, "left", 26, true); });
    page(4, 103, 152, 108); T("ハートの ビン", 12, 108, 12, INK, "left", 130, true); T("あまった ハートを ためておける", 12, 124, 9, SUB, "left", 136); jar(g, 38, 168); T(JAR / 4 + " こ", 70, 142, 13, RED, "left", 60, true); btn("jar+", 70, 162, 78, 20, "1こ しまう"); btn("jar-", 70, 186, 78, 20, "1こ だす", { c: "#d05840", c2: "#98301c" });
    page(164, 103, 152, 108); T("もちもの", 172, 108, 12, INK, "left", 130, true); var a = DS.V.it, L = []; for (var i = 0; i < 16; i++) { var v = B(a, i); if (v !== 255 && K.item[v] && v !== 0x26) L.push([v, i >= 8 && i < 13 ? B(a, i + 9) : 0]); } if (!L.length) T("まだ ない", 240, 150, 10, SUB, "center"); L.slice(0, 6).forEach(function (q, k) { icon(g, 180, 131 + k * 13.5, 0.62, q[0]); T(item(q[0]), 190, 126 + k * 13.5, 10, INK, "left", 100); });
  }
  function jar(g, x, y) { g.save(); g.translate(x, y); DK.rr(g, -20, -26, 40, 58, 9); g.fillStyle = "#e4f4f0"; g.fill(); g.save(); g.clip(); var n = JAR / 4; for (var i = 0; i < n; i++) heart(-13 + i % 4 * 8.8, 23 - (i >> 2) * 9, 4.6, 4); g.restore(); g.lineWidth = 1.6; g.strokeStyle = "#5c8c84"; DK.rr(g, -20, -26, 40, 58, 9); g.stroke(); g.fillStyle = "#b07840"; DK.rr(g, -13, -34, 26, 10, 3); g.fill(); g.strokeStyle = "#5c3818"; g.stroke(); g.fillStyle = "#ffffff90"; g.fillRect(-15, -18, 3, 36); g.restore(); }
  function store(d) { if (!S.ok || DS.V.mode !== 1) return note("いまは できない"); var h = st(0xCBCC), x = st(0xCBCD); if (d > 0) { if (h <= 4) return note("ハートが たりない"); if (JAR >= 80) return note("ビンは いっぱい"); h -= 4; JAR += 4; } else { if (!JAR) return note("ビンは からっぽ"); if (h >= x) return note("ハートは まんたん"); var n = Math.min(4, x - h); h += n; JAR -= 4; } DS.writes([[0xCBCC, h]]); DS.V.st[9] = h; DS.save("jar", JAR); note(d > 0 ? "しまった．上の画面の表示は，あとで そろう" : "だした．上の画面の表示は，あとで そろう"); }
  // ---- 題名 ----
  function drawTitle(g) {
    var G = DK.grad(g, 0, 0, 0, 240, ["#8ccff0", "#d8f0f0", "#a8d890"]); g.fillStyle = G; g.fillRect(0, 0, 320, 240); for (var i = 0; i < 5; i++) { var x = (i * 83 + DS.tick * 0.3) % 380 - 30, y = 26 + i * 37 % 60; g.fillStyle = "#ffffffc0"; [[0, 0, 12], [13, 2, 9], [-13, 3, 8]].forEach(function (c) { g.beginPath(); g.arc(x + c[0], y + c[1], c[2], 0, 7); g.fill(); }); } g.fillStyle = "#5c9cd0"; g.beginPath(); g.ellipse(160, 214, 190, 46, 0, 0, 7); g.fill();
    [[70, 200, 34], [250, 208, 30], [160, 222, 26]].forEach(function (p) { g.fillStyle = "#4c9a44"; g.beginPath(); g.ellipse(p[0], p[1], p[2], p[2] * 0.32, 0, 0.3, 6.0); g.lineTo(p[0], p[1]); g.fill(); g.fillStyle = "#68b858"; g.beginPath(); g.ellipse(p[0], p[1] - 1.5, p[2] * 0.86, p[2] * 0.25, 0, 0.3, 6.0); g.lineTo(p[0], p[1] - 1.5); g.fill(); });
    var sw = Math.sin(DS.tick / 9) * 0.28; g.save(); g.translate(160, 98); g.rotate(sw); g.fillStyle = "#7a4c10"; g.beginPath(); g.arc(0, 46, 6, 0, 7); g.fill(); g.fillStyle = DK.grad(g, -30, 0, 30, 0, ["#fff0a0", "#e8b030", "#a86c10"]); g.beginPath(); g.moveTo(-8, 2); g.quadraticCurveTo(-20, 8, -21, 28); g.lineTo(-30, 43); g.lineTo(30, 43); g.lineTo(21, 28); g.quadraticCurveTo(20, 8, 8, 2); g.closePath(); g.fill(); g.lineWidth = 1.6; g.strokeStyle = "#5c3808"; g.stroke(); g.fillStyle = "#5c3808"; DK.rr(g, -5, -6, 10, 9, 4); g.fill(); g.restore();
    DK.txt("王子の ぼうけん地図", 160, 30, 24, "#fffbe0", "center", "#2c5c2c", 6); T("ゲームが 始まると，地図が ひらきます", 160, 66, 11, INK, "center");
  }
  // ---- 絵を控える：いまの画面の人物の絵を，そのまま写す ----
  function grab() {
    var want = [], a = DS.V.ob; if (S.fight || !(DS.V.lcd & 128)) return; for (var i = 0; i < 10; i++) { var t = B(a, i * 8); if (K.foe[t] && !PIC[t] && B(a, i * 8 + 7) === 255) want.push([t, B(a, i * 8 + 1), B(a, i * 8 + 2)]); } var f = "me" + form(); if (!PIC[f] && DS.V.mode === 1) want.push([f, st(0xCBC3), st(0xCBC4)]); if (!want.length) return; var ar = DS.V.st.slice(3, 6).join();
    DS.read(0x03000000, 160, function (o) { if (o) DS.read(0x01000000, 0x1000, function (v) { if (!v || DS.V.st.slice(3, 6).join() !== ar) return; want.forEach(function (q) {
      for (var j = 0; j < 10; j++) { var u = B(a, j * 8), ux = B(a, j * 8 + 1), uy = B(a, j * 8 + 2); if (u !== 255 && (ux !== q[1] || uy !== q[2] || typeof q[0] === "string") && Math.abs(ux - q[1]) < 22 && Math.abs(uy - q[2]) < 22) return; } if (typeof q[0] !== "string" && Math.abs(st(0xCBC3) - q[1]) < 22 && Math.abs(st(0xCBC4) - q[2]) < 22) return; var L = []; for (var i = 39; i >= 0; i--) { var y = o[i * 4] - 16, x = o[i * 4 + 1] - 8; if (y < -8 || y > 128) continue; var dx = x - q[1], dy = y - q[2]; if (dx >= -13 && dx <= 5 && dy >= -13 && dy <= 5) L.push([dx, dy, o[i * 4 + 2], o[i * 4 + 3]]); } if (L.length < 3 || L.length > 9) return;
      var c = DK.mk(26, 26), g = c.getContext("2d"), im = g.createImageData(26, 26), P = TINT[typeof q[0] === "string" ? [0, 1, 4][form()] : q[0] % 5]; L.forEach(function (s) { for (var r = 0; r < 8; r++) for (var k = 0; k < 8; k++) { var R = s[3] & 64 ? 7 - r : r, h = s[3] & 32 ? k : 7 - k, n = (v[s[2] * 16 + R * 2] >> h & 1) | (v[s[2] * 16 + R * 2 + 1] >> h & 1) << 1, X = s[0] + 13 + k, Y = s[1] + 13 + r; if (!n || X < 0 || Y < 0 || X > 25 || Y > 25) continue; var z = parseInt(P[n], 16), d = (Y * 26 + X) * 4; im.data[d] = z >> 16; im.data[d + 1] = z >> 8 & 255; im.data[d + 2] = z & 255; im.data[d + 3] = 255; } });
      g.putImageData(im, 0, 0); PIC[q[0]] = c.toDataURL(); DS.save("pic", PIC); }); }); });
  }
  // ---- まとめ ----
  function draw(g) {
    if (!S.ok) return drawTitle(g); DK.bg("paper", { c: "#cfe0a0", c2: "#a8c878", stain: "#6c9c40", edge: "rgba(30,70,20,.4)", fiber: "#4c7a34" }); [drawMap, drawFoes, drawBox, drawMe][S.fight && !S.hide ? 1 : S.tab](g);
    DK.tabs(TAB, S.fight && !S.hide ? 1 : S.tab, { bg: "#24401c", on: "#fffdf0", on2: "#f2ecc8", off: "#58984a", off2: "#336a30", inkOn: INK, inkOff: "#f4ffd8", line: "#1c3c18", z: 12 }); if (S.note && DS.tick - S.nt < 45) { var w = Math.max(120, DK.fitw(S.note, 11) + 24); DK.card(160 - w / 2, 96, w, 24, { c: "#4c8a3c", c2: "#2c5c2c", line: "#f0d878", r: 6 }); T(S.note, 160, 102, 11, "#fff8d8", "center", w - 12, true); }
  }
  var la = -1;
  function update(V) {
    var m = st(0xCBCD); S.ok = area() < 16 && m >= 12 && m <= 120 && st(0xCBCC) <= m && B(V.it, 3) >= 0x18; var f = S.ok && V.mode === 2 && !!K.foe[B(V.cur, 0)]; if (f && !S.fight) S.hide = false; S.fight = f; if (area() !== la) { la = area(); S.view = -1; S.sel = null; } if (S.ok && DS.ext && --tm < 0) { tm = 4; grab(); }
  }
  function tap(id) {
    if (!id) { S.sel = null; return; } var q = id.split(":"), v = +q[1];
    if (q[0] === "tab") { if (v === S.tab) S.page = 0; S.tab = v; S.hide = v !== 1; S.sel = null; } else if (q[0] === "zoom") { S.z = (S.z + 1) % 3; DS.save("z", S.z); } else if (q[0] === "mark") { S.mark = !S.mark; DS.save("mark", S.mark); } else if (q[0] === "here") { S.view = -1; S.sel = null; }
    else if (q[0] === "box") { var a = S.view >= 0 ? S.view : area(); S.sel = { a: a, q: K.area[a][4][v] }; } else if (q[0] === "area") { S.view = v; S.tab = 0; S.hide = true; } else if (q[0] === "book") S.page = 1; else if (q[0] === "room") S.page = 0; else if (q[0] === "jar+") store(1); else if (q[0] === "jar-") store(-1);
  }
  window.KRX = { S: S, fight: fight, me: me, foe: foe, PIC: function () { return Object.keys(PIC); } }; var t0 = DS.q.get("tab"); if (t0) S.tab = +t0;
  DS.start({ assets: { alt: "assets/alt.png" }, font: { rows: [], daku: "none" }, init: function () {}, update: update, draw: draw, tap: tap });
})();
