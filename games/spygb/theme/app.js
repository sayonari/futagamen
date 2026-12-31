/* スパイvsスパイ（ゲームボーイカラー）：建物の見取り図に，二人のスパイと品物の場所を出す．見た目は，作戦を伝えるテレビと赤いれんがの部屋
 *  部屋の表は本体 RAM のバンク 1，$DA00 から 16 バイトずつ：+8 階，+9 横，+$A 縦，+$C〜+$F 家具の中身（5 CD 6 パスポート 7 カギ 8 おかね 9 カバン）
 *  $C240〜／$C340〜 シロ／クロの部屋（番号，階，横，縦），$C208／$C308 手に持っている物，$C0C2 カバンの中（8 CD 4 パスポート 2 カギ 1 おかね） */
(function () {
  "use strict";
  var K = window.DK, TABS = ["みとりず", "しなもの"], tab = +(DS.q.get("tab") || 0), INK = "#281018", RED = "#d01830", OR = "#ff9018", CY = "#30d8f0", YE = "#ffe040";
  var ITEMS = [[9, "カバン", 0], [5, "スパイリストCD", 8], [6, "パスポート", 4], [8, "おかね", 1], [7, "カギ", 2]], save = Object.assign({ hint: 0 }, DS.load("spygb_ds", {})), msg = "", msgT = 0, rooms = [], busy = false, readT = -99, floor = 0, seen = [0, 0];
  function say(s) { msg = s; msgT = 34; } function persist() { DS.save("spygb_ds", save); }
  function on(V) { return rooms.length > 1 && rooms.some(function (r) { return r.i === V.wr && r.x === V.wx && r.y === V.wy; }) && rooms.some(function (r) { return r.i === V.br; }); }
  function time(V) { return (V.t1 & 15) * 100 + (V.t0 >> 4) * 10 + (V.t0 & 15); }
  function load() {
    if (busy || DS.tick - readT < 4) return; busy = true; readT = DS.tick;
    DS.read(0x05001A00, 0x200, function (b) { busy = false; if (!b) return; var o = []; for (var i = 0; i < 32; i++) { var q = i * 16; if (!b[q + 9] || b[q + 9] > 15 || !b[q + 10] || b[q + 10] > 15 || b[q + 8] > 7) break; o.push({ i: i, f: b[q + 8], x: b[q + 9], y: b[q + 10], c: b[q], in: [b[q + 12], b[q + 13], b[q + 14], b[q + 15]] }); } rooms = o; });
  }
  function update(V) { load(); if (on(V)) { if (V.wf !== seen[0]) floor = V.wf; seen = [V.wf, V.bf]; } }
  // 品物が いま どこにあるか：0 シロ 1 クロ 2 部屋（room）3 分からない
  function where(V, it) { if (V.hw === it[0]) return { w: 0 }; if (V.hb === it[0]) return { w: 1 }; if (it[2] && V.bag & it[2]) { var c = where(V, ITEMS[0]); return { w: c.w, room: c.room, bag: true }; } for (var i = 0; i < rooms.length; i++) if (rooms[i].in.indexOf(it[0]) >= 0) return { w: 2, room: rooms[i] }; return { w: 3 }; }

  // ---- 部品 ----
  function txt(s, x, y, z, c, a, max) { K.fitx(s, x, y, z, c || INK, a || "left", max || 300, true); }
  function back() { K.put("bk", 0, 0, 320, 240, function (g, w, h) { g.fillStyle = "#701018"; g.fillRect(0, 0, w, h); var R = K.rnd(5); for (var j = 0; j < 18; j++) for (var i = -1; i < 12; i++) { var x = i * 30 + (j % 2) * 15, y = j * 14; g.fillStyle = ["#c82838", "#b82030", "#d83848", "#a81828"][R() * 4 | 0]; g.fillRect(x, y, 28.6, 12.6); g.fillStyle = "#ffffff18"; g.fillRect(x, y, 28.6, 1.4); } }); }
  function spy(x, y, z, black, hold) {       // つばの広い帽子と，とがった鼻
    var g = DS.g, a = black ? "#181820" : "#ffffff", b = black ? "#ffffff" : "#181820"; g.save(); g.translate(x, y); g.scale(z, z); g.lineWidth = 1.3; g.strokeStyle = black ? "#ffffff" : "#181820"; g.lineJoin = "round";
    g.fillStyle = a; g.beginPath(); g.moveTo(-6, 13); g.quadraticCurveTo(-7, 3, 0, 2); g.quadraticCurveTo(7, 3, 6, 13); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-3, -4); g.lineTo(9, 1); g.lineTo(-1, 4); g.closePath(); g.fillStyle = "#fff"; g.fill(); g.stroke(); g.fillStyle = "#181820"; g.beginPath(); g.arc(1.2, -0.8, 1.1, 0, 7); g.fill();
    g.fillStyle = a; g.beginPath(); g.moveTo(-10, -3); g.quadraticCurveTo(0, -7, 10, -3); g.lineTo(9, -5); g.quadraticCurveTo(5, -6.5, 4, -7); g.lineTo(2.6, -13); g.lineTo(-3.4, -13); g.lineTo(-4.4, -7); g.quadraticCurveTo(-6, -6, -9.6, -5); g.closePath(); g.fill(); g.stroke(); g.fillStyle = b; g.fillRect(-4, -8.6, 8, 1.8); g.restore(); if (hold) icon(hold, x + 9 * z, y + 9 * z, 0.62 * z);
  }
  function icon(k, x, y, z) {
    var g = DS.g; g.save(); g.translate(x, y); g.scale(z, z); g.lineWidth = 1.4; g.strokeStyle = "#201018"; g.lineJoin = "round";
    if (k === 9) { g.fillStyle = "#e02838"; K.rr(g, -9, -5, 18, 12, 2); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-4, -5); g.lineTo(-4, -9); g.lineTo(4, -9); g.lineTo(4, -5); g.stroke(); g.fillStyle = "#ffd840"; g.fillRect(-6, -1, 3, 3); g.fillRect(3, -1, 3, 3); }
    else if (k === 5) { g.fillStyle = "#ff7030"; g.beginPath(); g.arc(0, 0, 8, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#ffe0b0"; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 7, -0.9, -0.2); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(0, 0, 2.6, 0, 7); g.fill(); g.stroke(); }
    else if (k === 6) { g.fillStyle = "#282838"; K.rr(g, -7, -9, 14, 18, 1.6); g.fill(); g.stroke(); g.strokeStyle = "#ffd840"; g.lineWidth = 1.2; g.beginPath(); g.arc(0, -2, 3.6, 0, 7); g.moveTo(-3.6, -2); g.lineTo(3.6, -2); g.moveTo(0, -5.6); g.lineTo(0, 1.6); g.stroke(); g.fillStyle = "#ffd840"; g.fillRect(-4.5, 4.4, 9, 1.6); }
    else if (k === 7) { g.strokeStyle = "#201018"; g.lineWidth = 5; var p = function () { g.beginPath(); g.arc(3.5, -3.5, 3.6, 0, 7); g.moveTo(1, -1); g.lineTo(-7, 7); g.moveTo(-5, 5); g.lineTo(-2.4, 7.6); g.stroke(); }; p(); g.strokeStyle = "#ffc020"; g.lineWidth = 2.4; p(); }
    else if (k === 8) { g.fillStyle = "#f4ecd0"; g.beginPath(); g.moveTo(-2.6, -5); g.quadraticCurveTo(-10, 2, -7, 8); g.lineTo(7, 8); g.quadraticCurveTo(10, 2, 2.6, -5); g.lineTo(4, -9); g.lineTo(-4, -9); g.closePath(); g.fill(); g.stroke(); txt("$", 0, -4, 11, "#208030", "center"); }
    else { g.fillStyle = YE; g.beginPath(); g.arc(0, 0, 7.5, 0, 7); g.fill(); g.stroke(); txt("?", 0, -6, 12, INK, "center"); }
    g.restore();
  }
  var FL = [["#58e8f0", "#30b8c8"], ["#80c0ff", "#4888d8"]];

  // ---- 1．みとりず ----
  function drawPlan(V) {
    var g = DS.g, ok = on(V), i; back();
    // テレビ
    K.rr(g, 3, 3, 236, 208, 14); g.fillStyle = K.grad(g, 0, 0, 0, 210, ["#ffb040", "#e07818"]); g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); K.rr(g, 11, 11, 220, 182, 12); g.fillStyle = "#0838a0"; g.fill(); g.stroke();
    g.fillStyle = "#1048c0"; for (i = 0; i < 10; i++) g.fillRect(21 + i * 22, 13, 0.7, 178); for (i = 0; i < 8; i++) g.fillRect(13, 24 + i * 22, 216, 0.7);
    if (!ok) { spy(82, 78, 2.6, false); spy(164, 78, 2.6, true); txt("作戦が はじまると，建物の", 121, 130, 13, "#fff", "center", 208); txt("見取り図が ここに 出ます", 121, 149, 13, "#fff", "center", 208); txt("だれが どの部屋に いるかも 分かる！", 121, 172, 10, YE, "center", 208); }
    else {
      var F = rooms.filter(function (r) { return r.f === floor; }), fs = {}, xs = rooms.map(function (r) { return r.x; }), ys = rooms.map(function (r) { return r.y; }), x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys); rooms.forEach(function (r) { fs[r.f] = 1; }); fs = Object.keys(fs).map(Number).sort();
      var cw = Math.min(66, 208 / (x1 - x0 + 1)), ch = Math.min(56, (fs.length > 1 ? 152 : 172) / (y1 - y0 + 1)), X = 121 - cw * (x1 - x0 + 1) / 2, Y = (fs.length > 1 ? 112 : 102) - ch * (y1 - y0 + 1) / 2;
      F.forEach(function (r) {
        var x = X + (r.x - x0) * cw + 1.5, y = Y + (r.y - y0) * ch + 1.5, w = cw - 3, h = ch - 3, c = FL[(r.x + r.y) % 2], d = Math.min(9, w * 0.16);
        g.fillStyle = c[1]; g.fillRect(x, y, w, h); g.fillStyle = c[0]; g.beginPath(); g.moveTo(x + d, y + h * 0.3); g.lineTo(x + w - d, y + h * 0.3); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.fill(); g.strokeStyle = INK; g.lineWidth = 0.9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + d, y + h * 0.3 - 0.5); g.lineTo(x + w - d, y + h * 0.3 - 0.5); g.lineTo(x + w, y); g.moveTo(x + d, y + h * 0.3); g.lineTo(x, y + h); g.moveTo(x + w - d, y + h * 0.3); g.lineTo(x + w, y + h); g.stroke(); g.lineWidth = 1.8; g.strokeRect(x, y, w, h);
        if (save.hint) { var L = r.in.filter(function (v) { return v >= 5 && v <= 9; }); if (save.hint === 1 && L.length) icon(0, x + w / 2, y + h * 0.2 + 1, Math.min(0.8, h / 50)); if (save.hint === 2) L.forEach(function (v, k) { icon(v, x + w / 2 + (k - (L.length - 1) / 2) * 17, y + h * 0.2 + 2, Math.min(0.8, h / 50)); }); }
        var a = r.i === V.wr, b = r.i === V.br, z = Math.min(1.05, h / 40, w / 40), yy = y + h - 14 * z; if (a) spy(x + (b ? w * 0.27 : w * (0.22 + 0.5 * Math.min(1, V.wp / 110))), yy, z, false, V.hw >= 5 && V.hw <= 9 ? V.hw : 0); if (b) spy(x + (a ? w * 0.7 : w * (0.22 + 0.5 * Math.min(1, V.bp / 110))), yy, z, true, V.hb >= 5 && V.hb <= 9 ? V.hb : 0);
      });
      if (fs.length > 1) fs.forEach(function (f, i) { var bx = 121 - fs.length * 21 + i * 42; K.rr(g, bx + 1, 14, 40, 18, 5); g.fillStyle = f === floor ? YE : "#2060d8"; g.fill(); txt(f + 1 + "F", bx + 21, 17, 11, f === floor ? INK : "#fff", "center"); DS.hit("fl:" + f, bx, 12, 42, 24); if (V.wf === f) spy(bx + 7, 24, 0.42, false); if (V.bf === f) spy(bx + 35, 24, 0.42, true); });
      if (V.wr === V.br && DS.tick & 4) txt("おなじ 部屋に いる！", 121, 178, 11, YE, "center", 200);
    }
    g.fillStyle = "#402010"; for (i = 0; i < 9; i++) g.fillRect(80 + i * 10, 200, 6, 2.4); [28, 50].forEach(function (x) { g.fillStyle = "#402010"; g.beginPath(); g.arc(x, 201, 5, 0, 7); g.fill(); g.fillStyle = "#ffe0a0"; g.fillRect(x - 0.8, 197, 1.6, 5); });
    // 右：時間と，だれが何を持っているか
    K.rr(g, 243, 3, 74, 40, 6); g.fillStyle = "#101010"; g.fill(); g.strokeStyle = "#ffb040"; g.lineWidth = 1.6; g.stroke(); txt("のこり", 280, 7, 9, "#ffb040", "center", 60); K.num(ok ? time(V) : "---", 280, 19, 2.3, ok && time(V) < 60 ? "#ff4040" : "#fff", { al: "center" });
    ITEMS.forEach(function (it, i) { var y = 47 + i * 25, q = ok ? where(V, it) : { w: 9 }; K.rr(g, 243, y, 74, 23, 5); g.fillStyle = q.w === 0 ? "#ffffff" : q.w === 1 ? "#282830" : "#ffe8c0"; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke(); icon(it[0], 256, y + 11.5, 0.86); if (q.w === 0 || q.w === 1) spy(281, y + 12, 0.72, q.w === 1); txt(q.w === 0 ? "シロ" : q.w === 1 ? "クロ" : q.w === 2 ? "かくれている" : q.w === 3 ? "？" : "―", q.w < 2 ? 304 : 292, y + 6, 10, q.w === 1 ? "#fff" : INK, "center", q.w < 2 ? 24 : 46); });
    K.btn("hint", 243, 174, 74, 37, "", save.hint > 0, { c: "#30a8d8", c2: "#1870a8", on: YE, on2: "#f0a818", line: INK }); txt("かくし場所", 280, 179, 10, save.hint ? INK : "#fff", "center", 66); txt(["出さない", "部屋だけ", "ぜんぶ"][save.hint], 280, 194, 11, save.hint ? RED : "#e0f8ff", "center", 66);
    if (msgT > 0) toast(121, 92);
  }
  function toast(x, y) { var g = DS.g; K.rr(g, x - 104, y, 208, 24, 8); g.fillStyle = INK; g.fill(); g.strokeStyle = YE; g.lineWidth = 1.5; g.stroke(); txt(msg, x, y + 6, 11.5, YE, "center", 196); }

  // ---- 2．しなもの ----
  function drawItems(V) {
    var g = DS.g, ok = on(V); back(); K.rr(g, 4, 4, 312, 142, 8); g.fillStyle = "#fff4d8"; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); txt("カバンと 4つの 品を そろえて だっしゅつ！", 160, 9, 12.5, RED, "center", 300);
    ITEMS.forEach(function (it, i) { var y = 28 + i * 23.4, q = ok ? where(V, it) : { w: 9 }; if (i % 2 === 0) { g.fillStyle = "#ffdca0"; g.fillRect(7, y, 306, 22.4); } icon(it[0], 24, y + 11.5, 0.95); txt(it[1], 42, y + 5, 12.5, INK, "left", 112); var s = q.w === 0 || q.w === 1 ? (q.w ? "クロが " : "シロが ") + (q.bag ? "カバンの中に" : "手に もっている") : q.w === 2 ? (q.bag ? "カバンの 中" : save.hint === 1 ? "？の 部屋の どれか" : save.hint ? (q.room.f ? q.room.f + 1 + "F " : "") + "左から " + col(q.room) + "，上から " + row(q.room) + "の 部屋" : "どこかの 家具の 中") : q.w === 3 ? "見あたらない" : "―"; if (q.w < 2) spy(170, y + 12, 0.74, q.w === 1); txt(s, q.w < 2 ? 188 : 164, y + 5.5, 11.5, q.w === 0 ? "#1060c0" : q.w === 1 ? RED : INK, "left", q.w < 2 ? 122 : 148); });
    K.rr(g, 4, 151, 312, 60, 8); g.fillStyle = "#fff4d8"; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); K.btn("hint", 12, 159, 142, 28, "", save.hint > 0, { c: "#30a8d8", c2: "#1870a8", on: YE, on2: "#f0a818", line: INK }); txt("かくし場所：" + ["出さない", "部屋だけ", "ぜんぶ"][save.hint], 83, 166, 12, save.hint ? INK : "#fff", "center", 134); K.btn("time", 166, 159, 142, 28, "時間を 60 ふやす", false, { c: "#f06820", c2: "#b83808", line: INK, ink: "#fff", z: 12 });
    txt("さわると，見取り図に かくし場所の 印が 出ます", 160, 193, 10, "#805030", "center", 300); if (msgT > 0) toast(160, 187);
  }
  function col(r) { return r.x - Math.min.apply(null, rooms.map(function (q) { return q.x; })) + 1; } function row(r) { return r.y - Math.min.apply(null, rooms.map(function (q) { return q.y; })) + 1; }
  DS.dbg = function () { var V = DS.V; return { on: on(V), rooms: rooms.length, w: V.wr, b: V.br, t: time(V), items: ITEMS.map(function (i) { var q = where(V, i); return [i[1], q.w, q.bag, q.room && q.room.i]; }), hint: save.hint }; };
  DS.start({
    assets: {}, font: { rows: [], daku: "none" }, init: function (V) { ["t0", "t1", "bag", "hw", "hb", "wr", "wf", "wx", "wy", "br", "bf", "bx", "by", "wp", "bp"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); if (DS.q.get("hint")) save.hint = +DS.q.get("hint"); }, update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; [drawPlan, drawItems][tab](V); K.tabs(TABS, tab, { bg: "#380810", on: YE, on2: OR, off: "#2060b0", off2: "#103870", inkOn: INK, inkOff: "#e0f0ff", line: "#200408", z: 13 }); },
    tap: function (id) { var V = DS.V; if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id.indexOf("fl:") === 0) floor = +id.slice(3); else if (id === "hint") { save.hint = (save.hint + 1) % 3; persist(); DS.buzz(15); } else if (id === "time") { if (!on(V) || !time(V)) return say("作戦中に さわってね"); var t = Math.min(999, time(V) + 60); DS.writes([[0xC0C0, (t / 10 % 10 | 0) << 4 | t % 10], [0xC0C1, V.t1 & 0xF0 | t / 100 | 0]]); DS.buzz(20); say("時間が ふえました"); } }
  });
})();
