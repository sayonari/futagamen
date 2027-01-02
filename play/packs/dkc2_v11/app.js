/* スーパードンキーコング2：コース（全体図と KONG の文字・DK コイン・ボーナスの入口）・きろく（コースごと）・たからばこ（残り人数とバナナコインを預ける箱）．絵は live.js が遊んでいるゲームから組み立てる */
(function () {
  "use strict";
  var TABS = ["コース", "きろく", "たからばこ"], tab = +(DS.q.get("tab") || 0), whole = DS.q.get("whole") === "1", hint = true, page = 0, msg = "", msgT = 0, cam = null, dirty = 0, imgs = {}, last = null, run = null, fly = null, INK = "#24120a";
  var save = Object.assign({ names: {}, best: {}, kong: {}, dk: {}, krem: {}, clear: {}, bank: 0, coins: 0, last: -1, seen: [] }, DS.load("dkc2_ds", {}));
  function keep() { dirty = 15; }
  function say(s, t) { msg = s; msgT = t || 60; }
  function toImg(u, cb) { var i = new Image(); i.onload = function () { cb(i); }; i.src = u; }
  Object.keys(save.names).forEach(function (k) { toImg(save.names[k], function (i) { imgs[k] = i; }); });
  LV.onname = function (id, c) { imgs[id] = c; try { save.names[id] = c.toDataURL(); } catch (e) {} if (save.seen.indexOf(id) < 0) save.seen.push(id); keep(); };
  

  function update(V, first) {
    if (V.lives > 0xF000) V.lives = 0;      // ゲームオーバーでは 0 の下（$FFFF）になる
    LV.tick(V, first); if (dirty && --dirty === 0) DS.save("dkc2_ds", save); if (first) { last = null; run = null; }
    var on = LV.playing(V), id = on && LV.isMain(V.lv) ? V.lv : -1; if (id >= 0) save.last = id;
    if (on) {      // ボーナスの部屋に入っても，もとのコースの続きとして数える
      if (id >= 0 && (!run || run.id !== id)) run = { id: id, t: 0, fc: V.fc };
      if (run) { var d = (V.fc - run.fc) & 0xFFFF; if (d < 600) run.t += d; run.fc = V.fc;
        if (last && V.dk === last.dk + 1) { save.dk[run.id] = 1; keep(); say("DK コインを 見つけた！", 90); } if (last && V.krem === last.krem + 1) { save.krem[run.id] = (save.krem[run.id] || 0) + 1; keep(); say("クレムコインを 手に入れた！", 90); }
        if ((V.kong & 15) === 15 && !save.kong[run.id]) { save.kong[run.id] = 1; keep(); say("KONG が そろった！", 90); } }
      if (run && id === run.id && LV.course) { var e = LV.course.objs.filter(function (o) { return o.t === "goal"; })[0], p = LV.pos(V); if (e) run.exit = Math.abs(p[0] - e.x) < 260 && Math.abs(p[1] - e.y) < 260; }
    } else if (run && LV.onmap(V)) { if (run.exit) { var s = Math.round(run.t / 6) / 10; save.clear[run.id] = 1; if (!save.best[run.id] || s < save.best[run.id]) { save.best[run.id] = s; say("さいそく きろく！ " + clock(s), 120); } keep(); } run = null; }
    last = { dk: V.dk, krem: V.krem };
  }
  function clock(s) { var m = s / 60 | 0, q = (s - m * 60).toFixed(1); return m + ":" + (q < 10 ? "0" : "") + q; }

  // ---- 絵の部品 ----
  function sea() {      // 船の甲板に広げた海図
    DK.put("sea", 0, 0, 320, 240, function (g, w, h) {
      DK.paint.wood(g, w, h, { seed: 8, n: 9, c: ["#4a3020", "#3e2618", "#553826"], line: "#1c0e06" }); var i; for (i = 0; i < 9; i++) [8, 312].forEach(function (x) { g.fillStyle = "#1c1008"; g.beginPath(); g.arc(x, i * 26.6 + 13, 2, 0, 6.3); g.fill(); g.fillStyle = "#b89868"; g.fillRect(x - 0.9, i * 26.6 + 12, 1.1, 0.8); });
      g.strokeStyle = "#c8a878"; g.lineWidth = 3; g.globalAlpha = 0.5; g.beginPath(); g.moveTo(-5, 226); g.bezierCurveTo(90, 206, 220, 246, 330, 220); g.stroke(); g.strokeStyle = "#5c4020"; g.lineWidth = 1; g.setLineDash([2, 3]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    });
  }
  function board(x, y, w, h, key) { DK.card(x, y, w, h, { kind: "paper", c: "#ecd8a4", c2: "#d8b870", stain: "#9c6c2c", r: 4, line: "#4c2c10", lw: 1.6, key: key || "bd", seed: Math.round(w + h) }); }
  function plate(x, y, w, h) { DK.card(x, y, w, h, { c: "#24405c", c2: "#102438", r: 5, line: "#d8b050", lw: 1.4, key: "pl" }); }
  function letter(c, x, y, z, on) { var g = DS.g; g.save(); g.translate(x, y); DK.rr(g, -z / 2, -z / 2, z, z, z * 0.16); g.fillStyle = "#3c1c00"; g.fill(); DK.rr(g, -z / 2 + z * 0.08, -z / 2 + z * 0.08, z * 0.84, z * 0.84, z * 0.12); g.fillStyle = on ? DK.grad(g, 0, -z / 2, 0, z / 2, ["#fff090", "#f0b018", "#a86008"]) : "#6c5438"; g.fill(); g.fillStyle = on ? "#402000" : "#3c2c18"; g.font = "900 " + z * 0.72 + "px 'Arial Black','Helvetica Neue',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(c, 0, z * 0.05); g.restore(); g.textAlign = "left"; }
  function banana(x, y, s) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#3c2400"; g.beginPath(); g.moveTo(-5, -4.6); g.quadraticCurveTo(-4, 5, 6, 3.4); g.quadraticCurveTo(7, 1.6, 5, 1); g.quadraticCurveTo(-1, 1, -2.4, -5); g.closePath(); g.fill(); g.fillStyle = "#ffd820"; g.beginPath(); g.moveTo(-4, -3.6); g.quadraticCurveTo(-3, 3.8, 5, 2.6); g.quadraticCurveTo(-1.6, 1.8, -3, -4); g.closePath(); g.fill(); g.restore(); }
  function balloon(x, y, s, c) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = "#fff"; g.lineWidth = 0.7; g.beginPath(); g.moveTo(0, 5); g.quadraticCurveTo(2, 8, 0, 11); g.stroke(); g.fillStyle = INK; g.beginPath(); g.ellipse(0, 0, 5.4, 6.4, 0, 0, 6.3); g.fill(); g.fillStyle = c || "#e82018"; g.beginPath(); g.ellipse(0, 0, 4.4, 5.4, 0, 0, 6.3); g.fill(); g.fillStyle = "rgba(255,255,255,.7)"; g.beginPath(); g.ellipse(-1.6, -2.2, 1.1, 1.7, 0.5, 0, 6.3); g.fill(); g.restore(); }
  function barrel(x, y, s, t) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = INK; DK.rr(g, -5.6, -6.6, 11.2, 13.2, 3); g.fill(); g.fillStyle = "#b46c2c"; DK.rr(g, -4.8, -5.8, 9.6, 11.6, 2.4); g.fill(); g.fillStyle = "#6c6c70"; g.fillRect(-5, -4, 10, 1.4); g.fillRect(-5, 2.8, 10, 1.4); if (t === "star") DK.star(x * 0, 0, 3.4, "#fff"); else if (t === "dk") { g.fillStyle = "#e82018"; g.font = "900 5.4px 'Arial Black',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("DK", 0, 0.2); g.textAlign = "left"; } g.restore(); }
  function crate(x, y, s) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = INK; g.fillRect(-6, -6, 12, 12); g.fillStyle = "#d0a050"; g.fillRect(-5, -5, 10, 10); g.strokeStyle = "#7c4c18"; g.lineWidth = 1.2; g.strokeRect(-4, -4, 8, 8); g.beginPath(); g.moveTo(-4, 4); g.lineTo(4, -4); g.stroke(); g.restore(); }
  function trim(im) { var c = DK.mk(im.width, 16), g = c.getContext("2d"); g.drawImage(im, 0, 0); var d = g.getImageData && g.getImageData(0, 0, im.width, 16), x0 = im.width, x1 = 0, i; if (!d || !d.data) return [0, im.width]; for (i = 0; i < im.width * 16; i++) if (d.data[i * 4 + 3]) { var x = i % im.width; x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); } return x1 > x0 ? [x0, x1] : [0, im.width]; }
  function coin(x, y, s, t) {      // バナナコイン，クレムコイン，DK コイン
    var g = DS.g, c = t === "dkcoin" ? ["#fff0a0", "#d89010", "#6c3c00", "DK"] : t === "krem" ? ["#e0e8f0", "#8098b0", "#28384c", "K"] : ["#ffe070", "#e09018", "#7c4400", ""]; g.save(); g.translate(x, y); g.scale(s, s); var z = t === "dkcoin" ? 7.6 : 6; g.fillStyle = INK; g.beginPath(); g.arc(0, 0, z, 0, 6.3); g.fill(); g.fillStyle = DK.grad(g, 0, -z, 0, z, [c[0], c[1]]); g.beginPath(); g.arc(0, 0, z - 1, 0, 6.3); g.fill(); g.strokeStyle = c[2]; g.lineWidth = 0.7; g.beginPath(); g.arc(0, 0, z - 2.1, 0, 6.3); g.stroke();
    if (c[3]) { g.fillStyle = c[2]; g.font = "900 " + (t === "dkcoin" ? 6.6 : 7) + "px 'Arial Black',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(c[3], 0, 0.5); g.textAlign = "left"; } else { g.restore(); banana(x, y, s * 0.55); return; } g.restore();
  }
  function secret(x, y, s, t) { var g = DS.g, q = DK.pulse(20); g.save(); g.translate(x, y); g.scale(s, s); g.globalAlpha = 0.55 + q * 0.45; g.fillStyle = INK; DK.rr(g, -6.6, -7.4, 13.2, 14.8, 4); g.fill(); g.globalAlpha = 1; g.fillStyle = t === "warp" ? "#8c58d8" : "#c87830"; DK.rr(g, -5.5, -6.3, 11, 12.6, 3); g.fill(); g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(-5.5, -4.4, 11, 1.2); g.fillRect(-5.5, 3.4, 11, 1.2); g.fillStyle = "#fff"; g.font = "900 8.4px 'Arial Black',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t === "warp" ? "W" : "B", 0, 0.4); g.restore(); g.textAlign = "left"; }
  function goal(x, y, s) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s * 0.62); [["#1c1020", 9], ["#fff", 8], ["#2858d0", 6], ["#fff", 4], ["#e02018", 2.2]].forEach(function (c) { g.fillStyle = c[0]; g.beginPath(); g.arc(0, 0, c[1], 0, 6.3); g.fill(); }); g.restore(); }
  function icon(o, x, y, s) { var t = o.t; if (t === "letter") letter(o.n, x, y, 13 * s, true); else if (t === "bonus" || t === "warp") secret(x, y, s, t); else if (t === "coin" || t === "krem" || t === "dkcoin") coin(x, y, t === "coin" ? s * 0.8 : s, t); else if (t === "bunch") { banana(x - 1.5 * s, y, s * 0.8); banana(x + 1.5 * s, y + 0.8 * s, s * 0.8); } else if (t === "dk" || t === "star") barrel(x, y, s * 0.9, t); else if (t === "crate") crate(x, y, s * 0.85); else if (t === "goal") goal(x, y, s); }
  function me(V, x, y, s) { var g = DS.g, q = DK.pulse(14), c = V.lead === 0xE40 ? "#f060a0" : "#e83018"; g.strokeStyle = "#fff"; g.lineWidth = 2.6; g.beginPath(); g.arc(x, y, 5 * s + q * 2.4, 0, 6.3); g.stroke(); g.strokeStyle = c; g.lineWidth = 1.4; g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x, y - 6 * s); g.lineTo(x - 4 * s, y - 13 * s); g.lineTo(x + 4 * s, y - 13 * s); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(x, y - 7.4 * s); g.lineTo(x - 2.6 * s, y - 12 * s); g.lineTo(x + 2.6 * s, y - 12 * s); g.fill(); }
  function title(id, x, y, max, dark) { var im = imgs[id], g = DS.g; if (im && im.width) { g.save(); g.imageSmoothingEnabled = true; var a = im.box || (im.box = trim(im)), w = a[1] - a[0], s = Math.min(1.1, max / Math.max(1, w)); if (dark) { DK.rr(g, x - 3, y - 1, w * s + 6, 17, 4); g.fillStyle = "rgba(40,20,6,.75)"; g.fill(); } g.drawImage(im, a[0], 0, w, 16, x, y + (16 - 16 * s) / 2, w * s, 16 * s); g.restore(); return; } DK.fitx(id >= 0 && LV.isMain(id) ? "ぼうけん中の コース" : id === 0 ? "スーパードンキーコング2" : "ボーナスや ボスの 部屋", x, y + 2, 11, dark ? "#5c3410" : "#ffe8b0", "left", max, true); }
  function got(o) { return o.t === "letter" && DS.V.kong & { K: 1, O: 2, N: 4, G: 8 }[o.n]; }
  function shown(o) { return !got(o) && (hint || o.t !== "bonus" && o.t !== "warp" && o.t !== "dkcoin"); }

  // ---- 1．コース ----
  function hud(V, C) {
    plate(2, 2, 316, 22); title(LV.playing(V) || LV.onmap(V) ? V.lv : LV.cabin(V) ? -1 : 0, 9, 5, 112); ["K", "O", "N", "G"].forEach(function (c, i) { letter(c, 134 + i * 15.6, 13, 14, !!(V.kong >> i & 1)); }); banana(203, 13, 1.1); DK.fitx("×" + V.ban, 210, 7.4, 11, "#fff", "left", 24, true); balloon(242, 11, 0.9); DK.fitx("×" + V.lives, 249, 7.4, 11, "#fff", "left", 20, true); coin(280, 13, 0.95, "dkcoin"); DK.fitx("×" + V.dk, 289, 7.4, 11, "#fff", "left", 24, true);
  }
  function marks(V, C, x, y, w, h, s, ox, oy, z, sm) {
    var g = DS.g, p = LV.pos(V); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); C.objs.forEach(function (o) { if (!shown(o) || sm && (o.t === "bunch" || o.t === "coin" || o.t === "dk" || o.t === "crate")) return; var X = x + (o.x - ox) * s, Y = y + (o.y - oy) * s; if (X < x - 9 || X > x + w + 9 || Y < y - 60 * s - 9 || Y > y + h + 60 * s) return; icon(o, Math.min(X, x + w - 5 * z), Math.max(y + 8 * z, Math.min(y + h - 7 * z, Y)), z); }); var X = x + (p[0] - ox) * s, Y = y + (p[1] - oy) * s; if (X > x - 5 && X < x + w + 5 && Y > y - 30 && Y < y + h + 30) me(V, X, Math.max(y + 14 * z, Math.min(y + h - 5, Y - 6 * s)), z); g.restore();
  }
  function near(V, C, X, Y, W, H, s) {
    var p = LV.pos(V), vw = W / s, vh = H / s, tx = C.w < vw ? (C.w - vw) / 2 : Math.max(0, Math.min(C.w - vw, p[0] - vw * (C.w > C.h ? 0.38 : 0.5))), ty = C.h < vh ? (C.h - vh) / 2 : Math.max(0, Math.min(C.h - vh, p[1] - vh * 0.55)); if (!cam || cam.c !== C || Math.abs(cam.x - tx) > 700 || Math.abs(cam.y - ty) > 700) cam = { c: C, x: tx, y: ty }; cam.x += (tx - cam.x) * 0.35; cam.y += (ty - cam.y) * 0.3; var ox = Math.round(cam.x * s * 3) / 3 / s, oy = Math.round(cam.y * s * 3) / 3 / s; DS.rect(X - 1.5, Y - 1.5, W + 3, H + 3, "#d8b050"); LV.draw(X, Y, W, H, s, ox, oy, true); marks(V, C, X, Y, W, H, s, ox, oy, 1); return [ox, oy, vw, vh];
  }
  function btns(y) { DK.btn("whole", 262, y, 52, 16, whole ? "ちかく" : "ぜんたい", false, { c: "#2868a0", c2: "#103858", ink: "#fff", z: 10 }); DK.btn("hint", 6, y, 80, 16, hint ? "かくし場所：出す" : "かくし場所：出さない", hint, { c: "#6c5030", c2: "#402c14", ink: "#f0e0c0", on: "#f0b838", on2: "#b87810", inkOn: "#3c1c00", z: 9.5 }); }
  function drawCourse(V) {
    sea(); hud(V, LV.course); var C = LV.course; if (!C) { board(20, 70, 280, 92, "wt"); DK.fitx(LV.playing(V) ? "海図を 書きうつしています…" : LV.cabin(V) ? "この 部屋に 海図は ありません" : "コースに 入ると 海図が ひらきます", 160, 84, 13, "#5c3410", "center", 256, true); if (LV.onmap(V) && LV.isMain(V.lv)) { var q = LV.objects(V.lv).filter(function (o) { return hint && (o.t === "bonus" || o.t === "warp" || o.t === "dkcoin"); }).slice(0, 8), n = q.length; q.forEach(function (o, i) { icon(o, 160 + (i - (n - 1) / 2) * 20, 120, 1.2); }); if (n) DK.fitx("このコースに かくれている物", 160, 138, 10.5, "#7c4c18", "center", 240); } return; }
    if (whole) { fold(V, C, 5, 28, 310, 162); btns(193); }
    else if (C.w > C.h * 1.6) {
      var v = near(V, C, 3, 27, 314, 152, 0.297), ss = Math.min(306 / C.w, 26 / C.h), sw = C.w * ss, sx = 160 - sw / 2, sy = 183, sh = 28, my = sy + (sh - C.h * ss) / 2; DS.rect(2, sy - 0.5, 316, sh, "rgba(10,14,24,.8)"); LV.draw(sx, my, sw, C.h * ss, ss, 0, 0); var g = DS.g; g.strokeStyle = "#ffe060"; g.lineWidth = 1.1; g.strokeRect(sx + Math.max(0, v[0]) * ss, my - 2, Math.min(C.w, v[2]) * ss, C.h * ss + 4); C.objs.forEach(function (o) { if (shown(o) && "letter bonus warp dkcoin star goal".indexOf(o.t) >= 0) icon(o, sx + o.x * ss, sy + 14, 0.62); }); me(V, sx + LV.pos(V)[0] * ss, sy + 15, 0.6); btns(160);
    } else { near(V, C, 5, 28, 190, 162, 0.42); board(200, 27, 116, 164, "rt"); fold(V, C, 204, 31, 108, 156); btns(193); }
    if (msgT > 0) banner();
  }
  function fold(V, C, X, Y, W, H) {
    var r, best = null, i; if (C.h > C.w * 1.2) { for (r = 1; r <= 9; r++) { var ps = Math.ceil(C.h / r / 32) * 32, sv = Math.min((W - 4 * (r - 1)) / r / C.w, H / ps); if (!best || sv > best.s) best = { r: r, s: sv, per: ps }; } var tw = best.r * C.w * best.s + 4 * (best.r - 1); for (i = 0; i < best.r; i++) if (i * best.per < C.h) strip(V, C, X + (W - tw) / 2 + i * (C.w * best.s + 4), Y + (H - best.per * best.s) / 2, C.w * best.s, Math.min(best.per, C.h - i * best.per) * best.s, best.s, 0, i * best.per); return; }
    for (r = 1; r <= 9; r++) { var per = Math.ceil(C.w / r / 32) * 32, s = Math.min(W / per, (H - 4 * (r - 1)) / r / C.h); if (!best || s > best.s + 0.0003) best = { r: r, s: s, per: per }; }
    var rh = C.h * best.s, gap = (H - best.r * rh) / (best.r + 1); for (i = 0; i < best.r; i++) if (i * best.per < C.w) strip(V, C, X + (W - best.per * best.s) / 2, Y + gap + i * (rh + gap), Math.min(best.per, C.w - i * best.per) * best.s, rh, best.s, i * best.per, 0);
  }
  function strip(V, C, x, y, w, h, s, ox, oy) { DS.rect(x - 1.3, y - 1.3, w + 2.6, h + 2.6, "#d8b050"); LV.draw(x, y, w, h, s, ox, oy); marks(V, C, x, y, w, h, s, ox, oy, 0.7, true); }
  function banner(y) { y = y || 88; var g = DS.g; DK.rr(g, 40, y, 240, 28, 8); g.fillStyle = INK; g.fill(); DK.rr(g, 42, y + 2, 236, 24, 6); g.fillStyle = "#ffd830"; g.fill(); DK.fitx(msg, 160, y + 6.5, 14, "#a01800", "center", 224, true); }

  // ---- 2．きろく ----
  function drawRecord(V) {
    sea(); var g = DS.g, ks = LV.MAIN.filter(function (k) { return imgs[k] || save.clear[k] || save.dk[k]; }), n = Math.max(1, Math.ceil(ks.length / 6)); page %= n; plate(3, 3, 314, 26); DK.fitx("出口まで 行った コース " + Object.keys(save.clear).length, 14, 9.5, 12, "#fff0c0", "left", 150, true); coin(182, 16, 1, "dkcoin"); DK.fitx("×" + Object.keys(save.dk).length, 192, 9.5, 12, "#fff", "left", 36, true); coin(240, 16, 1.1, "krem"); DK.fitx("×" + V.krem, 250, 9.5, 12, "#fff", "left", 50, true);
    board(3, 32, 314, 179, "rb"); if (!ks.length) DK.wrap("世界の地図で コースに 乗ると\nコースの 名前が ここに ならびます．", 30, 100, 260, 13, "#5c3410", 20);
    ks.slice(page * 6, page * 6 + 6).forEach(function (k, r) { var y = 37 + r * 27; DK.rr(g, 9, y, 302, 24, 4); g.fillStyle = k === save.last ? "rgba(200,80,20,.32)" : "rgba(110,60,10,.16)"; g.fill(); if (save.clear[k]) DK.star(20, y + 12, 7, "#d89010"); else { g.strokeStyle = "#a87838"; g.lineWidth = 1; g.beginPath(); g.arc(20, y + 12, 5, 0, 6.3); g.stroke(); } title(k, 34, y + 4, 108, true); if (save.kong[k]) ["K", "O", "N", "G"].forEach(function (c, i) { letter(c, 156 + i * 10.5, y + 12, 10, true); }); if (save.dk[k]) coin(208, y + 12, 1.1, "dkcoin"); for (var i = 0; i < Math.min(3, save.krem[k] || 0); i++) coin(224 + i * 11, y + 12, 0.85, "krem"); if (save.best[k]) DK.fitx(clock(save.best[k]), 306, y + 6, 11.5, "#8c3808", "right", 40, true); });
    if (n > 1) { DK.fitx((page + 1) + " / " + n + "　さわると つぎ", 160, 199, 9.5, "#7c4c18", "center", 200); DS.hit("page", 3, 32, 314, 179); }
  }

  // ---- 3．たからばこ ----
  function chest(x, y, w, open) {
    var g = DS.g, h = w * 0.5; g.save(); g.translate(x, y); g.fillStyle = "#2c1404"; DK.rr(g, -w / 2 - 2, -2, w + 4, h + 4, 4); g.fill(); g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#a86428", "#6c3810"]); g.fillRect(-w / 2, 0, w, h); g.strokeStyle = "rgba(40,16,0,.5)"; g.lineWidth = 1; for (var i = 1; i < 4; i++) { g.beginPath(); g.moveTo(-w / 2, h * i / 4); g.lineTo(w / 2, h * i / 4); g.stroke(); } g.fillStyle = "#e0a828"; [-w / 2, w / 2 - 7, -4].forEach(function (q) { g.fillRect(q, 0, 7, h); }); g.fillRect(-w / 2, 0, w, 4); g.fillStyle = "#5c3400"; g.fillRect(-2, 8, 3, 7); g.restore();
  }
  function drawBank(V) {
    sea(); var g = DS.g, on = LV.playing(V) || LV.onmap(V), i; plate(3, 3, 314, 22); DK.fitx("たからばこ：のこりの数と バナナコインを 預けておけます", 160, 7.5, 11.5, "#ffe8b0", "center", 300, true);
    [["life", save.bank, V.lives, 82], ["coin", save.coins, V.coin, 238]].forEach(function (q, k) {
      var cx = q[3], n = q[1]; board(cx - 76, 30, 152, 181, "bk"); for (i = 0; i < Math.min(18, n); i++) { var x = cx - 46 + (i % 6) * 18.4, y = 82 - (i / 6 | 0) * 16 + Math.sin(DS.tick / 9 + i) * 0.7; if (k) coin(x, y + 4, 1.15, "coin"); else balloon(x, y, 1.1, ["#e82018", "#28a838", "#3078f0"][i % 3]); } chest(cx, 92, 118); DK.txt(String(n), cx, 104, 26, "#ffe070", "center", "#3c1c00", 4);
      DK.fitx(k ? "いまの バナナコイン" : "いまの のこり", cx - 62, 157, 10.5, "#6c3c10", "left", 90, true); DK.fitx(on ? String(q[2]) : "—", cx + 60, 153, 17, "#5c1c00", "right", 40, true); var lo = k ? 0 : 1;
      DK.btn("put" + k, cx - 68, 176, 66, 28, "預ける", on && q[2] > lo, { c: "#a89880", c2: "#786850", ink: "#e8dcc8", on: "#50a0e0", on2: "#185898", inkOn: "#fff", z: 13 }); DK.btn("take" + k, cx + 2, 176, 66, 28, "とり出す", on && n > 0, { c: "#a89880", c2: "#786850", ink: "#e8dcc8", on: "#f08040", on2: "#b83c10", inkOn: "#fff", z: 13 });
    }); if (msgT > 0) banner(28);
  }
  function bank(V, k, put) {
    if (!(LV.playing(V) || LV.onmap(V)) || !V.lives || V.lives > 99) { say("ゲームが はじまってから さわってね"); return; } var now = k ? V.coin : V.lives, n = k ? save.coins : save.bank; if (put && now < (k ? 1 : 2)) { say(k ? "バナナコインを もっていないよ" : "さいごの 1つは 預けられないよ"); return; } if (!put && !n) { say("はこは からっぽだよ"); return; } if (!put && now >= 99) { say("もう いっぱい！"); return; }
    var v = now + (put ? -1 : 1); if (k) { DS.write(0x7E08CA, v); V.coin = v; save.coins += put ? 1 : -1; } else { DS.writes([[0x7E08C0, v], [0x7E08BE, v]]); V.lives = v; save.bank += put ? 1 : -1; } DS.save("dkc2_ds", save); DS.buzz(20); say(k ? (put ? "バナナコインを 預けた！" : "バナナコインを とり出した！") : (put ? "のこりを 1つ 預けた！" : "のこりを 1つ とり出した！"), 30);
  }

  DS.dbg = function () { var C = LV.course; return { tab: tab, names: Object.keys(imgs), course: C && { id: C.id, w: C.w, h: C.h, ready: C.ready, lum: C.lum, objs: C.objs.length }, run: run, save: { best: save.best, clear: save.clear, dk: save.dk, krem: save.krem, kong: save.kong, bank: save.bank, coins: save.coins }, pos: LV.pos(DS.V) }; };
  DS.start({
    font: { rows: [], daku: "none" }, assets: {},
    init: function (V) { "lv tb lx ly ty cx cy k0 lead x1 y1 x2 y2 ban lives coin krem dk kong fc".split(" ").forEach(function (k) { if (!(k in V)) V[k] = 0; }); },
    update: update, closed: function () { DS.save("dkc2_ds", save); },
    draw: function (g, V) { if (msgT > 0) msgT--; LV.step(); [drawCourse, drawRecord, drawBank][tab](V); DK.tabs(TABS, tab, { bg: "#140c06", on: "#ffe088", on2: "#d89c30", off: "#285070", off2: "#102c44", inkOn: "#4c2000", inkOff: "#e8f4ff", line: INK, z: 13 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "whole") whole = !whole; else if (id === "hint") hint = !hint; else if (id === "page") page++; else if (id.indexOf("put") === 0) bank(DS.V, +id[3], true); else if (id.indexOf("take") === 0) bank(DS.V, +id[4], false); }
  });
})();
