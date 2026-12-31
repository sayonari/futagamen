/* 美少女戦士セーラームーン（ゲームボーイ）：場面の全体図と行き先・へんしん・話のメモ・ステージ
 * 場面の並び，扉の行き先，人物，セリフと顔は ROM から（build.py → window.SAILOR）．いまの様子は profile.json の番地 */
(function () {
  "use strict";
  var K = window.DK, W = 320, D = window.SAILOR || { scene: [[]], map: {}, tset: {}, icon: [], face: [], talk: [[]], text: [], item: [], moon: [] }, TABS = ["ちず", "へんしん", "メモ", "ステージ"], INK = "#3c2058", PINK = "#e8488c", NAVY = "#28246c", GOLD = "#f8cc50";
  var TONE = [["#fff8f0", "#f8c0ac", "#a8648c", "#381c4c"], ["#fbfff4", "#b8e0bc", "#588c90", "#1c3450"], ["#f8fcff", "#a8d8f4", "#5480c4", "#1c2c5c"], ["#fff0fc", "#cca4e4", "#6c4ca4", "#20143c"]], SKIN = ["#fffaf4", "#fcc8b8", "#c06088", "#2c1840"];
  var GHOST = ["#eef4ff", "#a4b4ec", "#5c60b4", "#1c1c50"], STAGE = ["あざぶ 10ばんがい", "10ばん ちゅうがく", "スポーツ ジム", "クインベリルの しろ"], ITEM = [["きらきら星", "しばらく 無敵！ さわるだけで 敵を たおせる", "#f0a020"], ["時計", "しばらく 敵の 動きが 止まる", "#3898d8"], ["ブローチ", "けると 光が 飛ぶ．敵に ぶつかると なくなる", "#e8488c"], ["1UP", "のこりが 1つ ふえる", "#40a868"]], SEC = [8, 13, 0, 0];
  var tab = +(DS.q.get("tab") || 0), hint = 0, age = 0, live = null, who = null, wb = false, rb = false, last = "", stay = 0, bmax = 0, open = null, page = 0, sub = 0, ask = -1, note = "", noteT = 0, memo = {}, blast = [0, 0];
  var save = Object.assign({ notes: [], top: 0, best: 0, last: 0 }, DS.load("sailorgb_ds", {})); function persist() { DS.save("sailorgb_ds", save); }
  function playing(V) { return V.fm === 3; } function talking(V) { return V.fm === 5 || V.fm === 13 || V.fm === 16 || V.fm === 18; } function burger(V) { return V.fm === 12; }
  function camx(V) { return V.cx + V.cxh * 256; } function hero(V) { return V.px + V.pxh * 256; } function scene(V) { return (D.scene[V.st] || [])[V.sc]; } function inGame(V) { return playing(V) && scene(V) && scene(V)[1] === V.map; }

  // ---- 本物の絵 ----
  function dye(tone) { var t = GK.tone(tone); return [t[3], t[2], t[1], t[0]]; }
  function level(ts, m, w, cells, key) {
    var k = "lv" + (key || ts + "/" + m + "/" + w); if (memo[k]) return memo[k]; if (!D.tset[ts] || !D.map[m]) return null;
    var g = GK.b64(D.tset[ts][0]), q = GK.b64(D.tset[ts][1]), c = cells || GK.b64(D.map[m][0]), n = w >> 4, p = VR.pic(w, 128), pal = dye(TONE[ts]);
    for (var y = 0; y < 8; y++) for (var x = 0; x < n; x++) for (var j = 0; j < 4; j++) { var t = q[c[y * 80 + x] * 4 + j]; if (t * 16 + 15 < g.length) VR.gb(p, g, t * 16, pal, x * 16 + (j & 1) * 8, y * 16 + (j >> 1) * 8); }
    return (memo[k] = p.done());
  }
  function sprite(i, list, tone) {
    var k = "sp" + i + (list ? "i" : "") + (tone || ""); if (memo[k]) return memo[k]; var a = (list || D.icon)[i]; if (!a) return null; var t = GK.tone(tone || SKIN), c = [0, t[3], t[2], t[0]], p = VR.pic(a[2], a[3]); for (var j = 0; j < a[4].length; j++) { var v = +a[4][j]; if (v) p.px[j] = c[v]; }
    return (memo[k] = p.done());
  }
  var FT = GK.b64(D.font);
  function face(i) {
    var k = "fc" + i; if (memo[k]) return memo[k]; var f = D.face[i]; if (!f) return null; var g = GK.b64(f[0]), m = GK.b64(f[1]), p = VR.pic(160, 80), pal = dye([["#fff6f8", "#fcc0c8", "#c0588c", "#341848"], ["#fffaec", "#f8d0a0", "#b06c54", "#3c1c30"], ["#f6faff", "#b8d0f4", "#5c74bc", "#1c2050"]][i % 3]);
    for (var y = 0; y < 10; y++) for (var x = 0; x < 20; x++) { var t = m[(y + 2) * 20 + x]; if (t > 127) VR.gb(p, FT, (t - 128) * 16, pal, x * 8, y * 8); else if (t * 16 + 15 < g.length) VR.gb(p, g, t * 16, pal, x * 8, y * 8); } return (memo[k] = p.done());
  }
  function font(c) { var k = "ft" + c; if (memo[k]) return memo[k]; var n = FT.length >> 4, p = VR.pic(128, ((n + 15) >> 4) * 8), q = GK.rgb(c); for (var i = 0; i < n; i++) VR.gb(p, FT, i * 16, [0, q, q, q], (i & 15) * 8, (i >> 4) * 8, 0, 0, true); return (memo[k] = p.done()); }
  // ゲームの字（1 行 16 文字）．訳さずに，そのまま出す
  function lines(t) { var o = [""]; Array.from(t).forEach(function (c) { if (c === "\n") o.push(""); else { if (Array.from(o[o.length - 1]).length >= 16) o.push(""); o[o.length - 1] += c; } }); while (o.length && !o[o.length - 1].replace(/　/g, "")) o.pop(); return o; }
  function say(t, x, y, z, c) { var g = DS.g, f = font(c), s = z / 8; g.imageSmoothingEnabled = false; Array.from(t).forEach(function (ch, i) { var a = Array.from(ch.normalize("NFD")), n = D.chars.indexOf(a[0]), m = a[1] ? a[1] === "゙" ? 0x3D : 0x3E : 0; if (n >= 0) g.drawImage(f, (n & 15) * 8, (n >> 4) * 8, 8, 8, x + i * z, y, z, z); if (m) g.drawImage(f, (m & 15) * 8, (m >> 4) * 8, 8, 8, x + i * z, y - 8 * s, z, z); }); }

  // ---- 扉と行き先 ----
  function doors(V) {
    var k = "dr" + V.map; if (memo[k]) return memo[k]; var M = D.map[V.map], c = GK.b64(M[0]), o = [], by = {};
    [1, 2].forEach(function (d) { var a = M[d], i = 0; while (i < a.length) { if (a[i] === 255) { i++; continue; } var j = i; while (j < a.length && a[j] === a[i]) j++; var kind = ""; for (var x = i; x < j; x++) for (var y = 0; y < 8; y++) { var t = c[y * 80 + x]; if (d === 1 && t > 7 && t < 11) kind = "up"; else if (d === 1 && t > 10 && t < 13) kind = "talk"; else if (d === 2 && t > 4 && t < 8) kind = "down"; if (kind) break; }
      if (!kind && d === 1) for (x = Math.max(0, i - 1); x <= Math.min(79, j); x++) for (y = 0; y < 8; y++) if ((t = c[y * 80 + x]) === 13 || t === 14) kind = "edge";
      if (kind) { var to = kind === "talk" ? a[i] : a[i] & 31, id = (kind === "talk" ? "t" : "s") + to, q = by[id]; if (q) q.at.push([i, j, kind]); else o.push(by[id] = { talk: kind === "talk", to: to, at: [[i, j, kind]] }); } i = j; } });
    o.sort(function (a, b) { return a.at[0][0] - b.at[0][0]; }); return (memo[k] = o);
  }
  // つぎの目あて：[地図, 人の話の番号 か 扉の話の番号, 文]
  function goal(V) {
    if (V.form) return null; if (V.st === 0) return !V.f3 ? [2, "t12", "宝石の お店へ 行ってみよう"] : !V.f2 ? [0, 9, "ルナが 家の 前で 待っているよ"] : [2, "t12", "もう一度 宝石の お店へ！"];
    if (V.st === 1) return !V.f2 ? [12, 7, "ろうかに ルナが 来ているよ"] : !V.f5 ? [14, 9, "放送室の 女の人と 話そう"] : [11, 11, "ルナの 所へ 行こう"];
    if (V.st === 2) return !V.f4 ? [21, 2, "なるちゃんと いっしょに 中へ"] : V.map === 27 ? [27, "t8", "とびらを あけてみよう"] : !V.f2 ? [26, 4, "はるな先生と 話そう"] : !V.f6 ? [25, 6, "立入禁止の 人と 話そう"] : [25, 7, "ルナの 所へ 行こう"];
    return null;
  }
  function route(V, g) { if (V.map === g[0]) return null; var S = D.scene[V.st], from = {}, q = [V.sc]; from[V.sc] = [-1, null]; while (q.length) { var s = q.shift(), m = S[s][1]; if (m === g[0]) { while (from[s][0] !== V.sc) s = from[s][0]; return from[s][1]; } var ds = doors({ map: m }); for (var i = 0; i < ds.length; i++) if (!ds[i].talk && S[ds[i].to] && !(ds[i].to in from)) { from[ds[i].to] = [s, ds[i]]; q.push(ds[i].to); } } return false; }

  // ---- 読みこみ ----
  function read(V) {
    if (rb) return; rb = true; var key = V.st + "/" + V.sc; VR.many([[0xC000, 640], [0xDA00, 256]], function (a) { rb = false; var U = DS.V; if (!a || !inGame(U) || U.st + "/" + U.sc !== key) return; var c = a[0], n = 0, s = scene(U), w = s[3] >> 4, o = GK.b64(D.map[U.map][0]); for (var i = 0; i < 640; i++) if (i % 80 < w && c[i] !== o[i]) n = n * 31 + i + c[i] | 0; if (live && live.key === key && live.sum === n) { live.ent = a[1]; return; } live = { key: key, sum: n, cells: c.slice(), ent: a[1], pic: n ? level(s[0], U.map, s[3], c, "live" + key + "/" + n) : level(s[0], U.map, s[3]) }; });
  }
  function record(V) { if (V.fm === 16 || V.fm === 18) { var f = D.talk[0][2]; return [V.txt, f && f[0][1]]; } var T = (D.talk[V.st] || [])[V.grp], r = T && T[V.rec / 9]; return r && r[0] === V.txt ? r : null; }
  function update(V, first) {
    age++; if (noteT > 0) noteT--; if (hint > 0) hint--; if (ask >= 0 && --blast[1] <= 0) ask = -1; var k = V.fm + "/" + V.st + "/" + V.sc; stay = k === last ? stay + 1 : 0; last = k; if (!stay) { who = null; if (!V.boss) bmax = 0; if (playing(V)) { live = null; hint = 0; } }
    if (inGame(V)) { if (stay > 1 && (!live || age % 6 === 0)) read(V); if (stay > 2 && tab === 0 && !wb) { wb = true; GK.people(GK.tone(SKIN), function (a) { wb = false; if (a && inGame(DS.V)) who = { c: a.c, x: camx(DS.V) }; }, { bottom: 128 }); } if (V.st < 4 && V.st > save.top) { save.top = V.st; persist(); } if (V.boss && V.bhp > bmax) bmax = V.bhp; }
    if (talking(V) && stay > 3) { var r = record(V); if (r && r[0] > 3 && r[0] !== 0x8E && D.text[r[0]]) { var id = r[0] * 64 + r[1]; if (save.notes[0] !== id) { save.notes = [id].concat(save.notes.filter(function (n) { return n !== id; })); persist(); } } }
    if (burger(V) && !first) { var z = kcal(V); if (V.bs >= 2 && z > 0) { if (z !== save.last) { save.last = z; if (z > save.best) { save.best = z; note = "しんきろく！"; noteT = 60; } persist(); } } }
  }
  function kcal(V) { var d = function (n) { return Math.max(0, n - 1); }; return d(V.k2) * 1000 + d(V.k1) * 100 + d(V.k0) * 10; }

  // ---- 飾り ----
  function moon(x, y, r, c, a) { var g = DS.g; g.save(); g.globalAlpha = a === undefined ? 1 : a; g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0.9, 5.4); g.arc(x + r * 0.42, y - r * 0.12, r * 0.78, 5.0, 1.2, true); g.fill(); g.restore(); }
  function heart(x, y, r, c) { var g = DS.g; g.fillStyle = c; g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - r * 2, y - r * 0.3, x - r * 0.9, y - r * 1.4, x, y - r * 0.45); g.bezierCurveTo(x + r * 0.9, y - r * 1.4, x + r * 2, y - r * 0.3, x, y + r); g.fill(); }
  function back(V) {
    var f = V.form && inGame(V); K.put(f ? "bg2" : "bg1", 0, 0, W, 240, function (g) { g.fillStyle = K.grad(g, 0, 0, 80, 240, f ? ["#282060", "#6c3c98", "#d868a4"] : ["#ffe4ec", "#ffc4d8", "#d8c0f4"]); g.fillRect(0, 0, W, 240); var R = K.rnd(5); for (var i = 0; i < 46; i++) { g.globalAlpha = 0.2 + R() * 0.5; g.fillStyle = f ? "#fff0b0" : "#ffffff"; var x = R() * W, y = 24 + R() * 190, r = 1 + R() * 3; g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill(); } g.globalAlpha = 1; });
    moon(286, 176, 46, f ? "#f8dc80" : "#ffffff", f ? 0.22 : 0.5);
  }
  function card(x, y, w, h, c, line) { var g = DS.g; g.save(); g.shadowColor = "rgba(60,20,90,.35)"; g.shadowBlur = 5; g.shadowOffsetY = 2; K.rr(g, x, y, w, h, 7); g.fillStyle = c || "rgba(255,253,252,.95)"; g.fill(); g.restore(); if (line) { K.rr(g, x + 0.6, y + 0.6, w - 1.2, h - 1.2, 6.5); g.strokeStyle = line; g.lineWidth = 1.4; g.stroke(); } }
  function score(V) { var s = ""; [V.s0, V.s1, V.s2, V.s3].forEach(function (d) { s += d >= 0xC1 && d < 0xCB ? d - 0xC1 : 0; }); return +(s + "00"); }
  function head(V, s) {
    var g = DS.g, i; g.fillStyle = K.grad(g, 0, 0, 0, 23, ["#3c3490", "#231e5c"]); g.fillRect(0, 0, W, 23); g.fillStyle = GOLD; g.fillRect(0, 22, W, 1.4); moon(14, 11.5, 7, GOLD); var n = V.easy ? 6 : 4, on = (playing(V) || talking(V)) && V.life < 10 && V.life + V.hp > 0; K.fitx(s, 26, 4.5, 13, "#fff4fa", "left", on ? 236 - n * 11 : 280, true); if (!on) return;
    for (i = 0; i < n; i++) heart(274 - n * 11 + i * 11, 11, 4.6, i < V.hp ? (V.hp < 2 && DS.tick & 8 ? "#fff" : "#ff6c9c") : "#5c5498"); K.fitx("のこり " + V.life, 314, 5.5, 11, "#ffe8a0", "right", 38, true);
  }
  function tabs() { K.tabs(TABS, tab, { on: "#fffaf4", on2: "#ffd0e0", off: "#584ca4", off2: "#2e2870", inkOn: "#c02870", inkOff: "#f4ecff", bg: "#1c1848", line: "#1c1848", z: 12 }); }
  function draw(im, x, y, w, h, sm) { if (!im) return; var g = DS.g; g.imageSmoothingEnabled = !!sm; if (sm) g.imageSmoothingQuality = "high"; g.drawImage(im, x, y, w, h); }
  function crop(im, sx, sy, sw, sh, x, y, w, h, r) { if (!im) return; var g = DS.g; g.save(); K.rr(g, x, y, w, h, r === undefined ? 4 : r); g.clip(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(im, sx, sy, sw, sh, x, y, w, h); g.restore(); }
  function arrow(x, y, r, dir, c) { var g = DS.g; g.save(); g.translate(x, y); g.rotate({ up: 0, talk: 0, down: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 }[dir] || 0); g.fillStyle = c; g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.95, r * 0.2); g.lineTo(r * 0.38, r * 0.2); g.lineTo(r * 0.38, r); g.lineTo(-r * 0.38, r); g.lineTo(-r * 0.38, r * 0.2); g.lineTo(-r * 0.95, r * 0.2); g.closePath(); g.fill(); g.restore(); }
  function ball(x, y, r, s, on) { var g = DS.g; g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, r + 1.4, 0, 7); g.fill(); g.fillStyle = on ? "#f8b010" : PINK; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); K.fitx("" + s, x, y - r * 0.82, r * 1.55, "#fff", "center", r * 1.9, true); }

  // ---- ちず ----
  function layout(w) { var best = null; [1, 2].forEach(function (r) { var cw = Math.ceil(w / 16 / r) * 16, z = Math.min(308 / cw, (r === 1 ? 126 : 125) / (128 * r)); if (!best || z > best.z + 0.02) best = { r: r, cw: cw, z: z }; }); if (w <= 160) best.z = 1; best.x = w <= 160 ? 7 : (W - best.cw * best.z) / 2; best.h = best.r * 128 * best.z + (best.r - 1) * 2; best.y = 27 + (w <= 160 ? 0 : (128 - best.h) / 2); return best; }
  function drawMap(V) {
    back(V); if (burger(V)) return drawBurger(V); if (talking(V)) return drawTalk(V); var s = scene(V), g = DS.g, i; head(V, V.st < 4 && s && (playing(V) || V.fm === 14 || V.fm === 20 || V.fm === 22) ? "ステージ" + (V.st + 1) + "  " + STAGE[V.st] : "セーラームーン"); if (!inGame(V)) return intro(V);
    var im = live && live.pic || level(s[0], V.map, s[3]), w = s[3], L = layout(w), fight = V.form, hx = hero(V), P = function (x, y) { var r = Math.min(L.r - 1, Math.floor(x / L.cw)); return [L.x + (x - r * L.cw) * L.z, L.y + r * (128 * L.z + 2) + y * L.z]; };
    for (var r = 0; r < L.r; r++) { var x0 = r * L.cw, cw = Math.min(L.cw, w - x0), Y = L.y + r * (128 * L.z + 2); g.fillStyle = fight ? GOLD : "#fff"; g.fillRect(L.x - 2, Y - 2, cw * L.z + 4, 128 * L.z + 4); g.save(); g.beginPath(); g.rect(L.x, Y, cw * L.z, 128 * L.z); g.clip(); draw(im, L.x - x0 * L.z, Y, w * L.z, 128 * L.z, L.z < 1);
      // 人と敵：画面の外にいるものを，本物の絵で（画面の中は，いまの姿を重ねる）
      var E = D.map[V.map][3]; E.forEach(function (e, k) { if (e[4] < 0) return; var st = live ? live.ent[k * 8] : 0, inn = e[0] > camx(V) - 8 && e[0] < camx(V) + 168; if (st === 31 || st === 1 || (inn && who)) return; var a = D.icon[e[4]], q = sprite(e[4], null, fight ? GHOST : null); draw(q, L.x + (e[0] + a[0] - x0) * L.z, Y + (e[1] + a[1]) * L.z, a[2] * L.z, a[3] * L.z, L.z < 1); });
      if (who) { draw(who.c, L.x + (who.x - x0) * L.z, Y, 160 * L.z, 144 * L.z, L.z < 1); if (w > 160) { g.strokeStyle = "rgba(255,72,140,.75)"; g.lineWidth = 1.2; g.strokeRect(L.x + (who.x - x0) * L.z, Y + 0.7, 160 * L.z, 128 * L.z - 1.4); } } g.restore(); }
    var gl = goal(V), way = hint > 0 && gl ? route(V, gl) : null, ds = fight ? [] : doors(V);
    ds.forEach(function (d, k) { d.at.forEach(function (a) { var x = (a[0] + a[1]) * 8, p = P(Math.max(6, Math.min(w - 6, x)), a[2] === "down" ? 116 : 34), on = way && way === d || hint > 0 && gl && V.map === gl[0] && gl[1] === (d.talk ? "t" + d.to : ""); ball(p[0], p[1], on ? 7 + K.pulse(12) * 2 : 5.4, k + 1, on); }); });
    if (hint > 0 && gl && V.map === gl[0] && typeof gl[1] === "number") E.forEach(function (e) { if ((e[3] & 127) !== gl[1]) return; var p = P(e[0], 60), b = Math.sin(DS.tick * 0.3) * 3; arrow(p[0], p[1] + b, 8, "down", "#fff"); arrow(p[0], p[1] + b, 6, "down", "#f8a010"); });
    if (fight && hint > 0) hidden(V, P); var me = P(Math.max(4, Math.min(w - 4, hx)), 10); if (w > 160) { arrow(me[0], me[1] + K.pulse(16) * 2, 6, "down", "#fff"); arrow(me[0], me[1] + K.pulse(16) * 2, 4.4, "down", PINK); }
    if (V.boss && w <= 160) return drawBoss(V); if (fight) fightStrip(V); else doorStrip(V, ds, gl, way);
  }
  var HID = { 0x10: 0, 0x11: 1, 0x12: 2, 0x13: 3 };
  function treasures(V) { var c = live ? live.cells : GK.b64(D.map[V.map][0]), o = [], w = scene(V)[3] >> 4; for (var y = 0; y < 8; y++) for (var x = 0; x < w; x++) { var t = c[y * 80 + x]; if (t in HID || t === 0x14) o.push([x, y, t]); } return o; }
  function hidden(V, P) { treasures(V).forEach(function (q) { var p = P(q[0] * 16 + 8, Math.max(20, q[1] * 16 + 8)), g = DS.g, r = 9 + K.pulse(14); g.fillStyle = "rgba(255,255,255,.94)"; g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.fill(); g.strokeStyle = GOLD; g.lineWidth = 1.6; g.stroke(); if (q[2] === 0x14) K.fitx("？", p[0], p[1] - 6.5, 12, PINK, "center", 14, true); else thing(HID[q[2]], p[0], p[1], 0.9); }); }
  function thing(i, x, y, z) { var a = D.item[i]; if (a) draw(sprite(i, D.item, ["#ffffff", ITEM[i][2], "#7c3c70", "#2c1840"]), x - a[2] * z / 2, y - a[3] * z / 2, a[2] * z, a[3] * z, z % 1); }
  function doorStrip(V, ds, gl, way) {
    var g = DS.g, x0 = 6, n = ds.length, bw = Math.min(58, (240 - (n - 1) * 3) / Math.max(1, n)); if (gl) { K.btn("hint", x0, 159, 62, 52, "", hint > 0, { c: "#ff74a8", c2: "#c83478", on: "#ffe890", on2: "#f8b838", line: "#fff" }); K.fitx("つぎは", x0 + 31, 165, 12, hint > 0 ? "#7c3000" : "#fff", "center", 56, true); K.fitx("どこ？", x0 + 31, 180, 13, hint > 0 ? "#7c3000" : "#fff", "center", 56, true); moon(x0 + 31, 203, 5, hint > 0 ? "#c05000" : "#ffe890"); }
    if (hint > 0 && gl) { card(73, 159, 241, 52, "#fffaf0", "#f8b838"); var me = V.map === gl[0]; K.wrap(gl[2], 82, 165, 178, 13, INK, 17); K.fitx(me ? "この場面に いるよ．矢印の 所へ" : way ? "まず " + (ds.indexOf(way) + 1) + " の " + WAY[way.at[0][2]] : "ほかの 場面を さがそう", 82, 191, 11.5, PINK, "left", 178, true); if (way) { var S = D.scene[V.st][way.to]; thumb(S, 266, 166, 42, 38); } else if (typeof gl[1] === "string") facein(D.talk[V.st][+gl[1].slice(1)][0][1], 266, 166, 42, 38); else facein(D.talk[V.st][gl[1]][0][1], 266, 166, 42, 38); return; }
    if (!n) { card(73, 170, 240, 28); K.fitx("ここには 出入口が ありません", 193, 177, 12, INK, "center", 220, true); return; } var tot = n * bw + (n - 1) * 3, x = 73 + (241 - tot) / 2; ds.forEach(function (d, k) { var X = x + k * (bw + 3); card(X, 159, bw, 52, "#fffdfa", d.talk ? "#f8b838" : "#ff9cbc"); if (d.talk) facein(D.talk[V.st][d.to][0][1], X + 3, 162, bw - 6, 35); else thumb(D.scene[V.st][d.to], X + 3, 162, bw - 6, 35); ball(X + 9, 202, 5.4, k + 1); var dir = {}; d.at.forEach(function (a) { dir[a[2]] = a; }); var ax = X + 23; ["up", "down", "edge", "talk"].forEach(function (q) { if (dir[q] && ax < X + bw - 3) { arrow(ax, 203, 5, q === "edge" ? dir[q][0] < 3 ? "left" : "right" : q === "talk" ? "up" : q, q === "talk" ? "#e09000" : "#6858b0"); ax += 12; } }); if (d.talk && bw > 44) K.fitx("話", X + bw - 10, 197, 10.5, "#c07800", "center", 12, true); });
  }
  var WAY = { up: "とびらを 上で はいる", down: "所で 下を おす", edge: "はしまで 歩く", talk: "とびらを 上で" };
  function thumb(s, x, y, w, h) { if (!s) return; var im = level(s[0], s[1], s[3]), z = 128 * w / h, sx = Math.max(0, Math.min(s[3] - z, s[2] - z / 2)); crop(im, sx, 0, Math.min(z, s[3]), 128, x, y, w, h); }
  function facein(i, x, y, w, h) { var z = Math.min(160, 80 * w / h); crop(face(i), 80 - z / 2, 0, z, 80, x, y, w, h); }
  function fightStrip(V) {
    var g = DS.g, i, on = { 1: 0, 2: 1, 4: 2 }[V.item], T = treasures(V), n = 0; D.map[V.map][3].forEach(function (e, k) { if (e[2] !== 0x2848 && e[2] !== 0x294D && e[2] !== 0x2A68 && e[2] !== 0x2BCB) return; if (e[0] > hero(V)) n++; });
    K.btn("hint", 6, 159, 74, 52, "", hint > 0, { c: "#ff74a8", c2: "#c83478", on: "#ffe890", on2: "#f8b838", line: "#fff" }); var ik = hint > 0 ? "#7c3000" : "#fff"; K.fitx("かべに", 43, 164, 12, ik, "center", 66, true); K.fitx("かくれた物", 43, 179, 12, ik, "center", 66, true); K.fitx("あと " + T.length + " こ", 43, 195, 11.5, hint > 0 ? "#c03000" : "#ffe890", "center", 66, true);
    card(84, 159, 162, 52, "#fffdfa", on === undefined ? "#d8b8e8" : GOLD); if (hint > 0 && on === undefined) { K.wrap("しるしが 画面に 入ったら，下を おして しゃがむと 出てくるよ", 92, 164, 148, 11.5, INK, 15); }
    else if (on !== undefined) { g.fillStyle = "#fff0c0"; g.beginPath(); g.arc(108, 185, 19, 0, 7); g.fill(); thing(on, 108, 185, 2); K.fitx(ITEM[on][0], 134, 164, 13, ITEM[on][2], "left", 104, true); if (SEC[on]) { var full = on === 0 ? 0x90 : 0xD2, f = Math.max(0, Math.min(1, ((V.ip - 1) * full + V.it + V.ith * 256) / (4 * full))); g.fillStyle = "#e4d8ec"; K.rr(g, 134, 185, 104, 10, 4); g.fill(); g.fillStyle = ITEM[on][2]; if (f > 0.03) { K.rr(g, 134, 185, 104 * f, 10, 4); g.fill(); } K.fitx("あと " + Math.ceil(((V.ip - 1) * full + V.it + V.ith * 256) / 60) + " 秒", 238, 197, 10.5, INK, "right", 70, true); } else K.wrap(ITEM[on][1], 134, 181, 106, 10.5, INK, 13); }
    else { arrow(100, 185, 9, "right", PINK); K.fitx("右へ すすもう", 116, 168, 13, INK, "left", 124, true); K.fitx("B キック ／ A ジャンプ", 116, 189, 11, "#6c5490", "left", 124, true); }
    card(250, 159, 64, 52, "#fffdfa", "#d8b8e8"); K.fitx("この先の 敵", 282, 164, 10.5, "#6c5490", "center", 56, true); K.fitx("" + n, 282, 178, 24, n ? PINK : "#40a868", "center", 56, true);
  }
  function drawBoss(V) {
    var g = DS.g, x = 176, m = Math.max(bmax, V.bhp, 1), win = V.bhp === 0; card(x, 27, 138, 128, "#fffafc", GOLD); K.fitx("たいけつ！", x + 69, 33, 15, PINK, "center", 126, true); K.fitx("相手の 体力", x + 10, 54, 11, "#6c5490", "left", 80, true); for (var i = 0; i < m; i++) { var c = i % 9, q = i / 9 | 0; heart(x + 15 + c * 13.4, 74 + q * 13, 5, i < V.bhp ? (V.bhp * 3 <= m ? "#ff5040" : "#b058d8") : "#e4d8ec"); }
    if (win) K.fitx("やったね！", x + 69, 110, 22, "#40a868", "center", 126, true); else { K.fitx("キック あと", x + 10, 104, 12, INK, "left", 64, true); K.fitx("" + V.bhp, x + 90, 96, 27, PINK, "center", 40, true); K.fitx("回", x + 126, 106, 13, INK, "right", 20, true); K.fitx(V.hp < 2 ? "むりは しないで！" : "よけてから けろう", x + 69, 133, 11.5, "#6c5490", "center", 126, true); }
    card(6, 159, 308, 52, "#fffdfa", "#d8b8e8"); crop(face(faceOf(V)), 22, 0, 116, 80, 12, 162, 66, 46); K.fitx("いのち", 90, 166, 12, INK, "left", 44, true); var n = V.easy ? 6 : 4; for (i = 0; i < n; i++) heart(146 + i * 20, 173, 8, i < V.hp ? "#ff5c94" : "#e4d8ec"); K.fitx("のこり " + V.life, 306, 166, 13, INK, "right", 46, true); K.fitx("月に かわって，おしおきよ！", 90, 188, 12.5, PINK, "left", 216, true);
  }
  function faceOf(V) { var T = D.talk[3], a = T && T[0] && T[0][1]; return V.form && a ? a[1] : (D.talk[0][0] || [[0, 0]])[0][1]; }
  function intro(V) { card(24, 60, 272, 108, "#fffafc", "#ff9cbc"); crop(face(0), 30, 0, 100, 80, 34, 74, 100, 80, 8); if (V.fm === 14 && V.st < 4) { K.fitx("ステージ " + (V.st + 1), 218, 84, 20, PINK, "center", 140, true); K.fitx(STAGE[V.st], 218, 114, 14, INK, "center", 144, true); K.fitx("STARTで はじまるよ", 218, 140, 11, "#6c5490", "center", 140, true); return; } if (V.fm === 20 || V.fm === 19) { K.fitx("また がんばろう！", 218, 78, 16, PINK, "center", 144, true); K.wrap("ここから つづけても，「ステージ」の 札から えらんでも いいよ．", 146, 104, 140, 11.5, INK, 16); return; } K.wrap(V.fm === 21 || V.fm === 22 ? "ひとやすみ…" : "ゲームが はじまると，\nいまの 場面の 全体図と\n扉の 行き先が\nここに 出ます．", 146, 82, 142, 12.5, INK, 18); }
  // ---- 話 ----
  function speech(id, x, y, w, h, pg) { var t = D.text[id >> 6] || "", P = t.split("\f").map(lines).filter(function (l) { return l.length; }), z = Math.min(16, (w - 16) / 16, Math.floor((h - 14) / 4)), n = Math.max(1, Math.floor((h - 8) / (z * 2))), all = []; P.forEach(function (p) { p.forEach(function (l) { all.push(l); }); }); var pages = Math.max(1, Math.ceil(all.length / n)); pg = Math.min(pg, pages - 1); all.slice(pg * n, pg * n + n).forEach(function (l, i) { say(l, x + 8, y + 6 + z * 0.9 + i * z * 2, z, INK); }); return pages; }
  function drawTalk(V) { var r = record(V), g = DS.g; head(V, V.fm > 13 ? "しあわせを よぶ おまじない" : "おはなし"); if (!r || r[0] === 0x8E) return intro(V); g.fillStyle = "#fff"; K.rr(g, 78, 26, 164, 84, 6); g.fill(); crop(face(r[1]), 0, 0, 160, 80, 80, 28, 160, 80, 5); card(12, 114, 296, 98, "#fffafc", "#ff9cbc"); if (r[0] < 4 && r[0] !== 3) { K.fitx(r[0] ? "メイク アップ！" : "ムーン プリズム パワー！", 160, 150, 22, PINK, "center", 270, true); return; } speech(r[0] * 64, 12, 114, 296, 98, Math.max(0, Math.ceil((lines2(D.text[r[0]].slice(0, V.cp)) || 1) / 2) - 1)); }
  function lines2(t) { var n = 0; t.split("\f").forEach(function (p) { n += lines(p).length; }); return n; }
  // ---- ハンバーガー ----
  var ZONE = [[-16, -11, 200, "#58b0e8"], [-10, -4, 50, "#c8b8d8"], [-3, -1, 500, "#ff5c94"]];
  function pts(y, L) { for (var i = 0; i < L.length; i++) for (var j = 0; j < 3; j++) if (y >= L[i] + ZONE[j][0] && y <= L[i] + ZONE[j][1]) return ZONE[j][2]; return 0; }
  function drawBurger(V) {
    var g = DS.g, z = kcal(V), time = Math.max(0, V.t2 - 1) * 100 + Math.max(0, V.t1 - 1) * 10 + Math.max(0, V.t0 - 1), i; head(V, "ハンバーガーゲーム"); card(6, 28, 150, 184, "#fffafc", "#ff9cbc"); K.fitx("ねらう 高さ", 81, 33, 13, INK, "center", 130, true);
    // 段の高さは 16 ドット．うで（たまの 高さ）を横の線で
    var X = 62, S = 2.05, Y = function (y) { return 54 + (y - 48) * S; }, L = [64, 80, 96, 112], arm = V.bx - 13; L.forEach(function (b) { ZONE.forEach(function (q) { g.fillStyle = q[3]; K.rr(g, X, Y(b + q[0]) + 0.6, 60, (q[1] - q[0] + 1) * S - 1.2, 2); g.fill(); if (q[2] !== 50) K.fitx("" + q[2], X + 66, Y(b + (q[0] + q[1]) / 2) - 4, 9.5, q[2] === 500 ? "#e02868" : "#3078b8", "left", 26, true); }); });
    var a = D.moon[0], y = Y(V.bx); draw(sprite(0, D.moon), 14, Math.min(204, y) - 42 * 1, a[2], 46, true); var p = pts(arm, L); g.strokeStyle = p === 500 ? "#e02868" : "#6858b0"; g.lineWidth = 2; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(38, Y(arm)); g.lineTo(X + 60, Y(arm)); g.stroke(); g.setLineDash([]);
    card(162, 28, 152, 88, "#fffafc", GOLD); K.fitx("いま " + (V.bs === 0 ? 0 : z) + " Kcal", 238, 35, 17, PINK, "center", 140, true); K.fitx("さいこう " + save.best + " Kcal", 238, 60, 13, INK, "center", 140, true); g.fillStyle = "#e4d8ec"; K.rr(g, 172, 84, 132, 12, 5); g.fill(); g.fillStyle = time < 20 ? "#ff5040" : "#f8b838"; if (time > 2 && V.bs === 1) { K.rr(g, 172, 84, 132 * Math.min(1, time / 100), 12, 5); g.fill(); } K.fitx("のこり時間 " + (V.bs === 1 ? time : V.bs === 0 ? 100 : 0), 238, 99, 10.5, "#6c5490", "center", 130, true);
    card(162, 121, 152, 91, "#fffafc", "#d8b8e8"); if (V.bs === 1 && V.bx < 128) { K.fitx("ここで うつと", 238, 129, 12, INK, "center", 130, true); K.fitx(p ? p + " Kcal" : "はずれ", 238, 148, 24, p === 500 ? "#e02868" : p ? "#3078b8" : "#8c80a0", "center", 136, true); } else if (noteT > 0) K.fitx(note, 238, 142, 22, PINK, "center", 136, true); else if (V.bs > 1) K.fitx("おつかれさま！", 238, 142, 17, PINK, "center", 136, true); else K.wrap("1段の 下の ふちが いちばん おいしい！ ジャンプの 高さで ねらおう．", 172, 129, 134, 12, INK, 16); K.fitx("下 500 ／ 上 200 ／ まん中 50", 238, 192, 10.5, "#6c5490", "center", 138, true);
  }
  // ---- へんしん ----
  function drawForm(V) {
    var f = V.form && V.life < 10, g = DS.g, i; back(V); head(V, f ? "セーラームーン" : "月野 うさぎ"); card(6, 28, 122, 92, "#fff", f ? GOLD : "#ff9cbc"); crop(face(faceOf(V)), 22, 0, 116, 80, 9, 34, 116, 80, 6);
    var R = f ? [["B", "キック．ジャンプ中も 出せる"], ["A", "ジャンプ．長く おすと 高い"], ["↓", "しゃがむ．かべの 物を さがす"], ["→", "すすむ．うしろへは もどれない"]] : [["↑", "とびらに はいる・話を きく"], ["↓", "大通りの 下の道へ 出る"], ["B", "近くの 人と 話す"], ["A", "ジャンプ．長く おすと 高い"]]; card(133, 28, 181, 92); R.forEach(function (r, k) { var y = 34 + k * 21; g.fillStyle = K.grad(g, 0, y, 0, y + 17, ["#ff80b0", "#d03c80"]); K.rr(g, 140, y, 19, 17, 5); g.fill(); if (r[0].length === 1 && "↑↓→".indexOf(r[0]) >= 0) arrow(149.5, y + 8.5, 6, { "↑": "up", "↓": "down", "→": "right" }[r[0]], "#fff"); else K.fitx(r[0], 149.5, y + 2, 12, "#fff", "center", 16, true); K.fitx(r[1], 165, y + 3, 11, INK, "left", 143, true); });
    ITEM.forEach(function (t, k) { var x = 6 + (k & 1) * 156, y = 126 + (k >> 1) * 44, on = f && V.item === [1, 2, 4, 99][k]; card(x, y, 152, 40, on ? "#fff0b0" : "#fffdfa", on ? GOLD : "#e4c8f0"); g.fillStyle = "#fff4d8"; g.beginPath(); g.arc(x + 20, y + 20, 15, 0, 7); g.fill(); thing(k, x + 20, y + 20, 1.7); K.fitx(t[0], x + 40, y + 4, 11.5, t[2], "left", 106, true); K.wrap(t[1], x + 40, y + 18, 108, 9, INK, 10.5); });
  }
  // ---- メモ ----
  function kinds(k) { return save.notes.filter(function (n) { var t = n >> 6; return k ? t >= 0x72 && t <= 0x8D : t < 0x72; }); }
  function drawMemo(V) {
    var g = DS.g; back(V); if (open !== null) { head(V, "話の 読みかえし"); g.fillStyle = "#fff"; K.rr(g, 78, 26, 164, 84, 6); g.fill(); crop(face(open & 63), 0, 0, 160, 80, 80, 28, 160, 80, 5); card(12, 114, 296, 72, "#fffafc", "#ff9cbc"); var n = speech(open, 12, 114, 296, 72, page); K.btn("prev", 12, 190, 60, 22, "まえ", false, { c: page ? "#7868c0" : "#b8b0cc", c2: page ? "#4c4090" : "#a098b8", ink: "#fff" }); K.btn("close", 110, 190, 100, 22, "とじる", false, { c: "#ff74a8", c2: "#c83478", ink: "#fff" }); K.btn("next", 248, 190, 60, 22, "つぎ", false, { c: page < n - 1 ? "#7868c0" : "#b8b0cc", c2: page < n - 1 ? "#4c4090" : "#a098b8", ink: "#fff" }); pagesN = n; return; }
    head(V, "きいた 話の メモ"); ["おはなし", "おまじない帳"].forEach(function (s, k) { K.btn("sub:" + k, 6 + k * 104, 26, 100, 20, s, sub === k, { c: "#c8a8e0", c2: "#9878c0", ink: "#fff", on: "#ffe890", on2: "#f8b838", inkOn: "#7c3000", z: 11.5 }); }); var L = kinds(sub), P = Math.max(1, Math.ceil(L.length / 6)); page = Math.min(page, P - 1);
    if (!L.length) { card(34, 84, 252, 74, "#fffafc", "#ff9cbc"); K.wrap(sub ? "町の うらないの 人に おまじないを 教わると，ここに 書きとめます．" : "人と 話すと，ここに 自動で 書きとめます．さわると 読みかえせます．", 52, 100, 218, 12.5, INK, 18); return; }
    L.slice(page * 6, page * 6 + 6).forEach(function (id, k) { var x = 6 + (k & 1) * 156, y = 50 + (k >> 1) * 45; card(x, y, 152, 42, "#fffdfa", "#ffb8d0"); facein(id & 63, x + 4, y + 4, 40, 34); var t = D.text[id >> 6].split("\f").map(lines).filter(function (l) { return l.length; }), l = [].concat.apply([], t); [0, 1].forEach(function (q) { if (l[q]) say(Array.from(l[q].replace(/^　+/, "")).slice(0, 12).join(""), x + 49, y + 9 + q * 17, 8, INK); }); DS.hit("open:" + id, x, y, 152, 42); });
    K.btn("prev", 6, 188, 60, 24, "まえ", false, { c: page ? "#7868c0" : "#b8b0cc", c2: page ? "#4c4090" : "#a098b8", ink: "#fff" }); K.txt(page + 1 + " / " + P, 160, 193, 13, INK, "center", "#fff", 3); K.btn("next", 254, 188, 60, 24, "つぎ", false, { c: page < P - 1 ? "#7868c0" : "#b8b0cc", c2: page < P - 1 ? "#4c4090" : "#a098b8", ink: "#fff" });
  }
  var pagesN = 1;
  // ---- ステージ ----
  var OKM = { 3: 1, 5: 1, 14: 1, 20: 1, 22: 1 };
  function drawStage(V) {
    var g = DS.g; back(V); head(V, "行った ステージから はじめる"); STAGE.forEach(function (s, k) { var x = 6 + (k & 1) * 156, y = 28 + (k >> 1) * 72, ok = k <= save.top, on = ask === k; card(x, y, 152, 68, on ? "#fff0b0" : ok ? "#fffdfa" : "#d8cce8", on ? "#f89000" : ok ? "#ff9cbc" : "#b8a8d0"); var S = (D.scene[k] || [])[[1, 1, 1, 0][k]]; if (ok) thumb(S, x + 5, y + 5, 142, 38); else { g.fillStyle = "#a898c4"; K.rr(g, x + 5, y + 5, 142, 38, 4); g.fill(); K.fitx("？", x + 76, y + 10, 24, "#e8e0f4", "center", 30, true); } ball(x + 14, y + 55, 7, k + 1, on); K.fitx(on ? "もう一度 さわると はじまる" : ok ? s : "まだ 行っていない", x + 26, y + 49, 11.5, on ? "#c04000" : ok ? INK : "#786890", "left", 122, true); if (ok) DS.hit("go:" + k, x, y, 152, 68); });
    card(6, 174, 308, 38, "#fffdfa", "#d8b8e8"); if (noteT > 0) K.fitx(note, 160, 185, 13.5, PINK, "center", 290, true); else { K.fitx("えらぶと，そのステージの 最初から", 14, 179, 11.5, INK, "left", 190, true); K.fitx("いのちと のこりは はじめの 数に", 14, 194, 10.5, "#6c5490", "left", 190, true); K.fitx("ハンバーガー", 306, 179, 10.5, "#6c5490", "right", 84, true); K.fitx("さいこう " + save.best, 306, 193, 11.5, PINK, "right", 94, true); }
  }
  function start(V, k) {
    if (!OKM[V.fm] || V.fade || V.dead || V.life > 9 || !DS.connected) { note = "いまは できません．歩いている時か 話の 時に"; noteT = 40; return; }
    var z = [0xD020, 0xD012, 0xD024, 0xD042, 0xD043, 0xD044, 0xD045, 0xD046, 0xD016, 0xD017, 0xD110, 0xD10C, 0xD019, 0xD01A, 0xD01B, 0xD009, 0xD018, 0xD00A, 0xD00B, 0xD008, 0xD022, 0xD025, 0xD028, 0xD029, 0xD031, 0xD02D, 0xC538, 0xC539].map(function (a) { return [a, 0]; });
    [0xD0B4, 0xD0B5, 0xD0B6, 0xD0B7].forEach(function (a) { z.push([a, 0xC0]); }); [0, 1, 2, 3, 4, 5].forEach(function (i) { z.push([0xD0B8 + i, 0xC1]); }); DS.writes(z.concat([[0xD0B2, V.easy ? 5 : 3], [0xD0B3, V.easy ? 6 : 4], [0xD0B0, 1], [0xD011, k], [0xFF95, 4]])); note = "ステージ" + (k + 1) + "へ！ STARTで はじまるよ"; noteT = 60;
  }
  DS.start({
    assets: {}, init: function (V) { "fm st sc map ts form boss grp txt rec cx cxh px pxh py life hp item ip it ith bhp f2 f3 f4 f5 f6 easy fade dead cp s0 s1 s2 s3 t0 t1 t2 bs k0 k1 k2 bx sy sa".split(" ").forEach(function (k) { if (!(k in V)) V[k] = 0; }); }, update: update,
    draw: function (g, V) { [drawMap, drawForm, drawMemo, drawStage][tab](V); tabs(); },
    tap: function (id) { if (!id) return; var a = id.split(":"); if (a[0] === "tab") { tab = +a[1]; hint = 0; open = null; page = 0; ask = -1; } else if (id === "hint") hint = hint > 0 ? 0 : 120; else if (a[0] === "sub") { sub = +a[1]; page = 0; } else if (a[0] === "open") { open = +a[1]; blast[0] = page; page = 0; } else if (id === "close") { open = null; page = blast[0]; } else if (id === "prev") page = Math.max(0, page - 1); else if (id === "next") { if (open === null || page < pagesN - 1) page++; } else if (a[0] === "go") { if (ask === +a[1]) { ask = -1; start(DS.V, +a[1]); } else { ask = +a[1]; blast[1] = 50; } } }
  });
})();
