/* カービィのピンボール 2画面目：玉（カービィ）の位置と速さ，台の壁の形を，遊んでいるゲームの RAM から読み，これからの道すじを計算して見せる
 *  たま   … 台の写し（VRAM から），道すじ，どちらのフリッパーに あと何秒で来るか，「はねる」（玉を上へ打ち上げる お助け．1 球に 3 回まで）
 *  ちず   … 3 つの台×4 つの階の全体図．着いた階の写真が入る
 *  きろく … 得点の上位，台ごとの最高，いちばん長くもった球
 * 玉 $C47A〜：横・縦（1/256 点），横の速さ・縦の速さ（1/256 点／コマ）．毎コマ，縦の速さに 11 を足し，壁に当たると，壁の向きに 1.37 倍ぶん はね返る（本物で測った値）
 * 壁の形：$C0D6 から 20×18 マスの番号，$C600 から 1 マス 8 バイトの形（1＝壁） */
(function () {
  "use strict";
  var K = window.DK, TABS = ["たま", "ちず", "きろく"], tab = +(DS.q.get("tab") || 0), INK = "#40203c";
  var TBL = ["ウィスピーウッズ", "クラッコ", "ポピーブロスSr."], TONE = [["#f4fbe0", "#a8d868", "#4c9838", "#1c3c20"], ["#f4fcff", "#a0d8f8", "#4888d0", "#182c60"], ["#fff8ec", "#ffc888", "#d07038", "#4c1c18"]], ACC = [["#58b848", "#2c7c30"], ["#48a0e8", "#2060a8"], ["#f08840", "#b04c18"]], FLOOR = { 0: "ボス", 2: "上", 4: "中", 6: "下" }, ROWS = [0, 2, 4, 6];
  var save = Object.assign({ top: [], best: [0, 0, 0], long: 0, boss: [0, 0, 0], jumps: 0, pic: {} }, DS.load("kirbypin_ds", {}));
  function persist() { DS.save("kirbypin_ds", save); }
  var age = 0, sess = null, shape = null, shot = null, asking = false, path = null, msg = "", msgT = 0, pics = {}, jumpT = 0;
  function say(s) { msg = s; msgT = 36; }
  function bcd(v) { return (v >> 4) * 10 + (v & 15); }
  function score(V) { var s = 0; for (var i = 0; i < 4; i++) s = s * 100 + bcd(V.sc[i]); return s * 10; }
  function on(V) { return V.scene === 4 && V.ball && V.ball.length === 8 && V.map && V.map.length === 360 && V.table >= 2 && V.table <= 4; }
  function pit(V) { return on(V) && V.pit === 0xD6 && V.room === 2; }
  function play(V) { return on(V) && V.pit !== 0xD6 && V.room in FLOOR; }
  function s16(b, i) { var v = b[i] | b[i + 1] << 8; return v > 32767 ? v - 65536 : v; }

  // ---- 道すじ ----
  var OX = [4, 4, 3, 1, 0, -1, -3, -4, -4, -4, -3, -1, 0, 1, 3, 4], OY = [0, 1, 3, 4, 4, 4, 3, 1, 0, -1, -3, -4, -4, -4, -3, -1], TH = [192, 202, 224, 246, 0, 10, 32, 54, 64, 74, 96, 118, 128, 138, 160, 182], PUSH = [0, 1, 1, 1, 2, 2, 4, 4, 5, 5, 6, 6, 8, 8, 8, 8, 8];
  function tileAt(map, x, y) { if (x < 0 || x > 159 || y < 0 || y > 143) return -1; return map[(y >> 3) * 20 + (x >> 3)]; }
  function flip(t) { return t >= 0x72 && t <= 0x7A; }
  function solid(map, x, y) { var t = tileAt(map, x, y); return t >= 0 && !flip(t) && shape[t * 8 + (y & 7)] >> (7 - (x & 7)) & 1 ? 1 : 0; }
  // 休んでいるフリッパーの上面（左は 48,113 → 70,127．右は左右が逆）
  function onFlip(x, y) { var q = x > 80 ? 160 - x : x; return q > 46 && q < 73 && y + 5 >= 113 + (q - 48) * 0.62 && y < 134; }
  function trace(V) {      // → {pts:[[x, y]…], hits:[…], end:"L"|"R"|"D"|"U"|null, n: コマ数}
    var b = V.ball, x = b[0] | b[1] << 8, y = b[2] | b[3] << 8, vx = s16(b, 4), vy = s16(b, 6), pts = [[x / 256, y / 256]], hits = [], end = null, n; if (!vx && !vy) return null;
    for (n = 1; n <= 260 && hits.length < 6; n++) {
      vy = Math.min(1279, vy + 11); y += Math.max(-768, Math.min(768, vy)); x += Math.max(-768, Math.min(768, vx)); var X = x >> 8, Y = y >> 8, h = [], i, k; if (Y > 139) { end = "D"; pts.push([X, 140]); break; } if (Y < 5) { end = "U"; pts.push([X, 4]); break; }
      if (vy > 0 && onFlip(x / 256, y / 256)) { end = X < 80 ? "L" : "R"; pts.push([x / 256, y / 256]); break; }
      for (i = 0; i < 16; i++) h.push(solid(V.map, X + OX[i], Y + OY[i])); var best = 0, at = -1, all = h.indexOf(0) < 0; if (all) break; if (h.indexOf(1) >= 0) for (i = 0; i < 16; i++) if (h[i] && !h[i + 15 & 15]) { for (k = 0; h[i + k & 15]; k++); if (k > best) { best = k; at = (2 * i + k >> 1) & 15; } }
      if (at >= 0) { var a = TH[at] * Math.PI / 128, nx = Math.sin(a), ny = -Math.cos(a), vn = vx * nx + vy * ny; if (vn < 0) { vx -= 1.37 * vn * nx; vy -= 1.37 * vn * ny; hits.push(n); } x += Math.round(PUSH[best] * nx) * 256; y += Math.round(PUSH[best] * ny) * 256; }
      pts.push([x / 256, y / 256]);
    } return { pts: pts, hits: hits, end: end, n: n };
  }

  // ---- 値が届くたび ----
  // 台の写し：背景と，玉のほかの人物（人物の表は 8×16）
  function capture() {
    if (asking) return; asking = true; var V = DS.V, id = V.table + ":" + V.room, tone = TONE[V.table - 2].map(rgb);
    VR.many([[VR.VRAM, 0x2000], [0xFF40, 12], [VR.OAM, 160], [0xC600, 0x800], [0xC47A, 4]], function (a) {
      asking = false; var W = DS.V; if (!a || !play(W) || W.table + ":" + W.room !== id) return; var v = a[0], r = a[1], base = r[0] & 8 ? 0x1C00 : 0x1800, p = VR.pic(160, 144), pal = VR.shade(r[7], tone), sy = r[2] >> 3; if (r[2] & 7 || r[3] || r[7] === 0) return; shape = a[3];
      for (var y = 0; y < 18; y++) for (var x = 0; x < 20; x++) { var t = v[base + (y + sy & 31) * 32 + x]; VR.gb(p, v, (r[0] & 16 ? t : t < 128 ? t + 256 : t) * 16, pal, x * 8, y * 8); }
      var bx = a[4][1], by = a[4][3]; for (var i = 39; i >= 0; i--) { var oy = a[2][i * 4] - 16, ox = a[2][i * 4 + 1] - 8, at = a[2][i * 4 + 3], c = VR.shade(r[at & 16 ? 9 : 8], tone), n = a[2][i * 4 + 2]; if (oy < -15 || oy > 143 || ox < -7 || ox > 159) continue; if ((Math.abs(ox + 8 - bx) < 2 || Math.abs(ox - bx) < 2) && Math.abs(oy + 8 - by) < 3) continue; if (r[0] & 4) for (var j = 0; j < 2; j++) VR.gb(p, v, ((n & 254) + (at & 64 ? 1 - j : j)) * 16, c, ox, oy + j * 8, at & 32, at & 64, true); else VR.gb(p, v, n * 16, c, ox, oy, at & 32, at & 64, true); }
      shot = { id: id, c: p.done() }; if (sess && sess.stay > 5 && shot.c.toDataURL && (!save.pic[id] || sess.stay === 40)) { save.pic[id] = shot.c.toDataURL(); pics[id] = shot.c; persist(); }
    });
  }
  function rgb(h) { return (0xFF000000 | parseInt(h.substr(5, 2), 16) << 16 | parseInt(h.substr(3, 2), 16) << 8 | parseInt(h.substr(1, 2), 16)) >>> 0; }
  function pic(id) { if (pics[id]) return pics[id]; if (!save.pic[id]) return null; var im = new Image(); im.src = save.pic[id]; return (pics[id] = im); }
  function done() { if (!sess) return; if (sess.score > 100) { save.top.push([sess.score, sess.tb]); save.top.sort(function (a, b) { return b[0] - a[0]; }); save.top = save.top.slice(0, 7); } persist(); sess = null; }
  function update(V, first) {
    age++; if (first) { sess = null; path = null; shot = null; } if (!on(V)) { path = null; if (V.scene === 10 || V.scene < 4) done(); if (sess) sess.ball = 0; return; }
    var s = score(V), t = V.table - 2; if (!sess || s < sess.score) { if (sess) done(); sess = { score: s, tb: t, base: s, room: -1, stay: 0, jump: 3, ball: Date.now(), left: V.left }; } if (V.left !== sess.left) { if (V.left < sess.left) sess.jump = 3; sess.left = V.left; sess.ball = Date.now(); } if (!sess.ball) sess.ball = Date.now(); if (t !== sess.tb) { sess.tb = t; sess.base = s; }
    sess.score = s; if (s - sess.base > save.best[t]) save.best[t] = s - sess.base; var sec = (Date.now() - sess.ball) / 1000 | 0; if (sec > save.long && play(V)) save.long = sec; if (V.room !== sess.room) { if (V.room === 0 && sess.room !== 0) { save.boss[t]++; persist(); } sess.room = V.room; sess.stay = 0; path = null; shot = null; } else sess.stay++;
    if (play(V)) { if (sess.stay > 3 && (!shot || age % 6 === 0)) capture(); path = shape && sess.stay > 3 ? trace(V) : null; } else path = null; if (age % 300 === 0) persist();
  }
  // ---- はねる ----  縦の速さ（$C480）と横の速さ（$C47E）を書く
  function jump() {
    var V = DS.V; if (!play(V)) return say("台で あそんでいる時に つかえます"); if (!sess || sess.jump < 1) return say("つぎの球で また つかえます"); var y = V.ball[3], x = V.ball[1]; if (y > 141 || y < 6 || sess.stay < 5) return say("いまは できません");
    var vy = -1180 & 0xFFFF, vx = Math.max(-200, Math.min(200, (80 - x) * 4)) & 0xFFFF; DS.writes([[0xC47E, vx & 255], [0xC47F, vx >> 8], [0xC480, vy & 255], [0xC481, vy >> 8]]); sess.jump--; save.jumps++; jumpT = 12; DS.buzz(25); say("それっ！");
  }

  // ---- 絵 ----
  function back(t) { var a = TONE[t === undefined ? 2 : t]; K.put("bk" + t, 0, 0, 320, 240, function (g, w, h) { g.fillStyle = K.grad(g, 0, 0, 0, h, ["#ffd8e8", "#ffb0cc", "#f888b0"]); g.fillRect(0, 0, w, h); var R = K.rnd(4); for (var i = 0; i < 26; i++) { K.starAt(g, R() * w, R() * h, 5 + R() * 9, "rgba(255,255,255," + (0.18 + R() * 0.25) + ")", R() * 6); } }); }
  K.starAt = function (g, x, y, r, c, rot) { g.save(); g.translate(x, y); g.rotate(rot || 0); g.fillStyle = c; g.beginPath(); for (var i = 0; i < 10; i++) { var a = i * 0.6283 - 1.5708, q = i & 1 ? r * 0.5 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill(); g.restore(); };
  function panel(x, y, w, h, s, c) { K.card(x, y, w, h, { c: "#fffaf4", c2: "#ffe8ee", line: "#d8487c", lw: 1.5, r: 9, key: "p" }); if (s) K.tag(s, x + 8, y - 5, { bg: c || "#d8487c", z: 9.5, r: 6, w: Math.min(w - 16, K.fitw(s, 9.5) + 14) }); }
  function kirby(x, y, r) { var g = DS.g; g.fillStyle = "#e85890"; g.beginPath(); g.arc(x, y, r + 1, 0, 7); g.fill(); g.fillStyle = "#ffb0cc"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = INK; g.fillRect(x - r * 0.38, y - r * 0.42, r * 0.22, r * 0.5); g.fillRect(x + r * 0.16, y - r * 0.42, r * 0.22, r * 0.5); g.fillStyle = "#f06898"; g.beginPath(); g.arc(x - r * 0.62, y + r * 0.2, r * 0.17, 0, 7); g.arc(x + r * 0.62, y + r * 0.2, r * 0.17, 0, 7); g.fill(); }

  // ---- 1．たま ----
  var BX = 8, BY = 8, Z = 4 / 3;
  function drawPlay(V) {
    var t = on(V) ? V.table - 2 : undefined; back(t); var g = DS.g, i, W = 160 * Z, H = 144 * Z, P = play(V), q = path; K.rr(g, BX - 4, BY - 4, W + 8, H + 8, 7); g.fillStyle = t === undefined ? "#d8487c" : ACC[t][1]; g.fill(); DS.rect(BX, BY, W, H, t === undefined ? "#fff4f8" : TONE[t][0]);
    if (P && shot) {
      g.save(); g.beginPath(); g.rect(BX, BY, W, H); g.clip(); g.imageSmoothingEnabled = false; g.drawImage(shot.c, BX, BY, W, H);
      if (q) { var n = q.pts.length, step = 4; for (i = step; i < n; i += step) { var p = q.pts[i], a = Math.max(0.25, 1 - i / 170), big = i % 20 === 0; g.globalAlpha = a; g.fillStyle = "#fff"; g.beginPath(); g.arc(BX + p[0] * Z, BY + p[1] * Z, big ? 4 : 2.7, 0, 7); g.fill(); g.fillStyle = "#e02868"; g.beginPath(); g.arc(BX + p[0] * Z, BY + p[1] * Z, big ? 2.8 : 1.7, 0, 7); g.fill(); } g.globalAlpha = 1; q.hits.forEach(function (h) { var p = q.pts[h]; if (p) K.star(BX + p[0] * Z, BY + p[1] * Z, 5, "#ffc820", DS.tick / 6); });
        if (q.end) { var e = q.pts[n - 1], c = q.end === "D" ? "#e02020" : q.end === "U" ? "#2080e0" : "#18a048"; g.strokeStyle = "#fff"; g.lineWidth = 4; g.beginPath(); g.arc(BX + e[0] * Z, BY + e[1] * Z, 8 + K.pulse(10) * 2, 0, 7); g.stroke(); g.strokeStyle = c; g.lineWidth = 2.2; g.stroke(); } }
      kirby(BX + (V.ball[0] / 256 + V.ball[1]) * Z, BY + (V.ball[2] / 256 + V.ball[3]) * Z, 8.5); g.restore(); if (jumpT > 0) { jumpT--; for (i = 0; i < 6; i++) K.star(BX + V.ball[1] * Z + Math.cos(i) * (14 - jumpT) * 2, BY + V.ball[3] * Z + Math.sin(i) * (14 - jumpT) * 2, 5, "#ffd830"); }
    } else if (pit(V)) { K.fitx("★が いちばん下に", BX + W / 2, BY + 20, 17, INK, "center", W - 20, true); K.fitx("来た時に Aボタン！", BX + W / 2, BY + 43, 17, "#d02060", "center", W - 20, true); var yy = 128 + Math.sin(DS.tick / 6) * 18; K.star(BX + W / 2, BY + yy, 17, "#ffc820"); kirby(BX + W / 2, BY + yy - 23, 11); K.fitx("うまくいくと 台に もどれます", BX + W / 2, BY + 170, 11, "#805070", "center", W - 20, true); }
    else { kirby(BX + W / 2, BY + 84 + Math.sin(DS.tick / 5) * 5, 24); K.fitx(on(V) ? "つぎの階へ" : "台を えらんでね", BX + W / 2, BY + 126, 14, INK, "center", W - 20, true); }
    // 右の列
    var X = 230, B = 84; panel(X, 13, B, 30, t === undefined ? "とくてん" : TBL[t], t === undefined ? 0 : ACC[t][0]); K.fitx(on(V) ? String(score(V)) : "―", X + B - 6, 22, 16, INK, "right", B - 12, true);
    panel(X, 54, B, 78, "つぎは"); if (q && q.end) { var sec = (q.pts.length / 59.7).toFixed(1), nm = { L: "左フリッパー", R: "右フリッパー", D: V.room === 6 ? "おちる！" : "下の階へ", U: "上の階へ" }[q.end], cc = q.end === "D" ? "#d81818" : q.end === "U" ? "#1868c8" : "#108038"; K.fitx(nm, X + B / 2, 65, 13, cc, "center", B - 8, true); K.fitx("あと " + sec + " 秒", X + B / 2, 82, 15, INK, "center", B - 8, true); DS.rect(X + 8, 102, B - 16, 7, "#f0c8d8"); DS.rect(X + 8, 102, Math.round((B - 16) * Math.min(1, q.pts.length / 120)), 7, cc); K.fitx(q.end === "D" ? "はねる で たすけよう" : q.hits.length ? "かべに " + q.hits.length + "回 あたって" : "まっすぐ 来ます", X + B / 2, 115, 9, "#805070", "center", B - 8, true); } else { K.fitx(P ? "まだ 遠い" : "―", X + B / 2, 84, 13, "#b090a4", "center", B - 8, true); }
    var j = sess && P ? sess.jump : 0; K.card(X, 142, B, 62, { c: j ? "#fff090" : "#f0e0e6", c2: j ? "#ffc030" : "#d8c0cc", line: "#d8487c", lw: 2, r: 12, key: "j" + !!j }); K.fitx("はねる", X + B / 2, 149, 18, INK, "center", B - 8, true); for (i = 0; i < 3; i++) { if (i < j) kirby(X + 20 + i * 22, 180, 7.5); else { g.strokeStyle = "rgba(64,32,60,.3)"; g.lineWidth = 1.2; g.beginPath(); g.arc(X + 20 + i * 22, 180, 7, 0, 7); g.stroke(); } } K.fitx("1球に 3回まで", X + B / 2, 191, 8, "#805070", "center", B - 8, true); DS.hit("jump", X - 4, 136, B + 10, 76); DS.hit("jump", BX, BY + 96, W, 110);
    if (msgT > 0) { msgT--; K.rr(g, BX + 20, BY + 6, W - 40, 22, 11); g.fillStyle = "#fff"; g.fill(); g.strokeStyle = "#d8487c"; g.lineWidth = 1.6; g.stroke(); K.fitx(msg, BX + W / 2, BY + 11, 11.5, "#c02060", "center", W - 52, true); }
  }

  // ---- 2．ちず ----
  function drawMap(V) {
    back(on(V) ? V.table - 2 : undefined); var g = DS.g, i, k; for (i = 0; i < 3; i++) { var x = 7 + i * 80; K.rr(g, x, 6, 74, 204, 7); g.fillStyle = ACC[i][1]; g.fill(); g.fillStyle = ACC[i][0]; K.rr(g, x + 1.5, 7.5, 71, 201, 6); g.fill(); K.fitx(TBL[i], x + 37, 10, 9, "#fff", "center", 68, true); for (k = 0; k < 4; k++) { var id = i + 2 + ":" + ROWS[k], y = 23 + k * 46.4, im = pic(id), cur = play(V) && V.table === i + 2 && V.room === ROWS[k], bw = 48, bx = x + 4; DS.rect(bx - 1, y - 1, bw + 2, 45.2, cur && DS.tick & 8 ? "#ffe838" : "#fff"); if (im && im.width) { g.imageSmoothingEnabled = true; g.drawImage(im, bx, y, bw, 43.2); } else { DS.rect(bx, y, bw, 43.2, TONE[i][1]); K.fitx("？", bx + bw / 2, y + 12, 18, "#fff", "center", 30, true); } if (cur) kirby(bx + V.ball[1] * 0.3, y + V.ball[3] * 0.3, 4); K.fitx(FLOOR[ROWS[k]], x + 63, y + 13, 12, "#fff", "center", 17, true); if (k < 3) { g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x + 63, y + 34); g.lineTo(x + 58.5, y + 40); g.lineTo(x + 67.5, y + 40); g.fill(); } } }
    panel(249, 13, 64, 92, "のぼりかた"); ["台の 上の口に", "入ると 1つ", "上の階へ．", "いちばん上に", "ボスが いる．"].forEach(function (q, k) { K.fitx(q, 281, 28 + k * 14.5, 9, INK, "center", 56, true); }); panel(249, 118, 64, 88, "ボスの階"); for (i = 0; i < 3; i++) { K.star(259, 137 + i * 24, 6, save.boss[i] ? "#ffb810" : "#e0c8d4"); K.fitx(save.boss[i] + " 回", 308, 130 + i * 24, 12, INK, "right", 38, true); K.fitx(TBL[i], 268, 143 + i * 24, 6.5, "#805070", "left", 41, true); }
  }

  // ---- 3．きろく ----
  function drawRec(V) {
    back(); var g = DS.g, i; panel(8, 14, 166, 194, "とくてんの 上位"); if (!save.top.length) K.fitx("まだ ありません", 91, 100, 12, "#b090a4", "center", 140); save.top.forEach(function (q, k) { var y = 26 + k * 25.5; K.rr(g, 14, y, 154, 22, 6); g.fillStyle = k ? "rgba(248,136,176,.16)" : "#fff0a0"; g.fill(); K.fitx(k + 1 + "位", 21, y + 5, 11, k ? "#805070" : "#c07000", "left", 24, true); K.fitx(String(q[0]), 162, y + 3, 15, INK, "right", 92, true); K.rr(g, 48, y + 5, 12, 12, 4); g.fillStyle = ACC[q[1]][0]; g.fill(); });
    panel(184, 14, 128, 92, "台ごとの さいこう"); for (i = 0; i < 3; i++) { K.rr(g, 191, 28 + i * 25, 10, 16, 3); g.fillStyle = ACC[i][0]; g.fill(); K.fitx(TBL[i], 205, 26 + i * 25, 8.5, "#805070", "left", 98, true); K.fitx(String(save.best[i]), 306, 35 + i * 25, 13, INK, "right", 90, true); }
    panel(184, 118, 128, 90, "カービィの がんばり"); [["いちばん長い球", (save.long / 60 | 0) + "分" + save.long % 60 + "秒"], ["ボスの階へ", save.boss[0] + save.boss[1] + save.boss[2] + " 回"], ["はねた", save.jumps + " 回"]].forEach(function (q, k) { K.fitx(q[0], 192, 134 + k * 24, 10, "#805070", "left", 60, true); K.fitx(q[1], 306, 132 + k * 24, 13, INK, "right", 52, true); });
  }
  DS.dbg = function () { return { play: play(DS.V), pit: pit(DS.V), sess: sess, path: path && { n: path.pts.length, end: path.end, hits: path.hits, pts: path.pts }, shot: !!shot, save: { top: save.top, best: save.best, boss: save.boss, long: save.long, pics: Object.keys(save.pic) } }; };
  DS.start({
    assets: {}, font: { rows: [], daku: "none" }, init: function (V) { ["scene", "room", "pit", "table", "left"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); if (!V.sc) V.sc = [0, 0, 0, 0]; }, update: update, closed: persist,
    draw: function (g, V) { [drawPlay, drawMap, drawRec][tab](V); K.tabs(TABS, tab, { bg: "#a02858", on: "#fffaf4", on2: "#ffe0ea", off: "#e8588c", off2: "#c03868", inkOn: "#c02060", inkOff: "#fff", line: "#80184a", z: 13 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "jump") jump(); }
  });
})();
