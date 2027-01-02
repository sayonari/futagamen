/* グーニーズ（ファミコン版） 2画面目 ―― 海ぞくの 宝の地図
 *  ちず   … いまの面の地図（部屋を紙の上に並べ直した本物の絵）．行き先（カギ・なかま・かくし品・出口）までの道を赤い点線で引き，
 *           次に通るドア（同じ文字どうしがつながる）を光らせる．かくし品の真下に来たら，押すボタンを出す．地図にさわると ちかく ⇔ ぜんたい
 *  せかい … 9つの面の地図を先に見る（かくし品・ろうや・出口の場所，押すボタン，やられた場所）
 *  どうぐ … 7つの道具の効き目と どの面にあるか，ダイヤ，かくれキャラ
 *  きろく … 面ごとの記録
 * メモリへの書き込みはしない（読むだけ）．番地の意味は NOTES.md
 */
(function () {
  "use strict";
  var D = window.GOONIES_DATA || { areas: {}, btn: [[], []] }, T = window.GOONIES_TEXT, MAXLIFE = 23, AREAS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  var TABS = [["ちず", "mikey"], ["せかい", "bone"], ["どうぐ", "helmet"], ["きろく", "goonie"]], tab = +(DS.q.get("tab") || 0), near = DS.q.get("zoom") === "1", look = +(DS.q.get("look") || 0), sel = +(DS.q.get("sel") || 0);
  var save = DS.load("goonies_ds", null) || {}; ["dead", "deaths", "clear", "best", "rescued"].forEach(function (k) { save[k] = save[k] || {}; }); save.total = save.total || 0; delete save.seen; delete save.hide;
  var prev = null, arm = 0, lastTime = 0, imgs = {}, dirty = false, goal = "auto", route = null, here = null;
  var C = { wood: "#6a3c1c", wood2: "#7c4a24", paper: "#f2dcA8", paper2: "#e2c284", ink: "#4a2810", sub: "#94704a", red: "#d0301c", blue: "#1c6cb8", green: "#1c8a48", gold: "#ffcf3a", navy: "#22304e" };
  var LET = "ABCDEFGH", INK = ["#e0301c", "#1c6cd0", "#12904a", "#9a2ab0", "#d07000"];
  // ドアの文字：つながる2つに 同じ文字
  AREAS.forEach(function (a) { var A = D.areas[a], k = 0; if (!A) return; A.ports.forEach(function (p) { if (p[0] || p.let !== undefined) return; p.let = k++; A.ports.forEach(function (q) { if (q[0] === 0 && q[1] === p[4]) q.let = p.let; }); }); });

  function persist() { DS.save("goonies_ds", save); dirty = false; }
  function inGame(V) { return V.mode >= 4 && V.mode <= 6 && !V.demo && V.area >= 1 && V.area <= 9; }
  function timeOf(V) { return (V.t1 & 15) * 100 + (V.t0 >> 4) * 10 + (V.t0 & 15); }
  function bits(v) { var n = 0; for (var i = 0; i < 8; i++) if (v >> i & 1) n++; return n; }
  function img(n) { var e = imgs[n]; if (!e) { e = imgs[n] = new Image(); e.src = "assets/map/area" + n + ".png"; } return e.complete && e.naturalWidth ? e : null; }
  function posOf(V) { var A = D.areas[V.area], p = A && A.pages[V.page]; return p ? [p[0] + V.scroll + V.px + 8, p[1] + V.py - 48 + 12] : null; }
  function roomAt(A, x, y) { for (var j = 0; j < A.rooms.length; j++) { var k = A.rooms[j]; if (x >= k[2] - 8 && x < k[2] + k[4] + 8 && y >= k[3] && y < k[3] + 176) return j; } for (var i = 0; i < A.rooms.length; i++) { var r = A.rooms[i]; if (x >= r[2] - 8 && x < r[2] + r[4] + 8 && y >= r[3] - 24 && y < r[3] + 200) return i; } return -1; }
  // かくし品を出すボタン．奇数周と偶数周で違う．ステージ5 は パチンコをうつ
  function buttons(V, a) { if (a === 7) return "パチンコで B"; var m = (D.btn[V.loop & 1] || [])[a] || 0, o = []; if (m & 8) o.push("上"); if (m & 4) o.push("下"); if (m & 2) o.push("左"); if (m & 1) o.push("右"); if (m & 64) o.push("B"); if (m & 128) o.push("A"); return o.join("＋"); }
  function found(V, t) { var b = 1 << (t & 7); return t < 8 ? !!(V.fdia & b) : t < 16 ? !!((V.fbag | V.items) & b) : !!(V.fchr & b); }
  // 牢屋の中身 $07E8＋番号（面に入るたびに入れかわる）．ステージ3 の近道の部屋（ページ $4D）だけは，かならず なかま（PRG $B4E3）
  function inCage(V, c) { return c[1] === 0x4D ? 1 : V["c" + c[0]]; }
  function opened(V, c) { return V["o" + c[0]] === 3 && (c[1] === 0x4D) === (V.page === 0x4D); }
  function cages(V, kind) { return D.areas[V.area].cages.filter(function (c) { return !opened(V, c) && inCage(V, c) === kind; }); }
  function spotName(t) { return t < 8 ? "ダイヤ" : t < 16 ? T.bags[t - 8].n : T.chars[t - 16]; }
  function spotIcon(t) { return t < 8 ? "diamond" : t < 16 ? T.bags[t - 8].id : "c" + (t - 16); }

  // ---- 行き先と道すじ ----  部屋の中は横に歩き，ドアとはしごで部屋を移る．いちばん近い目的地までの通り道を返す
  function targets(V, g) {
    var A = D.areas[V.area], L = []; if (g === "key") cages(V, 2).forEach(function (c) { L.push([c[2] + 16, c[3] + 14]); }); if (g === "goonie") cages(V, 1).forEach(function (c) { L.push([c[2] + 16, c[3] + 14]); });
    if (g === "item") { var s = A.spots.filter(function (s) { return !found(V, s[0]) && s[0] >= 8; }); if (!s.length) s = A.spots.filter(function (s) { return !found(V, s[0]); }); s.forEach(function (s) { L.push([s[2] + 8, s[3] + 8]); }); }
    if (g === "exit") { if (A.lock && !V.exit) L.push([A.lock[1] + 8, A.lock[2] + 16]); else A.ports.forEach(function (p) { if (p[5] !== V.area && !(p[1] === 0x4D)) L.push([p[2], p[3]]); }); } return L;
  }
  function find(V, from, L) {
    var A = D.areas[V.area], best = null, start = roomAt(A, from[0], from[1]); if (start < 0 || !L.length) return null; var N = [{ x: from[0], y: from[1], r: start, d: 0, via: null, prev: -1 }], done = {}, i;
    for (var guard = 0; guard < 80; guard++) {
      var k = -1; for (i = 0; i < N.length; i++) if (!N[i].out && (k < 0 || N[i].d < N[k].d)) k = i; if (k < 0) break; var n = N[k]; n.out = true; if (best && best.d <= n.d) break;
      L.forEach(function (t) { if (roomAt(A, t[0], t[1]) !== n.r) return; var d = n.d + Math.abs(t[0] - n.x) + Math.abs(t[1] - n.y); if (!best || d < best.d) best = { d: d, t: t, at: k }; });
      A.ports.forEach(function (p, j) { if (done[j] || p[5] !== V.area || roomAt(A, p[2], p[3] - (p[0] === 1 ? 20 : 0)) !== n.r) return; done[j] = 1; var q = A.pages[p[4]], me = A.pages[p[1]], x = q[0] + p[2] - me[0], y = p[0] === 0 ? q[1] + p[3] - me[1] : p[0] === 1 ? q[1] + 12 : q[1] + 164; N.push({ x: x, y: y, r: roomAt(A, x, y), d: n.d + Math.abs(p[2] - n.x) + Math.abs(p[3] - n.y) + 60, via: p, prev: k }); });
    }
    if (!best) return null; var steps = [], at = best.at; while (at > 0) { steps.unshift(N[at]); at = N[at].prev; } return { d: best.d, t: best.t, steps: steps };
  }
  function autoGoal(V) { var A = D.areas[V.area]; if (!A.cages.length) return "exit"; if (V.exit) return "exit"; if (V.area === 9) return "goonie"; if (V.keys < 3 && cages(V, 2).length) return "key"; return cages(V, 1).length && !V.exit ? "goonie" : "exit"; }
  function plan(V) {
    var p = posOf(V); route = null; if (p && V.mode === 5) here = [V.page, p[0] - D.areas[V.area].pages[V.page][0], p[1] - D.areas[V.area].pages[V.page][1]]; if (!p || V.mode !== 5) return; var g = goal; if (g !== "auto" && !targets(V, g).length) g = goal = "auto"; if (g === "auto") g = autoGoal(V); var r = find(V, p, targets(V, g)); if (r) { r.goal = g; r.p = p; route = r; }
  }

  // ---- 記録 ----
  function update(V, first) {
    var now = { g: inGame(V), area: V.area, lives: V.lives, goonies: V.goonies, mode: V.mode, pos: null, exit: V.exit, time: timeOf(V) };
    if (now.g) {
      now.pos = posOf(V); plan(V); var a = V.area;
      if (prev && prev.g && !first) {
        if (V.lives === prev.lives - 1 || (prev.lives === 0 && V.lives === 255)) { save.deaths[prev.area] = (save.deaths[prev.area] || 0) + 1; save.total++; if (here) { var L = save.dead2 = save.dead2 || {}; L = L[prev.area] = L[prev.area] || []; L.push(here); if (L.length > 8) L.shift(); } dirty = true; }
        // カギ3本で出口を開けた（$0337 が 0 でなくなる）＝クリア．このあと残り時間は点になって 0 になるので，直前の値を残す
        if (a === prev.area && !prev.exit && V.exit) { save.clear[a] = (save.clear[a] || 0) + 1; if (!(save.best[a] >= prev.time)) save.best[a] = prev.time; dirty = true; }
        if (V.goonies > prev.goonies && a === prev.area) { save.rescued[a] = 1; dirty = true; }
        if (prev.area !== a) { goal = "auto"; look = 0; if ([3, 6, 8].indexOf(prev.area) >= 0 && a > prev.area) { save.clear[prev.area] = (save.clear[prev.area] || 0) + 1; if (!(save.best[prev.area] >= prev.time)) save.best[prev.area] = prev.time; dirty = true; } }
      }
      if (V.mode === 5) lastTime = timeOf(V);
    }
    if (prev && prev.g && prev.area === 9 && V.mode === 7 && prev.mode !== 7) { save.clear[9] = (save.clear[9] || 0) + 1; save.rescued[9] = 1; if (!(save.best[9] >= lastTime)) save.best[9] = lastTime; dirty = true; }
    prev = now; if (dirty) persist();
  }

  // ---- 絵 ----
  function page() { K.draw(K.cache("wood", 320, 240, function (g) { g.fillStyle = C.wood; g.fillRect(0, 0, 320, 240); for (var i = 0; i < 9; i++) { g.fillStyle = i & 1 ? C.wood2 : "#724220"; g.fillRect(0, i * 27, 320, 25.6); g.fillStyle = "rgba(40,16,4,.35)"; g.fillRect((i * 97) % 300, i * 27, 1.4, 25.6); g.strokeStyle = "rgba(40,16,4,.18)"; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, i * 27 + 9); g.bezierCurveTo(90, i * 27 + 4, 200, i * 27 + 15, 320, i * 27 + 8); g.stroke(); } }), 0, 0); }
  function paper(x, y, w, h, seed) {     // 羊皮紙
    K.draw(K.cache("pp" + w + "x" + h + (seed || ""), w, h, function (g) { var i, n = Math.round((w + h) / 9); g.beginPath(); function j(k) { return ((Math.sin(k * 12.9 + (seed || 1)) * 43758.5) % 1 + 1) % 1 * 1.8; } var P = []; for (i = 0; i <= n; i++) P.push([i / n * w, j(i)]); for (i = 0; i <= n; i++) P.push([w - j(i + 40), i / n * h]); for (i = n; i >= 0; i--) P.push([i / n * w, h - j(i + 80)]); for (i = n; i >= 0; i--) P.push([j(i + 120), i / n * h]); var edge = function () { g.beginPath(); P.forEach(function (p, k) { if (k) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath(); }; edge(); g.fillStyle = C.paper; g.fill(); g.save(); g.clip(); for (i = 0; i < 16; i++) { g.fillStyle = "rgba(190,140,70,.13)"; g.beginPath(); g.arc(j(i) / 1.8 * w, j(i + 31) / 1.8 * h, 8 + j(i + 9) * 14, 0, 7); g.fill(); } edge(); g.strokeStyle = "rgba(150,96,40,.55)"; g.lineWidth = 5; g.stroke(); g.strokeStyle = "#8a5a2a"; g.lineWidth = 1.6; g.stroke(); g.restore(); }), x, y);
  }
  function compass(x, y, r) { var g = DS.g; g.save(); g.translate(x, y); g.globalAlpha = 0.5; g.strokeStyle = "#a06a30"; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, r * 0.7, 0, 7); g.stroke(); for (var i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.2, 0); g.lineTo(-r * 0.2, 0); g.closePath(); g.fillStyle = i === 3 ? C.red : "#a06a30"; g.fill(); } g.restore(); }
  function chip(x, y, r, name, line, fill) { var g = DS.g; g.fillStyle = "rgba(0,0,0,.45)"; g.beginPath(); g.arc(x + 0.7, y + 1.2, r + 0.6, 0, 7); g.fill(); g.fillStyle = fill || "#fff8e4"; g.strokeStyle = line; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); if (K.has(name)) { var a = ART[name], s = Math.min((r * 1.62) / a[2], (r * 1.62) / a[3]); K.spr(name, x, y, s, { c: 1 }); } }
  function mapView(V, a, R, o) {
    var A = D.areas[a], g = DS.g, im = A && img(a), live = o.live, p = live && V.mode === 5 ? posOf(V) : null, s, ox, oy, t = DS.tick; if (!A) return;
    if (o.near && p) { s = 0.62; ox = Math.min(R.x + 5, Math.max(R.x + R.w - 5 - A.w * s, R.x + R.w / 2 - p[0] * s)); oy = Math.min(R.y + 5, Math.max(R.y + R.h - 5 - A.h * s, R.y + R.h * 0.55 - p[1] * s)); if (A.w * s < R.w) ox = R.x + (R.w - A.w * s) / 2; if (A.h * s < R.h) oy = R.y + (R.h - A.h * s) / 2; }
    else { s = Math.min((R.w - 12) / A.w, (R.h - 10) / A.h); ox = R.x + (R.w - A.w * s) / 2; oy = R.y + (R.h - A.h * s) / 2; }
    var X = function (x) { return ox + x * s; }, Y = function (y) { return oy + y * s; }, u = o.near ? 9.5 : s > 0.3 ? 8 : s > 0.24 ? 7 : 6; g.save(); K.path(g, R.x + 3, R.y + 3, R.w - 6, R.h - 6, 3); g.clip();
    A.rooms.forEach(function (r) { g.fillStyle = "rgba(70,36,10,.5)"; g.fillRect(X(r[2]) - 1.5, Y(r[3]) - 1.5, r[4] * s + 4.5, 176 * s + 4.5); }); if (im) { g.imageSmoothingEnabled = true; g.drawImage(im, 0, 0, A.w, A.h, ox, oy, A.w * s, A.h * s); g.imageSmoothingEnabled = false; }
    A.rooms.forEach(function (r) { g.strokeStyle = "#5a3010"; g.lineWidth = 1.2; g.strokeRect(X(r[2]), Y(r[3]), r[4] * s, 176 * s); });
    var next = live && route && route.steps[0] ? route.steps[0].via : null;
    if (live && route && s) {              // 道すじ：赤い点線
      var P = [[route.p[0], route.p[1]]]; route.steps.forEach(function (q) { P.push([q.via[2], q.via[3]], null, [q.x, q.y]); }); P.push(route.t); g.lineCap = "round"; [["rgba(255,255,255,.9)", 4], ["#e8281a", 2.2]].forEach(function (c) { g.strokeStyle = c[0]; g.lineWidth = c[1]; g.setLineDash([4, 4.5]); g.lineDashOffset = -(t % 17) * 0.5; g.beginPath(); var up = true; P.forEach(function (q) { if (!q) { up = true; return; } if (up) { g.moveTo(X(q[0]), Y(q[1])); up = false; } else g.lineTo(X(q[0]), Y(q[1])); }); g.stroke(); }); g.setLineDash([]); g.lineCap = "butt";
    }
    if (!save.quiet) A.spots.forEach(function (q) { if (live && found(V, q[0]) || q[0] > 7 && q[0] < 16 && !live && o.owned && found(V, q[0])) return; var x = X(q[2] + 8), y = Y(q[3] + 8); if (q[0] < 8) K.spr("diamond", x, y, o.near ? 1.3 : s > 0.24 ? 0.9 : 0.72, { c: 1 }); else chip(x, y, u, spotIcon(q[0]), "#e8a000", "#fff2b0"); });
    A.ports.forEach(function (q) {
      var x = X(q[2]), y = Y(q[3]), on = q === next && t >> 2 & 1; if (q[0] === 0 && q[5] === a) { var c = INK[q.let % 5]; g.fillStyle = on ? "#ffe23c" : "#fff"; g.strokeStyle = c; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y - 1, u * 0.86, 0, 7); g.fill(); g.stroke(); K.t(LET[q.let], x, y - 1 - u * 0.78, u * 1.45, c, { a: "c", b: 900 }); }
      else if (q[5] !== a) { if (A.lock && q[1] === A.lock[0] && !(live && V.exit)) return; var sec = q[1] === 0x4D, w = Math.max(K.tw(sec ? "近道" : "つぎへ", 8.5), 14) + 6, yy = q[0] === 1 ? y - 9 : y - 5, xx = Math.max(R.x + 5, Math.min(R.x + R.w - w - 5, x - w / 2)); K.box(xx, yy, w, 11, 4, sec ? "#8a2ab0" : C.green, "#fff", 1); K.t(sec ? "近道" : "つぎへ", xx + w / 2, yy + 1.3, 8.5, "#fff", { a: "c" }); }
      else if (on) K.arrow(g, x, y + (q[0] === 1 ? -4 : 4), q[0] === 1 ? 1.57 : -1.57, 6, "#ffe23c");
    });
    if (A.lock && !(live && V.exit)) chip(X(A.lock[1] + 8), Y(A.lock[2] + 10), u, "key", "#fff", live && V.keys >= 3 && t >> 2 & 1 ? "#40d060" : C.green);
    A.cages.forEach(function (c) { var k = live ? inCage(V, c) : 0; if (live && opened(V, c)) return; if (live && (k === 1 || k === 2) && !save.quiet) chip(X(c[2] + 16), Y(c[3] + 14), u, k === 1 ? "goonie" : "key", k === 1 ? C.red : "#fff", k === 1 ? "#fff8e4" : C.blue); else if (live && k && !save.quiet) chip(X(c[2] + 16), Y(c[3] + 14), u * 0.8, k === 3 ? "sling" : "bag", "#8a8a8a", "#e8e0d0"); else chip(X(c[2] + 16), Y(c[3] + 14), u * 0.8, "", "#8a5a2a", "#caa06a"); });
    if (o.dead) (save.dead2 && save.dead2[a] || []).forEach(function (d) { var q = A.pages[d[0]]; if (!q) return; var x = X(q[0] + d[1]), y = Y(q[1] + d[2]); K.t("×", x, y - 6, 12, "#ff3a2a", { a: "c", o: "#fff", ow: 2 }); });
    if (route && live) { var tx = X(route.t[0]), ty = Y(route.t[1]), z = u + 3 + (t >> 1 & 3); g.strokeStyle = "#ffe23c"; g.lineWidth = 2; g.beginPath(); g.arc(tx, ty, z, 0, 7); g.stroke(); }
    if (p) { var hx = X(p[0]), hy = Y(p[1]), hs = o.near ? 0.9 : 0.66; g.fillStyle = "rgba(255,226,60,.55)"; g.beginPath(); g.arc(hx, hy, 9 + (t >> 1 & 3), 0, 7); g.fill(); K.spr("mikey", hx, hy, hs, { c: 1 }); K.arrow(g, hx, hy - 15 - (t >> 1 & 1) * 1.5, 1.57, 5, "#ff3a1a"); }
    g.restore();
  }
  // ---- いま すること ----
  function strip(y, h, a, b, col, art) { K.box(3, y + 1.5, 314, h, 7, "rgba(30,10,0,.5)"); K.box(3, y, 314, h, 7, col, "#ffe8b0", 1.8); if (art && K.has(art)) K.spr(art, 20, y + h / 2, Math.min(1.5, (h - 7) / ART[art][3], 26 / ART[art][2]), { c: 1 }); K.t(a, 38, y + h / 2 - 9.6, 18, "#fff", { w: b ? 142 : 272, o: "rgba(50,10,0,.45)", ow: 2.5 }); if (b) K.p(b, 186, y + 2.5, 126, h - 5, 12, "#fff", { v: "m", lh: 1.18 }); }
  function whereTo(V) {
    var r = route, s = r.steps[0], dx = (s ? s.via[2] : r.t[0]) - r.p[0], dy = (s ? s.via[3] : r.t[1]) - r.p[1], side = Math.abs(dx) < 14 ? (Math.abs(dy) < 30 ? "すぐ そこ" : dy < 0 ? "真上" : "真下") : dx < 0 ? "左へ" : "右へ";
    if (s) return side + (s.via[0] === 0 ? " → ドア" + LET[s.via.let] : s.via[0] === 1 ? " → 下の 部屋" : " → 上の 部屋"); return side === "すぐ そこ" ? side : Math.abs(dx) < 14 ? side : side + " " + Math.max(1, Math.round(Math.abs(dx) / 16)) + "歩";
  }
  function coach(V) {
    var A = D.areas[V.area], p = posOf(V), t = DS.tick >> 2 & 1, w, y = 151, h = 32; if (V.mode === 6 && V.lives > 99) return strip(y, h, "ゲームオーバー", "また 宝を さがそう", "#5a4a5a", "bone"); if (V.mode === 6) return strip(y, h, "やられた…", "のこり " + V.lives + "人", "#5a4a5a", "bone");
    if (V.exit === 1 || V.exit === 2) return strip(y, h, "出口が ひらいた！", "のこり時間が 点になる", C.green, "key"); if (!p || V.mode !== 5) return strip(y, h, T.name[V.area], "", C.navy, "mikey");
    if (!save.quiet) { var s = A.spots.filter(function (s) { return !found(V, s[0]) && Math.abs(s[2] + 8 - p[0]) < 13 && p[1] > s[3] - 6 && p[1] < s[3] + 78; })[0]; if (s) return strip(y, h, V.area === 7 ? "パチンコを うて！" : buttons(V, V.area) + " を おせ！", spotName(s[0]) + "が かくれている", t ? "#e88a00" : "#c86a00", spotIcon(s[0])); }
    var c = A.cages.filter(function (c) { return !opened(V, c) && inCage(V, c) && Math.abs(c[2] + 16 - p[0]) < 20 && Math.abs(c[3] + 14 - p[1]) < 36; })[0];
    if (c) { var k = inCage(V, c), nm = save.quiet ? "" : k === 1 ? "中は なかま" : k === 2 ? "中は カギ" : k === 3 ? "中は パチンコか くすり" : "中は くすり"; return V.bombs ? strip(y, h, "下＋B で ばくだん", nm + (nm ? "．" : "") + "置いたら はなれる", t ? "#e84a1a" : "#b83210", "bomb") : strip(y, h, "ばくだんが いる", "ネズミを けると 落とす．" + nm, "#a04a10", "mouse"); }
    if (timeOf(V) <= 40) return strip(y, h, "いそげ！", "時間が なくなる", t ? "#ff3a1a" : "#c01a0a", "run"); if (V.life <= 6) return strip(y, h, "体力が あぶない", "ダイヤ あと" + (8 - (V.dia & 7)) + "個で 全かいふく", t ? "#ff3a1a" : "#c01a0a", "diamond");
    if (!route) return strip(y, h, T.name[V.area], T.tip[V.area], C.navy, "mikey"); w = whereTo(V); var g = route.goal;
    if ((g === "key" || g === "goonie") && !V.bombs) return strip(y, h, "ネズミを けれ", "ばくだんが 出る．つぎは " + w, "#a04a10", "mouse");
    if (g === "key") return strip(y, h, w, "カギ あと " + (3 - V.keys) + "本", C.blue, "key"); if (g === "goonie") return strip(y, h, w, V.area === 9 ? "さいごの なかまが 待っている" : "なかまを 助けよう", C.red, "goonie");
    if (g === "item") { var q = A.spots.filter(function (s) { return s[2] + 8 === route.t[0] && s[3] + 8 === route.t[1]; })[0]; return strip(y, h, w, q ? spotName(q[0]) + "：真下で " + buttons(V, V.area) : "", "#b87800", q ? spotIcon(q[0]) : "diamond"); }
    return strip(y, h, w, A.lock ? V.keys >= 3 ? "カギ 3本！ 出口へ" : "出口．カギが あと " + (3 - V.keys) + "本 いる" : "つぎの 面へ", C.green, "key");
  }
  function goalBtn(id, x, w, name, n, art, V) { var on = route && route.goal === id, none = !targets(V, id).length; K.box(x, 187, w, 25, 6, on ? C.gold : none ? "#b89a6c" : C.paper, on ? "#d0301c" : "#8a5a2a", on ? 2 : 1.4); K.spr(art, x + 11, 199.5, Math.min(1, 15 / ART[art][3], 15 / ART[art][2]), { c: 1, al: none ? 0.4 : 1 }); K.t(name, x + 21, 188.5, 9.5, none ? "#80623c" : C.ink, { w: w - 24 }); K.t(n, x + 21, 199, 11.5, on ? C.red : none ? "#80623c" : C.ink, { w: w - 24 }); DS.hit("goal:" + id, x, 185, w, 28); }
  function drawPlay(V) {
    var a = V.area, A = D.areas[a], R = { x: 2, y: 2, w: 316, h: 147 }; paper(R.x, R.y, R.w, R.h); if (!near && A.h * Math.min(304 / A.w, 137 / A.h) < 100) compass(292, 126, 15); mapView(V, a, R, { live: true, near: near }); DS.hit("zoom", 2, 2, 316, 145);
    K.box(6, 6, K.tw(T.name[a], 12) + 12, 17, 5, "rgba(74,40,16,.86)", "#ffe8b0", 1); K.t(T.name[a], 12, 8, 12, "#fff"); K.box(275, 6, 38, 16, 5, "rgba(74,40,16,.86)", "#ffe8b0", 1); K.t(near ? "ちかく" : "ぜんたい", 294, 8.5, 9.5, "#ffe8b0", { a: "c", w: 34 }); coach(V);
    var nk = cages(V, 2).length, ng = cages(V, 1).length, it = A.spots.filter(function (s) { return !found(V, s[0]) && s[0] >= 8; }).length, di = A.spots.filter(function (s) { return !found(V, s[0]) && s[0] < 8; }).length;
    if (A.cages.length) { goalBtn("key", 3, 47, "カギ", V.keys + "/3", "key", V); goalBtn("goonie", 52, 50, "なかま", ng ? "あと" + ng : "OK", "goonie", V); } goalBtn("item", 104, 52, "かくし品", it ? "あと" + it : di ? "ダイヤ" + di : "-", "ear", V); goalBtn("exit", 158, 44, A.lock ? "出口" : "さき", A.lock && V.keys < 3 && !V.exit ? "あと" + (3 - V.keys) : "GO", A.lock ? "key" : "run", V);
    paper(204, 186, 114, 27, 7); K.t("体力", 210, 189, 9, C.sub, { w: 20 }); K.bar(231, 190, 60, 8, V.life / MAXLIFE, V.life <= 6 ? "#ff3a1a" : "#e07020", "#c8a468", "#8a5a2a"); for (var i = 0; i < 8; i++) { DS.g.globalAlpha = i < (V.dia & 7) ? 1 : 0.18; K.spr("diamond", 213.5 + i * 9.4, 206, 0.95, { c: 1 }); } DS.g.globalAlpha = 1; for (i = 0; i < Math.max(V.bombs, 1); i++) K.spr("bomb", 306 - i * 11 + (V.bombs > 1 ? 4 : 0), 199, 0.95, { c: 1, al: V.bombs ? 1 : 0.2 });
  }
  function drawTitle(V) {
    paper(2, 2, 316, 210); compass(280, 40, 22); compass(40, 178, 16); K.t("グーニーズ", 160, 20, 38, C.red, { a: "c", o: "#fff8e0", ow: 6, f: "round", b: 900 }); var x0 = 30, t = DS.tick; DS.g.strokeStyle = "#d0301c"; DS.g.lineWidth = 2.4; DS.g.setLineDash([5, 5]); DS.g.lineDashOffset = -(t % 20) / 2; DS.g.beginPath(); DS.g.moveTo(30, 130); DS.g.bezierCurveTo(90, 60, 150, 170, 290, 104); DS.g.stroke(); DS.g.setLineDash([]); K.t("×", 288, 86, 34, C.red, { a: "c", b: 900 });
    ["mouse", "bat", "tako", "bone"].forEach(function (n, i) { K.spr(n, 104 + i * 46, 118 + (i & 1) * 16, 1.5, { c: 1 }); }); K.spr("run", 52 + Math.sin(t * 0.06) * 8, 112, 2, { c: 1 }); K.box(30, 160, 260, 42, 8, C.navy, "#ffe8b0", 1.6); K.p(V.demo ? "デモ中．START で はじまる" : "カギ・なかま・かくし品までの 道を この 地図に 引く", 40, 163, 240, 36, 14, "#fff", { v: "m", a: "c" });
  }
  // ---- せかい ----
  function drawWorld(V) {
    var cur = inGame(V) ? V.area : 0, i; if (look) {
      var A = D.areas[look], R = { x: 2, y: 26, w: 316, h: 132 }, ts = A.spots.filter(function (s) { return s[0] >= 8; }); K.btn("back", 4, 4, 58, 19, "もどる", C.navy, "#fff", 12); K.t(T.name[look], 70, 5, 16, "#fff", { o: "#3a1a08", ow: 3, w: 110 }); K.t("押す：" + buttons(V, look), 316, 7, 12.5, C.gold, { a: "r", w: 130, o: "#3a1a08", ow: 3 });
      paper(R.x, R.y, R.w, R.h, 3); mapView(V, look, R, { live: look === cur, dead: true }); paper(2, 161, 316, 51, 5); var x = 10; var iw = Math.min(78, (262 - ts.length * 31) / Math.max(1, ts.length)); ts.forEach(function (s) { K.spr(spotIcon(s[0]), x + 9, 173, Math.min(1.1, 17 / ART_H(spotIcon(s[0]))), { c: 1 }); var w = K.t(spotName(s[0]), x + 21, 167, 11.5, C.ink, { w: iw }); x += w + 31; }); K.spr("diamond", x + 6, 173, 1.2, { c: 1 }); K.t("×" + A.spots.filter(function (s) { return s[0] < 8; }).length, x + 14, 167, 11.5, C.ink);
      K.p(T.tip[look], 10, 184, 300, 26, 11.5, C.ink, { lh: 1.2 }); return;
    }
    AREAS.forEach(function (a, k) { var c = k % 3, r = k / 3 | 0, x = 3 + c * 106, y = 3 + r * 70, w = 103, h = 67, R = { x: x, y: y + 13, w: w, h: h - 14 }, A = D.areas[a], im = img(a), on = a === cur; paper(x, y, w, h, 2 + k % 3); if (im) { var s = Math.min((w - 12) / A.w, (h - 24) / A.h); DS.g.imageSmoothingEnabled = true; DS.g.drawImage(im, x + (w - A.w * s) / 2, y + 17 + (h - 22 - A.h * s) / 2, A.w * s, A.h * s); DS.g.imageSmoothingEnabled = false; } if (on) { DS.g.strokeStyle = C.red; DS.g.lineWidth = 3; DS.g.strokeRect(x + 1, y + 1, w - 2, h - 2); K.spr("mikey", x + w - 10, y + 13, 0.8, { c: 1 }); } var tx = K.t(T.name[a], x + 6, y + 4, 12, on ? C.red : C.ink, { w: 60 }); if (save.rescued[a]) K.spr("goonie", x + 14 + tx, y + 10, 1.2, { c: 1 }); DS.hit("look:" + a, x, y, w, h); });
  }
  function ART_H(n) { return K.has(n) ? ART[n][3] : 16; }
  // ---- どうぐ ----
  function drawItems(V) {
    var i, own = function (k) { return inGame(V) && V.items >> k & 1; }; for (i = 0; i < 7; i++) { var x = 3 + (i % 4) * 79, y = 3 + (i / 4 | 0) * 53, b = T.bags[i], o = own(i); K.box(x, y, 76, 50, 6, o ? "#ffe9a0" : C.paper2, sel === i ? C.red : o ? "#e8a000" : "#8a5a2a", sel === i ? 2.4 : 1.4); K.spr(b.id, x + 38, y + 18, 1.75, { c: 1, al: o ? 1 : 0.42 }); K.t(b.n, x + 38, y + 35, 10.5, C.ink, { a: "c", w: 70 }); if (o) { K.box(x + 53, y + 2, 21, 12, 4, C.green); K.t("OK", x + 63.5, y + 2.6, 9.5, "#fff", { a: "c" }); } DS.hit("bag:" + i, x, y, 76, 50); }
    K.box(240, 56, 76, 50, 6, C.navy, "#ffe8b0", 1.4); K.spr("sling", 254, 70, 1.05, { c: 1, al: V.sling ? 1 : 0.35 }); K.t(V.sling ? "あと" + V.sling + "発" : "なし", 266, 63, 12, "#fff", { w: 46 }); K.spr("bomb", 254, 92, 1.05, { c: 1, al: V.bombs ? 1 : 0.35 }); K.t(V.bombs + "/" + (V.items & 16 ? 2 : 1), 266, 85, 14, "#fff");
    var B = T.bags[sel], at = AREAS.filter(function (a) { return D.areas[a].spots.some(function (s) { return s[0] === 8 + sel; }); }); paper(3, 109, 314, 50, 4); K.spr(B.id, 27, 134, 2.1, { c: 1 }); K.t(B.n, 52, 113, 15, C.red, { w: 150 }); at.forEach(function (a, k) { var w = 48, xx = 311 - (at.length - k) * (w + 3); K.box(xx, 113, w, 17, 5, C.blue); K.t(T.short[a], xx + w / 2, 115.5, 11, "#fff", { a: "c", w: w - 6 }); DS.hit("look:" + a, xx, 110, w, 22); }); K.t(B.e, 52, 131, 12.5, C.ink, { w: 258 }); K.t("出し方：" + at.map(function (a) { return buttons(V, a); }).filter(function (v, k, L) { return L.indexOf(v) === k; }).join("／"), 52, 145, 10.5, C.sub, { w: 258 });
    paper(3, 162, 314, 50, 6); K.t("かくれキャラ", 11, 166, 11.5, C.ink, { w: 80 }); K.t(bits(V.fchr & 0x7F) + " / 7", 96, 165, 13, C.red); K.t("1つ 5000点．取らずに おくと へる", 312, 167, 10, C.sub, { a: "r", w: 180 });
    T.chars.forEach(function (n, k) { var x = 26 + k * 44.5, f = V.fchr >> k & 1; DS.g.globalAlpha = f ? 1 : 0.5; if (K.has("c" + k)) K.spr("c" + k, x, 188, 0.95, { c: 1 }); else K.t("？", x, 180, 15, C.sub, { a: "c" }); DS.g.globalAlpha = 1; K.t(n, x, 199, 8.5, f ? C.red : C.ink, { a: "c", w: 42 }); });
  }
  // ---- きろく ----
  function drawRecord(V) {
    paper(2, 2, 316, 182); var H = [["クリア", 130], ["のこり時間", 186], ["ミス", 238], ["なかま", 286]]; H.forEach(function (h) { K.t(h[0], h[1], 7, 9.5, C.sub, { a: "c", w: 54 }); });
    AREAS.forEach(function (a, i) { var y = 19 + i * 17.8, on = inGame(V) && V.area === a; if (on) K.box(6, y - 1.5, 308, 17, 4, "#ffe08a"); K.t(T.name[a], 12, y, 12.5, on ? C.red : C.ink, { w: 92 }); var z = function (v, x, c) { K.t(v ? "" + v : "-", x, y - 0.5, 14, v ? c : "#c4a274", { a: "c" }); }; z(save.clear[a], 130, C.green); z(save.best[a], 186, C.blue); z(save.deaths[a], 238, C.red); if (D.areas[a] && D.areas[a].cages.length) K.spr("goonie", 286, y + 7, 1.3, { c: 1, al: save.rescued[a] ? 1 : 0.2 }); });
    K.t("ミスの 合計 " + save.total, 8, 193, 12, "#ffe8b0", { w: 110 }); K.btn("quiet", 122, 188, 96, 22, save.quiet ? "ひみつ：かくす" : "ひみつ：見せる", save.quiet ? "#6a5a5a" : C.green, "#fff", 11.5); K.btn("reset", 224, 188, 92, 22, arm > 0 ? "もう一度で 消す" : "記録を 消す", arm > 0 ? C.red : C.navy, "#fff", 11.5);
  }

  DS.dbg = function () { var V = DS.V; return { look: function (n) { look = n; }, route: route && { goal: route.goal, d: Math.round(route.d), t: route.t, steps: route.steps.map(function (s) { return s.via.slice(0, 6); }), where: whereTo(V) }, pos: posOf(V), save: save, goal: goal }; };
  DS.start({
    assets: { font: "assets/font.png", art: "assets/art.png" }, font: { rows: ["0123456789"], daku: "none" },
    init: function (V) { var d = { mode: 0, demo: 0, area: 0, page: 0, scroll: 0, px: 0, py: 0, life: MAXLIFE, lives: 0, t0: 0, t1: 0, keys: 0, bombs: 0, sling: 0, goonies: 0, dia: 0, items: 0, fdia: 0, fbag: 0, fchr: 0, loop: 0, exit: 0 }, k; for (k = 0; k < 8; k++) d["c" + k] = d["o" + k] = 0; for (k in d) if (!(k in V)) V[k] = d[k]; },
    update: update,
    draw: function (g, V) { if (arm > 0) arm--; K.begin(); page(); if (tab === 0) { if (inGame(V)) drawPlay(V); else drawTitle(V); } else if (tab === 1) drawWorld(V); else if (tab === 2) drawItems(V); else drawRecord(V); K.tabs(TABS, tab, { bg: "#3a1c0a", on: C.gold, onT: "#8a1a10", off: "#9a5a2a", offT: "#fff", line: "#ffe8b0" }); },
    tap: function (id) {
      if (!id) return; if (id.indexOf("tab:") === 0) { var n = +id.slice(4); if (n === 1 && tab === 1) look = 0; tab = n; } else if (id === "zoom") near = !near; else if (id === "back") look = 0; else if (id.indexOf("look:") === 0) { look = +id.slice(5); tab = 1; } else if (id.indexOf("bag:") === 0) sel = +id.slice(4);
      else if (id.indexOf("goal:") === 0) { var g = id.slice(5); goal = goal === g ? "auto" : g; plan(DS.V); } else if (id === "quiet") { save.quiet = !save.quiet; persist(); }
      else if (id === "reset") { if (arm > 0) { save = { dead2: {}, deaths: {}, clear: {}, best: {}, rescued: {}, total: 0, quiet: save.quiet }; arm = 0; persist(); } else arm = 60; }
    }
  });
})();
