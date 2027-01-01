/* スーパーマリオカート：進む向きに回るナビ・全員との秒差・ベストラップとの差・コースごとの記録・アイテムのポケット．絵は live.js が遊んでいるゲームから読む */
(function () {
  "use strict";
  var INK = "#101410", LED = "#ff9a28", TABS = ["ナビ", "コース", "きろく"], CHAR = ["マリオ", "ルイージ", "クッパ", "ピーチ", "ドンキーJR", "ノコノコ", "キノピオ", "ヨッシー"], KC = ["#e83020", "#30b040", "#f0a020", "#ff90c0", "#a03828", "#e8c890", "#ffffff", "#60d840"];
  var ORDER = [7, 19, 16, 17, 15, 18, 1, 2, 3, 0, 13, 10, 12, 9, 14, 11, 6, 8, 4, 5], CNAME = ["マリオサーキット 1", "ドーナツへいや 1", "おばけぬま 1", "クッパじょう 1", "マリオサーキット 2", "チョコレーとう 1", "おばけぬま 2", "ドーナツへいや 2", "クッパじょう 2", "マリオサーキット 3", "ノコノコビーチ 1", "チョコレーとう 2", "バニラレイク 1", "クッパじょう 3", "マリオサーキット 4", "ドーナツへいや 3", "ノコノコビーチ 2", "おばけぬま 3", "バニラレイク 2", "レインボーロード"], CUPS = ["キノコ", "フラワー", "スター", "スペシャル"];
  var ITEM = ["キノコ", "はね", "スター", "バナナ", "ミドリこうら", "アカこうら", "テレサ", "コイン", "サンダー"], IPTR = [0x85, 0x90, 0x86, 0x87, 0x88, 0x89, 0x9F, 0x8A, 0x8B], CLS = ["50cc", "100cc", "150cc", "タイムアタック"];
  var tab = +(DS.q.get("tab") || 0), msg = "", msgT = 0, cup = 0, cls = -1, R = null, ang = null, px = 0, py = 0, delta = null, deltaT = 0;
  var save = Object.assign({ pocket: -1, rec: {}, split: {} }, DS.load("smk_ds", {}));
  function persist() { DS.save("smk_ds", save); }
  function say(s, t) { msg = s; msgT = t || 45; }
  function bcd(v) { return (v >> 4) * 10 + (v & 15); }
  function clock(V) { return bcd(V.t2) * 60 + bcd(V.t1) + bcd(V.t0) / 100; }
  function cum(V, i) { return V["a" + i] === 255 ? null : bcd(V["m" + i]) * 60 + bcd(V["b" + i]) + bcd(V["a" + i]) / 100; }
  function fmt(t) { var c = Math.round(t * 100), m = c / 6000 | 0, s = (c % 6000) / 100 | 0, h = c % 100; return m + "'" + (s < 10 ? "0" : "") + s + "\"" + (h < 10 ? "0" : "") + h; }
  function sg(t) { return (t < 0 ? "-" : "+") + Math.abs(t).toFixed(2); }
  function classOf(V) { return V.kind === 4 ? 3 : Math.min(2, V.cls >> 1); }
  function lapOf(V, k) { return V["l" + k] - 127; }      // 0＝線を越える前，1〜5＝走っている周，6＝ゴール
  function cname(t) { var i = ORDER.indexOf(t); return i < 0 ? "バトルコース" : CNAME[i]; }
  function one(V) { return V.two === 2; }      // 1プレイヤーのレースか
  function solo(V) { return V.kind === 4; }

  // ---- 走りの記録：通過点ごとの時刻を覚え，秒差とベストラップとの差を出す ----
  function start(V) { R = { lap: lapOf(V, 0), ok: false, trk: V.trk, cls: classOf(V), pass: [], last: [], from: 0, split: {}, laps: [], fin: {}, done: false, base: null }; for (var i = 0; i < 8; i++) { R.pass.push({}); R.last.push(""); } R.base = save.split[R.trk + ":" + R.cls] || null; delta = null; }
  function follow(V) {
    var t = clock(V), k, n = 0; if (!R || R.trk !== V.trk || V.sub === 4 || t + 1 < R.t) start(V); R.t = t; if (V.sub !== 6) return;
    for (k = 1; k < 8; k++) if (lapOf(V, k) > 5 && !(k in R.fin)) R.fin[k] = DS.tick;      // ゴールした順（ゴールしたあとも走りつづけるので，周と通過点では並べられない）
    for (k = 0; k < 8; k++) { var l = lapOf(V, k), key = l + ":" + V["p" + k]; if (l < 0 || l > 6 || key === R.last[k]) continue; R.last[k] = key; if (!(key in R.pass[k])) R.pass[k][key] = t; }
    var lap = lapOf(V, 0), cp = V.p0; if (lap !== R.lap) { if (lap === R.lap + 1 && R.lap >= 1) R.wait = { i: lap - 2, sp: R.ok ? R.split : null }; if (lap === R.lap + 1) { R.from = t; R.split = {}; R.ok = true; } R.lap = lap; }
    if (R.wait && cum(V, R.wait.i) !== null) { var q = R.wait; R.wait = null; lapDone(V, q.i, q.sp); }      // 線を越えてから，ゲームが時間を書くまで少し間がある
    if (R.ok && lap >= 1 && lap <= 5 && !(cp in R.split) && t >= R.from && cp < 100) { R.split[cp] = t - R.from; if (R.base && cp in R.base && cp > 0) { delta = R.split[cp] - R.base[cp]; deltaT = DS.tick; } }
  }
  function lapDone(V, i, split) {
    var a = cum(V, i), b = i ? cum(V, i - 1) : 0; if (a === null || b === null) return; var lt = a - b, k = R.trk + ":" + R.cls, r = save.rec[k] || (save.rec[k] = {}); if (lt < 5 || lt > 600) return; R.laps[i] = lt;
    if (!r.lap || lt < r.lap - 0.001) { var first = !r.lap; r.lap = lt; var sp = {}; for (var c in split) sp[c] = Math.round(split[c] * 100) / 100; if (split && Object.keys(split).length > 9) { save.split[k] = sp; R.base = sp; } if (!first) say("ベストラップ！ " + fmt(lt), 70); }
    if (i === 4) { R.done = true; r.n = (r.n || 0) + 1; r.rank = Math.min(r.rank || 9, (V.r0 >> 1) + 1); if (!r.total || a < r.total - 0.001) { var f0 = !r.total; r.total = a; say(f0 ? "ゴール！ きろくを つけた" : "コース レコード！ " + fmt(a), 100); } else say("ゴール！ ベストまで " + sg(a - r.total), 90); }
    R.from = a; delta = null; persist();
  }
  function gap(k) {      // 自分との秒差（＋＝うしろ）：2人とも通った，いちばん新しい通過点で比べる
    if (!R || !k || lapOf(DS.V, 0) < 1 || lapOf(DS.V, 0) > 5) return null; var a = R.pass[0], b = R.pass[k], best = null; for (var c in b) if (c in a) { var t = Math.max(a[c], b[c]); if (best === null || t > best[0]) best = [t, b[c] - a[c]]; } var v = best ? best[1] : null, i = order(DS.V), up = i.indexOf(k) < i.indexOf(0), u = up ? b : a, w = up ? a : b, far = null;
    if (v === null || (v > 0) === up) { for (c in u) if (!(c in w) && (far === null || u[c] < far)) far = u[c]; if (far !== null) v = up ? far - R.t : R.t - far; else if (v !== null) v = 0; } return v;      // 追いこした直後は，相手がまだ通っていない所を通ってからの時間で
  }

  // 並び：自分の順位はゲームの値．ほかの7人の値は動かないので，周・通過点・そこを通った時刻で並べる
  function order(V) { var o = [], i; for (i = 1; i < 8; i++) o.push(i); function at(k) { var key = lapOf(V, k) + ":" + V["p" + k]; return R && key in R.pass[k] ? R.pass[k][key] : 9999; } o.sort(function (a, b) { if (R && (a in R.fin || b in R.fin)) { var fa = a in R.fin ? R.fin[a] : 1e9, fb = b in R.fin ? R.fin[b] : 1e9; if (fa !== fb) return fa - fb; } return lapOf(V, b) - lapOf(V, a) || V["p" + b] - V["p" + a] || at(a) - at(b) || V["r" + a] - V["r" + b]; }); o.splice(Math.min(7, V.r0 >> 1), 0, 0); return o; }

  // ---- おたすけ：アイテムのポケット ----
  function give(v) { DS.writes([[0x7E0D70, v], [0x7E0D74, IPTR[v]], [0x7E0D75, 0xB3], [0x7E0D78, 12], [0x7E0D79, 0], [0x7E0D71, 0x80]]); }
  function pocket(V) {
    if (!KL.racing(V) || V.sub !== 6 || lapOf(V, 0) > 5) return say("レースの さいちゅうに さわってね"); if (solo(V)) return say("タイムアタックでは つかえないよ"); if (!one(V)) return say("1プレイヤーの ときに つかってね"); if (V.ist & 0x3F || V.ist === 0x80) return say("ルーレットが とまってから！");
    var has = V.ist === 0xC0, p = save.pocket; if (!has && V.ist !== 0) return say("アイテムを つかいおわってから！"); if (!has && p < 0) return say("アイテムを 取ってから さわってね"); if (has && V.item > 8) return;
    if (!has) { give(p); save.pocket = -1; say(ITEM[p] + "を 出した！"); } else { save.pocket = V.item; if (p < 0) { give(7); say(ITEM[V.item] + "を しまった．おつりは コイン！"); } else { give(p); say(ITEM[V.item] + "と " + ITEM[p] + "を いれかえた！"); } } V.ist = 0x80; persist(); DS.buzz(20); DK.kick("pk");
  }

  function update(V, first) { if (first) R = null; KL.tick(V); if (KL.racing(V) && one(V)) follow(V); else if (V.mode !== 2) { if (R && !R.done) R = null; delta = null; } }

  // ---- 部品：ドライバーセレクトの鉄板と電光板 ----
  function plate() {
    DK.put("plate", 0, 0, 320, 240, function (g, w, h) { g.fillStyle = "#8c8478"; g.fillRect(0, 0, w, h); for (var y = 0; y < h; y += 4) for (var x = (y & 4) / 2; x < w; x += 4) { g.fillStyle = "#6c665c"; g.fillRect(x, y, 2, 2); g.fillStyle = "#a8a092"; g.fillRect(x + 1, y + 1, 1, 1); } g.fillStyle = DK.grad(g, 0, 0, 0, h, ["rgba(20,30,20,.25)", "rgba(0,0,0,.55)"]); g.fillRect(0, 0, w, h); });
  }
  function panel(x, y, w, h, dark) { DK.put("pn" + [w, h, dark], x - 2, y - 2, w + 5, h + 6, function (g) { g.translate(2, 2); g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(1.5, 2.5, w, h); g.fillStyle = "#20281f"; g.fillRect(0, 0, w, h); g.fillStyle = dark ? "#0a0d0a" : DK.grad(g, 0, 0, 0, h, ["#56684f", "#3c4a38"]); g.fillRect(1.5, 1.5, w - 3, h - 3); if (!dark) { g.fillStyle = "rgba(255,255,255,.22)"; g.fillRect(1.5, 1.5, w - 3, 1); g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(1.5, h - 3, w - 3, 1.5); } }); }
  function checker(x, y, w, h, s) { DK.put("ck" + [w, h, s], x, y, w, h, function (g) { for (var j = 0; j * s < h; j++) for (var i = 0; i * s < w; i++) { g.fillStyle = i + j & 1 ? "#f4f4f0" : "#181818"; g.fillRect(i * s, j * s, s, s); } }); }
  function txt(s, x, y, z, c, a, max) { DK.fitx(s, x, y, z, c || "#f0f4e8", a || "left", max || 300, true); }
  function dig(s, x, y, z, c, a, e) { var g = DS.g; g.save(); g.font = "italic 900 " + z + "px 'Arial Black','Helvetica Neue','Noto Sans',sans-serif"; g.textBaseline = "alphabetic"; g.textAlign = a || "left"; g.lineJoin = "round"; if (e) { g.strokeStyle = e; g.lineWidth = z > 14 ? 3.4 : 2.4; g.strokeText(s, x, y); } g.fillStyle = c; g.fillText(s, x, y); g.restore(); }
  function head(k, x, y, s, me) { var g = DS.g; g.fillStyle = me ? "#ffe030" : "#e8f0e0"; g.beginPath(); g.arc(x, y, 10.8 * s, 0, 6.3); g.fill(); g.fillStyle = "#0c3034"; g.beginPath(); g.arc(x, y, 9.2 * s, 0, 6.3); g.fill(); if (!DK.artc("h" + k, x, y + 0.3, s * 0.92)) { g.fillStyle = KC[k]; g.beginPath(); g.arc(x, y, 7 * s, 0, 6.3); g.fill(); } }
  function item(v, x, y, z) {      // アイテムの絵（自分で描いた絵）
    var g = DS.g, i; g.save(); g.translate(x, y); g.scale(z, z); g.lineWidth = 1.2; g.strokeStyle = INK; function shell(c) { g.fillStyle = "#fff4d0"; g.beginPath(); g.ellipse(0, 4, 9, 4, 0, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = c; g.beginPath(); g.arc(0, 3, 8.4, 3.14, 0); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "rgba(255,255,255,.5)"; g.fillRect(-4, -2.6, 3, 2.4); g.fillRect(1.4, -3.4, 3, 2.4); }
    if (v === 0) { g.fillStyle = "#ffe4b8"; DK.rr(g, -4.4, 0, 8.8, 8, 3); g.fill(); g.stroke(); g.fillStyle = "#e83020"; g.beginPath(); g.ellipse(0, -1, 9, 7.4, 0, 3.0, 6.42); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.arc(0, -4.4, 2.7, 0, 6.3); g.arc(-6, -2, 1.7, 0, 6.3); g.arc(6, -2, 1.7, 0, 6.3); g.fill(); }
    else if (v === 1) { g.rotate(0.6); g.fillStyle = "#fff"; g.beginPath(); g.ellipse(0, -1, 4, 9, 0, 0, 6.3); g.fill(); g.stroke(); g.strokeStyle = "#e87030"; g.beginPath(); g.moveTo(0, -8); g.lineTo(0, 10); g.stroke(); }
    else if (v === 2) { DK.star(0, 0, 10.4, INK); DK.star(0, 0, 8.8, "#ffd820"); g.fillStyle = INK; g.fillRect(-2.6, -2, 1.4, 3); g.fillRect(1.2, -2, 1.4, 3); }
    else if (v === 3) { g.fillStyle = "#ffe040"; g.beginPath(); g.moveTo(-1.5, -9); g.quadraticCurveTo(1, -4, 2, -1); g.quadraticCurveTo(8, 2, 9, 7); g.quadraticCurveTo(4, 5, 0, 5); g.quadraticCurveTo(-4, 5, -9, 7); g.quadraticCurveTo(-8, 2, -3, -1); g.closePath(); g.fill(); g.stroke(); }
    else if (v === 4) shell("#30b040"); else if (v === 5) shell("#e03020");
    else if (v === 6) { g.fillStyle = "#fff"; g.beginPath(); g.arc(0, 0, 8.6, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = INK; g.fillRect(-4, -4, 2, 4); g.fillRect(1.6, -4, 2, 4); g.fillStyle = "#e04060"; g.beginPath(); g.arc(0, 3, 3, 0, 3.14); g.fill(); }
    else if (v === 7) { g.fillStyle = "#ffd020"; g.beginPath(); g.ellipse(0, 0, 6.4, 8.6, 0, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = "#b87800"; g.fillRect(-1.3, -5, 2.6, 10); }
    else if (v === 8) { g.fillStyle = "#ffe830"; g.beginPath(); g.moveTo(3, -10); g.lineTo(-7, 1); g.lineTo(-1, 1); g.lineTo(-4, 10); g.lineTo(7, -2); g.lineTo(1, -2); g.closePath(); g.fill(); g.stroke(); } g.restore();
  }
  function banner(V, x, y, w) {      // 電光板：知らせ，なければコースの名前と周
    panel(x, y, w, 17, true); if (msgT > 0) { txt(msg, x + w / 2, y + 3, 10.5, LED, "center", w - 10); return; } var on = KL.racing(V); if (!on) { txt("スーパーマリオカート", x + w / 2, y + 3, 10.5, LED, "center", w - 10); return; }
    txt(cname(V.trk), x + 6, y + 3.4, 10, LED, "left", w - 70); var l = lapOf(V, 0); txt(l > 5 ? "ゴール" : l === 5 ? "さいごの 周" : "のこり " + (6 - Math.max(1, l)) + "周", x + w - 6, y + 3.4, 10, l >= 5 ? "#ff5040" : "#70e060", "right", 60);
  }
  function wait(x, y, w, h) { var g = DS.g, i; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = "#58585c"; g.fillRect(x, y, w, h); g.fillStyle = "#6c6c70"; for (i = 0; i < 8; i++) g.fillRect(x, y + i * 26 + (DS.tick * 2) % 52 - 26, w, i & 1 ? 0 : 26); checker(x, y + h * 0.3, w, 12, 6); for (i = 0; i < 8; i++) head(i, x + w / 2 + (i % 4 - 1.5) * Math.min(38, w / 4.6), y + h * 0.56 + (i >> 2) * 28 + (Math.abs(Math.sin(DS.tick / 6 + i)) * -3), 1.1); var V = DS.V, two = (V.mode === 14 || V.mode === 2 && !one(V)) && (V.sub === 4 || V.sub === 6); DK.txt(two ? "ナビは 1人で あそぶときに うごきます" : "レースが はじまると ナビが うごきます", x + w / 2, y + 16, Math.min(12, w / 21), "#fff", "center", INK, 3); g.restore(); }

  // ---- 1．ナビ ----
  function lerp(a, b, f) { var d = ((b - a) % 6.28319 + 9.42478) % 6.28319 - 3.14159; return a + d * f; }
  function drawNavi(V) {
    var g = DS.g, C = KL.course, X = 4, Y = 24, W = 196, H = 187; plate(); banner(V, 3, 3, 314); panel(X - 2, Y - 2, W + 4, H + 4, true);
    if (!KL.racing(V) || !C || C.trk !== V.trk || !one(V)) { wait(X, Y, W, H); side(V); return; }
    var a = V.d0 / 65536 * 6.28319; if (ang === null || Math.abs(px - V.x0) + Math.abs(py - V.y0) > 200) { ang = a; px = V.x0; py = V.y0; } ang = lerp(ang, a, 0.35); px += (V.x0 - px) * 0.5; py += (V.y0 - py) * 0.5;
    var z = 0.78 - Math.min(0.2, V.speed / 1024 * 0.2), cx = X + W / 2, cy = Y + H * 0.7; g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip(); g.fillStyle = C.edge; g.fillRect(X, Y, W, H);
    g.save(); g.translate(cx, cy); g.rotate(-ang); g.scale(z, z); g.imageSmoothingEnabled = true; g.drawImage(C.c, -px, -py); g.restore();
    var o = order(V), i, c = Math.cos(-ang), s = Math.sin(-ang); if (!solo(V)) for (i = 7; i > 0; i--) { var dx = (V["x" + i] - px) * z, dy = (V["y" + i] - py) * z, x = cx + dx * c - dy * s, y = cy + dx * s + dy * c; if (x < X - 10 || x > X + W + 10 || y < Y - 10 || y > Y + H + 10) continue; head(V["c" + i] >> 1, x, y, 0.95); dig(String(o.indexOf(i) + 1), x + 9, y - 4, 9, "#fff", "center", INK); }
    g.save(); g.translate(cx, cy); g.fillStyle = "rgba(255,230,40,.22)"; g.beginPath(); g.moveTo(0, 0); g.lineTo(-34, -86); g.lineTo(34, -86); g.fill(); g.fillStyle = "#ffe030"; g.strokeStyle = INK; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, -19); g.lineTo(6, -9); g.lineTo(-6, -9); g.closePath(); g.fill(); g.stroke(); g.restore(); head(V.c0 >> 1, cx, cy, 1.05, true);
    g.save(); g.translate(X + 17, Y + H - 17); g.fillStyle = "rgba(10,14,10,.7)"; g.beginPath(); g.arc(0, 0, 13, 0, 6.3); g.fill(); g.rotate(-ang); g.fillStyle = "#ff4030"; g.beginPath(); g.moveTo(0, -11); g.lineTo(4, 0); g.lineTo(-4, 0); g.fill(); g.fillStyle = "#e8ece0"; g.beginPath(); g.moveTo(0, 11); g.lineTo(4, 0); g.lineTo(-4, 0); g.fill(); g.restore();
    if (delta !== null && lapOf(V, 0) <= 5) { var good = delta <= 0; DK.rr(g, X + W - 95, Y + H - 31, 92, 28, 5); g.fillStyle = "rgba(8,12,8,.78)"; g.fill(); txt("ベストラップとの 差", X + W - 49, Y + H - 28.4, 7.5, "#c8d0c0", "center", 86); dig(sg(delta), X + W - 49, Y + H - 8, 13, good ? "#58f060" : "#ff6048", "center"); if (DS.tick - deltaT < 8) DK.glint(X + W - 9, Y + H - 27, 6, "#fff"); }
    g.restore(); side(V);
  }
  function side(V) {      // 右：全員の順位と秒差（タイムアタックなら周回の時間），下にポケット
    var X = 204, W = 113, i, g = DS.g, on = KL.racing(V) && R && one(V); panel(X, 22, W, 138);
    if (on && !solo(V)) {
      var o = order(V);
      o.forEach(function (k, r) { var y = 25 + r * 16.6, me = k === 0, q = gap(k); if (me) { g.fillStyle = "#ffe030"; g.fillRect(X + 3, y, W - 6, 16); } dig(String(r + 1), X + 13, y + 12.6, 11, me ? INK : r < 4 ? "#fff" : "#a8b4a0", "center", me ? null : INK); head(V["c" + k] >> 1, X + 32, y + 8, 0.82, me); if (me) txt("あなた", X + W - 8, y + 3, 10, INK, "right", 50); else if (lapOf(V, k) > 5) txt("ゴール", X + W - 8, y + 3.4, 9, LED, "right", 50); else dig(q === null ? "---" : sg(q), X + W - 8, y + 12.4, 10, q === null ? "#8a9884" : q < 0 ? "#ff8068" : "#68e878", "right"); });
    } else if (on) laps(V, X, 25, W); else { txt("順位と 秒差", X + W / 2, 60, 11, "#e8ece0", "center", W - 12); txt("−は 前，＋は うしろ", X + W / 2, 80, 9, "#b8c4b0", "center", W - 12); txt("車との 秒差が 出ます", X + W / 2, 94, 9, "#b8c4b0", "center", W - 12); }
    var t = DK.t("pk", 10), p = save.pocket; panel(X, 163, W, 49, true); DK.rr(g, X + 6, 168, 39, 39, 6); g.fillStyle = "#e8ece0"; g.fill(); DK.rr(g, X + 8.5, 170.5, 34, 34, 4); g.fillStyle = "#18204c"; g.fill(); if (p >= 0) item(p, X + 25.5, 187.5 - (t >= 0 ? Math.sin(t * 3.1) * 8 : 0), 1.5); else dig("?", X + 25.5, 195, 20, "#4858a0", "center"); txt("ポケット", X + 50, 169, 10.5, LED, "left", 58); txt(p >= 0 ? ITEM[p] : "からっぽ", X + 50, 183, 9, "#fff", "left", 58); txt(p >= 0 ? "さわって 出す" : "さわって しまう", X + 50, 196, 8, "#98a890", "left", 58); DS.hit("pocket", X, 163, W, 49);
  }
  function laps(V, x, y, w) {
    var i, k = R.trk + ":" + R.cls, r = save.rec[k] || {}, l = lapOf(V, 0); for (i = 0; i < 5; i++) { var yy = y + i * 18, c = cum(V, i), b = i ? cum(V, i - 1) : 0, t = c !== null && b !== null ? c - b : i === l - 1 ? Math.max(0, clock(V) - (b || 0)) : null, best = c !== null && r.lap && Math.abs(t - r.lap) < 0.006; dig(String(i + 1), x + 13, yy + 13, 11, i === l - 1 ? "#ffe030" : "#a8b4a0", "center"); dig(t === null ? "-'--\"--" : fmt(t), x + w - 8, yy + 13, 11, best ? "#58f060" : c !== null ? "#fff" : i === l - 1 ? "#ffe030" : "#788474", "right"); }
    DS.rect(x + 6, y + 93, w - 12, 1, "#a8b4a0"); txt("ベスト ラップ", x + 8, y + 98, 8.5, LED, "left", 46); dig(r.lap ? fmt(r.lap) : "---", x + w - 8, y + 107, 9, "#fff", "right"); txt("ベスト タイム", x + 8, y + 115, 8.5, LED, "left", 46); dig(r.total ? fmt(r.total) : "---", x + w - 8, y + 124, 9, "#fff", "right");
  }

  // ---- 2．コース ----
  function drawCourse(V) {
    var g = DS.g, C = KL.course, i, X = 5, Y = 24, W = 187; plate(); banner(V, 3, 3, 314); panel(X - 2, Y - 2, W + 4, W + 4, true); if (!C || !one(V)) wait(X, Y, W, W); else {
      g.imageSmoothingEnabled = true; if ("imageSmoothingQuality" in g) g.imageSmoothingQuality = "high"; g.drawImage(C.c, X, Y, W, W); if (KL.racing(V) && C.trk === V.trk) { var s = W / 1024; for (i = solo(V) ? 0 : 7; i >= 0; i--) { var x = X + V["x" + i] * s, y = Y + V["y" + i] * s; if (!i) { g.save(); g.translate(x, y); g.rotate(V.d0 / 65536 * 6.28319); g.fillStyle = "#ffe030"; g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -17); g.lineTo(5, -8); g.lineTo(-5, -8); g.closePath(); g.fill(); g.stroke(); g.restore(); } head(V["c" + i] >> 1, x, y, i ? 0.62 : 0.85, !i); } } }
    var x0 = 199, k = C ? C.trk : 7, cl = R && R.trk === k ? R.cls : classOf(V); panel(x0, 22, 118, 189); if (!C) { txt("走った コースの", x0 + 59, 90, 10.5, "#e8ece0", "center", 106); txt("図と きろくが 出ます", x0 + 59, 106, 10.5, "#e8ece0", "center", 106); return; }
    txt(cname(k), x0 + 59, 27, 11, "#fff", "center", 108); txt(CLS[cl], x0 + 59, 41, 9, LED, "center", 100); if (R && R.trk === k && one(V)) laps(V, x0, 53, 118); else { var r = save.rec[k + ":" + cl] || {}; txt("ベスト タイム", x0 + 59, 70, 9.5, LED, "center"); dig(r.total ? fmt(r.total) : "---", x0 + 59, 98, 15, "#fff", "center"); txt("ベスト ラップ", x0 + 59, 112, 9.5, LED, "center"); dig(r.lap ? fmt(r.lap) : "---", x0 + 59, 140, 15, "#fff", "center"); }
    var z = 0; [["?", "アイテム"], ["c", "コイン"]].forEach(function (q) { g.fillStyle = "#f0a020"; if (q[0] === "?") { g.fillRect(x0 + 9 + z, 192, 10, 10); dig("?", x0 + 14 + z, 201, 9, INK, "center"); } else { g.beginPath(); g.arc(x0 + 14 + z, 197, 4.6, 0, 6.3); g.fill(); } txt(q[1], x0 + 23 + z, 192, 8.5, "#d8e0d0", "left", 34); z += 56; });
  }

  // ---- 3．きろく ----
  function drawRecord(V) {
    var g = DS.g, c = cls < 0 ? classOf(V) : cls, i; plate(); for (i = 0; i < 4; i++) DK.btn("cls:" + i, 3 + i * 79, 3, 77, 17, CLS[i], c === i, { c: "#4a5a46", c2: "#30402e", ink: "#d8e0d0", on: "#ffb040", on2: "#e07818", inkOn: INK, line: INK, z: 10 });
    for (i = 0; i < 4; i++) DK.btn("cup:" + i, 3 + i * 79, 23, 77, 17, CUPS[i] + " カップ", cup === i, { c: ["#a03828", "#b86a20", "#a89020", "#4868a8"][i], c2: ["#702018", "#805010", "#746010", "#304878"][i], ink: "#fff", on: "#fff8d0", on2: "#f0d870", inkOn: INK, line: INK, z: 10 });
    for (i = 0; i < 5; i++) {
      var t = ORDER[cup * 5 + i], r = save.rec[t + ":" + c] || {}, y = 43 + i * 34, th = KL.thumbs[t], now = KL.racing(V) && V.trk === t; panel(3, y, 314, 32, false); if (now) { g.strokeStyle = "#ffe030"; g.lineWidth = 1.6; g.strokeRect(3.8, y + 0.8, 312.4, 30.4); } g.fillStyle = "#0a0d0a"; g.fillRect(7, y + 3, 26, 26); if (th && th.width) { g.imageSmoothingEnabled = true; g.drawImage(th, 8, y + 4, 24, 24); } else dig("?", 20, y + 22, 15, "#4a5a46", "center");
      txt(CNAME[cup * 5 + i], 39, y + 5, 11.5, "#fff", "left", 112); txt(r.n ? "走った 回数 " + r.n + (r.rank ? "　さいこう " + r.rank + "い" : "") : "まだ 走っていません", 39, y + 19.5, 8.5, r.n ? "#c0ccb8" : "#8a9884", "left", 112);
      txt("タイム", 160, y + 4, 8, LED, "left", 30); dig(r.total ? fmt(r.total) : "---", 236, y + 26, 12.5, r.total ? "#fff" : "#788474", "right"); txt("ラップ", 244, y + 4, 8, LED, "left", 30); dig(r.lap ? fmt(r.lap) : "---", 311, y + 26, 12.5, r.lap ? "#80f090" : "#788474", "right");
    }
  }

  DS.dbg = function () { var V = DS.V; return { mode: V.mode, sub: V.sub, trk: V.trk, cls: classOf(V), course: KL.course && KL.course.trk, lap: lapOf(V, 0), gaps: [1, 2, 3, 4, 5, 6, 7].map(gap), order: order(V), rec: save.rec, laps: R && R.laps, delta: delta, pocket: save.pocket, item: [V.item, V.ist], split: Object.keys(save.split), msg: msg, coin: V.coin }; };
  DS.start({
    font: { rows: [], daku: "none" }, assets: {},
    init: function (V) { ["mode", "sub", "cls", "kind", "two", "trk", "thm", "t0", "t1", "t2", "item", "ist", "coin", "speed"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); for (var i = 0; i < 8; i++) ["x", "y", "d", "r", "c", "p", "l"].forEach(function (k) { if (!(k + i in V)) V[k + i] = k === "r" || k === "c" ? i * 2 : 0; }); for (i = 0; i < 5; i++) { V["a" + i] = 255; V["b" + i] = V["m" + i] = 0; } KL.init(); },
    update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; [drawNavi, drawCourse, drawRecord][tab](V); DK.tabs(TABS, tab, { bg: "#101410", on: "#ffe030", on2: "#f0a820", off: "#4a5a46", off2: "#2c382a", inkOn: "#101410", inkOff: "#e8f0e0", line: "#0a0c0a", z: 12.5 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); if (tab === 2) { var i = ORDER.indexOf(DS.V.trk); if (KL.racing(DS.V) && i >= 0) cup = i / 5 | 0; cls = -1; } } else if (id === "pocket") pocket(DS.V); else if (id.indexOf("cls:") === 0) cls = +id.slice(4); else if (id.indexOf("cup:") === 0) cup = +id.slice(4); }
  });
})();
