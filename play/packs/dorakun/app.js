/* 悪魔城すぺしゃる ぼくドラキュラくん：全体図・わざの本・こんだて表（パスワードの控え）
 * 部屋の並びは $D700（16×16．1 部屋 160×128 ドット＝32×32 のかたまりが 5×4）．かたまりの番号は ROM バンク 15，絵の組み合わせは ROM バンク 5 か $C020〜．絵そのものは VRAM から読む */
(function () {
  "use strict";
  var K = window.DK, W = 320, D = window.DORAKUN || { room: "", block: "", word: [], mask: [], name: [] }, R15 = b64(D.room), R5 = b64(D.block), TABS = ["マップ", "わざ", "こんだて"];
  var TONE = [["#f6f0ff", "#b8a0d8", "#5c4490", "#180c30"], ["#f0fcf0", "#a0d088", "#3c7848", "#0c2418"], ["#fff4e4", "#e8b888", "#985038", "#2c1018"], ["#eefaff", "#98c8e8", "#386898", "#0c1c38"], ["#f4f0ff", "#a8a8e0", "#4848a0", "#101040"], ["#fff8e0", "#d8c078", "#806030", "#281808"], ["#f0fff8", "#90d0c0", "#307878", "#082830"], ["#fff0f0", "#e0a0a8", "#983850", "#300818"]];
  var MOVE = ["大きな 弾を うつ", "何発も まとめて うつ", "3つ とび出す", "1発 まっすぐ とばす", "コーモリに なって 空を とぶ", "", "名前の とおり，さかさまに", "かさを 前に 出す"], NAME = ["ノーマル", "ホーミング", "とつげき", "さくれつ", "コーモリ", "", "さかさ", "かさ"];
  var tab = +(DS.q.get("tab") || 0), cur = null, busy = false, wb = false, who = null, age = 0, stay = 0, last = "", cam = null, sel = -1;
  var save = Object.assign({ menu: {}, last: 0 }, DS.load("dorakun_ds", {})); function persist() { DS.save("dorakun_ds", save); }
  function b64(s) { var q = atob(s || ""), a = new Uint8Array(q.length); for (var i = 0; i < q.length; i++) a[i] = q.charCodeAt(i); return a; }
  function rgb(h) { return (0xFF000000 | parseInt(h.substr(5, 2), 16) << 16 | parseInt(h.substr(3, 2), 16) << 8 | parseInt(h.substr(1, 2), 16)) >>> 0; }
  function live(V) { return V.sc === 5 && V.st >= 1 && V.st <= 8 && R15.length > 0; }
  function show(V) { return live(V) || V.sc === 6 && !!cur; }
  function tone(V) { return TONE[(V.st - 1) & 7].map(rgb); } function bcd(v) { return (v >> 4) * 10 + (v & 15); }
  function mask(V) { var m = D.mask[V.st - 1]; return m && V.rm < 8 ? m[V.rm] : 1; }
  function px(V) { return V.sx * 160 + V.cx; } function py(V) { return V.sy * 128 + V.cy; }

  // ---- 全体図 ----
  // いまいる部屋と つながっている部屋だけを残す（同じ場所の番号に，離れた部屋が いくつか入っている）
  function island(a, V) {
    var m = new Uint8Array(256), s = V.sy * 16 + V.sx & 255, st = [], i; if (!a[s]) { [1, 16, 17].forEach(function (d) { if (!a[s] && a[s + d & 255]) s = s + d & 255; }); } if (!a[s]) return a; st.push(s); m[s] = a[s];
    while (st.length) { i = st.pop(); [[i & 15 ? i - 1 : -1], [(i & 15) < 15 ? i + 1 : -1], [i - 16], [i < 240 ? i + 16 : -1]].forEach(function (q) { q = q[0]; if (q >= 0 && a[q] && !m[q]) { m[q] = a[q]; st.push(q); } }); } return m;
  }
  function inside(V) { var i = V.sy * 16 + V.sx & 255; return cur.m[i] || cur.m[i + 1 & 255] || cur.m[i + 16 & 255]; }
  function read(V) {
    if (busy) return; busy = true; var key = V.st + "/" + V.rm; VR.many([[0xD700, 256], [0xC020, 0xE60], [VR.VRAM, 0x1800], [0xFF40, 1], [0xFF47, 1], [0xCAD0, 4]], function (a) {
      busy = false; if (!a || !live(DS.V) || DS.V.st + "/" + DS.V.rm !== key) return; var m = island(a[0], DS.V), i, x, y, j, q, sum = 0; for (i = 0; i < 256; i++) sum = (sum * 31 + m[i]) | 0; for (i = 0; i < 0x1800; i += 7) sum = (sum * 31 + a[2][i]) | 0; if (cur && cur.key === key && cur.sum === sum) return; if (!a[4][0] || a[4][0] === 255) return;
      var x0 = 16, x1 = 0, y0 = 16, y1 = 0, spec = V.st === 3 && V.rm >= 1 && V.rm <= 3; for (i = 0; i < 256; i++) if (m[i]) { x = i & 15; y = i >> 4; x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); } if (x1 <= x0) return;
      var p = VR.pic((x1 - x0) * 160, (y1 - y0) * 128), pal = VR.shade(a[4][0], tone(V)), hi = a[3][0] & 16, P = a[5][2] | a[5][3] << 8, M = a[5][0] | a[5][1] << 8;
      for (y = y0; y < y1; y++) for (x = x0; x < x1; x++) { var v = m[y * 16 + x]; if (!v) continue; var n = spec ? v & 31 | (v & 128) >> 2 : v & 31; for (j = 0; j < 20; j++) { var b = R15[(P + n * 20 + j) & 0x3FFF], src = b >= 0x76 ? R5 : a[1], o = b >= 0x76 ? (M + (b - 0x76) * 16) & 0x3FFF : (b + (b & 0xF8)) * 16; for (q = 0; q < 16; q++) { var t = src[o + q] || 0; VR.gb(p, a[2], (hi || t > 127 ? t : t + 256) * 16, pal, (x - x0) * 160 + j % 5 * 32 + (q & 3) * 8, (y - y0) * 128 + (j / 5 | 0) * 32 + (q >> 2) * 8); } } }
      cur = { key: key, sum: sum, c: p.done(), x: x0 * 160, y: y0 * 128, w: (x1 - x0) * 160, h: (y1 - y0) * 128, m: m, x0: x0, y0: y0 };
    });
  }
  function people(V) {
    if (wb) return; wb = true; VR.many([[0xFE00, 160], [VR.VRAM, 0x1000], [0xFF48, 2], [0xCAC5, 2], [0xCACC, 2], [0xFF40, 1], [0xC00F, 6]], function (a) {
      wb = false; if (!a || !live(DS.V)) return; var p = VR.pic(160, 124), o = a[0], tn = tone(V), pal = [VR.shade(a[2][0], tn), VR.shade(a[2][1], tn)], tall = a[5][0] & 4;
      for (var i = 39; i >= 0; i--) { var y = o[i * 4] - 16, x = o[i * 4 + 1] - 8, n = o[i * 4 + 2], f = o[i * 4 + 3]; if (y <= -16 || y >= 122 || x <= -8 || x >= 160) continue; if (tall) { n &= 254; VR.gb(p, a[1], (n + (f & 64 ? 1 : 0)) * 16, pal[f >> 4 & 1], x, y, f & 32, f & 64, true); VR.gb(p, a[1], (n + (f & 64 ? 0 : 1)) * 16, pal[f >> 4 & 1], x, y + 8, f & 32, f & 64, true); } else VR.gb(p, a[1], n * 16, pal[f >> 4 & 1], x, y, f & 32, f & 64, true); }
      who = { c: p.done(), x: a[3][1] * 160 + a[3][0], y: a[4][1] * 128 + a[4][0], hx: a[6][5], hy: a[6][0] };
    });
  }
  function note(V) { var w = D.word[V.st * 2]; if (V.st > 1 && V.st < 9 && w && (!save.menu[V.st] || save.last !== V.st)) { save.menu[V.st] = w; save.last = V.st; persist(); } }
  function update(V) {
    age++; var on = live(V), k = V.st + "/" + V.rm; stay = on && last === k ? stay + 1 : 0; last = k; if (!on && V.sc !== 6) who = null; if (V.sc !== 5) { if (V.sc !== 6) cur = null; if (V.sc === 7) note(V); return; } if (!on) return; if (cur && (cur.key !== k || !inside(V))) { cur = null; cam = null; }
    if (stay > 3 && (!cur || age % 15 === 0)) read(V); if (tab === 0 && cur) people(V);
    if (stay > 10) note(V);
  }

  // ---- 飾り ----
  function bat(cx, cy, s, c, t) { var g = DS.g, f = Math.sin(DS.tick * 0.25 + (t || 0)) * 0.5; g.save(); g.translate(cx, cy); g.scale(s, s); g.fillStyle = c; g.beginPath(); g.moveTo(0, -3); g.lineTo(2, -5); g.lineTo(3, -2); g.quadraticCurveTo(9, -7 + f * 6, 15, -4 + f * 9); g.quadraticCurveTo(11, 0, 10, 3); g.quadraticCurveTo(7, 0, 5, 3); g.lineTo(0, 5); g.lineTo(-5, 3); g.quadraticCurveTo(-7, 0, -10, 3); g.quadraticCurveTo(-11, 0, -15, -4 + f * 9); g.quadraticCurveTo(-9, -7 + f * 6, -3, -2); g.lineTo(-2, -5); g.closePath(); g.fill(); g.restore(); }
  function night() { K.put("night", 0, 0, W, 240, function (g) { g.fillStyle = K.grad(g, 0, 0, 0, 214, ["#1c1040", "#4c2c70", "#8c4878"]); g.fillRect(0, 0, W, 240); g.fillStyle = "#fff0b8"; g.beginPath(); g.arc(272, 58, 26, 0, 7); g.fill(); g.fillStyle = "rgba(200,170,110,.35)"; [[264, 50, 5], [280, 66, 7], [282, 48, 3]].forEach(function (c) { g.beginPath(); g.arc(c[0], c[1], c[2], 0, 7); g.fill(); }); for (var i = 0; i < 40; i++) { g.fillStyle = "rgba(255,255,255," + (0.3 + (i % 5) * 0.12) + ")"; g.fillRect((i * 97) % 320, 26 + (i * 53) % 120, 1, 1); } g.fillStyle = "#140a2c"; g.beginPath(); g.moveTo(0, 214); [[0, 176], [18, 176], [18, 150], [27, 128], [36, 150], [36, 172], [60, 172], [60, 186], [110, 186], [130, 178], [180, 190], [230, 182], [262, 188], [262, 160], [271, 138], [280, 160], [280, 178], [320, 178], [320, 214]].forEach(function (p) { g.lineTo(p[0], p[1]); }); g.fill(); g.fillStyle = "#ffd860"; [[25, 156], [269, 166], [44, 180]].forEach(function (p) { g.fillRect(p[0], p[1], 4, 6); }); }); }
  function heart(x, y, on) { var g = DS.g; g.fillStyle = "#200818"; g.beginPath(); g.moveTo(x, y + 6.4); g.bezierCurveTo(x - 9.5, y - 1, x - 5, y - 7.5, x, y - 3); g.bezierCurveTo(x + 5, y - 7.5, x + 9.5, y - 1, x, y + 6.4); g.fill(); g.fillStyle = on ? "#f04068" : "#6c5078"; g.beginPath(); g.moveTo(x, y + 4.6); g.bezierCurveTo(x - 7, y - 1, x - 4, y - 5.4, x, y - 1.8); g.bezierCurveTo(x + 4, y - 5.4, x + 7, y - 1, x, y + 4.6); g.fill(); }
  function head(V) {
    var g = DS.g; g.fillStyle = K.grad(g, 0, 0, 0, 24, ["#5c2050", "#2c1038"]); g.fillRect(0, 0, W, 24); g.fillStyle = "#f0b840"; g.fillRect(0, 23, W, 1.2); bat(20, 12, 0.8, "#f0b840"); K.txt(show(V) ? "STAGE " + V.st : "ぼくドラキュラくん", 40, 5, 14, "#fff4d8", "left", "#200818", 3.2);
    if (!show(V)) return; for (var i = 0; i < Math.min(5, V.max); i++) heart(146 + i * 15, 12, i < V.hp); g.fillStyle = "#200818"; g.beginPath(); g.arc(238, 12, 6.6, 0, 7); g.fill(); g.fillStyle = "#ffd048"; g.beginPath(); g.arc(238, 12, 5.2, 0, 7); g.fill(); g.fillStyle = "#b07818"; g.fillRect(237, 9, 2, 6); K.fitx("×" + (bcd(V.c0) + (V.c1 & 15) * 100), 247, 5.5, 12, "#fff4d8", "left", 34, true); K.fitx("P×" + bcd(V.lives), 312, 5.5, 12, "#ffc8d8", "right", 32, true);
  }
  function tabs() { K.tabs(TABS, tab, { on: "#fff0d0", on2: "#f0b840", off: "#5c3070", off2: "#2c1038", inkOn: "#80203c", inkOff: "#f0dcff", bg: "#180820", line: "#180820", z: 13 }); }
  function panel(x, y, w, h, c) { var g = DS.g; K.rr(g, x, y, w, h, 6); g.fillStyle = c || "#fff6e0"; g.fill(); g.strokeStyle = "#301030"; g.lineWidth = 1.6; g.stroke(); }

  // ---- マップ ----
  var VX = 4, VY = 28, VW = 312, VH = 128, Z = 0.625;
  function drawMap(V) {
    var g = DS.g; night(); head(V); if (!show(V) || !cur) { bat(70 + Math.sin(DS.tick * 0.05) * 14, 60, 1.6, "#0c0418"); bat(200, 48 + Math.cos(DS.tick * 0.07) * 8, 1.1, "#0c0418", 2); panel(34, 88, 252, 66); K.wrap(live(V) ? "地図を ひろげています…" : V.sc === 7 && V.st > 1 ? "パスワードは 右の「こんだて」に 書いておきました．" : "ステージが はじまると，いまいる 場所の 全体図が ここに 出ます．", 50, 102, 220, 12.5, "#502040", 18); return; }
    var vw = VW / Z, vh = VH / Z, tx = px(V) - cur.x + (who ? who.hx : 80) - vw / 2, ty = py(V) - cur.y + (who ? who.hy : 70) - vh / 2; tx = cur.w <= vw ? (cur.w - vw) / 2 : Math.max(0, Math.min(cur.w - vw, tx)); ty = cur.h <= vh ? (cur.h - vh) / 2 : Math.max(0, Math.min(cur.h - vh, ty));
    if (!cam || Math.abs(cam[0] - tx) + Math.abs(cam[1] - ty) > 500) cam = [tx, ty]; cam[0] += (tx - cam[0]) * 0.3; cam[1] += (ty - cam[1]) * 0.3; var ox = Math.round(cam[0] * 3 * Z) / (3 * Z), oy = Math.round(cam[1] * 3 * Z) / (3 * Z);
    g.fillStyle = "#f0b840"; g.fillRect(VX - 2, VY - 2, VW + 4, VH + 4); g.fillStyle = TONE[(V.st - 1) & 7][3]; g.fillRect(VX, VY, VW, VH); g.save(); g.beginPath(); g.rect(VX, VY, VW, VH); g.clip(); g.imageSmoothingEnabled = false; g.drawImage(cur.c, VX - ox * Z, VY - oy * Z, cur.w * Z, cur.h * Z);
    if (who) { var wx = VX + (who.x - cur.x - ox) * Z, wy = VY + (who.y - cur.y - oy) * Z; g.drawImage(who.c, wx, wy, 160 * Z, 124 * Z); g.strokeStyle = "rgba(255,216,96,.95)"; g.lineWidth = 1.4; g.strokeRect(wx, wy, 160 * Z, 124 * Z); } g.restore();
    // 下：この場所の ぜんぶ
    var bw = 216, bh = 46, bx = 6, by = 162; panel(bx - 2, by - 2, bw + 4, bh + 4, "#180820"); var s = Math.min(bw / cur.w, bh / cur.h, 0.36), mx = bx + (bw - cur.w * s) / 2, my = by + (bh - cur.h * s) / 2; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(cur.c, mx, my, cur.w * s, cur.h * s); g.strokeStyle = "rgba(255,216,96,.9)"; g.lineWidth = 1; g.strokeRect(Math.max(mx, mx + ox * s), Math.max(my, my + oy * s), Math.min(cur.w, vw) * s, Math.min(cur.h, vh) * s);
    var hx = mx + (px(V) - cur.x + (who ? who.hx : 80)) * s, hy = my + (py(V) - cur.y + (who ? who.hy : 70)) * s; g.fillStyle = "#fff"; g.beginPath(); g.arc(hx, hy, 3.4 + K.pulse(16), 0, 7); g.fill(); g.fillStyle = "#f02050"; g.beginPath(); g.arc(hx, hy, 2.5, 0, 7); g.fill();
    panel(230, 160, 84, 50); K.fitx("いまの わざ", 272, 163, 9, "#907080", "center", 76); label(V.wp & 7, 238, 176, 2.1); K.fitx("SELECTで かえる", 272, 196, 9, "#502040", "center", 78);
  }
  // ---- わざ ----
  var pics = {}; function label(k, x, y, s) { if (!pics[k]) { var d = b64(D.name[k]), p = VR.pic(32, 8), c = [0, rgb("#e8a030"), rgb("#601838"), rgb("#601838")]; c[0] = rgb("#fff6e0"); for (var i = 0; i < 4; i++) VR.gb(p, d, i * 16, c, i * 8, 0); pics[k] = p.done(); } DS.g.imageSmoothingEnabled = false; DS.g.drawImage(pics[k], x, y, 32 * s, 8 * s); }
  function drawMove(V) {
    var g = DS.g, on = live(V), m = mask(V), order = [0, 1, 2, 3, 4, 6, 7], c = V.wp & 7; night(); head(V); var step = {}, k = c, n = 0; if (on) for (var i = 0; i < 8; i++) { k = (k + 1) & 7; if (m >> k & 1) { n++; if (k !== c) step[k] = n; } }
    order.forEach(function (k, i) { var y = 29 + i * 22.6, ok = on && m >> k & 1, now = on && k === c; panel(8, y, 304, 20.4, now ? "#ffe890" : ok ? "#fff6e0" : "#8c7c98"); if (ok) { label(k, 14, y + 2.6, 1.9); K.fitx(MOVE[k], 84, y + 3.6, 11.5, "#402038", "left", 150, true); K.fitx(now ? "いま これ" : "SELECT " + step[k] + " かい", 304, y + 3.8, 11, now ? "#c02048" : "#705068", "right", 66, true); } else { K.fitx("？？？", 44, y + 3.6, 12, "#e8dcf0", "center", 60, true); K.fitx(on ? "ここでは まだ 使えない" : "ステージの 中で わかる", 84, y + 4, 11, "#e8dcf0", "left", 150); } }); K.txt("Bを おしつづけて はなすと 出る", 160, 189, 11.5, "#fff4d8", "center", "#200818", 3);
  }
  // ---- こんだて（パスワード） ----
  function dish(cx, cy, s, on) { var g = DS.g; g.save(); g.translate(cx, cy); g.scale(s, s); g.fillStyle = "#fff"; g.strokeStyle = "#503048"; g.lineWidth = 1; g.beginPath(); g.ellipse(0, 4, 12, 4.5, 0, 0, 7); g.fill(); g.stroke(); if (on) { g.fillStyle = "#c8a060"; g.beginPath(); g.arc(0, 2, 8, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); g.strokeStyle = "rgba(120,80,100,.6)"; for (var i = -1; i < 2; i++) { var q = Math.sin(DS.tick * 0.12 + i) * 1.5; g.beginPath(); g.moveTo(i * 4, -8); g.quadraticCurveTo(i * 4 + q, -11, i * 4, -14); g.stroke(); } } g.restore(); }
  function drawMenu(V) {
    var g = DS.g; night(); head(V); K.put("board", 8, 28, 304, 184, function (g) { K.rr(g, 0, 0, 304, 182, 6); g.fillStyle = "#6c3c20"; g.fill(); K.rr(g, 5, 5, 294, 172, 4); g.fillStyle = "#fff8e4"; g.fill(); g.strokeStyle = "#c89868"; g.lineWidth = 1; g.strokeRect(9.5, 9.5, 285, 163); }); K.fitx("こんだて", 160, 40, 16, "#80203c", "center", 200, true); var any = false;
    for (var s = 2; s <= 8; s++) { var i = s - 2, x = i < 4 ? 22 : 166, y = 64 + (i & 3) * 30, w = save.menu[s]; if (w) any = true; if (s === save.last && w) { K.rr(g, x - 3, y - 3, 138, 28, 5); g.fillStyle = "#ffe48c"; g.fill(); } K.fitx("STAGE " + s, x + 2, y + 5, 11, "#907080", "left", 50, true); dish(x + 64, y + 11, 0.8, !!w); K.fitx(w || "？", x + 80, y + 2, 16, w ? "#402030" : "#c8b8b0", "left", 54, true); }
    K.fitx(any ? "「とちゅうから スタート」で この 料理を 入れてね" : "あたらしい ステージに つくと，パスワードを ここに 書いておくよ", 160, 188, 11, "#80506c", "center", 272, true);
  }

  DS.start({
    assets: {}, init: function (V) { ["sc", "sub", "st", "rm", "lives", "max", "c0", "c1", "hp", "wp", "cx", "sx", "cy", "sy"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); }, update: update,
    draw: function (g, V) { [drawMap, drawMove, drawMenu][tab](V); tabs(); }, tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); }
  });
})();
