/* スターフォックス：本物の立体の形で映す立体レーダー・ボスの部品ごとの体力・仲間のシールド・航路と記録・手当て・立体図鑑．形と場面の中身は live.js が遊んでいるゲームから読む */
(function () {
  "use strict";
  var GR = "#46ffa8", AM = "#ffc04a", RD = "#ff5c4c", CY = "#74e4ff", DM = "#2f8f6c", TX = "#d8fff0", TABS = ["レーダー", "作戦", "図鑑"], C3 = { foe: [255, 84, 70], wall: [58, 130, 108], arch: [255, 192, 74], ally: [116, 228, 255], me: [150, 236, 255], thing: [255, 214, 96], deco: [70, 150, 124], shot: [220, 255, 240] };
  var STAGE = [["コーネリア", "アステロイド", "スペースアルマダ", "メテオ", "ベノム"], ["コーネリア", "セクターX", "タイタニア", "セクターY", "ベノム"], ["コーネリア", "アステロイド", "フォーチュナ", "セクターZ", "マクベス", "ベノム"]], TEAM = ["ペッピー", "ファルコ", "スリッピー"];
  var tab = +(DS.q.get("tab") || 0), msg = "", msgT = 0, u = 0, lz = null, whole = false, key = "", lastB = 0, pg = 0, sel = null, lastV = {}, spd = 0, hist = [];
  var DIST = { "0-0": 126540, "0-1": 167490, "1-0": 124240, "2-0": 136540, "2-1": 140070, "2-2": 155970, "2-3": 155940 };      // 面のはじめからボスが出るまでの道のり（実測）．ほかの面は，はじめて着いたときに覚える
  var save = Object.assign({ dist: {}, best: {}, seen: {}, clear: {} }, DS.load("starfox_ds", {}));
  function persist() { DS.save("starfox_ds", save); }
  function say(s, t) { msg = s; msgT = t || 45; }
  function rt(V) { return Math.min(2, V.route); }
  function name(V) { return STAGE[rt(V)][V.cleared] || "ベノム"; }
  function kkey(V) { return rt(V) + "-" + V.cleared; }

  // ---- 進み具合・出会った敵 ----
  function update(V, first) {
    SF.tick(V); if (!SF.on(V)) { lz = null; if (V.main === 0) { key = ""; whole = false; } return; }
    var k = kkey(V); if (k !== key) { key = k; u = 0; whole = !first && V.kills === 0; lz = null; hist = []; } if (V.kills === 0 && lastV.kills > 0) { u = 0; whole = true; }
    if (lz !== null) { var d = (V.z - lz + 32768 & 0xFFFF) - 32768; if (d > 0 && d < 3000) u += d; else if (Math.abs(d) > 3000) { whole = V.z < 2600; u = whole ? V.z : 0; }      // 面のはじめ（やり直しも）は，奥行きが 0 の近くから始まる
      hist.push(d); if (hist.length > 30) hist.shift(); } lz = V.z;
    if (V.bmax && !lastB && whole && V.bmax < 1000) { if (u > 20000 && !save.dist[k]) { save.dist[k] = Math.round(u); persist(); } } lastB = V.bmax;
    if (V.kills > (save.best[k] || 0)) { save.best[k] = V.kills; persist(); } lastV = { kills: V.kills, cleared: V.cleared };
  }
  SF.each = function () { var V = DS.V, ch = false; SF.objs.forEach(function (o) { if (o.kind !== "foe" || o.dz < 0 || !SF.model(o.sh)) return; var e = save.seen[o.sh]; if (!e) { save.seen[o.sh] = { hp: o.hp, ap: o.ap, at: kkey(V) }; ch = true; } else if (o.hp > e.hp) { e.hp = o.hp; ch = true; } }); if (ch) persist(); };

  // ---- おたすけ ----
  function aid(id) {
    var V = DS.V, P = SF.parts; if (!SF.on(V) || !P.body) return say("とんでいる ときに さわってね"); if (P.body.hp === 0) return;
    if (id === "fix") { if (P.body.hp >= 40 && (!P.l || P.l.hp >= 5) && (!P.r || P.r.hp >= 5)) return say("どこも いたんでいません"); var w = [[0x7E002A + P.body.a, 40]]; [P.l, P.r].forEach(function (e) { if (e && e.hp > 0) w.push([0x7E002A + e.a, 5]); }); DS.writes(w); say("アーウィンを なおした！"); }
    else if (id === "bomb") { if (V.bomb >= 5) return say("ボムは 5つまで"); DS.write(0x7E15AF, V.bomb + 1); V.bomb++; say("スマートボムを つんだ！"); }
    else { var t = [V.t0, V.t1, V.t2], l = []; t.forEach(function (v, i) { if (v > 0 && v < 40) l.push([0x7E18A2 + i, 40]); }); if (!l.length) return say("なかまは 元気です"); DS.writes(l); say("なかまを 手当てした！"); } DS.buzz(20); DK.kick(id);
  }

  // ---- 部品：緑の計器 ----
  function txt(s, x, y, z, c, a, max) { DK.fitx(s, x, y, z, c || TX, a || "left", max || 300, true); }
  function crt() { DK.put("crt", 0, 0, 320, 240, function (g, w, h) { g.fillStyle = DK.rad(g, 150, 110, 20, 230, ["#07231b", "#020806"]); g.fillRect(0, 0, w, h); g.fillStyle = "rgba(120,255,200,.03)"; for (var y = 0; y < h; y += 2) g.fillRect(0, y, w, 0.8); }); }
  function box(x, y, w, h, c, t) { DK.put("bx" + [w, h, c, t], x, y, w, h, function (g) { g.fillStyle = "rgba(4,26,20,.86)"; g.fillRect(0, 0, w, h); g.strokeStyle = c || DM; g.globalAlpha = 0.55; g.lineWidth = 0.8; g.strokeRect(0.5, 0.5, w - 1, h - 1); g.globalAlpha = 1; g.lineWidth = 1.8; [[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]].forEach(function (p) { g.beginPath(); g.moveTo(p[0] + p[2] * 9, p[1] + p[3] * 0.9); g.lineTo(p[0] + p[2] * 0.9, p[1] + p[3] * 0.9); g.lineTo(p[0] + p[2] * 0.9, p[1] + p[3] * 9); g.stroke(); }); }); }
  function gauge(x, y, w, h, v, mx, c) { var g = DS.g, n = Math.max(1, Math.round(w / 4)), i, f = Math.max(0, Math.min(1, v / mx)); for (i = 0; i < n; i++) { g.fillStyle = i < Math.ceil(f * n) ? c : "rgba(120,255,200,.13)"; g.fillRect(x + i * w / n, y, w / n - 1, h); } }
  function num(s, x, y, z, c, a) { var g = DS.g; g.font = "bold " + z + "px 'Courier New','Noto Sans Mono',monospace"; g.textBaseline = "alphabetic"; g.textAlign = a || "left"; g.fillStyle = c; g.fillText(s, x, y); g.textAlign = "left"; }
  function head(V) {      // 上の帯：面の名前と，ボスまでの道のり
    var g = DS.g; box(4, 3, 312, 17, GR); if (msgT > 0) { DS.rect(6, 5, 308, 13, GR); txt(msg, 160, 6, 10, "#02140e", "center", 300); return; } if (!SF.on(V)) { txt("アーウィン 戦術コンピューター", 160, 6, 10, GR, "center", 300); return; }
    txt((V.cleared + 1) + "面", 9, 6, 10, AM, "left", 24); txt(name(V), 34, 6, 10, TX, "left", 74); var D = save.dist[kkey(V)] || DIST[kkey(V)], x = 112, w = 160;
    if (V.bmax) { txt("ボス", x, 6, 10, RD); gauge(x + 26, 7, w + 12, 9, V.bcur, V.bmax, V.bcur < V.bmax * 0.25 && DS.tick & 4 ? "#fff" : RD); return; }
    if (!D || !whole) { txt(whole ? "ボスに 会うと 道のりを おぼえます" : "つぎの 面から 道のりが 出ます", 312, 6.5, 9, DM, "right", 190); return; }
    var f = Math.min(1, u / D); DS.rect(x, 11, w, 1.6, DM); for (var i = 0; i <= 10; i++) DS.rect(x + i * w / 10, 9.5, 0.8, 4.6, DM); DS.rect(x, 10.6, w * f, 2.8, GR); g.fillStyle = CY; g.beginPath(); g.moveTo(x + w * f + 5, 12); g.lineTo(x + w * f - 4, 8); g.lineTo(x + w * f - 4, 16); g.fill(); g.fillStyle = RD; g.beginPath(); g.arc(x + w + 6, 12, 3.6, 0, 6.3); g.fill(); txt(f >= 1 ? "まもなく！" : "ボス", 311, 7, 8.5, RD, "right", 32);
  }

  // ---- 1．レーダー ----
  function drawRadar(V) {
    var g = DS.g, X = 4, Y = 23, W = 210, H = 188, cx = X + W / 2, yb = Y + H - 26, yh = Y + 30, FAR = 6200, on = SF.on(V) && SF.me; crt(); head(V); box(X, Y, W, H, GR); g.save(); g.beginPath(); g.rect(X + 2, Y + 2, W - 4, H - 4); g.clip();
    function K(d) { return 1 / (1 + Math.max(-260, d) / FAR * 3.4); } var kf = K(FAR); function gy(d) { return yb - (yb - yh) * (1 - K(d)) / (1 - kf); } var S = 0.088;
    var z0 = on ? u % 800 : DS.tick * 12 % 800, i, d; g.lineWidth = 0.7; for (d = 800 - z0 - 800; d < FAR; d += 800) { g.strokeStyle = "rgba(70,255,168," + (0.12 + 0.3 * K(d)) + ")"; g.beginPath(); g.moveTo(X, gy(d)); g.lineTo(X + W, gy(d)); g.stroke(); } g.strokeStyle = "rgba(70,255,168,.2)"; for (i = -7; i <= 7; i++) { g.beginPath(); g.moveTo(cx + i * 400 * S * K(-260), gy(-260)); g.lineTo(cx + i * 400 * S * kf, yh); g.stroke(); }
    g.fillStyle = DK.grad(g, 0, yh - 14, 0, yh + 22, ["rgba(2,10,8,0)", "rgba(70,255,168,.16)", "rgba(2,10,8,0)"]); g.fillRect(X, yh - 14, W, 36);
    if (!on) { demo(V, cx, Y + 82); g.restore(); side(V); return; }
    var me = SF.me, warn = null, list = SF.objs.filter(function (o) { return o.kind !== "none" && o.kind !== "gate" && o.kind !== "me" && o.dz > -240 && o.dz < FAR; }).sort(function (a, b) { return b.dz - a.dz; }), alt = -me.y, tags = [];
    function put(o) {
      var k = K(o.dz), dd = o.dz / FAR, x = cx + (o.x - me.x) * S * k, yg = gy(o.dz), y = yg - Math.max(-140, -o.y) * S * k * 0.9, M = SF.model(o.sh), c = C3[o.kind], near = o.dz < 40 ? 0.35 : Math.min(1, 1.35 - dd); if (x < X - 14 || x > X + W + 14) return;
      if (o.kind === "shot") { DS.rect(x - 0.6, y - 1.6, 1.2, 3.2, "rgba(220,255,240,.8)"); return; }
      if (Math.abs(y - yg) > 2) { g.strokeStyle = "rgba(" + c.join(",") + ",.35)"; g.lineWidth = 0.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x, yg); g.stroke(); } g.fillStyle = "rgba(" + c.join(",") + ",.3)"; g.beginPath(); g.ellipse(x, yg, 5 * k + 1, 2 * k + 0.6, 0, 0, 6.3); g.fill();
      var s = M ? Math.max(o.kind === "foe" ? 9 : 5, Math.min(46, M.rad * S * k * 1.15)) : 4; if (M) SF.draw(M, x, y, s, [o.ry / 128 * Math.PI, 0.42, -o.rz / 128 * Math.PI], c, { a: near, f: DS.tick >> 1 }); else { g.fillStyle = "rgb(" + c.join(",") + ")"; g.beginPath(); g.moveTo(x, y - 3); g.lineTo(x + 3, y); g.lineTo(x, y + 3); g.lineTo(x - 3, y); g.fill(); }
      if (o.kind === "foe" && o.dz > 0) tags.push([x, y, s, o]); if (o.kind === "arch" && o.dz > 200) txt("くぐれる", x, y - s - 9, 7.5, AM, "center", 34);
      if (o.kind === "wall" && M && o.dz > 60 && o.dz < 2300 && Math.abs(o.x - me.x) < M.hx + 46 && alt < M.hy - o.y + 20 && alt > -o.y - M.hy - 20 && (!warn || o.dz < warn[0])) warn = [o.dz, x, y, s, o.x >= me.x];
    }
    list.forEach(put); var kx = K(0), ay = Math.max(Y + 60, Math.min(Y + H - 24, gy(0) - alt * S * kx * 0.9)), mm = SF.model(0xD320); g.strokeStyle = "rgba(116,228,255,.4)"; g.setLineDash && g.setLineDash([2, 3]); g.beginPath(); g.moveTo(cx, ay); for (d = 300; d < FAR; d += 900) g.lineTo(cx, gy(d) - alt * S * K(d) * 0.9); g.stroke(); g.setLineDash && g.setLineDash([]); g.fillStyle = "rgba(116,228,255,.3)"; g.beginPath(); g.ellipse(cx, gy(0), 9, 3, 0, 0, 6.3); g.fill(); if (mm) SF.draw(mm, cx, ay, 24, [me.ry / 128 * Math.PI, 0.42, -me.rz / 128 * Math.PI], C3.me, { a: 1 });
    // 敵の印：体力のある敵には数字（ボスは部品ごと）
    var used = []; tags.sort(function (a, b) { return b[3].hp - a[3].hp; }).forEach(function (t) { var o = t[3], big = o.hp > 3 || V.bmax, x = t[0], y = t[1], q = t[2] + 2; if (!big) return; g.strokeStyle = RD; g.lineWidth = 1; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (p) { g.beginPath(); g.moveTo(x + p[0] * q, y + p[1] * (q - 4)); g.lineTo(x + p[0] * q, y + p[1] * q); g.lineTo(x + p[0] * (q - 4), y + p[1] * q); g.stroke(); }); var s = String(o.hp), ty = y - q - 10; if (used.some(function (e) { return Math.abs(e[0] - x) < 17 && Math.abs(e[1] - ty) < 10; })) return; used.push([x, ty]); DS.rect(x - 4 - s.length * 3, y - q - 10, 8 + s.length * 6, 9, "rgba(60,8,4,.85)"); num(s, x, y - q - 2.6, 9, "#fff", "center"); });
    if (warn && !V.bmax) { var r = warn[4]; txt("ぶつかる！", cx, Y + 6, 13, DS.tick & 4 ? "#fff" : RD, "center", 90); g.fillStyle = RD; for (i = 0; i < 3; i++) { var ax = cx + (r ? -1 : 1) * (44 + i * 11 + DS.tick % 5); g.beginPath(); g.moveTo(ax + (r ? -7 : 7), Y + 13); g.lineTo(ax, Y + 8); g.lineTo(ax, Y + 18); g.fill(); } }
    var ne = tags.length, lg = [["敵 " + ne, RD], ["なかま", CY], ["たてもの", GR]]; lg.forEach(function (q, i) { DS.rect(X + 7 + i * 52, Y + H - 12, 5, 5, q[1]); txt(q[0], X + 15 + i * 52, Y + H - 14, 8, "#a8dcc8", "left", 40); }); g.restore(); side(V);
  }
  function demo(V, x, y) { var M = SF.model(0xD320), t = DS.tick / 16; if (M) SF.draw(M, x, y, 66, [t, 0.35, Math.sin(t * 0.7) * 0.25], C3.me, { a: 0.95, lw: 0.7 }); txt("アーウィン", x, y + 56, 11, CY, "center"); txt("出撃すると レーダーが うごきます", x, y + 70, 9.5, "#a8dcc8", "center", 196); }
  function side(V) {
    var g = DS.g, X = 218, W = 98, P = SF.parts, on = SF.on(V) && P.body, i, b = on ? P.body.hp : 0, M = SF.model(0xD320); box(X, 23, W, 72, CY);
    txt("シールド", X + 6, 27, 8.5, "#bfeeff"); num(on ? Math.round(b * 2.5) + "%" : "--", X + W - 6, 36, 12, b > 20 ? CY : b > 10 ? AM : RD, "right"); gauge(X + 6, 40, W - 12, 6, b, 40, b > 20 ? CY : b > 10 ? AM : DS.tick & 4 ? "#fff" : RD);
    // 上から見た自機．つばさは残りの丈夫さ
    var cx = X + W / 2, lw = P.l ? P.l.hp : 0, rw = P.r ? P.r.hp : 0; function wing(s, v) { g.fillStyle = !on ? "rgba(120,255,200,.12)" : v > 3 ? "rgba(116,228,255,.75)" : v > 0 ? AM : "rgba(255,92,76,.18)"; g.strokeStyle = v || !on ? CY : RD; g.lineWidth = 0.8; g.beginPath(); g.moveTo(cx + s * 5, 62); g.lineTo(cx + s * 31, 80); g.lineTo(cx + s * 7, 76); g.closePath(); g.fill(); g.stroke(); } wing(-1, lw); wing(1, rw); g.fillStyle = "rgba(190,240,255,.9)"; g.beginPath(); g.moveTo(cx, 50); g.lineTo(cx + 4.5, 72); g.lineTo(cx, 80); g.lineTo(cx - 4.5, 72); g.fill(); if (on) { num(lw || "×", X + 11, 66, 11, lw > 3 ? CY : lw ? AM : RD, "center"); num(rw || "×", X + W - 11, 66, 11, rw > 3 ? CY : rw ? AM : RD, "center"); } txt("左つばさ", X + 4, 83, 7.5, "#a8dcc8", "left", 32); txt("右つばさ", X + W - 4, 83, 7.5, "#a8dcc8", "right", 32);
    box(X, 98, W, 52, GR); for (i = 0; i < 3; i++) { var v = V["t" + i], y = 101 + i * 16, up = V.main !== 0; txt(TEAM[i], X + 6, y + 0.5, 8, v > 0 ? TX : RD, "left", 42); if (up && v === 0) txt("リタイア", X + W - 6, y + 0.5, 8, RD, "right", 44); else num(up ? Math.round(v * 2.5) + "%" : "--", X + W - 6, y + 8, 9, v > 20 ? GR : v > 10 ? AM : RD, "right"); gauge(X + 6, y + 10, W - 12, 3, up ? v : 0, 40, v > 20 ? GR : v > 10 ? AM : RD); }
    box(X, 153, W, 58, V.bmax ? RD : AM);
    if (V.bmax && on) {      // ボスの，こわせる所
      var f = SF.objs.filter(function (o) { return o.kind === "foe" && o.dz > -200 && (o.hp > 2 || SF.objs.length < 14); }).sort(function (a, c) { return c.hp - a.hp; }).slice(0, 4); txt("こわせる所", X + 6, 156, 8.5, RD); f.forEach(function (o, i) { var x = X + 15 + i * 22.6, M = SF.model(o.sh); if (M) SF.draw(M, x, 180, 14, [DS.tick / 12, 0.3], C3.foe, { lw: 0.4 }); num(String(o.hp), x, 206, 11, "#fff", "center"); });
      if (!f.length) txt("すきを まとう", X + W / 2, 178, 10, AM, "center", 88);
    } else { txt("うちおとした数", X + 6, 157, 8.5, AM, "left", 60); num(on ? String(V.kills) : "-", X + W - 7, 172, 18, "#fff", "right"); txt("さいこう " + (save.best[kkey(V)] || 0), X + 6, 169, 8, "#d8c890", "left", 50); txt("ボム", X + 6, 186, 8.5, AM); for (i = 0; i < 5; i++) { g.fillStyle = on && i < V.bomb ? RD : "rgba(120,255,200,.13)"; g.beginPath(); g.arc(X + 36 + i * 12, 192, 4, 0, 6.3); g.fill(); } txt("ブースト", X + 6, 200, 8, "#a8dcc8", "left", 34); gauge(X + 42, 202, 50, 4, on ? V.boost : 0, 40, CY); }
  }

  // ---- 2．作戦：航路と記録，手当て ----
  var LANE = [1, 0, 2], LC = [CY, AM, "#ff9ad0"];
  function drawPlan(V) {
    var g = DS.g, r, i, on = SF.on(V); crt(); head(V); box(4, 23, 312, 128, GR); function pos(r, i) { if (i === 0) return [38, 84]; var n = STAGE[r].length; return i === n - 1 ? [290, 84] : [38 + i * (252 / (n - 1)), 46 + LANE[r] * 38]; }
    for (r = 0; r < 3; r++) { g.strokeStyle = LC[r]; g.globalAlpha = !on || rt(V) === r ? 0.9 : 0.3; g.lineWidth = on && rt(V) === r ? 2.4 : 1.2; g.beginPath(); STAGE[r].forEach(function (s, i) { var p = pos(r, i); g[i ? "lineTo" : "moveTo"](p[0], p[1]); }); g.stroke(); g.globalAlpha = 1; }
    for (r = 0; r < 3; r++) STAGE[r].forEach(function (s, i) { if (r && (i === 0 || i === STAGE[r].length - 1)) return; var p = pos(r, i), here = on && V.cleared === i && (rt(V) === r || i === 0), b = save.best[r + "-" + i]; if (i === 0) b = Math.max(save.best["0-0"] || 0, save.best["1-0"] || 0, save.best["2-0"] || 0); if (i === STAGE[r].length - 1) { here = on && V.cleared >= STAGE[rt(V)].length - 1; b = 0; } g.fillStyle = "#04140f"; g.strokeStyle = here ? "#fff" : LC[r]; g.lineWidth = here ? 2 : 1.2; g.beginPath(); g.arc(p[0], p[1], i === STAGE[r].length - 1 ? 12 : 9, 0, 6.3); g.fill(); g.stroke(); if (here) { g.strokeStyle = "rgba(255,255,255," + DK.pulse(14) + ")"; g.beginPath(); g.arc(p[0], p[1], 14, 0, 6.3); g.stroke(); var M = SF.model(0xD320); if (M) SF.draw(M, p[0], p[1], 9, [DS.tick / 10, 0.4], C3.me, { lw: 0.3 }); } else num(i === STAGE[r].length - 1 ? "V" : String(i + 1), p[0], p[1] + 3.6, 10, LC[r], "center"); txt(s, p[0], p[1] + 11, 8, "#d8fff0", "center", 62); if (b) txt("さいこう " + b, p[0], p[1] - 19, 7.5, AM, "center", 50); });
    ["ルート 1", "ルート 2", "ルート 3"].forEach(function (s, i) { txt(s, [58, 14, 14][i], [72, 30, 134][i], 8.5, LC[i], "left", 40); });
    box(4, 154, 312, 57, AM); txt("おたすけ（さわった 人だけ）", 160, 157, 8.5, AM, "center", 300); [["fix", "アーウィンを なおす", CY], ["bomb", "ボムを 1つ つむ", RD], ["team", "なかまを 手当て", GR]].forEach(function (q, i) { var x = 9 + i * 102, t = DK.t(q[0], 10); g.fillStyle = t >= 0 ? "#fff" : "rgba(70,255,168,.1)"; g.fillRect(x, 170, 98, 36); g.strokeStyle = q[2]; g.lineWidth = 1.2; g.strokeRect(x + 0.6, 170.6, 96.8, 34.8); txt(q[1], x + 49, 175, 10, t >= 0 ? "#02140e" : q[2], "center", 90); var s = !on ? "-" : i === 0 ? (SF.parts.body ? Math.round(SF.parts.body.hp * 2.5) + "%" : "-") : i === 1 ? V.bomb + "/5" : [V.t0, V.t1, V.t2].map(function (v) { return Math.round(v * 2.5); }).join(" "); num(s, x + 49, 200, 11, t >= 0 ? "#02140e" : "#fff", "center"); DS.hit("aid:" + q[0], x, 166, 98, 44); });
  }

  // ---- 3．図鑑：会った敵の立体の形 ----
  function thumb(sh) { var M = SF.model(+sh); if (!M) return null; return DK.tex("th" + sh, 34, 30, function (g) { var o = DS.g; DS.g = g; try { SF.draw(M, 17, 15, 13, [0.6, 0.35], C3.foe, { lw: 0.3 }); } finally { DS.g = o; } }); }
  function drawDex(V) {
    var g = DS.g, ks = Object.keys(save.seen), n = ks.length, i, pages = Math.max(1, Math.ceil(n / 16)); pg = Math.min(pg, pages - 1); crt(); head(V); box(4, 23, 156, 188, GR); txt("会った敵 " + n, 12, 27, 9.5, GR, "left", 80); if (pages > 1) { txt("‹ " + (pg + 1) + "/" + pages + " ›", 152, 27, 10, AM, "right", 50); DS.hit("page", 100, 22, 60, 18); }
    if (!n) { txt("敵に 会うと", 82, 100, 11, TX, "center"); txt("立体の 形が のります", 82, 116, 11, TX, "center", 146); }
    if (sel === null || !save.seen[sel]) sel = ks[ks.length - 1]; ks.slice(pg * 16, pg * 16 + 16).forEach(function (k, i) { var x = 9 + i % 4 * 37, y = 42 + (i >> 2) * 41, on = k === sel, t = thumb(k); g.fillStyle = on ? "rgba(255,192,74,.22)" : "rgba(70,255,168,.07)"; g.fillRect(x, y, 35, 38); g.strokeStyle = on ? AM : DM; g.lineWidth = on ? 1.4 : 0.6; g.strokeRect(x + 0.5, y + 0.5, 34, 37); if (t) g.drawImage(t, x + 0.5, y + 1, 34, 30); num(String(ks.indexOf(k) + 1), x + 32, y + 36, 7.5, "#a8dcc8", "right"); DS.hit("dex:" + k, x - 1, y - 1, 37, 41); });
    box(164, 23, 152, 188, AM); var e = save.seen[sel], M = sel && SF.model(+sel); if (!e) return; g.strokeStyle = "rgba(255,192,74,.25)"; g.lineWidth = 0.8; for (i = 1; i < 4; i++) { g.beginPath(); g.ellipse(240, 140, i * 22, i * 6, 0, 0, 6.3); g.stroke(); } if (M) SF.draw(M, 240, 98, 58, [DS.tick / 18, 0.32], C3.foe, { a: 0.95, lw: 0.7, f: DS.tick >> 2 });
    txt("No." + (ks.indexOf(sel) + 1), 172, 27, 11, AM); txt(M ? "面の数 " + M.faces.length : "", 309, 28, 8.5, "#a8dcc8", "right", 60); var a = e.at.split("-"); txt("はじめて 会った所", 172, 156, 8, "#a8dcc8", "left", 60); txt((+a[1] + 1) + "面 " + (STAGE[a[0]][a[1]] || "ベノム"), 309, 155, 10, TX, "right", 70); txt("丈夫さ", 172, 173, 9, TX); gauge(206, 174, 74, 7, Math.min(e.hp, 40), 40, RD); num(String(e.hp), 309, 182, 12, "#fff", "right"); txt("ぶつかると", 172, 191, 9, TX, "left", 40); gauge(216, 192, 64, 7, Math.min(e.ap, 20), 20, AM); num("-" + e.ap, 309, 200, 12, "#fff", "right");
  }

  DS.dbg = function () { var V = DS.V; return { on: SF.on(V), stage: name(V), u: Math.round(u), whole: whole, objs: SF.objs.filter(function (o) { return o.kind !== "none"; }).map(function (o) { return [o.kind, o.sh.toString(16), o.dx, o.dy, o.dz, o.hp]; }), parts: [SF.parts.body, SF.parts.l, SF.parts.r].map(function (p) { return p && p.hp; }), boss: [V.bcur, V.bmax], seen: Object.keys(save.seen).length, dist: save.dist, best: save.best, msg: msg }; };
  DS.start({
    font: { rows: [], daku: "none" }, assets: {},
    init: function (V) { ["lives", "bomb", "t0", "t1", "t2", "kills", "cleared", "route", "main", "bank", "boost", "bmax", "bcur", "z", "sh"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); },
    update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; [drawRadar, drawPlan, drawDex][tab](V); DK.tabs(TABS, tab, { bg: "#020806", on: GR, on2: "#1fb878", off: "#0c3a2c", off2: "#062018", inkOn: "#02140e", inkOff: "#a8ffd8", line: "#0a2c20", z: 12.5 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id.indexOf("aid:") === 0) aid(id.slice(4)); else if (id.indexOf("dex:") === 0) sel = id.slice(4); else if (id === "page") pg = (pg + 1) % Math.max(1, Math.ceil(Object.keys(save.seen).length / 16)); }
  });
})();
