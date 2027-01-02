/* プリンス・オブ・ペルシャ：面の全体図・スイッチと扉のつながり・薬とわな・合い言葉と しおり．絵とデータは live.js が集める */
(function () {
  "use strict";
  var GO = "#f0c458", IV = "#fbeccb", RD = "#c8202c", TQ = "#58d0c0", NV = "#0c1238", TABS = ["ちかく", "全体図", "合い言葉", "手引き"], LIMIT = 54000;
  var tab = +(DS.q.get("tab") || 0), msg = "", msgT = 0, pan = null, cam = null, sel = null;
  var save = Object.assign({ been: {}, trap: false, gate: true, pick: null }, DS.load("pop_ds", {}));
  function persist() { DS.save("pop_ds", save); }
  function say(s, t) { msg = s; msgT = t || 45; }
  var PO = { 18: ["#e83838", "回復の 薬", "体力が ひとつ もどる"], 19: ["#4a80ff", "命の 薬", "体力の 上限が ひとつ ふえる"], 20: ["#a048d8", "毒の 薬", "体力が ひとつ へる"], 21: ["#48c860", "さかさまの 薬", "画面が 上下 さかさまに なる"], 22: ["#50d8f0", "羽の 薬", "ゆっくり 落ちるように なる"], 26: ["#f0b830", "転移の 薬", "べつの 部屋へ とばされる"], 28: ["#a8a8a8", "なぞの 薬", "のんで たしかめよう"] };
  var TR = { 2: ["くずれる 床", "乗ると 落ちる"], 12: ["かみつく 刃", "上下の 刃が 閉じる"], 13: ["ゆれる 刃", "天井から ふりこの 刃"], 14: ["とびだす トゲ", "近づくと 床から 出る"], 16: ["落ちる 刃", "下を 通ると 天井から 落ちる"], 40: ["落ちる 刃", ""], 25: ["火柱", "床から 炎が ふきあがる"], 30: ["かべの 刃", "前を 通ると とびだす"], 42: ["うごく 床", "右へ はこばれる"], 43: ["うごく 床", "左へ はこばれる"] };

  function clock(t) { var s = Math.max(0, Math.floor((LIMIT - t) / 7.5)); return (s / 60 | 0) + ":" + DS.pad(s % 60, 2, "0"); }
  function lvName(l) { return l < 20 ? l + 1 + "面" : l === 21 ? "見本" : l === 20 ? "おわり" : "練習 " + (l - 21); }
  function better(a, o) { return !o || a.hp > o.hp || a.hp === o.hp && a.t < o.t; }
  var calm = 0, at0 = null;      // at0＝やられた時の面と，書いた面
  function update(V, first) {
    PP.tick(V); if (!PP.play(V)) { calm = 0; return; } calm++;
    if (V.lvl < 20 && V.lv2 === V.lvl && calm > 8 && V.hp > 0 && V.t0 <= V.t) { var n = { hp: V.hps, t: V.t0 }; if (better(n, save.been[V.lvl])) { save.been[V.lvl] = n; persist(); } }
    // 「Press button」で待っている間に 1 回だけ書く（ボタンのあとに書くと，やりなおしの合図 $0579＝FF を消してしまう）
    if (V.hp === 0 && V.st === 2 && !first && V.lvl < 20) { if (!at0) at0 = { lv: V.lvl, hp: V.hps, t: V.t0, now: V.lvl }; var go = save.pick !== null && save.been[save.pick] ? save.pick : at0.lv; if (go !== at0.now) { at0.now = go; put(go === at0.lv ? at0 : save.been[go], go); } }
    else if (at0 && V.hp > 0) { if (at0.now !== at0.lv || save.pick === V.lvl) { save.pick = null; persist(); say("しおりの 面から はじまりました"); } at0 = null; }
  }
  function put(b, lv) { DS.writes([[0x7E050A, b.hp], [0x7E051D, b.hp], [0x7E054E, b.t & 255], [0x7E054F, b.t >> 8], [0x7E052D, b.t & 255], [0x7E052E, b.t >> 8], [0x7E0544, lv], [0x7E0579, lv]]); }
  
  // ---- 部品：瑠璃色のタイルと金の唐草 ----
  function txt(s, x, y, z, c, a, max) { DK.fitx(s, x, y, z, c || IV, a || "left", max || 300, true); }
  function star8(g, x, y, r) { g.beginPath(); for (var i = 0; i < 16; i++) { var a = i * Math.PI / 8, q = i & 1 ? r * 0.72 : r; g[i ? "lineTo" : "moveTo"](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); }
  function back() { DK.put("bk", 0, 0, 320, 240, function (g, w, h) { g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#141d5a", "#0a0f30"]); g.fillRect(0, 0, w, h); for (var y = 0; y <= h; y += 20) for (var x = (y / 20 & 1) * 10; x <= w; x += 20) { star8(g, x, y, 8); g.strokeStyle = "rgba(120,150,240,.28)"; g.lineWidth = 0.7; g.stroke(); star8(g, x, y, 3.4); g.fillStyle = "rgba(90,190,190,.22)"; g.fill(); } }); }
  function frame(x, y, w, h, fill) {
    DK.put("fr" + [w, h, fill], x - 5, y - 5, w + 10, h + 10, function (g) { g.translate(5, 5); g.fillStyle = "rgba(0,0,0,.45)"; g.fillRect(1, 2.5, w, h); g.fillStyle = fill || "#05060f"; g.fillRect(0, 0, w, h); [["#3a2408", 4.2], ["#d09a34", 2.8], ["#fff0b0", 0.9]].forEach(function (q) { g.strokeStyle = q[0]; g.lineWidth = q[1]; g.strokeRect(0, 0, w, h); }); [[0, 0], [w, 0], [0, h], [w, h]].forEach(function (p) { star8(g, p[0], p[1], 5); g.fillStyle = "#3a2408"; g.fill(); star8(g, p[0], p[1], 4.2); g.fillStyle = "#f0c458"; g.fill(); g.fillStyle = "#1c8c84"; g.beginPath(); g.arc(p[0], p[1], 1.5, 0, 6.3); g.fill(); }); });
  }
  function flask(x, y, z, c, empty) { var g = DS.g; g.save(); g.translate(x, y); g.scale(z, z); g.lineWidth = 1.1; g.strokeStyle = "#1a0c10"; g.fillStyle = "#e8f0ff"; g.fillRect(-1.6, -8, 3.2, 4.6); g.strokeRect(-1.6, -8, 3.2, 4.6); g.beginPath(); g.arc(0, 0, 4.6, 0, 6.3); g.fillStyle = empty ? "#2c3050" : c; g.fill(); g.stroke(); if (!empty) { g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.arc(-1.6, -1.6, 1.2, 0, 6.3); g.fill(); } g.fillStyle = "#b07828"; g.fillRect(-1.3, -9.8, 2.6, 2.2); g.restore(); }
  function glass(x, y, z, r) { var g = DS.g; g.save(); g.translate(x, y); g.scale(z, z); g.fillStyle = "#1a1030"; g.beginPath(); g.moveTo(-4, -6); g.lineTo(4, -6); g.lineTo(0.7, 0); g.lineTo(4, 6); g.lineTo(-4, 6); g.lineTo(-0.7, 0); g.closePath(); g.fill(); g.strokeStyle = "#cfe0ff"; g.lineWidth = 0.7; g.stroke(); g.fillStyle = "#ffd870"; var q = 5.4 * r; g.beginPath(); g.moveTo(-0.6 - 2.8 * q / 5.4, -q - 0.3); g.lineTo(0.6 + 2.8 * q / 5.4, -q - 0.3); g.lineTo(0, 0); g.fill(); var p = 5.4 * (1 - r); g.beginPath(); g.moveTo(-3.4, 5.6); g.lineTo(3.4, 5.6); g.lineTo(0, 5.6 - p); g.fill(); if (r > 0) g.fillRect(-0.3, 0, 0.6, 5.5); g.fillStyle = "#e0aa40"; g.fillRect(-5.2, -7.6, 10.4, 1.8); g.fillRect(-5.2, 5.8, 10.4, 1.8); g.restore(); }
  function head(V) {
    var i, on = PP.play(V); frame(4, 4, 312, 17, "#2a0a1c"); if (msgT > 0) { DS.rect(6, 6, 308, 13, GO); txt(msg, 160, 7, 10, "#3a1008", "center", 300); return; } if (!on) { txt("プリンス・オブ・ペルシャ", 160, 7, 10, GO, "center", 300); return; }
    txt(lvName(V.lvl), 10, 6.4, 11, GO, "left", 48); for (i = 0; i < V.hpm; i++) flask(66 + i * 11, 13.5, 0.72, "#e83838", i >= V.hp); if (V.ghm > 0 && V.ghm < 16 && V.ghp > 0 && V.groom === V.view && V.gx) { txt("敵", 252 - Math.min(8, V.ghm) * 9 - 7, 7, 9, "#a8f088", "right", 14); for (i = 0; i < Math.min(8, V.ghm); i++) flask(252 - i * 9, 13.5, 0.62, "#48c048", i >= V.ghp); }
    if (V.lvl < 20) { glass(268, 12.6, 0.82, Math.max(0, 1 - V.t / LIMIT)); txt(clock(V.t), 310, 6.4, 11, V.t > LIMIT - 4500 && DS.tick & 4 ? "#ff6050" : IV, "right", 36); }
  }

  // ---- しるし ---- 仕掛けの位置は，マス 24×64 の中（奥行きのぶん，絵は右へ 7 ずれている）
  function at(S, r, c, dx, dy) { var p = S.pos[r]; return [p[0] * 240 + c % 10 * 24 + dx, p[1] * 192 + (c / 10 | 0) * 64 + dy]; }
  function gate(x, y, z, q) { var g = DS.g, op = q > 100, i; g.save(); g.translate(x, y); g.scale(z, z); g.fillStyle = "#140c08"; DK.rr(g, -6, -9, 12, 18, 2); g.fill(); g.strokeStyle = op ? "#70f080" : "#ffb040"; g.lineWidth = 1.4; g.stroke(); g.beginPath(); g.rect(-5, -8, 10, 16); g.clip(); var u = 14 * Math.min(1, q / 180); g.strokeStyle = op ? "#90f8a0" : "#ffd890"; g.lineWidth = 1.2; g.beginPath(); for (i = -3; i <= 3; i += 3) { g.moveTo(i, -9); g.lineTo(i, 7 - u); } for (i = -5; i < 7; i += 4) { g.moveTo(-5, i - u); g.lineTo(5, i - u); } g.stroke(); g.restore(); }
  function plate(x, y, z, open) { var g = DS.g, c = open ? "#ffd040" : "#ff5a48"; g.save(); g.translate(x, y); g.scale(z, z); g.fillStyle = "#180c08"; DK.rr(g, -8, -1.5, 16, 5, 1.5); g.fill(); g.fillStyle = c; DK.rr(g, -7, -0.6, 14, 3.2, 1); g.fill(); g.strokeStyle = "#180c08"; g.lineWidth = 1; g.beginPath(); if (open) { g.moveTo(0, -11); g.lineTo(5, -5); g.lineTo(2, -5); g.lineTo(2, -2.4); g.lineTo(-2, -2.4); g.lineTo(-2, -5); g.lineTo(-5, -5); } else { g.moveTo(0, -2.4); g.lineTo(5, -8); g.lineTo(2, -8); g.lineTo(2, -11); g.lineTo(-2, -11); g.lineTo(-2, -8); g.lineTo(-5, -8); } g.closePath(); g.fill(); g.stroke(); g.restore(); }
  function trap(x, y, z, k) {
    var g = DS.g, i; g.save(); g.translate(x, y); g.scale(z, z); g.fillStyle = "rgba(20,4,8,.82)"; g.strokeStyle = "#ff6a5a"; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -11); g.lineTo(10, 7); g.lineTo(-10, 7); g.closePath(); g.lineJoin = "round"; g.fill(); g.stroke(); g.fillStyle = "#fff4e0"; g.strokeStyle = "#fff4e0"; g.lineWidth = 1.2; g.beginPath();
    if (k === 14) { for (i = -4; i <= 4; i += 4) { g.moveTo(i - 1.6, 5); g.lineTo(i, -2 - (i ? 0 : 3)); g.lineTo(i + 1.6, 5); } g.fill(); } else if (k === 12) { for (i = -3; i <= 3; i += 3) { g.moveTo(i - 1.5, -2); g.lineTo(i, 1); g.lineTo(i + 1.5, -2); g.moveTo(i - 1.5, 5); g.lineTo(i, 2); g.lineTo(i + 1.5, 5); } g.fill(); } else if (k === 13) { g.moveTo(-2, -6); g.lineTo(2, 0); g.stroke(); g.beginPath(); g.arc(2.6, 0.6, 3.6, 0, 3.14); g.fill(); } else if (k === 16 || k === 40) { g.fillRect(-4, -3, 8, 2); g.moveTo(-3, 0); g.lineTo(0, 5); g.lineTo(3, 0); g.fill(); } else if (k === 25) { g.fillStyle = "#ff9030"; g.moveTo(-3, 5); g.quadraticCurveTo(-4, 0, 0, -6); g.quadraticCurveTo(4, 0, 3, 5); g.fill(); } else if (k === 42 || k === 43) { var d = k === 42 ? 1 : -1; g.moveTo(-4 * d, 0.6); g.lineTo(1 * d, 0.6); g.lineTo(1 * d, -2); g.lineTo(5 * d, 2); g.lineTo(1 * d, 6); g.lineTo(1 * d, 3.4); g.lineTo(-4 * d, 3.4); g.fill(); } else if (k === 30) { g.moveTo(-5, 4); g.lineTo(4, -3); g.lineTo(1, 4); g.fill(); } else { g.fillRect(-6, -0.5, 4, 2); g.fillRect(2, -0.5, 4, 2); g.moveTo(-1.6, 0.6); g.lineTo(1.6, 1.4); g.lineTo(0, 6); g.fill(); }
    g.restore();
  }
  function link(a, b, open, w, near) { var g = DS.g, mx = (a[0] + b[0]) / 2, my = Math.min(a[1], b[1]) - Math.min(34, 8 + Math.abs(a[0] - b[0]) * 0.12); g.save(); g.lineWidth = w + 1.6; g.strokeStyle = "rgba(10,4,20,.75)"; g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(mx, my, b[0], b[1]); g.stroke(); g.lineWidth = w; g.strokeStyle = open ? "#ffd040" : "#ff5a48"; if (g.setLineDash) { g.setLineDash([5, 3]); g.lineDashOffset = -DS.tick * (near ? 0.8 : 0.5); } g.stroke(); g.restore(); }
  function lab(s, x, y, bg, c, z) { z = z || 8.5; var w = DK.fitw(s, z) + 8, g = DS.g; g.fillStyle = "rgba(10,4,16,.8)"; DK.rr(g, x - w / 2 - 1, y - 1, w + 2, z + 5, 3); g.fill(); g.fillStyle = bg; DK.rr(g, x - w / 2, y, w, z + 3, 2.4); g.fill(); txt(s, x, y + 1.4, z, c, "center", w - 4); }
  var WC = ["#fff", "#ff7070", "#ffc040", "#80e860", "#50d8f0", "#8090ff", "#e080ff", "#ffffff"];
  // sc＝1 部屋ぶんの点を画面へ，z＝しるしの大きさ
  function marks(V, S, P, z, near, inside) {
    var i, r, c, o, p, g = DS.g; if (save.gate) S.links.forEach(function (l) { var a = at(S, l.b[0], l.b[1], 19, 56), b = at(S, l.g[0], l.g[1], l.door ? 24 : 20, 34), hot = !near || l.b[0] === V.room || l.g[0] === V.room || pan !== null; a = P(a[0], a[1]); b = P(b[0], b[1]); if (inside(a) || inside(b)) { if (!hot) { g.save(); g.globalAlpha = 0.4; } link(a, b, l.open, near ? 1.5 : 0.9, near); if (!hot) g.restore(); } });
    for (i = 0; i < 720; i++) {
      o = S.obj[i]; if (!o) continue; r = i / 30 | 0; if (!S.pos[r]) continue; c = i % 30; var live = near && r === V.view && PP.spr;
      if (o === 11 && near && !live) { p = at(S, r, c, 35, 14); p = P(p[0], p[1]); if (inside(p)) flame(p[0], p[1], 0.62); }
      else if (o === 6 && save.gate) { p = at(S, r, c, 20, 32); p = P(p[0], p[1]); if (inside(p)) gate(p[0], p[1], z, S.spec[i] > 200 ? 200 : S.spec[i]); }
      else if ((o === 4 || o === 5) && save.gate) { p = at(S, r, c, 19, 59); p = P(p[0], p[1]); if (inside(p)) plate(p[0], p[1], z, o === 4); }
      else if (o === 7) { p = at(S, r, c, 24, near ? 2 : 20); p = P(p[0], p[1]); if (inside(p)) lab("出口", p[0], p[1], S.spec[i] > 0 ? "#38c060" : "#f0c458", "#200c08", near ? 9 : 7.5); }
      else if (PO[o]) { p = at(S, r, c, 19, 54); p = P(p[0], p[1]); if (inside(p)) { if (!live) flask(p[0], p[1], z * 0.9, PO[o][0]); else { g.fillStyle = PO[o][0]; DK.star(p[0], p[1] - 15 - DK.pulse(16) * 2, 3, PO[o][0]); } } }
      else if (o === 10) { p = at(S, r, c, 19, 54); p = P(p[0], p[1]); if (inside(p)) { DK.glint(p[0], p[1], 5 + 2 * DK.pulse(14), "#fff"); lab("剣", p[0], p[1] - 16 * z, "#cfe0ff", "#101830", 8); } }
      else if (o === 35) { p = at(S, r, c, 24, 30); p = P(p[0], p[1]); if (inside(p)) { g.fillStyle = "#0a0618"; g.beginPath(); g.arc(p[0], p[1], 6.4 * z, 0, 6.3); g.fill(); g.strokeStyle = WC[S.spec[i] & 7]; g.lineWidth = 1.5; g.stroke(); txt(String.fromCharCode(64 + S.spec[i]), p[0], p[1] - 5 * z, 9 * z, WC[S.spec[i] & 7], "center", 12); } }
      else if (TR[o] && save.trap) { p = at(S, r, c, 19, o === 16 || o === 40 || o === 13 ? 20 : 46); p = P(p[0], p[1]); if (inside(p)) trap(p[0], p[1], z * 0.8, o); }
    }
    for (r = 0; r < 24; r++) { c = S.guard[r]; if (c > 29 || !S.pos[r] || near && r === V.view) continue; p = at(S, r, c, 19, 40); p = P(p[0], p[1]); if (inside(p)) guard(p[0], p[1], z * (near ? 1.05 : 0.8)); }
  }
  function flame(x, y, z) { var g = DS.g, t = Math.sin(DS.tick * 0.8 + x) * 0.9; g.save(); g.translate(x, y); g.scale(z, z); [["#e03010", 1], ["#ff9820", 0.65], ["#fff0a0", 0.32]].forEach(function (q) { g.fillStyle = q[0]; g.beginPath(); g.moveTo(0, 6); g.quadraticCurveTo(-5 * q[1], 4, -2.4 * q[1], -1); g.quadraticCurveTo(-0.6, -4 * q[1], t, -11 * q[1]); g.quadraticCurveTo(2.6 * q[1], -3, 2.6 * q[1], 0); g.quadraticCurveTo(5 * q[1], 4, 0, 6); g.fill(); }); g.restore(); }
  function guard(x, y, z) { var g = DS.g; g.save(); g.translate(x, y); g.scale(z, z); g.strokeStyle = "#1a0c08"; g.lineWidth = 1.2; g.fillStyle = "#fff"; g.beginPath(); g.moveTo(4, 5); g.quadraticCurveTo(12, 2, 11, -7); g.quadraticCurveTo(8, 1, 3, 2.4); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#e8b080"; g.beginPath(); g.arc(0, 1, 4.4, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = "#7a9a28"; g.beginPath(); g.ellipse(0, -3, 6, 3.6, 0, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = "#ffd040"; g.beginPath(); g.arc(0, -3.6, 1.5, 0, 6.3); g.fill(); g.fillStyle = "#1a0c08"; g.fillRect(-2.4, 0.4, 1.4, 1.4); g.fillRect(1, 0.4, 1.4, 1.4); g.restore(); }
  function me(V, S) { var p = S.pos[V.room]; return p ? [p[0] * 240 + (V.kx - 58) * 1.5, p[1] * 192 + V.ky + 2] : null; }

  function chips(y) {
    var a = [["gate", "扉と スイッチ", save.gate], ["trap", save.trap ? "わなを かくす" : "わなを 見る", save.trap]]; a.forEach(function (q, i) { var x = 6 + i * 92; DK.btn(q[0], x, y, 88, 15, q[1], q[2], { c: "#28307c", c2: "#141a4c", ink: "#c8d4ff", on: "#f0c458", on2: "#c08828", inkOn: "#2a1004", z: 9.5 }); DS.hit(q[0], x - 2, y - 3, 92, 24); });
  }
  function ready(V, S) { return S && S.lv === V.lvl && S.img && S.img.width && PP.play(V); }

  // ---- 1．ちかく ----
  function drawNear(V) {
    var g = DS.g, S = PP.lev, X = 5, Y = 26, W = 310, H = 162, Z = 0.62; back(); head(V); if (!ready(V, S)) return wait(V, X, Y, W, H + 22); frame(X, Y, W, H);
    var m = me(V, S), w = W / Z, h = H / Z, t = pan !== null && S.pos[pan] ? [S.pos[pan][0] * 240 + 120, S.pos[pan][1] * 192 + 96] : m; if (!t) t = cam || [0, 0]; var tx = Math.max(-16, Math.min(S.w * 240 - w + 16, t[0] - w / 2)), ty = Math.max(-10, Math.min(S.h * 192 - h + 10, t[1] - (pan !== null ? h / 2 : h * 0.56))); if (S.w * 240 < w) tx = (S.w * 240 - w) / 2; if (S.h * 192 < h) ty = (S.h * 192 - h) / 2;
    if (!cam || cam[2] !== S.key || Math.abs(cam[0] - tx) + Math.abs(cam[1] - ty) > 700) cam = [tx, ty, S.key]; cam[0] += (tx - cam[0]) * 0.3; cam[1] += (ty - cam[1]) * 0.3;
    g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip(); g.save(); g.translate(X, Y); g.scale(Z, Z); g.translate(-cam[0], -cam[1]); g.imageSmoothingEnabled = true; if ("imageSmoothingQuality" in g) g.imageSmoothingQuality = "high";
    for (var k in S.pos) { var x = S.pos[k][0] * 240, y = S.pos[k][1] * 192; if (x + 240 < cam[0] || x > cam[0] + w || y + 192 < cam[1] || y > cam[1] + h) continue; g.drawImage(S.img, k % 6 * 240, (k / 6 | 0) * 192, 240, 192, x, y, 240.7, 192.7); } var sp = PP.spr; if (sp && S.pos[sp.room]) g.drawImage(sp.c, S.pos[sp.room][0] * 240, S.pos[sp.room][1] * 192); g.restore();
    marks(V, S, function (a, b) { return [X + (a - cam[0]) * Z, Y + (b - cam[1]) * Z]; }, 1, true, function (p) { return p[0] > X - 12 && p[0] < X + W + 12 && p[1] > Y - 12 && p[1] < Y + H + 14; });
    if (m) { var a = X + (m[0] - cam[0]) * Z, b = Y + (m[1] - cam[1]) * Z - 36 - Math.abs(Math.sin(DS.tick / 5)) * 3; g.fillStyle = GO; g.strokeStyle = "#2a1004"; g.lineWidth = 1; g.beginPath(); g.moveTo(a, b + 6); g.lineTo(a - 4.6, b); g.lineTo(a + 4.6, b); g.closePath(); g.fill(); g.stroke(); } g.restore();
    chips(193); if (pan !== null) { DK.btn("home", 192, 193, 122, 15, "王子の 所へ もどる", true, { on: "#58d0c0", on2: "#248a80", inkOn: "#04201c", z: 9.5 }); DS.hit("home", 190, 190, 126, 24); } else { var n = S.links.filter(function (l) { return l.b[0] === V.room; }).length; txt(n ? "この部屋の スイッチ " + n : "この部屋に スイッチは ない", 314, 196, 9, n ? GO : "#98a4e0", "right", 122); }
  }
  // ---- 2．全体図 ----
  function drawAll(V) {
    var g = DS.g, S = PP.lev, X = 5, Y = 26, W = 310, H = 162; back(); head(V); if (!ready(V, S)) return wait(V, X, Y, W, H + 22); frame(X, Y, W, H); var c = PP.map(); if (!c) return; var z = Math.min((W - 6) / (S.w * 240), (H - 6) / (S.h * 192)), ox = X + (W - S.w * 240 * z) / 2, oy = Y + (H - S.h * 192 * z) / 2;
    g.imageSmoothingEnabled = true; if ("imageSmoothingQuality" in g) g.imageSmoothingQuality = "high"; g.drawImage(c, ox, oy, S.w * 240 * z, S.h * 192 * z); var P = function (a, b) { return [ox + a * z, oy + b * z]; }; marks(V, S, P, 0.5, false, function () { return true; });
    var m = me(V, S); if (m) { var p = P(m[0], m[1] - 26), q = 3.4 + DK.pulse(12) * 1.4; g.fillStyle = "#fff"; g.beginPath(); g.arc(p[0], p[1], q, 0, 6.3); g.fill(); g.fillStyle = RD; g.beginPath(); g.arc(p[0], p[1], q - 1.3, 0, 6.3); g.fill(); }
    for (var k in S.pos) DS.hit("r:" + k, ox + S.pos[k][0] * 240 * z, oy + S.pos[k][1] * 192 * z, 240 * z, 192 * z); chips(193); txt("部屋に さわると そこを 見られます", 314, 196, 9, "#98a4e0", "right", 122);
  }
  function wait(V, X, Y, W, H) {      // 月夜の宮殿（自分で描いた絵）
    var g = DS.g, i; frame(X, Y, W, H); DK.put("palace", X + 2, Y + 2, W - 4, H - 4, function (g, w, h) {
      g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#0a0f38", "#4a1850", "#c04a30", "#f0a040"]); g.fillRect(0, 0, w, h); var R = DK.rnd(4); for (var i = 0; i < 70; i++) { g.globalAlpha = 0.3 + R() * 0.7; g.fillStyle = "#fff"; g.fillRect(R() * w, R() * h * 0.45, 0.8, 0.8); } g.globalAlpha = 1; g.fillStyle = "#fff4d0"; g.beginPath(); g.arc(268, 74, 14, 0, 6.3); g.fill(); g.fillStyle = "#4a1850"; g.beginPath(); g.arc(274, 70, 12.5, 0, 6.3); g.fill();
      g.fillStyle = "#1c0a26"; function dome(x, y, r, b) { g.beginPath(); g.moveTo(x - r, y); g.bezierCurveTo(x - r * 1.5, y - r, x - r * 0.4, y - r * 1.4, x, y - r * 2.1); g.bezierCurveTo(x + r * 0.4, y - r * 1.4, x + r * 1.5, y - r, x + r, y); g.fill(); g.fillRect(x - 0.5, y - r * 2.5, 1, r * 0.5); g.fillRect(x - r, y - 0.5, r * 2, b); } dome(155, 122, 27, 80); dome(105, 134, 14, 60); dome(205, 134, 14, 60); dome(60, 116, 7, 80); dome(250, 116, 7, 80); g.fillRect(20, 150, 270, 60); g.fillStyle = "#ffcf70"; for (i = 0; i < 12; i++) { var x = 34 + i * 22; g.beginPath(); g.moveTo(x - 3.4, 172); g.lineTo(x - 3.4, 162); g.quadraticCurveTo(x, 154, x + 3.4, 162); g.lineTo(x + 3.4, 172); g.fill(); }
    });
    var busy = PP.play(V); DK.txt(busy ? "地図を ひらいています…" : "地図は 冒険が はじまると ひらきます", 160, Y + 16, 12, "#fff", "center", "#1a0828", 3); DK.txt("行った ことの ある 面からは「合い言葉」で はじめられます", 160, Y + 36, 9.5, GO, "center", "#1a0828", 3);
  }

  // ---- 3．合い言葉と しおり ----
  function drawWord(V) {
    var g = DS.g, on = PP.play(V) && V.lvl < 20, i; back(); head(V); DK.card(6, 27, 308, 52, { kind: "paper", c: "#f4e2b4", c2: "#dfc284", line: "#8a5a20", r: 5, key: "scroll" }); txt(on ? "いまの 面の 合い言葉（" + lvName(V.lvl) + "の はじめ）" : "いまの 面の 合い言葉", 160, 31, 9.5, "#7a2010", "center", 290);
    var s = on ? PP.word(V.lvl, V.hps, V.t0) : "-------"; for (i = 0; i < 7; i++) { var x = 72 + i * 29; DK.well(x - 12, 44, 24, 24, "rgba(90,40,10,.2)", 4); DK.txt(s[i], x, 46, 19, "#8a1020", "center", "#fff6d8", 2); } txt("題名画面の CONTINUE で 入れます", 160, 69.5, 8, "#7a5020", "center", 290);
    txt("しおり：行った 面を えらぶと，つぎの やりなおしで そこから", 160, 84, 9.2, IV, "center", 306);
    for (i = 0; i < 20; i++) { var X = 7 + i % 10 * 30.8, Y = 97 + (i / 10 | 0) * 40, b = save.been[i], now = on && V.lvl === i, pk = save.pick === i; arch(X, Y, 28.6, 37, b ? pk ? "#f0c458" : now ? "#c83040" : "#2c50b8" : "#141a40", b ? "#ffe8a0" : "#38407c"); txt(b ? String(i + 1) : "?", X + 14.3, Y + 12, b ? 14 : 11, b ? pk ? "#3a1004" : "#fff" : "#4a549c", "center", 26); if (b) DS.hit("b:" + i, X - 1, Y - 1, 30.8, 40); }
    var q = sel !== null && save.been[sel] ? sel : save.pick !== null ? save.pick : on ? V.lvl : null, r = q !== null ? save.been[q] : null; DK.card(6, 179, 308, 30, { c: "#28307c", c2: "#12184a", line: "#d09a34", r: 4 }); if (r) { txt(lvName(q), 14, 187, 13, GO, "left", 40); for (i = 0; i < Math.min(10, r.hp); i++) flask(60 + i * 8, 196, 0.62, "#e83838"); glass(148, 194, 0.8, Math.max(0, 1 - r.t / LIMIT)); txt(clock(r.t), 157, 188, 11, IV, "left", 40); txt(PP.word(q, r.hp, r.t), 204, 187.5, 12, "#ffe8a0", "left", 58); var p = save.pick === q; DK.btn("pick", 266, 185, 42, 18, p ? "やめる" : "ここから", p, { c: "#a01828", c2: "#680c18", ink: "#fff", on: "#f0c458", on2: "#c08828", inkOn: "#2a1004", z: 9 }); DS.hit("pick", 260, 180, 56, 30); } else txt("面を はじめると，ここに 記されます", 160, 189, 10, "#98a4e0", "center", 290);
  }
  function arch(x, y, w, h, c, l) { DK.put("ar" + [w, h, c, l], x, y, w, h, function (g) { g.beginPath(); g.moveTo(1, h - 1); g.lineTo(1, h * 0.42); g.quadraticCurveTo(1, h * 0.2, w / 2, 1); g.quadraticCurveTo(w - 1, h * 0.2, w - 1, h * 0.42); g.lineTo(w - 1, h - 1); g.closePath(); g.fillStyle = DK.grad(g, 0, 0, 0, h, [c, "#0a0c28"]); g.fill(); g.strokeStyle = l; g.lineWidth = 1.2; g.stroke(); }); }

  // ---- 4．手引き ----
  function drawBook(V) {
    back(); head(V); DK.card(6, 27, 152, 182, { kind: "paper", c: "#f4e2b4", c2: "#dfc284", line: "#8a5a20", r: 5, key: "pl" }); DK.card(162, 27, 152, 182, { kind: "paper", c: "#f4e2b4", c2: "#dfc284", line: "#8a5a20", r: 5, key: "pr" }); var S = PP.lev, here = {}, i; if (ready(V, S)) for (i = 0; i < 720; i++) here[S.obj[i]] = (here[S.obj[i]] || 0) + 1;
    txt("薬", 82, 31, 11, "#7a2010", "center", 100); [18, 19, 20, 21, 22, 26, 28].forEach(function (k, i) { var y = 47 + i * 22.6; flask(18, y + 11, 1, PO[k][0]); txt(PO[k][1], 30, y, 9.5, "#401408", "left", 82); DS.sys(PO[k][2], 30, y + 10.6, 7.6, "#7a5028"); if (here[k]) lab("この面 " + here[k], 135, y - 1, "#c83040", "#fff", 7); });
    txt("わなと スイッチ", 238, 31, 11, "#7a2010", "center", 130); plate(176, 57, 0.8, true); txt("扉を あける スイッチ", 190, 49, 9, "#401408", "left", 118); plate(176, 73, 0.8, false); txt("扉を 閉じる スイッチ", 190, 65, 9, "#401408", "left", 118);
    [2, 14, 12, 13, 16, 25, 30, 42].forEach(function (k, i) { var y = 80 + i * 15.8; trap(176, y + 7, 0.66, k); txt(TR[k][0], 190, y + 0.6, 8.6, "#401408", "left", 56); DK.fitx(k === 42 ? "上の 人を はこぶ" : TR[k][1], 247, y + 1.4, 7.4, "#7a5028", "left", 64); });
  }

  function pick() { var q = sel !== null ? sel : save.pick !== null ? save.pick : PP.play(DS.V) ? DS.V.lvl : null; if (q === null || !save.been[q]) return; if (save.pick === q) { save.pick = null; say("しおりを はずした"); } else { save.pick = q; say("つぎの やりなおしは " + lvName(q) + "から！", 60); } DS.buzz(15); persist(); }
  DS.dbg = function () { var V = DS.V, S = PP.lev; return { lvl: V.lvl, room: V.room, view: V.view, xy: [V.kx, V.ky], hp: [V.hp, V.hpm, V.hps], g: [V.ghp, V.ghm, V.groom], t: [V.t, V.t0], st: V.st, f: [V.f1, V.f2], lev: S && [S.lv, S.w, S.h, Object.keys(S.pos).length, S.links.length, !!(S.img && S.img.width)], been: save.been, pick: save.pick, word: PP.word(V.lvl, V.hps, V.t0) }; };
  DS.start({
    font: { rows: [], daku: "none" }, assets: {}, init: function (V) { ["lvl", "lv2", "f1", "f2", "hp", "hpm", "hps", "st", "room", "view", "kx", "ky", "groom", "gx", "gy", "ghp", "ghm", "t", "t0", "start"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); },
    update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; [drawNear, drawAll, drawWord, drawBook][tab](V); DK.tabs(TABS, tab, { bg: "#070a24", on: "#f8dc8c", on2: "#c8923a", off: "#2c3890", off2: "#161e58", inkOn: "#3a1408", inkOff: "#dfe6ff", line: "#0a0c28", z: 12 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); if (tab !== 0) pan = null; } else if (id === "gate" || id === "trap") { save[id] = !save[id]; persist(); } else if (id === "home") pan = null; else if (id.indexOf("r:") === 0) { pan = +id.slice(2); tab = 0; } else if (id.indexOf("b:") === 0) sel = +id.slice(2); else if (id === "pick") pick(); }
  });
})();
