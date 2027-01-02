/* 極上パロディウス：この先の敵の予報・ベルの色と あと何発・装備の控えとベルの棚・敵の図鑑・行った面からのスタート．絵は live.js が遊んでいるゲームから読む */
(function () {
  "use strict";
  var PK = "#ff5a9c", PD = "#b8205c", GO = "#ffd23c", NV = "#2a2468", CR = "#fff8e4", TABS = ["よほう", "ベル", "そうび", "ずかん"];
  var BELL = { 0: ["黄", "#ffc21c", "#c87808"], 2: ["青", "#3c8cff", "#1840b0"], 4: ["緑", "#3cc86c", "#147838"], 6: ["白", "#f4f4fc", "#8890a8"], 8: ["赤", "#ff4a3c", "#a81818"], 10: ["紫", "#d850f0", "#7818a0"] };
  var EFF = { 0: "とくてん．つづけて とると 上がる", 2: "まわりに 広がる 大ばくはつ", 4: "大きくなって 体当たり", 6: "メガホンで さけぶ", 8: "たてに のびる かべ", 10: "敵が カプセルに かわる" }, HELD = { 1: 2, 2: 6, 3: 4, 4: 8 }, PTS = [500, 1000, 2500, 5000, 10000];
  var WEP = ["ふつうの ショット", "ダブル系", "レーザー系"], tab = +(DS.q.get("tab") || 0), msg = "", msgT = 0, page = 0, ship0 = 0;
  var save = Object.assign({ pic: {}, hp: {}, where: {}, been: {}, gear: null, shelf: {}, pick: null, got: {} }, DS.load("gokuparo_ds", {})), dirty = 0, prev = null, job = null, cur = null;
  Object.keys(save.pic).forEach(function (k) { var im = new Image(); im.onload = function () { if (!GP.pic[k]) GP.pic[k] = im; }; im.src = save.pic[k]; });
  GP.gotPic = function (t, c, hp) { try { save.pic[t] = c.toDataURL(); save.where[t] = DS.V.stg; if (hp > 0) save.hp[t] = hp; dirty = 1; if (Object.keys(save.pic).length > 3) say("ずかんに 新しい 敵！", 24); } catch (e) {} };
  function persist() { DS.save("gokuparo_ds", save); dirty = 0; } function say(s, t) { msg = s; msgT = t || 45; }
  function stName(i) { return i === 8 ? "とくべつ面" : i === 9 ? "おわり" : i + 1 + "面"; }
  function gear(V) { return { spd: V.spd >> 1, mis: V.mis, wep: V.wep, opt: V.opt, shl: V.shl ? 1 : 0 }; }
  function worth(g) { return g ? g.spd + (g.mis ? 1 : 0) + (g.wep ? 1 : 0) + g.opt + g.shl : 0; }

  function update(V, first) {
    GP.tick(V); var on = GP.play(V); if (save.pick !== null) { if (on && V.stg === save.pick && V.scr < 0x140 && prev && prev.wait) { save.pick = null; persist(); say("ここから スタート！"); } else DS.write(0x7E1FCC, save.pick); }
    if (!on) { prev = { wait: true, stg: prev ? prev.stg : 0, g: prev ? prev.g : null, bell: 0 }; job = null; return; }
    if (!save.been[V.stg]) { save.been[V.stg] = 1; dirty = 1; } var g = gear(V);
    if (prev && !first) {
      if (prev.g && worth(prev.g) > 0 && worth(g) === 0 && prev.wait !== undefined) { save.gear = prev.g; dirty = 1; }
      if (prev.bell && V.bell && prev.bell !== V.bell && !prev.wait) { var c = HELD[prev.bell]; save.shelf[c] = Math.min(9, (save.shelf[c] || 0) + 1); dirty = 1; say(BELL[c][0] + "の ベルを 棚に しまった！"); }
      GP.objs.forEach(function (o) { if (o.hp > 0 && !isBell(o.t) && save.pic[o.t] && o.hp > (save.hp[o.t] || 0) && o.hp < 999) { save.hp[o.t] = o.hp; dirty = 1; } });
    }
    prev = { g: worth(g) || !prev || !prev.g ? g : prev.wait ? g : g, bell: V.bell, stg: V.stg, wait: false }; if (job) step(V);
  }
  // 装備をもどす：ゲームの パワーアップの やり方そのまま（目もりを動かして ボタンを押す）を くり返す
  function lack(V) { var g = save.gear, h = gear(V); return !g ? 0 : h.spd < g.spd ? 1 : g.mis && !h.mis ? 2 : g.wep && h.wep !== g.wep ? (g.wep === 1 ? 3 : 4) : h.opt < g.opt ? 5 : g.shl && !h.shl ? 7 : 0; }
  function restore() { var V = DS.V; if (!GP.play(V)) return say("とんでいる ときに さわってね"); if (!worth(save.gear)) return say("まだ 控えが ありません"); if (job) return; if (!lack(V)) return say("もう 同じ 装備です"); job = { t: 0, n: 0, cap: V.cap }; say("装備を もどしています…", 400); DS.buzz(20); }
  function step(V) { var now = Date.now(), k = lack(V); if (now - job.t < 260) return; if (!k || job.n > 24) { DS.write(0x7E1D40, job.cap); job = null; say("装備が もどった！"); return; } job.t = now; job.n++; DS.write(0x7E1D40, k); DS.press("y", 4); }
  function useBell(c) { var V = DS.V; if (!GP.play(V)) return say("とんでいる ときに さわってね"); if (!save.shelf[c]) return say("棚に ありません"); DS.write(0x7E1E04, c === 2 ? 2 : c === 6 ? 4 : c === 4 ? 6 : 8); save.shelf[c]--; dirty = 1; if (prev) prev.bell = 0; say(BELL[c][0] + "の ベルの 力を うけとった！"); DS.buzz(15); }
  function pick(i) { if (!save.been[i]) return say("まだ 行っていない 面です"); save.pick = save.pick === i ? null : i; persist(); say(save.pick === null ? "とりけした" : "つぎの はじまりは " + stName(i) + "から！", 60); DS.buzz(10); }

  // ---- 部品 ----
  function txt(s, x, y, z, c, a, max) { DK.fitx(s, x, y, z, c || NV, a || "left", max || 300, true); }
  function pop(s, x, y, z, a, c) { DK.txt(s, x, y, z, c || PK, a, "#fff", 3.4); }
  function back() { DK.put("bk", 0, 0, 320, 240, function (g, w, h) {      // えらぶ画面にならった ひし形の地と ペンギン
    var i, j, P = ["#ffc8a0", "#ffb8b0", "#f8d890"]; g.fillStyle = "#ffd8b0"; g.fillRect(0, 0, w, h); for (j = -1; j < 7; j++) for (i = -1; i < 9; i++) { var x = i * 40 + (j & 1) * 20, y = j * 40; g.fillStyle = P[(i + j * 2 + 9) % 3]; g.beginPath(); g.moveTo(x + 20, y - 20); g.lineTo(x + 40, y + 20); g.lineTo(x + 20, y + 60); g.lineTo(x, y + 20); g.fill(); } g.globalAlpha = 0.4; for (j = 0; j < 6; j++) for (i = 0; i < 9; i++) peng(g, i * 40 + (j & 1) * 20, j * 40 + 22, 0.8); g.globalAlpha = 1; }); }
  function peng(g, x, y, z) { g.save(); g.translate(x, y); g.scale(z, z); g.fillStyle = "#3a58b0"; g.beginPath(); g.ellipse(0, 0, 8, 10, 0, 0, 6.3); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.ellipse(0, 3, 5.4, 6.4, 0, 0, 6.3); g.fill(); g.beginPath(); g.arc(-2.6, -4.4, 2.2, 0, 6.3); g.arc(2.6, -4.4, 2.2, 0, 6.3); g.fill(); g.fillStyle = "#101840"; g.beginPath(); g.arc(-2, -4.2, 1, 0, 6.3); g.arc(2, -4.2, 1, 0, 6.3); g.fill(); g.fillStyle = "#ffa01c"; g.beginPath(); g.moveTo(-2.4, -2); g.lineTo(2.4, -2); g.lineTo(0, 1); g.fill(); g.fillRect(-5, 9, 4, 2); g.fillRect(1, 9, 4, 2); g.restore(); }
  function panel(x, y, w, h, c) { DK.card(x, y, w, h, { c: c || "#fffaf0", c2: c ? undefined : "#ffeedc", line: PK, lw: 2, r: 8, key: "p" + (c || "") }); }
  function bell(x, y, z, c, rot) { var g = DS.g, b = BELL[c] || BELL[0]; g.save(); g.translate(x, y); g.rotate(rot === undefined ? Math.sin(DS.tick * 0.3 + x) * 0.25 : rot); g.scale(z, z); g.strokeStyle = "#30103c"; g.lineWidth = 1.1; g.fillStyle = b[2]; g.beginPath(); g.arc(0, 7.4, 2.4, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = b[1]; g.beginPath(); g.moveTo(-8, 6); g.quadraticCurveTo(-5.4, 3, -5, -2); g.quadraticCurveTo(-4.4, -8, 0, -8); g.quadraticCurveTo(4.4, -8, 5, -2); g.quadraticCurveTo(5.4, 3, 8, 6); g.closePath(); g.fill(); g.stroke(); g.fillStyle = b[2]; g.fillRect(-6.4, 3.2, 12.8, 1.3); g.fillStyle = "#fffc"; g.beginPath(); g.ellipse(-2, -3.4, 1.1, 2.8, 0.2, 0, 6.3); g.fill(); g.restore(); }
  function capsule(x, y, z, c) { var g = DS.g; g.save(); g.translate(x, y); g.scale(z, z); g.strokeStyle = "#30103c"; g.lineWidth = 1; g.fillStyle = "#e8ecf4"; for (var i = 0; i < 4; i++) { g.save(); g.rotate(i * 1.571 + 0.785); g.fillRect(4, -1.4, 5, 2.8); g.strokeRect(4, -1.4, 5, 2.8); g.restore(); } g.fillStyle = c || "#ff4a2c"; g.beginPath(); g.arc(0, 0, 5.4, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = "#fffa"; g.beginPath(); g.arc(-1.6, -1.8, 1.7, 0, 6.3); g.fill(); g.restore(); }
  function pic(t, x, y, z, dim) { var im = GP.pic[t], g = DS.g; if (!im || !im.width) { g.fillStyle = dim ? "#8890c0" : "#ffa05a"; g.beginPath(); g.arc(x, y, 7 * z, 0, 6.3); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(x - 2.4 * z, y - 1.5 * z, 1.9 * z, 0, 6.3); g.arc(x + 2.4 * z, y - 1.5 * z, 1.9 * z, 0, 6.3); g.fill(); g.fillStyle = "#200830"; g.beginPath(); g.arc(x - 2.8 * z, y - 1.4 * z, 0.9 * z, 0, 6.3); g.arc(x + 2 * z, y - 1.4 * z, 0.9 * z, 0, 6.3); g.fill(); return false; } g.imageSmoothingEnabled = false; g.drawImage(im, x - 24 * z, y - 24 * z, 48 * z, 48 * z); return true; }
  function head(V) { panel(4, 3, 312, 20); if (msgT > 0) { DK.rr(DS.g, 6, 5, 308, 16, 6); DS.g.fillStyle = PK; DS.g.fill(); txt(msg, 160, 7, 11, "#fff", "center", 300); return; } var on = GP.play(V), goal = GP.goal[V.stg]; if (!on) return txt(save.pick !== null ? "つぎは " + stName(save.pick) + "から はじまります" : "極上パロディウス 2画面ガイド", 160, 6.5, 11, PD, "center"); txt(stName(V.stg), 12, 6.5, 11.5, PD, "left", 52); var x = 68, w = 206, sp = GP.span[V.stg], r = !goal ? 0 : sp[2] ? Math.min(1, (V.ptr - sp[0]) / (sp[1] - sp[0])) : Math.min(1, V.scr / goal), g = DS.g; DK.rr(g, x, 9, w, 8, 4); g.fillStyle = "#e8c8d8"; g.fill(); DK.rr(g, x, 9, Math.max(8, w * r), 8, 4); g.fillStyle = PK; g.fill(); peng(g, x + w * r, 12, 0.72); txt(r >= 0.995 ? "ボス！" : "ボス", 312, 7, 10, r >= 0.995 && DS.tick & 4 ? "#e81818" : NV, "right", 34); }

  // ---- 1．よほう ----
  function drawRadar(V) {
    var g = DS.g, on = GP.play(V), X = 4, Y = 27, W = 312, H = 122, k = 0.545; back(); head(V); DK.card(X, Y, W, H, { c: "#1c1858", c2: "#3a2c84", line: GO, lw: 2, r: 8, key: "rad" }); g.save(); DK.rr(g, X + 1.5, Y + 1.5, W - 3, H - 3, 7); g.clip();
    var R = DK.rnd(5), i; for (i = 0; i < 40; i++) { g.globalAlpha = 0.3 + R() * 0.5; g.fillStyle = "#fff"; g.fillRect(X + (R() * W + 4000 - (on ? V.scr : DS.tick) * 0.3) % W, Y + R() * H, 0.9, 0.9); } g.globalAlpha = 1;
    if (!on) { g.restore(); pop("この先に 出てくる 敵が 見えます", 160, 50, 14, "center"); for (i = 0; i < 5; i++) { var ks = Object.keys(GP.pic); ks.length ? pic(ks[(i + (DS.tick >> 6)) % ks.length], 50 + i * 55, 100, 0.9) : peng(g, 50 + i * 55, 100 + Math.sin(DS.tick * 0.15 + i) * 5, 2); } txt("たたかいが はじまると うごきだします", 160, 128, 10, "#fff", "center"); return low(V, on); }
    var sw = 256 * k; g.fillStyle = "#ffffff14"; g.fillRect(X, Y, sw, H); g.strokeStyle = GO; g.lineWidth = 1; g.setLineDash && g.setLineDash([4, 3]); g.beginPath(); g.moveTo(X + sw, Y); g.lineTo(X + sw, Y + H); g.stroke(); g.setLineDash && g.setLineDash([]); txt("上の画面", X + 6, Y + 3, 8, "#ffffffa0"); txt("この先 ▶", X + sw + 5, Y + 3, 8, GO);
    var list = GP.list[V.stg] || [], seg = null; list.forEach(function (e) { if (e.p < V.ptr) return; if (seg === null) seg = e.seg; var d = e.at - V.scr; if (d <= 0 || e.seg !== seg) return; var x = d + e.x; if (x < 0 || x > 610) return; var px = X + x * k, py = Y + Math.max(8, Math.min(214, e.y)) * k; if (px < X + sw - 6) return; if (e.t >= 0x200) { pop("ボス", px, py - 7, 13, "center", "#ff3018"); return; } if (e.t === 0x3E) { g.strokeStyle = GO; g.lineWidth = 1.4; g.beginPath(); g.arc(px, py, 9 + DK.pulse(14), 0, 6.3); g.stroke(); } pic(e.t, px, py, 0.62); });
    var boss = 0; GP.objs.forEach(function (o) { var px = X + o.x * k, py = Y + o.y * k; if (o.x < -8 || o.x > 270 || o.y < 0 || o.y > 224) return; if (isBell(o.t)) return bell(px, py, 0.95, o.col); if (o.t === 0x10 || o.t === 0x12) return capsule(px, py, 0.8, o.t === 0x12 ? "#3c7cff" : null); if (o.t >= 0x200) { if (boss) return; boss = 1; g.fillStyle = "#ff301840"; g.beginPath(); g.arc(px, py, 26, 0, 6.3); g.fill(); pop("ボス", px, py - 7, 13, "center", "#ff3018"); return; } if (GP.skip[o.t]) return; pic(o.t, px, py, 0.62); });
    var sx = X + V.sx * k, sy = Y + V.sy * k; g.fillStyle = "#fff"; g.strokeStyle = PD; g.lineWidth = 1.2; g.beginPath(); g.moveTo(sx + 10, sy); g.lineTo(sx - 7, sy - 6); g.lineTo(sx - 3, sy); g.lineTo(sx - 7, sy + 5); g.closePath(); g.fill(); g.stroke();
    var b = GP.objs.filter(function (o) { return o.t >= 0x200 && o.hp > 0 && o.hp < 2000; })[0]; if (b) { var key = V.stg + ":" + b.s; cur = cur && cur.k === key ? cur : { k: key, m: b.hp }; cur.m = Math.max(cur.m, b.hp); g.fillStyle = "#000a"; DK.rr(g, X + 160, Y + 104, 146, 14, 4); g.fill(); txt("ボスの体力 " + b.hp, X + 166, Y + 105.5, 9, "#fff", "left", 74); g.fillStyle = "#5a1030"; g.fillRect(X + 242, Y + 108, 58, 6); g.fillStyle = "#ff4a5a"; g.fillRect(X + 242, Y + 108, 58 * b.hp / cur.m, 6); }
    g.restore(); low(V, on);
  }
  function low(V, on) {      // 下の2段：落とし物の順番・持っているベル・パワーアップの帯
    var g = DS.g, i; panel(4, 153, 196, 34); txt("つぎの おとしもの", 12, 156, 8.5, PD, "left", 90); var D = GP.drops && GP.drops.length ? GP.drops : null; if (D && on) { var p = (V.drop >> 1) % D.length, left = 0; for (i = 0; i < D.length; i++) if (D[(p + i) % D.length] === 0x1C) { left = i; break; } txt(left ? "ベルまで あと " + (left + 1) + "こ" : "つぎは ベル！", 192, 156, 8.5, left ? NV : "#e87800", "right", 84); for (i = 0; i < 9; i++) { var t = D[(p + i) % D.length], x = 20 + i * 20.5; g.globalAlpha = i ? 0.9 - i * 0.05 : 1; t === 0x1C ? bell(x, 177, i ? 0.72 : 0.92, 0, 0) : capsule(x, 177, i ? 0.72 : 0.95, t === 0x12 ? "#3c7cff" : null); g.globalAlpha = 1; } } else txt("カプセルと ベルの 出る順番", 100, 171, 10, NV, "center");
    panel(204, 153, 112, 34); txt("持っている ベルの力", 260, 156, 8.5, PD, "center", 104); if (on && HELD[V.bell]) { bell(220, 176, 0.9, HELD[V.bell], 0); txt(["", "大ばくはつ", "メガホン", "巨大化", "たての かべ"][V.bell], 235, 170, 11, NV, "left", 76); } else txt("- なし -", 260, 171, 10, "#a898b8", "center");
    panel(4, 190, 312, 21, "#2a2468"); if (on && GP.bar) { g.imageSmoothingEnabled = false; g.drawImage(GP.bar, 2, 2, 254, 11, 8, 194.5, 304, 13); } else txt("パワーアップの帯が ここに うつります", 160, 195, 10, CR, "center");
  }

  // ---- 2．ベル ----
  function isBell(t) { return t === 0x1C || t === 0x1E; }
  function nextCol(c) { return c >= 8 ? 10 : c + 2; }
  function drawBell(V) {
    var g = DS.g, on = GP.play(V), B = on ? GP.objs.filter(function (o) { return isBell(o.t) && o.x > -10 && o.x < 270; }).sort(function (a, b) { return a.x - b.x; }).slice(0, 4) : [], i; back(); head(V); panel(4, 27, 190, 112); txt("いま とんでいる ベル", 99, 31, 10, PD, "center");
    if (!B.length) { bell(99, 78, 2.2, on ? 0 : [0, 2, 4, 6, 8, 10][(DS.tick >> 4) % 6]); txt(on ? "ベルを 待っています" : "ベルが 出ると ここに ならびます", 99, 114, 10.5, NV, "center", 176); }
    var nc = nextCol(V.bcol); B.forEach(function (o, i) { var y = 57 + i * 22, n = o.hp & 3 || 4; bell(20, y, 1, o.col); if (o.col) { txt("いまなら " + BELL[o.col][0] + "！", 36, y - 6.5, 12, "#e84010", "left", 70); txt("うつと 黄に もどる", 186, y - 5, 9, NV, "right", 82); } else { txt("あと", 36, y - 4.5, 9.5, NV); pop(String(n), 68, y - 10, 18, "center"); txt("発で", 78, y - 4.5, 9.5, NV); bell(114, y, 0.85, i ? 0 : nc, 0); if (i) txt("?", 114, y - 5, 9, "#30103c", "center"); txt(i ? "いろが かわる" : BELL[nc][0] + "に！", 128, y - 5.5, 11, i ? NV : BELL[nc][2], "left", 62); } });
    panel(198, 27, 118, 112); txt("色の かわる じゅん", 257, 31, 9.5, PD, "center", 108); [2, 4, 6, 8, 10].forEach(function (c, i) { var a = -1.571 + i * 1.2566, x = 257 + Math.cos(a) * 34, y = 89 + Math.sin(a) * 32, me = c === nc; if (me) { g.fillStyle = "#ffe88a"; g.beginPath(); g.arc(x, y, 13.5 + DK.pulse(12) * 1.5, 0, 6.3); g.fill(); } bell(x, y, me ? 1.1 : 0.85, c, 0); }); txt("つぎは", 257, 80, 9, NV, "center"); txt(BELL[nc][0], 257, 90, 14, BELL[nc][2], "center");
    panel(4, 143, 312, 68); [0, 2, 4, 6, 8, 10].forEach(function (c, i) { var x = 14 + (i % 2) * 156, y = 154 + (i >> 1) * 20.5; bell(x + 2, y, 0.85, c, 0); txt(EFF[c], x + 14, y - 5, 9.5, NV, "left", 128); });
  }

  // ---- 3．そうび ----
  function gearRow(gr, x, y, w, on) {
    var g = DS.g, L = [["スピード", gr ? gr.spd : 0, "#3cb4ff"], ["ミサイル", gr && gr.mis ? 1 : 0, "#ff8a2c"], ["ショット", gr && gr.wep ? 1 : 0, "#e84a9c"], ["オプション", gr ? gr.opt : 0, "#38c060"], ["まもり", gr ? gr.shl : 0, "#8a6cf0"]]; L.forEach(function (q, i) { var bx = x + i * w / 5, bw = w / 5 - 3; DK.rr(g, bx, y, bw, 34, 5); g.fillStyle = q[1] ? q[2] : "#d8cce0"; g.fill(); g.fillStyle = "#ffffff40"; g.fillRect(bx + 3, y + 2, bw - 6, 2); txt(q[0], bx + bw / 2, y + 4, 8.5, "#fff", "center", bw - 4); txt(i === 2 ? (gr && gr.wep ? (gr.wep === 1 ? "ダブル" : "レーザー") : "-") : i === 0 || i === 3 ? "×" + q[1] : q[1] ? "あり" : "-", bx + bw / 2, y + 16, 12, "#fff", "center", bw - 4); });
  }
  function drawGear(V) {
    var g = DS.g, on = GP.play(V), G = save.gear, can = on && worth(G) > 0 && !job; back(); head(V); panel(4, 27, 312, 52); txt("いまの 装備", 14, 31, 9.5, PD); gearRow(on ? gear(V) : null, 12, 42, 299); panel(4, 83, 312, 56); txt("ミスの 前の 装備", 14, 87, 9.5, PD); gearRow(G, 12, 99, 210); DK.card(228, 90, 80, 42, { c: can ? PK : "#c8b8c8", c2: can ? PD : "#a898a8", line: "#fff", lw: 2, r: 8, key: "r" + !!can }); txt(job ? "もどし中…" : "もどす！", 268, 98, 14, "#fff", "center", 74); txt(worth(G) ? "さわると よみがえる" : "まだ ありません", 268, 117, 8, "#fff", "center", 74); DS.hit("back", 224, 84, 92, 54);
    panel(4, 143, 150, 68); txt("ベルの棚", 79, 147, 9.5, PD, "center"); [2, 6, 4, 8].forEach(function (c, i) { var x = 23 + i * 36, n = save.shelf[c] || 0; DK.rr(g, x - 16, 160, 32, 34, 5); g.fillStyle = n ? "#fff" : "#f0dcd0"; g.fill(); g.strokeStyle = n ? GO : "#d8c0b0"; g.lineWidth = 1.5; g.stroke(); g.globalAlpha = n ? 1 : 0.3; bell(x, 172, 0.95, c, 0); g.globalAlpha = 1; txt("×" + n, x, 182, 9.5, n ? PD : "#b8a0a8", "center"); DS.hit("b:" + c, x - 18, 156, 36, 42); }); txt("かさなった ベルが たまる", 79, 197, 8.5, NV, "center", 140);
    panel(158, 143, 158, 68); txt("行った 面から はじめる", 237, 147, 9.5, PD, "center", 148); for (var i = 0; i < 9; i++) { var x = 163 + (i % 5) * 30, y = 160 + (i / 5 | 0) * 19, ok = save.been[i], sel = save.pick === i; DK.rr(g, x, y, 28, 16, 5); g.fillStyle = sel ? GO : ok ? PK : "#d8cce0"; g.fill(); txt(i === 8 ? "特" : String(i + 1), x + 14, y + 2.4, 11, sel ? "#5a2800" : "#fff", "center"); DS.hit("s:" + i, x - 1, y - 1, 30, 19); } txt("スタートか ミスの あとに", 237, 199, 8, NV, "center", 148);
  }

  // ---- 4．ずかん ----
  function drawBook(V) {
    var g = DS.g, ks = Object.keys(GP.pic).map(Number).sort(function (a, b) { return (save.where[a] || 0) - (save.where[b] || 0) || a - b; }), per = 15, pg = Math.max(1, Math.ceil(ks.length / per)); back(); head(V); page = Math.min(page, pg - 1); panel(4, 27, 312, 184); txt("であった 敵　" + ks.length + "しゅるい", 14, 32, 11, PD); if (!ks.length) { peng(g, 160, 110, 4); txt("敵に 会うと 絵が のります", 160, 164, 12, NV, "center"); return; }
    if (pg > 1) { DK.btn("pg", 240, 30, 70, 17, "つぎへ " + (page + 1) + "/" + pg, false, { c: PK, c2: PD, ink: "#fff", z: 10 }); DS.hit("pg", 232, 26, 84, 26); } ks.slice(page * per, page * per + per).forEach(function (t, i) { var x = 10 + i % 5 * 60.4, y = 51 + (i / 5 | 0) * 53; DK.rr(g, x, y, 57, 50, 6); g.fillStyle = "#312a78"; g.fill(); g.save(); DK.rr(g, x, y, 57, 50, 6); g.clip(); pic(t, x + 28, y + 21, 1); g.restore(); txt(stName(save.where[t] || 0), x + 4, y + 39, 8, GO, "left", 26); if (save.hp[t] > 0) txt("体力" + save.hp[t], x + 54, y + 39, 8, "#fff", "right", 26); });
  }

  DS.dbg = function () { var V = DS.V; return { play: GP.play(V), stg: V.stg, scr: V.scr, goal: GP.goal, n: (GP.list[V.stg] || []).length, objs: GP.objs.filter(function (o) { return o.t !== 0x1B8; }).map(function (o) { return [o.t.toString(16), o.x, o.y, o.hp, o.col]; }).slice(0, 12), gear: gear(V), sv: save.gear, shelf: save.shelf, been: save.been, pick: save.pick, bell: V.bell, drop: V.drop, drops: GP.drops, pics: Object.keys(GP.pic), msg: msg, bar: !!GP.bar }; };
  DS.start({
    font: { rows: [], daku: "none" }, assets: {},
    init: function (V) { ["stg", "chr", "ship", "sx", "sy", "ptr", "scr", "bcol", "drop", "cap", "opt", "wep", "spd", "mis", "shl", "bell", "big"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); },
    update: update, closed: function () { persist(); },
    draw: function (g, V) { if (msgT > 0) msgT--; if (dirty && DS.tick % 60 === 0) persist(); [drawRadar, drawBell, drawGear, drawBook][tab](V); DK.tabs(TABS, tab, { bg: "#7a1848", on: "#fff", on2: "#ffd8e8", off: "#ff7ab0", off2: "#d8407c", inkOn: PD, inkOff: "#fff", line: "#7a1848", z: 13 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "back") restore(); else if (id.indexOf("b:") === 0) useBell(+id.slice(2)); else if (id.indexOf("s:") === 0) pick(+id.slice(2)); else if (id === "pg") page = (page + 1) % 99 >= Math.ceil(Object.keys(GP.pic).length / 15) ? 0 : page + 1; }
  });
})();
