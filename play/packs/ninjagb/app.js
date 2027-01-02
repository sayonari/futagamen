/* 忍者龍剣伝GB 摩天楼決戦：場面の全体図・忍具のふくろ・絵巻
 * 地図は本体 RAM にある：$DF00（8×16 の画面の番号）→ $D000（1 画面 16×8 のかたまり）→ $DC00（2×2 の絵）．絵は VRAM．見える範囲は ROM の表（build.py） */
(function () {
  "use strict";
  var K = window.DK, W = 320, RG = window.NINJA || [], TABS = ["全体図", "忍具", "絵巻"], MAXN = 9, MAXO = 5, OP = -1;
  var TONE = [["#e8f0ff", "#8ca4d8", "#40508c", "#0c1028"], ["#e8fcf8", "#88c8bc", "#347068", "#0a2024"], ["#fff0e8", "#e0a090", "#8c3c3c", "#280c14"], ["#f4fbe4", "#b4c888", "#58783c", "#142010"], ["#f8ecff", "#c0a0d8", "#643c88", "#1c0c2c"]].map(GK.tone);
  var SECT = [0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
  var tab = +(DS.q.get("tab") || 0), cur = null, busy = false, wb = false, who = null, age = 0, stay = 0, last = null, cam = GK.camera(), msg = "", msgT = 0, bmax = 0, bdmg = 0, blast = 0, pick = OP, pics = {}, fx = [];
  var save = Object.assign({ nin: 0, oni: 1, far: 0, seen: {}, pic: {} }, DS.load("ninjagb_ds", {})); function persist() { DS.save("ninjagb_ds", save); }
  function norm(s) { return s === 3 ? 2 : s; } function isBoss(s) { s = norm(s); return s === 2 || (s & 3) === 3; } function name(s) { s = norm(s); return (s >> 2) + 1 + "-" + (isBoss(s) ? "ボス" : (s & 3) + 1); }
  function live(V) { return V.md === 4 && V.st === 10 && V.sec < 20; } function stg(V) { return Math.min(4, V.sec >> 2); }
  function say(s) { msg = s; msgT = 45; }
  function camx(V) { return V.cx * 8 + (V.cxf >> 5); } function camy(V) { return V.cy * 8 + (V.cyf >> 5); }

  // ---- 全体図 ----
  // いまの画面と つながっている画面だけを集める．番号は $DF80（場面の番号）
  function group(ids, i) { var m = {}, s = [i]; if (!ids[i]) return m; m[i] = 1; while (s.length) { i = s.pop(); [(i & 7) ? i - 1 : -1, (i & 7) < 7 ? i + 1 : -1, i - 8, i + 8 < 128 ? i + 8 : -1].forEach(function (j) { if (j >= 0 && ids[j] && !m[j]) { m[j] = 1; s.push(j); } }); } return m; }
  function read(V) {
    if (busy || !RG.length) return; busy = true; var sec = V.sec; VR.many([[0xD000, 0xF00], [0xDF00, 256], [VR.VRAM, 0x1800], [0xFF40, 1], [0xC010, 1]], function (a) {
      busy = false; var U = DS.V; if (!a || !live(U) || U.sec !== sec || !a[4][0]) return; var ids = a[1].subarray(128), i = ((U.cy + 8 & 0xF0) | (U.cx + 10 & 255) >> 4) >> 1, m = group(ids, i), k, sum = sec * 77 + a[4][0]; for (i = 0; i < 0xF00; i += 3) sum = (sum * 31 + a[0][i]) | 0; for (i = 0; i < 0x1800; i += 7) sum = (sum * 31 + a[2][i]) | 0; for (k in m) sum = (sum * 31 + +k) | 0; if (cur && cur.sum === sum) return;
      var b = [999, 0, 999, 0], T = RG[sec >> 2]; for (k in m) { var r = T[ids[k]]; if (!r) continue; b[0] = Math.min(b[0], r[0]); b[1] = Math.max(b[1], r[1] + 20); b[2] = Math.min(b[2], r[2]); b[3] = Math.max(b[3], r[3] + 16); } if (b[1] <= b[0]) return;
      var w = b[1] - b[0], h = b[3] - b[2], p = VR.pic(w * 8, h * 8), pal = VR.shade(a[4][0], TONE[sec >> 2]), hi = a[3][0] & 16;
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) { var X = b[0] + x, Y = b[2] + y, q = ((Y & 0xF0) | X >> 4) >> 1; if (!m[q]) continue; var v = a[1][q]; if (!v) continue; var c = a[0][(v - 1) * 128 + (Y >> 1 & 7) * 16 + (X >> 1 & 15)], t = a[0][0xC00 + (c * 4 + (X & 1) + (Y & 1) * 2) % 0x300]; VR.gb(p, a[2], (hi || t > 127 ? t : t + 256) * 16, pal, x * 8, y * 8); }
      var first = !cur; cur = { sum: sum, sec: sec, c: p.done(), x: b[0] * 8, y: b[2] * 8, w: w * 8, h: h * 8 }; if (first) keep(cur);
    });
  }
  function keep(o) { var s = norm(o.sec), k = Math.min(1, 240 / o.w, 120 / o.h), c = K.mk(o.w * k, o.h * k), g = c.getContext("2d"); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(o.c, 0, 0, c.width, c.height); try { save.pic[s] = c.toDataURL(); pics[s] = null; } catch (e) {} if (s > save.far) save.far = s; if (!save.seen[s]) { save.seen[s] = 1; if (s && save.oni < MAXO) { save.oni++; say("あたらしい 場面！ おにぎりを 1つ もらった"); } } persist(); }
  function thumb(s) { if (pics[s]) return pics[s]; if (!save.pic[s]) return null; var i = new Image(); i.src = save.pic[s]; return (pics[s] = i); }
  function update(V, first) {
    age++; if (msgT > 0) msgT--; var on = live(V); stay = on && last && last.on && last.sec === V.sec ? stay + 1 : 0; if (!on || last && last.sec !== V.sec) { if (V.st !== 14) { cur = null; who = null; cam.reset(); } bmax = 0; blast = 0; }
    if (V.md === 4 && V.st === 5 && pick !== OP) { if (V.sec !== pick) DS.writes([[0xC070, pick], [0xC003, 0], [0xC002, 4]]); else pick = OP; }
    if (on && stay > 3 && (!cur || age % 10 === 0)) read(V); if (on && cur && tab === 0 && !wb) { wb = true; GK.people(TONE[stg(V)], function (a) { wb = false; if (a) who = { c: a.c, x: camx(DS.V), y: camy(DS.V) }; }, { bottom: 128 }); }
    if (on && isBoss(V.sec)) { if (V.bk && V.bhp > bmax && V.bhp <= 128) bmax = V.bhp; if (V.bhp < blast && blast - V.bhp < 17) bdmg = blast - V.bhp; blast = V.bhp; }
    last = { on: on, sec: V.sec };
  }

  // ---- 飾り ----
  function night() { K.put("nt", 0, 0, W, 240, function (g) { g.fillStyle = K.grad(g, 0, 0, 0, 214, ["#10142c", "#2c2448", "#7c3040"]); g.fillRect(0, 0, W, 240); g.fillStyle = "#ffe8b0"; g.beginPath(); g.arc(268, 60, 24, 0, 7); g.fill(); g.fillStyle = "#0a0c1c"; var x = 0, R = K.rnd(5); while (x < 320) { var w = 12 + R() * 22, h = 34 + R() * 70; g.fillRect(x, 214 - h, w, h); g.fillStyle = "rgba(255,214,120,.5)"; for (var i = 0; i < 12; i++) if (R() < 0.35) g.fillRect(x + 3 + i % 3 * 5, 214 - h + 6 + (i / 3 | 0) * 9, 2, 3); g.fillStyle = "#0a0c1c"; x += w + 1; } }); }
  function shuriken(x, y, r, a, c) { var g = DS.g; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); for (var i = 0; i < 8; i++) { var q = i & 1 ? r * 0.32 : r; g.lineTo(Math.cos(i * Math.PI / 4) * q, Math.sin(i * Math.PI / 4) * q); } g.closePath(); g.fill(); g.fillStyle = "#10142c"; g.beginPath(); g.arc(0, 0, r * 0.16, 0, 7); g.fill(); g.restore(); }
  function flame(x, y, s, on) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = on ? "#f05028" : "#4c4460"; g.beginPath(); g.moveTo(0, -9); g.quadraticCurveTo(7, -1, 5, 4); g.quadraticCurveTo(3, 8, 0, 8); g.quadraticCurveTo(-3, 8, -5, 4); g.quadraticCurveTo(-6, 0, -2.4, -3); g.quadraticCurveTo(-1, -5, 0, -9); g.fill(); g.fillStyle = on ? "#ffd860" : "#6c6480"; g.beginPath(); g.moveTo(0.4, -2); g.quadraticCurveTo(3.4, 3, 2, 5.4); g.quadraticCurveTo(0, 7.4, -2, 5.4); g.quadraticCurveTo(-3, 2.6, 0.4, -2); g.fill(); g.restore(); }
  function onigiri(x, y, s) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.lineJoin = "round"; g.fillStyle = "#fffdf4"; g.strokeStyle = "#8c8070"; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -8); g.quadraticCurveTo(3, -8, 8, 3); g.quadraticCurveTo(9, 7, 5, 7); g.lineTo(-5, 7); g.quadraticCurveTo(-9, 7, -8, 3); g.quadraticCurveTo(-3, -8, 0, -8); g.fill(); g.stroke(); g.fillStyle = "#1c2c24"; g.fillRect(-3.4, 0, 6.8, 7); g.restore(); }
  function hpbar(x, y, n, m, w) { var g = DS.g; for (var i = 0; i < m; i++) { g.fillStyle = "#080a18"; g.fillRect(x + i * w, y, w - 1.4, 11); g.fillStyle = i < n ? n <= 2 && DS.tick & 8 ? "#ffe060" : "#f04848" : "#3c3850"; g.fillRect(x + 1 + i * w, y + 1, w - 3.4, 9); } }
  function head(V, s) { var g = DS.g; g.fillStyle = "#0c0e20"; g.fillRect(0, 0, W, 24); g.fillStyle = "#c83038"; g.fillRect(0, 23, W, 1.4); shuriken(14, 12, 9, DS.tick * 0.02, "#c8d4e8"); K.txt(s, 28, 4.5, 14, "#fff", "left", "#401020", 2.6); if (!live(V)) return; hpbar(138, 6, V.hp, 6, 10); for (var i = 0; i < 4; i++) flame(212 + i * 13, 12, 0.85, i < V.nin); K.fitx("あと " + V.lives + "人", 312, 5.5, 12, "#ffe8b0", "right", 40, true); }
  function tabs() { K.tabs(TABS, tab, { on: "#fff4dc", on2: "#e8c890", off: "#4c2434", off2: "#241020", inkOn: "#80141c", inkOff: "#f0d8d0", bg: "#0c0814", line: "#0c0814", z: 13 }); }
  function scroll(x, y, w, h) { var g = DS.g; g.fillStyle = "#000a"; g.fillRect(x + 3, y + 4, w, h); g.fillStyle = K.grad(g, 0, y, 0, y + h, ["#fff6e0", "#ecd8b0"]); g.fillRect(x, y, w, h); g.fillStyle = "#80141c"; g.fillRect(x, y + 3, w, 1.4); g.fillRect(x, y + h - 4.4, w, 1.4); }

  // ---- 1．全体図 ----
  function drawMap(V) {
    var g = DS.g, on = live(V); night(); head(V, on ? "STAGE " + name(V.sec) : "忍者龍剣伝GB"); if (!on && !(V.st === 14 && cur) || !cur) { scroll(36, 78, 248, 74); shuriken(66, 115, 16, DS.tick * 0.05, "#40485c"); K.wrap(on ? "絵図を ひろげています…" : V.md === 4 && V.st === 5 ? "いざ！" : "場面が はじまると，全体図が ここに 出ます．「絵巻」では 行った場面から はじめられます．", 94, 94, 180, 12.5, "#401820", 17); return; }
    var boss = isBoss(V.sec), VX = 4, VY = 28, VW = 312, tall = cur.h > 260, VH = boss ? 150 : tall ? 182 : 116, Z = boss ? 1.15 : tall ? 0.9 : 0.85, wx = V.px * 8 + (V.pxf >> 5), wy = V.py * 8 - 12; if (tall) VW = 198;
    var vw = VW / Z, vh = VH / Z, c = cam.go(wx - cur.x, wy - cur.y, vw, vh, cur.w, cur.h), X = function (x) { return VX + (x - cur.x - c[0]) * Z; }, Y = function (y) { return VY + (y - cur.y - c[1]) * Z; };
    g.fillStyle = "#c89850"; g.fillRect(VX - 2, VY - 2, VW + 4, VH + 4); g.fillStyle = "#12142a"; g.fillRect(VX, VY, VW, VH); g.save(); g.beginPath(); g.rect(VX, VY, VW, VH); g.clip(); g.strokeStyle = "#20233f"; g.lineWidth = 2; g.beginPath(); for (var d = -VH; d < VW; d += 9) { g.moveTo(VX + d, VY + VH); g.lineTo(VX + d + VH, VY); } g.stroke(); g.imageSmoothingEnabled = false; g.drawImage(cur.c, X(cur.x), Y(cur.y), cur.w * Z, cur.h * Z); if (who) { g.drawImage(who.c, X(who.x), Y(who.y), 160 * Z, 144 * Z); if (!boss) { g.strokeStyle = "rgba(255,216,96,.85)"; g.lineWidth = 1.2; g.strokeRect(X(who.x), Y(who.y), 160 * Z, 128 * Z); } } g.restore();
    if (boss) { var n = Math.max(bmax, 1); g.fillStyle = "#0c0e20"; K.rr(g, 4, 184, 312, 28, 5); g.fill(); K.fitx("ボス", 14, 191, 13, "#ffd080", "left", 30, true); g.fillStyle = "#3c2030"; g.fillRect(50, 192, 160, 12); g.fillStyle = "#f04848"; g.fillRect(50, 192, 160 * Math.min(1, V.bhp / n), 12); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(50, 193, 160 * Math.min(1, V.bhp / n), 3); K.fitx(!V.bhp && bmax ? "うちとったり！" : bdmg ? "あと " + Math.ceil(V.bhp / bdmg) + " 撃" : "刀で 斬りこめ", 308, 190, 15, "#fff", "right", 92, true); return; }
    // この場面の ぜんぶ
    var bx = tall ? 210 : 6, by = tall ? 30 : 152, bw = tall ? 104 : 308, bh = tall ? 178 : 56, s = Math.min(bw / cur.w, bh / cur.h), mx = bx + (bw - cur.w * s) / 2, my = by + (bh - cur.h * s) / 2; g.fillStyle = "#c89850"; g.fillRect(mx - 1.5, my - 1.5, cur.w * s + 3, cur.h * s + 3); g.fillStyle = "#0c0e20"; g.fillRect(mx, my, cur.w * s, cur.h * s); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(cur.c, mx, my, cur.w * s, cur.h * s); var qx = mx + (wx - cur.x) * s, qy = my + (wy - cur.y) * s; g.fillStyle = "#fff"; g.beginPath(); g.arc(qx, qy, 4 + K.pulse(16) * 1.2, 0, 7); g.fill(); g.fillStyle = "#f02838"; g.beginPath(); g.arc(qx, qy, 3, 0, 7); g.fill();
    if (msgT > 0) { g.fillStyle = "rgba(12,14,32,.9)"; K.rr(g, 30, VY + VH - 20, 260, 18, 5); g.fill(); K.fitx(msg, 160, VY + VH - 17, 11.5, "#ffe8b0", "center", 250, true); }
  }
  // ---- 2．忍具 ----
  function why(V, k) { if (!live(V) || !V.hp) return "場面の 中で 使えます"; if (V.pause) return "ポーズを といてから"; return k === "in" ? V.nin < 1 ? "いまは 忍術が ありません" : save.nin >= MAXN ? "ふくろが いっぱい" : "" : k === "out" ? !save.nin ? "ふくろは からっぽ" : V.nin > 3 ? "これ以上 持てません" : "" : !save.oni ? "おにぎりが ありません" : V.hp >= 6 ? "体力は まんたん" : ""; }
  function plate(id, x, y, w, h, s, ok) { K.btn(id, x, y, w, h, s, false, { c: ok ? "#d03840" : "#6c6470", c2: ok ? "#84141c" : "#484250", line: "#fff6", ink: ok ? "#fff" : "#c0b8c4", z: 13 }); }
  function drawBag(V) {
    var g = DS.g; night(); head(V, "忍具の ふくろ"); scroll(6, 29, 308, 86); K.fitx("忍術の 玉", 18, 36, 15, "#401820", "left", 90, true); for (var i = 0; i < MAXN; i++) flame(120 + i * 20.5, 46, 1.15, i < save.nin); K.fitx("火の術 1回ぶんを しまって，ボスの 前などで 取り出せる", 18, 59, 11, "#7c5040", "left", 286); plate("in", 18, 78, 136, 28, "しまう", !why(V, "in")); plate("out", 166, 78, 136, 28, "取り出す", !why(V, "out"));
    scroll(6, 121, 308, 64); K.fitx("おにぎり", 18, 128, 15, "#401820", "left", 90, true); for (i = 0; i < MAXO; i++) { g.globalAlpha = i < save.oni ? 1 : 0.22; onigiri(116 + i * 21, 137, 1); } g.globalAlpha = 1; K.fitx("体力が 3 もどる．はじめて 行った 場面で 1つ もらえる", 18, 150, 11, "#7c5040", "left", 200); K.fitx("（ぜんぶで 5つまで）", 18, 166, 10, "#a08070", "left", 200); plate("eat", 224, 130, 80, 46, "たべる", !why(V, "eat"));
    g.fillStyle = "rgba(12,14,32,.85)"; K.rr(g, 6, 190, 308, 21, 5); g.fill(); K.fitx(msgT > 0 ? msg : live(V) ? "忍術は 上と Bを いっしょに 押すと 出る" : "ふくろの 中身は 電源を 切っても のこります", 160, 194, 12, msgT > 0 ? "#ffe060" : "#e8dcd0", "center", 296, true);
  }
  function act(V, k) {
    var no = why(V, k); if (no) { say(no); return; } DS.buzz(20); if (k === "in") { save.nin++; DS.writes([[0xC09F, V.nin], [0xC093, V.nin - 1], [0xC09E, 0x20]]); V.nin--; say("忍術の玉を しまった"); } else if (k === "out") { save.nin--; DS.writes([[0xC09F, V.nin], [0xC093, V.nin + 1], [0xC09E, 0x20]]); V.nin++; say("忍術の玉を 取り出した！"); } else { save.oni--; var h = Math.min(6, V.hp + 3); DS.write(0xC09B, h); V.hp = h; say("おにぎりを たべた！ 体力が もどった"); } persist();
  }
  // ---- 3．絵巻 ----
  function canPick(V) { return V.md !== 4; }
  function drawBook(V) {
    var g = DS.g, t = canPick(V); night(); head(V, "歩いた 絵巻"); g.fillStyle = "#1a1430"; g.fillRect(0, 25, W, 170); SECT.forEach(function (s) {
      var st = s >> 2, i = s & 3, n = st === 0 || st === 4 ? 3 : 4, w = 280 / n, x = 34 + i * w, y = 28 + st * 33.6, ok = s <= save.far, p = ok && thumb(s), on = pick === s || live(V) && norm(V.sec) === s; if (!i) { g.fillStyle = "#c83038"; g.beginPath(); g.arc(18, y + 15, 12, 0, 7); g.fill(); K.fitx("" + (st + 1), 18, y + 7, 16, "#fff", "center", 20, true); }
      g.fillStyle = on ? "#ffd040" : "#c8a870"; g.fillRect(x, y, w - 4, 30); g.fillStyle = "#0c0e20"; g.fillRect(x + 1.5, y + 1.5, w - 7, 27); if (p && p.width) { g.save(); g.beginPath(); g.rect(x + 1.5, y + 1.5, w - 7, 27); g.clip(); var q = Math.max((w - 7) / p.width, 27 / p.height), sx = p.width * q - (w - 7), off = sx > 0 ? (Math.sin(DS.tick / 50 + s) * 0.5 + 0.5) * sx : 0, sy = p.height * q - 27, oy = sy > 0 ? (Math.sin(DS.tick / 50 + s) * 0.5 + 0.5) * sy : 0; g.imageSmoothingEnabled = true; g.drawImage(p, x + 1.5 - off, y + 1.5 - oy, p.width * q, p.height * q); g.restore(); } else K.fitx(ok ? "" : "？", x + w / 2, y + 7, 16, "#5c5470", "center", 20, true);
      if (ok) { g.fillStyle = "rgba(12,14,32,.8)"; g.fillRect(x + 1.5, y + 1.5, 32, 11); K.fitx(name(s), x + 17.5, y + 2, 9, "#ffe8b0", "center", 30, true); DS.hit("go:" + s, x, y, w - 4, 30); }
    }); g.fillStyle = "rgba(12,14,32,.88)"; K.rr(g, 6, 196, 308, 16, 5); g.fill(); K.fitx(msgT > 0 ? msg : t ? pick !== OP ? "ゲームを はじめると STAGE " + name(pick) + " から！" : "さわった 場面から はじめられます" : "はじめる 場面は，題名の 画面で えらべます", 160, 198, 11, pick !== OP ? "#ffe060" : "#e8dcd0", "center", 296, true);
  }
  DS.start({
    assets: {}, init: function (V) { "md st sec hp nin lives cont cx cxf cy cyf px pxf py bk bhp pause".split(" ").forEach(function (k) { if (!(k in V)) V[k] = 0; }); }, update: update,
    draw: function (g, V) { [drawMap, drawBag, drawBook][tab](V); tabs(); }, tap: function (id) { var V = DS.V; if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "in" || id === "out" || id === "eat") act(V, id); else if (id.indexOf("go:") === 0) { if (!canPick(V)) { say("題名の 画面で えらんでね"); return; } var s = +id.slice(3); pick = pick === s ? OP : s; DS.buzz(15); } }
  });
})();
