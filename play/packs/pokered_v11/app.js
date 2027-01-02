/* ポケットモンスター（初代・金銀クリスタル共通）の下画面．決まりごと（番地・計算）は gen.js，表と絵は assets/（build.py が ROM から作る）．
 *  ちず … いまの場所の地図．落ちている物，隠れた物，まだ戦っていないトレーナー，建物の印．カントー全体の図も
 *  たたかい … 戦いの間は「ちず」の所に出る．わざごとの効き目とダメージの目安，相手の弱点，ボールごとの捕まえやすさ，手持ちの中で有利なポケモン
 *  でる … いまの場所に出るポケモンと出やすさ．むしよけ（スプレーを切らさない）
 *  てもち … 6 匹の様子．さわると，能力・わざ・次に覚えるわざ・進化．並べかえ
 *  ずかん … 絵の一覧．さわると，どこに出るか */
(function () {
  "use strict";
  var G = GEN, P = G.data, OK = P.mons.length > 0, SKIN = { red: ["#d83838", "#8c1420", "#ffd8d0"], green: ["#3c9c50", "#14542c", "#d8f4d8"], blue: ["#3868d0", "#183078", "#d8e4ff"], yellow: ["#e8b010", "#8c5c00", "#fff0c0"], gold: ["#c89828", "#6c4808", "#fff0c8"], silver: ["#8894a8", "#404858", "#e8eef8"], crystal: ["#48a8c8", "#1c5070", "#dcf6ff"] }[P.ver] || ["#d83838", "#8c1420", "#ffd8d0"];
  var INK = "#283038", DIM = "#788088", PAPER = "#f8f8f0", FONT = ["アイウエオカキクケコサシスセソタ", "チツテトナニヌネノハヒフホマミム", "メモヤユヨラルレロワヲンッャュョ", "ィあいうえおかきくけこさしすせそ", "たちつてとなにぬねのはひふヘほま", "みむめもやゆよらリるれろわをんっ", "ゃゅょー゜゛？！。ァゥェ▷▶▼♂", "円×．／ォ♀0123456789"];
  var TABS = ["ちず", "でる", "てもち", "ずかん"], tab = +(DS.q.get("tab") || 0), back = -1, age = 0, S = null, last = null, busy = false, msg = "", msgT = 0, view = DS.q.get("view") || "near", water = 0, sel = -1, pick = +(DS.q.get("mon") || 0), pend = null, foeKey = "", page = 0, tmSel = -1, plc = 0;
  var save = Object.assign({ hid: true, repel: false, back: 0 }, DS.load("poke_ds", {}));
  function persist() { DS.save("poke_ds", save); }
  function say(s, t) { msg = s; msgT = t || 45; }
  function live(V) { return !!(S && S.party.length && P.maps[V.map]); }

  // ---- 部品 ----
  function gt(s, x, y, k, c, al, max) {      // ゲームの字（y は字の上端．濁点はその上に出る）
    s = String(DS.tr(s)); var g = DS.g, w = DS.textW(s); k = k || 1; if (max && w * k > max) k = max / w; if (DS.lang !== "ja" && !/^[0-9×．？！]*$/.test(s)) { DK.fitx(s, x, y - 1, 9.5 * (k || 1), c, al, max || 200, true); return; }
    g.save(); g.translate(al === "right" ? x - w * k : al === "center" ? x - w * k / 2 : x, y); g.scale(k, k); DS.text(s, 0, 0, c || INK); g.restore();
  }
  function mon(dex, x, y, s, mode) {      // 絵（56×56．60 ドットおきに並ぶ）．mode：1＝影だけ 2＝うすい
    var im = DS.img.mons, g = DS.g; if (!im || !im.width || !dex) return; if (mode === 1) { im = dark(); }
    g.save(); g.imageSmoothingEnabled = s < 1; if (mode === 2) g.globalAlpha = 0.45; g.drawImage(im, (dex - 1) % 16 * 60 + 2, ((dex - 1) / 16 | 0) * 60 + 2, 56, 56, x, y, 56 * s, 56 * s); g.restore();
  }
  var dk = null; function dark() { if (dk) return dk; var i = DS.img.mons, c = DK.mk(i.width, i.height), g = c.getContext("2d"); g.drawImage(i, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = "#98a0a8"; g.fillRect(0, 0, c.width, c.height); return (dk = c); }
  function ball(x, y, r, c) { var g = DS.g; g.fillStyle = "#202020"; g.beginPath(); g.arc(x, y, r + 0.9, 0, 6.3); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); g.fillStyle = c || "#e83030"; g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.fill(); g.fillStyle = "#202020"; g.fillRect(x - r, y - r * 0.12, r * 2, r * 0.24); g.beginPath(); g.arc(x, y, r * 0.36, 0, 6.3); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, r * 0.2, 0, 6.3); g.fill(); }
  function chip(t, x, y, w, h) { var g = DS.g; DK.rr(g, x, y, w, h || 11, 3); g.fillStyle = G.TCOL[t] || "#888"; g.fill(); DK.fitx(G.TYPE[t] || "？", x + w / 2, y + (h || 11) / 2 - 4.6, 8.5, "#fff", "center", w - 3, true); }
  function berry(x, y, r, n) { var g = DS.g, c = { 83: "#b08840", 74: "#e060a0", 78: "#e8d020", 79: "#6890d8", 80: "#e06838", 84: "#78c890", 173: "#e04848", 174: "#f0c020", 85: "#e03030", 89: "#3868d8", 92: "#f0d020", 93: "#48b048", 97: "#f0f0f0", 99: "#383838", 101: "#f080b0" }[n] || "#c87830"; g.fillStyle = "#202020"; g.beginPath(); g.arc(x, y + r * 0.15, r + 0.9, 0, 6.3); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y + r * 0.15, r, 0, 6.3); g.fill(); g.fillStyle = "#fff9"; g.beginPath(); g.arc(x - r * 0.35, y - r * 0.2, r * 0.28, 0, 6.3); g.fill(); g.fillStyle = "#40a048"; g.strokeStyle = "#202020"; g.lineWidth = 0.6; g.beginPath(); g.ellipse(x + r * 0.4, y - r * 0.95, r * 0.6, r * 0.3, -0.5, 0, 6.3); g.fill(); g.stroke(); }
  function card(x, y, w, h, o) { DK.card(x, y, w, h, Object.assign({ c: PAPER, c2: "#e4e8e0", line: "#283038", r: 6 }, o || {})); }
  function egg(x, y, s) { var g = DS.g; g.fillStyle = "#fffbe8"; g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, 13 * s, 17 * s, 0, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = "#58b060"; [[-5, -6, 3], [5, 0, 3.6], [-4, 7, 3]].forEach(function (q) { g.beginPath(); g.arc(x + q[0] * s, y + q[1] * s, q[2] * s, 0, 6.3); g.fill(); }); }
  function hpbar(x, y, w, hp, max) { var g = DS.g, r = max ? hp / max : 0; DK.rr(g, x, y, w, 5, 2.5); g.fillStyle = INK; g.fill(); DK.rr(g, x + 1, y + 1, Math.max(0.01, (w - 2) * r), 3, 1.5); g.fillStyle = r > 0.5 ? "#38c048" : r > 0.2 ? "#f0b020" : "#e83838"; if (hp > 0) g.fill(); }
  function btn(id, x, y, w, h, s, on, z) { DK.btn(id, x, y, w, h, s, on, { c: SKIN[1], c2: SKIN[1], on: "#fff8d0", on2: "#f8d868", ink: "#fff", inkOn: INK, z: z || 9.5, line: "#fff8" }); }
  function shell() {      // 図鑑の機械ふうの地
    DK.put("shell", 0, 0, 320, 240, function (g, w, h) {
      g.fillStyle = DK.grad(g, 0, 0, 0, h, [SKIN[0], SKIN[1]]); g.fillRect(0, 0, w, h); g.fillStyle = "rgba(255,255,255,.14)"; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, 20); g.lineTo(120, 20); g.lineTo(104, 25); g.lineTo(0, 25); g.fill();
      DK.rr(g, 3, 26, 314, 187, 7); g.fillStyle = "#20282c"; g.fill(); DK.rr(g, 5, 28, 310, 183, 5); g.fillStyle = DK.grad(g, 0, 28, 0, 211, ["#e8f0e0", SKIN[2]]); g.fill(); g.globalAlpha = 0.05; g.fillStyle = "#000"; for (var y = 28; y < 211; y += 2) g.fillRect(5, y, 310, 0.6);
    });
    var g = DS.g; [["#a8e8ff", "#2888d0", 13, 12, 7], ["#ffb0a0", "#e83020", 27, 7, 2.4], ["#fff0a0", "#e8b000", 34, 7, 2.4], ["#b8ffb0", "#28a038", 41, 7, 2.4]].forEach(function (q, i) { var on = i ? (DS.tick / 10 | 0) % 6 === i : true; g.fillStyle = "#fff"; g.beginPath(); g.arc(q[2], q[3], q[4] + 1.1, 0, 6.3); g.fill(); g.fillStyle = DK.rad(g, q[2] - q[4] * 0.3, q[3] - q[4] * 0.3, 0.2, q[4] * 1.3, on ? ["#fff", q[0], q[1]] : [q[1], q[1]]); g.beginPath(); g.arc(q[2], q[3], q[4], 0, 6.3); g.fill(); });
  }
  function head(V, s) {
    shell(); if (!live(V)) return; DK.fitx(s, 50, 4, 14, "#fff", "left", 128, true);
    ball(192, 12, 5); DK.fitx(S.own + "/" + G.n, 201, 6.5, 10.5, "#fff", "left", 44, true); for (var i = 0; i < (G.NB || 8); i++) { var g = DS.g, on = i < G.badges(V); g.fillStyle = on ? "#ffe060" : "rgba(0,0,0,.28)"; g.save(); g.translate(252 + i % 8 * 8, G.NB > 8 ? 8 + (i >> 3) * 8 : 12); g.rotate(0.785); g.fillRect(-2.4, -2.4, 4.8, 4.8); g.restore(); }
  }

  // ---- 地図の絵 ----
  var pics = {}, order = [], live1 = null, who = null, origin = null;
  function bytes(k) { if (k.u) return k.u; var s = atob(k.b), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return (k.u = a); }
  function b64(s) { var q = atob(s), a = new Uint8Array(q.length); for (var i = 0; i < q.length; i++) a[i] = q.charCodeAt(i); return a; }
  function hex(c) { return (0xFF000000 | parseInt(c.substr(5, 2), 16) << 16 | parseInt(c.substr(3, 2), 16) << 8 | parseInt(c.substr(1, 2), 16)) >>> 0; }
  function mapPic(m, blk) {
    var q = P.maps[m], pk = G.palKey ? G.palKey(m, DS.V) : G.mapPal(m, DS.V.lastmap), key = m + ":" + pk + ":" + (blk ? sum(blk) : "-"); if (pics[key]) return pics[key];
    var c = (G.render || render)(q, blk || bytes(q), pk); pics[key] = c; order.push(key); if (order.length > 14) delete pics[order.shift()]; return c;
  }
  function render(q, blk, pk) {
    var t = P.tiles[q.t]; if (!t.g) { t.g = b64(t[0]); t.k = b64(t[1]); } var p = VR.pic(q.w * 32, q.h * 32), pal = P.pals[pk].map(hex);
    for (var i = 0; i < q.w * q.h; i++) for (var j = 0; j < 16; j++) { var n = t.k[blk[i] * 16 + j]; if (n < 96) VR.gb(p, t.g, n * 16, pal, (i % q.w) * 32 + (j & 3) * 8, (i / q.w | 0) * 32 + (j >> 2) * 8); }
    return p.done();
  }
  function sum(b) { var s = 7; for (var i = 0; i < b.length; i++) s = (s * 31 + b[i]) >>> 0; return s; }
  // ゲームの中のいまの並び（切った木，開いた扉も写る）
  function readBlocks(V) {
    var m = V.map, q = P.maps[m], w = q.w + G.BORDER * 2, n = w * (q.h + G.BORDER * 2); if (n > 1300) return;
    DS.read(G.BLOCKS, n, function (a) { if (!a || DS.V.map !== m || DS.V.mw !== q.w || DS.V.mh !== q.h) return; var o = new Uint8Array(q.w * q.h), same = 0, u = bytes(q); for (var y = 0; y < q.h; y++) for (var x = 0; x < q.w; x++) { o[y * q.w + x] = a[(y + G.BORDER) * w + x + G.BORDER]; if (o[y * q.w + x] === u[y * q.w + x]) same++; } live1 = same > q.w * q.h * 0.7 ? { m: m, b: o } : null; });
  }
  // いま画面にいる人（人物の表）を，地図の上に重ねる
  var wb = false;
  function people(V) {
    if (wb) return; wb = true; var m = V.map;
    VR.many([[0xFE00, 160], [VR.VRAM, 0x1000], [0xFF48, 2], [0xFF43, 1], [0xFF42, 1], [G.XY, 2]].concat(G.cgb ? [[VR.VRAM + 0x2000, 0x1000], [VR.PAL, 128]] : []), function (a) {
      wb = false; if (!a || !live(DS.V) || DS.V.map !== m) { who = null; return; } if (!G.quiet(DS.V)) return;
      var p = VR.pic(160, 144), o = a[0], ps = P.pals && P.pals.length ? P.pals[G.mapPal(m, V.lastmap)].map(hex) : null, cp = G.cgb ? VR.rgb(a[7]) : null, any = false;
      for (var i = 39; i >= 0; i--) { var y = o[i * 4] - 16, x = o[i * 4 + 1] - 8, f = o[i * 4 + 3]; if (y <= -16 || y >= 144 || x <= -8 || x >= 160) continue; any = true; VR.gb(p, G.cgb && f & 8 ? a[6] : a[1], o[i * 4 + 2] * 16, cp ? cp.subarray(32 + (f & 7) * 4, 36 + (f & 7) * 4) : VR.shade(a[2][f >> 4 & 1], ps), x, y, f & 32, f & 64, true); }
      if (!any) return; var px = a[5][1] * 16 - 64, py = a[5][0] * 16 - 64, near = function (b, s, l) { var f = s & 15; if (!f) return b; var u = b + f, v = b + f - 16; return l !== null && Math.abs(u - l) < Math.abs(v - l) ? u : v; };
      px = near(px, a[3][0] - (G.SX || 0), who && who.m === m ? who.x : null); py = near(py, a[4][0] - (G.SY || 0), who && who.m === m ? who.y : null); who = { c: p.done(), x: px, y: py, m: m };
    });
  }
  // 全体の図（外の地図だけ．8 ドットを 1 ドットに縮めて，1コマに1枚ずつ作る）
  var world = null;
  function buildWorld() {
    if (!world) { var w = 0, h = 0, l = []; P.maps.forEach(function (q, i) { if (q && q.at) { l.push(i); w = Math.max(w, q.at[0] + q.w * 2); h = Math.max(h, q.at[1] + q.h * 2); } }); world = { c: DK.mk(w * 2, h * 2), w: w * 2, h: h * 2, l: l, n: 0 }; }
    if (world.n < world.l.length) { var m = world.l[world.n++], q = P.maps[m], g = world.c.getContext("2d"), c = (G.render || render)(q, bytes(q), G.palKey ? G.palKey(m, DS.V) : G.mapPal(m, 0)); g.imageSmoothingEnabled = true; g.drawImage(half(half(c)), q.at[0] * 2, q.at[1] * 2, q.w * 4, q.h * 4); }
  }
  function half(c) { var d = DK.mk(c.width / 2, c.height / 2), g = d.getContext("2d"); g.imageSmoothingEnabled = true; g.drawImage(c, 0, 0, d.width, d.height); return d; }
  function marks(m) {      // その地図に残っている物
    var q = P.maps[m], o = { i: [], s: [], n: [], k: [] }; if (!q || !S) return o; (q.i || []).forEach(function (e) { if (e[3] < 0 || !G.got(e[3])) o.i.push(e); }); (q.s || []).forEach(function (e) { if (!G.gotHidden(e[3])) o.s.push(e); }); (q.k || []).forEach(function (e) { if (!G.picked(e[3])) o.k.push(e); }); (q.n || []).forEach(function (e) { if (e[4] && !G.won(e[4], e[5])) o.n.push(e); }); return o;
  }

  // ---- 1．ちず ----
  var cam = null;
  function drawMap(V) {
    head(V, P.towns[V.map] || ""); var g = DS.g, m = V.map, q = P.maps[m], X = 7, Y = 46, W = 306, H = 139, mk = marks(m);
    btn("view:near", 8, 30, 50, 14, "ちかく", view === "near"); btn("view:all", 61, 30, 50, 14, "ぜんたい", view === "all"); btn("view:world", 114, 30, 58, 14, G.REGION || "カントー", view === "world"); btn("hid", 214, 30, 98, 14, save.hid ? "かくれた物も 出す" : "かくれた物は 出さない", save.hid, 8.5);
    g.save(); DK.rr(g, X, Y, W, H, 4); g.fillStyle = "#101418"; g.fill(); g.clip(); var s, ox, oy, px = V.mx * 16 + 8, py = V.my * 16 + 8; if (who && who.m === m) { px = who.x + 72; py = who.y + 72; }
    if (view === "world") {
      buildWorld(); var at = q.at, hm = at ? m : last && last.out !== undefined ? last.out : V.lastmap, hq = P.maps[hm] && P.maps[hm].at ? P.maps[hm] : null, cx = hq ? hq.at[0] * 2 + (at ? V.mx * 2 : hq.w * 2) : world.w / 2, cy = hq ? hq.at[1] * 2 + (at ? V.my * 2 : hq.h * 2) : world.h / 2; s = Math.max(0.5, Math.min(1, W / world.w * 1.6)); ox = clamp(cx - W / s / 2, world.w, W / s); oy = clamp(cy - H / s / 2, world.h, H / s);
      g.fillStyle = "#3c6078"; g.fillRect(X, Y, W, H); g.fillStyle = "rgba(255,255,255,.06)"; for (var gy = 0; gy < H; gy += 12) g.fillRect(X, Y + gy - (oy * s) % 12, W, 5); g.imageSmoothingEnabled = true; g.drawImage(world.c, X - ox * s, Y - oy * s, world.w * s, world.h * s); g.strokeStyle = "#fff"; g.lineWidth = 1.5; if (hq) g.strokeRect(X + (hq.at[0] * 2 - ox) * s, Y + (hq.at[1] * 2 - oy) * s, hq.w * 4 * s, hq.h * 4 * s);
      var names = []; world.l.forEach(function (i) { var e = P.maps[i], a = X + (e.at[0] * 2 + e.w * 2 - ox) * s, b = Y + (e.at[1] * 2 + e.h * 2 - oy) * s, r = marks(i), n = r.i.length + (save.hid ? r.s.length : 0), nk = r.k.length; if (a < X - 20 || a > X + W + 20 || b < Y - 10 || b > Y + H + 10) return; if (G.isTown(i)) { names.push([P.towns[i], a, b - 5]); } else if (world.l.some(function (j) { var t = P.maps[j]; return G.isTown(j) && Math.abs(X + (t.at[0] * 2 + t.w * 2 - ox) * s - a) < 44 && Math.abs(Y + (t.at[1] * 2 + t.h * 2 - oy) * s - b) < 13; })) b += 13; if (n) { var bb = b + (G.isTown(i) ? 11 : 0); ball(a - 6, bb, 4); DK.txt("×" + n, a, bb - 5, 9, "#fff", "left", "#202830", 2.4); } if (nk) { var bk = b + (G.isTown(i) ? 11 : 0) + (n ? 10 : 0); berry(a - 6, bk, 3.4, 0); DK.txt("×" + nk, a, bk - 5, 9, "#fff", "left", "#202830", 2.4); } });
      names.forEach(function (n) { DK.txt(n[0], n[1], n[2], 9.5, "#fff", "center", "#202830", 2.6); });
      if (hq) me(X + (cx - ox) * s, Y + (cy - oy) * s, 5);
    } else {
      if (view === "all") { s = Math.min(1, W / (q.w * 32), H / (q.h * 32)); if (s < 0.2) s = 0.2; } else s = 0.62; var mw = q.w * 32, mh = q.h * 32, vw = W / s, vh = H / s, nb = q.at && view === "near";
      ox = nb ? px - vw / 2 : clamp(px - vw / 2, mw, vw); oy = nb ? py - vh / 2 : clamp(py - vh / 2, mh, vh); if (!cam || cam.m !== m || cam.v !== view || Math.abs(cam.x - ox) + Math.abs(cam.y - oy) > 90) cam = { x: ox, y: oy, m: m, v: view }; else { cam.x += (ox - cam.x) * 0.4; cam.y += (oy - cam.y) * 0.4; } ox = cam.x; oy = cam.y;
      g.imageSmoothingEnabled = true; edge(m, q, ox, oy, s, X, Y, W, H); if (nb) world_near(m, q, ox, oy, vw, vh, s, X, Y); g.drawImage(mapPic(m, live1 && live1.m === m ? live1.b : null), X - ox * s, Y - oy * s, mw * s, mh * s);
      if (who && who.m === m && G.quiet(V)) g.drawImage(who.c, X + (who.x - ox) * s, Y + (who.y - oy) * s, 160 * s, 144 * s);
      var pos = function (x, y) { return [X + (x * 16 + 8 - ox) * s, Y + (y * 16 + 8 - oy) * s]; }, bob = Math.sin(DS.tick / 5) * 1.2, z = Math.max(3.2, 8 * s);
      if (q.at) q.o.forEach(function (e) { var k = G.sign(e[2]), a = pos(e[0], e[1]); if (k) sign(k, a[0], a[1] - 9 * s, Math.max(5, 9 * s)); });
      mk.n.forEach(function (e) { var a = pos(e[0], e[1]); g.fillStyle = "#e02828"; g.beginPath(); g.arc(a[0], a[1] - 13 * s + bob * 0.5, z * 0.72, 0, 6.3); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 0.8; g.stroke(); g.fillStyle = "#fff"; g.fillRect(a[0] - z * 0.13, a[1] - 13 * s + bob * 0.5 - z * 0.45, z * 0.26, z * 0.5); g.fillRect(a[0] - z * 0.13, a[1] - 13 * s + bob * 0.5 + z * 0.18, z * 0.26, z * 0.24); });
      mk.i.forEach(function (e) { var a = pos(e[0], e[1]); halo(a[0], a[1], z * 1.9); ball(a[0], a[1] + bob * 0.4, z * 0.8); }); if (save.hid) mk.s.forEach(function (e) { var a = pos(e[0], e[1]); halo(a[0], a[1], z * 1.7); DK.glint(a[0], a[1], z * (1 + 0.3 * DK.pulse(16)), "#fff"); DK.star(a[0], a[1], z * 0.6, "#ffd020", DS.tick / 20); });
      mk.k.forEach(function (e) { var a = pos(e[0], e[1]); halo(a[0], a[1], z * 1.9); berry(a[0], a[1] + bob * 0.4, z * 0.8, e[2]); });
      (q.p || []).forEach(function (e) { if (e[4] >= 0 && G.got(e[4])) return; var a = pos(e[0], e[1]); DK.star(a[0], a[1] - 13 * s, z * 0.8, "#ff80c0", DS.tick / 15); }); if (view === "all" || !who) me(X + (px - ox) * s, Y + (py - oy) * s, 6);
    }
    g.restore(); DK.rr(g, X, Y, W, H, 4); g.strokeStyle = "#20282c"; g.lineWidth = 1.5; g.stroke(); DS.hit("mapnext", X, Y, W, H); strip(V, mk);
  }
  var edges = {}; function edge(m, q, ox, oy, s, X, Y, W, H) {      // 地図の外側：ゲームと同じ，ふちの絵をならべる
    var pk = G.palKey ? G.palKey(m, DS.V) : G.mapPal(m, DS.V.lastmap), k = q.t + ":" + q.bd + ":" + pk, c = edges[k], g = DS.g, z = 32 * s; if (!c) { c = edges[k] = DK.mk(128, 128); var e = (G.render || render)({ t: q.t, w: 4, h: 4 }, new Uint8Array(16).fill(q.bd), pk); c.getContext("2d").drawImage(e, 0, 0); }
    for (var y = -((oy % 128 + 128) % 128) * s; y < H; y += z * 4) for (var x = -((ox % 128 + 128) % 128) * s; x < W; x += z * 4) g.drawImage(c, X + x, Y + y, z * 4, z * 4); g.fillStyle = "rgba(16,24,40,.42)"; g.fillRect(X, Y, W, H);
  }
  function world_near(m, q, ox, oy, vw, vh, s, X, Y) { P.maps.forEach(function (e, i) { if (!e || !e.at || i === m) return; var x = (e.at[0] - q.at[0]) * 16, y = (e.at[1] - q.at[1]) * 16; if (x > ox + vw || y > oy + vh || x + e.w * 32 < ox || y + e.h * 32 < oy) return; DS.g.drawImage(mapPic(i, null), X + (x - ox) * s, Y + (y - oy) * s, e.w * 32 * s, e.h * 32 * s); }); }
  function clamp(v, size, win) { return size <= win ? (size - win) / 2 : Math.max(0, Math.min(size - win, v)); }
  function me(x, y, r) { var g = DS.g, q = r + DK.pulse(14) * 2; g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.arc(x, y, q, 0, 6.3); g.stroke(); g.strokeStyle = "#e81840"; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, q, 0, 6.3); g.stroke(); }
  function halo(x, y, r) { var g = DS.g; g.fillStyle = "rgba(255,255,255," + (0.35 + 0.25 * DK.pulse(18)) + ")"; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); }
  function sign(k, x, y, r) { var g = DS.g; DK.rr(g, x - r, y - r, r * 2, r * 2, r * 0.4); g.fillStyle = { P: "#e83848", M: "#2878e0", G: "#c08818" }[k]; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1; g.stroke(); g.fillStyle = "#fff"; g.font = "bold " + r * 1.6 + "px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(k, x, y + r * 0.1); g.textAlign = "left"; }
  function strip(V, mk) {      // 下の帯：残っている物の名前
    var g = DS.g, l = mk.i.map(function (e) { return [0, G.item(e[2])]; }).concat(save.hid ? mk.s.map(function (e) { return [1, G.item(e[2])]; }) : []).concat(mk.k.map(function (e) { return [2, G.item(e[2]), e[2]]; })), x = 9; DK.rr(g, 7, 188, 306, 21, 4); g.fillStyle = PAPER; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.8; g.stroke();
    if (msgT > 0) { DK.fitx(msg, 160, 193, 11, "#c02030", "center", 296, true); return; }
    if (mk.n.length) { g.fillStyle = "#e02828"; g.beginPath(); g.arc(x + 6, 198.5, 5, 0, 6.3); g.fill(); g.fillStyle = "#fff"; g.fillRect(x + 5.2, 195, 1.7, 4); g.fillRect(x + 5.2, 200.3, 1.7, 1.7); DK.fitx("×" + mk.n.length, x + 13, 193, 10.5, INK, "left", 24, true); x += 38; }
    if (!l.length) { DK.fitx((P.maps[V.map].i || P.maps[V.map].s || P.maps[V.map].k || []).length ? "落ちている物は ぜんぶ 見つけました" : "落ちている物は ありません", x + 3, 193, 10.5, DIM, "left", 306 - x); return; }
    var n = Math.min(l.length, 4), w = (311 - x) / n, k = l.length > 4 ? (DS.tick / 45 | 0) % Math.ceil(l.length / 4) * 4 : 0; l.slice(k, k + 4).forEach(function (e, i) { var a = x + i * w; if (e[0] === 2) berry(a + 6, 198.5, 4, e[2]); else if (e[0]) DK.star(a + 6, 198.5, 5, "#f0b010", 0); else ball(a + 6, 198.5, 4); DK.fitx(e[1], a + 13, 193.5, 9.5, INK, "left", w - 15, true); });
  }

  // ---- たたかい ----
  function eff(k) { return !k ? ["こうか なし", "#808890"] : k >= 4 ? ["ばつぐん ×4", "#d01830"] : k > 1 ? ["ばつぐん ×2", "#e84020"] : k < 1 ? ["いまひとつ", "#6878a0"] : ["ふつう", "#506050"]; }
  function pct(v) { v *= 100; return v >= 99.5 ? "100%" : v < 3 ? v.toFixed(1) + "%" : Math.round(v) + "%"; }
  function small(s, x, y, w) { if (DS.lang === "ja") s = s.replace(/のいし$/, "").replace(/^なつき（(.*)）$/, "$1"); DK.fitx(s, x + w / 2 - 5, y, 8.5, INK, "center", w - 1, true); }
  function evoLabel(s, x, y, w) { var k = s.lastIndexOf("のいし"); if (k > 0 && k === s.length - 3 && DS.lang === "ja") { DK.fitx(s.slice(0, k), x, y - 5, 9, INK, "left", w, true); DK.fitx("のいし", x, y + 5, 9, INK, "left", w, true); } else DK.fitx(s, x, y, 9, INK, "left", w, true); }
  function drawFight(V) {
    var f = S.foe, a = S.me, g = DS.g, i; head(V, S.wild ? "やせいの ポケモン" : "トレーナーと しょうぶ"); if (!f) { DK.fitx("はじまるよ…", 160, 110, 16, INK, "center", 200, true); return; }
    // 相手
    card(8, 31, 112, 106); g.fillStyle = "#cfe0c4"; g.beginPath(); g.ellipse(64, 91, 40, 7, 0, 0, 6.3); g.fill(); mon(f.m.dex, 34, 36, 1); if (S.isOwn(f.m.dex)) ball(17, 41, 5); else if (S.wild) DK.tag("まだ！", 11, 34, { z: 8, bg: "#d82040" });
    f.type.filter(function (t, k, l) { return l.indexOf(t) === k; }).forEach(function (t, k) { chip(t, 83, 34 + k * 13, 34); }); gt(f.m.name, 13, 104, 1.05, INK, "left", 66); DK.fitx("Lv" + f.lv, 116, 102, 10.5, INK, "right", 30, true); hpbar(13, 116, 102, f.hp, f.mhp); DK.fitx(f.hp + " / " + f.mhp, 116, 123, 9.5, INK, "right", 60, true); if (f.shiny) { DK.star(104, 70, 6, "#ffd020", DS.tick / 12); DK.fitx("いろちがい！", 114, 79, 8.5, "#c08000", "right", 44, true); } if (f.st) DK.tag(G.status(f.st), 84, 86, { z: 8.5, bg: "#8050a0", w: 32 });
    // 弱点
    var w = G.weak(f.type), y = 141; card(8, 141, 112, 30); DK.fitx("よわい", 13, 144, 9, "#d02030", "left", 27, true); w.x4.concat(w.x2).slice(0, 6).forEach(function (t, k) { chip(t, 41 + k % 3 * 26, 144 + (k / 3 | 0) * 12, 25, 10); }); if (!w.x4.length && !w.x2.length) DK.fitx("とくに なし", 44, 144, 9, DIM, "left", 70);
    // わざ
    if (a) a.mv.forEach(function (q, k) {
      var mv = G.move(q[0]); if (!mv) return; var d = G.dmg(mv, a, f, S), e = eff(d.k), yy = 31 + k * 26, need = d.hi ? Math.ceil(f.hp / ((d.lo + d.hi) / 2)) : 0, best = d.k > 1 && !d.st; card(124, yy, 188, 24, { c: best ? "#fff4c0" : PAPER, c2: best ? "#ffe088" : "#e4e8e0", key: best }); chip(d.type === undefined ? mv.type : d.type, 128, yy + 3, 30, 10); gt(mv.name, 162, yy + 6, 0.95, q[1] ? INK : "#b0b0a8", "left", 78);
      DK.fitx("PP" + q[1], 128, yy + 13.5, 8.5, q[1] < 4 ? "#d02030" : DIM, "left", 28); var acc = mv.acc >= 255 ? 100 : Math.round(mv.acc / 2.56); DK.fitx("めいちゅう " + acc, 162, yy + 14, 8, DIM, "left", 52); if (d.st) DK.fitx(d.note === "へんか" ? "ようすを かえる わざ" : d.note, 308, yy + 8, 8.5, DIM, "right", 88); else { DK.fitx(e[0], 308, yy + 2, 9.5, e[1], "right", 62, true); DK.fitx(d.note || (d.hi ? "-" + d.lo + (d.hi > d.lo ? "〜" + d.hi : "") + (f.hp > 0 && need < 10 ? "（あと" + need + "回）" : "") : ""), 308, yy + 13, 8.5, d.hi >= f.hp && d.hi ? "#d02030" : INK, "right", 88, true); }
    });
    // どちらが先に動くか
    if (a) { var fast = a.s[2] > f.s[2], same = a.s[2] === f.s[2]; DK.fitx(same ? "はやさ おなじ" : fast ? "先に うごける" : "先を こされる", 13, 123.5, 9, fast ? "#1870c0" : same ? DIM : "#c04020", "left", 52, true); }
    // 手持ちの中の，有利なわざ
    card(8, 174, 112, 35); S.party.forEach(function (p, k) { if (p.egg) return; var top = 0; p.mv.forEach(function (q) { var mv = G.move(q[0]); if (mv && mv.pow && q[1]) top = Math.max(top, G.dmg(mv, p, f, S).k); }); var x = 11 + k * 18; mon(p.m.dex, x, 176, 0.32, p.hp ? 0 : 1); if (top > 1 && p.hp) { DK.star(x + 14, 178, 4, "#f0a010", 0); } DK.fitx(p.hp ? "×" + (top === 0.5 ? "½" : top === 0.25 ? "¼" : top) : "－", x + 9, 197, 8.5, top > 1 ? "#d02030" : INK, "center", 18, true); });
    // ボール
    if (S.wild) {
      card(124, 136, 188, 73, { c: "#fff", c2: "#f4e4e0" }); DK.fitx("つかまえやすさ", 129, 139, 10, "#c02030", "left", 78, true); DK.fitx("いま", 236, 140, 8.5, DIM, "center", 30); DK.fitx("ねむり・こおり", 281, 140, 8.5, DIM, "center", 56); var l = G.BALLS.filter(function (n) { return S.bag.some(function (b) { return b[0] === n; }); }), bare = !l.length; if (bare) l = G.BALLS.slice(0, 3); l = l.slice(0, 4);
      l.forEach(function (n, k) { var yy = 152 + k * 13.6, have = S.bag.filter(function (b) { return b[0] === n; })[0], c = (G.BCOL || { 4: "#e83030", 3: "#3070d8", 2: "#303030", 1: "#9040b0", 8: "#50a040" })[n] || "#c08030", p = G.catchRate(n, f, undefined, S), r = G.catchRate(n, f, f.st & 0x27 ? f.st : 1, S); ball(134, yy + 5, 4.4, c); DK.fitx(G.item(n), 142, yy, 9.5, have ? INK : DIM, "left", 58, true); DK.fitx(have ? "×" + have[1] : "", 218, yy, 9, DIM, "right", 18); DK.rr(g, 222, yy + 0.5, 34, 10, 3); g.fillStyle = "#dce0dc"; g.fill(); DK.rr(g, 222, yy + 0.5, Math.max(3, 34 * p), 10, 3); g.fillStyle = p > 0.5 ? "#48c058" : p > 0.2 ? "#f0b830" : "#f08070"; g.fill(); DK.fitx(pct(p), 239, yy + 0.6, 9, INK, "center", 32, true); DK.fitx(pct(r), 281, yy, 9.5, INK, "center", 40, true); }); if (bare) DK.fitx("ボールは もっていません", 308, 199, 8.5, DIM, "right", 100);
    } else { card(124, 136, 188, 73); if (a) { gt(a.m.name, 130, 146, 1, INK, "left", 70); DK.fitx("Lv" + a.lv, 204, 144, 10, INK, "left", 30, true); hpbar(130, 159, 110, a.hp, a.mhp); DK.fitx(a.hp + " / " + a.mhp, 306, 156, 10.5, INK, "right", 60, true); var mw = G.weak(a.type || a.m.type), hurt = f.mv.map(function (q) { var mv = G.move(q[0]); return mv ? [mv, G.dmg(mv, f, a, S)] : null; }).filter(function (q) { return q && q[1].hi; }).sort(function (x, y) { return y[1].hi - x[1].hi; })[0]; DK.fitx("こちらの よわい所", 130, 169, 8.5, DIM, "left", 70); mw.x4.concat(mw.x2).slice(0, 5).forEach(function (t, k) { chip(t, 200 + k * 21.5, 169, 21, 10); }); if (hurt) DK.fitx("いちばん いたい わざは " + pct(Math.min(9.99, hurt[1].hi / a.mhp)) + " くらい へります", 130, 188, 9.5, "#c02030", "left", 176, true); } }
  }

  // ---- 2．でる ----
  function drawWild(V) {      // G.TIME がある作品は，時間帯ごと
    head(V, P.towns[V.map] || ""); var now = tmSel >= 0 ? tmSel : Math.min(2, V.tod || 0), l = G.wild(V.map, V, G.TIME ? now : undefined), hows = []; l.forEach(function (e) { if (hows.indexOf(e.how) < 0) hows.push(e.how); }); if (hows.indexOf(water) < 0) water = hows[0] || 0; hows.forEach(function (h, i) { var hw = Math.min(60, 204 / hows.length); btn("how:" + h, 8 + i * hw, 30, hw - 3, 14, G.how(V.map, h), water === h); });
    if (G.TIME && l.some(function (e) { return e.how !== 5 && e.how !== 1; })) G.TIME.forEach(function (t, i) { btn("tm:" + i, 214 + i * 33, 196, 32, 14, t, i === now, 9); }); btn("repel", 214, 30, 98, 14, save.repel ? "むしよけ：つづける" : "むしよけ：つかわない", save.repel, 8.5); l = l.filter(function (e) { return e.how === water; });
    if (!l.length) { mon(G.dex && S.party[0] ? S.party[0].m.dex : 0, 132, 70, 1); DK.fitx("ここには 野生の ポケモンは 出ません", 160, 136, 12.5, INK, "center", 290, true); DK.fitx("「ずかん」で さがす ポケモンを えらぶと，出る場所が 分かります", 160, 156, 9.5, DIM, "center", 296); return; }
    var cols = l.length > 8 ? 5 : Math.min(4, Math.max(3, l.length)), rows = Math.ceil(l.length / cols), cw = 306 / cols, ch = Math.min(80, (G.TIME ? 148 : 160) / rows); l.forEach(function (e, i) { var x = 7 + i % cols * cw, y = 48 + (i / cols | 0) * ch, m = G.mon(e.sp), own = S.isOwn(m.dex), see = S.isSeen(m.dex), z = Math.min(1, (ch - 24) / 56), g = DS.g; card(x + 1, y, cw - 3, ch - 3, own ? {} : { c: "#fff8d8", c2: "#ffe8a0", key: "n" }); mon(m.dex, x + cw / 2 - 28 * z, y + 1, z, see ? 0 : 1); if (own) ball(x + 9, y + 9, 4.4); DK.fitx("Lv" + e.lo + (e.hi > e.lo ? "〜" + e.hi : ""), x + cw - 5, y + 3, 8.5, DIM, "right", 34); gt(see ? m.name : "？？？", x + 5, y + ch - 14, 0.95, INK, "left", cw - 38); DK.fitx(pct(e.p), x + cw - 5, y + ch - 16, 10, own ? INK : "#c02030", "right", 30, true); DS.hit("mon:" + m.dex, x, y, cw, ch); });
  }

  // ---- 3．てもち ----
  function drawParty(V) {
    head(V, "てもちの ポケモン"); if (sel >= S.party.length) sel = -1; if (sel >= 0 && S.party[sel].egg) sel = -1; if (sel >= 0) { detail(V, S.party[sel], sel); return; }
    S.party.forEach(function (p, i) { var x = 7 + i % 2 * 154, y = 31 + (i >> 1) * 60, g = DS.g; card(x, y, 151, 57, p.hp ? {} : { c: "#d8d0d0", c2: "#b8b0b0", key: "x" }); if (p.egg) egg(x + 28, y + 30, 1); else mon(p.m.dex, x + 2, y + 2, 0.92, p.hp ? 0 : 2); gt(p.nick || p.m.name, x + 57, y + 9, 1.05, INK, "left", 60); DK.fitx("Lv" + p.lv, x + 146, y + 7, 11, INK, "right", 32, true); if (!p.egg) hpbar(x + 57, y + 22, 89, p.hp, p.mhp); if (!p.egg) DK.fitx(p.hp + "/" + p.mhp, x + 146, y + 29, 9.5, INK, "right", 50, true); if (p.st) DK.tag(G.status(p.st), x + 57, y + 28, { z: 8, bg: "#8050a0" }); if (p.shiny) DK.star(x + 10, y + 10, 5, "#ffd020", 0); var n = p.egg ? "あと " + p.left * 256 + "歩くらい" : next(p); DK.fitx(n, x + 57, y + 43, 8.5, "#206890", "left", 89, true); DS.hit("sel:" + i, x, y, 151, 57); });
    if (msgT > 0) { DK.tag(msg, 90, 112, { z: 12, w: 140, bg: "#c02030" }); }
  }
  function next(p) { var o = ""; p.m.evo.some(function (e) { if (e[0] === 1 && e[1] > p.lv) { o = "Lv" + e[1] + "で しんか"; return true; } }); var l = p.m.learn.filter(function (e) { return e[0] > p.lv; })[0]; if (l && (!o || l[0] < +o.match(/\d+/)[0])) o = "Lv" + l[0] + " " + G.move(l[1]).name; return o || "Lvで おぼえる わざは もうない"; }
  function evoText(m) { return m.evo.map(function (e) { var t = G.mon(e[2]); return [G.evoHow ? G.evoHow(e) : e[0] === 1 ? "Lv" + e[1] : e[0] === 2 ? G.item(e[1]) : "つうしん こうかん", t]; }); }
  function detail(V, p, i) {
    var g = DS.g, m = p.m, k; card(8, 31, 98, 92); mon(m.dex, 28, 33, 1.05); m.type.filter(function (t, k, l) { return l.indexOf(t) === k; }).forEach(function (t, k) { chip(t, 11, 34 + k * 13, 30); }); gt(p.nick || m.name, 13, 101, 1.05, INK, "left", 62); DK.fitx("Lv" + p.lv, 102, 99, 11, INK, "right", 30, true); hpbar(13, 114, 88, p.hp, p.mhp);
    card(8, 126, 98, 57); G.STAT.forEach(function (s, k) { var h = 53 / G.STAT.length; DK.fitx(s, 13, 128.5 + k * h, Math.min(9.5, h - 1), DIM, "left", 54); DK.fitx(p.s[k], 102, 128 + k * h, Math.min(10.5, h), INK, "right", 30, true); });
    p.mv.forEach(function (q, k) { var mv = G.move(q[0]), y = 31 + k * 23; card(110, y, 202, 21); chip(mv.type, 114, y + 5, 34); gt(mv.name, 152, y + 8, 1, INK, "left", 72); DK.fitx(mv.pow > 1 ? "いりょく " + mv.pow : mv.pow ? "とくべつ" : "へんか", 268, y + 5, 9, DIM, "right", 48); DK.fitx("PP " + q[1], 308, y + 4.5, 10, q[1] < 4 ? "#d02030" : INK, "right", 34, true); });
    card(110, 126, 202, 57); var ne = G.expAt(m.growth, p.lv + 1), e0 = G.expAt(m.growth, p.lv); if (p.lv < 100) { DK.fitx("つぎの Lvまで", 115, 129, 9, DIM, "left", 60); DK.fitx(Math.max(0, ne - p.exp), 212, 128, 10.5, INK, "right", 40, true); DK.rr(g, 218, 131, 88, 5, 2.5); g.fillStyle = "#c0c8c0"; g.fill(); DK.rr(g, 218, 131, 88 * Math.max(0.02, Math.min(1, (p.exp - e0) / Math.max(1, ne - e0))), 5, 2.5); g.fillStyle = "#3090e0"; g.fill(); } else DK.fitx("さいこうの レベル", 115, 129, 10, INK, "left", 100, true);
    var l = m.learn.filter(function (e) { return e[0] > p.lv; }).slice(0, 2); DK.fitx("つぎの わざ", 115, 143, 9, DIM, "left", 50); if (!l.length) DK.fitx("もう ない", 168, 143, 9.5, INK, "left", 60); l.forEach(function (e, k) { DK.fitx("Lv" + e[0] + " " + G.move(e[1]).name, 168 + k * 71, 143, 9.5, INK, "left", 68, true); });
    var ev = evoText(m); if (ev.length) { DK.fitx("しんか", 115, 162, 9, DIM, "left", 30); ev.slice(0, ev.length > 3 ? 5 : 3).forEach(function (e, k) { var w = 160 / Math.min(5, ev.length), x = 148 + k * w; mon(e[1].dex, x, ev.length > 3 ? 153 : 156, ev.length > 3 ? 0.36 : 0.46, S.isSeen(e[1].dex) ? 0 : 1); if (ev.length > 3) small(e[0], x, 172, w); else evoLabel(e[0], x + 25, 163, Math.max(6, w - 27)); }); } else DK.fitx("これいじょう しんかしません", 115, 162, 9.5, DIM, "left", p.item ? 100 : 180); if (p.item) DK.fitx("もちもの " + G.item(p.item), 308, 172.5, 8.5, "#806020", "right", 90, true);
    var tms = S.bag.filter(function (b) { return G.tmMove(b[0]) && G.canLearn(m, b[0]) && !p.mv.some(function (q) { return q[0] === G.tmMove(b[0]); }); });
    btn("sel:-1", 8, 187, 58, 21, "もどる", false, 11); if (i > 0) { btn("top:" + i, 70, 187, 62, 21, "先頭へ", false, 11); btn("up:" + i, 136, 187, 62, 21, "1つ 前へ", false, 11); } DK.fitx(msgT > 0 ? msg : tms.length ? "マシン：" + tms.slice(0, 2).map(function (b) { return G.move(G.tmMove(b[0])).name; }).join("・") : "", 308, 192, 9.5, msgT > 0 ? "#c02030" : "#206890", "right", i > 0 ? 106 : 236, true);
  }
  function reorder(V, i, j) { if (!G.quiet(V)) { say("メニューや 会話を 閉じてから"); return; } if (G.noSwap && G.noSwap(V)) { say("いまは できません"); return; } DS.read(G.BASE, G.LEN, function (a) { if (!a || !G.quiet(DS.V)) return; G.R = a; DS.writes(G.swap(i, j)); DS.buzz(20); sel = j; say("いれかえました"); age = 0; }); }

  // ---- 4．ずかん ----
  var where = null;
  function places(d) { if (!where) { where = {}; P.maps.forEach(function (q, i) { if (!q || !q.g && !q.r && !G.wildAll) return; G.wild(i, null).forEach(function (e) { var m = G.mon(e.sp), l = where[m.dex] || (where[m.dex] = []), nm = P.towns[i], o = l.filter(function (x) { return x.n === nm && x.how === e.how; })[0]; if (o) { o.p = Math.max(o.p, e.p); o.lo = Math.min(o.lo, e.lo); o.hi = Math.max(o.hi, e.hi); o.tm |= e.tm; } else l.push({ n: nm, p: e.p, how: e.how, m: i, lo: e.lo, hi: e.hi, tm: e.tm }); }); }); } return (where[d] || []).concat(G.anywhere ? G.anywhere(d) : []).slice().sort(function (a, b) { return b.p - a.p; }); }
  function drawDex(V) {
    if (pick) { dexPage(V); return; } head(V, "ずかん"); var cols = 15, per = 151, n0 = page * per, n1 = Math.min(G.n, n0 + per), g = DS.g; if (G.n > 151) { cols = 17; per = 187; n0 = page * per; n1 = Math.min(G.n, n0 + per); }
    var cw = 306 / cols, ch = (G.n > 151 ? 162 : 165) / Math.ceil(per / cols), z = Math.min(cw, ch) / 56 * 1.12; for (var d = n0 + 1; d <= n1; d++) { var k = d - 1 - n0, x = 7 + k % cols * cw, y = 30 + (k / cols | 0) * ch, own = S.isOwn(d), see = S.isSeen(d); if (own) { g.fillStyle = "rgba(255,255,255,.85)"; DK.rr(g, x + 0.5, y + 0.4, cw - 1, ch - 0.8, 3); g.fill(); } mon(d, x + (cw - 56 * z) / 2, y + (ch - 56 * z) / 2, z, own ? 0 : see ? 2 : 1); DS.hit("mon:" + d, x, y, cw, ch); }
    if (G.n > 151) { btn("page", 256, 194, 56, 15, page ? "◀ まえ" : "つぎ ▶", false, 9.5); DK.fitx("つかまえた " + S.own + "　みつけた " + S.see, 10, 196, 10.5, INK, "left", 150, true); } else DK.fitx("つかまえた " + S.own + "　みつけた " + S.see + "　さわると 出る場所", 160, 197, 10.5, INK, "center", 290, true);
  }
  function dexPage(V) {
    var d = pick, m = G.mon(G.dex[d]), own = S.isOwn(d), see = S.isSeen(d), g = DS.g, l = places(d); if (!m) { pick = 0; return; } head(V, "No." + ("00" + d).slice(-3)); card(8, 31, 112, 104, own ? {} : { key: "u" }); mon(d, 22, 33, 1.5, see ? 0 : 1); gt(see ? m.name : "？？？", 14, 122, 1.15, INK, "left", 82); if (own) ball(111, 126, 4.5);
    card(8, 138, 112, 45); if (own) { ["HP"].concat(G.STAT).forEach(function (s, k, a) { var h = 41 / a.length; DK.fitx(s, 13, 140 + k * h, Math.min(8.5, h), DIM, "left", 34); DK.rr(g, 50, 141.5 + k * h, 64 * Math.min(1, m.base[k] / 180), h - 3, 1.5); g.fillStyle = m.base[k] >= 100 ? "#e86030" : "#58a860"; g.fill(); }); } else { m.type.filter(function (t, k, a) { return a.indexOf(t) === k; }).forEach(function (t, k) { if (see) chip(t, 14 + k * 44, 143, 40); }); DK.fitx(see ? "つかまえると 強さが 分かります" : "まだ 出会って いません", 14, 164, 9, DIM, "left", 100); }
    card(124, 31, 188, 152); DK.fitx("出る 場所", 130, 34, 11, "#c02030", "left", 80, true); if (!l.length) { DK.fitx("このソフトの 野生では 出ません", 130, 52, 10.5, INK, "left", 176, true); from(d).forEach(function (s, k) { DK.fitx(s, 130, 70 + k * 14, 9.5, "#206890", "left", 176); }); } if (plc * 8 >= l.length) plc = 0; l.slice(plc * 8, plc * 8 + 8).forEach(function (e, k) { var y = 50 + k * 15.8, here = e.n === P.towns[V.map]; if (here) { DK.rr(g, 127, y - 1.5, 182, 15, 3); g.fillStyle = "#ffe89c"; g.fill(); } DK.fitx(e.n, 131, y, 10.5, INK, "left", 72, true); DK.fitx(e.how === 9 ? e.rod : G.how(e.m, e.how), 206, y + 1, 8.5, e.how ? "#2070c0" : "#408040", "left", G.TIME ? 34 : 42); if (G.TIME) (DS.lang === "ja" ? ["朝", "昼", "夜"] : ["M", "D", "N"]).forEach(function (t, i) { DK.fitx(t, 246 + i * 8, y + 1.5, 7.5, e.tm >> i & 1 ? ["#d07020", "#a08000", "#4050b0"][i] : "#c8ccc8", "center", 8, true); }); DK.fitx((G.TIME ? "" : "Lv") + e.lo + (e.hi > e.lo ? (G.TIME ? "-" : "〜") + e.hi : ""), G.TIME ? 285 : 276, y + 1, 8.5, DIM, "right", G.TIME ? 17 : 26); DK.fitx(pct(e.p), 309, y, 10, INK, "right", G.TIME ? 23 : 32, true); }); if (l.length > 8) btn("more", 254, 33, 54, 13, (plc + 1) + "/" + Math.ceil(l.length / 8) + " ▶", false, 9);
    btn("mon:0", 8, 187, 58, 21, "もどる", false, 11); btn("mon:" + (d > 1 ? d - 1 : G.n), 70, 187, 34, 21, "◀", false, 11); btn("mon:" + (d < G.n ? d + 1 : 1), 108, 187, 34, 21, "▶", false, 11); var ev = evoText(m); ev.slice(0, 5).forEach(function (e, k, a) { var w = 164 / Math.max(2, Math.min(5, a.length)), x = 148 + k * w; mon(e[1].dex, x, a.length > 3 ? 184 : 186, a.length > 3 ? 0.34 : 0.42, S.isSeen(e[1].dex) ? 0 : 1); if (a.length > 3) small(e[0], x, 201, w); else evoLabel(e[0], x + 24, 193, Math.max(8, w - 26)); });
  }
  function from(d) { var o = []; P.mons.forEach(function (q, i) { if (q) q[7].forEach(function (e) { if (P.mons[e[2] - 1] && P.mons[e[2] - 1][0] === d) o.push([S.isSeen(q[0]) ? q[1] : "？？？", e]); }); }); return o.map(function (q) { var e = q[1]; return q[0] + "が しんか（" + (G.evoHow ? G.evoHow(e) : e[0] === 1 ? "Lv" + e[1] : e[0] === 2 ? G.item(e[1]) : "つうしん こうかん") + "）"; }); }

  // ---- 値が届くたび ----
  function refresh(V) { if (busy) return; busy = true; VR.many([[G.BASE, G.LEN]].concat(G.more ? [G.more] : []), function (a) { busy = false; if (!a) return; G.R = a[0]; G.R2 = a[1]; S = G.state(DS.V); }); }
  function update(V, first) {
    age++; if (!OK) return; if (G.pre) G.pre(V); if (first || age % 3 === 1) refresh(V); if (!live(V)) return;
    var out = P.maps[V.map].at ? V.map : last && last.out !== undefined ? last.out : V.lastmap, b = V.btl === 1 || V.btl === 2; if (last && !first && b !== last.b) { if (b) { back = tab; tab = 0; } else if (tab === 0 && back >= 0) { tab = back; back = -1; } }
    if (!b && G.quiet(V)) { if (!last || last.map !== V.map || age % 8 === 0) { readBlocks(V); if (G.look) G.look(V); } if (tab === 0 && view !== "world" && age % 2 === 0) people(V); if (last && last.map !== V.map) who = null; if (save.repel && G.REPEL && V.repel < 30 && age % 10 === 0) DS.write(G.REPEL, 100); }
    last = { map: V.map, b: b, out: out };
  }
  function idle(V) {
    shell(); var g = DS.g, i; DK.fitx("ポケットモンスター " + ({ red: "赤", green: "緑", blue: "青", yellow: "ピカチュウ", gold: "金", silver: "銀", crystal: "クリスタル" }[P.ver] || ""), 50, 4, 14, "#fff", "left", 200, true);
    if (!OK) { DK.fitx("絵と 表を 用意しています…", 160, 110, 13, INK, "center", 280, true); return; } var t = DS.tick / 2.2, n = G.n; for (var r = 0; r < 3; r++) for (i = 0; i < 7; i++) { var x = ((i * 56 + t * (r & 1 ? -1 : 1)) % 392 + 392) % 392 - 56, d = 1 + (i * 37 + r * 53 + 24) % n; g.save(); DK.rr(g, 5, 28, 310, 183, 5); g.clip(); mon(d, x, 34 + r * 58, 1, 1); g.restore(); }
    DK.rr(g, 40, 98, 240, 44, 8); g.fillStyle = "rgba(255,255,255,.93)"; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke(); DK.fitx("ポケモンを もらったら 図鑑の スイッチが 入ります", 160, 106, 11, INK, "center", 228, true); DK.fitx("地図・戦いの相性・出る場所を この画面に 出します", 160, 123, 9.5, DIM, "center", 228);
  }
  DS.dbg = function () { return { tab: tab, view: view, S: S && { n: S.party.length, own: S.own, see: S.see, foe: S.foe && [S.foe.m.name, S.foe.lv, S.foe.hp, S.foe.rate], bag: S.bag }, map: DS.V.map, who: who && [who.x, who.y], live: !!live1, wy: DS.V.wy }; };
  DS.start({
    assets: { font: "assets/font.png", mons: "assets/mons.png" }, font: { rows: FONT, daku: "above", dakuIdx: 0x65, handakuIdx: 0x64, alias: { "り": "リ", "へ": "ヘ" } },
    init: function (V) { G.POINTS.forEach(function (k) { if (!(k in V)) V[k] = 0; }); }, update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--; if (!OK || !live(V)) { idle(V); return; } var b = V.btl === 1 || V.btl === 2; if (tab === 0) { if (b) drawFight(V); else drawMap(V); } else [null, drawWild, drawParty, drawDex][tab](V);
      DK.tabs(b ? ["たたかい"].concat(TABS.slice(1)) : TABS, tab, { bg: SKIN[1], on: "#fdfdf4", on2: SKIN[2], off: SKIN[0], off2: SKIN[1], inkOn: INK, inkOff: "#fff", line: "#fff8", z: 12.5 });
    },
    tap: function (id) {
      var V = DS.V, k; if (!id || !live(V)) return; k = id.split(":");
      if (k[0] === "tab") { if (+k[1] === tab) { sel = -1; pick = 0; } tab = +k[1]; back = -1; }
      else if (k[0] === "view") view = k[1]; else if (id === "mapnext") view = view === "near" ? "all" : view === "all" ? "world" : "near";
      else if (id === "hid") { save.hid = !save.hid; persist(); } else if (k[0] === "how") water = +k[1]; else if (k[0] === "tm") tmSel = +k[1] === Math.min(2, V.tod) ? -1 : +k[1];
      else if (id === "repel") { save.repel = !save.repel; persist(); DS.buzz(15); }
      else if (k[0] === "sel") sel = +k[1]; else if (k[0] === "mon") { pick = +k[1]; tab = 3; plc = 0; }
      else if (k[0] === "top" || k[0] === "up") { k[1] = +k[1]; reorder(V, k[1], k[0] === "top" ? 0 : k[1] - 1); } else if (id === "page") page ^= 1; else if (id === "more") plc++;
    }
  });
})();
