/* ミロンの迷宮組曲（ゲームボーイ）：部屋の全体図・城・どうぐ
 * 部屋の升目は $C990（幅 $D482×13，高さ $D483×13），4 枚の絵の組は $D4B0．かくれた物の場所は ROM の表（build.py） */
(function () {
  "use strict";
  var K = window.DK, W = 320, D = window.MILON || { hid: [], icon: [], castle: [] }, TABS = ["へや", "しろ", "どうぐ"], INK = "#2c2048", RED = "#d83058";
  var TONE = [["#fff6e0", "#e8bc88", "#a05c40", "#381828"], ["#eefcf0", "#9cd8a8", "#3c8468", "#102c34"], ["#fff0f4", "#f0a8bc", "#a84878", "#341034"], ["#f0f6ff", "#a0c0f0", "#4c68b0", "#141c48"], ["#fffbe0", "#e8d070", "#947428", "#30200c"], ["#f6f0ff", "#c4a8e8", "#6c489c", "#201038"], ["#eafcff", "#90d4e0", "#2c7c94", "#08283c"]], NIGHT = ["#f0f4ff", "#98a8d8", "#485890", "#101430"], DAY = ["#f4f6ff", "#d8b890", "#906850", "#301c30"];
  var ITEM = [["ばねのくつ", "ばねの ある所で 高く とべる", "#f07850"], ["ちぢみ薬", "ボグに さわると 体が 小さくなる", "#58c8e0"], ["ランプ", "暗い部屋が 明るくなる", "#f0c040"], ["火ふせぎの服", "火の 部屋で 役に立つ", "#e05848"], ["ハンマー", "外の かくれた扉から はいれる", "#a0a8b8"], ["のこぎり", "窓から 城に はいれる", "#c89058"], ["羽", "体が 軽くなり エレベーターに 乗れる", "#70b8f0"], ["剣", "シャボン玉が 強くなる", "#8890e0"], ["見える薬", "見えない物が 見えるようになる", "#a878d8"], ["かさ", "ゆっくり 落ちることが できる", "#f080a8"], ["とびあがりぐつ", "いつでも どこでも 高く とべる", "#58c070"], ["水", "火を 消すことが できる", "#4898e8"]];
  var SHOP = [[0, 12, "部屋1の かくし扉"], [1, 4, "城の外 1階の まん中"], [0, 8, "部屋2の かくし扉"], [2, 40, "部屋2の 右がわ"], [2, 14, "部屋3の かくし扉"], [3, 16, "部屋4の 右がわ"], null, [4, 0, "暗い 奥の部屋"], [5, 0, "城の外 1階の 上"], [8, 32, "城の外 高い所の まん中"], [6, 30, "部屋5の かくし扉"], [9, 35, "部屋6の かくし扉"], [7, 40, "部屋7の かくし扉"], [10, 50, ""], [11, 0, "縦に長い 奥の部屋"]];
  var tab = +(DS.q.get("tab") || 0), cur = null, busy = false, wb = false, who = null, age = 0, stay = 0, last = "", cam = GK.camera(), hint = 0, castle = null, sel = -1, bmax = 0, dmg = 0, lastHp = 0, took = [0, 0, 0];
  try { var cs = DS.load("milongb_castle", null); if (cs) { castle = new Image(); castle.src = cs; } } catch (e) {}
  function live(V) { return V.mode === 3 || V.mode === 9; } function bit(lo, hi, k) { return (k < 8 ? lo : hi) >> (k & 7) & 1; }
  function tone(V) { return GK.tone(V.mode === 9 ? DAY : V.mode === 5 || V.mode === 7 ? NIGHT : TONE[V.room] || NIGHT); }
  function camx(V) { return V.cx + V.cxh * 256 + 16; } function camy(V) { return V.cy + V.cyh * 256; }
  function rname(k) { return k < 7 ? "部屋 " + (k + 1) : k === 14 ? "部屋 1" : "奥の 部屋"; }
  function has(V, i) { return i < 8 ? V.it0 >> i & 1 : V.it1 >> (i - 8) & 1; }

  // ---- 読みこみ ----
  function read(V) {
    if (busy) return; busy = true; var key = V.mode + "/" + V.room, w = V.w * 13, h = V.mode === 9 ? 26 : V.h * 13; if (w < 13 || w > 39 || h < 13 || h > 65 || w * h > 1600) { busy = false; return; }
    VR.many([[0xC990, w * h], [0xD4B0, 256], [VR.VRAM, 0x1800], [0xFF40, 1], [0xFF47, 1], [0xDF59 + Math.min(V.room, 13) * 3, 3]], function (a) {
      busy = false; var U = DS.V; if (!a || !live(U) || U.mode + "/" + U.room !== key || !a[4][0]) return; took = a[5]; var i, sum = a[4][0]; for (i = 0; i < w * h; i++) sum = (sum * 31 + a[0][i]) | 0; for (i = 0; i < 0x1800; i += 5) sum = (sum * 31 + a[2][i]) | 0; if (cur && cur.key === key && cur.sum === sum) return;
      var p = VR.pic(w * 16, h * 16), pal = VR.shade(a[4][0], tone(U)), hi = a[3][0] & 16; for (i = 0; i < w * h; i++) for (var j = 0; j < 4; j++) { var t = a[1][(a[0][i] & 63) * 4 + j]; VR.gb(p, a[2], (hi || t > 127 ? t : t + 256) * 16, pal, i % w * 16 + (j & 1) * 8, (i / w | 0) * 16 + (j >> 1) * 8); }
      cur = { key: key, sum: sum, c: p.done(), w: w * 16, h: h * 16, m: a[0], n: w };
      if (V.mode === 9) { castle = cur.c; try { DS.save("milongb_castle", cur.c.toDataURL()); } catch (e) {} }
    });
  }
  function people(V) { if (wb) return; wb = true; GK.people(tone(V), function (a) { wb = false; if (a) who = { c: a.c, x: camx(V), y: camy(V), hx: V.px, hy: V.py }; }, { bottom: 136 }); }
  function update(V, first) {
    age++; var k = V.mode + "/" + V.room; stay = k === last ? stay + 1 : 0; last = k; if (stay === 0) { who = null; hint = 0; if (V.mode !== 6) { cur = null; cam.reset(); } bmax = 0; } if (hint > 0) hint--;
    if (live(V) && stay > 5 && (!cur || age % 12 === 0)) read(V); if ((live(V) && cur || V.mode === 5) && stay > 5 && tab === 0) people(V);
    if (V.mode === 5 && V.boss < 7 && stay > 5) { if (V.bhp > bmax) { bmax = V.bhp; dmg = 0; } else if (V.bhp < lastHp && lastHp - V.bhp < 20) dmg = lastHp - V.bhp; } lastHp = V.bhp;
  }

  // ---- 飾り ----
  function bub(g, x, y, r) { g.fillStyle = "rgba(255,255,255,.28)"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = Math.max(0.6, r * 0.1); g.stroke(); g.beginPath(); g.arc(x - r * 0.3, y - r * 0.35, r * 0.28, 0, 7); g.fillStyle = "rgba(255,255,255,.9)"; g.fill(); }
  function back() { K.put("bk", 0, 0, W, 240, function (g) { g.fillStyle = K.grad(g, 0, 0, W, 240, ["#8068c8", "#b080cc", "#f0a8b8"]); g.fillRect(0, 0, W, 240); g.strokeStyle = "rgba(255,255,255,.22)"; g.lineWidth = 1; for (var q = 0; q < 3; q++) for (var i = 0; i < 5; i++) { g.beginPath(); for (var x = 0; x <= W; x += 8) g.lineTo(x, 44 + q * 70 + i * 6 + Math.sin(x * 0.02 + q) * 8); g.stroke(); } }); for (var i = 0; i < 9; i++) bub(DS.g, (i * 79 + Math.sin((DS.tick + i * 30) * 0.03) * 10) % W, 226 - (DS.tick * (0.4 + i % 3 * 0.15) + i * 47) % 210, 3 + i % 4 * 2); }
  function note(x, y, s, c) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = c; g.beginPath(); g.ellipse(-3, 4, 2.6, 2, -0.4, 0, 7); g.ellipse(4, 2.6, 2.6, 2, -0.4, 0, 7); g.fill(); g.fillRect(-1.2, -5, 1.2, 9); g.fillRect(5.6, -6.4, 1.2, 9); g.beginPath(); g.moveTo(-1.2, -5); g.lineTo(6.8, -6.4); g.lineTo(6.8, -3.6); g.lineTo(-1.2, -2.2); g.fill(); g.restore(); }
  function keyi(x, y, s, c) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.arc(-3, 0, 2.6, 0, 7); g.moveTo(-0.4, 0); g.lineTo(6.5, 0); g.moveTo(3.6, 0); g.lineTo(3.6, 3); g.moveTo(6, 0); g.lineTo(6, 3.4); g.stroke(); g.restore(); }
  function comb(x, y, s, c) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = c; [[0, -3], [-3.4, 2.6], [3.4, 2.6]].forEach(function (p) { g.beginPath(); for (var i = 0; i < 6; i++) g.lineTo(p[0] + 3.4 * Math.sin(i * Math.PI / 3), p[1] + 3.4 * Math.cos(i * Math.PI / 3)); g.fill(); }); g.restore(); }
  function bee(x, y, s, c) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "rgba(255,255,255,.9)"; g.beginPath(); g.ellipse(-1, -4, 2.2, 3.6, -0.5, 0, 7); g.ellipse(2.4, -4, 2.2, 3.6, 0.5, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.ellipse(0, 1, 5.4, 3.8, 0, 0, 7); g.fill(); g.fillStyle = "#302010"; g.fillRect(-2, -2.4, 1.6, 6.8); g.fillRect(1.4, -2.2, 1.6, 6.4); g.restore(); }
  function coin(x, y, r) { var g = DS.g; g.fillStyle = "#7c4c08"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = "#ffd040"; g.beginPath(); g.arc(x, y, r * 0.8, 0, 7); g.fill(); g.fillStyle = "#a86c10"; g.fillRect(x - r * 0.14, y - r * 0.45, r * 0.28, r * 0.9); }
  function doori(x, y, s, c) { var g = DS.g; g.fillStyle = "#fff"; g.fillRect(x - 6 * s, y - 8 * s, 12 * s, 16 * s); g.fillStyle = c; g.fillRect(x - 4.8 * s, y - 6.8 * s, 9.6 * s, 14.8 * s); g.fillStyle = "#fff"; g.beginPath(); g.arc(x + 2.6 * s, y + 0.6 * s, 1.1 * s, 0, 7); g.fill(); }
  function card(x, y, w, h, c, a) { var g = DS.g; g.save(); g.shadowColor = "rgba(30,10,60,.4)"; g.shadowBlur = 5; g.shadowOffsetY = 2; K.rr(g, x, y, w, h, 7); g.fillStyle = c || "rgba(255,252,244,.95)"; g.fill(); g.restore(); }
  function head(V, s) {
    var g = DS.g, i; g.fillStyle = K.grad(g, 0, 0, 0, 24, ["#4c3888", "#332060"]); g.fillRect(0, 0, W, 24); g.fillStyle = "#f8c860"; g.fillRect(0, 23, W, 1); note(14, 13, 1.3, "#f8c860"); K.txt(s, 28, 4.5, 14, "#fff6e0", "left", "#201040", 3);
    if (!live(V) && V.mode !== 5 && V.mode !== 7 && V.mode !== 6) return; var n = Math.min(16, V.max); var q = n > 9 ? 5 : 8; for (i = 0; i < n; i++) { g.fillStyle = "#180c30"; g.fillRect(258 - (n - i) * q, 6, q - 1, 12); g.fillStyle = i < V.hp ? (V.hp <= 2 && DS.tick & 8 ? "#ff5070" : "#70e0a0") : "#584878"; g.fillRect(259 - (n - i) * q, 7, q - 3, 10); } coin(272, 12, 6.5); K.fitx("$" + V.money, 282, 5, 13, "#fff6e0", "left", 34, true);
  }
  function tabs() { K.tabs(TABS, tab, { on: "#fff6e0", on2: "#f8d890", off: "#6c50a8", off2: "#402c78", inkOn: "#a02860", inkOff: "#f0e4ff", bg: "#241444", line: "#241444", z: 13 }); }

  // ---- へや ----
  var VX = 6, VY = 29, VS = 181, Z = VS / 416;
  function spot(x, y, r, fn) { var g = DS.g, q = K.pulse(18); g.strokeStyle = "rgba(255,255,255," + (0.5 + q * 0.5) + ")"; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, r + 1.5 + q * 1.5, 0, 7); g.stroke(); g.fillStyle = "rgba(60,30,100,.72)"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); fn(x, y); }
  function open(V, c) { var h = D.hid[V.room]; return cur && c && cur.m[c[1] * cur.n + c[0]]; }
  function ndoor(V, d) { var m = cur.m[d[1] * cur.n + d[0]]; return m === 7; }
  function drawRoom(V) {
    var g = DS.g, out = V.mode === 9; back(); head(V, live(V) ? out ? "お城の 外" : rname(V.room) : V.mode === 5 ? "番人の 部屋" : V.mode === 7 ? "お店" : "ミロンの 迷宮組曲"); if (V.mode === 5) return drawBoss(V); if (V.mode === 7) return drawShop(V);
    if (!live(V) || !cur) { card(36, 84, 248, 66); note(60, 117, 2.4, "#a060c8"); K.wrap(V.mode === 6 && cur && V.hp ? "音符を あつめて！ たくさん とると お金に なります．" : live(V) ? "部屋の 図を ひろげています…" : "ゲームを はじめると，いまいる 部屋の 全体図が ここに 出ます．", 84, 100, 186, 12.5, INK, 18); return; }
    var z = cur.w < 300 ? 0.62 : Z, vw = VS / z, wx = camx(V) + V.px, wy = camy(V) + V.py, c = cam.go(wx, wy, vw, vw, cur.w, cur.h), X = function (x) { return VX + (x - c[0]) * z; }, Y = function (y) { return VY + (y - c[1]) * z; };
    g.fillStyle = "#fff6e0"; g.fillRect(VX - 3, VY - 3, VS + 6, VS + 6); g.fillStyle = out ? "#7cb8f0" : "#180c28"; g.fillRect(VX, VY, VS, VS); g.save(); g.beginPath(); g.rect(VX, VY, VS, VS); g.clip(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(cur.c, X(0), Y(0), cur.w * z, cur.h * z);
    var h = out ? null : D.hid[V.room], C = function (p, fn, r) { if (p) spot(X(p[0] * 16 + 8), Y(p[1] * 16 + 8), r || 6.5, fn); };
    if (hint > 0 && h) {
      h.m.forEach(function (p, i) { if (!(took[i >> 3] >> (i & 7) & 1)) { var q = 2.9 + K.pulse(18) * 0.7; coin(X(p[0] * 16 + 8), Y(p[1] * 16 + 8), q); } });
      if (h.honey && !bit(V.hon0, V.hon1, V.room)) C(h.honey, function (x, y) { comb(x, y, 0.8, "#ffb020"); }); if (h.bee && !bit(V.bee0, V.bee1, V.room)) C(h.bee, function (x, y) { bee(x, y, 0.8, "#ffd830"); }); if (h.note && V.room < 7 && !(V.mus >> V.room & 1)) C(h.note, function (x, y) { note(x, y, 0.8, "#ff90c0"); });
      if (h.key && !(V.keys >> V.room & 1)) C([(h.key[0] + 16) / 16 - 0.5, h.key[1] / 16 - 0.5], function (x, y) { keyi(x - 1, y - 1, 0.75, "#ffe050"); });
      h.door.forEach(function (d) { if (!ndoor(V, d)) C(d, function (x, y) { doori(x, y, 0.52, d[2] ? "#3898d8" : "#d84060"); }); });
    }
    if (h && !hint) h.door.forEach(function (d) { if (ndoor(V, d)) C(d, function (x, y) { doori(x, y, 0.52, d[2] ? "#3898d8" : "#d84060"); }); }); if (h && V.key === 1 && h.key) C([(h.key[0] + 16) / 16 - 0.5, h.key[1] / 16 - 0.5], function (x, y) { keyi(x - 1, y - 1, 0.75, "#ffe050"); });
    if (out && hint > 0) D.castle.forEach(function (d) { spot(X(d[0] * 16 + 8), Y(d[1] * 16 + 8), 7.5, function (x, y) { if (d[2] === 0) K.fitx(d[3] < 7 ? "" + (d[3] + 1) : "奥", x, y - 5, 10, "#fff", "center", 13, true); else if (d[2] === 2) coin(x, y, 5); else crown(x, y, 0.8); }); });
    if (who) { g.imageSmoothingEnabled = true; g.drawImage(who.c, X(who.x), Y(who.y), 160 * z, 144 * z); g.strokeStyle = "rgba(255,240,140,.9)"; g.lineWidth = 1.2; g.strokeRect(X(who.x), Y(who.y), 160 * z, 134 * z); }
    var mx = X(wx), my = Y(wy); g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.arc(mx, my, 8 + K.pulse(16) * 1.6, 0, 7); g.stroke(); g.strokeStyle = RED; g.lineWidth = 1.6; g.stroke(); g.restore();
    side(V, h);
  }
  function crown(x, y, s) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#ffd040"; g.beginPath(); g.moveTo(-6, 4); g.lineTo(-7, -4); g.lineTo(-3, 0); g.lineTo(0, -6); g.lineTo(3, 0); g.lineTo(7, -4); g.lineTo(6, 4); g.fill(); g.restore(); }
  function row(y, icon, s, t, ok) { icon(208, y + 8.5); K.fitx(s, 220, y + 2, 11.5, INK, "left", 54, true); K.fitx(t, 309, y + 2.5, 11, ok ? "#208858" : "#806890", "right", 38, true); }
  function side(V, h) {
    var x = 196, w = 119, g = DS.g; card(x, 27, w, 128);
    if (!h) { K.fitx("あつめた 水晶玉", x + 8, 32, 11, INK, "left", 104, true); for (var i = 0; i < 7; i++) { var on = V.cry >> i & 1; g.fillStyle = on ? K.rad(g, x + 14 + i * 15, 55, 1, 7, ["#ffffff", "#70c8ff", "#3058c0"]) : "#d8ccd8"; g.beginPath(); g.arc(x + 15 + i * 15, 57, 6, 0, 7); g.fill(); } K.wrap("ヒントを さわると，どの扉が どこへ 行くか 分かります．", x + 8, 74, 104, 11, "#5c4878", 15); g.fillStyle = "#8060b8"; K.fitx("1〜7 部屋", x + 8, 120, 10.5, INK, "left", 50, true); coin(x + 72, 126, 5); K.fitx("店", x + 80, 120, 10.5, INK, "left", 14, true); crown(x + 14, 143, 0.8); K.fitx("番人の 部屋", x + 24, 137, 10.5, INK, "left", 80, true); }
    else {
      var n = h.m.length, t = 0; h.m.forEach(function (p, i) { if (took[i >> 3] >> (i & 7) & 1) t++; }); var y = 30;
      if (V.room < 7) { var ok = V.keys >> V.room & 1; row(y, function (a, b) { keyi(a - 1, b, 1, "#d89810"); }, "カギ", ok || V.key === 2 ? "とった" : V.key === 1 ? "出た！" : "まだ", ok || V.key === 2); y += 19; }
      if (V.room < 7 && !(V.keys >> V.room & 1) && !V.key) { g.fillStyle = "#f0e4f4"; K.rr(g, x + 5, y, w - 10, 28, 4); g.fill(); if (V.coins < 4) { for (i = 0; i < 4; i++) { if (i < V.coins) coin(x + 16 + i * 13, y + 9, 5); else { g.strokeStyle = "#b098c0"; g.lineWidth = 1; g.beginPath(); g.arc(x + 16 + i * 13, y + 9, 4.4, 0, 7); g.stroke(); } } K.fitx("あと " + (4 - V.coins) + "こ", x + w - 12, y + 3, 11, RED, "right", 46, true); K.fitx("お金を 4つ とってから…", x + w / 2, y + 16, 9.5, "#604878", "center", w - 16); } else K.wrap("敵を たおすと カギが 出る！", x + 10, y + 3, w - 20, 10.5, RED, 12); y += 31; }
      if (h.honey) { ok = bit(V.hon0, V.hon1, V.room); row(y, function (a, b) { comb(a, b, 0.85, "#f0a020"); }, "はちみつ", ok ? "とった" : "まだ", ok); y += 17; } if (h.bee) { ok = bit(V.bee0, V.bee1, V.room); row(y, function (a, b) { bee(a, b + 1, 0.85, "#ffc820"); }, "ハチ", ok ? "とった" : "まだ", ok); y += 17; } if (h.note && V.room < 7) { ok = V.mus >> V.room & 1; row(y, function (a, b) { note(a - 1, b, 0.95, "#c04088"); }, "音符の箱", ok ? "とった" : "まだ", ok); y += 17; }
      if (n) row(y, function (a, b) { coin(a, b, 5.5); }, "お金", t + "/" + n, t === n);
    }
    var hy = 159; K.btn("hint", x, hy, w, 26, hint > 0 ? "見えているよ…" : out(V) ? "扉の ヒント" : "かくれた物の ヒント", hint > 0, { c: "#e85888", c2: "#b03068", ink: "#fff", on: "#ffe070", on2: "#f0a840", z: 12 }); if (!hint) { bub(g, x + 8, hy + 3, 5); bub(g, x + w - 6, hy + 22, 4); } if (hint > 0) { g.fillStyle = "#fff"; g.fillRect(x + 8, hy + 21, (w - 16) * hint / 150, 2); }
    card(x, 189, w, 22, "rgba(255,252,244,.9)"); if (h && h.door.length) { doori(x + 12, 200, 0.62, "#d84060"); K.fitx("出口", x + 20, 194, 10.5, INK, "left", 32, true); doori(x + 66, 200, 0.62, "#3898d8"); K.fitx("お店", x + 74, 194, 10.5, INK, "left", 36, true); } else K.fitx(h ? "さがしてみよう" : "上は いまの ようす", x + w / 2, 194, 10.5, "#5c4878", "center", w - 12);
  }
  function out(V) { return V.mode === 9; }
  function drawBoss(V) {
    var g = DS.g; g.fillStyle = "#fff6e0"; g.fillRect(8, 30, 206, 178); g.fillStyle = K.grad(g, 0, 32, 0, 206, ["#201848", "#483080"]); g.fillRect(10, 32, 202, 174); if (who) { g.save(); g.beginPath(); g.rect(10, 32, 202, 174); g.clip(); g.imageSmoothingEnabled = false; g.drawImage(who.c, 11, 34, 200, 180); g.restore(); }
    card(220, 30, 94, 178); crown(267, 44, 1.6); K.fitx("番人 " + (V.boss + 1), 267, 56, 15, INK, "center", 80, true); var m = Math.max(bmax, 1), win = V.cry >> V.boss & 1 || !V.bhp && bmax; K.fitx("体力", 267, 78, 10, "#806890", "center", 80); g.fillStyle = "#301848"; K.rr(g, 228, 91, 78, 14, 4); g.fill(); g.fillStyle = V.bhp * 3 < m ? "#ff5070" : "#f0a030"; if (V.bhp) { K.rr(g, 230, 93, 74 * Math.min(1, V.bhp / m), 10, 3); g.fill(); }
    if (win) K.wrap("たおした！ 水晶玉を わすれずに．", 228, 122, 78, 12, "#208858", 17); else { K.fitx("シャボン玉", 267, 116, 11, INK, "center", 80, true); K.fitx("あと " + (dmg ? Math.ceil(V.bhp / dmg) : "?") + " 発", 267, 132, 20, RED, "center", 80, true); K.wrap(dmg ? "ちかくで よく ねらおう" : "1発 当てると，あと 何発か 分かる", 228, 164, 78, 10.5, "#5c4878", 14); }
  }
  // ---- 道具 ----
  var pics = {}; function icon(i, x, y, s, on) { var k = i + (on ? "a" : "b"); if (!pics[k]) { var b = GK.b64(D.icon[i]), c = ITEM[i][2], p = VR.pic(16, 16), t = GK.tone(on ? ["#ffffff", c, "#5c3c60", "#201030"] : ["#d8ccd8", "#c4b8c8", "#b0a4b8", "#a094ac"]); t = [t[3], t[2], t[1], t[0]].reverse(); for (var j = 0; j < 4; j++) VR.gb(p, b, j * 16, t, (j & 1) * 8, (j >> 1) * 8); pics[k] = p.done(); } DS.g.imageSmoothingEnabled = false; DS.g.drawImage(pics[k], x, y, 16 * s, 16 * s); }
  function sold(i) { return SHOP.filter(function (s) { return s && s[0] === i; }); }
  function drawShop(V) {
    var s = SHOP[V.shop]; card(20, 38, 280, 164); if (!s) { K.wrap("なにか 買っていきますか？ 欲しい物の 前で Aを おします．", 44, 100, 232, 14, INK, 20); return; } var it = ITEM[s[0]]; icon(s[0], 40, 60, 5, true); K.fitx(it[0], 134, 58, 20, INK, "left", 150, true); coin(144, 96, 8); K.fitx(s[1] ? "$" + s[1] : "ただ！", 158, 87, 17, V.money >= s[1] ? "#208858" : RED, "left", 60, true); K.fitx(has(V, s[0]) ? "もう 持っている" : V.money >= s[1] ? "買える！" : "あと $" + (s[1] - V.money), 290, 90, 13, has(V, s[0]) ? "#806890" : V.money >= s[1] ? "#208858" : RED, "right", 76, true); K.wrap(it[1], 134, 116, 154, 12.5, "#5c4878", 17); K.fitx("品物の 前に 立って Aで もらえます", 160, 176, 12, "#806890", "center", 260);
  }
  function drawItems(V) {
    var g = DS.g, on = V.max > 0, n = 0, i; back(); for (i = 0; i < 12; i++) n += has(V, i); head(V, "どうぐ  " + n + " / 12"); for (i = 0; i < 12; i++) { var x = 7 + i % 6 * 51.4, y = 29 + (i / 6 | 0) * 53, h = has(V, i); card(x, y, 48, 49, sel === i ? "#fff0a0" : h ? "#fffcf4" : "rgba(236,226,240,.86)"); icon(i, x + 10, y + 3, 1.75, h); K.fitx(ITEM[i][0], x + 24, y + 35, 9.5, h ? INK : "#806890", "center", 44, true); DS.hit("it:" + i, x, y, 48, 49); }
    card(7, 137, 306, 73); if (sel < 0) { K.fitx("さわると，何に 使うか 分かります", 160, 156, 13, INK, "center", 280, true); K.fitx("売っている 店は「店は どこ？」を おした時だけ", 160, 178, 11, "#806890", "center", 280); return; }
    icon(sel, 14, 145, 3.4, true); K.fitx(ITEM[sel][0], 78, 141, 15, INK, "left", 140, true); K.fitx(ITEM[sel][1], 78, 160, 11.5, "#5c4878", "left", 228); if (hint > 0) { var s = sold(sel); s.slice(0, 2).forEach(function (q, k) { coin(85, 185 + k * 14, 5); K.fitx((q[1] ? "$" + q[1] : "ただ") + "  " + (q[2] || "どこかの 店"), 94, 179 + k * 14, 11.5, "#a02860", "left", 212, true); }); } else K.btn("hint", 78, 180, 110, 25, "店は どこ？", false, { c: "#e85888", c2: "#b03068", ink: "#fff", z: 12 });
  }
  // ---- 城 ----
  function drawCastle(V) {
    var g = DS.g, z = 181 / 416, i; back(); head(V, "お城と 部屋の ようす"); g.fillStyle = "#fff6e0"; g.fillRect(VX - 3, VY - 3, VS + 6, VS + 6); g.fillStyle = K.grad(g, 0, VY, 0, VY + VS, ["#6ca8e8", "#c8e4f8"]); g.fillRect(VX, VY, VS, VS); if (castle && castle.width) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.globalCompositeOperation = "multiply"; g.drawImage(castle, VX, VY, VS, VS); g.globalCompositeOperation = "source-over"; } else K.wrap("お城の 外に 出ると，ここに 絵が 出ます．", VX + 14, VY + 12, 150, 11.5, "#fff", 16);
    D.castle.forEach(function (d) { if (d[2] || d[3] > 6 || !(hint > 0 || d[3] === V.room && V.mode === 3)) return; var x = VX + (d[0] * 16 + 8) * z, y = VY + (d[1] * 16 + 8) * z; spot(x, y, 7, function (a, b) { K.fitx("" + (d[3] + 1), a, b - 5.5, 10.5, "#fff", "center", 12, true); }); });
    card(196, 27, 119, 142); [keyi, comb, note].forEach(function (f, k) { f(240 + k * 27, 36, 0.8, ["#d89810", "#f0a020", "#c04088"][k]); }); for (i = 0; i < 7; i++) { var y = 45 + i * 17.4, here = V.mode === 3 && V.room === i; if (here) { g.fillStyle = "#ffe48c"; K.rr(g, 199, y, 113, 16, 4); g.fill(); } K.fitx(rname(i), 203, y + 2, 11.5, INK, "left", 28, true); [V.keys >> i & 1, D.hid[i] && !D.hid[i].honey ? -1 : V.hon0 >> i & 1, V.mus >> i & 1].forEach(function (on, k) { var x = 240 + k * 27; if (on < 0) { K.fitx("―", x, y + 2, 11, "#c0b0c8", "center", 14); return; } g.beginPath(); g.arc(x, y + 8, 5.4, 0, 7); g.fillStyle = on ? "#48b880" : "#fff"; g.fill(); g.strokeStyle = on ? "#208858" : "#b8a8c4"; g.lineWidth = 1.2; g.stroke(); if (on) { g.strokeStyle = "#fff"; g.lineWidth = 1.8; g.beginPath(); g.moveTo(x - 2.6, y + 8); g.lineTo(x - 0.6, y + 10.2); g.lineTo(x + 3, y + 5.6); g.stroke(); } }); }
    K.btn("hint", 196, 173, 119, 24, hint > 0 ? "見えているよ…" : "部屋の 入口は？", hint > 0, { c: "#e85888", c2: "#b03068", ink: "#fff", on: "#ffe070", on2: "#f0a840", z: 12 }); K.fitx("○は まだ，みどりは とった 印", 255, 200, 9.5, "#fff", "center", 118);
  }
  DS.start({
    assets: {}, init: function (V) { "mode room cx cxh cy cyh px py hp max money coins key boss bhp shop it0 it1 bee0 bee1 hon0 hon1 mus cry keys w h".split(" ").forEach(function (k) { if (!(k in V)) V[k] = 0; }); }, update: update,
    draw: function (g, V) { [drawRoom, drawCastle, drawItems][tab](V); tabs(); }, tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); hint = 0; } else if (id === "hint") hint = hint > 0 ? 0 : 150; else if (id.indexOf("it:") === 0) { sel = +id.slice(3); hint = 0; } }
  });
})();
