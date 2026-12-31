/* レッドアリーマー 魔界村外伝：全体図・ちから・話のメモ
 * 地図は 8×8 部屋（1 部屋 256×256）．部屋の並び → 32×32 のかたまり → 16×16 のマス，の 3 段で ROM に入っている．絵は VRAM から読む */
(function () {
  "use strict";
  var K = window.DK, W = 320, D = window.REDARR || {}, HEAD = b64(D.head), BK = { 3: b64(D["3"]), 4: b64(D["4"]), 5: b64(D["5"]) }, TABS = ["ちず", "ちから", "メモ"], MAXN = 12, MAXP = 4;
  var TONE = [["#fff0dc", "#e8a878", "#a03c28", "#280c10"], ["#f4f0e4", "#b8b890", "#5c6844", "#181c10"]];
  var NOONE = String.fromCharCode(0x99, 0x94, 0x8C, 0x80, 0x81, 0x92, 0x99, 0x8F, 0xA9, 0xA2);      // 「はなすあいてはだれも…」は控えない
  var tab = +(DS.q.get("tab") || 0), cur = null, gr = {}, busy = false, wb = false, tb = false, who = null, age = 0, stay = 0, last = "", cam = null, chk = 0, text = "", same = 0, page = 0;
  var save = Object.assign({ wide: false, notes: [] }, DS.load("redarremer_ds", {})), imgs = {}; function persist() { DS.save("redarremer_ds", save); }
  function b64(s) { var q = atob(s || ""), a = new Uint8Array(q.length); for (var i = 0; i < q.length; i++) a[i] = q.charCodeAt(i); return a; }
  function rgb(h) { return (0xFF000000 | parseInt(h.substr(5, 2), 16) << 16 | parseInt(h.substr(3, 2), 16) << 8 | parseInt(h.substr(1, 2), 16)) >>> 0; }
  function live(V) { return V.lmax >= 2 && V.lmax <= 9 && V.map <= 9 && HEAD.length > 0; } function walk(V) { return !(V.flag & 128); }
  function tone(V) { return TONE[walk(V) ? 1 : 0].map(rgb); }

  // ---- 地図（128×128 マス） ----
  function grid(s) {
    if (gr[s]) return gr[s]; var B = BK[s === 0 || s === 8 ? 5 : s < 8 ? 4 : 3], R = function (a) { return a < 0x4000 ? HEAD[a - 0x3C80] : B[a - 0x4000]; }, P = function (a) { return R(a) | R(a + 1) << 8; }, a = [0x3C80, 0x3C98, 0x3CB0, 0x3CC8].map(function (b) { return P(b + 2 * s); }), g = new Uint8Array(16384), t = new Uint8Array(16384), blank = new Uint8Array(64);
    for (var i = 0; i < 64; i++) { var p = P(a[1] + 2 * R(a[0] + i)), f = -1, one = 1; for (var j = 0; j < 64; j++) { var b = R(p + j); if (f < 0) f = b; else if (b !== f) one = 0; for (var k = 0; k < 4; k++) { var c = ((i >> 3) * 16 + (j >> 3) * 2 + (k >> 1)) * 128 + (i & 7) * 16 + (j & 7) * 2 + (k & 1), v = R(a[3] + b * 2 + (k >> 1)); g[c] = R(a[2] + b * 4 + k); t[c] = k & 1 ? v & 15 : v >> 4; } } blank[i] = one; } return (gr[s] = { g: g, t: t, blank: blank });
  }
  // 壁（1）を越えずに行ける所．せまい部屋なら，その部屋だけを見せる
  function island(m, x, y) { var s = new Uint8Array(16384), q = [y * 128 + x], n = 0, b = [x, y, x + 1, y + 1]; s[q[0]] = 1; while (q.length) { var i = q.pop(), cx = i & 127, cy = i >> 7; n++; if (n > 1800) return null; b = [Math.min(b[0], cx), Math.min(b[1], cy), Math.max(b[2], cx + 1), Math.max(b[3], cy + 1)]; [[cx - 1, cy], [cx + 1, cy], [cx, cy - 1], [cx, cy + 1]].forEach(function (c) { var j = c[1] * 128 + c[0]; if (c[0] < 0 || c[1] < 0 || c[0] > 127 || c[1] > 127 || s[j] || m.t[j] === 1) return; s[j] = 1; q.push(j); }); } return { s: s, b: [Math.max(0, b[0] - 2), Math.max(0, b[1] - 2), Math.min(128, b[2] + 2), Math.min(128, b[3] + 2)] }; }
  function fade(b) { var d = 0; for (var i = 0; i < 4; i++) d = Math.max(d, b >> i * 2 & 3); return d < 3; }      // 白くなる途中は，絵を作らない
  // 画面の左上が，地図のどこか．$C39C（部屋）と $C39F（その中のマス）は画面の 2 マス外側を指す．細かい位置は主人公の位置から出す（上の桁は地図の番号と合わないので使わない）
  function snap(px, e) { var d = ((px >> 4) - e + 8 & 15) - 8; return (e + d & 127) * 16 + (px & 15); }
  function camera(x, y, ox, oy, r, b) { return [snap(x - ox, (r & 7) * 16 + (b & 7) * 2 + (b >> 6 & 1) + 2), snap(y - oy, (r >> 3 & 7) * 16 + (b >> 3 & 7) * 2 + (b >> 7) + 2)]; }
  function hero(V) { var c = camera(V.x, V.y, V.ox, V.oy, V.rm, V.bl); return [c[0] + V.ox - 8 & 2047, c[1] + V.oy - 12 & 2047]; }
  function cx(V) { return hero(V)[0] >> 4; } function cy(V) { return hero(V)[1] >> 4; }
  function read(V) {
    if (busy) return; busy = true; var key = V.map + "/" + (V.flag >> 7) + "/" + V.area; VR.many([[VR.VRAM + 0x800, 0x1000], [0xFF40, 1], [0xFF47, 1], [VR.VRAM, 0x800]], function (a) {
      busy = false; var V = DS.V; if (!a || !live(V) || V.map + "/" + (V.flag >> 7) + "/" + V.area !== key || !a[2][0] || fade(a[2][0])) return; var v = new Uint8Array(0x1800), n = 0, i, x, y; v.set(a[3]); v.set(a[0], 0x800); var X = cx(V), Y = cy(V), inn = cur && X >= cur.x0 && X < cur.x1 && Y >= cur.y0 && Y < cur.y1;
      if (cur && cur.key === key && inn) { for (i = 0; i < 0x1800; i += 16) if (v[i] !== cur.v[i] || v[i + 7] !== cur.v[i + 7]) n++; if (n < 30) return; }
      var m = grid(V.map), is = island(m, X, Y), b = is ? is.b : [0, Math.max(0, (Y >> 5 << 5) - 16), 128, Math.min(128, (Y >> 5 << 5) + 48)], hi = a[1][0] & 16, pal = VR.shade(a[2][0], tone(V)), p = VR.pic((b[2] - b[0]) * 16, (b[3] - b[1]) * 16);
      for (y = b[1]; y < b[3]; y++) for (x = b[0]; x < b[2]; x++) { if (is) { var ok = 0; for (var q = 0; q < 25 && !ok; q++) { var ux = x + q % 5 - 2, uy = y + (q / 5 | 0) - 2; if (ux >= 0 && uy >= 0 && ux < 128 && uy < 128 && is.s[uy * 128 + ux]) ok = 1; } if (!ok) continue; } for (i = 0; i < 4; i++) { var t = m.g[y * 128 + x] + i & 255; VR.gb(p, v, (hi || t > 127 ? t : t + 256) * 16, pal, (x - b[0]) * 16 + (i & 1) * 8, (y - b[1]) * 16 + (i >> 1) * 8); } }
      cur = { key: key, v: v, c: p.done(), x0: b[0], y0: b[1], x1: b[2], y1: b[3], x: b[0] * 16, y: b[1] * 16, w: (b[2] - b[0]) * 16, h: (b[3] - b[1]) * 16, is: !!is };
    });
  }
  function people(V) {
    if (wb) return; wb = true; VR.many([[0xFE00, 160], [VR.VRAM, 0x1000], [0xFF48, 2], [0xC203, 5], [0xC211, 2], [0xFF40, 1], [0xC39C, 4]], function (a) {
      wb = false; if (!a || !live(DS.V)) return; var p = VR.pic(160, 144), o = a[0], tn = tone(V), pal = [VR.shade(a[2][0], tn), VR.shade(a[2][1], tn)], bot = walk(V) ? 144 : 128; for (var i = 39; i >= 0; i--) { var y = o[i * 4] - 16, x = o[i * 4 + 1] - 8, n = o[i * 4 + 2], f = o[i * 4 + 3]; if (y <= -8 || y >= bot || x <= -8 || x >= 160) continue; VR.gb(p, a[1], n * 16, pal[f >> 4 & 1], x, y, f & 32, f & 64, true); if (a[5][0] & 4) VR.gb(p, a[1], (n ^ 1) * 16, pal[f >> 4 & 1], x, y + 8, f & 32, f & 64, true); }
      var cm = camera(a[3][3] | a[3][4] << 8, a[3][0] | a[3][1] << 8, a[4][1], a[4][0], a[6][0], a[6][3]); who = { c: p.done(), x: cm[0], y: cm[1], ox: a[4][1], oy: a[4][0] };
    });
  }
  // 話の窓（ウィンドウの面の上 6 行）を，文字が止まったら 1 枚の絵にして控える
  function listen() {
    if (tb) return; tb = true; VR.many([[VR.VRAM + 0x1C00, 192], [0xFF4A, 1], [0xFF40, 1], [0xFF47, 1]], function (a) {
      tb = false; if (!a || a[1][0] !== 96 || !(a[2][0] & 32) || a[0][0] !== 0xF2 || a[0][160] !== 0xF4) { text = ""; same = 0; return; } var s = "", n = 0; for (var y = 1; y < 5; y++) for (var x = 1; x < 19; x++) { var t = a[0][y * 32 + x]; s += String.fromCharCode(t); if (t !== 0xFF) n++; }
      if (s !== text) { text = s; same = 0; return; } if (++same !== 4 || n < 3 || s.indexOf(NOONE) >= 0) return; var bg = a[0].slice(); VR.many([[VR.VRAM, 0x1800]], function (q) {
        if (!q) return; var p = VR.pic(144, 32), pal = VR.shade(a[3][0], ["#ffffff", "#ffffff", "#8c4434", "#301014"].map(rgb)), hi = a[2][0] & 16; for (var y = 0; y < 4; y++) for (var x = 0; x < 18; x++) { var t = bg[(y + 1) * 32 + x + 1]; VR.gb(p, q[0], (hi || t > 127 ? t : t + 256) * 16, pal, x * 8, y * 8); }
        var L = save.notes, z = L[L.length - 1], u = p.done(), c = u.toDataURL ? u : null; if (!c) { c = K.mk(144, 32); c.getContext("2d").drawImage(u, 0, 0); } var url = ""; try { url = c.toDataURL("image/png"); } catch (e) { return; } if (L.some(function (k) { return k.s === s; })) return; var part = z && !z.p; if (part) for (var i = 0; i < s.length; i++) if (z.s.charCodeAt(i) !== 0xFF && z.s[i] !== s[i]) { part = false; break; } if (part) L.pop();
        L.push({ s: s, u: url, p: 0 }); while (L.length > MAXN) { for (i = 0; i < L.length - 1 && L[i].p; i++); L.splice(i, 1); } persist();
      });
    });
  }
  function update(V) {
    age++; var on = live(V), k = V.map + "/" + (V.flag >> 7) + "/" + V.area; stay = on && k === last ? stay + 1 : 0; last = k; if (!on) { who = null; cur = null; return; } if (cur && cur.key !== k) { cur = null; cam = null; who = null; }
    var X = cx(V), Y = cy(V), out = cur && (X < cur.x0 || X >= cur.x1 || Y < cur.y0 || Y >= cur.y1); if (stay > 4 && (!cur || out && age % 5 === 0 || age % 25 === 0)) read(V); if (stay > 2 && tab < 2) people(V); if (walk(V)) listen();
  }

  // ---- 飾り ----
  function flame(cx, by, h, t) { var g = DS.g, s = Math.sin(DS.tick * 0.22 + t) * h * 0.08; [["#8c1c10", 1], ["#e85018", 0.72], ["#ffc840", 0.42]].forEach(function (q) { var z = h * q[1]; g.fillStyle = q[0]; g.beginPath(); g.moveTo(cx - z * 0.34, by); g.quadraticCurveTo(cx - z * 0.5, by - z * 0.42, cx - z * 0.08 + s, by - z); g.quadraticCurveTo(cx + z * 0.02, by - z * 0.6, cx + z * 0.22 + s * 0.5, by - z * 0.72); g.quadraticCurveTo(cx + z * 0.5, by - z * 0.3, cx + z * 0.32, by); g.closePath(); g.fill(); }); }
  function hell() { K.put("hell", 0, 0, W, 240, function (g) { g.fillStyle = K.grad(g, 0, 0, 0, 214, ["#180408", "#480c10", "#a83018"]); g.fillRect(0, 0, W, 240); g.fillStyle = "#200609"; g.beginPath(); g.moveTo(0, 214); [[0, 150], [22, 128], [40, 156], [64, 138], [80, 172], [120, 160], [150, 178], [190, 158], [214, 172], [246, 132], [262, 150], [288, 118], [320, 152], [320, 214]].forEach(function (p) { g.lineTo(p[0], p[1]); }); g.fill(); for (var i = 0; i < 30; i++) { g.fillStyle = "rgba(255," + (120 + i * 4) + ",40,.55)"; g.fillRect((i * 83) % 320, 30 + (i * 47) % 160, 1.4, 1.4); } }); }
  function stone(x, y, w, h, c) { var g = DS.g; K.rr(g, x, y, w, h, 4); g.fillStyle = c || "#fff2dc"; g.fill(); g.strokeStyle = "#2c0c0c"; g.lineWidth = 1.8; g.stroke(); K.rr(g, x + 2.4, y + 2.4, w - 4.8, h - 4.8, 2.5); g.strokeStyle = "rgba(140,60,40,.4)"; g.lineWidth = 0.8; g.stroke(); }
  function orb(x, y, r, on) { var g = DS.g; g.fillStyle = "#200608"; g.beginPath(); g.arc(x, y, r + 1.4, 0, 7); g.fill(); g.fillStyle = on ? "#f04020" : "#6c4844"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); if (on) { g.fillStyle = "#ffc8a0"; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.35, r * 0.28, 0, 7); g.fill(); } }
  function gauge(V, x, y, w, h) { var g = DS.g; K.rr(g, x, y, w, h, 3); g.fillStyle = "#200608"; g.fill(); if (V.wing >= 3) { K.fitx("∞", x + w / 2, y + h / 2 - 7, 13, "#ffd860", "center", w, true); return; } var f = Math.max(0, Math.min(1, V.wmax ? V.w / Math.max(1, V.wmax - 1) : 0)); K.rr(g, x + 1.5, y + 1.5, Math.max(0.1, (w - 3) * f), h - 3, 2); g.fillStyle = f < 0.3 ? "#ff5030" : "#ffc040"; g.fill(); }
  function head(V) { var g = DS.g; g.fillStyle = K.grad(g, 0, 0, 0, 24, ["#6c1810", "#300808"]); g.fillRect(0, 0, W, 24); g.fillStyle = "#e89030"; g.fillRect(0, 23, W, 1.2); flame(14, 21, 17, 0); K.txt(live(V) ? (walk(V) ? "まかいを 歩く" : "アクション") : "レッドアリーマー", 28, 5, 13.5, "#fff0d8", "left", "#200608", 3); if (!live(V)) return; for (var i = 0; i < V.lmax; i++) orb(150 + i * 14, 12, 4.4, i < V.hp); K.fitx("はね", 222, 6, 10, "#ffc890", "left", 22, true); gauge(V, 246, 6, 42, 12); K.fitx("×" + V.lives, 314, 6, 12, "#fff0d8", "right", 22, true); }
  function tabs() { K.tabs(TABS, tab, { on: "#fff0d0", on2: "#f09838", off: "#78281c", off2: "#380c0c", inkOn: "#8c1c10", inkOff: "#ffe0c8", bg: "#1c0406", line: "#1c0406", z: 13 }); }

  // ---- ちず ----
  var VX = 4, VY = 28;
  function drawMap(V) {
    var g = DS.g; hell(); head(V); if (!live(V) || !cur) { [40, 110, 200, 276].forEach(function (x, i) { flame(x, 212, 34 + i % 2 * 16, i); }); stone(34, 70, 252, 66); K.wrap(live(V) ? "地図を ひろげています…" : "ゲームが はじまると，まかいの 全体図が ここに 出ます．", 50, 86, 220, 12.5, "#4c1810", 18); return; }
    var small = cur.is, VW = 312, VH = small ? 180 : 128, Z = small ? Math.min(0.8, VW / cur.w, VH / cur.h) : save.wide ? 0.25 : 0.625, vw = VW / Z, vh = VH / Z, H = hero(V), hx = H[0] - cur.x, hy = H[1] - cur.y, fx = function (h, s, v) { return s <= v ? (s - v) / 2 : Math.max(0, Math.min(s - v, h - v / 2)); }, tx = fx(hx, cur.w, vw), ty = fx(hy, cur.h, vh);
    if (!cam || cam[2] !== Z || Math.abs(cam[0] - tx) + Math.abs(cam[1] - ty) > 500) cam = [tx, ty, Z]; cam[0] += (tx - cam[0]) * 0.35; cam[1] += (ty - cam[1]) * 0.35; var ox = Math.round(cam[0] * 3 * Z) / (3 * Z), oy = Math.round(cam[1] * 3 * Z) / (3 * Z), T = TONE[walk(V) ? 1 : 0];
    g.fillStyle = "#e89030"; g.fillRect(VX - 2, VY - 2, VW + 4, VH + 4); g.fillStyle = T[3]; g.fillRect(VX, VY, VW, VH); g.save(); g.beginPath(); g.rect(VX, VY, VW, VH); g.clip(); g.imageSmoothingEnabled = Z < 0.5; g.drawImage(cur.c, VX - ox * Z, VY - oy * Z, cur.w * Z, cur.h * Z);
    if (who) { var wx = VX + (who.x - cur.x - ox) * Z, wy = VY + (who.y - cur.y - oy) * Z, vis = walk(V) ? 144 : 128; g.drawImage(who.c, wx, wy, 160 * Z, 144 * Z); g.strokeStyle = "rgba(255,120,30,.95)"; g.lineWidth = 1.4; g.strokeRect(wx, wy, 160 * Z, vis * Z); } if (Z < 0.5) dot(VX + (hx - ox) * Z, VY + (hy - oy) * Z); g.restore(); if (small) return;
    var s = Math.min(252 / cur.w, 48 / 1024), y0 = Math.max(0, Math.min(cur.h - 1024, (hy >> 9 << 9) - 256)), bh = Math.min(cur.h, 1024) * s, bw = cur.w * s, bx = 6 + (252 - bw) / 2; s = 252 / cur.w; bw = 252; bx = 6; var span = 49 / s; y0 = Math.max(0, Math.min(cur.h - span, hy - span / 2)); g.fillStyle = "#1c0406"; g.fillRect(4, 160, 256, 52); g.save(); g.beginPath(); g.rect(bx, 161.5, bw, 49); g.clip(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(cur.c, 0, y0, cur.w, span, bx, 161.5, bw, 49); g.strokeStyle = "rgba(255,120,30,.95)"; g.lineWidth = 1; g.strokeRect(bx + ox * s, 161.5 + (oy - y0) * s, vw * s, vh * s); dot(bx + hx * s, 161.5 + (hy - y0) * s); g.restore();
    stone(264, 161, 52, 50, "#ffd890"); K.fitx(save.wide ? "ちかく" : "ひろく", 290, 172, 13, "#8c1c10", "center", 44, true); K.fitx("みる", 290, 189, 11, "#8c1c10", "center", 44, true); DS.hit("zoom", 264, 161, 52, 50);
  }
  function dot(x, y) { var g = DS.g; g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, 3.6 + K.pulse(16), 0, 7); g.fill(); g.fillStyle = "#f03018"; g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); }
  // ---- ちから ----
  function drawPower(V) {
    var g = DS.g, on = live(V), i; hell(); head(V); if (!on) { stone(34, 80, 252, 44); K.fitx("ゲームが はじまると わかります", 160, 95, 12.5, "#4c1810", "center", 230); return; } stone(6, 30, 104, 180, "#d88050"); flame(30, 206, 40, 0); flame(84, 206, 46, 2); if (who) { g.save(); g.beginPath(); K.rr(g, 10, 34, 96, 172, 3); g.clip(); g.imageSmoothingEnabled = false; g.drawImage(who.c, who.ox - 24, who.oy - 32, 32, 34, 14, 78, 88, 93.5); g.restore(); }
    var rows = [["いのち", 0], ["はね", 1], ["ジャンプ", 2], ["ほのお", 3], ["たましい", 4]]; rows.forEach(function (r, k) { var y = 30 + k * 36; stone(116, y, 198, 33); K.fitx(r[0], 124, y + 9.5, 12, "#8c2c18", "left", 50, true);
      if (k === 0) for (i = 0; i < V.lmax; i++) orb(190 + i * 20, y + 16.5, 6.4, i < V.hp); else if (k === 1) { gauge(V, 182, y + 9, 82, 15); K.fitx(V.wing >= 3 ? "ずっと" : (V.wmax / 60).toFixed(1) + "びょう", 309, y + 10, 10.5, "#4c1810", "right", 42, true); } else if (k === 2) { for (i = 0; i < 6; i++) { g.fillStyle = i <= V.jump ? "#e86020" : "#d8c0a8"; g.fillRect(184 + i * 14, y + 24 - (4 + i * 2.6), 10, 4 + i * 2.6); } K.fitx("J-" + (V.jump + 1), 309, y + 9.5, 12, "#4c1810", "right", 36, true); } else if (k === 3) { for (i = 0; i <= Math.min(5, V.fire); i++) flame(194 + i * 18, y + 27, 21, i); K.fitx(V.fire + 1 + "しゅるい", 309, y + 10, 10.5, "#4c1810", "right", 44, true); } else { g.fillStyle = "#6090d8"; g.beginPath(); g.arc(194, y + 15, 7, 0, 7); g.fill(); g.beginPath(); g.moveTo(189, y + 19); g.lineTo(194, y + 28); g.lineTo(200, y + 18); g.fill(); g.fillStyle = "#fff"; g.fillRect(191, y + 13, 2, 3); g.fillRect(195.5, y + 13, 2, 3); K.fitx("×" + V.soul, 208, y + 9, 13, "#4c1810", "left", 40, true); K.fitx("のこり " + V.lives, 309, y + 10, 11, "#4c1810", "right", 60, true); } });
  }
  // ---- メモ ----
  function drawNotes() {
    var g = DS.g, L = save.notes, list = L.map(function (n, i) { return [n, i]; }).filter(function (q) { return q[0].p; }).concat(L.map(function (n, i) { return [n, i]; }).filter(function (q) { return !q[0].p; }).reverse()), pages = Math.max(1, Math.ceil(list.length / 4)); hell(); head(DS.V); page = Math.min(page, pages - 1); if (!list.length) { stone(34, 76, 252, 72); K.wrap("ひとの 話を，ここに 絵のまま 書きとめます．教えてもらった パスワードも のこります．", 50, 90, 220, 12, "#4c1810", 17); return; }
    list.slice(page * 4, page * 4 + 4).forEach(function (q, i) { var y = 28 + i * 40; stone(6, y, 262, 38, q[0].p ? "#ffe0a0" : "#fff6e4"); var m = imgs[q[0].u]; if (!m) { m = imgs[q[0].u] = new Image(); m.src = q[0].u; } g.imageSmoothingEnabled = false; if (m.complete && m.width) { g.save(); g.globalCompositeOperation = "multiply"; g.drawImage(m, 14, y + 0.8, 149, 33.2); g.restore(); } K.fitx(q[0].p ? "とってある" : "とっておく", 216, y + 12, 11, q[0].p ? "#c02810" : "#a08870", "center", 90, true); DS.hit("n:" + q[1], 6, y, 262, 38); });
    stone(274, 28, 40, 74, page ? "#ffd890" : "#8c6c5c"); K.fitx("▲", 294, 56, 16, "#8c1c10", "center", 30); DS.hit("up", 274, 28, 40, 74); stone(274, 114, 40, 74, page < pages - 1 ? "#ffd890" : "#8c6c5c"); K.fitx("▼", 294, 142, 16, "#8c1c10", "center", 30); DS.hit("dn", 274, 114, 40, 74); K.txt("さわると のこしておけます（" + MAXP + "つまで）", 137, 193, 11, "#fff0d8", "center", "#200608", 3); K.txt(page + 1 + "/" + pages, 294, 193, 11, "#fff0d8", "center", "#200608", 3);
  }

  DS.start({
    assets: {}, init: function (V) { ["flag", "area", "map", "wmax", "w", "jump", "wing", "lmax", "fire", "lives", "soul", "pot", "x", "y", "hp", "ox", "oy", "wy", "rm", "bl"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); }, update: update,
    draw: function (g, V) { [drawMap, drawPower, drawNotes][tab](V); tabs(); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "zoom") { save.wide = !save.wide; persist(); } else if (id === "up") page = Math.max(0, page - 1); else if (id === "dn") page++; else if (id.indexOf("n:") === 0) { var n = save.notes[+id.slice(2)]; if (!n) return; if (n.p) n.p = 0; else if (save.notes.filter(function (k) { return k.p; }).length < MAXP) n.p = 1; else { DS.buzz(60); return; } DS.buzz(20); persist(); } }
  });
})();
