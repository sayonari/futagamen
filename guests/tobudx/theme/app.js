/* Tobu Tobu Girl（白黒）と Deluxe（カラー）で共通の下画面．番地の違いだけ cfg.js（window.TB）
 *  この先 … 上の画面のまだ上にいる敵を，乱数の種から先回りして計算する．ゲームは，36 ドット登るごとに乱数を 2 回引いて，次の敵の横の位置と種類を決めている（公開されているソースと，実際の動きで確かめた）
 *  きろく … カートリッジに残っている 5 位までと，いまの面の点の見こみ　／　おたすけ … 噴射・ダッシュ・時間
 * 乱数：種（16 ビット）＝種 × 17 ＋ $5C93．返る値は上の 8 ビット */
(function () {
  "use strict";
  var K = window.DK, B = window.TB, TABS = ["この先", "きろく", "おたすけ"], tab = +(DS.q.get("tab") || 0);
  var S = 1, F = 2, A = 3, T = 4, D = 5, G = 6, STAGE = ["PLAINS", "CLOUDS", "SPACE", "DREAM", "HEAVEN"];
  // 面ごと・進み具合（39 ごと）ごとの，8 つの目に当たる敵．出典：作者が公開しているソース（MIT License，Copyright (c) 2017 Tangram Games）
  var LV = [[[D, D, T, T, T, T, T, T], [S, S, D, D, T, T, T, T], [S, S, S, D, D, D, T, T]], [[S, S, S, D, D, T, T, T], [S, S, A, A, D, D, T, T], [F, F, A, A, D, D, T, T]], [[S, S, A, A, D, D, T, T], [F, F, G, G, G, D, D, A], [F, F, F, D, G, G, G, A]], [[S, S, G, G, G, A, D, D], [F, F, S, G, G, G, D, A], [F, F, S, A, G, G, D, D]]];
  var SPIKE = [1, 1, 1, 3], CLOCK = [8, 10, 11, 14], STEP = [16, 24, 32, 40], MAXT = [56, 56, 64, 64], TIER = [[125, 115, 90], [110, 95, 80], [100, 90, 80], [85, 80, 70]], SKY = [["#50b8f8", "#c8f0ff"], ["#5878e0", "#e0e8ff"], ["#100830", "#5030a0"], ["#702868", "#f8a0c0"], ["#f0b860", "#fff4c8"]], GRAY = [["#b0b0b0", "#ffffff"], ["#909090", "#f0f0f0"], ["#202020", "#707070"], ["#404040", "#a8a8a8"], ["#c0c0c0", "#ffffff"]];
  var msg = "", msgT = 0, art = null, artT = -99, busy = false, hs = null, hsT = -999, alt = 0, view = 1, good = false, t0 = -99; function say(s) { msg = s; msgT = 36; }
  function on(V) { return V.gs === 4 && V.lv >= 1 && V.lv <= 5; }
  function score(V) { return Math.max(0, 3 * (MAXT[V.lv - 1] - V.el)) + V.kill; }
  function rank(s, l) { var t = TIER[l - 1]; return s >= t[0] ? "S" : s >= t[1] ? "A" : s >= t[2] ? "B" : "C"; }

  // ---- この先を計算する ----
  function ahead(V, n) {
    if (V.lv > 4) return []; var seed = V.lo | V.hi << 8, rnd = function () { seed = seed * 17 + 0x5C93 & 0xFFFF; return seed >> 8; }, lx = V.lx, rs = V.rs, nc = V.nc, st = STEP[V.lv - 1], out = [], sl = V.li < 10 && V["t" + V.li] ? moves(V["t" + V.li]) : 0, up = 36 - V.ns, k;
    for (k = 0; k < n; k++) {
      var climb = up + k * 36, pr = V.pr + Math.floor((V.sc + climb) / st); if (pr >= 111) { out.push({ t: 8, x: 96, h: (112 - V.pr) * st - V.sc + 56, s: 0 }); break; }
      var x = (lx + 32 + (rnd() & 63) & 127) + 24, d = rnd() & 7, L = LV[V.lv - 1][Math.min(2, pr / 39 | 0)], t = 0; for (; d < 8; d++) { if (L[d] > 2) { t = L[d]; rs = 0; break; } if (rs < SPIKE[V.lv - 1]) { t = L[d]; rs++; break; } } if (t === F && B.fire) rnd(); if (t === A || t === G) x = Math.max(40, Math.min(136, x));
      if (t) out.push({ t: t, x: x, h: climb, s: sl }); lx = x - 24; sl = Math.min(40, sl + moves(t)); if (--nc === 0) { nc = CLOCK[V.lv - 1]; out.push({ t: 7, x: (lx + 32 + (rnd() & 63) & 127) + 24, h: climb, s: sl }); }
    }
    return out;
  }
  function moves(t) { return t === D || t === F ? 9 : t === G ? 5 : 0; }      // 動く敵の後ろは，横の位置が少しずれる
  function update(V) {
    if (!on(V)) { if (V.gs !== 5) { art = null; good = false; t0 = DS.tick; } } else { view = V.lv; if (!art || DS.tick - artT > 90 || !good && DS.tick - artT > 5) load(); } if (DS.tick - hsT > 45) { hsT = DS.tick; DS.read(0x04000000, 64, function (b) { if (b) hs = b; }); }
  }
  // ---- 本物の絵：人物の絵の置き場から切り抜く ----
  var TILE = [0, 36, 76, 68, 52, 44, 60, 84, 116, 108], PAL = [0, 2, 2, 4, 3, 2, 3, 0, 6, 3];
  function load() {
    if (busy || !window.VR) return; busy = true; artT = DS.tick; VR.many([[VR.VRAM, 0x800], [VR.PAL, 128]], function (a) { busy = false; if (!a || !on(DS.V) || DS.V.ss) return; for (var q = 1; q < 8; q++) { for (var e = 0, w = 0; w < 64; w++) if (a[0][TILE[q] * 16 + w]) e++; if (e < 16) return; } if (B.color && (a[1][64 + 24 + 7] & 0x7C) > 0x20) return; good = DS.tick - t0 > 60;      // 始まってすぐは，前の画面の絵が残っているので，4 秒ほどは読み直す
      var o = [], tone = [0, 0xFFFFFFFF, 0xFF909090, 0xFF101010], c = B.color ? VR.rgb(a[1]) : null; TILE.forEach(function (t, i) { var pal = c ? c.subarray(32 + PAL[i] * 4, 36 + PAL[i] * 4) : tone; o.push([0, 1].map(function (f) { var p = VR.pic(16, 16), n = (t + (i > 0 && i < 8 ? f * 4 : i === 0 ? f * 4 : 0)) * 16; VR.gb(p, a[0], n, pal, 0, 0, 0, 0, true); VR.gb(p, a[0], n + 16, pal, 0, 8, 0, 0, true); VR.gb(p, a[0], n + 32, pal, 8, 0, 0, 0, true); VR.gb(p, a[0], n + 48, pal, 8, 8, 0, 0, true); return p.done(); })); }); art = o; });
  }
  function draw(t, x, y, z, a) { var g = DS.g, im = art && art[t] && art[t][DS.tick >> 3 & 1]; if (!im) { g.fillStyle = t < 3 ? "#e02020" : t === 7 ? "#f0c020" : "#6060c0"; g.beginPath(); g.arc(x, y, 6 * z, 0, 7); g.fill(); return; } g.save(); g.globalAlpha = a === undefined ? 1 : a; g.imageSmoothingEnabled = false; g.drawImage(im, x - 8 * z, y - 8 * z, 16 * z, 16 * z); g.restore(); }

  // ---- 部品 ----
  function txt(s, x, y, z, c, a, max) { K.fitx(s, x, y, z, c || B.ink, a || "left", max || 300, true); }
  function num(s, x, y, k, c, a) { K.num(String(s), x, y, k, c || B.ink, { al: a || "left" }); }
  function back() { K.put("bk", 0, 0, 320, 240, function (g, w, h) { g.fillStyle = B.bg; g.fillRect(0, 0, w, h); g.fillStyle = B.bg2; for (var j = 0; j < 20; j++) for (var i = 0; i < 26; i++) if ((i + j) % 2) { g.save(); g.translate(i * 13, j * 13); g.rotate(0.785); g.fillRect(-4.4, -4.4, 8.8, 8.8); g.restore(); } }); }
  function pane(x, y, w, h, c) { var g = DS.g; K.rr(g, x, y, w, h, 6); g.fillStyle = c || "#fff"; g.fill(); g.strokeStyle = B.ink; g.lineWidth = 1.6; g.stroke(); }
  function sky(x, y, w, h, l) { var g = DS.g, c = (B.color ? SKY : GRAY)[l - 1]; g.fillStyle = K.grad(g, 0, y, 0, y + h, [c[0], c[1]]); g.fillRect(x, y, w, h); g.fillStyle = l === 3 || l === 4 ? "rgba(255,255,255,.75)" : "rgba(255,255,255,.6)"; var R = K.rnd(l * 7), n; for (n = 0; n < (l === 3 ? 40 : 7); n++) { var X = x + R() * w, Y = y + ((R() * h + alt * 0.35) % h); if (l === 3) g.fillRect(X, Y, 1.2, 1.2); else { g.beginPath(); g.ellipse(X, Y, 15, 4.5, 0, 0, 7); g.ellipse(X + 8, Y - 3.5, 8, 4.5, 0, 0, 7); g.fill(); } } }

  // ---- 1．この先 ----
  function drawAhead(V) {
    back(); var g = DS.g, ok = on(V), X = 5, Y = 5, W = 218, H = 206, Z = 218 / 144, PY = 0.66, base = Y + H - 13, i; pane(X - 1, Y - 1, W + 2, H + 2, B.ink); g.save(); K.rr(g, X, Y, W, H, 5); g.clip(); sky(X, Y, W, H, ok ? V.lv : view);
    if (ok) alt += 0; g.fillStyle = "rgba(255,255,255,.4)"; g.fillRect(X, base + 1, W, 12); txt("ここから下が 上の画面", X + W / 2, base + 2, 9, B.ink, "center", 200);
    if (!ok) { txt("敵は この先 どこに いる？", X + W / 2, 70, 15, B.ink, "center", 205); txt("空に とび出すと，上の画面より", X + W / 2, 98, 11.5, B.ink, "center", 205); txt("ずっと 上の 敵が ここに 出ます", X + W / 2, 115, 11.5, B.ink, "center", 205); }
    else if (V.lv > 4) { txt("この道の 先は だれにも 分からない", X + W / 2, 80, 12, B.ink, "center", 205); }
    else {
      var L = ahead(V, 9); L.forEach(function (e, k) { var y = base - e.h * PY - 6, x = X + (e.x - 16) * Z, first = k === 0; if (y < Y - 14) return; if (e.t === 8) { g.fillStyle = "#ffffffc0"; g.beginPath(); g.arc(x, y, 18 + 2 * Math.sin(DS.tick / 4), 0, 7); g.fill(); draw(8, x, y, 1.6); txt("ゴール！", x, y + 16, 11, B.ink, "center"); return; }
        if (e.s) { g.fillStyle = "rgba(255,255,255,.35)"; K.rr(g, x - 11 - e.s * Z, y - 5, 22 + e.s * 2 * Z, 10, 5); g.fill(); } if (e.t < 3) { g.fillStyle = "rgba(240,30,40,.30)"; g.beginPath(); g.arc(x, y, 14 + Math.sin(DS.tick / 3) * 1.5, 0, 7); g.fill(); } if (e.t === 7) { g.fillStyle = "rgba(255,240,80,.7)"; g.beginPath(); g.arc(x, y, 14, 0, 7); g.fill(); }
        draw(e.t, x, y, 1.4); if (first) { g.strokeStyle = B.hot; g.lineWidth = 2; K.rr(g, x - 15, y - 14, 30, 28, 6); g.stroke(); txt("つぎ", x > X + W - 50 ? x - 32 : x + 32, y - 6, 11, B.hot, "center"); } });
    }
    g.restore();
    // 右の欄
    pane(229, 4, 87, 126); var tx = 243, ty = 13, th = 104; g.fillStyle = B.ink; K.rr(g, tx - 3, ty - 2, 6, th + 4, 3); g.fill(); g.fillStyle = "#fff"; g.fillRect(tx - 1, ty, 2, th); if (ok) { var p = Math.min(1, V.pr / 112), py = ty + th - p * th; if (V.lp) { var ly = ty + th - V.lp * 1.5 / 112 * th; g.fillStyle = B.hot; g.beginPath(); g.moveTo(tx + 3, ly); g.lineTo(tx + 12, ly - 4); g.lineTo(tx + 12, ly + 4); g.fill(); } g.fillStyle = B.hot; g.beginPath(); g.arc(tx, py, 6, 0, 7); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.6; g.stroke(); draw(8, tx, ty + 3, 0.8); }
    txt(ok ? STAGE[V.lv - 1] : "STAGE", 286, 8, 9.5, B.ink, "center", 56); txt("ゴールまで", 286, 22, 8.5, "#707080", "center", 56); num(ok ? Math.max(0, 100 - Math.round(V.pr / 1.12)) + "%" : "--", 286, 34, 1.7, B.ink, "center"); txt("のこり時間", 286, 54, 8.5, "#707080", "center", 56); num(ok ? V.rt : "--", 286, 65, 2.4, ok && V.rt < 12 ? "#e01020" : B.ink, "center"); txt("ダッシュ", 286, 89, 8.5, "#707080", "center", 56); for (i = 0; i < 3; i++) { g.fillStyle = ok && i < V.ds ? B.hot : "#d0d0d8"; K.rr(g, 264 + i * 15.5, 101, 13, 8, 2); g.fill(); } K.rr(g, 262, 114, 49, 9, 3); g.fillStyle = B.ink; g.fill(); if (ok && V.bl > 4) { K.rr(g, 263.5, 115.5, 46 * V.bl / 128, 6, 2); g.fillStyle = "#ff8020"; g.fill(); }
    pane(229, 134, 87, 77); txt("いま ゴールしたら", 272.5, 138, 8.8, "#707080", "center", 80); if (ok && V.lv < 5) { var sc = score(V), r = rank(sc, V.lv), t = TIER[V.lv - 1], up = r === "S" ? 0 : t[["A", "B", "C"].indexOf(r)] - sc; K.rr(g, 234, 151, 30, 34, 5); g.fillStyle = r === "S" ? "#f0b800" : r === "A" ? "#e03848" : r === "B" ? "#3878d8" : "#808890"; g.fill(); num(r, 249, 157, 2.6, "#fff", "center"); num(sc, 290, 153, 2, B.ink, "center"); txt("たおした " + V.kill, 290, 174, 8.8, "#707080", "center", 46); txt(r === "S" ? "いちばん 上の ランク！" : ["S", "A", "B"][["A", "B", "C"].indexOf(r)] + "まで あと " + up + "点", 272.5, 193, 9.8, B.hot, "center", 80); } else txt("―", 272.5, 164, 16, "#b0b0b8", "center");
  }
  // ---- 2．きろく ----
  function drawRec(V) {
    back(); var g = DS.g, i, l = view > 4 ? 4 : view; for (i = 0; i < 4; i++) { var on1 = i + 1 === l; K.rr(g, 5 + i * 78.5, 4, 75, 24, 5); g.fillStyle = on1 ? B.hot : "#fff"; g.fill(); g.strokeStyle = B.ink; g.lineWidth = 1.5; g.stroke(); txt(STAGE[i], 42.5 + i * 78.5, 10, 12, on1 ? "#fff" : B.ink, "center"); DS.hit("st:" + (i + 1), 5 + i * 78.5, 2, 75, 28); }
    pane(5, 33, 190, 178); txt("ハイスコア（カートリッジの 記録）", 100, 38, 10, "#707080", "center", 180); for (i = 0; i < 5; i++) { var y = 55 + i * 30, e = hs ? hs[(l - 1) * 16 + i * 2] : 0, s = hs ? hs[(l - 1) * 16 + i * 2 + 1] : 0; if (i % 2 === 0) { g.fillStyle = B.stripe; g.fillRect(8, y - 2, 184, 29); } num(i + 1, 20, y + 7, 1.5, "#9090a0", "center"); if (e && e < 255) { var r = rank(s, l); K.rr(g, 36, y + 2, 22, 21, 4); g.fillStyle = r === "S" ? "#f0b800" : r === "A" ? "#e03848" : r === "B" ? "#3878d8" : "#808890"; g.fill(); num(r, 47, y + 7, 1.5, "#fff", "center"); num(s, 108, y + 5, 2, B.ink, "center"); num((e / 60 | 0) + ":" + DS.pad(e % 60, 2, "0"), 184, y + 7, 1.4, "#606070", "right"); } else txt("まだ ありません", 116, y + 6, 10.5, "#a0a0a8", "center"); }
    pane(200, 33, 115, 100); txt("ランクの 点", 257, 38, 10, "#707080", "center"); ["S", "A", "B"].forEach(function (r, i) { var y = 53 + i * 25; K.rr(g, 212, y, 24, 21, 4); g.fillStyle = ["#f0b800", "#e03848", "#3878d8"][i]; g.fill(); num(r, 224, y + 5, 1.5, "#fff", "center"); num(TIER[l - 1][i], 276, y + 3, 1.9, B.ink, "center"); });
    pane(200, 138, 115, 73); txt("点の 決まりかた", 257, 143, 10, "#707080", "center"); txt("早さ：(" + MAXT[l - 1] + " − 秒) × 3", 257, 160, 10.5, B.ink, "center", 106); txt("＋ たおした 数 × 1", 257, 176, 10.5, B.ink, "center", 106); txt("下ダッシュで ふむと たおせる", 257, 193, 9, B.hot, "center", 106);
  }
  // ---- 3．おたすけ ----
  function drawHelp(V) {
    back(); var ok = on(V); [["bl", "噴射を 満タンに", "B ボタンで 空を とぶ 力", "#ff8020"], ["ds", "ダッシュを 3回に", "A ＋ 十字ボタンの ダッシュ", "#3080e0"], ["rt", "時間を いっぱいに", "のこり時間を 32秒に", "#20a060"]].forEach(function (q, i) { var y = 5 + i * 57; K.card(10, y, 300, 52, { c: ok ? "#fff" : "#d8d8e0", c2: ok ? "#f4f0ff" : "#c8c8d0", line: q[3], lw: 2.2, r: 8, key: q[0] + ok }); var g = DS.g; K.rr(g, 17, y + 7, 40, 38, 6); g.fillStyle = q[3]; g.fill(); if (i === 0) { for (var k = 0; k < 4; k++) { g.fillStyle = k * 32 < V.bl && ok ? "#fff" : "#ffffff60"; g.fillRect(22 + k * 8, y + 20, 6.4, 12); } } else if (i === 1) for (k = 0; k < 3; k++) { g.fillStyle = ok && k < V.ds ? "#fff" : "#ffffff60"; g.fillRect(22 + k * 11, y + 19, 8.6, 14); } else draw(7, 37, y + 26, 1.7); txt(q[1], 68, y + 8, 15, ok ? B.ink : "#8888a0", "left", 236); txt(q[2], 68, y + 31, 10.5, "#707080", "left", 236); DS.hit("h:" + q[0], 10, y, 300, 52); });
    pane(10, 177, 300, 33); txt(msgT > 0 ? msg : "使っても ゲームの ハイスコアには のこります．れんしゅうに どうぞ", 160, 188, 10.5, msgT > 0 ? B.hot : B.ink, "center", 288);
  }
  DS.dbg = function () { var V = DS.V; return { on: on(V), lv: V.lv, pr: V.pr, rt: V.rt, el: V.el, kill: V.kill, sc: score(V), ahead: ahead(V, 6), art: !!art, hs: hs && Array.from(hs.slice(0, 10)) }; };
  var IDS = Object.keys(B.v);
  DS.start({
    assets: {}, font: { rows: [], daku: "none" }, init: function (V) { IDS.concat(["t0", "t1", "t2", "t3", "t4", "t5", "t6", "t7", "t8", "t9"]).forEach(function (k) { if (!(k in V)) V[k] = 0; }); }, update: update, closed: function () { art = null; good = false; },
    draw: function (g, V) { if (msgT > 0) msgT--; [drawAhead, drawRec, drawHelp][tab](V); K.tabs(TABS, tab, B.tabs); },
    tap: function (id) { var V = DS.V; if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id.indexOf("st:") === 0) view = +id.slice(3); else if (id.indexOf("h:") === 0) { var k = id.slice(2); if (!on(V) || V.ss) return say("空を とんでいる ときに さわってね"); DS.write(B.v[k], { bl: 128, ds: 3, rt: 32 }[k]); DS.buzz(20); say({ bl: "噴射が 満タン！", ds: "ダッシュ 3回！", rt: "時間が いっぱい！" }[k]); } }
  });
})();
