/* 配線室 … Lan Master（作：Shiru，公有）の下画面．絵はすべてここで描いている（作品の絵は使っていない）．GPL-3.0-or-later
 * 盤（$0300，16×16）を読んで大きく描き，触った部品の番地を「回す注文」（$DF/$E0/$D3）に書く．原作が A を押されたときに書くのと同じ場所なので，回す・鳴る・判定するのは原作のプログラム． */
(function () {
  "use strict";
  var NAVY = "#06262c", PLATE = "#0c7d86", PLATE2 = "#0a6f79", EDGE = "#7fe3ea", WHITE = "#f2fbff", LIVE = "#b8f34a", LIVED = "#3f8a1c", BLUE = "#1c5fd8", SKY = "#a9d8ff", AMB = "#ffb43a", RED = "#ff6a4d", INK = "#04161b";
  var g, T = 0, real = false, q = [], sentT = -9, sent = {}, spin = {}, prev = null, stray = {}, lock = {}, lockMode = false, dir = 1, book = {}, note = "", noteT = -9, seq = null, tmax = 20, lvl = -1, press0 = null, hits = [], net = null, netKey = "", winT = -9, lastScene = "", page = 0, last = null;
  var now = function () { return Date.now() / 1000; };
  function V(k, d) { var v = DS.V[k]; return v === undefined ? (d || 0) : v; }
  function rng(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  // 出口：左1 右2 上4 下8．上の4ビットは，交わらずに通る もう1本
  var PIN = [0, 3, 12, 3 | 12 << 4, 15, 9, 5, 6, 10, 11, 13, 7, 14, 5 | 10 << 4, 9 | 6 << 4, 2, 8, 1, 4], CW = [0, 2, 1, 3, 4, 6, 7, 8, 5, 10, 11, 12, 9, 14, 13, 16, 17, 18, 15];
  var D = [[1, -1, 0, 2], [2, 1, 0, 1], [4, 0, -1, 8], [8, 0, 1, 4]];

  // ---------- 描く道具 ----------
  function poly(p, close) { g.beginPath(); for (var i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[0], p[1]); if (close) g.closePath(); }
  function circ(x, y, r) { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 7); }
  function rr(x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function fill(c) { g.fillStyle = c; g.fill(); }
  function line(c, w) { g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
  var FACE = "px 'Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif";
  function txt(s, x, y, z, c, al, w) { s = DS.tr(s); g.font = "bold " + z + FACE; g.textBaseline = "middle"; g.textAlign = al || "center"; if (w) { var m = g.measureText(s).width; if (m > w) { z = Math.max(z * .62, z * w / m); g.font = "bold " + z + FACE; } } g.fillStyle = c; g.fillText(s, x, y, w || 320); g.textAlign = "left"; }
  function para(s, x, y, w, z, c, lh) { s = DS.tr(s); g.font = "bold " + z + FACE; g.textBaseline = "middle"; g.textAlign = "left"; g.fillStyle = c; var u = DS.lang !== "ja" ? s.split(/(?<= )/) : Array.from(s), l = "", out = []; u.forEach(function (k) { if (g.measureText(l + k.trimEnd()).width > w && l && !/^[，．）」]$/.test(k)) { out.push(l); l = ""; } l += k; }); if (l) out.push(l); out.forEach(function (t, i) { g.fillText(t, x, y + i * (lh || z * 1.45)); }); return out.length; }
  var cache = {}, nCache = 0;
  function spr(key, w, h, fn) { var s = document.getElementById("c").width / 320 || 3; key += "@" + s; var c = cache[key]; if (c) return c; if (++nCache > 60) { cache = {}; nCache = 1; } c = document.createElement("canvas"); c.width = Math.ceil(w * s); c.height = Math.ceil(h * s); var o = g; g = c.getContext("2d"); g.setTransform(s, 0, 0, s, 0, 0); fn(); g = o; c.lw = c.width / s; c.lh = c.height / s; return (cache[key] = c); }
  function put(c, x, y) { g.drawImage(c, x, y, c.lw, c.lh); }
  function digits(s, x, y, h, c, gap) {      // 7本の線の数字
    var S = { "0": 119, "1": 36, "2": 93, "3": 109, "4": 46, "5": 107, "6": 123, "7": 37, "8": 127, "9": 111, "-": 8, " ": 0 }, w = h * .52, t = h * .13; s = String(s);
    for (var i = 0; i < s.length; i++) { var m = S[s[i]], X = x + i * (w + (gap || h * .2)); [[0, 0, 1], [0, 0, 0], [w, 0, 0], [0, h / 2, 1], [0, h / 2, 0], [w, h / 2, 0], [0, h, 1]].forEach(function (p, b) { g.globalAlpha = m >> b & 1 ? 1 : .09; g.beginPath(); if (p[2]) { g.moveTo(X + t * .9, y + p[1]); g.lineTo(X + w - t * .9, y + p[1]); } else { g.moveTo(X + p[0], y + p[1] + t * .9); g.lineTo(X + p[0], y + p[1] + h / 2 - t * .9); } g.lineCap = "round"; line(c, t); }); }
    g.globalAlpha = 1; g.lineCap = "butt"; return s.length * (w + (gap || h * .2));
  }

  // ---------- つながりを たどる（原作の判定と同じ決まり） ----------
  function trace(m) {
    var key = m.join(","); if (key === netKey) return net; netKey = key; var id = {}, n = 0, comp = [], st, i, c, terms = 0, loose = [], r = { of: id, live: -1, best: 0, comps: comp };
    for (i = 17; i < 239; i++) if (m[i] >= 15) terms++;
    for (i = 17; i < 239; i++) for (c = 0; c < 2; c++) {
      var p0 = PIN[m[i]] >> c * 4 & 15; if (!p0 || (i + "." + c) in id) continue; st = [[i, c]]; id[i + "." + c] = n; comp[n] = { t: 0, cells: 0 };
      while (st.length) { var a = st.pop(), v = m[a[0]], p = PIN[v] >> a[1] * 4 & 15; comp[n].cells++; if (v >= 15) comp[n].t++;
        D.forEach(function (d) { if (!(p & d[0])) return; var j = a[0] + d[1] + d[2] * 16, u = PIN[m[j]] || 0, k = u & d[3] ? 0 : u >> 4 & d[3] ? 1 : -1; if (k < 0) { loose.push([a[0], d[1], d[2]]); return; } if (!((j + "." + k) in id)) { id[j + "." + k] = n; st.push([j, k]); } }); }
      n++;
    }
    for (i = 0; i < n; i++) if (comp[i].t > r.best) { r.best = comp[i].t; r.live = i; } if (r.best < 2) { r.live = -1; r.best = 0; }
    r.terms = terms; r.loose = loose; return (net = r);
  }
  function map() { var m = V("map", []); return m.length === 256 ? m.map(function (v) { return v > 18 ? 0 : v; }) : null; }

  // ---------- 盤の置き場（小さい問題は大きく見せる） ----------
  var B = { x: 0, y: 0, c: 18, i0: 0, j0: 0, w: 12, h: 12 };
  function geom(m) { var a = 12, b = 12, c = -1, d = -1, i; for (i = 17; i < 239; i++) if (m[i]) { var x = (i & 15) - 1, y = (i >> 4) - 1; a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); d = Math.max(d, y); } if (c < 0) return; var w = c - a + 1, h = d - b + 1, z = Math.min(214 / w, 214 / h, 36); if (w > 9 || h > 9) z = Math.min(z, 214 / Math.max(w, h)); z = Math.floor(z * 3) / 3; B = { c: z, i0: a, j0: b, w: w, h: h, x: 9 + (214 - w * z) / 2, y: 10 + (214 - h * z) / 2 }; }
  function cellAt(x, y) { var i = Math.floor((x - B.x) / B.c), j = Math.floor((y - B.y) / B.c); return i < 0 || j < 0 || i >= B.w || j >= B.h ? -1 : (j + B.j0 + 1) * 16 + i + B.i0 + 1; }
  function scene() { if (V("loop")) return "play"; if (V("level") >= 50 && !(V("page") && V("tcor") === 0xE0)) return "end"; if (DS.V.page === undefined) return "wait"; if (!V("page")) return V("cnum", [0])[0] >= 0x57 && V("cnum", [0])[0] <= 0x60 ? "code" : "title"; if (V("mcor") === 0xE0) return "menu"; if (V("tcor") === 0xE0) { var t = V("ttxt", [0, 0]); return t[0] === 0xEA ? "clear" : t[1] === 0x87 ? "out" : "wait"; } return "wait"; }

  // ---------- ゲームへ伝える ----------
  function pump() {      // 回す注文は，1つずつ，間を 4 コマ以上あける（原作は1コマに1つしか回さない）
    if (scene() !== "play") { q = []; return; } var t = now(); if (!q.length || t - sentT < .066 && t >= sentT) return;
    var o = q.shift(), x = (o.k & 15) - 1, y = (o.k >> 4) - 1; sentT = t; sent[o.k] = t;
    DS.writes([[0xE6, 32 + x * 16], [0xE5, 31 + y * 16], [0xE4, 0], [0xE3, 0], [0xE2, 0], [0xE0, x], [0xDF, y], [0xB9, o.n === 1 ? 6 : 5], [0xD3, o.n]]);
  }
  function say(s) { note = s; noteT = now(); }
  function pick(k) { DS.writes([[0xEE, k]]); DS.press("a", 5); DS.buzz(15); }
  function startAt(l) { if (l === 0) return pick(0); if (!book[l] || !DS.ext) return; seq = { code: book[l], t: now(), s: 0 }; pick(1); }
  function runSeq() { if (!seq) return; var t = now(), s = scene(); if (t - seq.t > 4 || t < seq.t) { seq = null; return; } if (seq.s === 0 && s === "code" && t - seq.t > .35) { DS.writes(seq.code.map(function (c, i) { return [0xD9 + i, c]; })); DS.press("a", 5); seq.s = 1; } if (s === "play") seq = null; }

  function down(x, y) {
    if (scene() === "play") { var k = cellAt(x, y), m = map(); if (k >= 0 && m && m[k]) { DS.buzz(10);
      if (lockMode) { if (lock[k]) delete lock[k]; else lock[k] = 1; saveLock(); return; }
      if (lock[k]) { say("固定してあります"); return; } if (CW[m[k]] === m[k]) { say("この部品は 回しても同じ"); return; } delete stray[k]; if (q.length < 24) q.push({ k: k, n: dir === 1 ? 1 : 3 }); pump(); return; } }
    var h = hitAt(x, y); if (h) act(h);
  }
  function hot(id, x, y, w, h) { hits.push([id, x, y, w, h]); }
  function hitAt(x, y) { for (var i = hits.length - 1; i >= 0; i--) { var h = hits[i]; if (x >= h[1] && x < h[1] + h[3] && y >= h[2] && y < h[2] + h[4]) return h[0]; } return null; }
  function act(h) {
    press0 = [h, now()]; var a = h.split(":"); if (h === "dir") { dir = -dir; DS.save("lan.dir", dir); DS.buzz(8); } if (h === "lock") { lockMode = !lockMode; say(lockMode ? "決まった部品に さわると 固定" : "さわると 回る"); DS.buzz(8); }
    if (h === "unlock") { lock = {}; saveLock(); say("固定を ぜんぶ外した"); } if (h === "pause") { DS.press("start", 5); DS.buzz(12); } if (h === "next") { DS.press("a", 5); DS.buzz(12); }
    if (a[0] === "m" && scene() === "menu") pick(+a[1]); if (a[0] === "t" && scene() === "title") pick(+a[1]); if (a[0] === "l" && scene() === "title" && !seq) startAt(+a[1]); if (h === "cancel") DS.press("select", 5);
  }
  function saveLock() { DS.save("lan.lock", { l: V("level"), k: Object.keys(lock) }); }

  // ---------- 絵 ----------
  function cable(p, ch, z, live, dim, off) {      // p の出口へ線を引く
    var pins = p >> ch * 4 & 15, h = z / 2 + .25, a = [], i; D.forEach(function (d) { if (pins & d[0]) a.push(d); }); if (!a.length) return; g.beginPath();
    if (a.length === 2 && a[0][1] + a[1][1] === 0 && a[0][2] + a[1][2] === 0) { g.moveTo(a[0][1] * h, a[0][2] * h); g.lineTo(a[1][1] * h, a[1][2] * h); }
    else if (a.length === 2) { g.moveTo(a[0][1] * h, a[0][2] * h); g.quadraticCurveTo(0, 0, a[1][1] * h, a[1][2] * h); }
    else for (i = 0; i < a.length; i++) { g.moveTo(0, 0); g.lineTo(a[i][1] * h, a[i][2] * h); }
    var w = z * .2; g.lineCap = "butt"; line(INK, w + z * .11); line(live ? LIVED : dim ? "#1d4fae" : "#7f98a3", w); line(live ? LIVE : dim ? SKY : WHITE, w * .55);
    if (a.length > 2) { rr(-w * .8, -w * .8, w * 1.6, w * 1.6, w * .4); fill(live ? LIVE : dim ? SKY : WHITE); line(INK, z * .05); }
  }
  function pc(z, on, t, k) {      // 小さな画面
    var s = z / 20; g.save(); g.scale(s, s); rr(-4.4, 5.4, 8.8, 2.6, 1); fill("#cfdde3"); line(INK, 1); g.fillStyle = "#93a7b0"; g.fillRect(-1.6, 3.6, 3.2, 2.2);
    rr(-7.4, -7.6, 14.8, 11.6, 2.2); fill("#eef6f8"); line(INK, 1.2); rr(-5.8, -6, 11.6, 8.4, 1.2); fill(on ? "#1f7a34" : "#1b3340");
    if (on) { g.fillStyle = "#d9ff8a"; var bl = Math.sin(t * .9 + k) > .97; g.fillRect(-3.4, -4, 1.7, bl ? .6 : 2.4); g.fillRect(1.7, -4, 1.7, bl ? .6 : 2.4); g.beginPath(); g.arc(0, -.9, 2.2, .3, 2.84); line("#d9ff8a", 1.1); } else { g.strokeStyle = "#5e8796"; g.lineWidth = 1; g.beginPath(); g.moveTo(-3.6, -2.4); g.lineTo(-1.4, -2.4); g.moveTo(1.4, -2.4); g.lineTo(3.6, -2.4); g.stroke(); circ(0, .4, .8); fill("#5e8796"); }
    g.fillStyle = "rgba(255,255,255,.22)"; poly([-5.2, -5.4, -1.6, -5.4, -4.4, 1.6, -5.2, 1.6], 1); g.fill(); circ(5.6, 3, .7); fill(on ? LIVE : RED); g.restore();
  }
  function room() {
    put(spr("room", 320, 240, function () {
      var r = rng(12), i, a = g.createLinearGradient(0, 0, 0, 240); a.addColorStop(0, "#0a3a42"); a.addColorStop(1, "#052127"); g.fillStyle = a; g.fillRect(0, 0, 320, 240);
      g.lineCap = "round"; for (i = 0; i < 34; i++) { var x = Math.round(r() * 40) * 8, y = Math.round(r() * 30) * 8, l = 16 + Math.round(r() * 5) * 8, d = r() < .5 ? 8 : -8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y); g.lineTo(x + l + 8, y + d); g.lineTo(x + l + 8, y + d * 4); line("rgba(90,200,210,.10)", 1.6); circ(x, y, 2.2); line("rgba(90,200,210,.16)", 1.2); }
    }), 0, 0);
  }
  function screw(x, y, r) { circ(x, y, r); fill("#d7e6ea"); line(INK, r * .35); poly([x - r * .55, y - r * .4, x + r * .55, y + r * .4]); line(INK, r * .4); }
  function board(m, t, o) {
    o = o || {}; geom(m); var c = B.c, n = trace(m), i, k, x, y, key = [B.w, B.h, c].join("x");
    put(spr("bd" + key, 320, 240, function () { rr(B.x - 4, B.y - 2, B.w * c + 10, B.h * c + 10, 5); fill("rgba(0,0,0,.45)"); rr(B.x - 5, B.y - 5, B.w * c + 10, B.h * c + 10, 5); fill("#0b4f58"); line(EDGE, 1.4); for (y = 0; y < B.h; y++) for (x = 0; x < B.w; x++) { rr(B.x + x * c + .5, B.y + y * c + .5, c - 1, c - 1, c * .13); fill((x + y) & 1 ? PLATE : PLATE2); g.fillStyle = "rgba(255,255,255,.10)"; g.fillRect(B.x + x * c + 2, B.y + y * c + 1.2, c - 4, .8); } }), 0, 0);
    for (i = 17; i < 239; i++) { if (!m[i]) continue; x = B.x + ((i & 15) - 1 - B.i0 + .5) * c; y = B.y + ((i >> 4) - 1 - B.j0 + .5) * c; if (lock[i]) { rr(x - c / 2 + .8, y - c / 2 + .8, c - 1.6, c - 1.6, c * .13); fill("#174f86"); line("#7fb4f0", .8); } if (!stray[i]) continue; k = (t - stray[i]); if (k > 5) { delete stray[i]; continue; } rr(x - c / 2 + .5, y - c / 2 + .5, c - 1, c - 1, c * .13); fill("rgba(255,150,40," + (.55 * (1 - k / 5)) + ")"); }
    for (i = 17; i < 239; i++) { if (!m[i]) continue; x = B.x + ((i & 15) - 1 - B.i0 + .5) * c; y = B.y + ((i >> 4) - 1 - B.j0 + .5) * c; var v = m[i], p = PIN[v], a = spin[i] || 0; if (a) { a *= .55; if (Math.abs(a) < .03) { delete spin[i]; a = 0; } else spin[i] = a; }
      g.save(); g.translate(x, y); if (a) { g.rotate(a); g.scale(.96, .96); }
      for (k = 0; k < 2; k++) { if (!(p >> k * 4 & 15)) continue; var id = n.of[i + "." + k], lv = o.all || id === n.live; if (k) { g.save(); if (v === 3) { g.fillStyle = PLATE; g.fillRect(-c * .2, -c * .24, c * .4, c * .48); } cable(p, k, c, lv, !lv && n.comps[id].t > 1); g.restore(); } else cable(p, k, c, lv, !lv && n.comps[id].t > 1); }
      g.restore(); if (v >= 15) { g.save(); g.translate(x, y); pc(c * .86, o.all || n.of[i + ".0"] === n.live && n.live >= 0, t, i); g.restore(); }
    }
    if (!o.all) n.loose.forEach(function (l) { if (spin[l[0]]) return; var X = B.x + ((l[0] & 15) - 1 - B.i0 + .5 + l[1] * .46) * c, Y = B.y + ((l[0] >> 4) - 1 - B.j0 + .5 + l[2] * .46) * c; circ(X, Y, c * .09); fill(AMB); line(INK, c * .035); });
    if (n.live >= 0 || o.all) for (i = 17; i < 239; i++) { if (!m[i] || m[i] >= 15 || spin[i] || (i * 7) % 5) continue; if (!o.all && n.of[i + ".0"] !== n.live) continue; var ph = (t * .8 + i * .37) % 1, pp = PIN[m[i]] & 15, e = D.filter(function (d) { return pp & d[0]; }), s = ph < .5 ? e[0] : e[e.length - 1], u = Math.abs(ph - .5); x = B.x + ((i & 15) - 1 - B.i0 + .5) * c; y = B.y + ((i >> 4) - 1 - B.j0 + .5) * c; if (e.length === 2 && e[0][1] + e[1][1] === 0) { circ(x + s[1] * u * c, y + s[2] * u * c, c * .07); fill("#fff"); } }
    for (k in lock) if (m[k]) { x = B.x + ((k & 15) - 1 - B.i0) * c; y = B.y + ((k >> 4) - 1 - B.j0) * c; screw(x + c * .16, y + c * .16, c * .1); screw(x + c * .84, y + c * .84, c * .1); }
    if (o.cur) { x = B.x + ((V("sx") - 32) / 16 - B.i0) * c; y = B.y + ((V("sy") - 31) / 16 - B.j0) * c; if (x > B.x - c && y > B.y - c && x < B.x + B.w * c && y < B.y + B.h * c) { var L = c * .26; [[0, 0, 1, 1], [c, 0, -1, 1], [0, c, 1, -1], [c, c, -1, -1]].forEach(function (z) { poly([x + z[0] + z[2] * L, y + z[1], x + z[0], y + z[1], x + z[0], y + z[1] + z[3] * L]); line(INK, 3); line(AMB, 1.7); }); } }
    return n;
  }
  function panel(x, y, w, h) { rr(x + 1, y + 2, w, h, 5); fill("rgba(0,0,0,.4)"); rr(x, y, w, h, 5); fill("#0b3f49"); line("#3aa3ad", 1.1); }
  function btn(id, x, y, w, h, s, o) { o = o || {}; var p = press0 && press0[0] === id && now() - press0[1] < .14 ? 1.4 : 0; rr(x, y + 2.4, w, h, 5); fill(INK); rr(x, y + p, w, h, 5); fill(o.on ? AMB : o.c || "#e6f6f8"); line(INK, 1.2); rr(x + 1.8, y + 1.6 + p, w - 3.6, 2.6, 1.3); fill("rgba(255,255,255,.5)"); if (o.icon) { g.save(); g.translate(x + 13, y + h / 2 + p); o.icon(); g.restore(); } txt(s, o.icon ? x + 24 : x + w / 2, y + h / 2 + p + .5, o.z || 11, INK, o.icon ? "left" : "center", o.icon ? w - 27 : w - 6); hot(id, x - 1, y - 1, w + 2, h + 4); }
  function arrow(d) { return function () { g.save(); g.scale(-d, 1); g.beginPath(); g.arc(0, 0, 5.4, -2.5, 2.1); g.lineCap = "round"; line(INK, 2.2); poly([-8.2, -.6, -3, -7, -1.6, -1.4], 1); fill(INK); g.restore(); }; }
  function credit() { txt("原作：Shiru　下画面：フタガメン", 316, 235, 6.6, "rgba(200,240,245,.8)", "right", 150); }
  function bubble(t) { var a = t - noteT; if (a > 2.2 || a < 0) return; g.globalAlpha = Math.min(1, (2.2 - a) * 3); g.font = "bold 10.5" + FACE; var w = Math.min(204, g.measureText(DS.tr(note)).width + 24); rr(116 - w / 2, 204, w, 19, 9); fill("rgba(4,22,27,.94)"); line(AMB, 1); txt(note, 116, 214, 10.5, WHITE, "center", w - 12); g.globalAlpha = 1; }
  function side(n, t) {
    var tm = V("time"), low = tm < 6; panel(236, 8, 78, 122); txt("LEVEL", 242, 20, 8, SKY, "left"); digits(DS.pad(V("level") + 1, 2, "0"), 284, 13, 14, WHITE);
    txt("TIME", 242, 42, 8, SKY, "left"); digits(DS.pad(tm, 3, " "), 272, 34, 15, low ? RED : AMB); rr(242, 54, 66, 5, 2.5); fill(INK); if (tm) { rr(242, 54, Math.max(4, 66 * Math.min(1, tm / tmax)), 5, 2.5); fill(low ? RED : AMB); }
    var tot = n.terms, i, per = 6, z = tot > 24 ? 7.6 : 10.6; per = Math.floor(66 / z); txt("つながった台数", 275, 69, 8, SKY, "center", 68); txt(n.best + " / " + tot, 275, 83, 14, n.best ? LIVE : WHITE); for (i = 0; i < Math.min(tot, per * 3); i++) { rr(242 + (i % per) * z, 93 + (i / per | 0) * z * .9, z - 2, z * .9 - 2, 1.2); fill(i < Math.round(n.best / tot * Math.min(tot, per * 3)) ? LIVE : "#1d5c66"); }
    circ(246, 123, 2.6); fill(AMB); txt("はなれた端 " + n.loose.length, 252, 123.5, 8, WHITE, "left", 58);
    btn("dir", 236, 137, 78, 22, dir === 1 ? "右回り" : "左回り", { icon: arrow(dir) }); btn("lock", 236, 164, 78, 22, "固定する", { on: lockMode, icon: function () { screw(0, 0, 5.4); } }); btn("pause", 236, 191, 78, 22, "ひと休み", { icon: function () { g.fillStyle = INK; g.fillRect(-4, -5, 3, 10); g.fillRect(1, -5, 3, 10); } });
    if (V("rlo") || V("rhi")) { txt("配線が ときどき乱れます", 275, 222, 7.6, AMB, "center", 82); }
  }
  function scenePlay(t) { room(); var m = map(); if (!m) return; var n = board(m, t, { cur: true }); side(n, t); bubble(t); credit(); if (Object.keys(lock).length && lockMode) { g.fillStyle = "#062a31"; g.fillRect(234, 216, 86, 13); btn("unlock", 236, 217, 78, 11, "固定を外す", { z: 8.5 }); }; }
  function overlay(s, c, y) { if (B.y > 52) y = 8; rr(18, y || 68, 196, 38, 8); fill("rgba(4,22,27,.93)"); line(c, 2); txt(s, 116, (y || 68) + 20, 19, c, "center", 180); }
  function sceneMenu(t) { room(); panel(8, 8, 306, 214); g.globalAlpha = .2; if (last) { g.save(); var m = last; board(m, t, {}); g.restore(); } g.globalAlpha = 1; txt("ひと休み", 160, 38, 21, WHITE, "center", 280); btn("m:0", 80, 62, 160, 34, "つづける", { z: 15, on: 1 }); btn("m:1", 80, 106, 160, 34, "この面を やり直す", { z: 13 }); btn("m:2", 80, 150, 160, 34, "題名へもどる", { z: 13 }); var c = book[V("level")]; txt(V("level") ? "この面の合言葉　" + (c ? c.join("") : "----") : "合言葉は 2面から", 160, 206, 12, AMB, "center", 280); credit(); }
  function sceneClear(t) { room(); if (last) board(last, t, { all: true }); overlay("ぜんぶ つながった！", LIVE); panel(236, 8, 78, 122); txt("LEVEL", 275, 24, 9, SKY); digits(DS.pad(Math.max(1, V("level")), 2, "0"), 259, 34, 20, WHITE); txt("クリア", 275, 68, 13, LIVE, "center", 70); g.save(); g.translate(275, 100 + Math.abs(Math.sin(t * 4)) * -5); pc(38, true, t, 1); g.restore(); btn("next", 236, 150, 78, 36, "つぎへ", { z: 14, on: 1 }); hot("next", 0, 0, 320, 240); credit(); }
  function sceneOut(t) { room(); if (last) board(last, t, {}); overlay("時間ぎれ", RED); panel(236, 8, 78, 122); var c = V("level"); para(c ? "合言葉は帳面に控えました．題名の画面から この面を また始められます" : "題名の画面から また始められます", 242, 24, 67, 8.6, WHITE, 13); btn("next", 236, 150, 78, 36, "題名へ", { z: 14, on: 1 }); hot("next", 0, 0, 320, 240); credit(); }
  function sceneWait(t) { room(); var m = map(); if (V("page") && m && m.some(function (v) { return v; })) { board(m, t, {}); panel(236, 8, 78, 122); txt("LEVEL", 275, 24, 9, SKY); digits(DS.pad(Math.min(50, V("level") + 1), 2, "0"), 259, 34, 20, WHITE); para("配線を 運びこんでいます", 243, 80, 66, 9.5, WHITE, 14); } else { g.save(); g.translate(160, 104); pc(70, false, t, 0); g.restore(); txt("準備しています", 160, 170, 13, WHITE); } credit(); }
  function sceneTitle(t) {
    room(); put(spr("ban", 320, 62, function () { g.fillStyle = BLUE; g.fillRect(0, 8, 320, 44); g.fillStyle = SKY; g.fillRect(0, 6, 320, 1.2); g.fillRect(0, 53, 320, 1.2); }), 0, 0);
    txt("LAN MASTER", 14, 25, 20, WHITE, "left", 170); txt("配線室", 15, 43, 11, SKY, "left", 170); [[212, 30], [254, 30], [296, 30]].forEach(function (p, i) { if (i) { g.beginPath(); g.moveTo(p[0] - 30, p[1] + 1); g.lineTo(p[0] - 10, p[1] + 1); line(INK, 5); line(LIVE, 2.6); } g.save(); g.translate(p[0], p[1]); pc(25, true, t, i * 2); g.restore(); });
    if (scene() === "code") { panel(40, 78, 240, 96); txt("合言葉を 上の画面で入れてください", 160, 100, 12, WHITE, "center", 220); txt("十字ボタンで選び，A で決める", 160, 121, 10, SKY, "center", 220); if (!seq) btn("cancel", 110, 138, 100, 24, "やめる", {}); return credit(); }
    txt("どこから 始めますか", 12, 66, 11, WHITE, "left", 170); txt(DS.ext ? "着いた面の合言葉は 自動で控えます" : "合言葉の自動入力は 自前アプリで使えます", 310, 66, 8, SKY, "right", 150);
    for (var i = 0; i < 50; i++) { var x = 12 + (i % 10) * 29.8, y = 76 + (i / 10 | 0) * 25, ok = i === 0 || !!book[i] && DS.ext; rr(x, y, 26, 21, 3.5); fill(ok ? "#e6f6f8" : "#0e4b55"); line(ok ? INK : "#237782", 1); txt(String(i + 1), x + 13, y + 11, 11, ok ? INK : "#3d8e98"); if (ok) { circ(x + 21.6, y + 4.6, 2); fill(LIVE); line(LIVED, .7); hot("l:" + i, x - 1, y - 2, 29, 25); } }
    btn("t:2", 12, 208, 92, 20, "効果音", { icon: function () { circ(0, 0, 4.5); fill(V("sfx") & 1 ? LIVE : "#8aa0a8"); line(INK, 1.2); } }); btn("t:3", 112, 208, 92, 20, "音楽", { icon: function () { circ(0, 0, 4.5); fill(V("bgm") & 1 ? LIVE : "#8aa0a8"); line(INK, 1.2); } });
    if (seq) { rr(60, 110, 200, 36, 8); fill("rgba(4,22,27,.94)"); line(AMB, 2); txt("合言葉を 入れています", 160, 129, 13, WHITE, "center", 180); } credit();
  }
  function sceneEnd(t) { room(); for (var i = 0; i < 15; i++) { var x = 40 + (i % 5) * 60, y = 40 + (i / 5 | 0) * 46; if (i % 5) { g.beginPath(); g.moveTo(x - 46, y + 1); g.lineTo(x - 14, y + 1); line(INK, 5); line(LIVE, 2.6); } g.save(); g.translate(x, y + Math.sin(t * 3 + i) * 2); pc(30, true, t, i); g.restore(); } rr(40, 172, 240, 46, 9); fill("rgba(4,22,27,.93)"); line(LIVE, 2); txt("50面 ぜんぶ つながった！", 160, 188, 16, LIVE, "center", 220); txt("世界じゅうのパソコンが ありがとう と言っています", 160, 206, 9, WHITE, "center", 220); credit(); }

  function draw(g_) { g = g_; hits = []; var t = now(), s = scene(); pump(); runSeq(); if (s === "play") scenePlay(t); else if (s === "menu") sceneMenu(t); else if (s === "clear") sceneClear(t); else if (s === "out") sceneOut(t); else if (s === "title" || s === "code") sceneTitle(t); else if (s === "end") sceneEnd(t); else sceneWait(t); }
  function update(v, first) {
    var s = scene(), t = now(), m = map(), i; if (first) { q = []; seq = null; prev = null; spin = {}; lvl = -1; }
    if (s === "play") {
      if (V("level") !== lvl) { lvl = V("level"); tmax = Math.max(1, V("time")); stray = {}; sent = {}; prev = null; var L = DS.load("lan.lock", null); lock = {}; if (L && L.l === lvl) L.k.forEach(function (k) { lock[k] = 1; }); lockMode = false; }
      tmax = Math.max(tmax, V("time")); if (lvl > 0 && lvl < 50 && !book[lvl] && V("code", []).length === 4 && V("code").every(function (c) { return c < 10; })) { book[lvl] = V("code").slice(); DS.save("lan.book", book); }
      if (m) { if (prev) for (i = 17; i < 239; i++) if (m[i] !== prev[i] && m[i]) { var k = 0, c = prev[i]; while (c !== m[i] && k < 4) { c = CW[c]; k++; } if (k === 4) continue; spin[i] = k === 1 ? -Math.PI / 2 : k === 3 ? Math.PI / 2 : -Math.PI; var cu = ((V("sy") - 31) >> 4) * 16 + ((V("sx") - 32) >> 4) + 17; if (!(t - sent[i] < .7) && (((V("sx") - 32 | V("sy") - 31) & 15) ? Math.abs((cu & 15) - (i & 15)) + Math.abs((cu >> 4) - (i >> 4)) > 1 : cu !== i)) { stray[i] = t; if (lock[i]) say("固定した部品が 勝手に回った！"); DS.buzz(30); } }
        prev = m; last = m; }
    }
    if (s !== lastScene) { if (s === "clear") { winT = t; DS.buzz(90); lock = {}; saveLock(); } if (s === "title") { lvl = -1; } if (lastScene === "menu" && s !== "play") prev = null; lastScene = s; }
    if (s !== "play" && s !== "menu") prev = null; pump(); runSeq();
  }
  function pos(e) { var c = document.getElementById("c"), r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 320, (e.clientY - r.top) / r.height * 240]; }
  function init() {
    dir = DS.load("lan.dir", 1); book = DS.load("lan.book", {}); if (!window.addEventListener || !window.PointerEvent) return; real = true;
    addEventListener("pointerdown", function (e) { var p = pos(e); down(p[0], p[1]); e.preventDefault(); }, { passive: false });
    if (DS.q.get("script") || DS.q.get("mock") || DS.q.get("data")) return; (function loop() { DS.redraw(); setTimeout(loop, 33); })();
  }
  function tap(id, x, y) { if (real && !DS.q.get("script") && !DS.q.get("data")) return; down(x, y); }
  DS.st = function () { return { s: scene(), B: B, q: q.length, lock: Object.keys(lock), book: book, best: net && net.best, terms: net && net.terms, stray: Object.keys(stray), dir: dir, lockMode: lockMode, note: note }; };
  DS.start({ w: 320, h: 240, init: init, update: update, draw: draw, tap: tap });
})();
