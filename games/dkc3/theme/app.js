/* スーパードンキーコング3：コース（全体図と KONG の文字・ボーナス・DK コインの持ち主）・湖めぐり（世界ごとの手帳）・かし金庫（残り人数とベアコイン）．絵は live.js が遊んでいるゲームから組み立てる */
(function () {
  "use strict";
  var TABS = ["コース", "湖めぐり", "かし金庫"], tab = +(DS.q.get("tab") || 0), whole = DS.q.get("whole") === "1", hint = true, page = -1, msg = "", msgT = 0, cam = null, dirty = 0, imgs = {}, last = null, run = null, INK = "#10241c";
  var save = Object.assign({ names: {}, best: {}, kong: {}, bank: 0, coins: 0 }, DS.load("dkc3_ds", {}));
  function keep() { dirty = 15; }
  function say(s, t) { msg = s; msgT = t || 60; }
  function toImg(u, cb) { var i = new Image(); i.onload = function () { cb(i); }; i.src = u; }
  Object.keys(save.names).forEach(function (k) { toImg(save.names[k], function (i) { imgs[k] = i; }); });
  LV.onname = function (id, c) { imgs[id] = c; try { save.names[id] = c.toDataURL(); } catch (e) {} keep(); };
  function flag(id) { return LV.flags && id >= 0 && id < 0x50 ? LV.flags[id] : 0; }      // 2 クリア，4・8・16 ボーナス，32 DK コイン

  function update(V, first) {
    if (V.lives > 0xF000) V.lives = 0;      // ゲームオーバーでは 0 の下（$FFFF）になる
    LV.tick(V, first); if (dirty && --dirty === 0) DS.save("dkc3_ds", save); if (first) { last = null; run = null; }
    var on = LV.playing(V), id = on && LV.isMain(V.c0) ? V.c0 : -1;
    if (on) {      // ボーナスの部屋に入っても，もとのコースの続きとして数える
      if (id >= 0 && (!run || run.id !== id)) run = { id: id, t: 0, fc: V.fc };
      if (run) { var d = (V.fc - run.fc) & 0xFFFF; if (d < 600) run.t += d; run.fc = V.fc; if ((V.kong & 15) === 15 && !save.kong[run.id]) { save.kong[run.id] = 1; keep(); say("KONG が そろった！", 90); } }
      if (last) { if (V.dk === last.dk + 1) say("DK コインを 手に入れた！", 90); if (V.bonus === last.bonus + 1) say("ボーナスコインを 手に入れた！", 90); }
      if (run && id === run.id && LV.course) { var e = LV.course.objs.filter(function (o) { return o.t === "goal"; })[0], p = LV.pos(V); if (e) run.exit = Math.abs(p[0] - e.x) < 300 && Math.abs(p[1] - e.y) < 260; }
    } else if (run && LV.onmap(V)) { if (run.exit) { var s = Math.round(run.t / 6) / 10; if (!save.best[run.id] || s < save.best[run.id]) { save.best[run.id] = s; say("さいそく きろく！ " + clock(s), 120); keep(); } } run = null; }
    if (on || LV.onmap(V)) last = { dk: V.dk, bonus: V.bonus };
  }
  function clock(s) { var m = s / 60 | 0, q = (s - m * 60).toFixed(1); return m + ":" + (q < 10 ? "0" : "") + q; }

  // ---- 絵の部品 ----
  function pine(g, x, y, h, c) { g.fillStyle = c; for (var i = 0; i < 4; i++) { var w = h * (0.17 + i * 0.085), t = y - h + i * h * 0.21; g.beginPath(); g.moveTo(x, t); g.lineTo(x - w, t + h * 0.34); g.quadraticCurveTo(x, t + h * 0.27, x + w, t + h * 0.34); g.fill(); } g.fillRect(x - h * 0.03, y - h * 0.08, h * 0.06, h * 0.08); }
  function lake() {      // 森にかこまれた湖
    DK.put("lake", 0, 0, 320, 240, function (g, w, h) {
      var R = DK.rnd(33), i; g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#1d6f9c", "#12507c", "#0d3c62"]); g.fillRect(0, 0, w, h);
      for (i = 0; i < 230; i++) { var x = R() * w, y = R() * h, q = 2 + R() * 9; g.globalAlpha = 0.1 + R() * 0.28; g.strokeStyle = i % 3 ? "#58b4d8" : "#c8f0ff"; g.lineWidth = 0.5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + q / 2, y - 1.4, x + q, y); g.stroke(); } g.globalAlpha = 1;
      for (i = 0; i < 26; i++) { pine(g, R() * 9, 20 + i * 9.6, 26 + R() * 10, i & 1 ? "#0e3c28" : "#15522f"); pine(g, w - R() * 9, 20 + i * 9.6, 26 + R() * 10, i & 1 ? "#0e3c28" : "#15522f"); }
    });
  }
  function board(x, y, w, h, key) { DK.card(x, y, w, h, { kind: "paper", c: "#f2ecd8", c2: "#dfd6b8", stain: "#b8a878", edge: "rgba(60,80,40,.3)", r: 5, line: "#2f5a3a", lw: 1.8, key: key || "bd", seed: Math.round(w + h) }); }
  function plate(x, y, w, h) {      // 丸太を割った看板
    DK.put("log" + w + "x" + h, x, y, w, h, function (g) { g.save(); DK.rr(g, 0, 0, w, h, h / 2.4); g.clip(); DK.paint.wood(g, w, h, { seed: 5, n: 2, c: ["#8a5a30", "#7c4e28"], line: "#4c2a10" }); g.restore(); DK.rr(g, 0.8, 0.8, w - 1.6, h - 1.6, h / 2.4); g.strokeStyle = "#3c2210"; g.lineWidth = 1.6; g.stroke(); [6, w - 6].forEach(function (q) { g.strokeStyle = "rgba(255,220,160,.45)"; g.lineWidth = 0.6; [1.4, 3, 4.6].forEach(function (r) { g.beginPath(); g.ellipse(q, h / 2, r * 0.7, r * 1.6, 0, 0, 6.3); g.stroke(); }); }); });
  }
  function letter(c, x, y, z, on) { var g = DS.g; g.save(); g.translate(x, y); DK.rr(g, -z / 2, -z / 2, z, z, z * 0.16); g.fillStyle = "#3c1c00"; g.fill(); DK.rr(g, -z / 2 + z * 0.08, -z / 2 + z * 0.08, z * 0.84, z * 0.84, z * 0.12); g.fillStyle = on ? DK.grad(g, 0, -z / 2, 0, z / 2, ["#fff090", "#f0b018", "#a86008"]) : "#5c4830"; g.fill(); g.fillStyle = on ? "#402000" : "#34281a"; g.font = "900 " + z * 0.72 + "px 'Arial Black','Helvetica Neue',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(c, 0, z * 0.05); g.restore(); g.textAlign = "left"; }
  function banana(x, y, s) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#3c2400"; g.beginPath(); g.moveTo(-5, -4.6); g.quadraticCurveTo(-4, 5, 6, 3.4); g.quadraticCurveTo(7, 1.6, 5, 1); g.quadraticCurveTo(-1, 1, -2.4, -5); g.closePath(); g.fill(); g.fillStyle = "#ffd820"; g.beginPath(); g.moveTo(-4, -3.6); g.quadraticCurveTo(-3, 3.8, 5, 2.6); g.quadraticCurveTo(-1.6, 1.8, -3, -4); g.closePath(); g.fill(); g.restore(); }
  function balloon(x, y, s, c) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = "#fff"; g.lineWidth = 0.7; g.beginPath(); g.moveTo(0, 5); g.quadraticCurveTo(2, 8, 0, 11); g.stroke(); g.fillStyle = INK; g.beginPath(); g.ellipse(0, 0, 5.4, 6.4, 0, 0, 6.3); g.fill(); g.fillStyle = c || "#e82018"; g.beginPath(); g.ellipse(0, 0, 4.4, 5.4, 0, 0, 6.3); g.fill(); g.fillStyle = "rgba(255,255,255,.7)"; g.beginPath(); g.ellipse(-1.6, -2.2, 1.1, 1.7, 0.5, 0, 6.3); g.fill(); g.restore(); }
  var BAL = { 1: "#e82018", 2: "#28a838", 3: "#3078f0" };
  function barrel(x, y, s, t) {      // DK タル，星のタル，動物に変身するタル
    var g = DS.g, c = t === "animal" ? "#4c9848" : "#b46c2c"; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = INK; DK.rr(g, -5.6, -6.6, 11.2, 13.2, 3); g.fill(); g.fillStyle = c; DK.rr(g, -4.8, -5.8, 9.6, 11.6, 2.4); g.fill(); g.fillStyle = "#6c6c70"; g.fillRect(-5, -4, 10, 1.4); g.fillRect(-5, 2.8, 10, 1.4);
    if (t === "star") DK.star(0, 0, 3.4, "#fff"); else if (t === "animal") { g.fillStyle = "#fff8e0"; g.beginPath(); g.ellipse(0, 1.1, 2, 1.6, 0, 0, 6.3); g.fill(); [[-2.4, -0.6], [-0.9, -1.9], [0.9, -1.9], [2.4, -0.6]].forEach(function (q) { g.beginPath(); g.arc(q[0], q[1], 0.85, 0, 6.3); g.fill(); }); } else { g.fillStyle = "#e82018"; g.font = "900 5.4px 'Arial Black',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("DK", 0, 0.2); g.textAlign = "left"; } g.restore();
  }
  function trim(im) { var c = DK.mk(im.width, 16), g = c.getContext("2d"); g.drawImage(im, 0, 0); var d = g.getImageData && g.getImageData(0, 0, im.width, 16), x0 = im.width, x1 = 0, i; if (!d || !d.data) return [0, im.width]; for (i = 0; i < im.width * 16; i++) if (d.data[i * 4 + 3]) { var x = i % im.width; x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); } return x1 > x0 ? [x0, x1] : [0, im.width]; }
  var COIN = { coin: ["#f4f8fc", "#9cacbc", "#3c4c5c", 6], bonus: ["#ffe070", "#d08818", "#6c3800", 6], dk: ["#fff0a0", "#d89010", "#6c3c00", 7.2] };
  function coin(x, y, s, t, off) {      // ベアコイン，ボーナスコイン，DK コイン
    var g = DS.g, c = COIN[t], z = c[3]; g.save(); g.translate(x, y); g.scale(s, s); if (off) { g.globalAlpha = 0.75; g.strokeStyle = "#a89c78"; g.lineWidth = 1; g.setLineDash([2, 1.6]); g.beginPath(); g.arc(0, 0, z - 0.8, 0, 6.3); g.stroke(); g.setLineDash([]); g.restore(); return; }
    g.fillStyle = INK; g.beginPath(); g.arc(0, 0, z, 0, 6.3); g.fill(); g.fillStyle = DK.grad(g, 0, -z, 0, z, [c[0], c[1]]); g.beginPath(); g.arc(0, 0, z - 1, 0, 6.3); g.fill(); g.strokeStyle = c[2]; g.lineWidth = 0.7; g.beginPath(); g.arc(0, 0, z - 2.1, 0, 6.3); g.stroke(); g.fillStyle = c[2];
    if (t === "coin") { [[-1.7, -1.9, 1], [1.7, -1.9, 1], [0, 0.3, 2.3]].forEach(function (q) { g.beginPath(); g.arc(q[0], q[1], q[2], 0, 6.3); g.fill(); }); g.fillStyle = "#e8eef4"; g.beginPath(); g.ellipse(0, 1.2, 1, 0.8, 0, 0, 6.3); g.fill(); } else { g.font = "900 " + (t === "dk" ? 6 : 7.4) + "px 'Arial Black',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t === "dk" ? "DK" : "B", 0, 0.5); } g.restore(); g.textAlign = "left";
  }
  function bird(x, y, s) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = INK; g.beginPath(); g.ellipse(0, 1, 6, 4.8, 0, 0, 6.3); g.arc(3.6, -3, 3.4, 0, 6.3); g.fill(); g.fillStyle = "#ffd820"; g.beginPath(); g.ellipse(0, 1, 5, 3.8, 0, 0, 6.3); g.fill(); g.beginPath(); g.arc(3.6, -3, 2.5, 0, 6.3); g.fill(); g.fillStyle = "#e88c10"; g.beginPath(); g.moveTo(5.8, -3.6); g.lineTo(8.6, -2.4); g.lineTo(5.8, -1.6); g.fill(); g.beginPath(); g.ellipse(-1.4, 0.8, 2.8, 1.8, 0.4, 0, 6.3); g.fill(); g.fillStyle = "#000"; g.fillRect(3.8, -4, 1, 1.2); g.restore(); }
  function secret(x, y, s, t, n) { var g = DS.g, q = DK.pulse(20); g.save(); g.translate(x, y); g.scale(s, s); g.globalAlpha = 0.55 + q * 0.45; g.fillStyle = INK; DK.rr(g, -7, -7.4, 14, 14.8, 4); g.fill(); g.globalAlpha = 1; g.fillStyle = t === "warp" ? "#7c50c8" : "#d06c20"; DK.rr(g, -5.9, -6.3, 11.8, 12.6, 3); g.fill(); g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(-5.9, -4.6, 11.8, 1.2); g.fillRect(-5.9, 3.6, 11.8, 1.2); g.fillStyle = "#fff"; g.font = "900 " + (t === "warp" ? 8.4 : 7) + "px 'Arial Black',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t === "warp" ? "W" : "B" + n, 0, 0.4); g.restore(); g.textAlign = "left"; }
  function koin(x, y, s) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = INK; g.beginPath(); g.arc(-4.6, -3, 5.2, 0, 6.3); g.fill(); g.fillStyle = "#58a838"; g.beginPath(); g.arc(-4.6, -3, 4.2, 0, 6.3); g.fill(); g.fillStyle = "#b0b8c4"; g.beginPath(); g.arc(-4.6, -4.4, 4.2, 3.14, 6.28); g.fill(); g.fillStyle = "#fff"; g.fillRect(-6.4, -3.6, 1.6, 1.6); g.restore(); coin(x + 2 * s, y + 1.6 * s, s * 0.95, "dk"); }
  function pole(x, y, s) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = INK; g.fillRect(-1.6, -15, 3.2, 17); g.fillStyle = "#e8e0c8"; g.fillRect(-0.7, -14.2, 1.4, 15.6); g.fillStyle = INK; g.beginPath(); g.moveTo(0.6, -15); g.lineTo(12.4, -10); g.lineTo(0.6, -5); g.fill(); g.fillStyle = "#30b8a0"; g.beginPath(); g.moveTo(1, -13.4); g.lineTo(9.6, -10); g.lineTo(1, -6.6); g.fill(); g.restore(); }
  function icon(o, x, y, s) { var t = o.t; if (t === "letter") letter(o.n, x, y, 13 * s, true); else if (t === "bonus" || t === "warp") secret(x, y, s, t, o.n); else if (t === "coin") coin(x, y, s * 0.95, "coin"); else if (t === "bunch") { banana(x - 1.5 * s, y, s * 0.8); banana(x + 1.5 * s, y + 0.8 * s, s * 0.8); } else if (t === "balloon") balloon(x, y, s * 0.85, BAL[o.n]); else if (t === "dk" || t === "star" || t === "animal") barrel(x, y, s * 0.9, t); else if (t === "koin") koin(x, y, s); else if (t === "goal") pole(x, y, s); }
  function me(V, x, y, s) { var g = DS.g, q = DK.pulse(14), c = V.lead === 0x8EC ? "#38a0e8" : "#f060a0"; g.strokeStyle = "#fff"; g.lineWidth = 2.6; g.beginPath(); g.arc(x, y, 5 * s + q * 2.4, 0, 6.3); g.stroke(); g.strokeStyle = c; g.lineWidth = 1.4; g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x, y - 6 * s); g.lineTo(x - 4 * s, y - 13 * s); g.lineTo(x + 4 * s, y - 13 * s); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(x, y - 7.4 * s); g.lineTo(x - 2.6 * s, y - 12 * s); g.lineTo(x + 2.6 * s, y - 12 * s); g.fill(); }
  function title(id, x, y, max, sub) { var im = imgs[id], g = DS.g; if (im && im.width) { g.save(); g.imageSmoothingEnabled = true; var a = im.box || (im.box = trim(im)), w = a[1] - a[0], s = Math.min(1.1, max / Math.max(1, w)); if (sub) { DK.rr(g, x - 3, y - 1, w * s + 6, 17, 4); g.fillStyle = "rgba(20,50,34,.86)"; g.fill(); } g.drawImage(im, a[0], 0, w, 16, x, y + (16 - 16 * s) / 2, w * s, 16 * s); g.restore(); return; } DK.fitx(sub ? "コース " + (((LV.worlds || []).filter(function (w) { return w.indexOf(id) >= 0; })[0] || []).indexOf(id) + 1) : LV.isMain(id) ? "ぼうけん中の コース" : id >= 0x50 ? "ボーナスの 部屋" : id > 0 ? "ボスの 部屋" : "北の島を ぼうけん中", x, y + 2.5, sub ? 9.5 : 11, sub ? "#8a8468" : "#fff0c8", "left", max, !sub); }
  function shown(o) { return !o.gone && !(o.t === "letter" && DS.V.kong & { K: 1, O: 2, N: 4, G: 8 }[o.n]) && (hint || o.t !== "bonus" && o.t !== "warp" && o.t !== "koin"); }

  // ---- 1．コース ----
  function hud(V) {
    var id = LV.playing(V) || LV.boss(V) ? V.c0 : LV.under(V); plate(2, 2, 316, 22); title(id, 16, 5, 106); ["K", "O", "N", "G"].forEach(function (c, i) { letter(c, 134 + i * 15.6, 13, 14, !!(V.kong >> i & 1)); }); banana(203, 13, 1.1); DK.fitx("×" + ((V.ban >> 4) * 10 + (V.ban & 15)), 210, 7.4, 11, "#fff", "left", 24, true); balloon(241, 11, 0.9); DK.fitx("×" + V.lives, 248, 7.4, 11, "#fff", "left", 20, true); coin(277, 13, 1.05, "coin"); DK.fitx("×" + V.coin, 285, 7.4, 11, "#fff", "left", 24, true);
  }
  function marks(V, C, x, y, w, h, s, ox, oy, z, sm) {
    var g = DS.g, p = LV.pos(V); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); C.objs.forEach(function (o) { if (!shown(o) || sm && (o.t === "bunch" || o.t === "dk")) return; var X = x + (o.x - ox) * s, Y = y + (o.y - oy) * s; if (X < x - 9 || X > x + w + 9 || Y < y - 60 * s - 9 || Y > y + h + 60 * s) return; icon(o, Math.min(X, x + w - 5 * z), Math.max(y + 8 * z, Math.min(y + h - 7 * z, Y)), z); }); var X = x + (p[0] - ox) * s, Y = y + (p[1] - oy) * s; if (X > x - 5 && X < x + w + 5 && Y > y - 30 && Y < y + h + 30) me(V, X, Math.max(y + 14 * z, Math.min(y + h - 5, Y - 6 * s)), z); g.restore();
  }
  function near(V, C, X, Y, W, H, s) {
    var p = LV.pos(V), vw = W / s, vh = H / s, tx = C.w < vw ? (C.w - vw) / 2 : Math.max(0, Math.min(C.w - vw, p[0] - vw * (C.w > C.h ? 0.38 : 0.5))), ty = C.h < vh ? (C.h - vh) / 2 : Math.max(0, Math.min(C.h - vh, p[1] - vh * 0.55)); if (!cam || cam.c !== C || Math.abs(cam.x - tx) > 700 || Math.abs(cam.y - ty) > 700) cam = { c: C, x: tx, y: ty }; cam.x += (tx - cam.x) * 0.35; cam.y += (ty - cam.y) * 0.3; var ox = Math.round(cam.x * s * 3) / 3 / s, oy = Math.round(cam.y * s * 3) / 3 / s; DS.rect(X - 1.5, Y - 1.5, W + 3, H + 3, "#e8d8a0"); LV.draw(X, Y, W, H, s, ox, oy, true); marks(V, C, X, Y, W, H, s, ox, oy, 1); return [ox, oy, vw, vh];
  }
  function btns(y) { DK.btn("whole", 262, y, 52, 16, whole ? "ちかく" : "ぜんたい", false, { c: "#2f7a4c", c2: "#174a2c", ink: "#fff", z: 10 }); DK.btn("hint", 6, y, 80, 16, hint ? "かくし場所：出す" : "かくし場所：出さない", hint, { c: "#6c5030", c2: "#402c14", ink: "#f0e0c0", on: "#f0b838", on2: "#b87810", inkOn: "#3c1c00", z: 9.5 }); }
  function marked(id, x, y, s) {      // そのコースで手に入れた物（ゲームの記録）
    var f = flag(id), n = LV.objects(id).filter(function (o) { return o.t === "bonus"; }).reduce(function (a, o) { return Math.max(a, o.n); }, 0), k = LV.objects(id).some(function (o) { return o.t === "koin"; }), i; for (i = 0; i < n; i++) coin(x + i * 14 * s, y, s, "bonus", !(f >> (2 + i) & 1)); if (k) coin(x + (n * 14 + 2) * s, y, s, "dk", !(f & 32)); return n * 14 * s + (k ? 16 * s : 0);
  }
  function waiting(V) {
    var id = LV.under(V), play = LV.playing(V), room = (play || LV.boss(V)) && !LV.isMain(V.c0); if (room && V.c0 >= 0x50 && LV.isMain(V.par)) id = V.par; board(24, 52, 272, id >= 0 ? 130 : 92, "wt"); if (room && id < 0) { DK.fitx("この部屋の 地図は ありません", 160, 88, 13, "#24503a", "center", 240, true); return; } if (play && !room) { DK.fitx("地図を 書きうつしています…", 160, 88, 13, "#24503a", "center", 240, true); return; } if (id < 0) { DK.fitx("コースに 入ると 地図が ひらきます", 160, 88, 13, "#24503a", "center", 240, true); return; }
    title(id, 40, 60, 236, true); DK.fitx("ここで 見つけた物", 40, 84, 10.5, "#5c5434", "left", 100); marked(id, 158, 90, 1.15); if (save.best[id]) DK.fitx("さいそく " + clock(save.best[id]), 280, 84, 10.5, "#a04818", "right", 70, true);
    DS.rect(40, 103, 240, 0.8, "#b8ac84"); if (!hint) { DK.fitx("かくし場所：出さない", 160, 128, 11, "#8a8468", "center", 240); return; }
    DK.fitx("このコースに ある物", 40, 109, 10.5, "#5c5434", "left", 110); var cnt = {}; LV.objects(id).forEach(function (o) { var k = o.t; if ("bonus warp koin coin balloon animal star".indexOf(k) >= 0) cnt[k] = cnt[k] || { o: o, n: 0 }, cnt[k].n++; }); ["bonus", "koin", "warp", "animal", "star", "balloon", "coin"].filter(function (k) { return cnt[k]; }).forEach(function (k, i, a) { var x = 160 + (i - (a.length - 1) / 2) * 36; icon({ t: k, n: k === "bonus" ? "" : 1 }, x - 8, 142, 1.3); DK.fitx("×" + cnt[k].n, x + 4, 146, 11, "#24503a", "left", 18, true); });
    DK.btn("hint", 206, 164, 80, 14, "かくし場所：出す", true, { on: "#f0b838", on2: "#b87810", inkOn: "#3c1c00", z: 9 });
  }
  function drawCourse(V) {
    lake(); hud(V); var C = LV.course; if (!C) { waiting(V); if (!hint && LV.under(V) >= 0) DK.btn("hint", 206, 164, 80, 14, "かくし場所：出さない", false, { c: "#6c5030", c2: "#402c14", ink: "#f0e0c0", z: 9 }); if (msgT > 0) banner(); return; }
    if (whole) { fold(V, C, 5, 28, 310, 162); btns(193); }
    else if (C.w > C.h * 1.6) {
      var v = near(V, C, 3, 27, 314, 152, C.rows > 16 ? 0.24 : 0.297), ss = Math.min(306 / C.w, 26 / C.h), sw = C.w * ss, sx = 160 - sw / 2, sy = 183, sh = 28, my = sy + (sh - C.h * ss) / 2; DS.rect(2, sy - 0.5, 316, sh, "rgba(8,24,30,.85)"); LV.draw(sx, my, sw, C.h * ss, ss, 0, 0); var g = DS.g; g.strokeStyle = "#ffe060"; g.lineWidth = 1.1; g.strokeRect(sx + Math.max(0, v[0]) * ss, my - 2, Math.min(C.w, v[2]) * ss, C.h * ss + 4); C.objs.forEach(function (o) { if (shown(o) && "letter bonus warp koin star goal".indexOf(o.t) >= 0) icon(o, sx + o.x * ss, sy + 14, 0.62); }); me(V, sx + LV.pos(V)[0] * ss, sy + 15, 0.6); btns(160);
    } else { near(V, C, 5, 28, 190, 162, 0.42); board(200, 27, 116, 164, "rt"); fold(V, C, 204, 31, 108, 156); btns(193); }
    if (msgT > 0) banner();
  }
  function fold(V, C, X, Y, W, H) {
    var r, best = null, i; if (C.h > C.w * 1.2) { for (r = 1; r <= 9; r++) { var ps = Math.ceil(C.h / r / 32) * 32, sv = Math.min((W - 4 * (r - 1)) / r / C.w, H / ps); if (!best || sv > best.s) best = { r: r, s: sv, per: ps }; } var tw = best.r * C.w * best.s + 4 * (best.r - 1); for (i = 0; i < best.r; i++) if (i * best.per < C.h) strip(V, C, X + (W - tw) / 2 + i * (C.w * best.s + 4), Y + (H - best.per * best.s) / 2, C.w * best.s, Math.min(best.per, C.h - i * best.per) * best.s, best.s, 0, i * best.per); return; }
    for (r = 1; r <= 9; r++) { var per = Math.ceil(C.w / r / 32) * 32, s = Math.min(W / per, (H - 4 * (r - 1)) / r / C.h); if (!best || s > best.s + 0.0003) best = { r: r, s: s, per: per }; }
    var rh = C.h * best.s, gap = (H - best.r * rh) / (best.r + 1); for (i = 0; i < best.r; i++) if (i * best.per < C.w) strip(V, C, X + (W - best.per * best.s) / 2, Y + gap + i * (rh + gap), Math.min(best.per, C.w - i * best.per) * best.s, rh, best.s, i * best.per, 0);
  }
  function strip(V, C, x, y, w, h, s, ox, oy) { DS.rect(x - 1.3, y - 1.3, w + 2.6, h + 2.6, "#e8d8a0"); LV.draw(x, y, w, h, s, ox, oy); marks(V, C, x, y, w, h, s, ox, oy, 0.7, true); }
  function banner(y) { y = y || 88; var g = DS.g; DK.rr(g, 40, y, 240, 28, 8); g.fillStyle = INK; g.fill(); DK.rr(g, 42, y + 2, 236, 24, 6); g.fillStyle = "#ffd830"; g.fill(); DK.fitx(msg, 160, y + 6.5, 14, "#a01800", "center", 224, true); }

  // ---- 2．湖めぐり（世界ごとの手帳） ----
  function drawRecord(V) {
    lake(); var g = DS.g, W = LV.worlds, i, sum = [0, 0, 0, 0]; if (page < 0) page = V.world > 0 && V.world < 9 ? V.world - 1 : 0; if (W && LV.flags) W.forEach(function (w) { w.forEach(function (id) { if (flag(id) & 2) sum[0]++; }); });
    plate(3, 3, 314, 26); DK.fitx("クリア " + sum[0] + " / 40", 18, 9.5, 12, "#fff0c0", "left", 86, true); [["bonus", V.bonus], ["dk", V.dk]].forEach(function (q, k) { coin(128 + k * 54, 16, 1.1, q[0]); DK.fitx("×" + q[1], 138 + k * 54, 9.5, 12, "#fff", "left", 32, true); }); bird(238, 16, 1.05); DK.fitx("×" + V.bird, 250, 9.5, 12, "#fff", "left", 40, true);
    for (i = 0; i < 8; i++) { var x = 5 + i * 39, on = i === page; DK.rr(g, x, 32, 37, 20, 4); g.fillStyle = on ? "#f2ecd8" : "#235c40"; g.fill(); if (on) DS.rect(x, 44, 37, 10, "#f2ecd8"); g.strokeStyle = INK; g.lineWidth = 1; DK.fitx("世界 " + (i + 1), x + 18.5, 36.5, 10, on ? "#24503a" : "#d8ecd8", "center", 33, on); if (V.world === i + 1) { g.fillStyle = "#f07020"; g.beginPath(); g.arc(x + 33, 35.5, 2.4, 0, 6.3); g.fill(); } DS.hit("w" + i, x, 30, 39, 24); }
    board(3, 51, 314, 160, "rb"); if (!W || !LV.flags) { DK.wrap("ゲームを はじめると，セーブの中身から\n手帳を 書きうつします．", 40, 110, 250, 13, "#24503a", 20); return; }
    W[page].forEach(function (id, r) { var y = 57 + r * 30, f = flag(id), now = LV.playing(V) ? V.par === id : LV.under(V) === id; DK.rr(g, 9, y, 302, 27, 5); g.fillStyle = now ? "rgba(240,150,40,.36)" : "rgba(60,110,70,.14)"; g.fill(); if (f & 2) DK.star(21, y + 13.5, 7.5, "#e08c10"); else { g.strokeStyle = "#a89c78"; g.lineWidth = 1; g.beginPath(); g.arc(21, y + 13.5, 5.4, 0, 6.3); g.stroke(); } title(id, 36, y + 5.5, 138, true); if (save.kong[id]) ["K", "O", "N", "G"].forEach(function (c, i) { letter(c, 182 + (i & 1) * 9.6, y + 9 + (i >> 1) * 9.6, 9, true); }); marked(id, 211, y + 13.5, 0.95); if (save.best[id]) DK.fitx(clock(save.best[id]), 307, y + 8, 11, "#a04818", "right", 40, true); });
  }

  // ---- 3．かし金庫 ----
  function safe(x, y, w, h) {
    DK.put("safe" + w, x, y, w, h, function (g) { DK.rr(g, 0, 0, w, h, 6); g.fillStyle = "#0c1c14"; g.fill(); DK.rr(g, 2, 2, w - 4, h - 4, 5); g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#3f8c60", "#1c4c34"]); g.fill(); DK.rr(g, 7, 7, w - 14, h - 14, 3); g.strokeStyle = "rgba(0,0,0,.4)"; g.lineWidth = 1.6; g.stroke(); g.strokeStyle = "rgba(255,255,255,.25)"; g.lineWidth = 0.6; g.stroke(); [[5, 5], [w - 5, 5], [5, h - 5], [w - 5, h - 5]].forEach(function (p) { g.fillStyle = "#c8b060"; g.beginPath(); g.arc(p[0], p[1], 1.6, 0, 6.3); g.fill(); }); var X = w - 26, Y = h / 2; g.fillStyle = "#0c1c14"; g.beginPath(); g.arc(X, Y, 14, 0, 6.3); g.fill(); g.fillStyle = "#d8c078"; g.beginPath(); g.arc(X, Y, 12.4, 0, 6.3); g.fill(); g.strokeStyle = "#5c4a18"; g.lineWidth = 0.8; for (var i = 0; i < 16; i++) { g.beginPath(); g.moveTo(X + Math.cos(i * 0.393) * 9.6, Y + Math.sin(i * 0.393) * 9.6); g.lineTo(X + Math.cos(i * 0.393) * 11.6, Y + Math.sin(i * 0.393) * 11.6); g.stroke(); } g.fillStyle = "#6c5820"; g.beginPath(); g.arc(X, Y, 5, 0, 6.3); g.fill(); });
  }
  function drawBank(V) {
    lake(); var g = DS.g, on = LV.playing(V) || LV.onmap(V), i; plate(3, 3, 314, 22); DK.fitx("のこりの数と ベアコインを 預けておけます", 160, 7.5, 11.5, "#fff0c8", "center", 280, true);
    [["life", save.bank, V.lives, 82], ["coin", save.coins, V.coin, 238]].forEach(function (q, k) {
      var cx = q[3], n = q[1]; board(cx - 76, 30, 152, 181, "bk"); for (i = 0; i < Math.min(18, n); i++) { var x = cx - 46 + (i % 6) * 18.4, y = 82 - (i / 6 | 0) * 16 + Math.sin(DS.tick / 9 + i) * 0.7; if (k) coin(x, y + 4, 1.2, "coin"); else balloon(x, y, 1.1, BAL[i % 3 + 1]); } safe(cx - 60, 95, 120, 56); DK.txt(String(n), cx - 18, 107, 28, "#fff4c0", "center", "#0c2c1c", 4);
      DK.fitx(k ? "いまの ベアコイン" : "いまの のこり", cx - 62, 157, 10.5, "#24503a", "left", 90, true); DK.fitx(on ? String(q[2]) : "—", cx + 60, 153, 17, "#7c3408", "right", 40, true); var lo = k ? 0 : 1;
      DK.btn("put" + k, cx - 68, 176, 66, 28, "預ける", on && q[2] > lo, { c: "#a8a890", c2: "#787860", ink: "#ece8d8", on: "#50a0e0", on2: "#185898", inkOn: "#fff", z: 13 }); DK.btn("take" + k, cx + 2, 176, 66, 28, "とり出す", on && n > 0, { c: "#a8a890", c2: "#787860", ink: "#ece8d8", on: "#f08040", on2: "#b83c10", inkOn: "#fff", z: 13 });
    }); if (msgT > 0) banner(28);
  }
  function bank(V, k, put) {
    if (!(LV.playing(V) || LV.onmap(V)) || !V.lives || V.lives > 99) { say("コースか 世界の地図で さわってね"); return; } var now = k ? V.coin : V.lives, n = k ? save.coins : save.bank; if (put && now < (k ? 1 : 2)) { say(k ? "ベアコインを もっていないよ" : "さいごの 1つは 預けられないよ"); return; } if (!put && !n) { say("金庫は からっぽだよ"); return; } if (!put && now >= 99) { say("もう いっぱい！"); return; }
    var v = now + (put ? -1 : 1); if (k) { DS.write(0x7E05CF, v); V.coin = v; save.coins += put ? 1 : -1; } else { DS.write(0x7E05DB, v); V.lives = v; save.bank += put ? 1 : -1; } DS.save("dkc3_ds", save); DS.buzz(20); say(k ? (put ? "ベアコインを 預けた！" : "ベアコインを とり出した！") : (put ? "のこりを 1つ 預けた！" : "のこりを 1つ とり出した！"), 30);
  }

  DS.dbg = function () { var C = LV.course; return { tab: tab, names: Object.keys(imgs), under: LV.under(DS.V), worlds: LV.worlds, course: C && { id: C.id, w: C.w, h: C.h, ready: C.ready, lum: C.lum, objs: C.objs.length, gone: C.objs.filter(function (o) { return o.gone; }).map(function (o) { return o.t + o.x; }) }, run: run, save: { best: save.best, kong: save.kong, bank: save.bank, coins: save.coins }, pos: LV.pos(DS.V) }; };
  DS.start({
    font: { rows: [], daku: "none" }, assets: {},
    init: function (V) { "c0 fc ty lead world node par tb k0 x1 y1 x2 y2 cx cy coin bonus bird dk lives ban kong".split(" ").forEach(function (k) { if (!(k in V)) V[k] = 0; }); },
    update: update, closed: function () { DS.save("dkc3_ds", save); },
    draw: function (g, V) { if (msgT > 0) msgT--; LV.step(); [drawCourse, drawRecord, drawBank][tab](V); DK.tabs(TABS, tab, { bg: "#0a1c18", on: "#f2ecd8", on2: "#d8cc9c", off: "#2f7a4c", off2: "#174a2c", inkOn: "#24503a", inkOff: "#ecfae8", line: INK, z: 13 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); if (tab === 1) page = -1; } else if (id === "whole") whole = !whole; else if (id === "hint") hint = !hint; else if (id[0] === "w") page = +id[1]; else if (id.indexOf("put") === 0) bank(DS.V, +id[3], true); else if (id.indexOf("take") === 0) bank(DS.V, +id[4], false); }
  });
})();
