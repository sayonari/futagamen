/* スーパードンキーコング：コース（全体図と KONG の文字・ボーナスの入口）・きろく（コースごとの見つけた数と さいそく）・ふうせん（残り人数を預ける棚）．絵は live.js が遊んでいるゲームから組み立てる */
(function () {
  "use strict";
  var TABS = ["コース", "きろく", "ふうせん"], tab = +(DS.q.get("tab") || 0), whole = DS.q.get("whole") === "1", hint = true, page = 0, msg = "", msgT = 0, cam = null, dirty = 0, imgs = {}, last = null, run = null, fly = null, INK = "#24120a";
  var save = Object.assign({ names: {}, best: {}, kong: {}, bank: 0, total: 0, last: -1, seen: [] }, DS.load("dkc_ds", {}));
  function keep() { dirty = 15; }
  function say(s, t) { msg = s; msgT = t || 60; }
  function toImg(u, cb) { var i = new Image(); i.onload = function () { cb(i); }; i.src = u; }
  Object.keys(save.names).forEach(function (k) { toImg(save.names[k], function (i) { imgs[k] = i; }); });
  LV.onname = function (id, c) { imgs[id] = c; try { save.names[id] = c.toDataURL(); } catch (e) {} if (save.seen.indexOf(id) < 0) save.seen.push(id); keep(); };
  function ban(V) { return V.b1 * 10 + V.b0; }

  function update(V, first) {
    if (V.lives > 200) V.lives = 0;      // ゲームオーバーでは 0 の下（$FFFF）になる
    LV.tick(V, first); if (dirty && --dirty === 0) DS.save("dkc_ds", save); if (first) { last = null; run = null; }
    var on = LV.playing(V), id = on ? LV.main(V.lv) : -1; if (id >= 0) save.last = id;
    if (on && LV.flags) {
      if (id >= 0 && (!run || run.id !== id && !run.bonus)) run = { id: id, t: 0, fc: V.fc, was: LV.cleared(id), start: V.lv === id };
      if (run) { var d = (V.fc - run.fc) & 0xFFFF; if (d < 600) run.t += d; run.fc = V.fc; }
      var k = V.kong & 15; if (id >= 0 && (k === 15 || V.kong & 16) && !save.kong[id]) { save.kong[id] = 1; keep(); say("KONG が そろった！", 90); }
    } else if (run && !on && LV.onmap(V)) {
      if (run.exit && run.start) { var s = Math.round(run.t / 6) / 10; if (!save.best[run.id] || s < save.best[run.id]) { save.best[run.id] = s; keep(); say("さいそく きろく！ " + clock(s), 120); } } run = null;
    }
    if (run && on && id === run.id && LV.course) { var e = LV.course.objs.filter(function (o) { return o.t === "exit"; })[0], p = LV.pos(V); run.exit = !!e && Math.abs(p[0] + LV.course.x0 - e.x) < 180 && Math.abs(p[1] + LV.course.y0 - e.y) < 200; }
    last = { lives: V.lives };
  }
  function clock(s) { var m = s / 60 | 0, q = (s - m * 60).toFixed(1); return m + ":" + (q < 10 ? "0" : "") + q; }

  // ---- 絵の部品 ----
  function jungle() {      // ジャングルの板ばりの壁と葉
    DK.put("jungle", 0, 0, 320, 240, function (g, w, h) {
      DK.paint.wood(g, w, h, { seed: 4, n: 8, c: ["#6c4424", "#5c381c", "#74502c"] }); var R = DK.rnd(5), i; function leaf(x, y, a, l, c) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.45, -l * 0.3, l, 0); g.quadraticCurveTo(l * 0.45, l * 0.3, 0, 0); g.fill(); g.strokeStyle = "rgba(0,40,0,.5)"; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, 0); g.lineTo(l * 0.92, 0); g.stroke(); g.restore(); }
      for (i = 0; i < 46; i++) { var top = i % 2, x = R() * 330 - 5; leaf(x, top ? -6 : 222, top ? 0.5 + R() * 2.1 : -0.4 - R() * 2.3, 22 + R() * 26, ["#1c7c2c", "#2c9c34", "#145c24", "#48b840"][i % 4]); }
    });
  }
  function board(x, y, w, h, key) { DK.card(x, y, w, h, { c: "#c89048", c2: "#945c24", r: 5, line: "#3c1c08", lw: 1.6, key: key || "bd", more: function (g) { var R = DK.rnd(w + h * 3), i; g.strokeStyle = "rgba(70,30,0,.28)"; g.lineWidth = 0.7; for (i = 0; i < h / 7; i++) { var y0 = R() * h; g.beginPath(); g.moveTo(4, y0); g.bezierCurveTo(w * 0.3, y0 + R() * 5 - 2, w * 0.7, y0 + R() * 5 - 2, w - 4, y0); g.stroke(); } [[5, 5], [w - 5, 5], [5, h - 5], [w - 5, h - 5]].forEach(function (p) { g.fillStyle = "#4c3018"; g.beginPath(); g.arc(p[0], p[1], 1.8, 0, 6.3); g.fill(); g.fillStyle = "#d8c8a0"; g.fillRect(p[0] - 0.8, p[1] - 0.9, 1, 0.8); }); } }); }
  function letter(c, x, y, z, on) { var g = DS.g; g.save(); g.translate(x, y); DK.rr(g, -z / 2, -z / 2, z, z, z * 0.16); g.fillStyle = "#3c1c00"; g.fill(); DK.rr(g, -z / 2 + z * 0.08, -z / 2 + z * 0.08, z * 0.84, z * 0.84, z * 0.12); g.fillStyle = on ? DK.grad(g, 0, -z / 2, 0, z / 2, ["#fff090", "#f0b018", "#a86008"]) : "#6c5438"; g.fill(); g.fillStyle = on ? "#402000" : "#3c2c18"; g.font = "900 " + z * 0.72 + "px 'Arial Black','Helvetica Neue',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(c, 0, z * 0.05); g.restore(); g.textAlign = "left"; }
  function banana(x, y, s) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#3c2400"; g.beginPath(); g.moveTo(-5, -4.6); g.quadraticCurveTo(-4, 5, 6, 3.4); g.quadraticCurveTo(7, 1.6, 5, 1); g.quadraticCurveTo(-1, 1, -2.4, -5); g.closePath(); g.fill(); g.fillStyle = "#ffd820"; g.beginPath(); g.moveTo(-4, -3.6); g.quadraticCurveTo(-3, 3.8, 5, 2.6); g.quadraticCurveTo(-1.6, 1.8, -3, -4); g.closePath(); g.fill(); g.restore(); }
  function balloon(x, y, s, c) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = "#fff"; g.lineWidth = 0.7; g.beginPath(); g.moveTo(0, 5); g.quadraticCurveTo(2, 8, 0, 11); g.stroke(); g.fillStyle = INK; g.beginPath(); g.ellipse(0, 0, 5.4, 6.4, 0, 0, 6.3); g.fill(); g.fillStyle = c || "#e82018"; g.beginPath(); g.ellipse(0, 0, 4.4, 5.4, 0, 0, 6.3); g.fill(); g.fillStyle = "rgba(255,255,255,.7)"; g.beginPath(); g.ellipse(-1.6, -2.2, 1.1, 1.7, 0.5, 0, 6.3); g.fill(); g.restore(); }
  function barrel(x, y, s, t) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = INK; DK.rr(g, -5.6, -6.6, 11.2, 13.2, 3); g.fill(); g.fillStyle = "#b46c2c"; DK.rr(g, -4.8, -5.8, 9.6, 11.6, 2.4); g.fill(); g.fillStyle = "#6c6c70"; g.fillRect(-5, -4, 10, 1.4); g.fillRect(-5, 2.8, 10, 1.4); if (t === "star") DK.star(x * 0, 0, 3.4, "#fff"); else if (t === "dk") { g.fillStyle = "#e82018"; g.font = "900 5.4px 'Arial Black',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("DK", 0, 0.2); g.textAlign = "left"; } g.restore(); }
  function secret(x, y, s, got) { var g = DS.g, q = DK.pulse(20); g.save(); g.translate(x, y); g.scale(s, s); g.globalAlpha = got ? 0.75 : 0.5 + q * 0.5; g.fillStyle = INK; g.beginPath(); g.arc(0, 0, 7, 0, 6.3); g.fill(); g.fillStyle = got ? "#38a848" : "#f038a0"; g.beginPath(); g.arc(0, 0, 5.8, 0, 6.3); g.fill(); g.globalAlpha = 1; g.strokeStyle = "#fff"; g.lineWidth = 1.7; if (got) { g.beginPath(); g.moveTo(-3, 0); g.lineTo(-0.6, 2.6); g.lineTo(3.2, -2.6); g.stroke(); } else { g.fillStyle = "#fff"; g.font = "900 9px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("!", 0, 0.6); g.textAlign = "left"; } g.restore(); }
  function crate(x, y, s) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = INK; g.fillRect(-6, -6, 12, 12); g.fillStyle = "#d0a050"; g.fillRect(-5, -5, 10, 10); g.strokeStyle = "#7c4c18"; g.lineWidth = 1.2; g.strokeRect(-4, -4, 8, 8); g.beginPath(); g.moveTo(-4, 4); g.lineTo(4, -4); g.stroke(); g.restore(); }
  function token(x, y, s) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = INK; g.beginPath(); g.arc(0, 0, 5.8, 0, 6.3); g.fill(); g.fillStyle = "#ffd040"; g.beginPath(); g.arc(0, 0, 4.7, 0, 6.3); g.fill(); g.fillStyle = "#8c5400"; [[-2, -1], [0, -2.2], [2, -1]].forEach(function (p) { g.beginPath(); g.arc(p[0], p[1], 1, 0, 6.3); g.fill(); }); g.beginPath(); g.ellipse(0, 1.4, 2, 1.5, 0, 0, 6.3); g.fill(); g.restore(); }
  function icon(o, x, y, s) { if (o.t === "letter") letter(o.n, x, y, 13 * s, true); else if (o.t === "bonus") secret(x, y, s, LV.found(LV.course.id, o.n)); else if (o.t === "bunch") { banana(x - 1.5 * s, y, s * 0.8); banana(x + 1.5 * s, y + 0.8 * s, s * 0.8); } else if (o.t === "balloon") balloon(x, y, s * 0.8, ["#e82018", "#28b838", "#3078f0"][o.n] || "#e82018"); else if (o.t === "dk" || o.t === "star") barrel(x, y, s * 0.85, o.t); else if (o.t === "crate") crate(x, y, s * 0.85); else if (o.t === "token") token(x, y, s * 0.9); else if (o.t === "exit") { var g = DS.g; g.fillStyle = INK; g.fillRect(x - 9 * s, y - 5 * s, 18 * s, 9 * s); g.fillStyle = "#e84020"; g.fillRect(x - 8 * s, y - 4 * s, 16 * s, 7 * s); DS.sys("EXIT", x, y - 3.6 * s, 6 * s, "#fff", "center"); } }
  function me(V, x, y, s) { var g = DS.g, q = DK.pulse(14), c = V.act === 2 ? "#e83018" : "#8c5024"; g.strokeStyle = "#fff"; g.lineWidth = 2.6; g.beginPath(); g.arc(x, y, 5 * s + q * 2.4, 0, 6.3); g.stroke(); g.strokeStyle = c; g.lineWidth = 1.4; g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x, y - 6 * s); g.lineTo(x - 4 * s, y - 13 * s); g.lineTo(x + 4 * s, y - 13 * s); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(x, y - 7.4 * s); g.lineTo(x - 2.6 * s, y - 12 * s); g.lineTo(x + 2.6 * s, y - 12 * s); g.fill(); }
  function title(id, x, y, max) { var im = imgs[id], g = DS.g; if (im && im.width) { g.save(); g.imageSmoothingEnabled = false; var a = im.box || (im.box = trim(im)), w = a[1] - a[0], s = Math.min(1, max / Math.max(1, w)); g.drawImage(im, a[0], 0, w, 16, x, y + (16 - 16 * s) / 2, w * s, 16 * s); g.restore(); return w * s; } DK.fitx(id > 0 ? "ぼうけん中の コース" : id === 0 ? "スーパードンキーコング" : LV.playing(DS.V) && (DS.V.lv >= 0xE0 && DS.V.lv < 0xE6 || DS.V.lv === 0x68) ? "ボスの へや" : DS.V.lv === 0x5C ? "ドンキーの いえ" : "ボーナスステージ", x, y + 2, 11, "#fff4d0", "left", max, true); return max; }
  function trim(im) { var c = DK.mk(im.width, 16), g = c.getContext("2d"); g.drawImage(im, 0, 0); var d = g.getImageData && g.getImageData(0, 0, im.width, 16), x0 = im.width, x1 = 0, i; if (!d || !d.data) return [0, im.width]; for (i = 0; i < im.width * 16; i++) if (d.data[i * 4 + 3]) { var x = i % im.width; x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); } return x1 > x0 ? [x0, x1] : [0, im.width]; }
  function shown(o) { return (hint || o.t !== "bonus") && !(o.t === "letter" && (DS.V.kong & 16 || DS.V.kong & { K: 8, O: 4, N: 2, G: 1 }[o.n])); }

  // ---- 1．コース ----
  function hud(V, C) {
    var g = DS.g, id = C ? C.id : LV.playing(V) ? save.last : Math.max(0, LV.here(V)); board(2, 2, 316, 22, "hd"); title(C ? C.id : id, 9, 5, 118); var x = 134; ["K", "O", "N", "G"].forEach(function (c, i) { letter(c, x + i * 16, 13, 14, !!(V.kong & 16 || V.kong & (8 >> i))); });
    banana(206, 13, 1.2); DK.fitx("×" + ban(V), 214, 7, 11.5, "#fff", "left", 24, true); balloon(246, 11, 0.95); DK.fitx("×" + V.lives, 254, 7, 11.5, "#fff", "left", 22, true); var B = C && C.id >= 0 ? LV.bonuses(C.id) : []; if (B.length) { secret(284, 13, 0.95, B.every(function (o) { return LV.found(C.id, o.n); })); DK.fitx(B.filter(function (o) { return LV.found(C.id, o.n); }).length + "/" + B.length, 293, 7, 11.5, "#fff", "left", 22, true); }
  }
  function marks(V, C, x, y, w, h, s, ox, oy, z) {
    var g = DS.g, p = LV.pos(V); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); C.objs.forEach(function (o) { if (!shown(o)) return; var X = x + (o.x - C.x0 - ox) * s, Y = y + (o.y - C.y0 - oy) * s; if (X < x - 9 || X > x + w + 9 || Y < y - 40 || Y > y + h + 40) return; if (o.t === "exit") X = Math.min(X, x + w - 10 * z); icon(o, X, Math.max(y + 7 * z, Math.min(y + h - 7 * z, Y - 10 * s)), z); }); var X = x + (p[0] - ox) * s, Y = y + (p[1] - oy) * s; if (X > x - 5 && X < x + w + 5) me(V, X, Math.max(y + 14 * z, Math.min(y + h - 5, Y - 14 * s)), z); g.restore();
  }
  function drawCourse(V) {
    var g = DS.g, C = LV.course; jungle();
    if (!C) { hud(V, null); board(20, 74, 280, 84, "wt"); DK.fitx(LV.playing(V) ? "コースの図を 書きうつしています…" : "コースに 入ると 全体図が 出ます", 160, 92, 13, "#fff8d8", "center", 256, true); if (LV.onmap(V)) { var id = LV.here(V), B = id >= 0 ? LV.bonuses(id) : []; if (B.length) { DK.fitx("このコースの ボーナス", 118, 122, 11, "#ffe898", "center", 140, true); B.forEach(function (o, i) { secret(200 + i * 18, 128, 1.1, LV.found(id, o.n)); }); } } return; }
    hud(V, C); if (whole && !C.small) drawWhole(V, C); else {
      var X = 3, Y = 27, W = 314, H = C.vert ? 183 : 153.6, s = C.vert ? 0.25 : C.small ? Math.min(W / C.w, H / C.h) : 0.3, p = LV.pos(V), vw = W / s, vh = H / s, tx = Math.max(0, Math.min(C.w - vw, p[0] - vw * 0.38)), ty = Math.max(0, Math.min(Math.max(0, C.h - vh), p[1] - vh * 0.5)); if (C.w < vw) tx = (C.w - vw) / 2;
      if (!cam || cam.c !== C || Math.abs(cam.x - tx) > 700) cam = { c: C, x: tx, y: ty }; cam.x += (tx - cam.x) * 0.35; cam.y += (ty - cam.y) * 0.3; var ox = Math.round(cam.x * s * 3) / 3 / s, oy = Math.round(cam.y * s * 3) / 3 / s; DS.rect(X - 1.5, Y - 1.5, W + 3, H + 3, INK); LV.draw(X, Y, W, H, s, ox, oy, true); marks(V, C, X, Y, W, H, s, ox, oy, 1);
      if (!C.vert) {      // 下の帯：はじめからおわりまで
        var by = 193, bw = 304, b = function (x) { return 8 + x / C.w * bw; }; board(2, 184, 316, 27, "br"); DK.well(8, by - 3, bw, 13, "#3c2410", 5); g.fillStyle = "rgba(255,240,180,.35)"; g.fillRect(b(Math.max(0, ox)), by - 2.4, Math.min(1, vw / C.w) * bw, 11.8); C.objs.forEach(function (o) { if (shown(o) && (o.t === "letter" || o.t === "bonus" || o.t === "star" || o.t === "balloon")) icon(o, b(o.x - C.x0), by + 3.5, 0.72); }); me(V, b(Math.max(0, p[0])), by + 4, 0.62); }
    }
    DK.btn("whole", 262, C.vert || whole ? 192 : 163, 52, 16, whole ? "ちかく" : "ぜんたい", false, { c: "#2c8c3c", c2: "#145020", ink: "#fff", z: 10 }); DK.btn("hint", 6, C.vert || whole ? 192 : 163, 78, 16, hint ? "かくし場所：出す" : "かくし場所：出さない", hint, { c: "#7c3c60", c2: "#481c34", ink: "#ffd8ec", on: "#f060b0", on2: "#a82068", inkOn: "#fff", z: 9.5 });
    if (msgT > 0) banner();
  }
  function drawWhole(V, C) {
    var X = 5, Y = 28, W = 310, H = 162, r, best = null, i, p = LV.pos(V);
    if (C.vert) { for (r = 1; r <= 4; r++) { var ps = Math.ceil(C.h / r / 32) * 32, sv = Math.min((W - 5 * (r - 1)) / r / C.w, H / ps); if (!best || sv > best.s) best = { r: r, s: sv, per: ps }; } for (i = 0; i < best.r; i++) strip(V, C, X + (W - best.r * C.w * best.s - 5 * (best.r - 1)) / 2 + i * (C.w * best.s + 5), Y, C.w * best.s, Math.min(best.per, C.h - i * best.per) * best.s, best.s, 0, i * best.per, p); return; }
    for (r = 1; r <= 8; r++) { var per = Math.ceil(C.w / r / 32) * 32, s = Math.min(W / per, (H - 4 * (r - 1)) / r / 512); if (!best || s > best.s + 0.0005) best = { r: r, s: s, per: per }; }
    var rh = 512 * best.s, gap = (H - best.r * rh) / (best.r + 1); for (i = 0; i < best.r; i++) if (i * best.per < C.w) strip(V, C, X + (W - best.per * best.s) / 2, Y + gap + i * (rh + gap), Math.min(best.per, C.w - i * best.per) * best.s, rh, best.s, i * best.per, 0, p);
  }
  function strip(V, C, x, y, w, h, s, ox, oy, p) { DS.rect(x - 1.4, y - 1.4, w + 2.8, h + 2.8, "#f8e0a0"); LV.draw(x, y, w, h, s, ox, oy); marks(V, C, x, y, w, h, s, ox, oy, 0.72); }
  function banner() { var g = DS.g; DK.rr(g, 40, 88, 240, 30, 8); g.fillStyle = INK; g.fill(); DK.rr(g, 42, 90, 236, 26, 6); g.fillStyle = "#ffd830"; g.fill(); DK.fitx(msg, 160, 95, 15, "#a01800", "center", 224, true); }

  // ---- 2．きろく ----
  function drawRecord(V) {
    jungle(); var g = DS.g, ks = LV.MAIN.filter(function (k) { return save.names[k] || imgs[k] || LV.cleared(k); }), n = Math.max(1, Math.ceil(ks.length / 6)), i, all = 0, got = 0; page = page % n; LV.MAIN.forEach(function (k) { if (LV.cleared(k) || ks.indexOf(k) >= 0) LV.bonuses(k).forEach(function (o) { all++; if (LV.found(k, o.n)) got++; }); });
    board(3, 3, 314, 26, "rh"); DK.fitx("クリア " + LV.MAIN.filter(LV.cleared).length + " / 33", 14, 9, 13, "#fff", "left", 110, true); secret(150, 16, 1.1, all && got === all); DK.fitx("見つけた ボーナス " + got + " / " + all, 162, 9.5, 12, "#fff", "left", 148, true);
    board(3, 32, 314, 179, "rb"); if (!ks.length) DK.wrap("世界の地図で コースに 乗ると\nコースの 名前が ここに ならびます．", 30, 100, 260, 13, "#fff8d8", 20);
    ks.slice(page * 6, page * 6 + 6).forEach(function (k, r) { var y = 37 + r * 27, B = LV.bonuses(k); DK.rr(g, 9, y, 302, 24, 5); g.fillStyle = k === save.last ? "rgba(120,24,0,.55)" : "rgba(50,20,0,.42)"; g.fill(); if (LV.cleared(k)) DK.star(20, y + 12, 7, "#ffe040"); else { g.strokeStyle = "#d8b070"; g.lineWidth = 1; g.beginPath(); g.arc(20, y + 12, 5, 0, 6.3); g.stroke(); } title(k, 31, y + 4, 112); if (save.kong[k]) ["K", "O", "N", "G"].forEach(function (c, i) { letter(c, 154 + i * 10.5, y + 12, 10, true); }); B.forEach(function (o, i) { secret(206 + i * 13, y + 12, 0.85, LV.found(k, o.n)); }); if (save.best[k]) DK.fitx(clock(save.best[k]), 306, y + 6, 11.5, "#fff0a0", "right", 34, true); });
    if (n > 1) { DK.fitx((page + 1) + " / " + n + "　さわると つぎ", 160, 199, 9.5, "#fff0c0", "center", 200); DS.hit("page", 3, 32, 314, 179); }
  }

  // ---- 3．ふうせんの棚 ----
  function drawBank(V) {
    jungle(); var g = DS.g, on = LV.playing(V) || LV.onmap(V), i, n = save.bank; board(3, 3, 314, 208, "bk"); DK.fitx("ふうせんの 棚", 14, 9, 15, "#fff", "left", 150, true); DK.wrap("のこりの数を 風船にして 預けておけます．\nゲームオーバーになっても 棚の風船は のこります．", 14, 29, 292, 10.5, "#fff4d0", 14);
    DK.well(12, 60, 200, 100, "#4c2c10", 6); for (i = 0; i < 3; i++) { g.fillStyle = "#8c5c28"; g.fillRect(14, 91 + i * 32.5, 196, 3); g.fillStyle = "#2c1404"; g.fillRect(14, 94 + i * 32.5, 196, 1); }
    for (i = 0; i < Math.min(30, n); i++) balloon(24 + (i % 10) * 19.4, 73 + (i / 10 | 0) * 32.5 + Math.sin(DS.tick / 9 + i) * 0.8, 1.15, ["#e82018", "#28a838", "#3078f0", "#f0a018"][(i * 7) % 4]); if (n > 30) DK.fitx("ぜんぶで " + n, 204, 146, 10, "#fff", "right", 60, true); if (!n) DK.fitx("まだ からっぽ", 112, 104, 12, "#c89c60", "center", 180);
    DK.well(220, 60, 88, 100, "#4c2c10", 6); DK.fitx("いまの のこり", 264, 65, 10, "#ffe8a8", "center", 80, true); balloon(242, 108, 2.6); DK.fitx(on ? String(V.lives) : "—", 282, 94, 28, "#fff", "center", 46, true);
    DK.btn("put", 14, 168, 142, 34, "預ける　−1", on && V.lives > 1, { c: "#2c6cb0", c2: "#14406c", ink: "#fff", on: "#58b0f0", on2: "#2060a8", inkOn: "#fff", z: 14 }); DK.btn("take", 164, 168, 142, 34, "とり出す　＋1", on && n > 0, { c: "#a03020", c2: "#601408", ink: "#fff", on: "#f07048", on2: "#c02c10", inkOn: "#fff", z: 14 }); if (msgT > 0) banner();
    if (fly) { var t = fly.k++ / 10, a = fly.put ? [242, 108] : [100, 90], b = fly.put ? [100, 90] : [242, 108]; balloon(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * 3.14) * 30, 1.8, "#e82018"); if (t >= 1) fly = null; }
  }
  function bank(V, put) {
    if (!(LV.playing(V) || LV.onmap(V)) || !V.lives) { say("ゲームが はじまってから さわってね"); return; } if (put && V.lives < 2) { say("さいごの 1つは 預けられないよ"); return; } if (!put && !save.bank) { say("棚は からっぽだよ"); return; } if (!put && V.lives >= 99) { say("もう いっぱい！"); return; }
    var v = V.lives + (put ? -1 : 1); DS.writes([[0x7E0587, v], [0x7E0585, v]]); V.lives = v; save.bank += put ? 1 : -1; DS.save("dkc_ds", save); fly = { put: put, k: 0 }; DS.buzz(20);
  }

  DS.dbg = function () { var C = LV.course; return { tab: tab, names: Object.keys(imgs), course: C && { id: C.id, w: C.w, h: C.h, y0: C.y0, ready: C.ready, objs: C.objs.length }, run: run, best: save.best, kong: save.kong, bank: save.bank, V: DS.V, pos: LV.pos(DS.V) }; };
  DS.start({
    font: { rows: [], daku: "none" }, assets: {},
    init: function (V) { ["lv", "rt", "sc", "lo", "hi", "cx", "cy", "x1", "y1", "x2", "y2", "act", "b0", "b1", "lives", "kong", "fc"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); },
    update: update, closed: function () { DS.save("dkc_ds", save); },
    draw: function (g, V) { if (msgT > 0) msgT--; LV.step(); [drawCourse, drawRecord, drawBank][tab](V); DK.tabs(TABS, tab, { bg: "#1c0c04", on: "#ffe060", on2: "#e89c18", off: "#2c8038", off2: "#144c1c", inkOn: "#5c1800", inkOff: "#f0ffe0", line: INK, z: 13 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "whole") whole = !whole; else if (id === "hint") hint = !hint; else if (id === "page") page++; else if (id === "put") bank(DS.V, true); else if (id === "take") bank(DS.V, false); }
  });
})();
