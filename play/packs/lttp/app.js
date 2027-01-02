/* 神々のトライフォース：ちず（光と闇の世界）・めいきゅう（階の地図と部屋の図）・どうぐ（さわって持ち替え）・みちしるべ（ヒント3段階）．絵と表は live.js，文と場所は data.js */
(function () {
  "use strict";
  var TABS = ["ちず", "めいきゅう", "どうぐ", "みちしるべ"], G1 = "#f6e7b8", G2 = "#e3c987", INK = "#3a2412", GOLD = "#f8c830";
  var q = function (k, d) { var v = DS.q.get(k); return v === null ? d : +v; }, tab = q("tab", 0), near = !!q("near", 0), other = 0, look = null, sel = null, msg = "", msgT = 0, dsel = -1, dfl = -1, big = !!q("room", 0);
  var save = Object.assign({ show: { h: 0, f: 0, s: 0, c: 0 }, box: 0, hint: {} }, DS.load("lttp_ds", {})); if (DS.q.get("all")) save.show = { h: 1, f: 1, s: 1, c: 1 }, save.box = 1;
  function keep() { DS.save("lttp_ds", save); }
  function say(s, t) { msg = s; msgT = t || 45; }
  var pos = null;      // さいごに 地上にいた所
  function sv(i) { var s = DS.V.sv; return s ? s[i] : 0; }
  function update(V, first) {
    LV.tick(V, first); if (first) { pos = null; sel = null; look = null; } if (!LV.on) return;
    if (V.indoor === 0 && (V.mod === 9 || V.mod === 0x0B || V.mod === 0x0E)) pos = V.ow < 128 ? { x: V.lx, y: V.ly, w: V.ow >> 6 & 1 } : V.ow === 128 ? { x: 120, y: 120, w: 0, far: "剣の眠る森" } : { x: 3712, y: 560, w: 0, far: "ゾーラの滝" };
    else if (V.indoor && !pos && V.outA < 128 && V.outX) pos = { x: V.outX, y: V.outY, w: V.outA >> 6 & 1 };
    if (V.indoor && !pos) { var d = LV.door(V.room); if (d && d[0] < 128) { var p = LD.xy(d); pos = { x: p[0], y: p[1], w: p[2] }; } }
  }
  // ---- 部品 ----
  var pic = LV.pic;
  function im(c, cx, cy, w, h, a) { if (!c) return; var g = DS.g; g.save(); g.imageSmoothingEnabled = false; if (a !== undefined) g.globalAlpha = a; g.drawImage(c, cx - w / 2, cy - h / 2, w, h); g.restore(); }
  function icon(ic, cx, cy, s, a) { var c = typeof ic === "string" ? (ic.slice(0, 4) === "pend" && ic.length > 4 ? pic.pend && pic.pend[[2, 1, 0][+ic[4]]] : pic[ic]) : ic ? LV.icon(ic[0], ic[1]) : null; if (c) im(c, cx, cy, c.width * s, c.height * s, a); }
  function board(x, y, w, h, o) { o = o || {}; DK.card(x, y, w, h, { c: o.c || G1, c2: o.c2 || G2, line: o.line || "#8a5a20", lw: 1.4, r: o.r || 6, key: "bd", kind: o.kind, flat: o.flat }); }
  function frame(x, y, w, h, c) { var g = DS.g; g.lineWidth = 3; g.strokeStyle = "#2a1a08"; DK.rr(g, x + 1, y + 1, w - 2, h - 2, 6); g.stroke(); g.lineWidth = 1.6; g.strokeStyle = c || GOLD; DK.rr(g, x + 1.6, y + 1.6, w - 3.2, h - 3.2, 5); g.stroke(); }
  function btn(id, x, y, w, h, s, on, col) { DK.btn(id, x, y, w, h, s, on, { on: "#ffe680", on2: "#f0b030", c: col || "#3a8a4a", c2: col ? "#4a3a7a" : "#1f5f34", ink: "#ffffff", inkOn: "#4a2800", line: "#1a1008", z: 12 }); }
  function toast() { if (msgT <= 0) return; msgT--; var w = Math.min(300, DK.fitw(msg, 13) + 28); board(160 - w / 2, 184, w, 24, { c: "#fffbe8", c2: "#f4e0a0" }); DK.fitx(msg, 160, 189, 13, INK, "center", w - 12, true); }
  // ---- しるし ----
  function gotH(h) { var f = h[1]; if (f[0] === "o") return !!(LV.ow(f[1]) & 0x40); if (f[0] === "r") return !!(LV.flags(f[1]) & f[2]); var c = LV.chests(f[1]), i; for (i = 0; i < c.length; i++) if (c[i].item === 0x17) return !!(LV.flags(f[1]) & c[i].bit); return false; }
  function marks(w) {
    var o = [], sh = save.show; function add(k, a, t, d, ic, s) { var p = LD.xy(a); if (p[2] === w) o.push({ k: k, x: p[0], y: p[1], t: t, d: d, ic: ic, s: s }); }
    if (sh.c) LD.CAVE.forEach(function (c) { var n = 0; c[3].forEach(function (r) { LV.chests(r).forEach(function (b) { if (!(LV.flags(r) & b.bit)) n++; }); }); if (n) add("c", c, c[4], "あけていない宝箱が " + n + " 個", "chest", 0.7); });
    if (sh.s) LD.SHOP.forEach(function (c) { add("s", c, c[3], "お店", "rupee", 0.8); });
    if (sh.f) LD.FAIRY.forEach(function (c) { add("f", c, c[3] ? c[4] : "妖精の泉", c[3] ? c[5] : "体力を 回復してくれる．びんに 入れることも できる", "fairy", c[3] ? 0.62 : 0.45); });
    if (sh.h) LD.H.forEach(function (h) { if (!gotH(h)) add("h", h[0], h[2], h[3], "heart", 0.75); });
    return o;
  }
  function step() { var s = DS.V.sv, i; if (!s) return 0; for (i = 0; i < LD.STEP.length; i++) if (!LD.STEP[i][0](s)) return i; return LD.STEP.length - 1; }
  function lvl() { return save.hint[step()] || 0; }
  function world() { return ((pos ? pos.w : 0) + other) & 1; }
  // ---- ちず ----
  function map() {
    var w = world(), W = LV.world(w), g = DS.g, x0, y0, vw, vh, k, cx, cy; LV.work(w); if (!W) return;
    if (near) { vw = 320; vh = 214; k = 0.1875; cx = look ? look[0] : pos ? pos.x : 2048; cy = look ? look[1] : pos ? pos.y : 2048; x0 = Math.max(0, Math.min(4096 - vw / k, cx - vw / k / 2)); y0 = Math.max(0, Math.min(4096 - vh / k, cy - vh / k / 2)); x0 = Math.round(x0 * k * 3) / 3 / k; y0 = Math.round(y0 * k * 3) / 3 / k; g.imageSmoothingEnabled = true; g.drawImage(W.c, x0 / 2, y0 / 2, vw / k / 2, vh / k / 2, 0, 0, vw, vh); }
    else { vw = vh = 214; k = 214 / 4096; x0 = y0 = 0; var key = "map" + w, v = W.v || 0; if (!map[key] || map[key].v !== v) { var c = DK.mk(642, 642), m = c.getContext("2d"); m.imageSmoothingEnabled = true; m.drawImage(W.s, 0, 0, 642, 642); c.v = v; map[key] = c; } g.drawImage(map[key], 0, 0, 214, 214); }
    function P(x, y) { return [(x - x0) * k, (y - y0) * k]; } function inside(p) { return p[0] > -8 && p[1] > -8 && p[0] < vw + 8 && p[1] < vh + 8; }
    g.save(); g.beginPath(); g.rect(0, 0, vw, vh); g.clip();
    LD.DUN.forEach(function (d) { var a = LD.xy(d[5]), p = P(a[0], a[1]); if (a[2] !== w || !inside(p) || d[0] === 2 || d[0] === 26 && !w) return; var done = d[6] === "p" ? sv(0x34) & d[7] : d[6] === "c" ? sv(0x3A) & d[7] : d[6] === "a" ? sv(0x85) >= 3 : 0, r = near ? 10 : 7.5; g.fillStyle = "#1a1008"; g.beginPath(); g.arc(p[0], p[1], r + 1.4, 0, 7); g.fill(); g.fillStyle = done ? "#58c860" : w ? "#8858c8" : "#e8a020"; g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.fill(); if (d[6] === "p") icon("pend" + { 4: 0, 2: 1, 1: 2 }[d[7]], p[0], p[1], r / 9); else if (d[6] === "c") icon("crystal", p[0], p[1], r / 9); else icon([25, 2], p[0], p[1], r / 10); });
    var ms = marks(w); ms.forEach(function (m) { var p = P(m.x, m.y); if (!inside(p)) return; var z = near ? 1.5 : 1, r = 6.4 * z; g.fillStyle = "#fffdf0"; g.strokeStyle = { h: "#d02828", f: "#d060b0", s: "#208848", c: "#a86818" }[m.k]; g.lineWidth = 1.5; g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.fill(); g.stroke(); icon(m.ic, p[0], p[1], m.s * z * 0.92); m.p = p; });
    if (lvl() >= 3) { var t = LD.xy(LD.STEP[step()][1]); if (t[2] === w) { var tp = P(t[0], t[1]), u = DK.pulse(16) * 3; g.strokeStyle = "#fff"; g.lineWidth = 3.4; g.beginPath(); g.arc(tp[0], tp[1], 11 + u, 0, 7); g.stroke(); g.strokeStyle = "#f02818"; g.lineWidth = 2; g.beginPath(); g.arc(tp[0], tp[1], 11 + u, 0, 7); g.stroke(); } }
    if (pos && pos.w === w) { var p = P(pos.x + 8, pos.y + 12), s = near ? 1.5 : 1.12; g.fillStyle = "rgba(255,240,120," + (0.45 + 0.3 * DK.pulse(18)) + ")"; g.beginPath(); g.arc(p[0], p[1], 12 * s, 0, 7); g.fill(); im(pic.link, p[0], p[1], 16 * s, 16 * s); }
    g.restore(); map.f = { x0: x0, y0: y0, k: k, ms: ms, vw: vw, vh: vh };
    if (near) { btn("whole", 250, 6, 64, 26, "ぜんたい"); btn("swap", 250, 36, 64, 26, w ? "光の世界" : "闇の世界", false, w ? null : "#7a5ab0"); if (look) btn("me", 250, 66, 64, 26, "リンクへ"); }
    else {
      DK.put("side" + w, 214, 0, 106, 214, function (c, W1, H1) { c.fillStyle = DK.grad(c, 0, 0, 0, H1, w ? ["#5a4488", "#33244f"] : ["#4fae5a", "#236b3a"]); c.fillRect(0, 0, W1, H1); c.fillStyle = "#1a1008"; c.fillRect(0, 0, 2, H1); c.fillStyle = GOLD; c.fillRect(2, 0, 1.4, H1); });
      DK.fitx(w ? "闇の世界" : "光の世界", 268, 7, 16, "#fff8d0", "center", 96, true); btn("close", 221, 29, 94, 28, "ちかくを見る"); btn("swap", 221, 61, 94, 26, w ? "光の世界へ" : "闇の世界へ", false, w ? null : "#7a5ab0");
      var left = LD.H.filter(function (h) { return !gotH(h); }).length; [["h", "かけら", "heart", 0.9], ["f", "妖精", "fairy", 0.55], ["s", "お店", "rupee", 0.9], ["c", "宝の洞窟", "chest", 0.85]].forEach(function (f, i) { var y = 104 + i * 27, on = save.show[f[0]]; DK.card(221, y, 94, 24, { c: on ? "#fff6cc" : "#0004", c2: on ? "#f4d880" : "#0006", line: on ? "#7a4a10" : "#0008", r: 12, key: "chip" + w, flat: true }); icon(f[2], 235, y + 12, f[3], on ? 1 : 0.55); DK.fitx(f[1], 249, y + (f[0] === "h" ? 2.5 : 6), f[0] === "h" ? 11 : 12, on ? INK : "#fff", "left", 60, true); if (f[0] === "h") DK.fitx("あと " + left, 249, y + 13, 9, on ? "#a02010" : "#ffe0c0", "left", 60); DS.hit("show:" + f[0], 221, y - 1, 94, 27); });
      DK.fitx("しるしを 出す", 268, 91, 10, "#fff8d0", "center", 94);
    }
    if (sel && sel.w === w) { var by = 166; board(6, by, near ? 308 : 204, 44, { c: "#fffbe8", c2: "#f4e0a0" }); icon(sel.ic, 24, by + 22, sel.s * 1.6); DK.fitx(sel.t, 42, by + 5, 13, "#8a2010", "left", near ? 262 : 160, true); DS.sysWrap(sel.d, 42, by + 20, near ? 264 : 162, 10, INK, 11.5); DS.hit("unsel", 6, by, near ? 308 : 204, 44); }
    else if (pos && pos.far) { board(6, 186, 150, 24); DK.fitx(pos.far + " にいる", 81, 191, 12, INK, "center", 140, true); }
    if (W.n < 64) { DK.tag("地図を かいています " + Math.floor(W.n / 64 * 100) + "%", 8, 8, { bg: "#000a", z: 10 }); }
  }
  function tapMap(x, y) {
    var f = map.f, b = null, bd = near ? 16 : 12; if (!f || x > f.vw || y > f.vh) return; f.ms.forEach(function (m) { if (!m.p) return; var d = Math.hypot(m.p[0] - x, m.p[1] - y); if (d < bd) { bd = d; b = m; } });
    if (b) { sel = Object.assign({ w: world() }, b); return; } if (sel) { sel = null; return; }
    look = [f.x0 + x / f.k, f.y0 + y / f.k]; near = true;
  }
  // ---- めいきゅう ----
  function chestCount(d) { var n = 0, all = 0; LV.rooms(d).forEach(function (r) { LV.chests(r).forEach(function (c) { all++; if (LV.flags(r) & c.bit) n++; }); }); return [all - n, all]; }
  function bit(d, lo) { var m = 0x8000 >> (d >> 1), w = sv(lo) | sv(lo + 1) << 8; return !!(w & m) || d <= 2 && !!(w & 0xC000); }
  function stoneBg() { DK.bg("stone", { key: "lttp", c: "#4a6a86", gap: "#24384c", bh: 20, bw: 40, seed: 4 }); }
  function dungList() {
    stoneBg(); board(6, 6, 308, 22); DK.fitx("迷宮の一らん　さわると 地図", 160, 10, 13, INK, "center", 296, true);
    LD.DUN.forEach(function (d, i) { var c = i % 3, r = i / 3 | 0, x = 6 + c * 103.4, y = 32 + r * 36, done = d[6] === "p" ? sv(0x34) & d[7] : d[6] === "c" ? sv(0x3A) & d[7] : d[6] === "a" ? sv(0x85) >= 3 : 0, w = i === 12 ? 308 : 101; DK.card(x, y, w, 33, { c: done ? "#e8f8c0" : G1, c2: done ? "#a8d870" : G2, line: "#6a4418", r: 5, key: "dl" }); var ic = d[6] === "p" ? "pend" + { 4: 0, 2: 1, 1: 2 }[d[7]] : d[6] === "c" ? "crystal" : i ? [25, 2] : "key"; icon(ic, x + 13, y + 16, ic === "key" ? 1 : 1.1, d[6] && !done ? 0.4 : 1); DK.fitx(d[1], x + 25, y + 4, 12, INK, "left", w - 28, true); var n = chestCount(d[0]); icon("chest", x + 32, y + 24, 0.7); DK.fitx("のこり " + n[0], x + 41, y + 18.5, 10, n[0] ? "#9a3010" : "#30702a", "left", w - 44, true); DS.hit("dun:" + d[0], x, y, w, 35); });
  }
  function floorName(f) { return f < 0 ? "B" + -f + "F" : f + 1 + "F"; }
  function dungeon() {
    var V = DS.V, inD = V.indoor && V.dung !== 255 && V.dung <= 26, d = dsel >= 0 ? dsel : inD ? V.dung : -1; if (d < 0) { if (V.indoor && LV.live && LV.live.room === V.room) return roomView(false); return dungList(); }
    if (big && inD) return roomView(true);
    var here = inD && (V.dung === d || V.dung <= 2 && d <= 2), info = LD.dun(d), fl = LV.floors(here ? V.dung : d), cur = here ? V.floor > 127 ? V.floor - 256 : V.floor : null, dd = here ? V.dung : d, i, g = DS.g; if (!fl.length) return dungList(); stoneBg();
    var fi = -1; for (i = 0; i < fl.length; i++) if (dfl >= 0 ? i === dfl : fl[i].f === cur) fi = i; if (fi < 0) for (i = 0; i < fl.length; i++) if (fl[i].f === 0) fi = i; if (fi < 0) fi = 0; var F = fl[fi], hasMap = bit(dd, 0x28), hasCom = bit(dd, 0x24), hasBig = bit(dd, 0x26);
    // 羊皮紙の地図
    DK.put("dmap", 42, 26, 190, 186, function (c, w, h) { c.save(); DK.rr(c, 0, 0, w, h, 5); c.clip(); DK.paint.paper(c, w, h, { seed: 12, c: "#f2dfae", c2: "#dfc48a" }); c.restore(); c.strokeStyle = "#6a4418"; c.lineWidth = 1.5; DK.rr(c, 0.8, 0.8, w - 1.6, h - 1.6, 5); c.stroke(); });
    var Z = 34, X0 = 52, Y0 = 34, shown = 0;
    F.rooms.forEach(function (r, k) {
      if (r === 15) return; var x = X0 + k % 5 * Z, y = Y0 + (k / 5 | 0) * Z, fg = LV.flags(r), seen = LV.seen(r), sh = LV.shape(dd, r), ph = seen ? LV.photo(r) : null, now = here && V.room === r, j; if (!sh) return;
      for (j = 0; j < 4; j++) { var on = seen & 8 >> j, X = x + (j & 1) * 17, Y = y + (j >> 1) * 17; if (!sh[j] || !on && !hasMap && !save.box) continue; if (ph && on) g.drawImage(ph, (j & 1) * 48, (j >> 1) * 48, 48, 48, X, Y, 17, 17); else { g.globalAlpha = on ? 1 : 0.8; g.imageSmoothingEnabled = false; g.drawImage(tint(sh[j], dd, r, j, on ? "#5a88b8" : "#b89a68"), X, Y, 17, 17); g.globalAlpha = 1; } }
      if (seen || hasMap || save.box) { shown++; g.strokeStyle = now ? "#f02818" : "#7a5426"; g.lineWidth = now ? 2 : 0.8; g.strokeRect(x + 0.5, y + 0.5, Z - 1, Z - 1); }
      if (save.box) { var cs = LV.chests(r).filter(function (c) { return !(fg & c.bit); }); cs.slice(0, 3).forEach(function (c, n) { icon(c.item === 0x24 ? "key" : c.item === 0x32 ? "bigkey" : c.item === 0x33 ? "map" : c.item === 0x25 ? "compass" : "chest", x + 8 + n * 9, y + 26, 0.62); }); if (cs.length > 3) DK.txt("+" + (cs.length - 3), x + 32, y + 2, 9, "#fff", "right", "#402008"); }
      if (info[3] === r && d !== 2 && (hasCom || save.box) && !(fg & 0x800)) { g.fillStyle = "#c01818"; g.beginPath(); g.arc(x + 25, y + 9, 6.5, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(x + 25, y + 8, 3.6, 0, 7); g.fill(); g.fillRect(x + 23, y + 10, 4, 2.6); g.fillStyle = "#c01818"; g.fillRect(x + 23.2, y + 7.2, 1.4, 1.6); g.fillRect(x + 25.6, y + 7.2, 1.4, 1.6); }
      if (now) im(pic.link, x + (V.lx & 511) / 512 * Z, y + (V.ly & 511) / 512 * Z, 13, 13);
    });
    if (!shown) DK.wrap("行った部屋が ここに 描きこまれます．迷宮の地図を 見つけると，部屋の形が ぜんぶ わかります．", 58, 92, 160, 12, "#6a4418", 17);
    // 左：階
    var fh = Math.min(26, 186 / fl.length); fl.forEach(function (f, n) { var y = 26 + n * fh; DK.card(4, y, 34, fh - 2, { c: n === fi ? "#ffe680" : "#3c5870", c2: n === fi ? "#f0b030" : "#2a4056", line: "#14202c", r: 3, key: "fl", flat: true }); DK.fitx(floorName(f.f), 21, y + fh / 2 - 7.5, 12, n === fi ? INK : "#fff", "center", 30, true); if (f.f === cur) { g.fillStyle = "#f02818"; g.beginPath(); g.arc(35, y + 4, 3, 0, 7); g.fill(); } DS.hit("fl:" + n, 0, y - 1, 41, fh); });
    // 上：名前
    board(4, 3, 312, 20, { r: 4 }); DK.fitx(info[1], 14, 6, 13, INK, "left", 170, true); if (!here || dsel >= 0) btn("dback", 238, 4, 74, 18, here ? "いまの所" : "一らん"); else DK.fitx(info[2] ? "主 " + (hasCom ? info[2] : "？") : "", 306, 6.5, 12, "#8a2010", "right", 120, true);
    // 右：持ち物
    var n = chestCount(d === 0 ? 0 : dd), kx = 274; board(236, 26, 80, 186); im(pic.key, kx - 18, 44, 10, 20); DK.num(here ? (sv(0x2F) === 255 ? 0 : sv(0x2F)) : "-", kx - 6, 36, 2.1, INK); DK.fitx("小さなカギ", kx, 55, 9, "#6a4418", "center", 72);
    [["bigkey", hasBig, "大きなカギ"], ["map", hasMap, "地図"], ["compass", hasCom, "コンパス"]].forEach(function (a, k) { var x = 249 + k * 26; g.fillStyle = a[1] ? "#fff8d8" : "#0002"; DK.rr(g, x - 11, 68, 23, 23, 4); g.fill(); icon(a[0], x + 0.5, 79.5, 1.15, a[1] ? 1 : 0.22); });
    im(pic.chest, kx - 18, 106, 20, 20); DK.num(n[0], kx - 4, 98, 2.1, n[0] ? "#a02010" : "#2a7a30"); DK.fitx("宝箱 のこり", kx, 117, 9, "#6a4418", "center", 72);
    btn("box", 240, 130, 72, 24, save.box ? "かくす" : "場所を見る", save.box); if (here) btn("room", 240, 157, 72, 24, "この部屋"); if (info[4]) btn("boss", 240, 184, 72, 24, "主のヒント", false, "#a83a28");
    if (showBoss) { board(46, 120, 182, 84, { c: "#fffbe8", c2: "#f4e0a0" }); DK.fitx(info[2] || info[1], 56, 126, 14, "#8a2010", "left", 160, true); DS.sysWrap(info[4], 56, 146, 162, 12, INK, 15); DS.hit("boss", 42, 26, 190, 186); }
  }
  var showBoss = false, tints = {};
  function tint(c, d, r, j, col) { var k = [d, r, j, col].join(); if (tints[k]) return tints[k]; var t = DK.mk(8, 8), g = t.getContext("2d"); g.drawImage(c, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = col; g.fillRect(0, 0, 8, 8); return (tints[k] = t); }
  function roomView(inD) {
    var V = DS.V, l = LV.live, g = DS.g; stoneBg(); if (l && l.room === V.room) {
      var seen = LV.seen(V.room, !inD), j, S = 206, X = 6, Y = 4; g.fillStyle = "#101820"; g.fillRect(X, Y, S, S); g.imageSmoothingEnabled = true; for (j = 0; j < 4; j++) if (seen & 8 >> j) g.drawImage(l.c, (j & 1) * 256, (j >> 1) * 256, 256, 256, X + (j & 1) * S / 2, Y + (j >> 1) * S / 2, S / 2, S / 2);
      var left = 0, cs = LV.chests(V.room).filter(function (c, i) { c.p = l.chests[i]; return inD || c.p && seen & 8 >> ((c.p.x > 255) + (c.p.y > 255) * 2); }), fg = LV.flags(V.room); cs.forEach(function (c, i) { if (fg & c.bit) return; left++; var p = c.p; if (!p || !(seen & 8 >> ((p.x > 255) + (p.y > 255) * 2)) && !save.box) return; var u = DK.pulse(20) * 2; g.strokeStyle = "#ffe040"; g.lineWidth = 2; g.beginPath(); g.arc(X + (p.x + (c.big ? 16 : 8)) / 512 * S, Y + (p.y + 8) / 512 * S, 8 + u, 0, 7); g.stroke(); });
      im(pic.link, X + (V.lx & 511) / 512 * S + 3, Y + (V.ly & 511) / 512 * S + 4, 16, 16); frame(X - 2, Y - 2, S + 4, S + 4);
      board(220, 4, 96, 206); DK.fitx("この部屋", 268, 12, 15, INK, "center", 88, true); im(pic.chest, 244, 54, 32, 32); DK.num(left, 266, 42, 3, left ? "#a02010" : "#2a7a30"); DK.fitx(cs.length ? left ? "宝箱が まだある" : "ぜんぶ あけた" : "宝箱は ない", 268, 74, 11, INK, "center", 88, true);
      if (inD) { im(pic.key, 244, 110, 14, 28); DK.num(sv(0x2F) === 255 ? 0 : sv(0x2F), 260, 100, 2.6, INK); DK.fitx("小さなカギ", 268, 128, 10, "#6a4418", "center", 88); } if (inD) btn("room", 226, 172, 84, 30, "階の地図"); else btn("dlist", 226, 172, 84, 30, "迷宮の一らん");
    } else { board(50, 80, 220, 40); DK.fitx("部屋を 書きうつしています…", 160, 92, 14, INK, "center", 200, true); if (inD) DS.hit("room", 0, 0, 320, 214); }
  }
  // ---- どうぐ ----
  var SLOT = function (i) { return i === 15 ? 0x0F : i; };
  function own(i) { if (i === 15) { var b = sv(0x0F); return b ? sv(0x1B + b) : 0; } if (i === 3) return sv(3) ? 1 : 0; return sv(i); }
  function canEquip() { var V = DS.V; if (V.mod === 0x0E) return "メニューを とじてから さわってね"; if (V.mod !== 7 && V.mod !== 9 && V.mod !== 0x0B || V.sub) return "いまは 持ち替えられません"; if (V.lstate || V.busyI || V.busyS || V.busyY & 0x40) return "動きが 終わってから さわってね"; if (V.cape || V.byrna) return "マントや杖を 止めてから さわってね"; return ""; }
  function equip(i, bottle) {
    var no = canEquip(); if (no) return say(no); var v = bottle ? sv(0x1B + bottle) : own(i); if (!v) return say(i === 3 ? "バクダンが ない" : "まだ 持っていない"); LV.equip(i, v, bottle); DS.buzz(12); DK.kick("eq"); say(LD.ITEM[i] + " に 持ちかえた！", 25);
  }
  function items() {
    var g = DS.g, V = DS.V; DK.bg("wood", { key: "lttp", c: ["#8a5a30", "#7d5029", "#946236"], line: "#4a2a10", n: 6 }); board(4, 4, 214, 206, { kind: "paper", c: "#f4e2b0" });
    for (var i = 0; i < 20; i++) { var x = 8 + i % 5 * 41.4, y = 8 + (i / 5 | 0) * 50, v = own(i), on = V.item === i + 1; DK.card(x, y, 39.4, 47, { c: on ? "#fff2a0" : v ? "#5c8f56" : "#c9b27e", c2: on ? "#f8b830" : v ? "#33613a" : "#b89e68", line: on ? "#d02818" : v ? "#1e3c20" : "#a08850", lw: on ? 2 : 1, r: 6, key: "it" + on, flat: !v }); if (v) { g.fillStyle = on ? "#0000" : "#0003"; DK.rr(g, x + 4, y + 3, 31.4, 30, 4); g.fill(); im(LV.icon(i, i === 0 ? v : v), x + 19.7, y + 18, 28, 28); var n = i === 3 ? sv(3) : i === 0 ? sv(0x37) : null; if (n !== null) DK.txt(n, x + 38, y + 21, 13, "#fff", "right", "#201008", 3); DK.fitx(NAME(i, v), x + 19.7, y + 35, 9, on ? INK : "#fff", "center", 37, true); } else DK.fitx("？", x + 19.7, y + 13, 16, "#9a824c", "center", 30, true); DS.hit("it:" + i, x, y, 41.4, 50); if (on) DK.tag("Y", x + 27, y - 1, { bg: "#d02818", z: 9, w: 13 }); }
    board(222, 4, 94, 74); DK.fitx("びん", 269, 7, 10, "#6a4418", "center", 80, true); for (i = 1; i < 5; i++) { var b = sv(0x1B + i), bx = 226 + (i - 1) * 21.8, sel1 = sv(0x0F) === i && V.item === 16; DK.card(bx, 20, 20.4, 52, { c: sel1 ? "#fff2a0" : b ? "#5c8f56" : "#c9b27e", c2: sel1 ? "#f8b830" : b ? "#33613a" : "#b89e68", line: sel1 ? "#d02818" : "#6a5430", r: 4, key: "bt", flat: true }); if (b) { im(LV.icon(15, b), bx + 10.2, 38, 19, 19); DK.fitx(["", "", "から", "体力", "魔法", "両方", "妖精", "ハチ", "金ハチ"][b] || "", bx + 10.2, 54, 9, sel1 ? INK : "#fff", "center", 19, true); DS.hit("bt:" + i, bx, 18, 21.8, 56); } }
    board(222, 82, 94, 58); [[25, sv(25)], [26, sv(26)], [27, sv(27) + 1], [20, sv(20)], [21, sv(21)], [22, sv(22)], [23, sv(23)]].forEach(function (e, k) { var ex = 235 + k % 4 * 22.6, ey = 97 + (k >> 2) * 26; g.fillStyle = "#3a5a40"; DK.rr(g, ex - 10, ey - 11, 20.6, 23, 3); g.fill(); if (e[1] && e[1] < 5) im(LV.icon(e[0], e[0] === 27 ? e[1] - 1 : e[1]), ex, ey, 18, 18); }); var hp = sv(0x2B) & 3; im(LV.icon(32, hp), 303, 123, 18, 18);
    board(222, 144, 94, 66); for (i = 0; i < 3; i++) icon("pend" + i, 243 + i * 26, 160, 1.15, sv(0x34) & [4, 2, 1][i] ? 1 : 0.2); [2, 16, 64, 32, 4, 1, 8].forEach(function (m, k) { icon("crystal", 230 + k * 13, 186, 0.8, sv(0x3A) & m ? 1 : 0.2); }); DK.fitx("クリスタル " + [1, 2, 4, 8, 16, 32, 64].filter(function (m) { return sv(0x3A) & m; }).length + " / 7", 269, 196, 10, INK, "center", 88, true);
  }
  function NAME(i, v) { return i === 4 && v === 1 ? "キノコ" : i === 12 && v === 1 ? "スコップ" : i === 15 ? "びん" : LD.ITEM[i]; }
  // ---- みちしるべ ----
  function hint() {
    var i = step(), s = LD.STEP[i], n = lvl(), g = DS.g, k; DK.bg("paper", { key: "lttpH", c: "#f4e2b0", c2: "#e2c685", seed: 21 }); board(8, 6, 304, 46, { c: "#2f7a44", c2: "#1c5230", line: GOLD }); g.fillStyle = "#0004"; DK.rr(g, 14, 11, 36, 36, 5); g.fill(); icon(s[2], 32, 29, s[2] === "key" ? 1.9 : 2); DK.fitx("つぎの目当て", 60, 10, 10, "#ffe890", "left", 160, true); DK.fitx(s[3], 60, 23, 19, "#fff", "left", 246, true);
    for (k = 0; k < 3; k++) { var y = 57 + k * 45, open = n > k, can = n === k; if (open) { board(8, y, 304, 42, { c: "#fffbe8", c2: "#fbedbe", flat: true }); num(k, 26, y + 21, true); DS.sysWrap(s[4 + k], 46, y + 7, 256, 12.5, INK, 15); } else { DK.card(8, y, 304, 42, { c: can ? "#e8b84a" : "#cdb27a", c2: can ? "#c88a20" : "#b89a60", line: can ? "#7a4a10" : "#a08850", r: 6, key: "env", flat: !can, more: function (c, w, h) { c.strokeStyle = "#0002"; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 0); c.lineTo(w / 2, h * 0.55); c.lineTo(w, 0); c.stroke(); } }); num(k, 26, y + 21, false); DK.fitx(can ? ["ちょっとだけ 聞く", "もうすこし 聞く", "くわしく 聞く"][k] : "先に 上の手紙を ひらこう", 160, y + 13, 14, can ? "#fff" : "#7a6030", "center", 220, true); if (can) DS.hit("hint", 8, y, 304, 45); } }
    if (n >= 3) btn("goto", 110, 193, 100, 20, "地図で 見る");
  }
  function num(k, x, y, on) { var g = DS.g; g.fillStyle = on ? "#c02818" : "#8a6428"; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); DK.num(k + 1, x, y - 6.5, 1.7, "#fff", { al: "center" }); }
  // ---- はじまり ----
  function title() {
    var W = LV.world(0), g = DS.g; LV.work(0); if (!W) { g.fillStyle = "#1c5230"; g.fillRect(0, 0, 320, 240); DK.fitx("ハイラルの地図を ひらいています…", 160, 110, 14, "#fff", "center", 300, true); return; }
    var t = DS.tick / 260, x = 1024 + Math.cos(t) * 560 - 480, y = 1024 + Math.sin(t * 1.3) * 600 - 360; g.imageSmoothingEnabled = true; g.drawImage(W.c, x, y, 960, 720, 0, 0, 320, 240); frame(2, 2, 316, 236);
    board(24, 168, 272, 58, { c: "#fffbe8", c2: "#f4e0a0" }); im(pic.link, 50, 197, 32, 32); DK.fitx("冒険が はじまると", 74, 176, 15, INK, "left", 212, true); DK.fitx("地図・迷宮・道具・みちしるべが ここに ひらきます", 74, 199, 11, INK, "left", 214);
  }
  function draw(g) {
    if (!LV.ready || !LV.on || !DS.V.sv) return title(); g.fillStyle = "#1a1008"; g.fillRect(0, 0, 320, 240); if (tab !== 0 && DS.tick % 3 === 0) LV.work(world()); [map, dungeon, items, hint][tab](); DK.tabs(TABS, tab, { on: "#ffe680", on2: "#f0b030", off: "#3a8a4a", off2: "#1f5f34", line: "#1a1008", inkOn: "#4a2800", inkOff: "#ffffff", bg: "#24180c", z: 13 }); toast();
  }
  function tap(id, x, y) {
    if (!LV.on || !LV.ready) return; if (!id) { if (tab === 0) tapMap(x, y); return; } var a = id.split(":"), n = +a[1];
    if (a[0] === "tab") { if (n === tab) { if (n === 0) { near = !near; look = null; } else if (n === 1) { dsel = dfl = -1; big = false; } } tab = n; sel = null; showBoss = false; }
    else if (id === "whole") { near = false; look = null; } else if (id === "close") { near = true; look = null; } else if (id === "me") { look = null; other = 0; } else if (id === "swap") { other ^= 1; sel = null; } else if (id === "unsel") sel = null;
    else if (a[0] === "show") { save.show[a[1]] = save.show[a[1]] ? 0 : 1; sel = null; keep(); } else if (id === "box") { save.box = save.box ? 0 : 1; keep(); } else if (a[0] === "dun") { dsel = n; dfl = -1; showBoss = false; } else if (id === "dback") { dsel = dfl = -1; showBoss = false; } else if (id === "dlist") dsel = 2; else if (a[0] === "fl") { dfl = n; } else if (id === "room") { big = !big; } else if (id === "boss") showBoss = !showBoss;
    else if (a[0] === "it") equip(n, n === 15 && sv(0x0F) ? sv(0x0F) : 0); else if (a[0] === "bt") equip(15, n); else if (id === "hint") { save.hint[step()] = lvl() + 1; keep(); DS.buzz(12); } else if (id === "goto") { var p = LD.xy(LD.STEP[step()][1]); tab = 0; look = [p[0], p[1]]; near = true; other = (pos ? pos.w : 0) ^ p[2]; }
  }
  DS.dbg = function () { return { ready: LV.ready, on: LV.on, pos: pos, step: step(), err: DS.err, ms: LV.ms, V: Object.assign({}, DS.V, { sv: null }), miss: Object.keys(DS.missing) }; };
  DS.start({ init: function () { LV.loadPhotos(); }, update: update, draw: draw, tap: tap });
})();
