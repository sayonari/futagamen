/* ねこタコ：フィールド全体の図（横は輪につながっている 512×512）に，ネコ・魚・船を本物の絵で重ねる．
 *  図は背景 1（足場とコイン）と背景 2（遠景．動きは半分）を VRAM から組み立てる．人物の絵は，画面に出ている時に人物の表から切り抜いて覚える
 *  物の表は $7E0400 から 32 バイトずつ：+0 種類（1 主人公 3 魚 4 ネコ 6 船），+$0A 横，+$0C 縦（左上），+$18 ネコの色，+$19 様子（6 のびている，$21 すわって ねている），+$1E 魚を落とした */
(function () {
  "use strict";
  var K = window.DK, TABS = ["ぜんたい図", "きろく", "おたすけ"], tab = +(DS.q.get("tab") || 0), INK = "#4a1838", PINK = "#f83878", SEA = "#0098e8";
  var save = Object.assign({ f: {}, art: {} }, DS.load("nekotako_ds", {}));      // f[フィールド]＝{t 残り時間の最高, n クリアの回数, c その時のコイン}
  function persist() { DS.save("nekotako_ds", save); }
  var msg = "", msgT = 0, pic = null, picT = -99, busy = false, spr = {}, G = null, thumbs = {}, sparks = 0; function say(s) { msg = s; msgT = 40; }
  Object.keys(save.art).forEach(function (k) { var i = new Image(); i.onload = function () { if (!spr[k]) spr[k] = i; }; i.src = save.art[k]; });
  function on(V) { return V.hud === 0x34 && V.hud2 === 0x29 && V.need > 0 && V.need < 30; }
  function list(V) { var o = []; for (var i = 0; i < 16; i++) if (V["t" + i]) o.push({ i: i, t: V["t" + i], x: V["x" + i] + (V["t" + i] === 3 ? 8 : 16) & 511, y: V["y" + i] + (V["t" + i] === 3 || V["t" + i] === 4 ? 8 : 16), rx: V["x" + i], ry: V["y" + i], f: V["f" + i] & 64, k: V["k" + i], s: V["s" + i], g: V["g" + i], n: V["n" + i] }); return o; }
  function name(st) { return (st >> 2) + 1 + "-" + ((st & 3) + 1); }
  function me(L) { return L.filter(function (o) { return o.t === 1; })[0]; }
  function fishes(L) { return L.filter(function (o) { return o.t === 3 || o.t === 4 && !o.n; }); }
  function gap(a, b) { var d = b.x - a.x; if (d > 256) d -= 512; if (d < -256) d += 512; return d; }

  function update(V, first) {
    if (!on(V)) { if (G && !G.done) G = null; return; }
    if (!G || G.st !== V.st || V.got < G.got || V.time > G.t + (DS.tick < G.addT ? 21 : 1)) { G = { st: V.st, got: V.got, t: V.time, help: first && V.time < 90, c0: V.coin, done: false }; pic = null; }
    if (V.got > G.got) { DS.buzz(20); if (V.got >= V.need && !G.done) { G.done = true; if (!G.help) { var r = save.f[V.st] || { t: 0, n: 0 }; r.n++; if (V.time > r.t) { r.t = V.time; say("フィールド " + name(V.st) + " いちばん 早い！"); } save.f[V.st] = r; if (pic) thumb(V.st); persist(); } } }
    G.got = V.got; G.t = V.time;
  }
  function thumb(st) { var c = K.mk(64, 56), g = c.getContext("2d"); g.imageSmoothingEnabled = true; g.drawImage(pic, 0, 64, 512, 448, 0, 0, 64, 56); save.f[st].p = c.toDataURL("image/jpeg", 0.8); delete thumbs[st]; }
  function tim(st) { var r = save.f[st]; if (!r || !r.p) return null; if (!thumbs[st]) { thumbs[st] = new Image(); thumbs[st].src = r.p; } return thumbs[st].width ? thumbs[st] : null; }

  // ---- 図を作る（1 秒に 1 回くらい．コインは取ると消える） ----
  function build(V) {
    if (busy || DS.tick - picT < (pic ? 14 : 4) || !window.VR) return; busy = true; picT = DS.tick; var st = V.st;
    VR.many([[VR.VRAM, 0x10000], [VR.PAL, 512], [VR.OAM, 544], [VR.REG, 0x50]], function (a) {
      busy = false; if (!a || !on(DS.V) || DS.V.st !== st) return; var v = a[0], pal = VR.rgb(a[1]), p = VR.pic(512, 512), q = VR.pic(512, 512), x, y;
      function lay(p, map) { for (y = 0; y < 32; y++) for (x = 0; x < 32; x++) { var m = map + (y * 32 + x) * 2, e = v[m] | v[m + 1] << 8; for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) VR.sfc(p, v, 0, (e & 0xFC00) | (e + (e & 0x4000 ? 1 - i : i) + 16 * (e & 0x8000 ? 1 - j : j)) & 1023, 4, pal, x * 16 + i * 8, y * 16 + j * 8); } }
      lay(p, 0xD000); lay(q, 0xE000); var c = K.mk(512, 512), g = c.getContext("2d"), far = q.done(); g.fillStyle = css(q.px[256] || pal[0]); g.fillRect(0, 0, 512, 512); g.drawImage(far, 128, 140); g.drawImage(far, -384, 140); g.drawImage(p.done(), 0, 0); pic = c; sprites(a, pal);
    });
  }
  function css(c) { return "rgb(" + (c & 255) + "," + (c >> 8 & 255) + "," + (c >> 16 & 255) + ")"; }
  // 画面に出ている物のまわりの人物の絵を集めて，1枚に切り抜く
  function sprites(a, pal) {
    var o = a[2], r = a[3], v = a[0], base = (r[1] & 7) << 14, V = DS.V, sx = r[0x40] | r[0x41] << 8, sy = r[0x42] | r[0x43] << 8, Z = [[1, 2], [1, 4], [1, 8], [2, 4], [2, 8], [4, 8]][r[1] >> 5] || [2, 4];
    list(V).forEach(function (q) {
      var key = q.t === 1 ? "girl" : q.t === 3 ? "fish" : q.t === 6 ? "ufo" : q.t === 4 ? "cat" + q.k + (q.s === 6 || q.s === 33 ? "z" : "") : null; if (!key || spr[key] && spr[key].getContext) return;
      var X = q.x - (sx & 511), Y = q.y - (sy & 511); if (X < -256) X += 512; if (X > 384) X -= 512; if (X < 24 || X > 232 || Y < 40 || Y > 190) return; var p = VR.pic(48, 48), n = 0;
      if (list(V).some(function (z) { return z.i !== q.i && Math.abs(z.x - q.x) < 38 && Math.abs(z.y - q.y) < 44; })) return;
      for (var i = 127; i >= 0; i--) { var hi = o[512 + (i >> 2)] >> (i & 3) * 2, w = Z[hi & 2 ? 1 : 0], x = o[i * 4] - (hi & 1 ? 256 : 0), y = o[i * 4 + 1], cx = x + w * 4 - X, cy = y + w * 4 - Y; if (y > 223 || Math.abs(cx) > 18 || Math.abs(cy) > 20) continue; var t = o[i * 4 + 2], at = o[i * 4 + 3]; VR.obj(p, v, base, t | (at & 1) << 8, pal, at >> 1 & 7, x - X + 24, y - Y + 24, { w: w, flip: at & 64, vflip: at & 128 }); n++; }
      if (!n) return; spr[key] = p.done(); if (q.f) { var c = K.mk(48, 48), g = c.getContext("2d"); g.translate(48, 0); g.scale(-1, 1); g.drawImage(spr[key], 0, 0); spr[key] = c; } try { save.art[key] = spr[key].toDataURL(); persist(); } catch (e) {}
    });
  }

  // ---- 部品 ----
  function txt(s, x, y, z, c, a, max) { K.fitx(s, x, y, z, c || INK, a || "left", max || 300, true); }
  function num(s, x, y, k, c, a) { K.num(String(s), x, y, k, c || INK, { al: a || "left" }); }
  function back() { K.put("bk", 0, 0, 320, 240, function (g, w, h) { g.fillStyle = "#c8f08c"; g.fillRect(0, 0, w, h); var R = K.rnd(4); for (var j = 0; j < 9; j++) for (var i = 0; i < 13; i++) { g.save(); g.translate(i * 26 + (j % 2) * 13, j * 28 + 8); g.rotate((R() * 4 | 0) * 1.571 + 0.7); g.strokeStyle = "#e8ffc8"; g.lineWidth = 1.6; g.beginPath(); g.ellipse(0, 0, 6, 3, 0, 0, 7); g.moveTo(6, 0); g.lineTo(10, -3); g.lineTo(10, 3); g.closePath(); g.stroke(); g.restore(); } }); }
  function pane(x, y, w, h, c) { var g = DS.g; K.rr(g, x, y, w, h, 6); g.fillStyle = c || "#fffdf2"; g.fill(); g.strokeStyle = "#205030"; g.lineWidth = 1.4; g.stroke(); }
  function fishIcon(x, y, z, c, rot) { var g = DS.g; g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(z, z); g.fillStyle = "#102040"; g.beginPath(); g.ellipse(0, 0, 7.4, 4.4, 0, 0, 7); g.moveTo(5, 0); g.lineTo(12, -5.4); g.lineTo(12, 5.4); g.fill(); g.fillStyle = c || SEA; g.beginPath(); g.ellipse(0, 0, 6, 3.1, 0, 0, 7); g.moveTo(6, 0); g.lineTo(10.6, -3.6); g.lineTo(10.6, 3.6); g.fill(); g.fillStyle = "#fff"; g.fillRect(-4.4, -1.6, 2, 2); g.restore(); }
  function coin(x, y, r) { var g = DS.g; g.fillStyle = "#a05000"; g.beginPath(); g.arc(x, y, r + 1, 0, 7); g.fill(); g.fillStyle = "#ffc828"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = "#fff0a0"; g.fillRect(x - r * 0.4, y - r * 0.5, r * 0.5, r); }
  function draw(k, x, y, z, flip) { var im = spr[k], g = DS.g; if (!im || !im.width) return false; g.save(); g.translate(x, y); if (flip) g.scale(-1, 1); g.imageSmoothingEnabled = false; g.drawImage(im, -24 * z, -24 * z, 48 * z, 48 * z); g.restore(); return true; }

  // ---- 1．ぜんたい図 ----
  function drawMap(V) {
    var g = DS.g, L = on(V) ? list(V) : [], X0 = 4, Y0 = 4, S = 206 / 448, W = 512 * S, H = 206, i; back(); build(V);
    pane(X0 - 1, Y0 - 1, W + 2, H + 2, "#2060c8"); if (!on(V)) { title(V, X0 + W / 2); return side(V, L); }
    g.save(); g.beginPath(); g.rect(X0, Y0, W, H); g.clip(); if (pic) { g.imageSmoothingEnabled = true; g.drawImage(pic, 0, 64, 512, 448, X0, Y0, W, H); } else txt("図を かいています", X0 + W / 2, 90, 13, "#fff", "center");
    var P = function (o) { return [X0 + o.x * S, Y0 + (o.y - 64) * S]; }, h = me(L), t = DS.tick, F = fishes(L);
    // 上の画面に見えている所
    var sx = V.sx & 511, sy = V.sy; [0, -512].forEach(function (d) { g.strokeStyle = "#fff"; g.lineWidth = 1.2; g.setLineDash && g.setLineDash([4, 3]); g.strokeRect(X0 + (sx + d) * S, Y0 + (sy - 64) * S, 256 * S, 224 * S); g.setLineDash && g.setLineDash([]); });
    var one = function (o) {
      var p = P(o); [0, o.x < 40 ? W : o.x > 472 ? -W : null].forEach(function (d) {
        if (d === null) return; var x = p[0] + d, y = p[1];
        if (o.t === 6) { if (!draw("ufo", x, y, 0.72)) { g.fillStyle = "#d8f4ff"; g.beginPath(); g.arc(x, y - 3, 7, Math.PI, 0); g.fill(); g.fillStyle = "#2070d8"; g.fillRect(x - 9, y - 3, 18, 4); } if (V.carry) { var up = Math.sin(t / 3) * 2; g.fillStyle = "#ffe020"; g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y - 14 + up); g.lineTo(x - 6, y - 23 + up); g.lineTo(x + 6, y - 23 + up); g.closePath(); g.fill(); g.stroke(); } }
        else if (o.t === 4) { if (!o.n) { g.fillStyle = "rgba(255,255,255," + (0.45 + 0.25 * Math.sin(t / 4)) + ")"; g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); g.strokeStyle = PINK; g.lineWidth = 1.6; g.stroke(); } var z = o.s === 6 || o.s === 33; if (!draw("cat" + o.k + (z ? "z" : ""), x, y, 0.72, o.f) && !draw("cat" + o.k, x, y, 0.72, o.f)) { g.fillStyle = ["#fff", "#383058", "#f89020", "#c8c0d0"][o.k & 3]; g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, 7, 4.6, 0, 0, 7); g.fill(); g.stroke(); } if (!o.n) fishIcon(x, y - 12, 0.72); if (z) txt("Z", x + 6, y - 14, 9, "#fff"); }
        else if (o.t === 3) { g.strokeStyle = "#ffe020"; g.lineWidth = 1.8; g.beginPath(); g.arc(x, y, 9 + t % 10 * 0.7, 0, 7); g.stroke(); fishIcon(x, y, 0.9, SEA, t / 6); }
        else if (o.t === 1) { if (!draw("girl", x, y, 0.8, o.f)) { g.fillStyle = PINK; g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); g.stroke(); } if (V.carry) fishIcon(x, y - 13, 0.7); }
      });
    };
    L.forEach(function (o) { if (o.t === 6) one(o); }); L.forEach(function (o) { if (o.t === 4) one(o); }); L.forEach(function (o) { if (o.t === 3) one(o); }); if (h) one(h);
    g.restore(); side(V, L, F, h);
  }
  function title(V, x) { var g = DS.g; fishIcon(x - 40, 60, 2.6, SEA, 0.3); fishIcon(x + 36, 78, 2, "#58c8f8", -0.4); txt("ねこタコ", x, 100, 26, "#fff", "center"); txt("フィールドに 出ると，全体の 図が 見えます", x, 140, 11, "#e0f4ff", "center", 216); txt("ネコから 魚を とり返して 船へ！", x, 158, 11, "#ffe060", "center", 216); }
  function side(V, L, F, h) {
    var g = DS.g, x = 280, ok = on(V), i; pane(246, 3, 70, 52); txt(ok ? "フィールド " + name(V.st) : "さかな", x, 7, 9.5, INK, "center", 64); for (i = 0; i < (ok ? Math.min(8, V.need) : 4); i++) { var c = i % 4, r = i >> 2, n = Math.min(4, (ok ? V.need : 4)); fishIcon(x - (n - 1) * 7.6 + c * 15.2 - 1.5, 28 + r * 13, 0.62, ok && i < V.got ? PINK : ok && i < V.got + V.carry ? "#ffd020" : "#b8c0c8"); } txt(ok ? "のこり " + (V.need - V.got) + "ひき" : "", x, V.need > 4 && ok ? 45 : 40, 8.5, "#607048", "center", 64);
    pane(246, 59, 70, 38, ok && V.time <= 15 ? "#ffd0d0" : null); txt("のこり時間", x, 62, 8.5, "#607048", "center", 64); num(ok ? V.time : "--", x, 74, 2.4, ok && V.time <= 15 ? "#e01828" : INK, "center");
    pane(246, 101, 70, 72); txt(ok && V.carry ? "船の 向き" : "近い さかな", x, 104, 9.5, INK, "center", 64); if (ok && h) { var T = V.carry ? L.filter(function (o) { return o.t === 6; }) : F, b = null, bd = 1e9; T.forEach(function (o) { var d = Math.hypot(gap(h, o), o.y - h.y); if (d < bd) { bd = d; b = o; } }); if (b) { var a = Math.atan2(b.y - h.y, gap(h, b)); g.save(); g.translate(x, 137); g.fillStyle = "#e8f4ff"; g.strokeStyle = SEA; g.lineWidth = 1.4; g.beginPath(); g.arc(0, 0, 17, 0, 7); g.fill(); g.stroke(); g.rotate(a); g.fillStyle = V.carry ? "#ffb800" : PINK; g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(15, 0); g.lineTo(-7, -9); g.lineTo(-3, 0); g.lineTo(-7, 9); g.closePath(); g.fill(); g.stroke(); g.restore(); txt(bd < 34 ? "すぐ そば！" : "あと " + Math.round(bd / 16) + "マス", x, 158, 10, INK, "center", 64); } else txt("ぜんぶ とった！", x, 130, 10, PINK, "center", 64); } else txt("―", x, 130, 14, "#a0a890", "center");
    pane(246, 177, 70, 33); coin(262, 193, 6); num(V.coin < 10000 && (ok || V.coin) ? V.coin : 0, 310, 186, 1.7, INK, "right");
    if (msgT > 0) { K.rr(g, 24, 12, 196, 22, 8); g.fillStyle = PINK; g.fill(); txt(msg, 122, 17, 11, "#fff", "center", 188); }
  }

  // ---- 2．きろく ----
  function drawRec(V) {
    back(); var g = DS.g, i; for (var a = 0; a < 5; a++) { var C = ["#00a8f0", "#48a040", "#c05858", "#4858d0", "#103880"][a]; K.rr(g, 4, 4 + a * 41.5, 312, 39, 5); g.fillStyle = C; g.fill(); txt("AREA", 24, 11 + a * 41.5, 8.5, "#fff", "center"); num(a + 1, 24, 22 + a * 41.5, 1.7, "#fff", "center");
      for (i = 0; i < 4; i++) { var st = a * 4 + i, x = 46 + i * 67, y = 6 + a * 41.5, r = save.f[st], im = tim(st), now = on(V) && V.st === st; K.rr(g, x, y, 64, 35, 3); g.fillStyle = r ? "#fffdf2" : "#0003"; g.fill(); if (im) { g.save(); K.rr(g, x + 1, y + 1, 37, 33, 2); g.clip(); g.imageSmoothingEnabled = true; g.drawImage(im, x + 1, y + 1, 37, 33); g.restore(); } txt(name(st), x + (r ? 51 : 32), y + (r ? 2 : 11), r ? 9 : 11, r ? INK : "#ffffffb0", "center", 24); if (r) { num(r.t, x + 51, y + 14, 1.2, PINK, "center"); txt(r.n + "回", x + 51, y + 25, 7.5, "#607048", "center", 24); } if (now) { K.rr(g, x, y, 64, 35, 3); g.strokeStyle = "#ffe020"; g.lineWidth = 2; g.stroke(); } } }
  }
  // ---- 3．おたすけ ----
  function drawHelp(V) {
    back(); var g = DS.g, ok = on(V) && !(G && G.done); [["ship", "船へ もどる", "魚を もったまま 船の 上へ．ネコに かこまれた ときに", "#0098e8"], ["time", "時間を 20 ふやす", "のこり時間は 99 まで", "#f07010"], ["sleep", "ネコを ねむらせる", "歩いている ネコが その場に すわります．近づくと 起きます", "#8848c8"]].forEach(function (q, i) { var y = 5 + i * 59; K.card(8, y, 304, 54, { c: ok ? "#fffdf2" : "#d8dcc8", c2: ok ? "#fff0c8" : "#c8ccb8", line: q[3], lw: 2, r: 8, key: q[0] + ok }); K.rr(g, 14, y + 6, 46, 42, 6); g.fillStyle = q[3]; g.fill(); if (i === 0) { if (!draw("ufo", 37, y + 27, 0.95)) fishIcon(35, y + 27, 1.4, "#fff"); } else if (i === 1) { g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.arc(37, y + 27, 13, 0, 7); g.moveTo(37, y + 19); g.lineTo(37, y + 27); g.lineTo(43, y + 30); g.stroke(); } else { if (!draw("cat0z", 37, y + 29, 0.95) && !draw("cat0", 37, y + 29, 0.95)) txt("Zz", 37, y + 17, 18, "#fff", "center"); } txt(q[1], 72, y + 9, 15, ok ? INK : "#888c78", "left", 232); txt(q[2], 72, y + 32, 10, ok ? "#607048" : "#989c88", "left", 232); DS.hit(q[0], 8, y, 304, 54); });
    pane(8, 184, 304, 26); txt(msgT > 0 ? msg : "おたすけを 使った フィールドは，きろくに 入れません", 160, 191, 10.5, msgT > 0 ? PINK : INK, "center", 290);
  }
  function help(id) {
    var V = DS.V, L = list(V), h = me(L), u = L.filter(function (o) { return o.t === 6; })[0], w = []; if (!on(V) || !h || !G || G.done) return say("フィールドに 出てから さわってね");
    if (id === "ship") { if (!u) return say("いまは 使えません"); var x = u.rx * 4, y = (u.ry - 22) * 4, a = 0x7E0400 + h.i * 32; w = [[a + 6, 0], [a + 7, 0], [a + 8, 0], [a + 9, 0], [a + 2, x & 255], [a + 3, x >> 8], [a + 4, y & 255], [a + 5, y >> 8]]; say("船へ もどりました"); }
    else if (id === "time") { if (V.time < 1) return say("いまは 使えません"); if (V.time >= 99) return say("もう いっぱいです"); G.addT = DS.tick + 30; w = [[0x7E01B8, Math.min(99, V.time + 20)]]; say("時間が ふえました"); }
    else { L.forEach(function (o) { if (o.t === 4 && o.s === 1 && o.g === 1) w.push([0x7E0414 + o.i * 32, 0], [0x7E0415 + o.i * 32, 0], [0x7E0419 + o.i * 32, 0x21]); }); if (!w.length) return say("いま ねむらせる ネコは いません"); say("おやすみ…"); }
    G.help = true; DS.writes(w); DS.buzz(20);
  }
  DS.dbg = function () { var V = DS.V; return { on: on(V), st: V.st, got: V.got, need: V.need, time: V.time, L: list(V).length, spr: Object.keys(spr), pic: !!pic, G: G, f: Object.keys(save.f).map(function (k) { return [k, save.f[k].t, save.f[k].n, !!save.f[k].p]; }) }; };
  DS.start({
    assets: {}, font: { rows: [], daku: "none" }, init: function (V) { ["hud", "hud2", "max", "st", "carry", "got", "need", "time", "coin", "sx", "sy"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); for (var i = 0; i < 16; i++) ["t", "x", "y", "f", "k", "s", "n", "g"].forEach(function (k) { if (!((k + i) in V)) V[k + i] = 0; }); }, update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; [drawMap, drawRec, drawHelp][tab](V); K.tabs(TABS, tab, { bg: "#205030", on: "#ff5890", on2: "#e02868", off: "#58b848", off2: "#308838", inkOn: "#fff", inkOff: "#f4ffe0", line: "#103818", z: 12.5 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else help(id); }
  });
})();
