/* 星のカービィ２：ステージの全体図（扉のつながり・仲間・しずく・能力をくれる敵）・のうりょくの棚・虹のしずくの表．
 * 地図は手元の ROM から（assets/data.js．部屋ごとに，その部屋の絵で描く） */
(function () {
  "use strict";
  var D = window.KB, INK = "#5a2048", TABS = ["マップ", "のうりょく", "しずく"], CART = 0x4000000 - 0xA000, W1 = "#fff";
  var LN = ["グラスランド", "ビッグフォレスト", "リップルフィールド", "アイスバーグ", "レッドキャニオン", "クラウディパーク", "ダークキャッスル"], LC = ["#68b848", "#3c9868", "#3c98d8", "#78a8e0", "#e07040", "#e078b0", "#7858a8"];
  var AB = ["バーニング", "パラソル", "ストーン", "カッター", "ニードル", "スパーク", "アイス"], EN = ["fire", "paras", "stone", "cutter", "needle", "spark", "ice"], AN = ["", "リック", "カイン", "クー"];
  var tab = +(DS.q.get("tab") || 0), near = DS.q.get("near") === "1", look = -1, lookT = 0, sel = +(DS.q.get("sel") || -1), msg = "", msgT = 0, age = 0, last = null, cam = null, who = null, wb = false, topR = 0, topHold = 0, dead = 0, swal = 0;
  function say(s, t) { msg = s; msgT = t || 50; }
  function b64(s) { var q = atob(s), a = new Uint8Array(q.length); for (var i = 0; i < q.length; i++) a[i] = q.charCodeAt(i); return a; }
  function hex(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function mixc(a, b, t) { var p = hex(a), q = hex(b); return "#" + [0, 1, 2].map(function (i) { return ("0" + Math.round(p[i] + (q[i] - p[i]) * t).toString(16)).slice(-2); }).join(""); }
  function u32(h) { var c = hex(h); return (0xFF000000 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0; }
  // 遊んでいる途中（ポーズの間は $FF40 が変わるので，部屋だけ分かる）
  function known(V) { return V.hm > 0 && V.sw > 0 && V.room < 178 && V.ev !== 6; }
  function live(V) { return known(V) && V.lc === 0xE5; }
  // 部屋 → ステージ（広場は，となりのボスの部屋と 1 組）
  var OF = [], ST = D.S.map(function (q, i) { var s = { i: i, lv: q[0], no: q[1], rg: q[2].map(function (n) { OF[n] = i; return D.R[n]; }), rm: q[2] }; return s; }); D.R.forEach(function (r, i) { r.i = i; }); OF[168] = OF[170]; OF[109] = OF[108];
  var DROP = []; ST.forEach(function (s) { s.rg.forEach(function (r, k) { r.it.forEach(function (q) { if (q[2] === "D") DROP[s.lv] = { s: s, k: k }; }); }); });

  // ---- 地図 ----
  function pack(s) {
    if (s.ok) return s; s.ok = 1; var no = 0, U = [];
    s.rg.forEach(function (r, i) { r.D = r.dr.map(function (q) { var d = { x: q[0], y: q[1], k: q[2], to: q[3], sc: q[4], rg: i, t: q[3] ? s.rm.indexOf(q[3][0]) : -1 }; if (d.t >= 0) U.push(d); return d; }); });
    U.forEach(function (d) { if (d.n) return; d.n = ++no; U.some(function (e) { if (!e.n && d.t === e.rg && e.t === d.rg && Math.abs(e.x - d.to[1]) < 4 && Math.abs(e.y - d.to[2]) < 5) { e.n = d.n; d.pair = e.pair = 1; return true; } }); }); s.U = U; return s;
  }
  // しずくの部屋までの扉の番号（いちばん短い道．部屋の中を通れるかまでは見ていない）
  function route(p) { var s = pack(p.s), Q = [[0, []]], seen = { 0: 1 }; while (Q.length) { var q = Q.shift(); if (q[0] === p.k) return q[1]; s.U.forEach(function (d) { if (d.rg === q[0] && !seen[d.t]) { seen[d.t] = 1; Q.push([d.t, q[1].concat(d.n)]); } }); } return []; }
  function pic(s, r) {
    if (r.c) return r.c; var z = b64(r.m), m = new Uint8Array(r.w * r.h), n = 0, i, k; for (i = 0; i < z.length; i += 2) for (k = 0; k < z[i + 1]; k++) m[n++] = z[i];
    var T = D.T[r.s]; if (!T.g) { T.g = b64(T[0]); T.q = b64(T[1]); } var w = LC[s.lv], pal = VR.shade(0xE4, [mixc(w, "#ffffff", .88), mixc(w, "#ffffff", .5), mixc(w, "#402050", .3), mixc(w, "#200830", .82)].map(u32)), p = VR.pic(r.w * 16, r.h * 16);
    for (var y = 0; y < r.h; y++) for (var x = 0; x < r.w; x++) { var b = m[y * r.w + x] * 4; if (b >= T.q.length) continue; for (k = 0; k < 4; k++) VR.gb(p, T.g, T.q[b + k] * 16, pal, x * 16 + (k & 1) * 8, y * 16 + (k >> 1) * 8); } return (r.c = p.done());
  }
  var BW = 304, BH = 147, G = 6;
  function sheet(s) {
    if (s.S) return s.S;
    function lay(q, W) { var x = 0, y = 0, rh = 0, out = [], cut = 0; s.rg.forEach(function (r, i) { var a = 0; while (a < r.w) { var room = Math.floor((W - x) / q + .01), left = r.w - a; if (room < Math.min(left, 14)) { x = 0; y += rh * q + G; rh = 0; continue; } var n = Math.min(room, left); if (n < left) cut++; out.push({ r: r, i: i, a: a, n: n, x: x, y: y }); rh = Math.max(rh, r.h); x += n * q + G; a += n; } }); return { s: q, P: out, h: y + rh * q, cut: cut }; }
    // 部屋が切れない並べ方を，あまり小さくならなければ選ぶ
    var b = null, w = null, q; for (q = 9; q >= 3; q -= .05) { var L = lay(q, BW); if (L.h > BH) continue; if (!b) b = L; if (!L.cut) { w = L; break; } } if (w && w.s > b.s * .62) b = w; if (!b) b = lay(3.4, BW - 24);
    var k = DK.mk(BW * 3, Math.ceil(b.h + 4) * 3), g = k.getContext("2d"); g.scale(3, 3); g.imageSmoothingEnabled = true; b.P.forEach(function (e) { g.fillStyle = "#5a2048"; DK.rr(g, e.x - 1.3, e.y - 1.3, e.n * b.s + 2.6, e.r.h * b.s + 2.6, 2.4); g.fill(); g.drawImage(pic(s, e.r), e.a * 16, 0, e.n * 16, e.r.h * 16, e.x, e.y, e.n * b.s, e.r.h * b.s); }); b.c = k; return (s.S = b);
  }
  function wpos(V) { return [(V.xh << 8 | V.xl) / 16, (V.yh << 8 | V.yl) / 16]; }

  function update(V) {
    age++; var on = known(V), s = on ? OF[V.room] : -1; if (s === undefined) s = -1; if (on && s >= 0) { if (!last || last.s !== s) { look = s; lookT = 0; topHold = 0; who = null; } else if (lookT <= 0) look = s; if (!last || last.room !== V.room) { topHold = 0; who = null; cam = null; } } if (lookT > 0) lookT--; if (look < 0) look = 1;
    if (live(V) && tab === 0 && near && age % 2 === 0) people();
    if (swal > 0 && --swal === 0) { if (V.ab < 7) say(AB[V.ab] + "に なった！"); }
    last = { s: s, room: V.room };
  }
  function people() {
    if (wb) return; wb = true; VR.many([[0xFE00, 160], [VR.VRAM, 0x1000], [0xFF48, 2], [0xDB51, 4]], function (a) {
      wb = false; if (!a || !live(DS.V)) return; var p = VR.pic(160, 128), o = a[0], T = ["#fff4f8", "#f8a0c0", "#a04880", "#280c28"].map(u32), pal = [VR.shade(a[2][0], T), VR.shade(a[2][1], T)]; for (var i = 39; i >= 0; i--) { var y = o[i * 4] - 16, x = o[i * 4 + 1] - 8, f = o[i * 4 + 3], t = o[i * 4 + 2] & 254; if (y <= -16 || y >= 128 || x <= -8 || x >= 160) continue; for (var k = 0; k < 2; k++) VR.gb(p, a[1], (t + (f & 64 ? 1 - k : k)) * 16, pal[f >> 4 & 1], x, y + k * 8, f & 32, f & 64, true); } who = { c: p.done(), x: a[3][1] << 8 | a[3][0], y: a[3][3] << 8 | a[3][2], t: age };
    });
  }

  // ---- 部品 ----
  function backdrop() {
    DK.put("bg", 0, 0, 320, 240, function (g, w, h) {
      g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#ffb8d8", "#ffd8e8", "#fff0d8"]); g.fillRect(0, 0, w, h); var r = DK.rnd(11), i;
      function cloud(x, y, s) { g.fillStyle = "#ffffffb0"; g.beginPath(); [[0, 0, 12], [13, -5, 14], [28, 0, 11], [14, 4, 13]].forEach(function (q) { g.moveTo(x + (q[0] + q[2]) * s, y + q[1] * s); g.arc(x + q[0] * s, y + q[1] * s, q[2] * s, 0, 6.3); }); g.fill(); }
      cloud(20, 60, 1.2); cloud(210, 40, 1.5); cloud(120, 140, 1.3); cloud(250, 170, 1.2); cloud(10, 190, 1.1);
      for (i = 0; i < 16; i++) { g.save(); g.translate(r() * w, r() * h); g.rotate(r() * 2); g.fillStyle = i % 2 ? "#ffe87090" : "#ffffffa0"; g.beginPath(); for (var k = 0; k < 10; k++) { var q = k * Math.PI / 5, z = k % 2 ? 2.6 : 6; g.lineTo(Math.sin(q) * z, -Math.cos(q) * z); } g.closePath(); g.fill(); g.restore(); }
    });
  }
  function card(x, y, w, h, o) { DK.card(x, y, w, h, Object.assign({ c: "#ffffff", c2: "#fff0f6", line: "#f080b0", lw: 1.4, r: 8, key: "p" }, o)); }
  function btn(id, x, y, w, h, s, on) { DK.btn(id, x, y, w, h, s, on, { c: "#f888b8", c2: "#e05898", on: "#ffe860", on2: "#f8c020", ink: "#fff", inkOn: INK, line: "#fff", z: 10 }); }
  var DC = ["#e83048", "#2878e0", "#20a058", "#c048c0", "#e08010", "#18a0b0", "#8858e0", "#b06820", "#d04880", "#607020"];
  function mark(n, x, y, r) { var g = DS.g; g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, r + 1.2, 0, 6.3); g.fill(); g.fillStyle = DC[(n - 1) % 10]; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); DK.fitx(String(n), x, y - r * .82, r * 1.5, "#fff", "center", r * 1.9, true); }
  function badge(x, y, r, c) { var g = DS.g; g.fillStyle = INK; g.beginPath(); g.arc(x, y, r + 1, 0, 6.3); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); }
  function goal(x, y, s) { DK.star(x, y, 8.6 * s, INK, 0); DK.star(x, y, 6.6 * s, "#ffe040", 0); }
  function me(x, y, r) { var g = DS.g, q = r + DK.pulse(14) * 2; g.strokeStyle = "#fff"; g.lineWidth = 3.4; g.beginPath(); g.arc(x, y, q, 0, 6.3); g.stroke(); g.strokeStyle = "#e01860"; g.lineWidth = 1.8; g.beginPath(); g.arc(x, y, q, 0, 6.3); g.stroke(); }
  function icon(k, x, y, s) {      // s＝おおよその大きさ（1 で直径 14）
    if (typeof k === "number") { DK.artc("a" + k, x, y, .8 * s); return; }
    if (k === "s") { DK.star(x, y, 3.6 * s, "#fff"); DK.star(x, y, 2.7 * s, "#f0b818"); return; }
    if (k === "r" || k === "k" || k === "c") { var a = "an" + { r: 1, k: 2, c: 3 }[k], z = DK.size(a); badge(x, y, 9 * s, "#fff4c0"); DK.artc(a, x, y, 15 * s / z[1]); return; }
    if (k === "?") { badge(x, y, 9 * s, "#fff4c0"); DK.artc("bag", x, y, .62 * s); return; }
    if (k === "D") { badge(x, y, 9 * s, "#e0f8ff"); DK.artc("drop", x, y, .9 * s); return; }
    DK.artc({ u: "up", t: "tomato", e: "drink" }[k], x, y, .85 * s);
  }
  function stName(s) { return s.no ? "レベル" + (s.lv + 1) + "　ステージ" + s.no : "レベル" + (s.lv + 1) + "　ひろば"; }
  function hearts(x, y, n, m, s) { var g = DS.g; for (var i = 0; i < m; i++) { g.fillStyle = INK; DK.rr(g, x + i * 9.5 * s, y, 8.6 * s, 10 * s, 2.4); g.fill(); g.fillStyle = "#f8d8e4"; DK.rr(g, x + i * 9.5 * s + 1.2, y + 1.2, 8.6 * s - 2.4, 10 * s - 2.4, 1.6); g.fill(); var f = Math.max(0, Math.min(1, (n - i * 2) / 2)); if (f > 0) { g.fillStyle = "#f04888"; g.fillRect(x + i * 9.5 * s + 1.4, y + 1.4, (8.6 * s - 2.8) * f, 10 * s - 2.8); } } }
  function head(V) {
    DK.card(4, 3, 312, 22, { c: "#ff9cc8", c2: "#f468a4", line: "#fff", lw: 1.6, r: 10, key: "h" }); if (!known(V)) { DK.star(17, 14, 7, "#ffe860"); DK.fitx("星のカービィ２", 28, 7.5, 13, "#fff", "left", 130, true); DK.fitx("ゲームが はじまると うごきます", 310, 9, 10, "#fff", "right", 150, true); return; }
    DK.tag("LV" + (V.lv + 1), 10, 6.5, { bg: LC[V.lv] || LC[0], c: "#fff", z: 10, w: 34 }); hearts(50, 9, V.an ? V.ah * 2 : V.hp, 6, 1); DK.fitx("のこり " + ((V.lives >> 4) * 10 + (V.lives & 15)), 116, 8.5, 11, "#fff", "left", 50, true);
    for (var i = 0; i < 7; i++) DK.star(172 + i * 8.6, 14, 4.2, i < V.star ? "#ffe860" : "#d04888"); if (V.an > 0 && V.an < 4) { badge(244, 14, 9, "#fff4c0"); DK.artc("an" + V.an, 244, 14, 15 / DK.size("an" + V.an)[1]); } var a = V.ab < 7 ? V.ab : -1; DK.artc("a" + a, 270, 14, 1); 
    var n = 0; for (i = 0; i < 7; i++) n += V.drop >> i & 1; DK.artc("drop", 291, 14, .9); DK.fitx("×" + n, 311, 8.5, 11, "#fff", "right", 13, true);
  }
  function note(y) { if (msgT <= 0) return false; DK.rr(DS.g, 20, y, 280, 18, 9); DS.g.fillStyle = "#5a2048e8"; DS.g.fill(); DK.fitx(msg, 160, y + 3, 11.5, "#ffe860", "center", 268, true); return true; }

  // ---- 1．マップ ----
  function drawMap(V) {
    backdrop(); head(V); var g = DS.g, s = pack(ST[look < 0 ? 1 : look]), ri = known(V) ? s.rm.indexOf(V.room) : -1, X = 8, Y = 47, p = ri >= 0 ? wpos(V) : null, nr = near && ri >= 0 && (live(V) || who);
    btn("st:-1", 7, 28, 18, 15, "◀"); btn("st:1", 295, 28, 18, 15, "▶"); card(28, 28, 128, 15, { key: "n", r: 7, c: LC[s.lv], c2: mixc(LC[s.lv], "#000000", .15), line: "#fff" }); DK.fitx(stName(s), 92, 30.5, 10.5, "#fff", "center", 120, true); btn("near:0", 160, 28, 64, 15, "ぜんたい", !nr); btn("near:1", 227, 28, 64, 15, "ちかく", nr); DK.card(X - 3, Y - 2, 310, 151, { c: mixc(LC[s.lv], "#ffffff", .62), c2: mixc(LC[s.lv], "#ffffff", .4), line: "#fff", r: 6, key: "m" + s.lv });
    if (nr) {
      var r = s.rg[ri], k = 32 / 3, vw = BW / k, vh = BH / k, ox = Math.max(r.x, Math.min(r.x + r.w - vw, p[0] - vw / 2)), oy = Math.max(r.y, Math.min(r.y + r.h - vh, p[1] - vh / 2)); if (r.w < vw) ox = r.x + (r.w - vw) / 2; if (r.h < vh) oy = r.y + (r.h - vh) / 2; if (!cam || cam[2] !== ri || Math.abs(cam[0] - ox) > 30) cam = [ox, oy, ri]; cam[0] += (ox - cam[0]) * .4; cam[1] += (oy - cam[1]) * .4; ox = Math.round(cam[0] * 32) / 32; oy = Math.round(cam[1] * 32) / 32; var P = function (i, x, y) { return i === ri ? [X + (x - ox) * k, Y + (y - oy) * k] : null; };
      g.save(); g.beginPath(); g.rect(X, Y, BW, BH); g.clip(); g.imageSmoothingEnabled = false; var q = P(ri, r.x, r.y); g.drawImage(pic(s, r), q[0], q[1], r.w * k, r.h * k); marks(s, P, 1.05, V, true); if (who && age - who.t < 6) g.drawImage(who.c, X + (who.x / 16 - ox) * k, Y + (who.y / 16 - oy) * k, 160 * 2 / 3, 128 * 2 / 3); q = P(ri, p[0], p[1]); me(q[0], q[1], 10); g.restore();
    } else {
      var S = sheet(s), H = Math.min(BH, S.h), mx = Math.max(0, S.h - BH), at = function (i, x, y) { var r = s.rg[i]; x = Math.max(r.x + .1, Math.min(r.x + r.w - .1, x)); y = Math.max(r.y + .2, Math.min(r.y + r.h - .2, y)); for (var n = 0; n < S.P.length; n++) { var e = S.P[n]; if (e.i === i && x - r.x >= e.a - .01 && x - r.x < e.a + e.n) return [X + e.x + (x - r.x - e.a) * S.s, Y + (BH - H) / 2 + e.y - topR + (y - r.y) * S.s]; } return null; };
      if (mx && !topHold && ri >= 0) { topR = 0; var h0 = at(ri, p[0], p[1]); if (h0) topR = Math.max(0, Math.min(mx, h0[1] - Y - BH / 2)); } topR = Math.max(0, Math.min(mx, topR)); if (topHold > 0) topHold--;
      g.save(); g.beginPath(); g.rect(X - 2, Y - 1, BW + 4, BH + 2); g.clip(); g.imageSmoothingEnabled = true; g.drawImage(S.c, X, Y + (BH - H) / 2 - topR, BW, S.c.height / 3); marks(s, at, Math.max(.6, Math.min(.95, S.s / 6)), V, false); if (ri >= 0) { var m = at(ri, p[0], p[1]); if (m) me(m[0], m[1], 6.5); } g.restore(); if (mx) { btn("top:-1", 292, Y + 2, 19, 18, "▲"); btn("top:1", 292, Y + 126, 19, 18, "▼"); }
    }
    if (note(195)) return; card(5, 197, 310, 16, { key: "f", r: 7 });
    if (known(V) && lookT <= 0 && OF[V.room] === undefined) { DK.fitx("いまの 部屋は この地図に のっていません", 160, 200, 10.5, INK, "center", 290, true); return; }      // 最後のボスの部屋（168）など
    if (!s.no) { var cl = 0; for (var e = 0; e < 7; e++) if (V["c" + s.lv] >> e & 1) cl++; mark(1, 16, 205, 5); DK.fitx("ステージの 番号", 25, 200, 10, INK, "left", 80, true); DK.fitx("クリア " + cl + " / " + ST.filter(function (q) { return q.lv === s.lv && q.no; }).length, 122, 200, 10, INK, "left", 70, true); DK.fitx(LN[s.lv], 306, 200, 10.5, mixc(LC[s.lv], "#000000", .35), "right", 110, true); return; }
    var x = 11, L = {}, KS = { r: "リック", k: "カイン", c: "クー", "?": "なかまの袋", t: "マキシムトマト", u: "1UP", e: "ドリンク" }; s.rg.forEach(function (r) { r.it.forEach(function (q) { L[q[2]] = 1; }); }); goal(x + 5, 205, .72); DK.fitx("ゴール", x + 13, 200, 10, INK, "left", 30, true); x += 48;
    if (L.D) { icon("D", x + 6, 205, .72); DK.fitx(V.drop >> s.lv & 1 ? "しずく もう あるよ" : "虹のしずく！", x + 16, 200, 10, "#0870a0", "left", 84, true); x += 104; } ["r", "k", "c", "?", "t", "u", "e"].forEach(function (k) { if (!L[k] || x > 268) return; icon(k, x + 6, 205, .72); var w = DK.fitw(KS[k], 10) + 22; DK.fitx(KS[k], x + 16, 200, 10, INK, "left", Math.min(64, 306 - x - 16), true); x += Math.min(84, w); });
  }
  function marks(s, at, z, V, big) {
    var g = DS.g; s.rg.forEach(function (r, i) {
      r.it.forEach(function (q) { var a = at(i, q[0] / 16, q[1] / 16); if (!a) return; var k = q[2]; if (k === "D" && (V.drop >> s.lv & 1)) g.globalAlpha = .4; if (k === "D" && !(V.drop >> s.lv & 1)) { g.fillStyle = "rgba(120,230,255," + (.25 + .3 * DK.pulse(24)) + ")"; g.beginPath(); g.arc(a[0], a[1], 15 * z, 0, 6.3); g.fill(); } icon(k, a[0], a[1], z * (k === "s" ? (big ? 1.2 : .8) : typeof k === "number" ? .85 : 1)); g.globalAlpha = 1; });
      r.D.forEach(function (d) { var a = at(i, d.x + .5, d.y); if (!a) return; if (d.k === 1) goal(a[0], a[1], z * 1.05); else if (!s.no) { if (d.sc === 0x49) { DK.star(a[0], a[1], 8 * z, INK); DK.fitx("B", a[0], a[1] - 5 * z, 9 * z, "#fff", "center", 12, true); } else if (d.sc) { mark(d.sc - 0x3F, a[0], a[1], 6 * z); if (V["c" + s.lv] >> (d.sc - 0x40) & 1) DK.star(a[0] + 7 * z, a[1] - 7 * z, 5 * z, "#ffd820"); } } else if (d.n) mark(d.n, a[0], a[1], 5.6 * z); });
    });
    s.U.forEach(function (d) { if (d.pair || !s.no) return; var a = at(d.t, d.to[1] + .5, d.to[2] - .5); if (!a) return; g.globalAlpha = .85; mark(d.n, a[0], a[1], 3.8 * z); g.globalAlpha = 1; });
  }

  // ---- 2．のうりょく ----
  function full(V) { return V.st === 1 || V.st === 9 || V.st === 10 || V.st === 11; }
  function can(V) { return !live(V) ? "ステージの 中で つかえます" : !full(V) ? "てきを ほおばって から さわってね" : ""; }
  function drawAb(V) {
    backdrop(); head(V); var g = DS.g, i, s = pack(ST[look < 0 ? 1 : look]), C = [0, 0, 0, 0, 0, 0, 0], ok = !can(V); s.rg.forEach(function (r) { r.it.forEach(function (q) { if (typeof q[2] === "number") C[q[2]]++; }); });
    for (i = 0; i < 7; i++) {
      var x = 6 + (i < 4 ? i * 78 : 39 + (i - 4) * 78), y = i < 4 ? 29 : 98, cu = known(V) && V.ab === i; card(x, y, 74, 66, { key: "a" + cu + ok, c: cu ? "#fff4a0" : "#ffffff", c2: cu ? "#ffd848" : ok ? "#ffe8f2" : "#f0e4ec", line: ok ? "#f03878" : "#f0a0c0", lw: ok ? 1.8 + DK.pulse(16) : 1.3 }); DK.artc("a" + i, x + 20, y + 22, 2); var z = DK.size(EN[i]); DK.artc(EN[i], x + 54, y + 21, Math.min(1.7, 32 / z[1])); DK.fitx(AB[i], x + 37, y + 40, 11, INK, "center", 68, true); DK.fitx(C[i] ? "このステージに " + C[i] : "ここには いない", x + 37, y + 53, 8.5, C[i] ? "#d02868" : "#b898a8", "center", 68, true); DS.hit("ab:" + i, x, y, 74, 66);
    }
    card(6, 168, 212, 43, { key: "i" }); if (ok && !swal) DK.fitx("いまだ！ 能力を えらんでね", 112, 182, 13 - DK.pulse(16), "#d02868", "center", 200, true); else if (msgT > 0) DK.fitx(msg, 112, 182, 12.5, "#d02868", "center", 200, true); else { DK.fitx("どんな敵でも ほおばって いる間に", 112, 173, 11, INK, "center", 200, true); DK.fitx("さわると，その 能力に なれます", 112, 189, 11, INK, "center", 200, true); }
    card(222, 168, 92, 43, { key: "g" }); hearts(239, 172, known(V) ? V.hp : 0, 6, 1); btn("hp", 228, 186, 80, 21, "げんき まんたん", live(V) && (V.hp < 12 || V.an && V.ah < 6));
  }

  // ---- 3．しずく ----
  function drawDrop(V) {
    backdrop(); head(V); var g = DS.g, n = 0; for (var i = 0; i < 7; i++) {
      var h = V.drop >> i & 1, x = 6 + (i < 4 ? i * 78 : 39 + (i - 4) * 78), y = i < 4 ? 29 : 98; if (h) n++; card(x, y, 74, 66, { key: "d" + i + h + (sel === i), c: h ? "#ffffff" : "#f6eaf2", c2: h ? mixc(LC[i], "#ffffff", .6) : "#e4d0de", line: sel === i ? "#f03878" : LC[i], lw: sel === i ? 2.4 : 1.5 }); if (h) { g.fillStyle = DK.rad(g, x + 37, y + 26, 2, 26, ["#ffffff", "#ffffff00"]); g.fillRect(x + 8, y + 4, 58, 44); } DK.artc("drop", x + 40, y + 23, 1.8, h ? null : { sil: "#c0a0b8" }); if (h && (DS.tick + i * 11) % 60 < 10) DK.glint(x + 50, y + 13, 5, "#fff"); DK.tag("LV" + (i + 1), x + 4, y + 4, { bg: LC[i], c: "#fff", z: 8, w: 24 }); DK.fitx(LN[i], x + 37, y + 40, 9.5, INK, "center", 68, true);
      var L = ST.filter(function (q) { return q.lv === i && q.no; }); L.forEach(function (q, k) { var cx = x + 37 + (k - (L.length - 1) / 2) * 9.6, c = V["c" + i] >> (q.no - 1) & 1; badge(cx, y + 57, 3.3, c ? "#ffd820" : "#fff"); DK.fitx(String(q.no), cx, y + 53.6, 6.5, INK, "center", 7, true); }); DS.hit("dr:" + i, x, y, 74, 66);
    }
    card(6, 168, 308, 43, { key: "i" }); if (note(180)) return; if (sel < 0) { DK.fitx("虹のしずく " + n + " / 7　さわると 場所が 分かります", 160, 175, 12.5, INK, "center", 292, true); DK.fitx("●は クリアした ステージ", 160, 194, 10, "#b87898", "center", 292); return; }
    var p = DROP[sel], R = route(p); icon("D", 24, 189, 1.2); DK.fitx("レベル" + (sel + 1) + "　ステージ" + p.s.no, 42, 172, 12, INK, "left", 150, true); DK.fitx("扉", 42, 190, 11, INK, "left", 14, true); var w = R.length > 5 ? 15.5 : 20, e = 57 + R.length * w; R.forEach(function (q, k) { mark(q, 64 + k * w, 196, 5.4); if (k < R.length - 1 && w > 16) DK.fitx("›", 74 + k * w, 189, 11, INK, "center", 8, true); }); DK.fitx("の 先の 部屋", e, 190, 11, INK, "left", Math.max(30, 210 - e), true); btn("map:" + p.s.i, 214, 175, 92, 29, "地図を 見る", true);
  }

  DS.dbg = function () { var V = DS.V, s = ST[look < 0 ? 1 : look]; return { live: live(V), known: known(V), room: V.room, look: look, st: V.st, ab: V.ab, an: V.an, hp: V.hp, drop: V.drop, msg: msg, s: s.S && s.S.s, route: DROP.map(route) }; };
  DS.start({
    assets: { art: "assets/art.png" }, font: { rows: [], daku: "none" },
    init: function (V) { ["lc", "ev", "room", "sw", "xl", "xh", "yl", "yh", "hp", "st", "mo", "mn", "ab", "an", "ah", "lives", "lv", "sg", "drop", "s0", "s1", "s2", "star", "hm", "dd", "c0", "c1", "c2", "c3", "c4", "c5", "c6"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); if (DS.q.get("look")) { look = +DS.q.get("look"); lookT = 9999; } if (look < 0) look = 1; },
    update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; [drawMap, drawAb, drawDrop][tab](V); DK.tabs(TABS, tab, { bg: "#f468a4", on: "#ffffff", on2: "#ffe8f2", off: "#e05090", off2: "#c03878", inkOn: "#d02868", inkOff: "#fff", line: "#fff8", z: 12.5 }); },
    tap: function (id) {
      var V = DS.V; if (!id) return; var q = id.split(":"), k = +q[1], w;
      if (q[0] === "tab") tab = k; else if (q[0] === "near") { if (k && !live(V)) return say("ステージの 中で 見られます"); if (k) { look = OF[V.room]; lookT = 0; } near = !!k; cam = null; } else if (q[0] === "st") { look = (look + k + ST.length) % ST.length; lookT = 200; near = false; topR = 0; } else if (q[0] === "map") { look = k; lookT = 260; tab = 0; near = false; topR = 0; topHold = 0; } else if (q[0] === "top") { topR += k * 40; topHold = 120; } else if (q[0] === "dr") sel = sel === k ? -1 : k;
      else if (q[0] === "ab") { if ((w = can(V))) return say(w); DS.write(CART + 0xA058, k); DS.press("down", 8); swal = 12; say("ごっくん！"); DS.buzz(25); }
      else if (q[0] === "hp") { if (!live(V)) return say("ステージの 中で つかえます"); if (V.hp < 1) return say("いまは できません"); var L = []; if (V.hp < 12) L.push([CART + 0xA04C, 12], [0xDEE2, 12]); if (V.an && V.ah < 6) L.push([CART + 0xA072, 6], [0xDEE4, 6]); if (!L.length) return say("もう まんたん だよ"); L.push([0xDEDD, V.dd | 2]); DS.writes(L); say("げんき いっぱい！"); DS.buzz(25); }
    }
  });
})();
