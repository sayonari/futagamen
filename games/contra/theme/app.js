/* 魂斗羅 2画面目 ―― 作戦本部
 *  しんげき … 本物の面の地図（上の画面の2つ半先まで）．カプセルの中身，いま見えている敵の体力，危ない所，前にたおれた所．基地では「どこに立って どのしせいで打つか」．ボスは「あと何発」
 *  ちず … 8 つの面の全体図  ボス … 攻め方 3 段階  ぶき … 効き目と（自分で選んだときだけ）持ちかえ  とっくん … 苦手な場所，練習の設定
 * ゲームへ書くのは「とっくん」で自分で選んだものだけ．番地と表は games/contra/NOTES.md
 */
(function () {
  "use strict";
  var TABS = [["しんげき", "bill"], ["ちず", "pod"], ["ボス", ""], ["ぶき", "wS"], ["とっくん", ""]], tab = +(DS.q.get("tab") || 0), ST = CT.ST, WP = CT.WP, IT = CT.IT;
  var pick = -1, bpick = -1, hint = 0, wsel = -1, peek = {}, chr = null, nt = null, ntAt = -99, ntFor = "", lastSt = 1, lastW = 0, lastLives = -1, kept = 0, born = 0, lastLv = -1, said = "", sent = -1, ask = 0, top = {};
  var save = DS.load("contra_ds", null) || {}; save.d = save.d || {}; save.max = save.max || 0; save.set = save.set || { from: 0, keep: 0, life: 0 };
  function keep() { DS.save("contra_ds", save); }
  var SEP = "． ";
  var HEX = "666666 002a88 1412a7 3b00a4 5c007e 6e0040 670600 561d00 333500 0b4800 005200 004f08 00404d 000000 000000 000000 adadad 155fd9 4240ff 7527fe a01acc b71e7b b53120 994e00 6b6d00 388700 0c9300 008f32 007c8d 000000 000000 000000 fffeff 64b0ff 9290ff c676ff f36aff fe6ecc fe8170 ea9e22 bcbe00 88d800 5ce430 45e082 48cdde 4f4f4f 000000 000000 fffeff c0dfff d3d2ff e8c8ff fbc2ff fec4ea feccc5 f7d8a5 e4e594 cfef96 bdf4ab b3f3cc b5ebf2 b8b8b8 000000 000000".split(" "), RGB = HEX.map(function (h) { return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }); });

  // ---- いまの様子 ----
  function inGame(V) { return V.mode === 5 && !V.demo; }
  function play(V) { return inGame(V) && V.rt === 4 && V.lv < 8; }
  function D(V) { return CD[V.lv]; }
  function shut(h) { return h >= 0xF0; }          // 閉じている（0 は こわれている）
  function cam(V) { var d = D(V); return d.t === "h" ? { x: V.scr * 256 + V.off, y: 16 } : { x: 0, y: Math.max(0, (d.n - 1 - V.scr) * 240 - V.off) }; }
  function me(V, n) { var c = cam(V), x = n ? V.x2 : V.x, y = n ? V.y2 : V.y; return D(V).t === "h" ? { x: c.x + x, y: y - 16 } : { x: x, y: c.y + y }; }
  function size(lv) { var m = CD[lv].m; return { w: m[0].length * 16, h: m.length * 16 }; }
  function foes(V) { var L = []; if (V.er) for (var i = 0; i < 16; i++) if (V.er[i]) L.push({ i: i, t: V.et[i], h: V.hp[i], x: V.ex[i], y: V.ey[i], v1: V.v1[i], v4: V.v4[i] }); return L; }
  function foeName(lv, t) { return (CT.FOE[lv] && CT.FOE[lv][t]) || CT.FOE.c[t]; }
  // 面に置いてある武器・気をつける所（同じ物が続くときは1つに）
  var cacheL = {};
  function list(lv) {
    if (cacheL[lv]) return cacheL[lv]; var d = CD[lv], I = [], H = [], v = d.t === "v";
    d.e.forEach(function (e) {
      if (e[2] === 2 || e[2] === 3) { I.push({ x: e[0], y: e[1], k: Math.min(6, e[3] & 7), pod: e[2] === 3 }); return; } var f = foeName(lv, e[2]); if (!f || !f[2]) return;
      var p = H[H.length - 1], q = v ? p && p.y - e[1] : p && e[0] - p.x2; for (var i = H.length - 1; i >= 0 && i > H.length - 4; i--) if (H[i].f === f && Math.abs(v ? H[i].y - e[1] : e[0] - H[i].x2) < 200) { H[i].x2 = e[0]; H[i].n++; return; }
      H.push({ x: e[0], x2: e[0], y: e[1], f: f, t: e[2], n: 1 });
    }); return (cacheL[lv] = { I: I, H: H });
  }
  // 先にある物だけ（後ろにはもどれないので，画面の左・下から消えた物は出さない．箱は，画面に出たあと こわれたら消す）
  function ahead(V, q) {
    var c = cam(V), m = me(V); if (D(V).t === "v") { if (q.y > c.y + 236) return false; } else if (q.x < c.x + (q.pod ? 250 : 6)) return false;
    if (q.pod) return D(V).t === "v" ? q.y < c.y : true;
    if (q.k !== undefined) { var on = D(V).t === "v" ? q.y > c.y + 6 : q.x < c.x + 236; if (on && !foes(V).some(function (f) { return f.t === 2 && Math.abs(f.x + c.x - q.x) < 20 && Math.abs(f.y - (D(V).t === "v" ? c.y - 0 : 0) + (D(V).t === "v" ? c.y * 2 : -16) - q.y) < 24; })) return false; } return true;
  }
  function dist(V, q) { var m = me(V); return D(V).t === "v" ? m.y - q.y : q.x - m.x; }
  // ボス：{t 名前, T 的 [{x, y, h, n, shut}]}
  function bossNow(V) {
    if (!play(V) || V.win) return null; var F = foes(V), L = V.lv, T = [], of = function (t, n, h) { F.forEach(function (f) { if (f.t === t) { var k = h ? h(f) : f.h; if (k > 0 && f.h > 0 && f.x > 0) T.push({ x: f.x, y: f.y, h: k, n: n, shut: shut(f.h), i: f.i }); } }); };
    if (L === 0 && V.scr >= 11) { of(16, "砲"); of(17, "まんなか"); } else if (L === 1 && V.scr === 5) { of(10, "ふた"); if (!T.length) of(16, "目玉", function (f) { return f.v1; }); of(8, "砲"); }
    else if (L === 2 && V.scr >= 8) { F.filter(function (f) { return f.t === 21 && f.h < 0xF0; }).forEach(function (f) { T.push({ x: f.x, y: f.y, h: f.h, n: "うで", i: f.i }); }); of(20, "顔", function (f) { return shut(f.h) ? f.v1 : f.h; }); }
    else if (L === 3 && V.scr >= 8) { of(10, "ふた"); if (!T.length) of(28, "頭", function (f) { return f.v4; }); of(8, "砲"); } else if (L === 4) { of(20, "円ばん"); if (!T.length) of(18, "戦車"); } else if (L === 5) of(19, "大男"); else if (L === 6 && V.scr >= 12) { of(22, "とびら"); of(23, "砲"); }
    else if (L === 7) { of(16, "口"); if (V.scr >= 9) { of(22, "心ぞう"); of(21, "たまご"); } }
    return T.length ? { T: T, mid: L === 4 && T[0].n === "戦車" || L === 7 && T[0].n === "口" } : null;
  }
  function near(V) { var m = me(V), L = (save.d[V.lv] || []), best = null; if (D(V).t === "b") return null; L.forEach(function (q) { var d = dist(V, { x: q[0], y: q[1] }); if (d < 24 || d > 330) return; var n = L.filter(function (p) { return Math.abs(p[0] - q[0]) < 90 && Math.abs(p[1] - q[1]) < (D(V).t === "v" ? 90 : 300); }).length; if (!best || n > best.n) best = { n: n, d: d, x: q[0], y: q[1] }; }); return best; }

  function update(V, first) {
    if (first) { lastSt = V.st; lastLives = V.lives; lastW = V.wp; lastLv = V.lv; born = 0; }
    var S = save.set;
    if (play(V)) {
      if (V.lv > save.max) { save.max = V.lv; keep(); } if (V.lv !== lastLv) { lastLv = V.lv; lastW = V.wp; pick = bpick = -1; hint = 0; }
      if (V.st === 2 && lastSt === 1 && !first && !V.two) {          // たおれた所を書きとめる（2人のときは書かない）
        var L = save.d[V.lv] = save.d[V.lv] || [], m = D(V).t === "b" ? { x: V.scr, y: 0 } : me(V); L.push([Math.round(m.x), Math.round(m.y)]); if (L.length > 60) L.shift(); save.n = (save.n || 0) + 1; keep();
      }
      if (V.st === 1) { if (lastSt !== 1) born = 8; if (S.keep && born && V.wp === 0 && lastW && !V.two) { DS.write(0xAA, lastW); kept = 30; born = 0; } else if (born) { born--; if (V.wp) { lastW = V.wp; born = 0; } } else lastW = V.wp; }
      if (S.life && V.lives < 2 && V.rt === 4) DS.write(0x32, 2);
      lastSt = V.st; lastLives = V.lives;
    } else if (!inGame(V) && V.mode !== 4) { lastW = 0; sent = -1; }
    if (V.mode === 4 && V.sub >= 3 && S.from && V.from !== S.from && !V.demo) DS.write(0x7EA, S.from);      // 題名のあとの話の間に「はじめる面」をわたす（ゲーム自身の面えらびと同じ番地）
  }

  // ---- 絵 ----
  function chrs() { if (!chr && window.CHR) { var s = atob(CHR); chr = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) chr[i] = s.charCodeAt(i); } return chr; }
  function chunk(lv, cx, cy, z) {
    var s = size(lv), cw = Math.min(256, s.w - cx * 256), ch = Math.min(256, s.h - cy * 256), im = DS.img.tiles; if (cx < 0 || cy < 0 || cw <= 0 || ch <= 0 || !im || !im.width) return null;
    return K.cache("m" + [lv, cx, cy, z], cw * z, ch * z, function (g) { g.scale(z, z); g.imageSmoothingEnabled = z < 0.34; var m = CD[lv].m; for (var y = 0; y < ch / 16; y++) for (var x = 0; x < cw / 16; x++) { var b = m[cy * 16 + y].charCodeAt(cx * 16 + x) - 0x4E00; g.drawImage(im, (b & 63) * 16, (b >> 6) * 16, 16, 16, x * 16, y * 16, 16.3, 16.3); } }, z < 0.34 ? 4 : 3);
  }
  function land(lv, x, y, w, h, dx, dy, z) { for (var cy = Math.max(0, Math.floor(y / 256)); cy * 256 < y + h; cy++) for (var cx = Math.max(0, Math.floor(x / 256)); cx * 256 < x + w; cx++) { var c = chunk(lv, cx, cy, z); if (c) K.draw(c, dx + (cx * 256 - x) * z, dy + (cy * 256 - y) * z); } }
  // 上の画面の背景そのもの（基地とボス）．画面の並び 2KB を ときどき読んで描く
  function live(V) {
    var key = V.lv + "." + V.scr; if (ntFor !== key) { nt = null; ntFor = key; } if (DS.tick - ntAt > 6 || DS.tick < ntAt) { ntAt = DS.tick; DS.read(0x12000, 0x800, function (a) { if (a && ntFor === key) nt = paint(a, DS.V); }); } return nt;
  }
  function paint(a, V) {
    var C = chrs(); if (!C || !V.chr || !V.pal) return null; var c = document.createElement("canvas"); c.width = 256; c.height = 240; var g = c.getContext("2d"), im = g.createImageData(256, 240), d = im.data, hs = V.hs + (V.ctrl & 1) * 256, vs = V.vs % 240, vert = D(V).t === "v", x, y;
    for (y = 0; y < 240; y++) { var ty = vs + y, N = 0; if (ty >= 240) { ty -= 240; } var fy = ty & 7, r = ty >> 3; for (x = 0; x < 256; x++) { var tx = hs + x & 511, p = vert ? 0 : tx > 255 ? 1024 : 0, q = tx & 255, t = a[p + r * 32 + (q >> 3)], o = V.chr[4 + (t >> 6)] * 1024 + (t & 63) * 16 + fy, b = 7 - (q & 7), v = C[o] >> b & 1 | (C[o + 8] >> b & 1) << 1, k = 15; if (v) { var at = a[p + 960 + (r >> 2) * 8 + (q >> 5)] >> ((r & 2) * 2 + (q >> 3 & 2)) & 3; k = V.pal[at * 4 + v] & 63; } var z = (y * 256 + x) * 4, u = RGB[k]; d[z] = u[0]; d[z + 1] = u[1]; d[z + 2] = u[2]; d[z + 3] = 255; } }
    g.putImageData(im, 0, 0); return c;
  }
  function oam(V, X, Y, z, hud) {      // 上の画面の人物をそのまま小さく
    var C = chrs(), P = V.pal; if (!V.oam || !V.chr || !C || !P) return; var g = DS.g;
    for (var n = 63; n >= 0; n--) { var y = V.oam[n * 4], t = V.oam[n * 4 + 1], a = V.oam[n * 4 + 2], x = V.oam[n * 4 + 3]; if (y > 230 || y < 30) continue; var o = V.chr[(t & 1) * 4 + (t >> 6)] * 1024 + (t & 62) * 16, p = 16 + (a & 3) * 4; if (o + 32 > C.length) continue;
      var im = tall(o, [P[p + 1] & 63, P[p + 2] & 63, P[p + 3] & 63]); g.save(); g.translate(X(x) + (a & 64 ? 8 * z : 0), Y(y + 1) + (a & 128 ? 16 * z : 0)); g.scale(a & 64 ? -1 : 1, a & 128 ? -1 : 1); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, 8 * z + 0.2, 16 * z + 0.2); g.restore(); }
  }
  function tall(o, c) { return K.cache("o" + o + "." + c, 8, 16, function (g) { for (var h = 0; h < 2; h++) for (var y = 0; y < 8; y++) { var A = chr[o + h * 16 + y], B = chr[o + h * 16 + 8 + y]; for (var x = 0; x < 8; x++) { var v = A >> (7 - x) & 1 | (B >> (7 - x) & 1) << 1; if (v) { g.fillStyle = "#" + HEX[c[v - 1]]; g.fillRect(x, h * 8 + y, 1, 1); } } } }, 1); }
  // 武器の印：丸い札に，ゲームの字と同じ赤
  function tag(k, x, y, d, pod) { var g = DS.g; g.beginPath(); g.arc(x, y, d, 0, 7); g.fillStyle = k === 3 ? "#ffe23c" : k > 4 ? "#a8e8ff" : "#fff4e0"; g.fill(); g.lineWidth = Math.max(1, d * 0.18); g.strokeStyle = pod ? "#1a5ad8" : "#c01810"; g.stroke(); if (k === 6) K.spr("wX", x, y, d * 1.5 / 24, { c: 1 }); else K.t("RMFSLB"[k], x, y - d * 0.78, d * 1.5, "#a01008", { a: "c", b: 900 }); }
  function bang(x, y, d) { var g = DS.g; g.beginPath(); g.moveTo(x, y - d); g.lineTo(x + d, y + d * 0.8); g.lineTo(x - d, y + d * 0.8); g.closePath(); g.fillStyle = "#ffb400"; g.fill(); g.lineWidth = 1; g.strokeStyle = "#201000"; g.stroke(); g.fillStyle = "#201000"; g.fillRect(x - d * 0.13, y - d * 0.4, d * 0.26, d * 0.62); g.fillRect(x - d * 0.13, y + d * 0.36, d * 0.26, d * 0.24); }
  function skull(x, y, d, n) { var g = DS.g; g.beginPath(); g.arc(x, y - d * 0.15, d * 0.8, 0, 7); g.rect(x - d * 0.45, y + d * 0.3, d * 0.9, d * 0.6); g.fillStyle = "#fff"; g.fill(); g.strokeStyle = "#a01010"; g.lineWidth = 1; g.stroke(); g.fillStyle = "#a01010"; g.beginPath(); g.arc(x - d * 0.32, y - d * 0.1, d * 0.2, 0, 7); g.arc(x + d * 0.32, y - d * 0.1, d * 0.2, 0, 7); g.fill(); if (n > 1) K.t("×" + n, x + d, y - d * 0.6, d * 1.3, "#fff", { o: "#a01010", ow: 2.5 }); }
  function groups(lv) { var v = CD[lv].t === "v", o = []; (save.d[lv] || []).forEach(function (q) { var p = o.filter(function (r) { return Math.abs(r.x - q[0]) < 90 && Math.abs(r.y - q[1]) < (v ? 90 : 300); })[0]; if (p) { p.n++; } else o.push({ x: q[0], y: q[1], n: 1 }); }); return o; }

  // ---- しんげき：面の地図 ----
  function win(V, x0, y0, W, H, z) {
    var g = DS.g, d = D(V), s = size(V.lv), w = W / z, h = H / z, c = cam(V), v = d.t === "v", B = bossNow(V), b = B && !B.mid, x, y; if (b) { z = 0.72; w = W / z; h = H / z; } x = b ? Math.max(0, Math.min(s.w - w, c.x + 128 - w / 2)) : v ? 0 : Math.max(0, Math.min(s.w - w, b ? c.x + 128 - w / 2 : c.x - 24)); if (b) { if (v) x = 128 - w / 2; var ys = B.T.map(function (q) { return v ? c.y + q.y : q.y - 16; }).concat(V.lv === 5 ? [me(V).y] : []), lo = Math.min.apply(0, ys), hi = Math.max.apply(0, ys); y = Math.max(v ? c.y : 0, Math.min((v ? c.y + 240 : s.h) - h, (lo + hi) / 2 - h / 2)); } else y = v ? Math.max(0, Math.min(s.h - h, c.y + 240 - h)) : (s.h - h) / 2; var X = function (q) { return x0 + (q - x) * z; }, Y = function (q) { return y0 + (q - y) * z; }, t = DS.tick, L = list(V.lv);
    K.box(x0 - 2, y0 - 2, W + 4, H + 4, 4, "#000", "#c8a850", 2); g.save(); K.path(g, x0, y0, W, H, 2); g.clip(); land(V.lv, Math.max(0, x), Math.max(0, y), w, Math.min(h, s.h), X(Math.max(0, x)), Y(Math.max(0, y)), z);
    if (V.lv === 4 && B || V.lv === 7 && B && B.mid) { var n = live(V); if (n) { g.imageSmoothingEnabled = false; g.drawImage(n, 0, 16, 256, 224, X(c.x), Y(0), 256 * z, 224 * z); } }
    oam(V, function (q) { return X(c.x + q); }, function (q) { return Y(v ? c.y + q : q - 16); }, z);
    g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 1; if (v) g.strokeRect(x0 + 0.5, Y(c.y) + 0.5, W - 1, 240 * z - 1); else g.strokeRect(X(c.x) + 0.5, y0 + 0.5, 256 * z - 1, H - 1);
    groups(V.lv).forEach(function (q) { var u = X(q.x), r = Y(q.y); if (u > x0 - 8 && u < x0 + W + 8 && r > y0 - 9 && r < y0 + H + 9) skull(u, Math.max(y0 + 7, Math.min(y0 + H - 8, r)), 5.5, q.n); });
    L.H.forEach(function (q) { if (!ahead(V, q) || dist(V, q) < 110 && !v || v && q.y > c.y) return; var u = X((q.x + q.x2) / 2), r = Y(q.y); if (u > x0 + W + 6 || r < y0 - 8) return; bang(u, Math.max(y0 + 9, Math.min(y0 + H - 7, r - 4)), 6 + (t >> 3 & 1)); });
    L.I.forEach(function (q) { if (!ahead(V, q)) return; var u = X(q.x), r = Y(q.y); if (u > x0 + W + 9 || r < y0 - 9 || r > y0 + H + 9) return; tag(q.k, Math.max(x0 + 8, Math.min(x0 + W - 8, u)), Math.max(y0 + 9, Math.min(y0 + H - 9, r - (q.pod ? 0 : 15 * z) + Math.sin(t * 0.25 + q.x) * 1.2)), 7.5, q.pod); });
    foes(V).forEach(function (f) { if (f.h > 1 && f.h < 0xF0 && !(B && B.T.some(function (q) { return q.i === f.i; }))) hp(X(c.x + f.x), Y(v ? c.y + f.y : f.y - 16) - 16 * z, f.h, 9); }); if (B) B.T.forEach(function (q) { var u = Math.max(x0 + 12, Math.min(x0 + W - 12, X(c.x + q.x))), r = Y(v ? c.y + q.y : q.y - 16); mark(u, Math.max(y0 + 8, Math.min(y0 + H - 8, r)), q, b ? 8.5 : 11); });
    var m = me(V); K.arrow(g, X(m.x), Math.max(y0 + 6, Y(m.y) - 20 * z - 6 + (t >> 1 & 1) * 1.5), 1.57, 5.5, "#ffe23c"); if (V.two && !V.go2) { m = me(V, 1); K.arrow(g, X(m.x), Math.max(y0 + 6, Y(m.y) - 20 * z - 6), 1.57, 5.5, "#ff6a5a"); } g.restore();
  }
  function hp(x, y, n, z) { K.t("" + n, x, y - z * 0.5, z, "#fff", { a: "c", o: "#a01010", ow: 3, b: 900 }); }
  function mark(x, y, q, z) { var t = DS.tick, g = DS.g; if (q.shut) { g.beginPath(); g.arc(x, y, z - 1, 0, 7); g.fillStyle = "rgba(20,20,20,.75)"; g.fill(); g.strokeStyle = "#b8b8b8"; g.lineWidth = 1.2; g.stroke(); K.t("閉", x, y - z * 0.55, z + 0.5, "#e8e8e8", { a: "c", w: z * 2 }); return; } g.strokeStyle = t >> 2 & 1 ? "#ffe23c" : "#ff3a1a"; g.lineWidth = 1.8; g.beginPath(); g.arc(x, y, z + (t >> 1 & 1), 0, 7); g.stroke(); hp(x, y, q.h, z + 1); }

  // ---- しんげき：基地 ----
  // 弾が奥の壁に届く所は，立つ所の左右のずれの 0.4 倍．高さは しせいで決まる（立つ 104，ふせる 116，とぶ 88．capture で数えた）
  function spot(q) { var x = Math.max(44, Math.min(212, 128 + (q.x - 128) * 2.5)); return { x: x, p: q.y >= 110 ? 1 : q.y < 96 ? 2 : 0 }; } var POSE = ["立って 打つ", "ふせて 打つ", "とんで 打つ"], PS = ["立つ", "ふせる", "とぶ"];
  function aim(V) { var F = foes(V), C = F.filter(function (f) { return f.t === 20 && f.h > 0 && f.h < 0xF0; }), T = F.filter(function (f) { return f.t === 19 && f.h > 0 && f.h < 0xF0; }), all = F.filter(function (f) { return f.t === 20; }), by = function (a, b) { return Math.abs(spot(a).x - V.x) - Math.abs(spot(b).x - V.x); }; C.sort(by); T.sort(by); return { core: C[0], tur: T[0], all: all, C: C, T: T }; }
  function room(V, x0, y0, z) {
    var g = DS.g, n = live(V), W = 200 * z, H = 168 * z, X = function (q) { return x0 + (q - 28) * z; }, Y = function (q) { return y0 + (q - 36) * z; }, B = bossNow(V), A = aim(V), t = DS.tick;
    if (V.scr >= CD[V.lv].n - 1) { z = H / 224; X = function (q) { return x0 + (W - 256 * z) / 2 + q * z; }; Y = function (q) { return y0 + (q - 16) * z; }; } K.box(x0 - 2, y0 - 2, W + 4, H + 4, 4, "#000", "#c8a850", 2); g.save(); K.path(g, x0, y0, W, H, 2); g.clip(); if (n) { g.imageSmoothingEnabled = false; g.drawImage(n, 0, 0, 256, 240, X(0), Y(0), 256 * z, 240 * z); } oam(V, X, Y, z);
    if (B) B.T.forEach(function (q) { mark(X(q.x), Y(q.y), q, 11); });
    else if (V.clr !== 1 && V.clr !== 128) {
      A.T.concat(A.C).forEach(function (f) { mark(X(f.x), Y(f.y), { h: f.h }, 8); }); A.all.forEach(function (f) { if (f.h >= 0xF0) mark(X(f.x), Y(f.y), { shut: 1 }, 8); });
      var f = A.core || A.tur || A.all[0]; if (f) { var s = spot(f), u = X(s.x), r = Y(188); g.strokeStyle = "#ffe23c"; g.lineWidth = 1.5; g.setLineDash && g.setLineDash([4, 3]); g.beginPath(); g.moveTo(u, r - 4); g.lineTo(X(f.x), Y(f.y) + 10); g.stroke(); g.setLineDash && g.setLineDash([]); g.beginPath(); g.ellipse(u, r, 13 + (t >> 2 & 1), 5, 0, 0, 7); g.fillStyle = "rgba(255,226,60,.55)"; g.fill(); g.stroke(); K.t(PS[s.p], Math.max(x0 + 18, Math.min(x0 + W - 18, u)), r - 20, 12.5, "#fff", { a: "c", o: "#a01010", ow: 3.5 }); }
    } else K.arrow(g, X(128), Y(150) + (t >> 1 & 1) * 3, -1.57, 15, "#5af08a");
    g.restore();
  }
  function strip(x, y, w, h, a, b, col, art) {
    K.box(x, y + 1.5, w, h, 5, "rgba(0,0,0,.5)"); K.box(x, y, w, h, 5, col, "#ffe8a8", 1.6); var q = 8; if (art !== undefined && art !== "") { if (typeof art === "number") { tag(art, x + 18, y + h / 2, 11); q = 36; } else if (art === "!") { bang(x + 18, y + h / 2, 10); q = 36; } else if (art === "skull") { skull(x + 17, y + h / 2, 10); q = 36; } else if (ART[art]) { K.spr(art, x + 18, y + h / 2, Math.min(1.3, (h - 6) / ART[art][3], 28 / ART[art][2]), { c: 1 }); q = 36; } }
    if (h > 40) { K.t(a, x + q, y + 4, 15.5, "#fff", { w: w - q - 6, o: "rgba(0,0,0,.5)", ow: 2.5 }); K.p(b, x + 8 + (h > 64 ? 0 : q - 8), y + 24, w - (h > 64 ? 14 : q + 6), h - 27, 12.5, "#fff", { lh: 1.16 }); return; }
    var tw = Math.min(b ? w * 0.46 : w - q - 6, K.tw(a, 17)); K.t(a, x + q, y + h / 2 - 9, 17, "#fff", { w: tw + 1, o: "rgba(0,0,0,.5)", ow: 2.5 }); if (b) K.p(b, x + q + tw + 9, y + 2, w - q - tw - 15, h - 4, 13, "#fff", { v: "m", lh: 1.12 });
  }
  var RED = "#b01810", GRN = "#1a6a34", BLU = "#1a4a8a", ORG = "#a85a08", PUR = "#6a1a7a";
  function where(V, q) { var d = dist(V, q), m = me(V); if (D(V).t === "v") { var dx = q.x - m.x; return DS.tr("上") + (Math.abs(dx) > 40 ? DS.tr(dx < 0 ? "の 左" : "の 右") : ""); } var n = Math.round(d / 16); return DS.lang === "ja" ? "右へ" + n + "歩" : n + " steps right"; }
  function coach(V) {
    if (!play(V)) {
      var S = save.set, fr = S.from ? DS.tr("はじめる面：") + (S.from + 1) + " " + DS.tr(ST[S.from].n) : "";
      if (V.demo || V.mode < 2 || V.mode === 2) return ["START で はじまる", fr || "2人 いっしょにも 遊べる", RED, "bill"]; if (V.mode === 3) return ["出発！", fr, RED, "bill"]; if (V.mode === 4) return ["はじまりの 話", fr || "START で とばせる", BLU, "bill"]; if (V.mode !== 5) return ["おわりの 話", "最後まで おつかれさま", PUR, "wX"];
      if (V.rt === 11 || V.rt === 5 || V.rt === 6) return ["ゲームオーバー", V.rt === 6 ? "CONTINUE は 同じ 面の はじめから．のこり " + V.cont + "回" : "「とっくん」に たおれた 所が 残っている", RED, "skull"]; if (V.rt === 7) return ["ゲームオーバー", "題名に もどる", RED, "skull"]; if (V.rt >= 8) return ["ボスを たおした！", "つぎの 面へ", GRN, "wX"]; return [stg(V.lv) + " " + DS.tr((ST[V.lv] || ST[0]).n), (ST[V.lv] || ST[0]).t, BLU, "bill"];
    }
    if (V.pause) return ["ポーズ中", "ちずを ゆっくり 見よう", BLU, "bill"]; if (V.win) return ["ボスを たおした！", "つぎの 面へ", GRN, "wX"]; if (V.st === 2) { var g0 = near(V); return ["やられた！", "ここを おぼえた．つぎは 手前で 知らせる", RED, "skull"]; } if (kept > 0) { kept--; return ["武器を もどした", "「とっくん」の 設定", BLU, "wS"]; }
    var B = bossNow(V), d = D(V); if (B) { var open = B.T.filter(function (q) { return !q.shut; }), q = open[0]; if (B.mid) return [DS.tr(B.T[0].n === "口" ? "大きな口" : "戦車") + (q ? " " + DS.tr("あと") + q.h + DS.tr("発") : DS.tr("が いる")), foeName(V.lv, V.lv === 7 ? 16 : 18)[1], PUR, V.lv === 7 ? "mouth" : "!"];
      var main = { 0: "まんなか", 1: "目玉", 2: "顔", 3: "頭", 4: "円ばん", 5: "大男", 6: "とびら", 7: "心ぞう" }[V.lv], s = open.filter(function (q) { return q.n === main; })[0] || q, gate = (V.lv === 1 || V.lv === 3) && B.T.some(function (q) { return q.n === "ふた"; }), left = B.T.filter(function (q) { return q.n === "ふた"; }).length; if (V.lv === 2 && open.some(function (q) { return q.n === "うで"; })) { s = open.filter(function (q) { return q.n === "うで"; })[0]; }
      var tip = ST[V.lv].b[2][gate ? 1 : V.lv === 2 && s && s.n === "顔" ? 1 : V.lv === 1 || V.lv === 3 ? (V.lv === 1 ? 2 : 1) : 0]; return gate ? [DS.tr("ふた のこり ") + left, tip, PUR, ""] : s ? [DS.tr(s.n) + " " + DS.tr("あと") + s.h + DS.tr("発"), tip, PUR, ST[V.lv].b[1]] : [ST[V.lv].b[0], tip, PUR, ST[V.lv].b[1]]; }
    if (d.t === "b") {
      if (V.clr === 1 || V.clr === 128) return ["奥へ！", "↑を おしたまま 進む", GRN, "bill"]; if (V.scr >= d.n - 1) return [ST[V.lv].b[0], ST[V.lv].b[2][0], PUR, ""]; var A = aim(V), f = A.core || A.tur || A.all[0]; if (!f) return ["つぎの 部屋へ", "↑を おしたまま 進む", GRN, "bill"];
      var s2 = spot(f), dx = s2.x - V.x; return [A.core ? "的を ねらう" : A.tur ? "先に 砲を こわす" : "的が 開くのを 待つ", (Math.abs(dx) > 12 ? DS.tr(dx < 0 ? "左へ 動いて " : "右へ 動いて ") : DS.tr("ここで ")) + DS.tr(POSE[s2.p]) + SEP + DS.tr(A.core || A.tur ? "黄色い まるの 所" : "兵士の 弾を よけながら"), A.core ? RED : ORG, "bill"];
    }
    var L = list(V.lv), n = near(V), I = L.I.filter(function (q) { return ahead(V, q) && dist(V, q) > -30; }).sort(function (a, b) { return dist(V, a) - dist(V, b); })[0], H = L.H.filter(function (q) { return dist(V, q) > -20 && dist(V, q) < (d.t === "v" ? 230 : 300); }).sort(function (a, b) { return dist(V, a) - dist(V, b); })[0], t = DS.tick;
    if (n && (n.n > 1 || t >> 5 & 1)) return ["この先で " + n.n + "回 やられた", H ? H.f[1] : "あわてず 止まって，敵を 先に 打つ", RED, "skull"]; if (I && dist(V, I) < 250 && (!H || t % 90 < 45)) { var w = V.wp & 15, bad = w === 3 && (I.k === 1 || I.k === 2 || I.k === 4); return [(I.pod ? DS.tr("飛んでくる ") : DS.tr("箱の中は ")) + DS.tr(IT[I.k][0]), bad ? "いまの Sの 方が 頼れる．取らない 手も ある" : where(V, I) + SEP + DS.tr(IT[I.k][1]), bad ? BLU : GRN, I.k]; }
    if (H) return [H.f[0], H.f[1], ORG, "!"]; if (I) return [DS.tr("つぎの 武器は ") + DS.tr(IT[I.k][0]), where(V, I) + SEP + DS.tr(IT[I.k][1]), GRN, I.k];
    return [stg(V.lv) + " " + DS.tr(ST[V.lv].n), V.scr >= d.n - 2 || d.t === "h" && V.scr >= d.n - 3 ? DS.tr("もうすぐ ") + DS.tr(ST[V.lv].b[0]) : ST[V.lv].t, BLU, "bill"];
  }
  function gun(V, x, y, w, h) {      // いまの武器・残り・次に増える得点
    var on = inGame(V), k = on ? V.wp & 15 : 0, W = WP[k] || WP[0], low = on && V.lives === 0; K.box(x, y, w, h, 5, "#20261a", "#c8a850", 1.6); K.box(x + 4, y + 4, 40, 26, 3, "#000", "#5a6a3a", 1); if (W.a) K.spr(W.a, x + 24, y + 17, 1.45, { c: 1 }); else K.spr("bill", x + 24, y + 17, 0.72, { c: 1 });
    K.t(W.n, x + 49, y + 4, 14, "#ffe23c", { w: w - 54 - (on && V.wp & 16 ? 18 : 0) }); K.t(W.s, x + 49, y + 19.5, 10.5, "#e0ecd0", { w: w - 54 }); if (on && V.wp & 16) tag(0, x + w - 12, y + 12, 7.5); var q = y + 34;
    K.t("のこり", x + 6, q + 2, 10, "#c8d0b8", { w: 32 }); K.t(on ? "" + V.lives : "-", x + 40, q - 2, 16, low ? "#ff5a3a" : "#fff", { w: 26 }); K.t("1UP", x + 68, q + 2, 10, "#c8d0b8"); K.t(on ? Math.max(0, V.up - V.score) * 100 + DS.tr("点で") : "-", x + w - 6, q, 12.5, "#8ae8ff", { a: "r", w: w - 98 });
    if (on && V.inv > 3) K.t("むてき中！", x + 68, q + 11.5, 9.5, "#8ae8ff", { w: w - 72 }); else if (save.set.keep || save.set.life) K.t("練習の 設定 中", x + 6, q + 12, 9.5, "#ffb400", { w: w - 12 });
  }
  function next(V, x, y, w, h, n) {      // この先の武器
    var on = play(V) && D(V).t !== "b", L = on ? list(V.lv).I.filter(function (q) { return ahead(V, q) && dist(V, q) > -30; }).sort(function (a, b) { return dist(V, a) - dist(V, b); }) : []; K.box(x, y, w, h, 5, "#20261a", "#c8a850", 1.6); K.t("この先の 武器", x + 7, y + 4, 12, "#ffe23c", { w: w - 14 });
    if (!on) { K.p("カプセルと 箱の 中身が 前もって 分かる", x + 8, y + 22, w - 16, h - 26, 12, "#e0ecd0", { lh: 1.2 }); return; } if (!L.length) { K.p("この面には もう ない．いまの 武器を 大事に", x + 8, y + 22, w - 16, h - 26, 12, "#e0ecd0", { lh: 1.2 }); return; }
    L.slice(0, n).forEach(function (q, i) { var r = y + 20 + i * (h - 22) / n, a = DS.tr(IT[q.k][0]); tag(q.k, x + 15, r + 7, 7, q.pod); K.t(a + (q.pod ? " " + DS.tr("飛ぶ") : ""), x + 27, r, 12, "#fff", { w: 48 }); K.t(where(V, q), x + w - 6, r + 0.5, 11, "#a8e8a0", { a: "r", w: w - 84 }); });
  }
  function cur(V) { return inGame(V) && V.lv < 8 ? V.lv : 0; }
  function title(V) { var g = DS.g, L = cur(V), d = CD[L], on = inGame(V) && V.rt !== 5 && V.rt !== 6 && V.rt !== 7 && V.rt !== 11;
    if (on) { K.box(2, 2, 316, 108, 4, "#000", "#c8a850", 2); g.save(); K.path(g, 4, 4, 312, 104, 2); g.clip(); var u = (Math.sin(DS.tick / 90 - 1.5) + 1) / 2; if (d.t === "h") land(L, u * (d.n * 256 - 672), 0, 672, 224, 4, 4, 0.464); else if (d.t === "v") land(L, 0, (1 - u) * (size(L).h - 86), 256, 86, 4, 4, 1.22); else { for (var i = 0; i < d.n - 1; i++) { var c = d.r[i], a = 14 + i * 38 + (d.n > 7 ? 0 : 55); K.box(a, 52, 34, 40, 3, L === 1 ? "#701810" : "#1a5a2a", "#c8a850", 1.2); K.t("" + (i + 1), a + 17, 55, 12, "#fff", { a: "c" }); c.g.slice(0, 2).forEach(function (k, j) { tag(k, a + 10 + j * 15, 81, 6); }); } } g.restore(); K.t(stg(L) + "  " + DS.tr(ST[L].n), 160, 12, 26, "#ffe23c", { a: "c", o: "#701008", ow: 6, w: 300 }); return; }
    var x = (Math.sin(DS.tick / 120) + 1) * 340; K.box(2, 2, 316, 108, 4, "#000", "#c8a850", 2); g.save(); K.path(g, 4, 4, 312, 104, 2); g.clip(); land(0, x, 0, 680, 224, 4, 4, 0.47); K.spr("bill", 92, 84, 1.1, { c: 1 }); g.restore(); K.t("魂斗羅", 160, 16, 42, "#f84a18", { a: "c", o: "#fff8d0", ow: 6, f: "serif", w: 220, b: 900 }); K.t("作戦本部", 160, 66, 16, "#fff", { a: "c", o: "#701008", ow: 4, w: 200 }); }
  function front(V) {
    var c = coach(V); if (!play(V)) { title(V); strip(2, 112, 316, 34, c[0], c[1], c[2], c[3]); gun(V, 2, 150, 156, 62); next(V, 162, 150, 156, 62, 3); return; }
    var d = D(V), a = stg(V.lv) + " " + DS.tr(ST[V.lv].n); if (d.t === "h" || bossNow(V)&& d.t === "v") { win(V, 4, 4, 312, 104, 0.464); plate(a, 6, 6); strip(2, 112, 316, 34, c[0], c[1], c[2], c[3]); gun(V, 2, 150, 156, 62); next(V, 162, 150, 156, 62, 3); return; }
    if (d.t === "v") { win(V, 4, 4, 102, 206, 0.398); plate(a, 111, 2); strip(110, 21, 208, 62, c[0], c[1], c[2], c[3]); next(V, 110, 87, 208, 60, 3); gun(V, 110, 151, 208, 61); return; }
    room(V, 4, 4, 0.99); var r = d.r[Math.min(V.scr, d.n - 1)], last = V.scr >= d.n - 1, x = 207; K.box(x, 2, 111, 168, 5, "#20261a", "#c8a850", 1.6); K.t(DS.tr(ST[V.lv].n), x + 7, 7, 14, "#ffe23c", { w: 98 }); K.t(last ? "ボスの 部屋" : DS.tr("部屋 ") + (V.scr + 1) + "／" + (d.n - 1), x + 7, 25, 12.5, "#fff", { w: 98 });
    if (!last) { K.t("のこりの的 " + V.cores, x + 7, 42, 12, "#ffb8a0", { w: 98 }); K.box(x + 5, 59, 101, 46, 4, "#12160e"); K.t("落とす武器", x + 10, 62, 10.5, "#c8d0b8", { w: 90 }); if (r.g.length) { r.g.forEach(function (k, i) { tag(k, x + 20 + i * 24, 89, 9); }); K.t("赤い兵士", x + 102, 83, 10.5, "#ff8a7a", { a: "r", w: 98 - 24 * r.g.length - 8 }); } else K.t("なし", x + 10, 81, 13, "#fff"); } else K.p(ST[V.lv].b[2][bossNow(V) && !bossNow(V).T.some(function (q) { return q.n === "ふた"; }) ? (V.lv === 1 ? 2 : 1) : 0], x + 7, 44, 98, 60, 12, "#ffb8a0", { lh: 1.2 });
    gunS(V, x + 5, 109, 101, 57); strip(2, 175, 316, 37, c[0], c[1], c[2], c[3]);
  }
  function gunS(V, x, y, w, h) { var k = V.wp & 15, W = WP[k] || WP[0]; K.box(x, y, w, h, 4, "#12160e"); if (W.a) K.spr(W.a, x + 20, y + 13, 1.2, { c: 1 }); K.t(W.n, x + (W.a ? 38 : 6), y + 6, 12, "#ffe23c", { w: w - (W.a ? 42 : 10) - (V.wp & 16 ? 15 : 0) }); if (V.wp & 16) tag(0, x + w - 9, y + 12, 6.5); K.t(DS.tr("のこり ") + V.lives, x + 6, y + 25, 12, V.lives ? "#fff" : "#ff5a3a", { w: 90 }); K.t("1UP " + Math.max(0, V.up - V.score) * 100 + DS.tr("点で"), x + 6, y + 41, 11, "#8ae8ff", { w: 92 }); }
  function plate(s, x, y) { var w = Math.min(150, K.tw(s, 12) + 12); K.box(x, y, w, 17, 3, "rgba(20,24,10,.85)", "#ffe8a8", 1); K.t(s, x + 6, y + 2.5, 12, "#ffe8a8", { w: w - 11 }); }

  // ---- ちず ----
  function stg(i) { return DS.lang === "ja" ? (i + 1) + "面" : "St." + (i + 1); }
  function known(lv) { return lv <= save.max || peek[lv]; }
  function head(V, lv, pre) {
    K.btn(pre + ":-1", 3, 4, 34, 25, "◀", "#a02818", "#fff", 15); K.btn(pre + ":1", 283, 4, 34, 25, "▶", "#a02818", "#fff", 15); K.box(41, 3, 238, 27, 5, "#f0e8c8", "#a02818", 2); K.t(stg(lv), 50, 8, 17, "#701008", { w: 44 }); K.t(known(lv) ? ST[lv].n : "？？？", 98, 9, 15, "#3a2a10", { w: 110 }); if (play(V) && V.lv === lv) K.t("いま ここ", 272, 10, 13, "#c81a10", { a: "r", w: 60 }); else if (play(V)) K.btn(pre + ":0", 206, 6, 68, 21, "いまの面へ", "#c07010", "#fff", 11);
  }
  function veil(lv, y, h) { K.box(20, y + 20, 280, h - 40, 8, "#20261a", "#c8a850", 2); K.t("まだ 行っていない 面", 160, y + 34, 16, "#ffe23c", { a: "c", w: 250 }); K.btn("peek:" + lv, 90, y + h / 2 - 4, 140, 30, "先に 見る", "#a02818", "#fff", 15); }
  function map(V) {
    var lv = pick >= 0 ? pick : cur(V), d = CD[lv], g = DS.g, t = DS.tick, on = play(V) && V.lv === lv; head(V, lv, "mv"); if (!known(lv)) { K.box(1, 33, 318, 179, 4, "#0c100a", "#c8a850", 1.2); veil(lv, 33, 179); return; }
    if (d.t === "b") return rooms(V, lv, on); var s = size(lv), L = list(lv), v = d.t === "v", P = [], R, z, n; K.box(1, 33, 318, 158, 4, "#0c100a", "#c8a850", 1.2);
    if (v) { n = 4; var seg = s.h / n; z = Math.min(150 / seg, 77 / 256); for (var i = 0; i < n; i++) P.push({ sx: 0, sy: s.h - (i + 1) * seg, w: 256, h: seg, x: 5 + i * 79, y: 37 + (150 - seg * z) / 2 }); }
    else { n = d.n > 15 ? 4 : 3; R = Math.ceil(d.n / n); z = Math.min(312 / (R * 256), (152 - (n - 1) * 3) / (224 * n)); for (i = 0; i < n; i++) P.push({ sx: i * R * 256, sy: 0, w: Math.min(R * 256, s.w - i * R * 256), h: 224, x: 160 - R * 128 * z, y: 36 + (152 - n * 224 * z - (n - 1) * 3) / 2 + i * (224 * z + 3) }); }
    P.forEach(function (p, i) { g.save(); g.beginPath(); g.rect(p.x, p.y, p.w * z, p.h * z); g.clip(); land(lv, p.sx, p.sy, p.w, p.h, p.x, p.y, z); g.restore(); if (v) { K.arrow(g, p.x + 38.5, 40, -1.57, 4, "#ffe23c"); } });
    var at = function (q) { for (var i = 0; i < P.length; i++) { var p = P[i]; if (q.x >= p.sx && q.x < p.sx + p.w && q.y >= p.sy - (v ? 0 : 99) && q.y < p.sy + p.h + (v ? 0 : 99)) return [p.x + (q.x - p.sx) * z, Math.max(p.y + 5, Math.min(p.y + p.h * z - 5, p.y + (q.y - p.sy) * z))]; } return null; };
    L.H.forEach(function (q) { var a = at({ x: (q.x + q.x2) / 2, y: q.y }); if (a) bang(a[0], a[1], 4.5); }); groups(lv).forEach(function (q) { var a = at(q); if (a) skull(a[0], a[1], 5, q.n); }); L.I.forEach(function (q, i) { var a = at(q); if (a) tag(q.k, a[0], a[1], 6.2, q.pod); });
    if (on) { var a = at(me(V)); if (a) { g.strokeStyle = t >> 1 & 1 ? "#ffe23c" : "#ff3a1a"; g.lineWidth = 2.2; g.beginPath(); g.arc(a[0], a[1], 8, 0, 7); g.stroke(); K.arrow(g, a[0], a[1] - 12, 1.57, 5, "#ffe23c"); } }
    legend(193);
  }
  function legend(y) { K.box(1, y, 318, 20, 4, "#20261a", "#c8a850", 1); tag(3, 12, y + 10, 6); K.t("箱の中身", 21, y + 4, 11, "#fff", { w: 52 }); tag(1, 86, y + 10, 6, 1); K.t("飛ぶカプセル", 95, y + 4, 11, "#fff", { w: 70 }); bang(178, y + 10, 5.5); K.t("気をつける", 187, y + 4, 11, "#fff", { w: 56 }); skull(254, y + 10, 5.5); K.t("やられた所", 263, y + 4, 11, "#fff", { w: 54 }); }
  function rooms(V, lv, on) {
    var d = CD[lv], n = d.n - 1, c = n > 5 ? 4 : 3, rows = Math.ceil((n + (n > 5 ? 0 : 1)) / c), w = 318 / c, h = 158 / rows; for (var i = 0; i < n; i++) { var r = d.r[i], x = 1 + i % c * w, y = 33 + (i / c | 0) * h, cur = on && V.scr === i, dn = (save.d[lv] || []).filter(function (q) { return q[0] === i; }).length; K.box(x + 1, y, w - 2, h - 2, 4, lv === 1 ? "#3a1410" : "#123018", cur ? "#ffe23c" : "#c8a850", cur ? 2.6 : 1.2); K.t(DS.tr("部屋 ") + (i + 1), x + 7, y + 4, 11, cur ? "#ffe23c" : "#fff", { w: 50 }); if (dn) skull(x + w - 14 - (dn > 1 ? 10 : 0), y + 11, 5, dn);
      var z = Math.min((w - 12) / 88, (h - 40) / 52), ox = x + w / 2 - 128 * z, oy = y + 17 - 72 * z; K.box(ox + 88 * z, oy + 73 * z, 80 * z, 50 * z, 2, lv === 1 ? "#701810" : "#1a5a2a", "#000", 1);
      r.e.forEach(function (e) { if (e[2] === 20) { var g = DS.g, p = PS[spot({ x: e[0], y: e[1] }).p]; g.beginPath(); g.arc(ox + e[0] * z, oy + e[1] * z, e[3] & 8 ? 6.5 : 4.5, 0, 7); g.fillStyle = "#ff5a3a"; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.4; g.stroke(); } else if (e[2] === 19) K.box(ox + e[0] * z - 3.5, oy + e[1] * z - 3.5, 7, 7, 1, "#c8c8c8", "#000", 1); });
      var C = r.e.filter(function (e) { return e[2] === 20; }), ps = {}; C.forEach(function (e) { ps[PS[spot({ x: e[0], y: e[1] }).p]] = 1; }); K.t(Object.keys(ps).map(DS.tr).join("・"), x + 6, y + h - 17, 11, "#ffe23c", { w: w - 14 - r.g.length * 15 }); r.g.forEach(function (k, j) { tag(k, x + w - 11 - j * 15, y + h - 11, 6); }); }
    if (n <= 5) { x = 1 + n % c * w; y = 33 + (n / c | 0) * h; K.box(x + 1, y, w - 2, h - 2, 4, "#2a1030", on && V.scr >= n ? "#ffe23c" : "#c8a850", 1.4); K.t("ボス", x + 7, y + 4, 12, "#ffb8e8"); K.p(ST[lv].b[0], x + 7, y + 24, w - 14, h - 28, 14, "#fff"); }
    K.box(1, 193, 318, 20, 4, "#20261a", "#c8a850", 1); var g = DS.g; g.beginPath(); g.arc(11, 203, 4.5, 0, 7); g.fillStyle = "#ff5a3a"; g.fill(); g.strokeStyle = "#fff"; g.stroke(); K.t("こわす的", 19, 197, 11, "#fff", { w: 52 }); K.box(80, 199.5, 7, 7, 1, "#c8c8c8", "#000", 1); K.t("砲", 91, 197, 11, "#fff", { w: 30 }); tag(0, 128, 203, 6); K.t("赤い兵士が 落とす", 137, 197, 11, "#fff", { w: 92 }); K.t("黄色＝しせい", 240, 197, 11, "#ffe23c", { w: 74 });
  }

  // ---- ボス ----
  function boss(V) {
    var lv = bpick >= 0 ? bpick : cur(V), S = ST[lv], g = DS.g, on = play(V) && V.lv === lv, B = on ? bossNow(V) : null; head(V, lv, "bm"); if (!known(lv)) { K.box(1, 33, 318, 179, 4, "#0c100a", "#c8a850", 1.2); veil(lv, 33, 179); return; }
    K.box(2, 34, 124, 130, 5, "#000", "#c8a850", 2); var a = S.b[1], n = B && !B.mid && (lv === 1 || lv === 3 || lv === 4) ? live(V) : null; g.save(); K.path(g, 4, 36, 120, 126, 3); g.clip(); if (n) { g.drawImage(n, 28, 16, 200, 210, 4, 36, 120, 126); } else if (a && ART[a]) K.spr(a, 64, 99, Math.min(118 / ART[a][2], 124 / ART[a][3]), { c: 1 }); else base(lv); g.restore();
    K.t(S.b[0], 134, 35, 18, "#ffe23c", { w: 182 }); var y = 58; if (B && !B.mid) { B.T.slice(0, 7).forEach(function (q, i) { var x = 134 + i % 2 * 93, r = y + (i >> 1) * 15; K.box(x - 2, r - 1, 90, 14, 3, "rgba(0,0,0,.4)"); K.t(q.n, x + 2, r, 11.5, "#fff", { w: 42 }); K.t(q.shut ? "とじている" : DS.tr("あと") + q.h + DS.tr("発"), x + 84, r, 11.5, q.shut ? "#a8a8a8" : "#8ae8ff", { a: "r", w: 42 }); }); }
    else { K.p(HPT[lv], 134, 58, 182, 56, 12.5, "#fff", { lh: 1.25 }); }
    K.box(132, 118, 186, 46, 5, "#20261a", "#8a9a5a", 1.2); K.t("使いたい 武器", 139, 122, 10.5, "#c8d0b8", { w: 80 }); var W = BW[lv]; W[0].forEach(function (k, i) { K.spr(WP[k].a, 153 + i * 34, 148, 1.15, { c: 1 }); }); K.p(W[1], 142 + W[0].length * 34, 136, 172 - W[0].length * 34, 26, 11, "#fff", { v: "m", lh: 1.1 });
    K.box(2, 168, 316, 44, 6, "#f0e8c8", "#a02818", 2); if (!hint) { K.t("攻め方の ヒント", 12, 183, 15, "#701008", { w: 140 }); K.btn("hint", 196, 176, 112, 28, "ヒントを 見る", "#a02818", "#fff", 13); } else { K.t(hint + "／3", 10, 173, 11, "#a02818"); K.p(S.b[2][hint - 1], 38, 171, 206, 38, 13.5, "#3a1a08", { v: "m", lh: 1.15 }); K.btn("hint", 250, 176, 62, 28, hint < 3 ? "つぎ" : "とじる", "#a02818", "#fff", 13); }
  }
  var HPT = ["まんなかは 32発，上の 砲は 16発ずつ", "ふたを 全部 こわすと 目玉が 出る．目玉は 16発", "うでの 先は 16発ずつ，顔は 32発．顔は 口を 開けた 時だけ", "頭は 10発ずつ．当てると 少しの間 当たらなくなる", "32発．現れている 間だけ 当たる", "出てきた ときの 武器で 64〜88発", "とびらは 32発，床の 砲は 8発ずつ", "55発から．持っている 武器が 強いほど ふえる"];
  var BW = [[[3, 1], "近づいて 連打"], [[3, 1], "広い かべに"], [[3, 4], "真上へ 打つ"], [[3, 1], "重なった 時に"], [[3, 1], "動く 相手に"], [[3, 4], "とびこえて 打つ"], [[3, 1], "兵士ごと"], [[3, 4], "くっついて"]];
  function base(lv) { var g = DS.g; for (var i = 0; i < 6; i++) { K.box(14 + i % 3 * 35, 66 + (i / 3 | 0) * 38, 28, 28, 4, lv === 1 ? "#5a5230" : "#1a4a4a", "#c8a850", 1.4); K.box(20 + i % 3 * 35, 72 + (i / 3 | 0) * 38, 16, 10, 2, "#a01810"); } K.t(lv === 4 ? "" : "？", 64, 38, 22, "#fff", { a: "c" }); }

  // ---- ぶき ----
  function arms(V) {
    var on = play(V), now = on ? V.wp & 15 : -1, c = wsel >= 0 ? wsel : now >= 0 ? now : 3; for (var i = 0; i < 5; i++) { var x = 2 + i * 63.4, s = i === c, W = WP[i]; K.box(x, 4, 61, 50, 5, s ? "#ffe8a0" : "#f0e8d8", s ? "#c81a10" : "#4a4a2a", s ? 3 : 1.4); K.box(x + 6, 9, 49, 25, 3, "#000"); if (W.a) K.spr(W.a, x + 30.5, 21.5, 1.5, { c: 1 }); else K.spr("bill", x + 30, 21.5, 0.7, { c: 1 }); K.t(W.n, x + 30.5, 38, 11, "#3a1a08", { a: "c", w: 56 }); if (i === now) { K.box(x + 36, 2, 25, 12, 3, "#c81a10"); K.t("いま", x + 48.5, 3, 9, "#fff", { a: "c" }); } DS.hit("w:" + i, x, 2, 62, 54); }
    W = WP[c]; K.box(2, 58, 316, 78, 6, "#20261a", "#c8a850", 1.6); K.p(W.t, 10, 63, 300, 17, 13, "#fff", { lh: 1.1 }); K.p(W.u, 10, 82, 300, 16, 12, "#a8e8a0", { lh: 1.1 }); K.t("5秒で 当たる数", 10, 103, 10.5, "#c8d0b8", { w: 84 }); [["はなれて", 0], ["近くで", 1]].forEach(function (q, i) { var y = 101 + i * 17; K.t(q[0], 98, y + 1, 11, "#fff", { w: 46 }); K.bar(146, y + 2, 132, 10, W.d[i] / 100, i ? "#ff7a3a" : "#ffe23c", "#000", "#5a6a3a"); K.t("" + W.d[i], 312, y, 13, "#fff", { a: "r" }); });
    [[0, "弾が 速くなる．武器を かえても 続く"], [5, "しばらく 当たらない．落ちると やられる"], [6, "画面の 兵士を 全部 たおす"]].forEach(function (q, i) { var x = 2 + i * 106; K.box(x, 140, 104, 38, 5, "#20261a", "#8a9a5a", 1.2); tag(q[0], x + 14, 159, 9); K.p(q[1], x + 27, 143, 73, 32, 10.5, "#fff", { v: "m", lh: 1.12 }); });
    K.box(2, 182, 316, 30, 6, "#f0e8c8", "#a02818", 2); if (on && V.st === 1 && !V.two) { K.t("れんしゅう用", 10, 190, 12, "#701008", { w: 74 }); K.btn("eq:" + c, 92, 185, 128, 23, "この武器に かえる", now === c ? "#8a8a7a" : "#a02818", "#fff", 12.5); K.btn("rap", 226, 185, 86, 23, V.wp & 16 ? "Rを はずす" : "Rを つける", "#3a5a1a", "#fff", 12); } else K.p("遊んでいる 間は，ここで 武器を かえて 練習できる（1人の とき）", 12, 184, 296, 26, 12, "#3a1a08", { v: "m", lh: 1.1 });
  }

  // ---- とっくん ----
  function train(V) {
    var S = save.set, A = []; ST.forEach(function (q, i) { var n = (save.d[i] || []).length; if (n) groupsB(i).forEach(function (p) { A.push({ lv: i, n: p.n, x: p.x, y: p.y }); }); }); A.sort(function (a, b) { return b.n - a.n; });
    K.box(2, 3, 316, 92, 6, "#20261a", "#c8a850", 1.6); K.t("苦手な 場所", 10, 7, 14, "#ffe23c", { w: 110 }); K.t(DS.tr("たおれた 数 ") + (save.n || 0), 312, 9, 11.5, "#fff", { a: "r", w: 100 }); if (!A.length) K.p("まだ 記録が ない．たおれると その 場所を おぼえて，つぎに 近づいた ときに 知らせる", 12, 30, 296, 56, 13.5, "#fff", { lh: 1.3 });
    A.slice(0, 3).forEach(function (q, i) { var y = 27 + i * 22, d = CD[q.lv], f = why(q), p = d.t === "b" ? DS.tr("部屋 ") + (q.x + 1) : d.t === "v" ? Math.round((1 - q.y / size(q.lv).h) * 100) + "%" : Math.round(q.x / size(q.lv).w * 100) + "%"; skull(17, y + 9, 6.5); K.t("×" + q.n, 27, y + 2, 14, "#ffb8a0", { w: 32 }); K.t(stg(q.lv) + " " + p, 62, y + 3, 12.5, "#fff", { w: 72 }); K.t(f, 138, y + 3.5, 11.5, "#a8e8a0", { w: 172 }); DS.hit("go:" + q.lv, 4, y, 312, 21); });
    K.t("練習の 設定（自分で 入れた ときだけ はたらく）", 8, 99, 11.5, "#ffe8a8", { w: 304 }); K.box(2, 114, 316, 36, 5, "#f0e8c8", "#a02818", 1.6); K.t("はじめる面", 10, 118, 13, "#701008", { w: 80 }); K.t("題名で START を おしてから はたらく", 10, 134, 10, "#5a3a18", { w: 190 }); K.btn("from:-1", 206, 119, 26, 26, "◀", "#a02818", "#fff", 13); K.t(stg(S.from), 259, 122, 18, "#701008", { a: "c", w: 46 }); K.btn("from:1", 286, 119, 26, 26, "▶", "#a02818", "#fff", 13);
    tog("keep", 2, 154, "武器を なくさない", "やられても 前の 武器で もどる", S.keep); tog("life", 162, 154, "のこりが へらない", "0に なる前に 2人へ もどす", S.life);
    K.btn("clear", 212, 194, 106, 18, ask ? "もう一度で 消す" : "記録を 消す", ask ? "#c81a10" : "#4a4a3a", "#fff", 10.5); K.t(S.from || S.keep || S.life ? "いま 練習の 設定が 入っている" : "設定は 全部 切れている（ふつうに 遊ぶ）", 6, 197, 11, S.from || S.keep || S.life ? "#ffe23c" : "#c8d0b8", { w: 200 });
  }
  function groupsB(lv) { if (CD[lv].t !== "b") return groups(lv); var o = {}; (save.d[lv] || []).forEach(function (q) { o[q[0]] = (o[q[0]] || 0) + 1; }); return Object.keys(o).map(function (k) { return { x: +k, y: 0, n: o[k] }; }); }
  function why(q) { var d = CD[q.lv]; if (d.t === "b") return q.x >= d.n - 1 ? ST[q.lv].b[0] : "まん中で 止まらず 左右に 動く"; var b = null, v = d.t === "v"; list(q.lv).H.forEach(function (h) { var k = Math.abs(v ? h.y - q.y : (h.x + h.x2) / 2 - q.x); if (k < 180 && (!b || k < b.k)) b = { k: k, f: h.f }; }); return b ? b.f[0] : (v ? q.y < 240 : q.x > size(q.lv).w - 420) ? ST[q.lv].b[0] : "敵を 先に 打ってから 進む"; }
  function tog(id, x, y, a, b, on) { K.box(x, y, 156, 37, 5, on ? "#ffe8a0" : "#f0e8c8", on ? "#c81a10" : "#8a7a5a", on ? 2.6 : 1.4); K.box(x + 7, y + 9, 19, 19, 3, on ? "#c81a10" : "#fff", "#701008", 1.5); if (on) K.t("✓", x + 16.5, y + 9.5, 16, "#fff", { a: "c" }); K.t(a, x + 32, y + 4, 12.5, "#701008", { w: 120 }); K.p(b, x + 32, y + 20, 120, 14, 9.5, "#5a3a18", { lh: 1.1 }); DS.hit("tg:" + id, x, y, 156, 37); }

  function back() { K.draw(K.cache("bg", 320, 240, function (g) { var q = g.createLinearGradient(0, 0, 0, 240), i; q.addColorStop(0, "#2a3418"); q.addColorStop(1, "#4a2412"); g.fillStyle = q; g.fillRect(0, 0, 320, 240); g.globalAlpha = 0.16; var c = ["#6a7a3a", "#14180a", "#8a7a3a"]; for (i = 0; i < 46; i++) { g.fillStyle = c[i % 3]; g.beginPath(); g.ellipse((i * 83) % 330, (i * 47) % 240, 14 + i % 5 * 6, 7 + i % 4 * 3, i, 0, 7); g.fill(); } g.globalAlpha = 1; }), 0, 0); }
  DS.dbg = function () { var V = DS.V; return { play: play(V), lv: V.lv, scr: V.scr, me: play(V) && D(V).t !== "b" ? me(V) : null, coach: coach(V).slice(0, 2), boss: bossNow(V), d: save.d, set: save.set, next: play(V) && D(V).t !== "b" ? list(V.lv).I.filter(function (q) { return ahead(V, q); }).slice(0, 4) : 0 }; };
  function step(c, d, V) { return d ? (c + d + 8) % 8 : play(V) ? V.lv : 0; }
  DS.start({
    assets: { art: "assets/art.png", tiles: "assets/tiles.png" }, update: update,
    init: function (V) { if (DS.lang !== "ja") SEP = ". "; ["mode", "sub", "demo", "two", "pause", "rt", "rt2", "lv", "loop", "lives", "lives2", "clr", "go1", "go2", "cont", "win", "up", "loc", "scr", "off", "adv", "cores", "st", "st2", "wp", "wp2", "inv", "ctrl", "vs", "hs", "y", "y2", "x", "x2", "hi", "score", "from"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); },
    draw: function (g, V) { K.begin(); back(); [front, map, boss, arms, train][tab](V); K.tabs(TABS, tab, { bg: "#14180a", on: "#ffe8a0", onT: "#a01008", off: "#4a5228", offT: "#fff", line: "#ffe8a8" }); },
    tap: function (id) {
      if (!id) return; var V = DS.V, k = id.split(":"), v = +k[1], S = save.set; if (id !== "clear") ask = 0;
      if (k[0] === "tab") { tab = v; pick = bpick = wsel = -1; hint = 0; } else if (k[0] === "mv") pick = v ? step(pick >= 0 ? pick : cur(V), v, V) : -1; else if (k[0] === "bm") { bpick = v ? step(bpick >= 0 ? bpick : play(V) ? V.lv : 0, v, V) : -1; hint = 0; } else if (k[0] === "peek") peek[v] = 1; else if (id === "hint") hint = (hint + 1) % 4; else if (k[0] === "w") wsel = v;
      else if (k[0] === "eq" && play(V) && V.st === 1 && !V.two) { DS.write(0xAA, v | V.wp & 16); V.wp = lastW = v | V.wp & 16; } else if (id === "rap" && play(V) && V.st === 1 && !V.two) { DS.write(0xAA, V.wp ^ 16); V.wp = lastW = V.wp ^ 16; }
      else if (k[0] === "from") { S.from = (S.from + v + 8) % 8; keep(); } else if (k[0] === "tg") { S[k[1]] = S[k[1]] ? 0 : 1; keep(); } else if (k[0] === "go") { tab = 1; pick = v; } else if (id === "clear") { if (ask) { save.d = {}; save.n = 0; keep(); ask = 0; } else ask = 1; }
    }
  });
})();
