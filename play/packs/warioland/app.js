/* ワリオランド：コースの全体図（扉のつながり・鍵・宝の部屋・箱の中身）・宝物の棚・ツボの棚・40 コースの表．
 * 地図は手元の ROM から（assets/data.js．区切りごとに，その場所の絵で描く） */
(function () {
  "use strict";
  var D = window.WL, INK = "#2c1408", TABS = ["マップ", "たから", "ツボだな", "コース"], CART = 0x4000000 - 0xA000;
  var WN = ["ライスビーチ", "マウント ティーポット", "ストーブキャニオン", "パセリウッズ", "ＳＳティーカップ", "シャーベットランド", "シロップキャッスル"], WC = ["#e8b048", "#58a858", "#e05c30", "#3c9048", "#4888c8", "#68b8d8", "#8860b0"];
  var BOX = { 7: ["ニンニクつぼ", "g"], 8: ["ブルつぼ", "b"], 9: ["ジェットつぼ", "j"], 10: ["カギ", "k"], 11: ["ハート", "h"], 12: ["スター", "s"], 13: ["コイン", "c"], 14: ["10コイン", "C"], 15: ["ドラゴンつぼ", "d"] };
  var POT = { g: ["ニンニク", 1, "#f4e8c8"], b: ["ブル", 2, "#e8a040"], j: ["ジェット", 3, "#58b8e8"], d: ["ドラゴン", 4, "#e85840"] }, PN = ["ちいさい", "ふつう", "ブル", "ジェット", "ドラゴン"], MAX = 8;
  var tab = +(DS.q.get("tab") || 0), near = DS.q.get("near") === "1", look = -1, lookT = 0, sel = +(DS.q.get("sel") || -1), msg = "", msgT = 0, age = 0, last = null, cam = null, who = null, wb = false, rb = false, live8 = null, liveLv = -1, topR = 0, topHold = 0, rAge = 0;
  var save = Object.assign({ pot: ["g"], coin: 0 }, DS.load("warioland_ds", {})); function persist() { DS.save("warioland_ds", save); }
  function say(s, t) { msg = s; msgT = t || 50; }
  function b64(s) { var q = atob(s), a = new Uint8Array(q.length); for (var i = 0; i < q.length; i++) a[i] = q.charCodeAt(i); return a; }
  function hex(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function mixc(a, b, t) { var p = hex(a), q = hex(b); return "#" + [0, 1, 2].map(function (i) { return ("0" + Math.round(p[i] + (q[i] - p[i]) * t).toString(16)).slice(-2); }).join(""); }
  function u32(h) { var c = hex(h); return (0xFF000000 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0; }
  function bcd(v) { return (v >> 4) * 10 + (v & 15); }
  function live(V) { return V.mode === 3 && V.lv < 43; }
  function pow(V) { return V.pow & 15; }
  function got(V, t) { return t > 0 && !!((t < 8 ? V.tr0 >> t : V.tr1 >> (t - 8)) & 1); }
  function cleared(V, c) { if (!c.cl) return false; var k = { 0x80B: V.w0, 0x80C: V.w1, 0x810: V.w2, 0x811: V.w3, 0x812: V.w4, 0x813: V.w5, 0x814: V.w6 }[c.cl[0]]; return !!(k >> c.cl[1] & 1); }
  // 番号ごとの代表（潮が引いた後など，形の変わるコースは，宝のあるほう）
  var LIST = []; D.L.forEach(function (c) { var o = LIST[c.no]; if (!o || c.tr && !o.tr || o.lv === 23) LIST[c.no] = c; });

  // ---- 地図 ----
  function pack(c) {
    if (c.M) return c; var z = b64(c.m), m = new Uint8Array(8192), n = 0; for (var i = 0; i < z.length; i += 2) for (var k = 0; k < z[i + 1]; k++) m[n++] = z[i]; c.M = m;
    // 扉の番号：行き来する 2 つの扉には同じ番号を付ける
    var no = 0, U = c.dr.filter(function (d) { return d.to; }); U.forEach(function (d) { if (d.n) return; d.n = ++no; U.forEach(function (e) { if (!e.n && Math.abs(e.x - d.to[0]) < 4 && Math.abs(e.y - d.to[1]) < 5 && Math.abs(d.x - e.to[0]) < 4 && Math.abs(d.y - e.to[1]) < 5) { e.n = d.n; d.pair = e.pair = 1; } }); }); return c;
  }
  function bytes(k, i) { var a = D["b" + k] || (D["b" + k] = []); return a[i] || (a[i] = b64(D[k][i])); }
  function tones(c) { var w = WC[c.wo]; return [mixc(w, "#ffffff", .9), mixc(w, "#ffffff", .5), mixc(w, "#38101c", .5), mixc(w, "#180810", .88)].map(u32); }
  function pic(c, r) {
    if (r.c) return r.c; pack(c); var g = bytes("G", c.s[r.s][0]), q = bytes("Q", c.s[r.s][1]), p = VR.pic(r.w * 16, r.h * 16), pal = VR.shade(r.b, tones(c)); for (var y = 0; y < r.h; y++) for (var x = 0; x < r.w; x++) { var b = (c.M[(r.y + y) * 256 + r.x + x] & 127) * 4; for (var k = 0; k < 4; k++) { var t = q[b + k]; if (t < 128) VR.gb(p, g, t * 16, pal, x * 16 + (k & 1) * 8, y * 16 + (k >> 1) * 8); } } return (r.c = p.done());
  }
  var BW = 304, BH = 147, G = 5;
  function sheet(c) {
    if (c.S) return c.S; pack(c);
    function lay(s, W) { var x = 0, y = 0, rh = 0, out = [], row = 0; c.rg.forEach(function (r, i) { var a = 0; while (a < r.w) { var room = Math.floor((W - x) / s + .01), left = r.w - a; if (room < Math.min(left, 12)) { x = 0; y += rh * s + G; rh = 0; row++; continue; } var n = Math.min(room, left); out.push({ r: r, i: i, a: a, n: n, x: x, y: y, row: row }); rh = Math.max(rh, r.h); x += n * s + G; a += n; } }); return { s: s, P: out, h: y + rh * s, rows: row + 1 }; }
    var b = null, s; for (s = 6.6; s >= 2.1; s -= .05) { var L = lay(s, BW); if (L.h <= BH) { b = L; break; } } if (!b) { b = lay(2.4, BW - 24); }
    var k = DK.mk(BW * 3, Math.ceil(b.h) * 3), g = k.getContext("2d"); g.scale(3, 3); g.imageSmoothingEnabled = true; b.P.forEach(function (e) { g.fillStyle = "#1c0c08"; DK.rr(g, e.x - 1.2, e.y - 1.2, e.n * b.s + 2.4, e.r.h * b.s + 2.4, 2); g.fill(); g.drawImage(pic(c, e.r), e.a * 16, 0, e.n * 16, e.r.h * 16, e.x, e.y, e.n * b.s, e.r.h * b.s); }); b.c = k; return (c.S = b);
  }
  function wpos(V) { return [(V.xh << 8 | V.xl) / 16, (V.yh << 8 | V.yl) / 16 - 1]; }
  function region(c, x, y) { var b = -1; c.rg.forEach(function (r, i) { if (x >= r.x && x < r.x + r.w && y >= r.y - 6 && y < r.y + r.h + 1 && (b < 0 || r.w * r.h < c.rg[b].w * c.rg[b].h)) b = i; }); return b; }
  function opened(c, q) { return live8 && liveLv === c.lv && (live8[q[1] * 256 + q[0]] & 127) !== c.M[q[1] * 256 + q[0]]; }

  function update(V, first) {
    age++; var on = live(V); if (on) { if (!last || !last.on || last.lv !== V.lv) { live8 = null; look = V.lv; lookT = 0; topHold = 0; who = null; } else if (lookT <= 0) look = V.lv; } if (lookT > 0) lookT--; if (look < 0) look = 7;
    rAge = on && last && last.lv === V.lv ? rAge + 1 : 0;
    if (on && !rb && rAge > 8 && age % 9 === 0) { rb = true; var lv = V.lv; DS.read(0xC000, 0x2000, function (b) { rb = false; if (b && live(DS.V) && DS.V.lv === lv) { live8 = b; liveLv = lv; } }); }
    if (on && tab === 0 && near && age % 2 === 0) people();
    var cn = V.t0 * 10000 + bcd(V.t1) * 100 + bcd(V.t2); if (cn < 100000 && cn > save.coin) { save.coin = cn; if (age % 20 === 0) persist(); }
    last = { on: on, lv: V.lv };
  }
  function people() {
    if (wb) return; wb = true; VR.many([[0xFE00, 160], [VR.VRAM, 0x1000], [0xFF48, 2], [CART + 0xA900, 4]], function (a) {
      wb = false; if (!a || !live(DS.V)) return; var p = VR.pic(160, 136), o = a[0], T = ["#fff6d0", "#f0c048", "#8c4820", "#200c08"].map(u32), pal = [VR.shade(a[2][0], T), VR.shade(a[2][1], T)]; for (var i = 39; i >= 0; i--) { var y = o[i * 4] - 16, x = o[i * 4 + 1] - 8, f = o[i * 4 + 3]; if (y <= -8 || y >= 136 || x <= -8 || x >= 160) continue; VR.gb(p, a[1], o[i * 4 + 2] * 16, pal[f >> 4 & 1], x, y, f & 32, f & 64, true); } who = { c: p.done(), x: (a[3][2] << 8 | a[3][3]) - 80, y: (a[3][0] << 8 | a[3][1]) - 72, t: age };
    });
  }

  // ---- 部品 ----
  function backdrop() { DK.put("bg", 0, 0, 320, 240, function (g, w, h) { DK.paint.wood(g, w, h, { n: 7, c: ["#7a4a24", "#6c401e", "#845230"], line: "#3c200c", seed: 5 }); g.fillStyle = DK.rad(g, 160, 100, 60, 220, ["rgba(0,0,0,0)", "rgba(20,4,0,.5)"]); g.fillRect(0, 0, w, h); }); }
  function card(x, y, w, h, o) { DK.card(x, y, w, h, Object.assign({ c: "#fbe8b4", c2: "#ecc878", line: "#8a5420", r: 5, key: "p" }, o)); }
  function btn(id, x, y, w, h, s, on) { DK.btn(id, x, y, w, h, s, on, { c: "#6a3890", c2: "#44205f", on: "#ffe04c", on2: "#f0b020", ink: "#fff", inkOn: INK, line: "#fff6", z: 10 }); }
  function coin(x, y, r) { var g = DS.g; g.fillStyle = "#5c3408"; g.beginPath(); g.arc(x, y, r + .8, 0, 6.3); g.fill(); g.fillStyle = "#ffd040"; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); g.fillStyle = "#b87c10"; g.fillRect(x - r * .17, y - r * .55, r * .34, r * 1.1); }
  function icon(k, x, y, s) {
    var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.lineJoin = "round";
    if (k === "c" || k === "C") { g.restore(); coin(x, y, (k === "C" ? 5.6 : 4.2) * s); if (k === "C") DK.fitx("10", x, y - 4 * s, 7.5 * s, "#5c3408", "center", 12, true); return; }
    if (k === "k") { g.strokeStyle = INK; g.lineWidth = 5; key(g); g.strokeStyle = "#ffe040"; g.lineWidth = 2.4; key(g); }
    else if (k === "h") { g.fillStyle = INK; heart(g, 6.4); g.fillStyle = "#f04868"; heart(g, 5); }
    else if (k === "s") { DK.star(0, 0, 7.4, INK, 0); DK.star(0, 0, 5.7, "#ffe860", 0); }
    else if (k === "t") { g.fillStyle = INK; DK.rr(g, -7.6, -6.4, 15.2, 12.8, 2.6); g.fill(); g.fillStyle = "#c86c20"; DK.rr(g, -6.4, -5.2, 12.8, 10.4, 1.8); g.fill(); g.fillStyle = "#ffd850"; g.fillRect(-6.4, -1.2, 12.8, 1.8); g.fillRect(-1.6, -2.2, 3.2, 4.2); }
    else { var c = POT[k][2]; g.fillStyle = INK; g.beginPath(); g.ellipse(0, 1.6, 6.8, 6, 0, 0, 6.3); g.fill(); g.fillRect(-3.8, -7.2, 7.6, 5); g.fillStyle = c; g.beginPath(); g.ellipse(0, 1.6, 5.5, 4.7, 0, 0, 6.3); g.fill(); g.fillRect(-2.6, -6, 5.2, 4); g.fillStyle = INK; g.font = "bold 7px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText({ g: "G", b: "B", j: "J", d: "D" }[k], 0, 2.2); g.textAlign = "left"; }
    g.restore();
  }
  function key(g) { g.beginPath(); g.arc(-3.4, 0, 2.7, 0, 6.3); g.moveTo(-.6, 0); g.lineTo(6.4, 0); g.moveTo(3.6, 0); g.lineTo(3.6, 3); g.moveTo(6.2, 0); g.lineTo(6.2, 3); g.stroke(); }
  function heart(g, r) { g.beginPath(); g.moveTo(0, r * .9); g.bezierCurveTo(-r * 1.5, -r * .1, -r * .8, -r * 1.2, 0, -r * .4); g.bezierCurveTo(r * .8, -r * 1.2, r * 1.5, -r * .1, 0, r * .9); g.fill(); }
  var DC = ["#e83048", "#2878e0", "#20a058", "#c048c0", "#e08010", "#18a0b0", "#8858e0", "#b06820", "#d04880", "#607020"];
  function mark(n, x, y, r) { var g = DS.g; g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, r + 1.2, 0, 6.3); g.fill(); g.fillStyle = DC[(n - 1) % 10]; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); DK.fitx(String(n), x, y - r * .82, r * 1.5, "#fff", "center", r * 1.9, true); }
  function flag(x, y, s, t) { var g = DS.g; g.fillStyle = INK; g.fillRect(x - 5 * s, y - 8 * s, 1.8 * s, 15 * s); g.beginPath(); g.moveTo(x - 4 * s, y - 9 * s); g.lineTo(x + 8 * s, y - 4.4 * s); g.lineTo(x - 4 * s, y + .4 * s); g.fill(); g.fillStyle = t ? "#ffe040" : "#30c058"; g.beginPath(); g.moveTo(x - 3 * s, y - 7.4 * s); g.lineTo(x + 5.4 * s, y - 4.4 * s); g.lineTo(x - 3 * s, y - 1.2 * s); g.fill(); }
  function me(x, y, r) { var g = DS.g, q = r + DK.pulse(14) * 2; g.strokeStyle = "#fff"; g.lineWidth = 3.4; g.beginPath(); g.arc(x, y, q, 0, 6.3); g.stroke(); g.strokeStyle = "#e01830"; g.lineWidth = 1.8; g.beginPath(); g.arc(x, y, q, 0, 6.3); g.stroke(); }
  function head(V) {
    var on = live(V), c = on ? D.L[V.lv] : null; DK.card(4, 3, 312, 22, { c: "#ffe04c", c2: "#eca818", line: "#6a3890", lw: 1.6, r: 6, key: "h" }); if (!on) { DK.fitx("ワリオランド", 13, 7.5, 12.5, INK, "left", 120, true); coin(196, 14, 5); DK.fitx("ためた コイン " + save.coin, 206, 8.5, 11, INK, "left", 104, true); return; }
    DK.tag("No." + c.no, 9, 6.5, { bg: "#6a3890", c: "#fff", z: 10, w: 36 }); DK.fitx(WN[c.wo], 50, 8.5, 11, INK, "left", 78, true); var a = "w" + pow(V); if (DK.has(a)) { var z = DK.size(a), s = Math.min(1, 19 / z[1]); DK.artc(a, 141, 14, s); } DK.fitx(PN[pow(V)] || "", 153, 9, 10, INK, "left", 36, true); coin(197, 14, 4.8); DK.fitx("×" + (V.c0 * 100 + bcd(V.c1)), 204, 8.5, 11, INK, "left", 28, true); icon("h", 240, 14.5, .85); DK.fitx("×" + bcd(V.hearts), 247, 8.5, 11, INK, "left", 22, true); DK.fitx("のこり " + bcd(V.lives), 311, 9, 10, INK, "right", 40, true);
  }
  function note(y) { if (msgT <= 0) return false; DK.rr(DS.g, 20, y, 280, 18, 9); DS.g.fillStyle = "#2c1408e8"; DS.g.fill(); DK.fitx(msg, 160, y + 3, 11.5, "#ffe04c", "center", 268, true); return true; }

  // ---- 1．マップ ----
  function drawMap(V) {
    backdrop(); head(V); var g = DS.g, c = pack(D.L[look < 0 ? 7 : look]), on = live(V) && V.lv === c.lv, X = 8, Y = 47, p = on ? wpos(V) : null, ri = p ? region(c, p[0], p[1]) : -1, nr = near && on && ri >= 0;
    btn("st:-1", 7, 28, 18, 15, "◀"); btn("st:1", 295, 28, 18, 15, "▶"); card(28, 28, 128, 15, { key: "n", r: 4 }); DK.fitx("コース" + c.no + "　" + WN[c.wo], 92, 30.5, 10, INK, "center", 120, true); btn("near:0", 160, 28, 64, 15, "ぜんたい", !nr); btn("near:1", 227, 28, 64, 15, "ちかく", nr); DK.card(X - 3, Y - 2, 310, 151, { c: "#4a2c18", c2: "#381e10", line: "#c89048", r: 5, key: "m" });
    if (nr) {
      var r = c.rg[ri], s = 2 / 3, vw = BW / s / 16, vh = BH / s / 16, ox = Math.max(r.x - .5, Math.min(r.x + r.w + .5 - vw, p[0] - vw / 2)), oy = Math.max(r.y - .5, Math.min(r.y + r.h + .5 - vh, p[1] - vh / 2)); if (r.w < vw) ox = r.x + (r.w - vw) / 2; if (r.h < vh) oy = r.y + (r.h - vh) / 2; if (!cam || cam[2] !== ri || Math.abs(cam[0] - ox) > 30) cam = [ox, oy, ri]; cam[0] += (ox - cam[0]) * .4; cam[1] += (oy - cam[1]) * .4; ox = Math.round(cam[0] * 32) / 32; oy = Math.round(cam[1] * 32) / 32; var k = 16 * s, P = function (x, y) { return [X + (x - ox) * k, Y + (y - oy) * k]; };
      g.save(); g.beginPath(); g.rect(X, Y, BW, BH); g.clip(); g.imageSmoothingEnabled = false; var q = P(r.x, r.y); g.drawImage(pic(c, r), q[0], q[1], r.w * k, r.h * k); marks(c, ri, function (x, y) { return P(x, y); }, 1.05, V); if (who && age - who.t < 6) g.drawImage(who.c, X + (who.x / 16 - ox) * k, Y + (who.y / 16 - oy) * k, 160 * s, 136 * s); q = P(p[0], p[1]); me(q[0], q[1], 11); g.restore();
    } else {
      var S = sheet(c), H = Math.min(BH, S.h), mx = Math.max(0, S.h - BH), at = function (i, x, y) { for (var n = 0; n < S.P.length; n++) { var e = S.P[n]; if (e.i === i && x >= c.rg[i].x + e.a - .01 && x < c.rg[i].x + e.a + e.n) return [X + e.x + (x - c.rg[i].x - e.a) * S.s, Y + (BH - H) / 2 + e.y - topR + (y - c.rg[i].y) * S.s]; } return null; };
      if (mx && !topHold && ri >= 0) { topR = 0; var h0 = at(ri, p[0], p[1]); if (h0) topR = Math.max(0, Math.min(mx, h0[1] - Y - BH / 2)); } topR = Math.max(0, Math.min(mx, topR)); if (topHold > 0) topHold--;
      g.save(); g.beginPath(); g.rect(X - 2, Y - 1, BW + 4, BH + 2); g.clip(); g.imageSmoothingEnabled = true; g.drawImage(S.c, X, Y + (BH - H) / 2 - topR, BW, S.c.height / 3); c.rg.forEach(function (r, i) { marks(c, i, function (x, y) { return at(i, x, y); }, Math.max(.62, Math.min(.95, S.s / 5.5)), V); }); if (ri >= 0) { var m = at(ri, Math.max(c.rg[ri].x, Math.min(c.rg[ri].x + c.rg[ri].w - .1, p[0])), Math.max(c.rg[ri].y + .5, p[1])); if (m) me(m[0], m[1], 6.5); } g.restore(); if (mx) { btn("top:-1", 292, Y + 2, 19, 18, "▲"); btn("top:1", 292, Y + 126, 19, 18, "▼"); }
    }
    if (note(196)) return; var x = 9, L = [], has = c.it.some(function (q) { return q[2] === 10; }); if (c.tr) { icon("k", 16, 205, .95); DK.fitx("カギ", 26, 199.5, 10, "#ffe8a0", "left", 24, true); icon("t", 60, 205, .95); DK.fitx(got(V, c.tr) ? "宝は もう あるよ" : "カギで あく 宝の部屋", 71, 199.5, 10, got(V, c.tr) ? "#a8e090" : "#ffe8a0", "left", 104, true); x = 184; } else { DK.fitx("このコースに カギの宝は ありません", 10, 199.5, 10, "#e8c890", "left", 166, true); x = 184; }
    flag(x + 6, 206, .8); DK.fitx("ゴール", x + 15, 199.5, 10, "#ffe8a0", "left", 34, true); if (c.dr.some(function (d) { return d.k === 34; })) { flag(x + 60, 206, .8, 1); DK.fitx("べつの 出口", x + 69, 199.5, 10, "#ffe8a0", "left", 60, true); } else if (c.dr.some(function (d) { return d.n; })) { mark(1, x + 60, 205.5, 5); DK.fitx("つながる扉", x + 69, 199.5, 10, "#ffe8a0", "left", 60, true); }
  }
  function marks(c, i, at, s, V) {
    var g = DS.g; c.it.forEach(function (q) { if (q[3] !== i && !(q[3] < 0 && region(c, q[0], q[1]) === i)) return; var a = at(q[0] + .5, q[1] + .5); if (!a) return; if (opened(c, q)) g.globalAlpha = .3; icon(BOX[q[2]][1], a[0], a[1], s * (q[2] === 10 ? 1.25 : q[2] === 11 || q[2] === 13 ? .72 : .86)); g.globalAlpha = 1; });
    c.dr.forEach(function (d) { if (region(c, d.x, d.y) !== i) return; var a = at(d.x + .5, d.y - .2); if (!a) return; if (d.t) icon("t", a[0], a[1], s * 1.1); else if (d.k === 33) flag(a[0], a[1], s); else if (d.k === 34) flag(a[0], a[1], s, 1); else if (d.n) mark(d.n, a[0], a[1], 5.4 * s); });
    c.dr.forEach(function (d) { if (!d.to || d.pair || d.t || region(c, d.to[0], d.to[1]) !== i) return; var a = at(d.to[0] + .5, d.to[1] - 1); if (!a) return; g.globalAlpha = .85; mark(d.n, a[0], a[1], 3.6 * s); g.globalAlpha = 1; });
    if (i === 0) { var a = at(c.st[0] + .5, c.st[1] - 1); if (a && !live(V)) DK.star(a[0], a[1], 5 * s, "#fff"); }
  }

  // ---- 2．たから ----
  function drawTreasure(V) {
    backdrop(); head(V); var g = DS.g, n = 0, i; for (i = 1; i < 16; i++) if (got(V, i)) n++; card(5, 29, 310, 134, { c: "#5c3418", c2: "#40220e", line: "#c89048", key: "s" });
    for (i = 0; i < 3; i++) { g.fillStyle = DK.grad(g, 0, 68 + i * 43, 0, 75 + i * 43, ["#d89850", "#8c5422"]); g.fillRect(9, 68 + i * 43, 302, 6); }
    for (i = 1; i < 16; i++) { var k = i - 1, x = 13 + k % 5 * 60, y = 33 + (k / 5 | 0) * 43, h = got(V, i), on = sel === i, a = "t" + i; if (on) { DK.rr(g, x - 1, y - 1, 56, 36, 6); g.fillStyle = "#ffe04c55"; g.fill(); g.strokeStyle = "#ffe04c"; g.lineWidth = 1.6; g.stroke(); } if (h) { g.fillStyle = DK.rad(g, x + 27, y + 18, 2, 24, ["#fff6c880", "#fff6c800"]); g.fillRect(x, y - 2, 54, 40); } if (DK.has(a)) DK.artc(a, x + 27, y + 18, 2, h ? null : { sil: "#1c0c04" }); if (h && (DS.tick + i * 9) % 60 < 10) DK.glint(x + 38, y + 8, 5, "#fff"); DK.fitx(String(i), x + 6, y + 1, 9, h ? "#ffe04c" : "#a87848", "center", 14, true); DS.hit("tr:" + i, x - 2, y - 2, 60, 42); }
    card(5, 167, 310, 44, { key: "d" }); if (note(178)) return; if (sel < 1) { DK.fitx("宝物 " + n + " / 15　さわると ある場所が 分かります", 160, 181, 12.5, INK, "center", 292, true); return; }
    var c = null; D.L.forEach(function (q) { if (q.tr === sel) c = q; }); if (!c) return; if (DK.has("t" + sel)) DK.artc("t" + sel, 26, 189, 2, got(V, sel) ? null : { sil: "#7c4c1c" }); DK.fitx(got(V, sel) ? "手に入れた 宝物！" : "まだ 持っていない 宝物", 48, 171, 11.5, got(V, sel) ? "#187030" : "#a03010", "left", 150, true); DK.fitx("コース" + c.no + "　" + WN[c.wo], 48, 187, 12, INK, "left", 158, true); if (c.lv === 36) DK.fitx("（形が 変わった あとの コース）", 48, 200, 8.5, "#7c4c1c", "left", 158); btn("map:" + c.lv, 212, 174, 96, 30, "地図を 見る", true);
  }

  // ---- 3．ツボだな ----
  function can(V, k) {
    if (!live(V)) return "コースの 中で つかえます"; if (V.trans || V.busy || V.act === 9 || V.act === 0x12 || V.pow > 4) return "いまは できません"; if (k === "+") return save.pot.length >= MAX ? "棚が いっぱい" : pow(V) < 1 ? "しまえる 力が ありません" : ""; return pow(V) === POT[k][1] ? "もう その姿だよ" : k === "g" && pow(V) > 0 ? "いまのほうが 強いよ" : "";
  }
  function turn(V, t) { var o = pow(V); DS.writes([[CART + 0xAC87, o], [CART + 0xA958, t], [CART + 0xA9A8, 1], [CART + 0xA955, 0], [CART + 0xA80A, o << 4 | t], [CART + 0xA94C, 0x10]]); V.trans = 0x10; DS.buzz(25); }
  function drawPot(V) {
    backdrop(); head(V); var g = DS.g, i, on = live(V), p = pow(V), w = can(V, "+"); card(6, 30, 98, 134, { key: "w" }); DK.fitx("いまの すがた", 55, 35, 11, "#6a3890", "center", 88, true); var a = "w" + (on ? p : 1); if (DK.has(a)) DK.artc(a, 55, 82, 2); DK.fitx(on ? PN[p] : "―", 55, 114, 13, INK, "center", 88, true); btn("put", 13, 134, 84, 24, "しまう", on && !w);
    card(110, 30, 204, 134, { c: "#5c3418", c2: "#40220e", line: "#c89048", key: "s" }); for (i = 0; i < 2; i++) { g.fillStyle = DK.grad(g, 0, 88 + i * 64, 0, 95 + i * 64, ["#d89850", "#8c5422"]); g.fillRect(114, 88 + i * 64, 196, 6); }
    for (i = 0; i < MAX; i++) { var x = 116 + i % 4 * 49, y = 35 + (i / 4 | 0) * 64, k = save.pot[i]; if (!k) { g.strokeStyle = "#a8784855"; g.lineWidth = 1; g.setLineDash([3, 3]); DK.rr(g, x + 8, y + 10, 30, 34, 8); g.stroke(); g.setLineDash([]); continue; } var ok = !can(V, k); icon(k, x + 23, y + 22, ok ? 2.4 : 2.1); DK.fitx(POT[k][0], x + 23, y + 41, 9.5, "#fff", "center", 44, true); DS.hit("pot:" + i, x, y, 48, 60); }
    card(6, 168, 308, 43, { key: "i" }); if (msgT > 0) DK.fitx(msg, 160, 182, 13, "#a03010", "center", 296, true); else { DK.fitx("いまの 力を ツボに しまって，好きな時に つかえます", 160, 174, 11.5, INK, "center", 296, true); DK.fitx("ブル・ジェット・ドラゴンを しまうと，ふつうの ワリオに 戻ります", 160, 191, 10, "#7c4c1c", "center", 296); }
  }

  // ---- 4．コース ----
  function drawCourse(V) {
    backdrop(); head(V); var g = DS.g, tot = 0; for (var w = 0; w < 7; w++) {
      var y = 29 + w * 23.4, L = LIST.filter(function (c) { return c && c.wo === w; }), done = 0; card(5, y, 310, 21.4, { key: "r" }); g.fillStyle = WC[w]; DK.rr(g, 8, y + 3, 5, 15, 2); g.fill(); DK.fitx(WN[w], 18, y + 5.5, 10.5, INK, "left", 88, true);
      L.forEach(function (c, i) { var x = 111 + i * 25.4, d = cleared(V, c) || D.L.some(function (q) { return q.no === c.no && cleared(V, q); }), cu = live(V) && D.L[V.lv].no === c.no; if (d) done++; DK.card(x, y + 2.5, 23, 16.5, { c: d ? WC[w] : "#fff8e0", c2: d ? mixc(WC[w], "#000000", .3) : "#e8d8a8", line: cu ? "#e01830" : "#8a5420", lw: cu ? 2 : 1, r: 4, flat: true, key: "c" + d + cu }); DK.fitx(String(c.no), x + (c.tr ? 8 : 11.5), y + 5.5, 10, d ? "#fff" : INK, "center", 14, true); if (c.tr) { if (got(V, c.tr)) DK.star(x + 17, y + 10.8, 4.4, "#ffe040"); else icon("k", x + 17, y + 10, .52); } DS.hit("map:" + c.lv, x - 1, y, 25, 22); }); tot += done;
    }
    if (note(194)) return; DK.fitx("クリア " + tot + " / 39", 12, 197, 12, "#ffe04c", "left", 90, true); icon("k", 116, 203, .8); DK.fitx("宝が まだ ある", 125, 198, 10.5, "#ffe8a0", "left", 76, true); DK.star(212, 203, 5, "#ffe040"); DK.fitx("宝を とった", 220, 198, 10.5, "#ffe8a0", "left", 64, true);
  }

  DS.dbg = function () { var V = DS.V, c = D.L[look < 0 ? 7 : look], p = wpos(V); return { live: live(V), lv: V.lv, look: look, pos: p, rg: region(c, p[0], p[1]), pot: save.pot, pow: V.pow, msg: msg, s: c.S && c.S.s, op: c.M ? c.it.filter(function (q) { return opened(c, q); }).length : null }; };
  DS.start({
    assets: { art: "assets/art.png" }, font: { rows: [], daku: "none" },
    init: function (V) { ["mode", "lv", "yh", "yl", "xh", "xl", "pow", "trans", "busy", "act", "hearts", "lives", "c0", "c1", "t0", "t1", "t2", "tr0", "tr1", "cnt", "w0", "w1", "w2", "w3", "w4", "w5", "w6"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); if (DS.q.get("look")) { look = +DS.q.get("look"); lookT = 9999; } if (look < 0) look = 7; },
    update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; [drawMap, drawTreasure, drawPot, drawCourse][tab](V); DK.tabs(TABS, tab, { bg: "#2c1408", on: "#ffe04c", on2: "#f0b020", off: "#6a3890", off2: "#44205f", inkOn: INK, inkOff: "#fff", line: "#fff8", z: 12.5 }); },
    tap: function (id) {
      var V = DS.V; if (!id) return; var q = id.split(":"), k = +q[1], w;
      if (q[0] === "tab") tab = k; else if (q[0] === "near") { if (k && !live(V)) return say("コースの 中で 見られます"); if (k) { look = V.lv; lookT = 0; } near = !!k; cam = null; } else if (q[0] === "st") { var no = D.L[look].no + k; if (no < 1) no = 40; if (no > 40) no = 1; look = LIST[no].lv; lookT = 200; near = false; topR = 0; } else if (q[0] === "map") { look = k; lookT = 260; tab = 0; near = false; topR = 0; topHold = 0; } else if (q[0] === "top") { topR += k * 40; topHold = 120; } else if (q[0] === "tr") sel = sel === k ? -1 : k;
      else if (q[0] === "put") { if ((w = can(V, "+"))) return say(w); var p = pow(V); save.pot.push(["", "g", "b", "j", "d"][p]); persist(); turn(V, p > 1 ? 1 : 0); say("ツボに しまった！"); }
      else if (q[0] === "pot") { var o = save.pot[k]; if (!o) return; if ((w = can(V, o))) return say(w); save.pot.splice(k, 1); persist(); turn(V, POT[o][1]); say("へんしん！"); }
    }
  });
})();
