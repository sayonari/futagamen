/* 超魔界村：面の全体図と近くの地形・かくれた宝箱の気配・武器の蔵・行った所から始めるしおり．絵は live.js が遊んでいるゲームから読む */
(function () {
  "use strict";
  var GO = "#ffc24a", RD = "#e8391c", BN = "#f2e2c0", DK1 = "#1a0a0c", TABS = ["地図", "武具", "旅路"], HK = "#6a1418";
  var ORD = [0, 1, 2, 3, 6, 7, 8, 9], NAME = { 0: "死者の 眠る 丘", 1: "幽霊船と 荒れる 海", 2: "炎の 洞くつと 塔", 3: "うごめく 迷宮", 6: "吹雪の 森と 氷の 山", 7: "魔城の 門", 8: "魔城の 奥", 9: "玉座の 間" }, HALF = { 0: 1, 1: 1, 2: 1, 6: 1, 8: 1 };
  var WEP = ["ヤリ", "短剣", "ボウガン", "カマ", "たいまつ", "オノ", "三方剣", "腕輪"], ARM = ["はだか", "鋼の 鎧", "青銅の 鎧", "青銅の 鎧", "黄金の 鎧"];
  var tab = +(DS.q.get("tab") || 0), msg = "", msgT = 0, see = false, seeFor = -1, vx = null, vy = 0, tries = 0;
  var save = Object.assign({ been: {}, wep: { 0: 1 }, box: {}, icon: {}, pick: null }, DS.load("chomakai_ds", {}));
  Object.keys(save.icon).forEach(function (k) { var im = new Image(); im.onload = function () { if (!CM.icon[k]) CM.icon[k] = im; }; im.src = save.icon[k]; });
  CM.gotIcon = function (w, c) { try { save.icon[w] = c.toDataURL(); persist(); } catch (e) {} };
  function persist() { DS.save("chomakai_ds", save); }
  function say(s, t) { msg = s; msgT = t || 45; }
  function noOf(i) { return ORD.indexOf(i); }
  function stName(i) { return i === 9 ? "最後" : noOf(i) + 1 + "面"; }

  function update(V, first) {
    CM.tick(V); if (V.mode === 2) { if (!first && save.pick && tries < 25) { tries++; DS.writes([[0x7E028D, save.pick[0]], [0x7E028F, save.pick[1]]]); } } else if (V.mode === 4 || V.mode === 0) { if (V.mode === 4 && tries && save.pick) { save.pick = null; persist(); } tries = 0; }      // 面を読みこむ前（場面 2）の間に書く
    if (!CM.play(V) || !(V.idx in NAME)) return; var k = V.idx + "-" + (V.half && HALF[V.idx] ? 1 : 0); if (!save.been[k]) { save.been[k] = 1; persist(); } if (V.wep < 16 && !save.wep[V.wep]) { save.wep[V.wep] = 1; persist(); } if (seeFor !== V.idx) { see = false; seeFor = V.idx; }
  }
  CM.each = function () { var V = DS.V, b = save.box[V.idx] || (save.box[V.idx] = []), ch = false; CM.objs.forEach(function (o) { if (o.t === 0x3F && o.s > 18 && o.c === 0x02B72C && b.indexOf(o.k) < 0) { b.push(o.k); ch = true; say("宝箱を 見つけた！"); } }); if (ch) persist(); };
  function appeared(k) { return CM.objs.some(function (o) { return o.t === 0x3F && o.k === k && o.c === 0x02B72C; }); }
  function found(k) { return (save.box[DS.V.idx] || []).indexOf(k) >= 0; }

  // ---- おたすけ ----
  function wear() { var V = DS.V; if (!CM.play(V)) return say("たたかっている ときに さわってね"); if (V.arm > 0) return say("鎧は もう 着ています"); DS.write(0x7E14BA, 1); V.arm = 1; say("鋼の 鎧を 着た！"); DS.buzz(20); DK.kick("arm"); }
  function arms(i) { var V = DS.V; if (!CM.play(V)) return say("たたかっている ときに さわってね"); var strong = V.arm === 4 ? 1 : 0, v = i * 2 + (i < 7 ? strong : 0); if (!save.wep[i * 2] && !save.wep[i * 2 + 1]) return say("まだ 手にしていない 武器です"); if (i === 7 && V.wep >> 1 === 7 || V.wep === v) return say("いま 持っています"); if (V.wep >> 1 === 7) return say("腕輪は 手ばなせません"); DS.write(0x7E14D3, v); V.wep = v; say(WEP[i] + "に 持ちかえた！"); DS.buzz(15); DK.kick("wep"); }
  function pick(i, h) { if (!save.been[i + "-" + h]) return say("まだ 行っていません"); var p = save.pick; if (p && p[0] === i && p[1] === h) { save.pick = null; say("しおりを はずした"); } else { save.pick = [i, h]; say("つぎの はじまりは ここから！", 60); } DS.buzz(15); persist(); }

  // ---- 部品：魔道書の革と金具 ----
  function txt(s, x, y, z, c, a, max) { DK.fitx(s, x, y, z, c || BN, a || "left", max || 300, true); }
  function back() { DK.put("bk", 0, 0, 320, 240, function (g, w, h) { var R = DK.rnd(5), i; g.fillStyle = DK.rad(g, 160, 105, 20, 220, ["#4a0f14", "#14060a"]); g.fillRect(0, 0, w, h); for (i = 0; i < 900; i++) { g.globalAlpha = 0.12 * R(); g.fillStyle = i & 1 ? "#ff8050" : "#000"; g.beginPath(); g.ellipse(R() * w, R() * h, R() * 5 + 1, R() * 2 + 0.6, R() * 3, 0, 6.3); g.fill(); } g.globalAlpha = 1; }); }
  function frame(x, y, w, h, fill) {      // 上の画面の武器の枠にならった，角の丸い金の飾り枠
    DK.put("fr" + [w, h, fill], x - 5, y - 5, w + 10, h + 10, function (g) { g.translate(5, 5); g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(1.5, 2.5, w, h); g.fillStyle = fill || "#0a0406"; g.fillRect(0, 0, w, h); [["#5a1408", 4.4], ["#d8580c", 3], ["#ffd060", 1.2]].forEach(function (q) { g.strokeStyle = q[0]; g.lineWidth = q[1]; g.strokeRect(0, 0, w, h); }); [[0, 0], [w, 0], [0, h], [w, h]].forEach(function (p) { [["#5a1408", 4.6], ["#e8680c", 3.6], ["#ffe080", 1.8], [RD, 1.1]].forEach(function (q) { g.fillStyle = q[0]; g.beginPath(); g.arc(p[0], p[1], q[1], 0, 6.3); g.fill(); }); }); });
  }
  function chest(x, y, z, open) { var g = DS.g; g.save(); g.translate(x, y); g.scale(z, z); g.lineWidth = 1; g.strokeStyle = "#2a0804"; g.fillStyle = "#c8380c"; DK.rr(g, -6, -2, 12, 6, 1); g.fill(); g.stroke(); g.fillStyle = "#f06818"; if (open) { g.beginPath(); g.moveTo(-6, -4); g.lineTo(-5, -8); g.lineTo(5, -8); g.lineTo(6, -4); g.closePath(); } else DK.rr(g, -6, -6, 12, 4.4, 2); g.fill(); g.stroke(); g.fillStyle = "#ffe070"; g.fillRect(-1.2, open ? -1 : -3, 2.4, 3); g.fillRect(-4.6, -1.6, 1, 5.4); g.fillRect(3.6, -1.6, 1, 5.4); g.restore(); }
  function hero(x, y, z, arm) { var h = CM.hero, g = DS.g; if (!h) return arthur(x, y, z, arm); g.imageSmoothingEnabled = false; g.drawImage(h, x - 24 * z, y - 30 * z, 48 * z, 48 * z); }
  function flame(x, y, z) { var g = DS.g, t = Math.sin(DS.tick * 0.9 + x) * 0.8; g.save(); g.translate(x, y); g.scale(z, z); [["#e82808", 1], ["#ffa020", 0.65], ["#fff0a0", 0.32]].forEach(function (q) { g.fillStyle = q[0]; g.beginPath(); g.moveTo(0, 4 * q[1] + (1 - q[1]) * 3); g.quadraticCurveTo(-5 * q[1], 2, -2 * q[1] + t * 0.4, -3 * q[1]); g.quadraticCurveTo(0, -1, t, -8 * q[1] + 2); g.quadraticCurveTo(1, -2, 3 * q[1], -2 * q[1]); g.quadraticCurveTo(5 * q[1], 2, 0, 4 * q[1] + (1 - q[1]) * 3); g.fill(); }); g.restore(); }
  function arthur(x, y, z, arm) { var g = DS.g, c = ["#e8a878", "#c8d4ec", "#58c088", "#58c088", "#ffc830"][arm] || "#c8d4ec"; g.save(); g.translate(x, y); g.scale(z, z); g.lineWidth = 1.2; g.strokeStyle = "#180808"; g.fillStyle = "#e82818"; g.beginPath(); g.moveTo(0, -10); g.quadraticCurveTo(-6, -13, -7, -7); g.lineTo(-2, -7); g.fill(); g.stroke(); g.fillStyle = arm ? c : "#8a5020"; DK.rr(g, -5, -8, 10, 9, 3.4); g.fill(); g.stroke(); g.fillStyle = arm ? "#201018" : "#f0b888"; g.fillRect(-1, -5, 6, 3); g.fillStyle = c; DK.rr(g, -5.5, 1, 11, 7, 2); g.fill(); g.stroke(); g.restore(); }
  function head(V) { frame(4, 4, 312, 16, "#2a080c"); if (msgT > 0) { DS.rect(6, 6, 308, 12, GO); txt(msg, 160, 6.6, 10, "#2a0408", "center", 300); return; } if (!CM.play(V) || !(V.idx in NAME)) { txt(save.pick ? stName(save.pick[0]) + (save.pick[1] ? "の なかばから" : "から") + " はじまります" : "超魔界村", 160, 6.6, 10, GO, "center", 300); return; } txt(stName(V.idx) + "　" + NAME[V.idx], 10, 6.6, 10, GO, "left", 160); txt(ARM[V.arm] || "", 226, 6.6, 9.5, ["#ffb090", "#d8e4ff", "#90f0b8", "#90f0b8", "#ffe060"][V.arm], "right", 50); txt("時間 " + V.t0 + ":" + V.t1 + V.t2, 309, 6.6, 10, V.t0 === 0 && DS.tick & 4 ? RD : BN, "right", 70); }

  // ---- 1．地図 ----（横長の面は 近くを上・全体を下に，縦長の面は 左右に分ける）
  function drawMap(V) {
    var g = DS.g, S = CM.stage, on = CM.play(V) && S && S.idx === V.idx; back(); head(V); if (!on) { frame(4, 25, 312, 108); return wait(V); }
    var W = S.m7 ? 1024 : S.w * 256, H = S.m7 ? 1024 : S.h * 256, k = H / W, tall = k > 0.55, A = tall ? [4, 25, 196, 164] : k > 0.25 ? [4, 25, 312, 86] : [4, 25, 312, 108], by = tall ? 194 : A[3] + 31;
    near(V, S, A[0], A[1], A[2], A[3], W, H);
    var nr = null; CM.chests.forEach(function (c) { if (appeared(c.k) || found(c.k)) return; var d = Math.hypot(c.x - V.x, c.y - V.y); if (nr === null || d < nr) nr = d; });
    var n = CM.chests.length, fd = CM.chests.filter(function (c) { return found(c.k); }).length; frame(4, by, 312, 17, "#2a080c"); chest(16, by + 10, 1, false); txt(n ? "かくれた 宝箱　見つけた " + fd + "／" + n : "この面に かくれた 宝箱は ありません", 28, by + 3.6, 9.5, BN, "left", n ? 116 : 270); if (n) { if (nr !== null && nr < 260) { var hot = nr < 90; txt(hot ? "すぐ そばに…！" : "なにか かくれている…", 235, by + 3.6, 9.5, DS.tick >> 2 & 1 || !hot ? GO : "#fff", "right", 86); } DK.btn("see", 240, by + 2, 73, 13, see ? "場所を かくす" : "場所を 見る", see, { c: "#7a1a14", c2: "#4a0c0c", ink: GO, on: GO, on2: "#d87818", inkOn: "#2a0408", z: 9 }); DS.hit("see", 236, by - 5, 84, 26); }
    if (tall) overview(V, S, 206, 25, 110, 164); else overview(V, S, 4, by + 23, 312, 187 - by);
  }
  function near(V, S, X, Y, w0, h0, W, H) {
    var g = DS.g, Z = 0.5, w = w0 / Z, h = h0 / Z, tx = Math.max(0, Math.min(W - w, V.x - w / 2)), ty = Math.max(0, Math.min(H - h, V.y - h * 0.58)), x, y; frame(X, Y, w0, h0); if (vx === null || Math.abs(vx - tx) + Math.abs(vy - ty) > 400) { vx = tx; vy = ty; } vx += (tx - vx) * 0.35; vy += (ty - vy) * 0.35;
    g.save(); g.beginPath(); g.rect(X, Y, w0, h0); g.clip(); g.fillStyle = "#000"; g.fillRect(X, Y, w0, h0); g.save(); g.translate(X, Y); g.scale(Z, Z); g.translate(-vx, -vy); g.imageSmoothingEnabled = true; var both = V.cx === V.cx1 && V.cy === V.cy1;
    if (S.m7) { if (S.over) g.drawImage(S.over, 0, 0); } else { for (y = Math.max(0, vy >> 8); y <= (vy + h) >> 8; y++) for (x = Math.max(0, vx >> 8); x <= (vx + w) >> 8; x++) { var c = CM.chunk(x, y, both); if (c) g.drawImage(c, x * 256, y * 256); } var N = CM.now; if (N && Math.abs(N.x - V.cx) < 400) { g.fillStyle = "#000"; g.fillRect(N.x, N.y, 256, 224); g.drawImage(N.c, 0, 0, 256, 224, N.x, N.y, 256, 224); } }
    var P = CM.spr; if (P) g.drawImage(P.c, P.x, P.y); g.strokeStyle = "rgba(255,224,120,.5)"; g.lineWidth = 2; g.setLineDash && g.setLineDash([8, 8]); g.strokeRect(V.cx + 1, V.cy + 1, 254, 222); g.setLineDash && g.setLineDash([]); g.restore();
    function pt(q, r) { return [X + (q - vx) * Z, Y + (r - vy) * Z]; } function out(o) { return !P || o.x < V.cx - 8 || o.x > V.cx + 264 || o.y < V.cy - 8 || o.y > V.cy + 232; }
    CM.objs.forEach(function (o) { if (o.s < 19 || !out(o)) return; var p = pt(o.x, o.y); if (o.t === 0x6A) { g.fillStyle = "#fff"; g.strokeStyle = "#402008"; g.lineWidth = 1; g.beginPath(); g.arc(p[0], p[1], 3.4, 0, 6.3); g.fill(); g.stroke(); txt("$", p[0], p[1] - 4, 6.5, "#402008", "center"); } else if (o.t === 0x3F) { if (o.c === 0x02B72C) chest(p[0], p[1], 1, false); } else if (o.t !== 0x27) flame(p[0], p[1], 0.75); });
    if (see) CM.chests.forEach(function (c) { if (appeared(c.k)) return; var a = pt(c.x, c.y), b = pt(c.bx, c.by); g.strokeStyle = "rgba(255,224,120,.75)"; g.lineWidth = 1; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); DK.glint(a[0], a[1], 6 + 2 * DK.pulse(14), "#fff6b0"); g.save(); g.globalAlpha = 0.85; chest(b[0], b[1], 0.9, found(c.k)); g.restore(); });
    var me = pt(V.x, V.y); if (!P) arthur(me[0], me[1] - 1, 1.05, V.arm); g.fillStyle = GO; g.strokeStyle = "#3a0c04"; g.lineWidth = 1; var ay = me[1] - 19 - Math.abs(Math.sin(DS.tick / 5)) * 3; g.beginPath(); g.moveTo(me[0], ay + 5); g.lineTo(me[0] - 4, ay); g.lineTo(me[0] + 4, ay); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
  function overview(V, S, X, Y, W, H) {      // 面の全体：横に長い面は折り返す
    var g = DS.g, w = S.m7 ? 1024 : S.w * 256, h = S.m7 ? 1024 : S.h * 256, r, best = [0, 1], cut = [0, 0]; frame(X, Y, W, H, "#1c0c06"); if (!S.over) return; for (r = 1; r <= 3; r++) { var z = Math.min(W * r / w, (H - (r - 1) * 2) / r / h); if (z > best[0] * 1.02) best = [z, r]; } z = best[0]; r = best[1]; var per = Math.min(w, W / z), rh = h * z + 2, ox = X + (W - Math.min(per, w) * z) / 2, oy = Y + (H - rh * r + 2) / 2, k = S.over.width / w; if (r > 1) per = w / r, ox = X + (W - per * z) / 2;
    g.imageSmoothingEnabled = true; if ("imageSmoothingQuality" in g) g.imageSmoothingQuality = "high"; for (var i = 0; i < r; i++) { g.drawImage(S.over, i * per * k, 0, per * k, h * k, ox, oy + i * rh, per * z, h * z); if (i) DS.rect(ox, oy + i * rh - 1.5, per * z, 0.8, "#5a3010"); }
    function at(x, y) { var q = Math.max(0, Math.min(r - 1, x / per | 0)); return [ox + (x - q * per) * z, oy + q * rh + y * z]; } if (see) CM.chests.forEach(function (c) { var p = at(c.bx, c.by); chest(p[0], p[1], 0.5, found(c.k)); }); var p = at(V.x, V.y), q = 3.4 + DK.pulse(12) * 1.2; g.fillStyle = "#fff"; g.beginPath(); g.arc(p[0], p[1], q, 0, 6.3); g.fill(); g.fillStyle = RD; g.beginPath(); g.arc(p[0], p[1], q - 1.3, 0, 6.3); g.fill();
  }
  function wait(V) {      // 面の外：燃える墓場の道（自分で描いた絵）
    var g = DS.g, i; g.save(); g.beginPath(); g.rect(4, 25, 312, 186); g.clip(); g.fillStyle = DK.grad(g, 0, 25, 0, 211, ["#0c0414", "#3a0a1c", "#8a2010"]); g.fillRect(4, 25, 312, 186); g.fillStyle = "#f4e8c0"; g.beginPath(); g.arc(250, 66, 21, 0, 6.3); g.fill(); g.fillStyle = "#2a0818"; g.beginPath(); g.arc(258, 60, 20, 0, 6.3); g.fill(); g.fillStyle = "#14060c"; g.beginPath(); g.moveTo(4, 211); for (i = 0; i <= 20; i++) g.lineTo(4 + i * 15.6, 172 - Math.sin(i * 0.7) * 10 - (i % 5 === 2 ? 5 : 0)); g.lineTo(316, 211); g.fill();
    for (i = 0; i < 7; i++) { var x = 26 + i * 44, y = 166 - Math.sin((x - 4) / 15.6 * 0.7) * 10; g.save(); g.translate(x, y); g.rotate((i % 3 - 1) * 0.12); g.fillStyle = "#4a4458"; DK.rr(g, -8, -18, 16, 24, 7); g.fill(); g.fillStyle = "#1c1824"; g.fillRect(-1.2, -14, 2.4, 11); g.fillRect(-4, -11, 8, 2.2); g.restore(); if (i % 2) flame(x + 22, y + 2, 1.5); } arthur(154, 146, 2.4, 1); g.restore(); frame(4, 25, 312, 186, "rgba(0,0,0,0)"); DK.txt("地図は 冒険が はじまると ひらきます", 160, 40, 12, "#fff", "center", "#1a040c", 3); DK.txt("むずかしい 所は「旅路」で そこから はじめられます", 160, 60, 9.5, GO, "center", "#1a040c", 3);
  }

  // ---- 2．武具 ----
  function wicon(i, x, y, z) { var im = CM.icon[i * 2] || CM.icon[i * 2 + 1], g = DS.g; if (!im || !im.width) return false; g.imageSmoothingEnabled = false; g.drawImage(im, x - 8 * z, y - 8 * z, 16 * z, 16 * z); return true; }
  function drawArms(V) {
    var g = DS.g, i, on = CM.play(V); back(); head(V); frame(4, 25, 104, 186, "#1c080a"); txt("いまの いでたち", 56, 30, 9.5, GO, "center", 96); g.fillStyle = DK.rad(g, 56, 88, 4, 48, ["rgba(255,160,60,.35)", "rgba(0,0,0,0)"]); g.fillRect(6, 40, 100, 96); (on ? hero(56, 92 + (DK.t("arm", 10) >= 0 ? -4 : 0), 2, V.arm) : arthur(56, 86, 3.6, 1)); txt(on ? ARM[V.arm] || "" : "-", 56, 126, 11, BN, "center", 90); txt(on ? WEP[V.wep >> 1] + (V.wep & 1 && V.wep < 14 ? "（魔力）" : "") : "-", 56, 142, 10, GO, "center", 94);
    var need = on && V.arm === 0; DK.card(10, 160, 92, 44, { c: need ? "#e8780c" : "#5a1810", c2: need ? "#a83808" : "#3a0c0a", line: GO, r: 5, key: "w" + need }); txt("鎧を 着なおす", 56, 167, 11, need ? "#fff8d0" : "#c89878", "center", 84); txt(need ? "さわって 着る" : on ? "はだかの ときだけ" : "-", 56, 184, 8.5, need ? "#fff" : "#a87058", "center", 84); DS.hit("wear", 6, 156, 100, 54);
    frame(114, 25, 202, 186, "#1c080a"); txt("武器の 蔵", 215, 30, 10.5, GO, "center", 120); for (i = 0; i < 8; i++) { var x = 120 + i % 4 * 48.5, y = 45 + (i >> 2) * 78, have = save.wep[i * 2] || save.wep[i * 2 + 1], now = on && V.wep >> 1 === i; DK.card(x, y, 45, 72, { c: now ? "#c84a10" : "#3c1012", c2: now ? "#7a1c08" : "#22080a", line: now ? "#ffe080" : "#7a3018", r: 4, key: "a" + now }); if (have) { if (!wicon(i, x + 22.5, y + 27 - (now && DK.t("wep", 8) >= 0 ? 3 : 0), 2)) txt(WEP[i][0], x + 22.5, y + 14, 22, GO, "center"); txt(WEP[i], x + 22.5, y + 54, 9.5, now ? "#fff" : BN, "center", 41); } else { txt("?", x + 22.5, y + 12, 26, "#5a2418", "center"); txt("- - -", x + 22.5, y + 54, 9, "#7a4030", "center"); } DS.hit("w:" + i, x - 1, y - 2, 48, 76); }
    txt("手にしたことの ある 武器に 持ちかえられます", 215, 199, 8.5, "#d8a878", "center", 194);
  }

  // ---- 3．旅路：行った所から ----
  function drawPath(V) {
    var g = DS.g, on = CM.play(V); back(); head(V); frame(4, 25, 312, 186, "#c8a468"); DK.put("map", 6, 27, 308, 182, function (g, w, h) { DK.paint.paper(g, w, h, { c: "#dcbc80", c2: "#b88c50", stain: "#7a3c18", edge: "rgba(70,20,6,.55)" }); });
    g.strokeStyle = "#8a2010"; g.lineWidth = 2; g.setLineDash && g.setLineDash([5, 4]); g.beginPath(); ORD.forEach(function (id, i) { var p = pos(i); g[i ? "lineTo" : "moveTo"](p[0], p[1]); }); g.stroke(); g.setLineDash && g.setLineDash([]); function pos(i) { return [42 + (i < 4 ? i : 7 - i) * 78.5, i < 4 ? 62 : 146]; }
    ORD.forEach(function (id, i) { var p = pos(i), a = save.been[id + "-0"], b = save.been[id + "-1"], now = on && V.idx === id, known = a || b, h; g.fillStyle = "rgba(60,16,4,.35)"; g.beginPath(); g.arc(p[0] + 1, p[1] + 2, 15, 0, 6.3); g.fill(); g.fillStyle = known ? "#8a1810" : "#a08050"; g.beginPath(); g.arc(p[0], p[1], 14.5, 0, 6.3); g.fill(); g.strokeStyle = known ? "#ffd070" : "#7a5830"; g.lineWidth = 1.8; g.stroke(); txt(id === 9 ? "終" : String(i + 1), p[0], p[1] - 8, 15, known ? "#ffe8b0" : "#d8bc88", "center"); if (now) hero(p[0] + 19, p[1] - 4 + Math.abs(Math.sin(DS.tick / 5)) * -3, 0.62, V.arm); txt(known ? NAME[id] : "？？？", p[0], p[1] - 29, 8.5, "#3a1408", "center", 71);
      for (h = 0; h < (HALF[id] ? 2 : 1); h++) { var ok = save.been[id + "-" + h], sel = save.pick && save.pick[0] === id && save.pick[1] === h, bw = HALF[id] ? 35 : 72, x = p[0] - 36.5 + h * 38, y = p[1] + 19; DK.rr(g, x, y, bw, 19, 3); g.fillStyle = sel ? "#ffd040" : ok ? "#7a1c10" : "rgba(90,50,20,.28)"; g.fill(); if (ok) { g.strokeStyle = sel ? "#fff" : "#ffc060"; g.lineWidth = 1; g.stroke(); } txt(h ? "なかば" : "はじめ", x + bw / 2, y + 4.4, 9, sel ? "#3a0c04" : ok ? "#ffe8b0" : "#8a6840", "center", bw - 4); DS.hit("p:" + id + ":" + h, x - 1, y - 4, bw + 3, 27); } });
    txt(save.pick ? "つぎに はじまる とき（ミスの あと・ゲーム スタート）は，えらんだ 所から" : "行った 所を さわると，つぎは そこから はじめられます", 160, 194, 9, "#5a1408", "center", 296);
  }

  DS.dbg = function () { var V = DS.V, S = CM.stage; return { mode: V.mode, idx: V.idx, half: V.half, st: S && [S.idx, S.w, S.h, S.m7, !!S.over, !!S.t1], chests: CM.chests, objs: CM.objs.map(function (o) { return [o.s, o.t.toString(16), o.k, o.x, o.y]; }), been: save.been, wep: Object.keys(save.wep), pick: save.pick, box: save.box, msg: msg }; };
  DS.start({
    font: { rows: [], daku: "none" }, assets: {},
    init: function (V) { ["idx", "half", "mode", "x", "y", "cx", "cy", "cx1", "cy1", "arm", "wep", "lives", "t0", "t1", "t2", "sw", "sh", "b0", "b1", "b2", "c0", "c1", "c2", "live"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); },
    update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; [drawMap, drawArms, drawPath][tab](V); DK.tabs(TABS, tab, { bg: "#100406", on: "#ffb838", on2: "#d8600c", off: "#5a1410", off2: "#34090a", inkOn: "#2a0404", inkOff: "#ffd8a0", line: "#1a0406", z: 13 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "see") see = !see; else if (id === "wear") wear(); else if (id.indexOf("w:") === 0) arms(+id.slice(2)); else if (id.indexOf("p:") === 0) { var q = id.split(":"); pick(+q[1], +q[2]); } }
  });
})();
