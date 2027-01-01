/* F-ZERO：進む向きに回るナビとカーブの予告・まわりの車との秒差・ベストラップのゴースト・全15コースの記録とスタート・パワーの予備タンク．絵は live.js が遊んでいるゲームから読む */
(function () {
  "use strict";
  var CY = "#38e8ff", MG = "#ff3cac", YL = "#ffe23c", GR = "#54ff8c", RD = "#ff4a4a", DIM = "#6f86b8", BG = "#050817", TABS = ["ナビ", "コース", "きろく"];
  var NAME = ["ミュートシティ I", "ビッグブルー", "サンドオーシャン", "デスウインド I", "サイレンス", "ミュートシティ II", "ポートタウン I", "レッドキャニオン I", "ホワイトランド I", "ホワイトランド II", "ミュートシティ III", "デスウインド II", "ポートタウン II", "レッドキャニオン II", "ファイアフィールド"], LEAGUE = ["ナイト リーグ", "クイーン リーグ", "キング リーグ"];
  var tab = +(DS.q.get("tab") || 0), msg = "", msgT = 0, league = 0, R = null, px = 0, py = 0, ang = null, FULL = 0x800;
  var save = Object.assign({ rec: {}, ghost: {}, route: {}, tank: 0, pick: -1 }, DS.load("fzero_ds", {}));
  function persist() { DS.save("fzero_ds", save); }
  function say(s, t) { msg = s; msgT = t || 45; }
  function bcd(v) { return (v >> 4) * 10 + (v & 15); }
  function clock(V) { return bcd(V.t0) * 60 + bcd(V.t1) + bcd(V.t2) / 100; }
  function cum(V, i) { return i < 0 ? 0 : i > 4 ? null : bcd(V["m" + i]) * 60 + bcd(V["b" + i]) + bcd(V["h" + i]) / 100; }
  function lapT(V, i) { var a = cum(V, i), b = cum(V, i - 1); return a === null ? null : Math.round((a - b) * 100) / 100; }      // ゲームは，周ごとに通算の時間を残す
  function fmt(t) { var c = Math.round(t * 100), m = c / 6000 | 0, s = (c % 6000) / 100 | 0, h = c % 100; return m + "'" + (s < 10 ? "0" : "") + s + "\"" + (h < 10 ? "0" : "") + h; }
  function sg(t) { return (t < 0 ? "-" : "+") + Math.abs(t).toFixed(2); }
  function lapN(V) { return V.l0 > 200 ? -1 : V.l0; }      // −1＝スタートの線の前，0〜4＝走っている周，5＝ゴール
  function pw(V) { return V.pow > 0x7FFF ? 0 : Math.min(FULL, V.pow); }

  // ---- 走りの記録 ----
  function reset(V) { R = { id: FL.id(V), prac: V.prac, lap: lapN(V), t: clock(V), laps: [], sum: 0, tr: [], ok: false, delta: null, car: [], p0: pw(V), use: null, done: false, C: null }; var l = lapN(V); if (l > 0 && l < 6 && cum(V, l - 1) <= R.t + 0.5) { for (var i = 0; i < l; i++) R.laps[i] = lapT(V, i); R.sum = cum(V, l - 1); R.ok = l < 5; if (l === 5) R.done = V.rank < V.safe; } }      // 途中からつないだときは，ゲームの表から引きつぐ
  function follow(V) {
    var C = FL.course, id = FL.id(V), t = clock(V), k, l = lapN(V); if (!R || R.id !== id || R.prac !== V.prac || t + 0.5 < R.t || (l < R.lap && l < 1)) reset(V); R.t = t; if (!C || C.id !== id || V.sub !== 3) return;
    if (R.C !== C) { R.C = C; R.car = []; if (!save.route[id]) { save.route[id] = C.p.map(function (q) { return [q[0] >> 4, q[1] >> 4]; }); persist(); } }
    for (k = 0; k < 5; k++) {      // それぞれの車が，頭から何歩（道のり）進んだか．周の数は線の前後でずれるので，道のりの差をつないで数える
      var d = FL.along(C, V["s" + k], V["x" + k], V["y" + k]), c = R.car[k], lk = V["l" + k] > 200 ? -1 : V["l" + k], ty = V["c" + k], raw = lk * C.len + d;
      if (!c || c.ty !== ty) { if (lk === -1 && d < C.len / 2) raw += C.len; c = R.car[k] = { ty: ty, p: raw, d: d }; } else { var q = d - c.d; if (q > C.len / 2) q -= C.len; if (q < -C.len / 2) q += C.len; if (Math.abs(q) > 1500) c.p = raw; else c.p += q; c.d = d; if (d > C.len * 0.2 && d < C.len * 0.8) c.p = raw; }
    }
    if (l !== R.lap) { if (l === 0 && R.lap === -1) { R.ok = true; R.sum = 0; R.tr = []; R.p0 = pw(V); } else if (l > R.lap) lapDone(V, R.lap, l); R.lap = l; }
    if (R.ok && l >= 0 && l < 5) {
      var lt = t - R.sum, me = R.car[0], dd = (me.d - C.cum[C.n - 1] + 300 + C.len) % C.len; R.tr.push(Math.round(lt * 100), V.x0, V.y0, Math.round(dd));      // 道のりは，スタートの線の少し手前から数える（線は表のいちばん後ろの点の所にある）
      var G = save.ghost[id]; R.delta = null;
      if (G && lt > 0.6) { var g0 = ghostTime(G, dd); if (g0 !== null) R.delta = lt - g0 / 100; }
    }
  }
  function lapDone(V, i, now) {
    var lt = lapT(V, i), id = R.id, r = save.rec[id] || (save.rec[id] = {}); if (lt === null || lt < 8 || lt > 300 || !R.ok) { R.tr = []; R.ok = lt !== null; if (lt !== null) R.sum += lt; return; }
    if (Math.abs(R.sum + lt - R.t) > 1.5) { R.ok = false; return; }
    R.laps[i] = lt; R.sum += lt; R.use = (R.p0 - pw(V)) / FULL; R.p0 = pw(V);
    if (!r.lap || lt < r.lap - 0.001) { var f = !r.lap; r.lap = lt; if (R.tr.length > 80 && R.tr[0] < 150) { while (R.tr.length > 40 && R.tr[R.tr.length - 1] < R.C.len / 2) R.tr.length -= 4; while (R.tr.length > 40 && R.tr[3] > R.C.len / 2) R.tr.splice(0, 4); save.ghost[id] = R.tr; } if (!f) say("ベストラップ！ " + fmt(lt), 60); }
    if (i === 4 && now === 5 && !V.prac) { var full = [0, 1, 2, 3, 4].every(function (q) { return R.laps[q]; }); R.done = V.rank < V.safe; if (R.done) { r.n = (r.n || 0) + 1; if (V.rank > 0) r.rank = Math.min(r.rank || 99, V.rank); if (full && (!r.total || R.sum < r.total - 0.001)) { var f0 = !r.total; r.total = R.sum; if (!f0) say("コース レコード！ " + fmt(R.sum), 80); } } }
    R.tr = []; persist();
  }
  // ゴースト：ベストの周の [時刻×100, x, y, 道のり] のくり返し
  function ghostTime(G, d) { var lo = 0, hi = (G.length >> 2) - 1; if (d > G[hi * 4 + 3] || d < G[3]) return null; while (hi - lo > 1) { var m = lo + hi >> 1; if (G[m * 4 + 3] <= d) lo = m; else hi = m; } var a = G[lo * 4 + 3], b = G[hi * 4 + 3]; if (b <= a || b - a > 2500) return null; return G[lo * 4] + (d - a) / (b - a) * (G[hi * 4] - G[lo * 4]); }
  function ghostAt(G, t) { var n = G.length >> 2, lo = 0, hi = n - 1; t *= 100; if (t < G[0] || t > G[hi * 4]) return null; while (hi - lo > 1) { var m = lo + hi >> 1; if (G[m * 4] <= t) lo = m; else hi = m; } var f = (t - G[lo * 4]) / Math.max(1, G[hi * 4] - G[lo * 4]), a = lo * 4, b = hi * 4, dx = G[b + 1] - G[a + 1], dy = G[b + 2] - G[a + 2]; return [G[a + 1] + dx * f, G[a + 2] + dy * f, Math.atan2(dx, -dy)]; }
  function gap(k) { if (!R || !R.car[k] || !R.car[0] || !R.C) return null; var lap = R.laps.filter(Boolean).pop() || 32; return (R.car[k].p - R.car[0].p) / R.C.len * lap; }      // ＋＝前にいる

  // ---- おたすけ ----
  // ゲームは，自分でパワーを増やし減らししたときに，帯の端の 2 マスだけを描き直す．まとめて動かすと帯が古いまま残るので，帯の絵の番号（$7E0A16〜$7E0A1D，下の段は ＋$20）もいっしょに書く．1 ドット＝32，$10＝いっぱい，$11〜$17＝1〜7 ドット欠け，$19＝から
  function put(v) { v = Math.max(1, Math.min(FULL, Math.round(v))); var W = [[0x7E00C9, v & 255], [0x7E00CA, v >> 8]], px = v >> 5, k, f; for (k = 0; k < 8; k++) { f = Math.max(0, Math.min(8, px - k * 8)); f = f ? 24 - f : 25; W.push([0x7E0A16 + k, f], [0x7E0A36 + k, f]); } DS.writes(W); DS.V.pow = v; }
  function tank(V) {
    if (!FL.racing(V) || lapN(V) < 0 || lapN(V) > 4 || !pw(V)) return say("走っている ときに さわってね"); var p = pw(V), U = FULL >> 2;
    if (save.tank) { if (p > FULL - 200) return say("パワーは まんたんです"); put(p + save.tank); save.tank = 0; say("予備の パワーを もどした！"); }
    else { if (p < U + 300) return say("パワーが たりません"); put(p - U); save.tank = U; say("パワーを 予備に うつした"); } DK.kick("tank"); DS.buzz(20); persist(); if (R) R.p0 = pw(V) + 0;
  }
  function pick(i) { if (save.pick === i) { save.pick = -1; say("えらんだ コースを とりけした"); } else { save.pick = i; say("つぎの グランプリは このコースから！", 60); } DS.buzz(15); persist(); }
  function starter(V) {      // リーグを決めたあと，コースを読みこむ前の短い間に，コースの番号を書く
    if (save.pick < 0) return; if (V.mode === 1 && V.sub === 7 && !V.prac && V.crs !== save.pick) { DS.writes([[0x7E0053, save.pick]]); R = null; } else if (V.mode === 2 && !V.prac && V.crs === save.pick && V.sub >= 2) { save.pick = -1; persist(); }
  }
  function update(V, first) { if (first) R = null; FL.tick(V); starter(V); if (V.mode === 2 && V.sub === 3) follow(V); else if (V.mode === 3 && V.sub < 3) { if (!R && lapN(V) > 0) reset(V); } else if (V.mode === 1 || V.mode === 0) R = null; else if (R && V.mode === 2 && V.sub < 3) R = null; }

  // ---- 部品 ----
  function txt(s, x, y, z, c, a, max) { DK.fitx(s, x, y, z, c || "#e8f4ff", a || "left", max || 300, true); }
  // 角を落とした光る枠
  function cut(g, x, y, w, h, q) { g.beginPath(); g.moveTo(x + q, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h - q); g.lineTo(x + w - q, y + h); g.lineTo(x, y + h); g.lineTo(x, y + q); g.closePath(); }
  function panel(x, y, w, h, c) { DK.put("p" + [w, h, c], x - 4, y - 4, w + 8, h + 8, function (g) { g.translate(4, 4); cut(g, 0, 0, w, h, 6); g.fillStyle = "rgba(10,18,48,.94)"; g.fill(); g.save(); g.clip(); g.fillStyle = "rgba(255,255,255,.035)"; for (var i = 0; i < h; i += 3) g.fillRect(0, i, w, 1); g.restore(); g.shadowColor = c || CY; g.shadowBlur = 9; g.strokeStyle = c || CY; g.lineWidth = 1.1; cut(g, 0.5, 0.5, w - 1, h - 1, 6); g.stroke(); }); }
  function back() { DK.put("bg", 0, 0, 320, 240, function (g, w, h) { g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#0a0f2c", BG]); g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(80,120,255,.13)"; g.lineWidth = 0.6; for (var i = -240; i < 330; i += 14) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 240, 240); g.stroke(); } }); }
  // ななめの7本線の数字
  var SEG = { 0: 119, 1: 36, 2: 93, 3: 109, 4: 46, 5: 107, 6: 123, 7: 37, 8: 127, 9: 111, "-": 8 };
  function dig(s, x, y, h, c, a) {      // y＝下の線
    var g = DS.g, w = h * 0.5, t = h * 0.15, step = w + h * 0.2, i, W = 0; s = String(s); for (i = 0; i < s.length; i++) W += adv(s[i]); if (a === "right") x -= W - h * 0.2; else if (a === "center") x -= (W - h * 0.2) / 2;
    function adv(ch) { return ch === "'" || ch === "." ? h * 0.28 : ch === "\"" ? h * 0.4 : step; } g.save(); g.translate(x, y); g.transform(1, 0, -0.17, 1, 0, 0); g.fillStyle = c; g.strokeStyle = c;
    for (i = 0; i < s.length; i++) { var ch = s[i], m = SEG[ch]; if (ch === "'") g.fillRect(h * 0.02, -h, t, h * 0.28); else if (ch === "\"") { g.fillRect(0, -h, t, h * 0.28); g.fillRect(t * 1.6, -h, t, h * 0.28); } else if (ch === ".") g.fillRect(h * 0.02, -t, t, t); else if (ch === "+") { g.fillRect(w * 0.1, -h / 2 - t / 2, w * 0.8, t); g.fillRect(w / 2 - t / 2, -h / 2 - w * 0.4, t, w * 0.8); }
      else if (m !== undefined) { if (m & 1) g.fillRect(0, -h, w, t); if (m & 2) g.fillRect(0, -h, t, h / 2); if (m & 4) g.fillRect(w - t, -h, t, h / 2); if (m & 8) g.fillRect(0, -h / 2 - t / 2, w, t); if (m & 16) g.fillRect(0, -h / 2, t, h / 2); if (m & 32) g.fillRect(w - t, -h / 2, t, h / 2); if (m & 64) g.fillRect(0, -t, w, t); } g.translate(adv(ch), 0); }
    g.restore(); return W;
  }
  function car(x, y, a, z, c, me, al) {      // 上から見た車（自分で描いた絵）
    var g = DS.g; g.save(); g.translate(x, y); g.rotate(a); g.scale(z, z); if (al !== undefined) g.globalAlpha = al; g.lineWidth = 1.6; g.strokeStyle = "#04060f"; g.fillStyle = c; g.beginPath(); g.moveTo(0, -9); g.lineTo(3, -3); g.lineTo(6.5, 1); g.lineTo(6.5, 7); g.lineTo(3, 6); g.lineTo(-3, 6); g.lineTo(-6.5, 7); g.lineTo(-6.5, 1); g.lineTo(-3, -3); g.closePath(); g.stroke(); g.fill(); g.fillStyle = "rgba(255,255,255,.8)"; g.beginPath(); g.ellipse(0, -1, 1.4, 2.8, 0, 0, 6.3); g.fill(); if (me) { g.fillStyle = DS.tick & 1 ? "#ffb030" : "#ff5020"; g.fillRect(-4.6, 7, 2.4, 3.5); g.fillRect(2.2, 7, 2.4, 3.5); } g.restore();
  }
  function rad(v) { return v / 49152 * 6.283185; }
  function colr(V, k) { return FL.col[V["c" + k] >> 1 & 7] || "#ff80c0"; }
  function curveIcon(x, y, z, ang, c) {      // 曲がる向きときつさの矢印
    var g = DS.g, s = ang > 0 ? 1 : -1, a = Math.min(2.9, Math.abs(ang)); g.save(); g.translate(x, y); g.scale(s * z, z); g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 3.4; g.lineJoin = "round"; var r = 6.5, ox = a > 2 ? -7 : -4; g.translate(ox, 0); g.beginPath(); g.moveTo(0, 10); g.lineTo(0, 0); g.arc(r, 0, r, Math.PI, Math.PI + a); g.stroke(); var ex = r - Math.cos(a) * r, ey = -Math.sin(a) * r; g.translate(ex, ey); g.rotate(a); g.beginPath(); g.moveTo(0, -8); g.lineTo(5.4, 1); g.lineTo(-5.4, 1); g.closePath(); g.fill(); g.restore();
  }
  function title(V, x, y, w) { var id = FL.id(V); if (msgT > 0) { DS.rect(x, y, w, 15, "rgba(255,226,60,.95)"); txt(msg, x + w / 2, y + 2, 10, "#101430", "center", w - 8); return; } DS.rect(x, y, w, 15, "rgba(4,8,28,.82)"); txt(id < 0 ? "F-ZERO" : NAME[id], x + 5, y + 2, 10, CY, "left", w - 66); var l = lapN(V); txt(V.prac ? "れんしゅう" : l >= 4 ? "ファイナルラップ" : "あと " + (5 - Math.max(0, l)) + "周", x + w - 5, y + 2, 10, l >= 4 ? MG : YL, "right", 60); }

  // ---- 1．ナビ ----
  function drawNavi(V) {
    var g = DS.g, X = 4, Y = 4, W = 208, H = 206, C = FL.course; back();
    if (V.mode === 3 && R && R.laps.length) return result(V); if (!FL.racing(V) || !C || C.id !== FL.id(V)) return wait(V);
    var a = rad(V.d0); if (ang === null || Math.abs(px - V.x0) + Math.abs(py - V.y0) > 900) { ang = a; px = V.x0; py = V.y0; } ang += FL.wrap(a - ang) * 0.4; px += (V.x0 - px) * 0.55; py += (V.y0 - py) * 0.55;
    var v = V.spd / 2000, z = 0.135 - Math.min(0.03, v * 0.03), cx = X + W / 2, cy = Y + H * 0.74, cs = Math.cos(-ang), sn = Math.sin(-ang); function pt(x, y) { var dx = (x - px) * z, dy = (y - py) * z; return [cx + dx * cs - dy * sn, cy + dx * sn + dy * cs]; }
    g.save(); cut(g, X, Y, W, H, 6); g.clip(); g.fillStyle = C.edge; g.fillRect(X, Y, W, H); g.save(); g.translate(cx, cy); g.rotate(-ang); g.scale(z * 4, z * 4); g.imageSmoothingEnabled = true; g.drawImage(C.c, -px / 4, -py / 4); g.restore(); g.fillStyle = "rgba(4,8,28,.16)"; g.fillRect(X, Y, W, H);
    var me = R && R.car[0] ? R.car[0].d : FL.along(C, V.s0, V.x0, V.y0), i, j;
    // これから曲がる所に，向きの山形を並べる
    C.curves.forEach(function (q) { var d = (q.at - me + C.len) % C.len, len = (q.end - q.at + C.len) % C.len; if (d > 2600 && (me - q.at + C.len) % C.len > len) return; for (j = 60; j < len; j += 150) { var o = FL.at(C, q.at + j), o2 = FL.at(C, q.at + j + 90), p = pt(o[0], o[1]), p2 = pt(o2[0], o2[1]); if ((q.at + j - me + C.len) % C.len > C.len / 2) continue; if (p[0] < X - 9 || p[0] > X + W + 9 || p[1] < Y - 9 || p[1] > Y + H) continue; g.save(); g.translate(p[0], p[1]); g.rotate(Math.atan2(p2[0] - p[0], p[1] - p2[1])); g.strokeStyle = q.top > 0.75 ? RD : YL; g.globalAlpha = 0.55 + 0.4 * Math.sin(DS.tick / 2.4 - j / 150); g.lineWidth = 2.4; g.beginPath(); g.moveTo(-6, 4); g.lineTo(0, -3); g.lineTo(6, 4); g.stroke(); g.restore(); } });
    var G = save.ghost[C.id], gp = G && R && R.ok ? ghostAt(G, R.t - R.sum) : null; if (gp) { var q = pt(gp[0], gp[1]); car(q[0], q[1], gp[2] - ang, 1.15, "#ffffff", false, 0.45 + 0.2 * DK.pulse(12)); txt("ゴースト", q[0], q[1] + 9, 7.5, "#ffffff", "center", 40); }
    for (i = 4; i > 0; i--) { var u = pt(V["x" + i], V["y" + i]); if (u[0] < X - 8 || u[0] > X + W + 8 || u[1] < Y - 8 || u[1] > Y + H + 8) continue; car(u[0], u[1], rad(V["d" + i]) - ang, 1.1, colr(V, i)); }
    car(cx, cy, 0, 1.35, colr(V, 0), true); title(V, X, Y, W);
    // つぎのカーブ
    var nx = null; C.curves.forEach(function (q) { var len = (q.end - q.at + C.len) % C.len, d = (q.mid - me + C.len) % C.len; if (d < C.len / 2 && (!nx || d < nx.d)) nx = { q: q, d: d }; });
    if (nx) { var A = Math.abs(nx.q.ang), hard = nx.q.top > 0.75, sec = nx.d / Math.max(240, V.spd * 0.33), cc = hard ? RD : YL; cut(g, X + 4, Y + H - 44, 86, 40, 5); g.fillStyle = "rgba(4,8,28,.84)"; g.fill(); g.strokeStyle = cc; g.lineWidth = 1; g.stroke(); curveIcon(X + 23, Y + H - 22, 1.15, nx.q.ang, cc); txt((nx.q.ang > 0 ? "右" : "左") + (A > 2.2 ? "ヘアピン" : hard ? "きつい" : "ゆるい"), X + 43, Y + H - 41, 9.5, cc, "left", 45); if (sec < 0.35) txt("いま！", X + 43, Y + H - 24, 14, "#fff", "left", 44); else if (sec > 6) txt("まだ 先", X + 43, Y + H - 24, 11, "#fff", "left", 44); else { dig(sec.toFixed(1), X + 45, Y + H - 9, 13, "#fff"); txt("秒", X + 87, Y + H - 18, 9, "#b8c8ec", "right", 22); } }
    g.restore(); g.save(); g.shadowColor = CY; g.shadowBlur = 8; g.strokeStyle = CY; g.lineWidth = 1.2; cut(g, X + 0.5, Y + 0.5, W - 1, H - 1, 6); g.stroke(); g.restore(); side(V);
  }
  function side(V) {
    var g = DS.g, X = 217, W = 99, i, on = R && R.car[0], p = pw(V), m;
    // 順位と，つぎの線での合格ライン
    var out = V.safe - 1, left = out - V.rank; if (V.prac) { panel(X, 4, W, 44, MG); txt("れんしゅう", X + W / 2, 9, 9.5, MG, "center", W - 8); var rr = save.rec[FL.id(V)]; txt("ベスト ラップ", X + W / 2, 21, 7.5, "#b8c8ec", "center"); dig(rr && rr.lap ? fmt(rr.lap) : "-'--\"--", X + W / 2, 43, 10, "#fff", "center"); }
    else { m = left < 0 ? RD : left < 2 ? YL : GR; panel(X, 4, W, 44, m); dig(String(V.rank || "-"), X + (V.rank > 9 ? 22 : 19), 41, 27, "#fff", "center"); txt("位", X + (V.rank > 9 ? 43 : 34), 29, 9, "#fff"); txt("この周 " + out + "位まで", X + W - 5, 9, 8, "#b8c8ec", "right", 56); if (left < 0) { if (DS.tick & 4) txt("あぶない", X + W - 5, 27, 10, RD, "right", 44); } else { txt("あと", X + 49, 27, 8, "#b8c8ec", "left", 19); dig(String(left), X + (left > 9 ? 74 : 77), 41, left > 9 ? 12 : 15, m, "center"); txt("台", X + W - 5, 29, 9, "#b8c8ec", "right"); } }
    // まわりの車との秒差のはしご
    panel(X, 53, W, 91, CY); var my = 98.5; g.save(); g.beginPath(); g.rect(X + 2, 55, W - 4, 87); g.clip(); for (i = -4; i <= 4; i++) { var yy = my - i * 10; DS.rect(X + 15, yy, i ? 5 : 74, 0.8, i ? "#3c5488" : "#5a78b8"); } txt("前", X + 5, 57, 8, "#8aa0d0"); txt("後", X + 5, 131, 8, "#8aa0d0");
    if (on) { var used = []; for (i = 1; i < 5; i++) { var q = gap(i); if (q === null || Math.abs(q) > 14) continue; used.push([q, i]); } used.sort(function (a, b) { return Math.abs(a[0]) - Math.abs(b[0]); }); var ys = []; used.forEach(function (u) { var y0 = my - (u[0] < 0 ? -1 : 1) * Math.min(38, 8 + Math.sqrt(Math.abs(u[0])) * 13); while (ys.some(function (e) { return Math.abs(e - y0) < 10; })) y0 += u[0] < 0 ? 10 : -10; if (y0 < 60 || y0 > 137) return; ys.push(y0); car(X + 33, y0, 0, 0.72, colr(V, u[1])); dig(Math.abs(u[0]).toFixed(1), X + W - 20, y0 + 4, 9, u[0] > 0 ? "#ff9ec8" : "#8ce8b0", "right"); txt("秒", X + W - 6, y0 - 4, 8, "#8aa0d0", "right", 16); }); }
    car(X + 33, my, 0, 0.9, colr(V, 0), true); txt("あなた", X + W - 5, my - 5, 9, "#fff", "right", 34); g.restore();
    // ゴーストとの差
    panel(X, 149, W, 24, "#c8d4ff"); var dl = R ? R.delta : null; txt("ゴースト", X + 6, 156, 8, "#e0e8ff", "left", 34); if (dl === null) txt(save.ghost[FL.id(V)] ? "- - -" : "1周で できます", X + W - 6, 156, 8, "#8aa0d0", "right", 54); else dig(sg(dl), X + W - 7, 167, 12, dl <= 0 ? GR : RD, "right");
    // パワーと予備タンク
    var t = DK.t("tank", 12), f = p / FULL, pc = f < 0.25 ? RD : f < 0.5 ? YL : GR; panel(X, 178, W, 32, save.tank ? YL : pc); txt("パワー", X + 6, 181, 8, "#e0e8ff"); if (R && R.use !== null) txt("1周で " + (R.use > 0 ? "-" : "+") + Math.abs(Math.round(R.use * 100)) + "%", X + W - 6, 181, 8, "#b8c8ec", "right", 56); DS.rect(X + 6, 191, W - 12, 5, "#1c2850"); DS.rect(X + 6, 191, (W - 12) * f, 5, f < 0.25 && DS.tick & 4 ? "#fff" : pc);
    txt(save.tank ? "予備を つかう ▶" : "予備に うつす ▶", X + 6, 198, 8, save.tank ? YL : CY, "left", 70); for (i = 0; i < 1; i++) { DS.rect(X + W - 22, 199, 16, 8, "#1c2850"); if (save.tank) DS.rect(X + W - 21, 200, 14, 6, t >= 0 && DS.tick & 1 ? "#fff" : YL); } DS.hit("tank", X, 176, W, 36);
  }
  function wait(V) {      // レースの外：ネオンの道
    var g = DS.g, i, X = 4, Y = 4, W = 312, H = 206, hz = 92, t = DS.tick; g.save(); cut(g, X, Y, W, H, 6); g.clip(); g.fillStyle = DK.grad(g, 0, Y, 0, hz, ["#0a0630", "#5a1a80", "#ff4a90"]); g.fillRect(X, Y, W, hz - Y); g.fillStyle = DK.grad(g, 0, 40, 0, hz, ["#ffe860", "#ff6a60"]); g.beginPath(); g.arc(160, hz - 6, 36, 0, 6.3); g.fill(); g.fillStyle = "#5a1a70"; for (i = 0; i < 5; i++) g.fillRect(118, hz - 30 + i * 7, 84, 0.8 + i * 0.6);
    g.fillStyle = "#0c0a34"; g.fillRect(X, hz, W, H); g.strokeStyle = "rgba(255,60,172,.6)"; g.lineWidth = 0.8; for (i = -14; i < 15; i++) { g.beginPath(); g.moveTo(160 + i * 7, hz); g.lineTo(160 + i * 62, 214); g.stroke(); } for (i = 0; i < 12; i++) { var q = ((i + t / 7 % 1) / 12), yy = hz + q * q * 122; g.beginPath(); g.moveTo(X, yy); g.lineTo(X + W, yy); g.stroke(); }
    g.fillStyle = "#24304c"; g.beginPath(); g.moveTo(152, hz); g.lineTo(168, hz); g.lineTo(262, 212); g.lineTo(58, 212); g.fill(); for (i = 0; i < 14; i++) { q = (i + t / 5 % 1) / 14; q = q * q; var r = 0.7 + q * 5; [-1, 1].forEach(function (s) { g.fillStyle = i & 1 ? GR : YL; g.beginPath(); g.ellipse(160 + s * (8 + q * 97), hz + q * 120, r, r * 0.6, 0, 0, 6.3); g.fill(); }); }
    ["#4a88ff", "#ffd030", "#40d860", "#ff70c0"].forEach(function (c, i) { car(100 + i * 40, 174 + Math.sin(t / 9 + i * 1.7) * 5 + (i & 1) * 12, Math.sin(t / 14 + i) * 0.08, 2, c, true); }); g.restore(); g.save(); g.shadowColor = MG; g.shadowBlur = 8; g.strokeStyle = MG; g.lineWidth = 1.2; cut(g, X + 0.5, Y + 0.5, W - 1, H - 1, 6); g.stroke(); g.restore();
    DK.txt(msgT > 0 ? msg : "レースが はじまると ナビが うごきます", 160, 14, 13, "#fff", "center", "#1a0840", 3); if (save.pick >= 0) DK.txt(NAME[save.pick] + "から スタートします", 160, 32, 11, YL, "center", "#1a0840", 3);
  }
  function result(V) {      // 走り終わり：周ごとの時間の棒
    var g = DS.g, r = save.rec[R.id] || {}, i, a = [0, 1, 2, 3, 4].map(function (k) { return R.laps[k] || null; }), ok = a.filter(Boolean), mn = Math.min.apply(null, ok), mx = Math.max.apply(null, ok); panel(4, 4, 312, 206, CY); txt(NAME[R.id], 14, 11, 13, CY, "left", 190); txt(R.done ? "ゴール！" : "ここまで", 306, 11, 13, R.done ? YL : RD, "right", 90); DS.rect(14, 30, 292, 1, "#3c5488");
    for (i = 0; i < 5; i++) { var y = 36 + i * 25, b = a[i] === mn; dig(String(i + 1), 22, y + 15, 13, "#8aa0d0", "center"); if (!a[i]) { txt("---", 40, y + 3, 11, DIM); continue; } var w = 110 + (mx > mn ? (a[i] - mn) / (mx - mn) : 0) * 80; g.fillStyle = DK.grad(g, 40, 0, 40 + w, 0, b ? ["#0c6840", GR] : ["#143870", CY]); g.beginPath(); g.moveTo(44, y); g.lineTo(40 + w + 4, y); g.lineTo(40 + w, y + 18); g.lineTo(40, y + 18); g.fill(); dig(fmt(a[i]), 52, y + 15, 12, "#04102c"); txt(b ? "いちばん速い" : sg(a[i] - mn), 306, y + 3, 10, b ? GR : "#b8c8ec", "right", 62); }
    DS.rect(14, 162, 292, 1, "#3c5488"); txt("タイム", 14, 169, 10, "#b8c8ec"); dig(ok.length === 5 ? fmt(R.sum) : "-'--\"--", 152, 184, 16, "#fff", "right"); txt("ベスト タイム", 14, 191, 9, YL, "left", 60); dig(r.total ? fmt(r.total) : "-'--\"--", 152, 202, 10, YL, "right"); txt("ベスト ラップ", 170, 191, 9, GR, "left", 60); dig(r.lap ? fmt(r.lap) : "-'--\"--", 306, 202, 10, GR, "right"); if (R.done && V.rank) { dig(String(V.rank), 270, 184, 18, "#fff", "center"); txt("位", 288, 171, 11, "#fff"); }
  }

  // ---- 2．コース：全体図 ----
  function drawCourse(V) {
    var g = DS.g, C = FL.course, X = 4, Y = 4, W = 312, H = 152; back(); if (!C) return wait(V); var on = FL.racing(V) && C.id === FL.id(V), b = C.box, M = 230, bw = b[2] - b[0] + M * 2, bh = b[3] - b[1] + M * 2, z = Math.min(W / bw, (H - 14) / bh), ox = X + W / 2 - (b[0] + b[2]) / 2 * z, oy = Y + 14 + (H - 14) / 2 - (b[1] + b[3]) / 2 * z; g.save(); cut(g, X, Y, W, H, 6); g.clip(); g.fillStyle = C.edge; g.fillRect(X, Y, W, H); g.imageSmoothingEnabled = true; if ("imageSmoothingQuality" in g) g.imageSmoothingQuality = "high"; g.drawImage(C.c, ox, oy, 8192 * z, 4096 * z); g.fillStyle = "rgba(4,8,28,.3)"; g.fillRect(X, Y, W, H);
    // 走る道すじ（ゲームが持っている線）と，きついカーブの番号
    g.lineJoin = "round"; g.strokeStyle = "rgba(56,232,255,.9)"; g.lineWidth = 1.5; g.beginPath(); C.p.forEach(function (q, i) { g[i ? "lineTo" : "moveTo"](ox + q[0] * z, oy + q[1] * z); }); g.closePath(); g.stroke();
    C.curves.forEach(function (q) { if (q.top <= 0.75) return; g.fillStyle = RD; g.beginPath(); g.arc(ox + q.x * z, oy + q.y * z, 2.4, 0, 6.3); g.fill(); }); var s0 = FL.at(C, 0), s1 = FL.at(C, 200), sa = Math.atan2(s1[0] - s0[0], s0[1] - s1[1]); g.save(); g.translate(ox + s0[0] * z, oy + s0[1] * z); g.rotate(sa); for (var i = 0; i < 8; i++) { g.fillStyle = i & 1 ? "#fff" : "#101430"; g.fillRect(-8 + i * 2, -1.5, 2, 1.5); g.fillStyle = i & 1 ? "#101430" : "#fff"; g.fillRect(-8 + i * 2, 0, 2, 1.5); } g.restore();
    if (on) { var G = save.ghost[C.id], gp = G && R && R.ok ? ghostAt(G, R.t - R.sum) : null; if (gp) car(ox + gp[0] * z, oy + gp[1] * z, gp[2], 0.8, "#ffffff", false, 0.6); for (i = 4; i >= 0; i--) car(ox + V["x" + i] * z, oy + V["y" + i] * z, rad(V["d" + i]), i ? 0.8 : 1.1, colr(V, i), !i); }
    g.restore(); title(V, X, Y, W); g.strokeStyle = CY; g.lineWidth = 1.1; cut(g, X + 0.5, Y + 0.5, W - 1, H - 1, 6); g.stroke();
    var r = save.rec[C.id] || {}, laps = R && R.id === C.id ? R.laps : [], l = on ? lapN(V) : -1; for (i = 0; i < 5; i++) { var x = 4 + i * 42.5, now = i === l && R && R.ok, v = laps[i] ? laps[i] : now ? R.t - R.sum : null, best = laps[i] && r.lap && Math.abs(laps[i] - r.lap) < 0.006; panel(x, 161, 39.5, 49, now ? YL : best ? GR : "#4868b0"); dig(String(i + 1), x + 19.7, 177, 11, now ? YL : "#8aa0d0", "center"); if (v !== null) dig(v.toFixed(v < 99.95 ? 2 : 1), x + 20.5, 194, 9.4, best ? GR : now ? YL : "#fff", "center"); if (laps[i] && r.lap) txt(best ? "ベスト" : sg(laps[i] - r.lap), x + 19.7, 198, 8, best ? GR : "#b8c8ec", "center", 36); }
    panel(217, 161, 99, 49, MG); txt("ベスト ラップ", 223, 165, 8, "#b8c8ec", "left", 50); dig(r.lap ? fmt(r.lap) : "-'--\"--", 310, 184, 9.5, GR, "right"); txt("ベスト タイム", 223, 188, 8, "#b8c8ec", "left", 50); dig(r.total ? fmt(r.total) : "-'--\"--", 310, 207, 9.5, YL, "right");
  }

  // ---- 3．きろく：15 コースと，コースえらび ----
  function drawRecord(V) {
    var g = DS.g, i; back(); for (i = 0; i < 3; i++) { var on = league === i, cc = ["#4a88ff", MG, YL][i]; panel(4 + i * 105.5, 4, 101, 18, on ? "#ffffff" : cc); if (on) DS.rect(7 + i * 105.5, 7, 95, 12, cc); txt(LEAGUE[i], 54.5 + i * 105.5, 7, 10.5, on ? "#081028" : cc, "center", 92); DS.hit("lg:" + i, 2 + i * 105.5, 0, 105, 26); }
    for (i = 0; i < 5; i++) {
      var id = league * 5 + i, r = save.rec[id] || {}, y = 27 + i * 34, sel = save.pick === id, rt = save.route[id]; panel(4, y, 312, 31, sel ? YL : "#4868b0"); if (rt) shape(rt, 8, y + 2, 44, 27, sel ? YL : CY); else dig("-", 30, y + 23, 15, "#3c5488", "center"); txt(NAME[id], 58, y + 4, 11, "#fff", "left", 104); txt(r.n ? "走った 回数 " + r.n + (r.rank ? "　最高 " + r.rank + "位" : "") : r.lap ? "ラップの きろくあり" : "まだ きろくが ありません", 58, y + 18, 8, r.n ? "#b8c8ec" : DIM, "left", 104); txt("ラップ", 168, y + 5, 7.5, GR); dig(r.lap ? fmt(r.lap) : "-'--\"--", 248, y + 13, 9.5, r.lap ? "#fff" : DIM, "right"); txt("タイム", 168, y + 19, 7.5, YL); dig(r.total ? fmt(r.total) : "-'--\"--", 248, y + 27, 9.5, r.total ? "#fff" : DIM, "right");
      cut(g, 256, y + 4, 54, 23, 5); g.fillStyle = sel ? YL : "#16244e"; g.fill(); g.strokeStyle = sel ? "#fff" : CY; g.lineWidth = 1; g.stroke(); txt(sel ? "よやく中" : "ここから", 283, y + 5.5, 9, sel ? "#101430" : CY, "center", 48); txt(sel ? "とりけす" : "スタート", 283, y + 15.5, 9, sel ? "#101430" : CY, "center", 48); DS.hit("go:" + id, 252, y, 66, 33);
    }
    txt(msgT > 0 ? msg : save.pick >= 0 ? "グランプリで リーグを 決めると " + NAME[save.pick] + "から はじまります" : "「ここから スタート」は グランプリに きく おたすけです", 160, 199, 9, msgT > 0 || save.pick >= 0 ? YL : "#8aa0d0", "center", 306);
  }
  function shape(p, x, y, w, h, c) { var g = DS.g, a = [9e9, 9e9, 0, 0]; p.forEach(function (q) { a[0] = Math.min(a[0], q[0]); a[1] = Math.min(a[1], q[1]); a[2] = Math.max(a[2], q[0]); a[3] = Math.max(a[3], q[1]); }); var z = Math.min((w - 4) / (a[2] - a[0]), (h - 4) / (a[3] - a[1])), ox = x + w / 2 - (a[0] + a[2]) / 2 * z, oy = y + h / 2 - (a[1] + a[3]) / 2 * z; g.save(); g.lineJoin = "round"; g.beginPath(); p.forEach(function (q, i) { g[i ? "lineTo" : "moveTo"](ox + q[0] * z, oy + q[1] * z); }); g.closePath(); g.strokeStyle = c; g.globalAlpha = 0.3; g.lineWidth = 4; g.stroke(); g.globalAlpha = 1; g.lineWidth = 1.3; g.stroke(); g.fillStyle = "#fff"; g.fillRect(ox + p[0][0] * z - 1.2, oy + p[0][1] * z - 1.2, 2.4, 2.4); g.restore(); }

  DS.dbg = function () { var V = DS.V; return { mode: [V.mode, V.sub], id: FL.id(V), course: FL.course && [FL.course.id, Math.round(FL.course.len), FL.course.curves.length], lap: lapN(V), laps: R && R.laps, sum: R && R.sum, t: R && R.t, delta: R && R.delta, gaps: [1, 2, 3, 4].map(gap), car: R && R.car.map(function (c) { return Math.round(c.p); }), rec: save.rec, ghost: Object.keys(save.ghost).map(function (k) { return [k, save.ghost[k].length]; }), tr: R && R.tr.slice(-4), tank: save.tank, pick: save.pick, pow: V.pow, msg: msg, use: R && R.use }; };
  DS.start({
    font: { rows: [], daku: "none" }, assets: {},
    init: function (V) { ["car", "crs", "mode", "sub", "prac", "left", "t0", "t1", "t2", "pow", "nsec", "safe", "rank", "spd"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); for (var i = 0; i < 5; i++) ["x", "y", "d", "s", "l", "c", "m", "b", "h"].forEach(function (k) { if (!(k + i in V)) V[k + i] = 0; }); if (DS.q.get("lg")) league = +DS.q.get("lg"); },
    update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; [drawNavi, drawCourse, drawRecord][tab](V); DK.tabs(TABS, tab, { bg: BG, on: CY, on2: "#1890d8", off: "#1c2a5c", off2: "#101a40", inkOn: "#041028", inkOff: "#b8ccff", line: "#0a1238", z: 12.5 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); if (tab === 2) { var i = FL.id(DS.V); if (DS.V.mode === 2 && i >= 0) league = i / 5 | 0; } } else if (id === "tank") tank(DS.V); else if (id.indexOf("lg:") === 0) league = +id.slice(3); else if (id.indexOf("go:") === 0) pick(+id.slice(3)); }
  });
})();
