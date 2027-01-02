/* おいらじゃじゃ丸！世界大冒険：場面の全体図・ハートのつぼ
 * 地図は ROM のバンク 4：$4001 が指す表に，場面ごとの [並び, 当たり, 絵] の番地．並びは 9 段×$C2CB 列（1 マス 16×16），絵は 4 枚ずつ（左上，右上，左下，右下） */
(function () {
  "use strict";
  var K = window.DK, W = 320, R = GK.b64(window.JAJA || ""), TABS = ["全体図", "ハートのつぼ"], STEP = 50, MAX = 500, AREAS = 25;
  var TONE = [["#fff8dc", "#a8dcf0", "#58984c", "#203018"], ["#fff4e8", "#f8cc98", "#b06840", "#3c1c18"], ["#f4f8ff", "#a8c4f0", "#6468b0", "#1c1c44"], ["#fdf4ff", "#dcb8e8", "#8c5ca0", "#301838"], ["#f4fff4", "#a4e0c0", "#3c8c78", "#103034"]].map(GK.tone);
  var tab = +(DS.q.get("tab") || 0), cur = null, busy = false, wb = false, who = null, age = 0, stay = 0, last = {}, cam = GK.camera(), msg = "", msgT = 0, bmax = 0, gold = 0;
  var save = Object.assign({ pot: 50, charm: 0, best: 0 }, DS.load("jajamarugb_ds", {})); function persist() { DS.save("jajamarugb_ds", save); }
  function w16(a) { a -= 0x4000; return R[a] | R[a + 1] << 8; } function bcd(v) { return (v >> 4) * 10 + (v & 15); }
  function hp(V) { return bcd(V.h2) * 100 + bcd(V.h1); } function cx(V) { return (V.cx | V.cxh << 8) - 0x1000; } // 上の画面の数字も，ゲームの「絵を書きかえる列」（$C363 が空の時だけ）に足して すぐ直す
  function setHp(n) { var d = [n / 100 | 0, (n / 10 | 0) % 10, n % 10], w = [[0xC27E, d[0]], [0xC27F, d[1] << 4 | d[2]]]; if (!DS.V.queue) w = w.concat([[0xC364, 0x9C], [0xC365, 1], [0xC366, 3], [0xC367, 0x6C + d[0]], [0xC368, 0x6C + d[1]], [0xC369, 0x6C + d[2]], [0xC36A, 0], [0xC363, 6]]); DS.writes(w); }
  function live(V) { var x = cx(V); return R.length > 0 && !V.h0 && V.area < AREAS && V.wid >= 10 && V.wid <= 130 && x >= -144 && x < V.wid * 16 && hp(V) > 0; }
  function isBoss(V) { return V.area >= 12 && V.btype > 0 && V.bhp > 0; } function tone(V) { return TONE[(V.area % 12) % 5]; } function say(s) { msg = s; msgT = 45; }

  function read(V) {
    if (busy) return; busy = true; var ar = V.area, w = V.wid; VR.many([[VR.VRAM, 0x1800], [0xFF40, 1], [0xFF47, 1]], function (a) {
      busy = false; if (!a || !live(DS.V) || DS.V.area !== ar || DS.V.wid !== w || !a[2][0] || (a[2][0] & 3) > a[2][0] >> 6) return; var i, sum = ar * 131 + w + a[2][0]; for (i = 0; i < 0x1800; i += 7) sum = (sum * 31 + a[0][i]) | 0; if (cur && cur.sum === sum) return;
      var q = w16(0x4001) + ar * 6, m = w16(q) - 0x4000, tl = w16(q + 4) - 0x4000, p = VR.pic(w * 16, 144), pal = VR.shade(a[2][0], tone(V)), hi = a[1][0] & 16; if (m < 0 || tl < 0) return;
      for (var y = 0; y < 9; y++) for (var x = 0; x < w; x++) { var c = R[m + y * w + x]; for (i = 0; i < 4; i++) { var t = R[tl + c * 4 + i]; VR.gb(p, a[0], (hi || t > 127 ? t : t + 256) * 16, pal, x * 16 + (i & 1) * 8, y * 16 + (i >> 1) * 8); } }
      cur = { sum: sum, area: ar, c: p.done(), w: w * 16, h: 144 };
    });
  }
  function update(V, first) {
    age++; if (msgT > 0) msgT--; if (gold > 0) gold--; var on = live(V); stay = on && last.on && last.area === V.area ? stay + 1 : 0; if (stay === 0) { cur = null; who = null; cam.reset(); bmax = 0; } var h = hp(V);
    if (on && stay > 5 && (!cur || age % 15 === 0)) read(V); if (on && cur && tab === 0 && !wb) { wb = true; GK.people(tone(V), function (a) { wb = false; if (a && live(DS.V)) who = { c: a.c, x: cx(DS.V) }; }, { bottom: 136 }); }
    if (on && isBoss(V) && V.bhp > bmax) bmax = V.bhp; if (on && h > save.best && h < 1000 && stay > 10) { save.best = h; if (age % 20 === 0) persist(); }
    if (on && save.charm && stay > 10 && h > 0 && h <= 60 && save.pot >= STEP && !gold) { save.pot -= STEP; setHp(h + STEP); gold = 30; say("おまもりが ハートを 50 もどしてくれた！"); persist(); DS.buzz(30); }
    last = { on: on, area: V.area };
  }

  // ---- 飾り ----
  function sky() { K.put("sk", 0, 0, W, 240, function (g) { g.fillStyle = K.grad(g, 0, 0, 0, 214, ["#58b8e8", "#a8e0f0", "#fff0c8"]); g.fillRect(0, 0, W, 240); g.fillStyle = "#fffbe8"; [[50, 60, 1], [230, 44, 1.2], [150, 86, 0.8]].forEach(function (c) { [[0, 0, 12], [14, -6, 14], [30, 0, 12], [14, 4, 13]].forEach(function (q) { g.beginPath(); g.arc(c[0] + q[0] * c[2], c[1] + q[1] * c[2], q[2] * c[2], 0, 7); g.fill(); }); }); g.fillStyle = "#7cc068"; for (var i = 0; i < 6; i++) { g.beginPath(); g.arc(i * 68, 232, 44 + i % 2 * 14, 0, 7); g.fill(); } g.fillStyle = "#58a050"; for (i = 0; i < 7; i++) { g.beginPath(); g.arc(i * 58 + 20, 244, 36, 0, 7); g.fill(); } }); }
  function heart(x, y, s, c) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#4c0c24"; g.beginPath(); g.moveTo(0, 7.4); g.bezierCurveTo(-11, -1, -6, -9, 0, -3.6); g.bezierCurveTo(6, -9, 11, -1, 0, 7.4); g.fill(); g.fillStyle = c || "#f04870"; g.beginPath(); g.moveTo(0, 5.6); g.bezierCurveTo(-8.6, -1, -4.8, -7, 0, -2.2); g.bezierCurveTo(4.8, -7, 8.6, -1, 0, 5.6); g.fill(); g.fillStyle = "rgba(255,255,255,.7)"; g.beginPath(); g.ellipse(-3, -2.4, 1.4, 1, -0.6, 0, 7); g.fill(); g.restore(); }
  function head(V, s) { var g = DS.g; g.fillStyle = "#28405c"; g.fillRect(0, 0, W, 24); for (var i = 0; i < 16; i++) { g.fillStyle = i & 1 ? "#e85038" : "#f8d048"; g.beginPath(); g.moveTo(i * 20, 22); g.lineTo(i * 20 + 20, 22); g.lineTo(i * 20 + 10, 27); g.fill(); } K.txt(s, 10, 4, 14, "#fff", "left", "#18283c", 3); if (!live(V)) return; heart(248, 12, 1.05); K.fitx("" + hp(V), 312, 4, 15, hp(V) <= 60 && DS.tick & 8 ? "#ffe060" : "#fff", "right", 50, true); }
  function tabs() { K.tabs(TABS, tab, { on: "#fffbe8", on2: "#f8dc80", off: "#3c7088", off2: "#24485c", inkOn: "#b03020", inkOff: "#e8f8ff", bg: "#18303c", line: "#18303c", z: 13 }); }
  function card(x, y, w, h) { var g = DS.g; g.save(); g.shadowColor = "rgba(20,50,60,.4)"; g.shadowBlur = 5; g.shadowOffsetY = 3; K.rr(g, x, y, w, h, 9); g.fillStyle = "rgba(255,252,238,.96)"; g.fill(); g.restore(); K.rr(g, x + 2, y + 2, w - 4, h - 4, 7); g.strokeStyle = "#e8a848"; g.lineWidth = 1.2; g.stroke(); }

  // ---- 1．全体図 ----
  function drawMap(V) {
    var g = DS.g, on = live(V), boss = on && isBoss(V); sky(); head(V, boss ? "ボスが あらわれた！" : "じゃじゃ丸 世界大冒険"); if (!on || !cur) { card(36, 84, 248, 62); K.wrap(on ? "地図を ひろげています…" : "冒険が はじまると，いまいる 場面の 全体図が ここに 出ます．", 54, 100, 214, 13, "#28405c", 19); return; }
    var VX = 4, VY = 30, VW = 312, VH = 116, Z = 0.853, x0 = cx(V), px = (V.px | V.pxh << 8) - 0x1000, c = cam.go(px + 30, 60, VW / Z, VH / Z, cur.w, 136), X = function (x) { return VX + (x - c[0]) * Z; }; g.fillStyle = "#fff"; g.fillRect(VX - 2, VY - 2, VW + 4, VH + 4); g.save(); g.beginPath(); g.rect(VX, VY, VW, VH); g.clip(); g.fillStyle = "#203040"; g.fillRect(VX, VY, VW, VH); g.imageSmoothingEnabled = false; g.drawImage(cur.c, 0, 0, cur.w, 136, X(0), VY, cur.w * Z, 136 * Z); if (who) { g.drawImage(who.c, 0, 0, 160, 136, X(who.x), VY, 160 * Z, 136 * Z); g.strokeStyle = "rgba(232,80,56,.85)"; g.lineWidth = 1.3; g.strokeRect(X(who.x), VY + 0.6, 160 * Z, VH - 1.2); } g.restore();
    var s = 308 / cur.w, y = 153, h = 136 * s; if (h > 27) { s = 27 / 136; h = 27; } var sx = 6 + (308 - cur.w * s) / 2; g.fillStyle = "#fff"; g.fillRect(sx - 1.5, y - 1.5, cur.w * s + 3, h + 3); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(cur.c, 0, 0, cur.w, 136, sx, y, cur.w * s, h); var mx = sx + px * s, my = y + V.py * s; g.fillStyle = "#fff"; g.beginPath(); g.arc(mx, my, 4.4 + K.pulse(16), 0, 7); g.fill(); g.fillStyle = "#e83830"; g.beginPath(); g.arc(mx, my, 3.2, 0, 7); g.fill();
    var by = 185; g.fillStyle = "rgba(24,48,60,.9)"; K.rr(g, 4, by, 312, 26, 6); g.fill(); if (msgT > 0) { K.fitx(msg, 160, by + 6, 13, "#ffe060", "center", 298, true); return; }
    if (boss) { K.fitx("ボス", 14, by + 6, 13, "#ffc860", "left", 30, true); g.fillStyle = "#50303c"; g.fillRect(50, by + 7, 186, 12); g.fillStyle = "#f05048"; g.fillRect(50, by + 7, 186 * Math.min(1, V.bhp / Math.max(1, bmax)), 12); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(50, by + 8, 186 * Math.min(1, V.bhp / Math.max(1, bmax)), 3); K.fitx("体力 " + V.bhp, 308, by + 5, 14, "#fff", "right", 66, true); }
    else { var q = Math.max(0, Math.min(1, x0 / Math.max(1, cur.w - 160))); K.fitx("この場面の おわりまで", 14, by + 7, 11.5, "#e8f8ff", "left", 112, true); g.fillStyle = "#3c6070"; K.rr(g, 132, by + 9, 128, 8, 4); g.fill(); g.fillStyle = "#f8d048"; K.rr(g, 132, by + 9, Math.max(8, 128 * q), 8, 4); g.fill(); K.fitx(Math.round(q * 100) + "%", 308, by + 5, 14, "#fff", "right", 42, true); }
  }
  // ---- 2．ハートのつぼ ----
  function why(V, k) { if (!live(V)) return "冒険の 中で 使えます"; var h = hp(V); return k === "in" ? save.pot >= MAX ? "つぼが いっぱい" : h <= STEP ? "ハートが 50より 多い時だけ" : "" : save.pot < STEP ? "つぼは からっぽ" : h + STEP > 999 ? "ハートが いっぱい" : ""; }
  function pot(x, y, s, lv) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); var shape = function () { g.beginPath(); g.moveTo(-13, -26); g.quadraticCurveTo(-10, -20, -18, -14); g.quadraticCurveTo(-32, 2, -20, 22); g.quadraticCurveTo(0, 28, 20, 22); g.quadraticCurveTo(32, 2, 18, -14); g.quadraticCurveTo(10, -20, 13, -26); g.closePath(); }; shape(); g.fillStyle = "#f4dcc0"; g.fill(); g.save(); shape(); g.clip(); var top = 24 - 44 * lv; g.fillStyle = "#f8849c"; g.beginPath(); g.moveTo(-34, 30); for (var i = -34; i <= 34; i += 4) g.lineTo(i, top + Math.sin(i * 0.2 + DS.tick * 0.1) * 1.6); g.lineTo(34, 30); g.fill(); g.restore(); for (i = 0; i < Math.ceil(lv * 7); i++) heart(-14 + i * 13 % 30, 18 - (i * 17 + DS.tick * 0.3) % (44 * lv + 1), 0.55, "#ffc0cc"); shape(); g.strokeStyle = "#8c4c30"; g.lineWidth = 2.4; g.stroke(); g.fillStyle = "#c87848"; g.fillRect(-15, -30, 30, 5); g.restore(); }
  function drawPot(V) {
    var g = DS.g; sky(); head(V, "ハートの つぼ"); card(6, 32, 122, 176); pot(67, 108, 1.75, save.pot / MAX); heart(38, 176, 1.1); K.fitx(save.pot + " / " + MAX, 52, 168, 15, "#b03050", "left", 70, true); K.fitx("電源を 切っても のこる", 67, 190, 9.5, "#807060", "center", 108);
    card(134, 32, 180, 82); K.fitx("ハートを ためておく", 224, 39, 13.5, "#28405c", "center", 164, true); ["in", "out"].forEach(function (k, i) { var ok = !why(V, k); K.btn(k, 142 + i * 84, 60, 80, 42, i ? "＋50 もどす" : "50 しまう", false, { c: ok ? i ? "#f06078" : "#48a0c8" : "#a09c94", c2: ok ? i ? "#b82c4c" : "#24688c" : "#78746c", line: "#fff8", ink: ok ? "#fff" : "#e0dcd0", z: 13 }); });
    card(134, 120, 180, 60); K.fitx("おまもり", 146, 128, 14, "#28405c", "left", 70, true); K.fitx("ハートが 60 以下で", 146, 147, 11, "#6c6458", "left", 104); K.fitx("つぼから 50 もどる", 146, 161, 11, "#6c6458", "left", 104); K.btn("charm", 254, 128, 52, 44, save.charm ? "オン" : "オフ", !!save.charm, { c: "#8c9ca4", c2: "#5c6c74", on: "#ffe070", on2: "#f0a830", ink: "#fff", inkOn: "#802810", line: "#fff8", z: 15 });
    g.fillStyle = "rgba(24,48,60,.9)"; K.rr(g, 134, 186, 180, 22, 6); g.fill(); K.fitx(msgT > 0 ? msg : "いままでで 最高 " + save.best, 224, 190, 11.5, msgT > 0 ? "#ffe060" : "#fff", "center", 168, true);
  }
  DS.start({
    assets: {}, init: function (V) { "area wid cx cxh h0 h2 h1 px pxh py btype bhp queue".split(" ").forEach(function (k) { if (!(k in V)) V[k] = 0; }); }, update: update,
    draw: function (g, V) { [drawMap, drawPot][tab](V); tabs(); }, tap: function (id) { var V = DS.V; if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "charm") { save.charm = save.charm ? 0 : 1; persist(); say(save.charm ? "おまもりを 身につけた" : "おまもりを はずした"); } else if (id === "in" || id === "out") { var no = why(V, id); if (no) { say(no); return; } var h = hp(V) + (id === "in" ? -STEP : STEP); save.pot += id === "in" ? STEP : -STEP; setHp(h); V.h2 = h / 100 | 0; V.h1 = (h / 10 | 0) % 10 << 4 | h % 10; persist(); DS.buzz(20); say(id === "in" ? "50 しまった" : "ハートが 50 もどった！"); } }
  });
})();
