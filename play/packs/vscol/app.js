/* VS コレクション：4 つのミニゲームの付きそい．レースはコースの全体図と全員の位置，ほかは遊び方と点，4人の勝ち星の表
 *  どのゲームかは，背景 1 の並びの置き場（$2107）で見分ける：88 たまご，64 ゆきだま，89 レース，48 とりあ・たっく */
(function () {
  "use strict";
  var K = window.DK, TABS = ["いま", "あそびかた", "勝ち星"], tab = +(DS.q.get("tab") || 0), INK = "#20304c", COL = ["#3868e8", "#e83878", "#28a048", "#f08018"], SIG = { 88: 0, 64: 1, 89: 2, 48: 3 };
  var NAME = ["たまごぱっくん", "ゆきだまポイポイ", "どきどきレース", "とりあ・たっく"], TINT = [["#ffd8ec", "#e8488c"], ["#d8f0ff", "#3880d8"], ["#e0d0ff", "#7848d0"], ["#ffe8b8", "#e07010"]];
  var RULE = [["カーソルの 卵を A で とる", "卵が 下まで とどくと 負け", "さいごまで 残った 人の 勝ち"], ["B：みんなで 投げる　Y：ひとりで 投げる", "A：ひとりが 前へ 出る　L：とぶ", "30秒ごとに 1本．旗が 立っていく"], ["B で 走る　左右で まがる", "5しゅう まわる レース", "下画面の 地図で 先の カーブを 見よう"], ["A と B で とぶ．花の 上に のれる", "落とされると OUT．のこり時間が へると 火の玉が ふる", "さいごに 残ると 3点，早く OUT ほど 少ない"]];
  var save = Object.assign({ w: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]] }, DS.load("vscol_ds", {})), dirty = 0, last = -1, eOn = 0, eOff = 0, eDone = false, tg = false, course = null, ckey = 0, busy = false, cT = -99, trail = [[], [], [], []], row = 0, pop = null; function persist() { dirty = 20; }
  function game(V) { var k = SIG[V.r7]; if (k === 0 && (V.md & 7) !== 1) return -1; return k === undefined ? -1 : k; }
  function win(k, p) { save.w[k][p]++; pop = { k: k, p: p, t: DS.tick }; DS.buzz(25); persist(); }
  function update(V, first) {
    var k = game(V); if (k !== last) { last = k; if (k >= 0) row = k; course = null; tg = true; trail = [[], [], [], []]; eOn = 0; eOff = 0; eDone = false; return; }
    // たまご：勝った人の所が 1 になる．ちらつくので，つづけて同じ値の時だけ数え，しばらく全部 0 になるまで次を数えない
    if (k === 0) { var e = [V.e0, V.e1, V.e2, V.e3], sum = e[0] + e[1] + e[2] + e[3], one = sum === 1; if (first) eDone = one; if (one) { eOff = 0; if (++eOn === 6 && !eDone) { eDone = true; win(0, e.indexOf(1)); } } else { eOn = 0; if (sum === 0 && ++eOff > 25) eDone = false; } }
    if (k === 3) { var f = [V.f0, V.f1, V.f2, V.f3], has = f.indexOf(3) >= 0 && f.every(function (x) { return x < 4; }); if (has && !tg && !first) win(3, f.indexOf(3)); tg = has; }
    if (k === 2) race(V);
  }
  function race(V) {
    if (busy || DS.tick - cT < (course ? 40 : 6)) return; cT = DS.tick; busy = true; VR.many([[VR.VRAM, 0x8000], [VR.PAL, 512]], function (a) {
      busy = false; if (!a || game(DS.V) !== 2) return; var v = a[0], s = 0, i; for (i = 0; i < 0x8000; i += 34) s = (s * 31 + v[i]) | 0; if (course && s === ckey) return; ckey = s; var pal = VR.rgb(a[1]), p = VR.pic(512, 512); for (var y = 0; y < 512; y++) for (var x = 0; x < 512; x++) { var t = v[((y >> 2) * 128 + (x >> 2)) * 2]; p.px[y * 512 + x] = pal[v[(t * 64 + (y & 3) * 16 + (x & 3) * 2) * 2 + 1]]; } course = p.done();
    });
  }
  // ---- 部品 ----
  function txt(s, x, y, z, c, a, max) { K.fitx(s, x, y, z, c || INK, a || "left", max || 300, true); }
  function back() { K.put("bk", 0, 0, 320, 240, function (g, w, h) { g.fillStyle = K.grad(g, 0, 0, 0, h, ["#2858d8", "#58b0f0"]); g.fillRect(0, 0, w, h); var R = K.rnd(6); for (var i = 0; i < 60; i++) { g.strokeStyle = i & 1 ? "#ffffff22" : "#10309030"; g.lineWidth = 3 + R() * 4; var x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 14, y - 12, x + 26, y + R() * 10); g.stroke(); } }); }
  function pane(x, y, w, h, c, l) { K.card(x, y, w, h, { c: c || "#fffdf4", c2: "#fff6dc", line: l || "#183060", lw: 1.8, r: 8, key: "v" + c + l }); }
  function bird(p, x, y, s) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.lineWidth = 1.2; g.strokeStyle = "#182038"; g.fillStyle = COL[p]; g.beginPath(); g.arc(0, 0, 8, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.ellipse(0, 4, 4.8, 3.4, 0, 0, 7); g.fill(); g.fillStyle = "#182038"; g.fillRect(-3.8, -3, 1.8, 3.2); g.fillRect(2, -3, 1.8, 3.2); g.fillStyle = "#ffb020"; g.beginPath(); g.moveTo(-2, 0.4); g.lineTo(2, 0.4); g.lineTo(0, 3); g.fill(); g.restore(); }
  function banner(k, x, y, w, h, z) { var g = DS.g; K.rr(g, x, y, w, h, h / 2); g.fillStyle = TINT[k][0]; g.fill(); g.strokeStyle = TINT[k][1]; g.lineWidth = 2.4; g.stroke(); txt(NAME[k], x + w / 2, y + (h - z) / 2 - 1, z, TINT[k][1], "center", w - 16); }
  function star(x, y, r) { K.star(x, y, r, "#ffc020"); }
  function rules(k, x, y, w, lh, z) { RULE[k].forEach(function (s, i) { var g = DS.g; g.fillStyle = TINT[k][1]; g.beginPath(); g.arc(x + 4, y + i * lh + z * 0.62, 2.6, 0, 7); g.fill(); txt(s, x + 12, y + i * lh, z, INK, "left", w - 12); }); }

  // ---- 1．いま ----
  function drawNow(V) {
    back(); var k = game(V), g = DS.g, i; if (k === 2) return drawRace(V); if (k < 0) { pane(14, 12, 292, 190); txt("VS. コレクション", 160, 26, 24, "#e84818", "center", 260); [0, 1, 2, 3].forEach(function (q) { banner(q, 34 + (q % 2) * 130, 66 + (q >> 1) * 40, 122, 30, 12.5); }); for (i = 0; i < 4; i++) bird(i, 88 + i * 48, 164 + Math.sin(DS.tick / 5 + i * 1.6) * 3, 1.2); txt("ゲームが はじまると，見どころが ここに 出ます", 160, 184, 10, INK, "center", 270); return; }
    pane(8, 6, 304, 204); banner(k, 50, 14, 220, 34, 17); rules(k, 26, 60, 274, 19, 11.5); var pts = k === 3 ? [V.q0, V.q1, V.q2, V.q3] : null; txt(pts ? "これまでの 点" : "ここまでの 勝ち星", 160, 124, 10.5, "#6078a0", "center"); for (i = 0; i < 4; i++) { var x = 48 + i * 74, n = pts && pts[i] < 100 ? pts[i] : save.w[k][i]; bird(i, x, 156, 1.7); txt(String(n), x, 178, 20, COL[i], "center", 50); if (n) star(x + 19, 146, 6); }
  }
  function drawRace(V) {
    var g = DS.g, X = 5, Y = 4, S = 206; g.fillStyle = "#183060"; g.fillRect(X - 1.5, Y - 1.5, S + 3, S + 3); g.save(); g.beginPath(); g.rect(X, Y, S, S); g.clip(); if (course) { g.imageSmoothingEnabled = true; g.drawImage(course, X, Y, S, S); } else { g.fillStyle = "#2050a0"; g.fillRect(X, Y, S, S); txt("コースを かいています", X + S / 2, 98, 12, "#fff", "center"); }
    for (var p = 3; p >= 0; p--) { var x = V["rx" + p], y = V["ry" + p]; if (x > 1023 || y > 1023 || !x && !y) continue; var px = X + x / 1024 * S, py = Y + y / 1024 * S; g.fillStyle = "rgba(255,255,255,.8)"; g.beginPath(); g.arc(px, py, p ? 7 : 9 + K.pulse(14) * 2, 0, 7); g.fill(); bird(p, px, py, p ? 0.7 : 0.9); } g.restore();
    pane(217, 4, 98, 206); banner(2, 222, 9, 88, 20, 10); txt("1P の まわり", 266, 35, 9, "#6078a0", "center", 88); var Z = 84, wx = V.rx0, wy = V.ry0, r = 110; g.save(); K.rr(g, 224, 48, Z, Z, 6); g.clip(); g.fillStyle = "#2050a0"; g.fillRect(224, 48, Z, Z); if (course) { var q = Z / (r * 2) * 2; g.drawImage(course, 224 + Z / 2 - wx / 2 * q, 48 + Z / 2 - wy / 2 * q, 512 * q, 512 * q); for (p = 3; p >= 0; p--) bird(p, 224 + Z / 2 + (V["rx" + p] - wx) / 2 * q, 48 + Z / 2 + (V["ry" + p] - wy) / 2 * q, p ? 0.75 : 0.95); } g.restore(); g.strokeStyle = "#183060"; g.lineWidth = 1.5; K.rr(g, 224, 48, Z, Z, 6); g.stroke();
    txt("ここまでの 勝ち星", 266, 138, 9, "#6078a0", "center", 88); for (p = 0; p < 4; p++) { var bx = 236 + (p % 2) * 42, by = 160 + (p >> 1) * 25; bird(p, bx, by, 1); txt(String(save.w[2][p]), bx + 12, by - 7, 14, COL[p], "left", 20); }
  }
  // ---- 2．あそびかた ----
  function drawRule(V) { back(); for (var k = 0; k < 4; k++) { var y = 4 + k * 52; pane(5, y, 310, 48); banner(k, 11, y + 12, 104, 24, 11); rules(k, 122, y + 5, 188, 13.6, 9.4); } }
  // ---- 3．勝ち星 ----
  function drawWin(V) {
    back(); var g = DS.g; pane(5, 4, 310, 174); for (var p = 0; p < 4; p++) { bird(p, 146 + p * 44, 21, 1); txt(p + 1 + "P", 158 + p * 44, 15, 10, COL[p]); } for (var k = 0; k < 5; k++) { var y = 34 + k * 28; if (k < 4) banner(k, 12, y + 2, 106, 22, 10.5); else { g.fillStyle = "#183060"; g.fillRect(12, y - 1, 296, 1.4); txt("ぜんぶ", 65, y + 5, 14, INK, "center"); } for (p = 0; p < 4; p++) { var n = k < 4 ? save.w[k][p] : save.w.reduce(function (a, r) { return a + r[p]; }, 0), hot = pop && pop.k === k && pop.p === p && DS.tick - pop.t < 40; if (k < 4) { K.rr(g, 128 + p * 44, y + 1, 38, 24, 5); g.fillStyle = hot ? "#ffe060" : "#eef3fc"; g.fill(); DS.hit("w:" + k + ":" + p, 126 + p * 44, y, 42, 27); } txt(String(n), 147 + p * 44, y + 5, 15, n ? COL[p] : "#a8b4c8", "center", 34); } }
    pane(5, 183, 228, 27); txt("数を さわると 1つ ふえます．たまごと たっくは 自動", 119, 190, 9.5, INK, "center", 214); K.btn(pop && DS.tick - pop.t < 150 && pop.hand ? "undo" : "clear", 238, 183, 77, 27, pop && DS.tick - pop.t < 150 && pop.hand ? "もどす" : ask() ? "ほんとに 消す" : "はじめから", true, { z: 11, on: ask() ? "#ff8070" : "#ffd050", on2: ask() ? "#d83828" : "#f0a020" });
  }
  var askT = -999; function ask() { return DS.tick - askT < 60; }
  DS.dbg = function () { var V = DS.V; return { game: game(V), r7: V.r7, md: V.md, w: save.w, e: [V.e0, V.e1, V.e2, V.e3], f: [V.f0, V.f1, V.f2, V.f3], r: [V.rx0, V.ry0], course: !!course }; };
  DS.start({
    assets: {}, font: { rows: [], daku: "none" }, init: function (V) { ["md", "r7"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); for (var i = 0; i < 4; i++) ["e", "f", "q", "rx", "ry"].forEach(function (k) { if (!((k + i) in V)) V[k + i] = 0; }); }, update: update,
    draw: function (g, V) { if (dirty && !--dirty) DS.save("vscol_ds", save); [drawNow, drawRule, drawWin][tab](V); K.tabs(TABS, tab, { bg: "#102868", on: "#fff4c0", on2: "#ffd860", off: "#4880e0", off2: "#2858b8", inkOn: "#803010", inkOff: "#fff", line: "#081c48", z: 13 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id.indexOf("w:") === 0) { var q = id.split(":"); win(+q[1], +q[2]); pop.hand = true; } else if (id === "undo") { save.w[pop.k][pop.p]--; pop = null; persist(); } else if (id === "clear") { if (ask()) { save.w = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; askT = -999; persist(); } else askT = DS.tick; } }
  });
})();
