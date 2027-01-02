/* 迷宮組曲 2画面目 ―― ガーランド城の絵本と楽譜
 *  いま   … いる部屋の全体図（本物の絵．こわした壁や開いた扉もその場で映る）．隠し扉・音符の箱・ハチ・はちみつ・お金箱・鍵の場所を「ぜんぶ／近くだけ／なし」で見せる
 *           城の外・店・番人・演奏の場面では，それぞれの絵に変わる
 *  城     … 外の扉と部屋のつながり，行った所，鍵・音符・はちみつ・ハチの取り残し．部屋をさわると その部屋の図を開く
 *  道具   … 12 の道具と，どこの店でいくらか，あといくら
 *  楽譜   … 集めた楽器と水晶玉
 * 読むだけ（書き込みなし）．番地は games/meikyuu/NOTES.md */
(function () {
  "use strict";
  var C = CASTLE, D = C.D, W = 320, tab = +(DS.q.get("tab") || 0), pick = null, look = +(DS.q.get("look") || 0), selItem = DS.q.get("item") ? +DS.q.get("item") : -1, near = DS.q.get("near") === "1";
  var INK = "#4a2412", SOFT = "#8c6238", RED = "#b02430", GOLD = "#d89a20", CREAM = "#fbf0d2", LINE = "#a8763c", GREEN = "#3c7a34", BLUE = "#2c5c98";
  var save = DS.load("meikyuu_ds", null) || { hint: 0, seen: {}, doors: {}, clear: 0 }, prev = null, sc = "title", got = null;
  if (DS.q.get("hint")) save.hint = +DS.q.get("hint");
  var HINT = ["ぜんぶ見せる", "近くだけ", "見せない"], ICON = { shop: "door", exit: "door", music: "music", bee: "bee", honey: "honey", key: "key" };
  function persist() { DS.save("meikyuu_ds", save); }
  // 行った部屋：下画面の覚え．消えていても，鍵か音符の箱を取った部屋は行ったことにする
  function been(k) { return !!save.seen[k] || k > 0 && k < 9 && DS.V.lmax > 0 && (C.keyDone(DS.V, k) || C.musicDone(DS.V, k)); }
  function txt(s, x, y, z, c, a) { DS.sys(s, x, y, z, c || INK, a); }
  function fit(s, x, y, z, c, a, w, b) { DK.fitx(s, x, y, z, c || INK, a, w, b); }

  // ---- 値が届くたび ----
  function update(V, first) {
    sc = C.scene(V); var k = V.room, d = false;
    if (sc === "room" && !save.seen[k]) { save.seen[k] = 1; d = true; }
    var fresh = !C.money(V) && !V.cry && !V.instr && !V.relic && !V.kd0 && !V.kd1 && !(V.taken || []).some(function (b) { return b; });
    for (var i = 0; i < 15; i++) if (V["i" + i]) fresh = false;
    if (sc === "out" && fresh && !first && prev && prev.sc === "title") { save.seen = {}; d = true; look = 0; }       // 新しく始めた
    if (sc !== "room") C.leave();
    if (prev && !first) {
      if (prev.sc === "room" && sc === "room" && prev.room === k) {
        if (!prev.dr1 && V.dr1) pop("door", "隠し扉が 出た！"); else if (!prev.dr0 && V.dr0 && !C.keyDone(V, k)) pop("door", "出口の扉が 出た！");
        if (prev.keyst === 0 && V.keyst === 1) pop("key", "鍵が 出た！"); if (prev.keyst === 1 && V.keyst === 2) pop("key", "鍵を 取った！");
        if (V.lmax > prev.lmax) pop("honey", "体力の わくが ふえた！"); if (!prev.beeOut && V.beeOut) pop("bee", "ハチが 出た！");
      }
      if (V.instr !== prev.instr && C.instruments(V) > prev.ins) pop("music", "音符の箱を 見つけた！");
      if (V.cry > prev.cry) pop("crystal", "水晶玉を 手に入れた！");
      for (i = 0; i < 15; i++) if (V["i" + i] && !prev["i" + i] && i !== 4 && i !== 7) { pop("it" + i, "手に入れた！"); break; }
      if (sc !== prev.sc && (sc === "room" || sc === "out" || sc === "boss" || sc === "song" || sc === "shop")) { look = 0; pick = null; }
      if (sc === "room" && prev.room !== k) { look = 0; pick = null; }
    }
    prev = { sc: sc, room: k, dr0: V.dr0, dr1: V.dr1, keyst: V.keyst, lmax: V.lmax, beeOut: V.beeOut, instr: V.instr, ins: C.instruments(V), cry: V.cry };
    for (i = 0; i < 15; i++) prev["i" + i] = V["i" + i];
    if (d) persist();
  }
  function pop(ic, s) { got = { ic: ic, s: s }; DK.kick("pop"); DS.buzz(25); }

  // ---- 地：えんじの布に，金の五線 ----
  function wave(x, y0) { return y0 + Math.sin(x / 320 * 6.2832 * 1.2 + 0.6) * 9; }
  function back() {
    DK.put("cover", 0, 0, 320, 240, function (g, w, h) {
      g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#7c2232", "#5a1424"]); g.fillRect(0, 0, w, h); var R = DK.rnd(5), i, x, y;
      g.globalAlpha = 0.1; g.strokeStyle = "#ffd890"; g.lineWidth = 0.8;
      for (y = 0; y < h + 20; y += 20) for (x = (y / 20 & 1) * 14; x < w + 20; x += 28) { g.beginPath(); g.arc(x, y, 6, 0, 6.3); g.moveTo(x - 9, y); g.quadraticCurveTo(x, y - 12, x + 9, y); g.quadraticCurveTo(x, y + 12, x - 9, y); g.stroke(); }
      g.globalAlpha = 0.06; g.fillStyle = "#000"; for (x = 0; x < w; x += 1.4) g.fillRect(x, 0, 0.4, h); g.globalAlpha = 0.55; g.strokeStyle = "#e8b850"; g.lineWidth = 0.5;
      for (i = 0; i < 5; i++) { g.beginPath(); for (x = 0; x <= w; x += 4) g[x ? "lineTo" : "moveTo"](x, wave(x, 2 + i * 4.4)); g.stroke(); g.beginPath(); for (x = 0; x <= w; x += 4) g[x ? "lineTo" : "moveTo"](x, wave(x + 90, 196 + i * 4.4)); g.stroke(); }
      g.globalAlpha = 1; g.fillStyle = DK.rad(g, w / 2, h / 2, 90, 220, ["rgba(0,0,0,0)", "rgba(30,0,10,.5)"]); g.fillRect(0, 0, w, h);
    });
  }
  // 絵本のページ：金のふちと，かどの飾り
  function page(x, y, w, h, key) {
    DK.card(x, y, w, h, { kind: "paper", c: CREAM, c2: "#f0dcae", stain: "#d8a860", line: "#c8942c", lw: 1.4, r: 4, in: 1.6, seed: w + h, key: "pg" + (key || ""), more: function (g, w, h) {
      g.strokeStyle = "#d8ac58"; g.lineWidth = 0.6; DK.rr(g, 4, 4, w - 8, h - 8, 3); g.stroke(); g.fillStyle = "#c8942c";
      [[4, 4], [w - 4, 4], [4, h - 4], [w - 4, h - 4]].forEach(function (p) { g.save(); g.translate(p[0], p[1]); g.rotate(0.785); g.fillRect(-2.2, -2.2, 4.4, 4.4); g.restore(); });
    } });
  }
  function title(a, b, x, y, w) {        // 見出しの帯
    var g = DS.g; g.fillStyle = DK.grad(g, 0, y, 0, y + 25, ["#a83040", "#7c1c2c"]); g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w - 4, y + 12.5); g.lineTo(x + w, y + 25); g.lineTo(x, y + 25); g.lineTo(x + 4, y + 12.5); g.closePath(); g.fill();
    g.fillStyle = "#f0c868"; g.fillRect(x + 4, y + 1.6, w - 8, 0.6); g.fillRect(x + 4, y + 22.8, w - 8, 0.6);
    fit(a, x + w / 2, y + 3.5, 7.5, "#f8d890", "center", w - 14); fit(b, x + w / 2, y + 11.5, 10, "#fffaf0", "center", w - 13, true);
  }
  function note(x, y, s, c, rot) { var g = DS.g; g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(s, s); g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, 2.6, 1.9, -0.4, 0, 6.3); g.fill(); g.fillRect(1.7, -8.5, 0.9, 8.5); g.beginPath(); g.moveTo(1.7, -8.5); g.quadraticCurveTo(6, -6.5, 4.6, -2.8); g.quadraticCurveTo(5, -5.6, 2.4, -6); g.closePath(); g.fill(); g.restore(); }
  function clef(x, y, s, c) {       // ト音記号（y は下から 2 本めの線）
    var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = c; g.fillStyle = c; g.lineCap = "round"; g.lineWidth = 1.7; g.beginPath(); g.moveTo(1, 1); g.bezierCurveTo(-3, 2, -4, -5, 1.5, -5.4); g.bezierCurveTo(7.5, -5.6, 8, 5, 0.6, 5.2); g.bezierCurveTo(-8.6, 5, -9, -6, -3, -11); g.bezierCurveTo(2, -15, 5, -19, 3.6, -24); g.bezierCurveTo(2.6, -27.5, -1.6, -25, -1.4, -18); g.lineTo(2, 10); g.bezierCurveTo(2.4, 14.6, -3.4, 15.4, -4.2, 12); g.stroke(); g.beginPath(); g.arc(-3.2, 11.6, 1.8, 0, 6.3); g.fill(); g.restore();
  }
  function icon(n, x, y, s, o) { if (!DK.sticker(n, x, y, s, Object.assign({ edge: 1.2 }, o))) DS.rect(x - 3, y - 3, 6, 6, GOLD); }
  function wrap(s, x, y, w, z, c) { return DS.sysWrap(s, x, y, w, z, c || INK, z + 2.5) * (z + 2.5); }

  // ---- 体力とお金 ----
  function status(V, x, y, w) {
    var g = DS.g, n = Math.max(4, Math.ceil(V.lmax / 8)), f = V.life / 8, i, q = Math.min(11, w / 8);
    for (i = 0; i < n; i++) { var hx = x + 5 + (i % 8) * q, hy = y + 5 + (i >> 3) * 9.5, on = Math.max(0, Math.min(1, f - i)); heart(g, hx, hy, "#e0c08c"); if (on > 0) heart(g, hx, hy, V.life <= 8 && DS.tick % 10 < 5 ? "#ff7060" : "#d02c3c", on); }
    var yy = y + 12 + (n > 8 ? 9 : 0); DK.artc("coin", x + 7, yy + 6, 0.67); DK.num(C.money(V), x + 17, yy + 1, 1.33, INK); txt("ドル", x + 20 + String(C.money(V)).length * 10.7, yy + 3, 9, SOFT);
    if (V.shield) { DK.artc("bee", x + w - 15, yy + 6, 0.67); txt("×" + V.shield, x + w, yy + 3, 8, SOFT, "right"); }
    return yy + 14;
  }
  function heart(g, x, y, c, part) { g.save(); if (part < 1) { g.beginPath(); g.rect(x - 5, y - 5, 10 * part, 10); g.clip(); } g.fillStyle = c; g.beginPath(); g.moveTo(x, y + 3.8); g.bezierCurveTo(x - 6, y - 0.5, x - 3.6, y - 4.4, x, y - 1.8); g.bezierCurveTo(x + 3.6, y - 4.4, x + 6, y - 0.5, x, y + 3.8); g.fill(); g.restore(); }
  function hintBtn(x, y, w, z) {
    var g = DS.g, i, q; if (z) { lens(x + w - 22, y - 1.5, near); w -= 26; } q = w / 3; txt("ヒント", x, y - 11, 8, SOFT); fit(HINT[save.hint], x + 27, y - 11, 8, RED, "left", 58, true);
    DK.rr(g, x, y, w, 15, 7.5); g.fillStyle = "#c8a068"; g.fill(); DK.rr(g, x + save.hint * q + 1, y + 1, q - 2, 13, 6.5); g.fillStyle = DK.grad(g, 0, y, 0, y + 15, ["#c03848", "#8c2030"]); g.fill();
    for (i = 0; i < 3; i++) { var c = i === save.hint ? "#fff0c0" : "#6c4420", cx = x + q * (i + 0.5), cy = y + 7.5; if (i === 2) { g.strokeStyle = c; g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx - 5, cy - 1); g.quadraticCurveTo(cx, cy + 4, cx + 5, cy - 1); g.stroke(); } else { g.strokeStyle = c; g.lineWidth = 1.1; g.beginPath(); g.moveTo(cx - 6, cy); g.quadraticCurveTo(cx, cy - 6, cx + 6, cy); g.quadraticCurveTo(cx, cy + 6, cx - 6, cy); g.stroke(); g.fillStyle = c; g.beginPath(); g.arc(cx, cy, i ? 1 : 2, 0, 6.3); g.fill(); if (i) { g.setLineDash([1, 2]); g.beginPath(); g.arc(cx, cy, 6.6, 0, 6.3); g.stroke(); g.setLineDash([]); } } DS.hit("hint:" + i, x + i * q, y - 3, q, 21); }
  }
  function arrow(g, x, y, a, s, c) { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.fillStyle = c; g.beginPath(); g.moveTo(9, 0); g.lineTo(-1, -6.5); g.lineTo(-1, -2.5); g.lineTo(-9, -2.5); g.lineTo(-9, 2.5); g.lineTo(-1, 2.5); g.lineTo(-1, 6.5); g.closePath(); g.fill(); g.restore(); }

  // ---- 地図の額ぶち．draw(g, s) は 512×480 の座標で描く ----
  var MX = 11, MY = 11, MW = 205, MH = 192;
  function framed(cv, cx, cy, zoom, fn) {
    var g = DS.g, s = zoom ? 0.8 : 0.4, w = MW / s, h = MH / s, ox = zoom ? Math.max(0, Math.min(512 - w, cx - w / 2)) : 0, oy = zoom ? Math.max(0, Math.min(480 - h, cy - h / 2)) : 0;
    DS.rect(MX - 2, MY - 2, MW + 4, MH + 4, "#c8942c"); DS.rect(MX - 1, MY - 1, MW + 2, MH + 2, "#3c1c10");
    g.save(); g.beginPath(); g.rect(MX, MY, MW, MH); g.clip(); g.imageSmoothingEnabled = !zoom; g.drawImage(cv, ox, oy, w, h, MX, MY, MW, MH); g.imageSmoothingEnabled = false;
    fn(g, s, function (x) { return MX + (x - ox) * s; }, function (y) { return MY + (y - oy) * s; }); g.restore();
  }
  function lens(x, y, on) { var g = DS.g; DK.rr(g, x, y, 22, 18, 4); g.fillStyle = on ? "#a83040" : "#6c3020"; g.fill(); g.strokeStyle = "#d8a440"; g.lineWidth = 1; g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.arc(x + 9.5, y + 8, 4.2, 0, 6.3); g.moveTo(x + 12.6, y + 11); g.lineTo(x + 16.5, y + 14.8); g.stroke(); g.fillStyle = "#f0d088"; g.fillRect(x + 7.3, y + 7.4, 4.4, 1.2); if (!on) g.fillRect(x + 8.9, y + 5.8, 1.2, 4.4); DS.hit("zoom", x - 2, y - 4, 28, 26); }
  function me(V, x, y, s) { var g = DS.g, p = DK.pulse(22); g.strokeStyle = "rgba(255,255,255," + (0.9 - p * 0.6) + ")"; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y - 4 * s, 9 + p * 5, 0, 6.3); g.stroke(); DK.sticker((DS.tick >> 2) & 1 ? "me" : "me2", x, y - 4 * s, s < 1 ? 0.67 : 1, { edge: 1.1, flip: 0, flat: 1 }); }

  // ---- 部屋 ----
  function secretMark(g, s, o, x, y, on) {
    var p = DK.pulse(24), n = ICON[o.t], big = near || s > 0.6;
    if (o.t === "way" || o.t === "store" || o.t === "boss") {
      var r = big ? 8 : 6; if (x < MX + MW + 3) { x = Math.max(MX + 7, Math.min(MX + MW - 8, x)); y = Math.max(MY + 7, Math.min(MY + MH - 8, y)); } g.fillStyle = "#2c1008"; g.beginPath(); g.arc(x, y, r + 1, 0, 6.3); g.fill(); g.fillStyle = o.t === "way" ? "#e8a828" : o.t === "store" ? "#e05888" : o.done ? "#58a040" : "#8048c0"; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill();
      if (o.t === "way") arrow(g, x, y, o.x <= 1 ? 3.14 : o.x >= 30 ? 0 : o.y <= 1 ? -1.57 : 1.57, 0.5 * r / 6, "#fff"); else DK.bold(o.t === "store" ? "$" : "!", x, y - r * 0.78, r * 1.5, "#fff", "center");
      if (on) { g.strokeStyle = "#fff"; g.lineWidth = 2.6; g.beginPath(); g.arc(x, y, r + 3 + p * 1.5, 0, 6.3); g.stroke(); g.strokeStyle = RED; g.lineWidth = 1.4; g.stroke(); } return;
    }
    g.save(); if (o.done) g.globalAlpha = 0.45; else { g.fillStyle = DK.rad(g, x, y, 0, 11, ["rgba(255,240,150," + (0.55 + 0.35 * p) + ")", "rgba(255,220,90,0)"]); g.fillRect(x - 11, y - 11, 22, 22); }
    if (o.t === "shop" || o.t === "exit") { DK.sticker("door", x, y + (s > 0.6 ? 8 * s : 3), big ? 0.8 : 0.5, { edge: 1.1, color: o.t === "shop" ? "#ffe060" : "#fff", flat: 1 }); }
    else DK.sticker(n, x, y, big ? 1 : 0.67, { edge: 1.1, flat: 1 });
    g.restore(); if (o.done) { g.strokeStyle = "#fff"; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x - 1, y + 3.4); g.lineTo(x + 5, y - 4); g.stroke(); g.strokeStyle = "#38a030"; g.lineWidth = 1.5; g.stroke(); }
    else if ((DS.tick + o.x * 7) % 44 < 7) DK.glint(x + 5, y - 5, 5, "#fff");
    if (on) { g.strokeStyle = "#fff"; g.lineWidth = 2.6; g.beginPath(); g.arc(x, y + (o.t === "shop" || o.t === "exit" ? 3 : 0), 10.5 + p * 1.5, 0, 6.3); g.stroke(); g.strokeStyle = RED; g.lineWidth = 1.4; g.stroke(); }
  }
  function foe(g, a, x, y, s, inner) { var im = DS.img.foe; if (!im || !im.width) return; g.drawImage(im, (a.a & 15) * 16, ((a.a >> 4) + (inner ? 7 : 0)) * 16, 16, 16, x, y, 16 * s, 16 * s); }
  function goal(V, L, k) {         // いまの目あて
    var o = pick && L.filter(function (q) { return q.t === pick.t && q.x === pick.x && q.y === pick.y; })[0]; if (o) return o;
    var by = function (t) { return L.filter(function (q) { return q.t === t && !q.done; })[0]; }, ex = L.filter(function (q) { return q.t === "exit"; })[0];
    if (V.keyst >= 2 && ex) return ex; if (by("key")) return by("key");
    var x = C.px(V) / 16, y = C.py(V) / 16; var H = L.filter(function (q) { return !q.done && q.t !== "exit" && q.t !== "way" && q.t !== "store" && q.t !== "boss"; }); if (!H.length) H = L.filter(function (q) { return !q.done; }); return H.sort(function (a, b) { return Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y); })[0] || ex;
  }
  function meter(ic, x, y, w, v, m, lab) {
    var g = DS.g, i, ok = v >= m; if (ic) DK.artc(ic, x + 6, y + 6, 0.67); else if (lab === "壁") { DS.rect(x + 1, y + 2, 10, 3.6, "#b85838"); DS.rect(x + 1, y + 6.4, 4.5, 3.6, "#b85838"); DS.rect(x + 6.3, y + 6.4, 4.7, 3.6, "#d07850"); } else { g.drawImage(DS.img.foe, 14 * 16, 16, 16, 16, x, y, 12, 12); }
    DK.rr(g, x + 14, y + 3, w - 38, 6.5, 3); g.fillStyle = "#d8b880"; g.fill(); if (v) { DK.rr(g, x + 14, y + 3, Math.max(6, (w - 38) * Math.min(1, v / m)), 6.5, 3); g.fillStyle = ok ? "#58a040" : GOLD; g.fill(); }
    txt(Math.min(v, m) + "/" + m, x + w, y + 1.5, 9, ok ? GREEN : INK, "right");
  }
  function drawRoom(g, V, k, live) {
    back(); page(4, 4, 312, 206); var R = 224, w = 85, nm = C.NAME[k] || ["", ""], cv = C.room(V, k, live), L = C.secrets(V, k, live), r = D.rooms[k], coins = live && V.map ? null : C.coins(V, k), x0 = C.px(V) + 8, y0 = C.py(V) + 12, t = live && save.hint === 0 ? goal(V, L, k) : null, zoom = near && live, close = 0, shown = [], i;
    if (!cv) return; if (!live) t = pick && L.filter(function (q) { return q.t === pick.t && q.x === pick.x && q.y === pick.y; })[0];
    if (live) { var kp = C.keyAt(V); L.forEach(function (o) { if (o.t === "key" && kp) { o.x = kp[0]; o.y = kp[1]; } }); }
    framed(cv, x0, y0, zoom, function (g, s, fx, fy) {
      if (!zoom) { g.fillStyle = "rgba(20,8,20,.12)"; g.fillRect(MX, MY, MW, MH); }
      // お金箱
      if (save.hint === 0) r.coin.forEach(function (c) { if (live && V.map ? !still(c) : C.taken(V, c[0], c[1])) return; var x = fx(c[0] * 16 + 8), y = fy(c[1] * 16 + 8), q = zoom ? 5 : 2.5; DS.rect(x - q, y - q, q * 2, q * 2, "rgba(255,216,64,.42)"); g.fillStyle = (DS.tick + c[0] * 3 + c[1] * 5) % 30 < 5 ? "#fff" : "#ffe050"; g.beginPath(); g.arc(x, y, zoom ? 2.6 : 1.4, 0, 6.3); g.fill(); });
      if (live) C.actors(V).forEach(function (a) { foe(g, a, fx(a.x), fy(a.y), s, k >= 8); });
      if (t) { var tx = fx(t.x * 16 + 8), ty = fy(t.y * 16 + 8); if (live) { g.strokeStyle = "rgba(255,248,200,.9)"; g.lineWidth = 1.5; g.setLineDash([2, 3.5]); g.lineDashOffset = -DS.tick / 2; g.beginPath(); g.moveTo(fx(x0), fy(y0)); g.lineTo(tx, ty); g.stroke(); g.setLineDash([]); } }
      L.forEach(function (o) {
        var x = fx(o.x * 16 + 8), y = fy(o.y * 16 + 8), dist = Math.hypot(o.x * 16 + 8 - x0, o.y * 16 + 8 - y0);
        if (save.hint === 0 || o.t === "key" && V.keyst === 1 || o.done && live || o.t === "store") { secretMark(g, s, o, x, y, t && t === o); shown.push(o); DS.hit("sec:" + o.t + ":" + o.x + ":" + o.y, x - 9, y - 9, 18, 18); }
        else if (save.hint === 1 && !o.done && live && dist < 104 && o.t !== "way") { // 近くだけ：場所をぼかして，音符で におわせる
          var qx = fx((Math.floor(o.x / 3) * 3 + 1.5) * 16), qy = fy((Math.floor(o.y / 3) * 3 + 1.5) * 16), a = 1 - dist / 130; close = Math.max(close, a);
          g.fillStyle = DK.rad(g, qx, qy, 2, 62 * s, ["rgba(255,236,140," + (0.65 * a) + ")", "rgba(255,220,90,0)"]); g.fillRect(qx - 40, qy - 40, 80, 80);
          for (var j = 0; j < 3; j++) { var u = ((DS.tick / 26 + j / 3) % 1); g.globalAlpha = (1 - u) * a + 0.1; note(qx + Math.sin(u * 6 + j * 2) * 8 + (j - 1) * 9, qy + 8 - u * 24, 1.1, ["#fff", "#ffe860", "#ffb0c0"][j], 0.2); } g.globalAlpha = 1;
        }
      });
      if (live) me(V, fx(x0), fy(y0), s);
    });
    if (!live) { DK.btn("back", MX + 4, MY + MH - 22, 52, 18, "もどる", false, { z: 10, c: "#a83040", c2: "#7c1c2c" }); }
    title(nm[0], nm[1], R, 10, w); var y;
    if (live) { y = status(V, R, 39, w) + 3; } else { y = 42; }
    DS.rect(R, y - 1, w, 0.6, LINE);
    if (live && r.key && !C.keyDone(V, k) && V.keyst < 2) {
      if (V.keyst === 0) { txt("鍵を出すには", R, y + 2, 9, RED); meter("coin", R, y + 13, w, V.got, 4); meter(null, R, y + 25, w, V.brk, 15, "壁"); txt("か", R + w / 2, y + 34.5, 7, SOFT, "center"); meter(null, R, y + 40, w, V.kill, 5, "敵"); y += 55; }
      else { icon("key", R + 10, y + 14, 1); wrap("鍵が 出た！\n取りに行こう", R + 23, y + 5, w - 22, 9, RED); y += 30; }
    } else if (live && r.key) { icon("key", R + 10, y + 13, 0.9, { flat: 1 }); wrap(C.keyDone(V, k) && V.keyst < 2 ? "鍵は もう\n取ってある" : "鍵を 取った！\n出口の扉へ", R + 22, y + 4, w - 21, 9, GREEN); y += 29; }
    else if (!live || r.out.length) { var left = L.filter(function (o) { return !o.done && /music|bee|honey/.test(o.t); }).length; if (!live) { txt("取り残し", R, y + 2, 9, SOFT); txt(left + " 個", R + w, y + 2, 9, left ? RED : GREEN, "right"); txt("お金箱", R, y + 14, 9, SOFT); txt(C.coins(V, k).length + " 個", R + w, y + 14, 9, INK, "right"); y += 28; } else y -= 3; }
    if (live && !r.key) y += 3; else DS.rect(R, y - 1, w, 0.6, LINE); y += 2;
    if (save.hint === 0) {
      if (t) { if (ICON[t.t]) icon(ICON[t.t], R + 9, y + 13, t.t === "shop" || t.t === "exit" ? 0.6 : 0.8, { flat: 1 }); else if (t.t === "boss") DK.artc("boss" + t.b, R + 9, y + 13, 0.5); else secretMark(g, 0.4, { t: t.t, x: t.x, y: t.y }, R + 9, y + 13, false); fit(t.name, R + 21, y + 2, 9, RED, "left", w - 21, true); if (live) { var dx = t.x * 16 + 8 - x0, dy = t.y * 16 + 8 - y0, m = Math.round(Math.hypot(dx, dy) / 16); arrow(g, R + 29, y + 19, Math.atan2(dy, dx), 0.72, RED); txt(m < 2 ? "ここ！" : "あと " + m + " 歩", R + 41, y + 14.5, 8.5, INK); } wrap(t.how, R, y + 28, w, 8.5, INK); }
      else wrap(L.length && L.every(function (o) { return o.done || o.t === "way" || o.t === "store"; }) ? "この部屋の 隠し物は 全部 見つけた！" : live && !L.length ? exitsText(V, k) : "図の しるしを さわると 出し方が 出る", R, y + 4, w, 9, INK);
    } else if (save.hint === 1 && live) {
      if (close) { for (i = 0; i < 5; i++) note(R + 10 + i * 16, y + 18 - Math.sin(DS.tick / 4 + i) * 2, 1.2, i < Math.ceil(close * 5) ? RED : "#dcc090", 0.1); fit(close > 0.7 ? "すぐ そばに 何かある！" : "この近くに 何かある…", R, y + 25, 8.5, RED, "left", w); } else wrap("近づくと 音符が まいあがって 教える", R, y + 4, w, 9, SOFT);
    } else wrap("隠し物は 見せていない．自分で さがそう", R, y + 4, w, 9, SOFT);
    hintBtn(R, 189, w, live);
    function still(c) { var a = C.liveTiles(V, k), v = a ? a[c[1] * 32 + c[0]] : 1; return a ? v >= 0x18 : !C.taken(V, c[0], c[1]); }
  }
  function exitsText(V, k) { var r = D.rooms[k], a = {}; r.out.forEach(function (o) { var n = o[2] === 0 ? "城の外" : (C.NAME[o[2]] || ["", "?"])[1]; if (o[6]) n = "番人"; a[n] = 1; }); return DS.tr("つながる所") + "\n" + Object.keys(a).map(function (n) { return "・" + DS.tr(n); }).join("\n"); }

  // ---- 城の外の扉 ----
  // [x, y, 升目, 店か, 行き先, …] → 入り方と行き先の言葉
  function door(V, o) {
    var need = o[2] === 0x1F ? "のこぎり" : o[2] === 2 || o[2] === 3 ? "ハンマー" : "", okay = need === "" || (need === "のこぎり" ? V.i2 : V.i6), k = o[4], t = "room", to = "", b = 0, hid = o[2] === 2 || o[2] === 3;
    if (o[3]) { t = "shop"; to = "魔法使いの 店"; }
    else if (o[7]) { b = { 21: 1, 26: 3, 13: 7 }[o[0]] || 1; t = "boss"; to = "番人の部屋"; }
    else if (o[0] === 18 && o[1] === 4) { t = "demon"; to = V.cry >= 6 ? "魔人の間" : "水晶玉 6つで 魔人の間"; }
    else if (!k) { t = "trap"; to = "わな．下へ 落ちる"; if (o[0] === 5 && all(V)) { t = "room"; k = 12; } else if (o[0] === 27 && all(V) && V.relic) { t = "room"; k = 13; } }
    if (t === "room") to = (C.NAME[k] || ["", ""])[1];
    return { x: o[0], y: o[1], t: t, k: k, b: b, need: need, ok: !!okay, to: to, hid: hid };
  }
  function all(V) { for (var i = 0; i < 15; i++) if (!V["i" + i]) return false; return true; }
  function doors(V) { return D.outer.map(function (o) { return door(V, o); }); }
  function doorMark(g, V, d, x, y, on, s) {
    var known = save.hint === 0 || d.t === "room" && been(d.k) || !d.hid, done = d.t === "room" && d.k < 9 && C.keyDone(V, d.k) || d.t === "boss" && C.crystal(V, d.b); if (!known) return;
    s = s || 1; var c = d.t === "room" ? (done ? "#58a040" : "#e8a828") : d.t === "shop" ? "#e05888" : d.t === "boss" ? (done ? "#58a040" : "#8048c0") : d.t === "demon" ? "#202040" : "#786858", tell = save.hint === 0 || been(d.k) || d.t !== "trap";
    if (!tell) c = "#e8a828"; g.save(); if (!d.ok) g.globalAlpha = 0.75; g.fillStyle = "#2c1008"; g.beginPath(); g.arc(x, y, 7.6 * s, 0, 6.3); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, 6.6 * s, 0, 6.3); g.fill(); g.restore();
    var L = d.t === "room" && d.k < 9 ? String(C.MOVE.indexOf(d.k) + 1) : d.t === "shop" ? "$" : d.t === "boss" ? "!" : d.t === "demon" ? "魔" : d.t === "trap" && tell ? "×" : "♪"; DK.bold(L, x, y - 5 * s, 10 * s, "#fff", "center");
    if (!d.ok) { g.fillStyle = "#f8e8c0"; g.strokeStyle = "#402010"; g.lineWidth = 0.7; g.beginPath(); g.arc(x + 6 * s, y + 5 * s, 3.4, 0, 6.3); g.fill(); g.stroke(); DS.rect(x + 6 * s - 1.7, y + 5 * s - 0.4, 3.4, 2.6, "#a04010"); g.beginPath(); g.arc(x + 6 * s, y + 5 * s - 0.6, 1.2, 3.14, 6.28); g.stroke(); }
    if (on) { g.strokeStyle = "#fff"; g.lineWidth = 2.4; g.beginPath(); g.arc(x, y, 10 + DK.pulse(18) * 2, 0, 6.3); g.stroke(); g.strokeStyle = RED; g.lineWidth = 1.2; g.stroke(); }
  }
  function near1(V, L) { var x = C.px(V) / 16, y = C.py(V) / 16; return L.slice().filter(function (d) { return save.hint === 0 || !d.hid; }).sort(function (a, b) { return Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y); })[0]; }
  function drawOut(g, V) {
    back(); page(4, 4, 312, 206); var R = 224, w = 85, L = doors(V), x0 = C.px(V) + 8, y0 = C.py(V) + 12, t = pick && pick.t === "d" ? L.filter(function (d) { return d.x === pick.x && d.y === pick.y; })[0] : near1(V, L), im = DS.img.out; if (!im || !im.width) return;
    framed(im, x0, y0, near, function (g, s, fx, fy) {
      L.forEach(function (d) { var x = fx(d.x * 16 + 8), y = fy(d.y * 16 + 8); doorMark(g, V, d, x, y, d === t, near ? 1.4 : 1); DS.hit("door:" + d.x + ":" + d.y, x - 9, y - 9, 18, 18); });
      me(V, fx(x0), fy(y0), s);
    });
    title("序曲", "ガーランド城", R, 10, w); var y = status(V, R, 39, w) + 3; DS.rect(R, y - 1, w, 0.6, LINE);
    if (t) doorInfo(g, V, t, R, y + 3, w);
    hintBtn(R, 189, w, true);
  }
  function doorInfo(g, V, d, R, y, w) {
    var spoil = save.hint === 0 || been(d.k) || d.t !== "trap" && !d.hid; doorMark(g, V, d, R + 9, y + 9, false, 1.1); fit(d.t === "room" && d.k < 9 ? C.NAME[d.k][0] : d.t === "shop" ? "店" : d.t === "boss" ? "番人" : "扉", R + 21, y, 8.5, SOFT, "left", w - 21); fit(spoil ? d.to : "？？？", R + 21, y + 10, 10, RED, "left", w - 21, true); y += 25;
    if (d.need) { txt((d.hid ? "見えない扉．" : "窓．"), R, y, 9); y += 11; fit(d.ok ? "{}で はいれる".replace("{}", d.need) : "{}が いる".replace("{}", d.need), R, y, 9, d.ok ? GREEN : RED, "left", w); y += 13; } else { txt("上を押すと はいる", R, y, 9); y += 13; }
    if (d.t === "room" && D.rooms[d.k]) { var bx = badges(V, d.k); bx.forEach(function (b, i) { DK.artc(b[0], R + 8 + i * 17, y + 8, b[0] === "door" ? 0.45 : 0.8, { a: 1 }); if (b[1]) tick(g, R + 11 + i * 17, y + 13); else { g.fillStyle = "rgba(251,240,210,.55)"; g.fillRect(R + i * 17, y, 16, 17); } }); DK.btn("look:" + d.k, R, y + 21, w, 17, "中を のぞく", false, { z: 9.5, c: "#a83040", c2: "#7c1c2c" }); }
    else if (d.t === "boss") { if (d.b === 1 && !(C.has(V, 0) && V.i3)) wrap("ばねのくつと ちぢみ薬を そろえるまで 番人は いない", R, y, w, 8.5, SOFT); else wrap(C.crystal(V, d.b) ? "たおした！ 水晶玉を 手に入れた" : "シャボン玉 " + C.hits(V, C.bossMax(V, d.b)) + "発で たおせる", R, y, w, 9, C.crystal(V, d.b) ? GREEN : INK); }
    else if (d.t === "shop") { var id = { 13: 2, 16: 3, 17: 11 }[d.x], it = C.SHOP[id][2]; DK.artc("it" + it, R + 10, y + 12, 1.2); fit(C.ITEM[it][0], R + 23, y + 3, 9, INK, "left", w - 23); txt(C.has(V, it) ? "持っている" : D.shops[id][0] ? D.shops[id][0] + "ドル" : "ただ！", R + 23, y + 14, 9, C.has(V, it) ? GREEN : RED); }
  }
  function tick(g, x, y) { g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 3.4, y); g.lineTo(x - 1, y + 2.6); g.lineTo(x + 4, y - 3.4); g.stroke(); g.strokeStyle = GREEN; g.lineWidth = 1.7; g.stroke(); }
  function badges(V, k) { var r = D.rooms[k], a = []; if (r.key) a.push(["key", C.keyDone(V, k)]); if (r.music) a.push(["music", C.musicDone(V, k)]); if (r.honey.length) a.push(["honey", r.honey.every(function (h) { return C.taken(V, h[0], h[1]); })]); if (r.bee) a.push(["bee", C.beeDone(V, k)]); var s = Object.keys(C.SHOP).filter(function (i) { return C.SHOP[i][0] === k; })[0]; if (s !== undefined && k < 9) a.push(["it" + C.SHOP[s][2], C.has(V, C.SHOP[s][2])]); return a; }

  // ---- 城（全体） ----
  function thumb(g, V, k, x, y, w, h, on) {
    var see = save.hint === 0 || been(k), c = C.room(V, k, false); DS.rect(x - 1.5, y - 1.5, w + 3, h + 3, on ? RED : "#a8763c"); if (c && see) { g.imageSmoothingEnabled = true; g.drawImage(c, x, y, w, h); g.imageSmoothingEnabled = false; if (!been(k)) { g.fillStyle = "rgba(60,30,20,.42)"; g.fillRect(x, y, w, h); } } else { DS.rect(x, y, w, h, "#5c3428"); DK.bold("?", x + w / 2, y + h / 2 - 6, 11, "#c89868", "center"); }
  }
  function drawCastle(g, V) {
    back(); page(4, 4, 312, 206); var im = DS.img.out, on = V.lmax > 0, L = doors(V), cur = sc === "room" ? V.room : 0, i; if (!im || !im.width) return;
    var X = 11, Y = 11, s = 0.32, w = 164, h = 153.6; DS.rect(X - 2, Y - 2, w + 4, h + 4, "#c8942c"); g.save(); g.beginPath(); g.rect(X, Y, w, h); g.clip(); g.imageSmoothingEnabled = true; g.drawImage(im, X, Y, w, h); g.imageSmoothingEnabled = false; g.restore();
    var RX = 184, RW = 125; DK.bold("楽章", RX, 10, 10, RED); txt("絵を さわると 中が見える", RX + RW, 11.5, 7.5, SOFT, "right");
    C.MOVE.forEach(function (k, i) {
      var y = 24 + i * 20.6, dr = L.filter(function (d) { return d.t === "room" && d.k === k; }), hot = cur === k; if (hot) { DK.rr(g, RX - 2, y - 2, RW + 4, 20.5, 3); g.fillStyle = "rgba(240,190,80,.45)"; g.fill(); }
      dr.forEach(function (d) { var ax = X + (d.x * 16 + 8) * s, ay = Y + (d.y * 16 + 8) * s; g.strokeStyle = hot ? "rgba(208,40,56,.95)" : "rgba(255,240,190,.5)"; g.lineWidth = hot ? 1.6 : 0.8; if (hot) { g.setLineDash([3, 2.4]); g.lineDashOffset = -DS.tick / 2; } g.beginPath(); g.moveTo(ax, ay); g.bezierCurveTo(ax + 24, ay, RX - 30, y + 8, RX, y + 8); g.stroke(); g.setLineDash([]); });
      thumb(g, V, k, RX + 1, y, 18, 16.6, hot); var sh = save.hint === 0 || been(k); DK.bold(String(i + 1), RX + 24, y + 1, 11, C.keyDone(V, k) ? GREEN : INK); 
      var b = badges(V, k), z = (RW - 34) / 5; b.forEach(function (q, j) { var bx = RX + 41 + j * z; if (q[1]) { DK.artc(q[0], bx, y + 8, 0.8); tick(g, bx + 4, y + 13); } else if (sh || q[0] === "key") DK.artc(q[0], bx, y + 8, 0.8, { a: 0.32 }); else DK.bold("?", bx, y + 3, 9, "#c8a064", "center"); });
      if (sh) DS.hit("look:" + k, RX - 2, y - 2, RW + 4, 20);
    });
    L.forEach(function (d) { doorMark(g, V, d, X + (d.x * 16 + 8) * s, Y + (d.y * 16 + 8) * s, false, 0.72); });
    if (sc === "out") me(V, X + (C.px(V) + 8) * s, Y + (C.py(V) + 12) * s, 0.4);
    var IN = [[10, "迷路"], [11, "青"], [12, "左の塔"], [13, "右の塔"], [14, "井戸"], [15, "火"], [21, "魔人"]]; txt("奥の部屋", 11, 172, 8, SOFT); txt("（中で つながっている）", 47, 172.5, 7.5, SOFT);
    IN.forEach(function (q, i) { var x = 13 + i * 43, kk = q[0] === 10 && (cur === 19 || cur === 20) ? cur : q[0] === 11 && cur === 18 ? 18 : q[0] === 14 && cur === 16 ? 16 : q[0] === 21 && cur > 21 ? cur : q[0], se = save.hint === 0 || been(kk); thumb(g, V, kk, x, 184, 21, 19.6, cur === kk); fit(se ? q[1] : "？", x + 23, 189, 8, cur === kk ? RED : INK, "left", 18); if (se) DS.hit("look:" + kk, x - 2, 181, 43, 26); });
  }

  // ---- 道具 ----
  function shopsOf(it) { return (C.SELL[it] || []).filter(function (i) { return C.SHOP[i]; }); }
  function drawItems(g, V) {
    back(); page(4, 4, 312, 206); var mon = C.money(V), on = V.lmax > 0, i, best = -1; DK.bold("ミロンの 道具だな", 12, 11, 12, RED); DK.artc("coin", 236, 17, 0.9); DK.num(mon, 247, 12, 1.33, INK); txt("ドル", 252 + String(mon).length * 10.7, 14, 9, SOFT);
    C.ITEMS.forEach(function (it, i) { if (best < 0 && !C.has(V, it) && (it !== 0 || true) && shopsOf(it).length) best = i; }); if (selItem < 0 && best >= 0) selItem = C.ITEMS[best]; var cur = selItem < 0 ? 0 : selItem;
    for (i = 0; i < 2; i++) { var yy = 28 + i * 56; DK.put("shelf", 10, yy, 300, 52, function (q, w, h) { DK.paint.wood(q, w, h, { n: 3, c: ["#8c5a34", "#80502c", "#96623a"], line: "#54300f" }); q.fillStyle = "rgba(30,10,0,.35)"; q.fillRect(0, 0, w, 3); q.fillStyle = "#b47c48"; q.fillRect(0, h - 7, w, 7); q.fillStyle = "#5c3418"; q.fillRect(0, h - 1.4, w, 1.4); q.fillStyle = "#ffffff30"; q.fillRect(0, h - 7, w, 0.8); }); }
    C.ITEMS.forEach(function (it, i) {
      var x = 35 + (i % 6) * 50, y = 48 + (i / 6 | 0) * 56, have = C.has(V, it), sh = shopsOf(it), pr = Math.min.apply(null, sh.map(function (q) { return D.shops[q][0]; })), sel = it === cur;
      if (sel) { g.fillStyle = DK.rad(g, x, y, 4, 27, ["rgba(255,230,140,.8)", "rgba(255,210,90,0)"]); g.fillRect(x - 27, y - 22, 54, 46); }
      if (sel) { g.strokeStyle = "#fff"; g.lineWidth = 1.4; DK.rr(g, x - 17, y - 17, 34, 34, 4); g.stroke(); }
      if (have) { DK.sticker("it" + it, x, y, 1.8, { edge: 1.6, color: "#ffe070" }); tick(g, x + 13, y + 11); } else { DK.rr(g, x - 15, y - 15, 30, 30, 3); g.fillStyle = "rgba(255,240,205,.42)"; g.fill(); DK.artc("it" + it, x, y, 1.67, { a: 0.6 }); g.save(); g.translate(x + 9, y + 10); g.rotate(-0.12); g.fillStyle = "#fff6d8"; g.strokeStyle = "#8c5a2c"; g.lineWidth = 0.8; DK.rr(g, -10, -5.5, 25, 11, 2); g.fill(); g.stroke(); fit(pr ? pr + "ドル" : "ただ", 2.5, -4.5, 8, pr <= mon ? GREEN : RED, "center", 22, true); g.restore(); }
      DS.hit("item:" + it, x - 25, y - 21, 50, 53);
    });
    var it = cur, y = 145; DK.artc("it" + it, 31, 170, 2.2); DS.rect(12, 141, 296, 0.6, LINE); fit(C.ITEM[it][0], 56, y, 12, RED, "left", 90, true); fit(C.ITEM[it][1], 150, y + 2, 9.5, INK, "left", 158);
    var sh = shopsOf(it); if (!sh.length) return;
    sh.forEach(function (q, j) {
      var p = D.shops[q][0], yy = y + 19 + j * 20, open = save.hint === 0 || C.has(V, it); DK.rr(g, 56, yy, 252, 17, 3); g.fillStyle = "rgba(216,160,70,.22)"; g.fill(); fit(open ? C.SHOP[q][1] : "場所は ひみつ（ヒントを切ってある）", 62, yy + 3.5, 9.5, INK, "left", 142); if (it === 0 && j === 1 && false) return;
      txt(p ? p + "ドル" : "ただ", 240, yy + 3.5, 10, INK, "right"); if (C.has(V, it)) fit("持っている", 303, yy + 4, 9, GREEN, "right", 58, true); else fit(!p ? "もらえる！" : p <= mon ? "買える！" : "あと " + (p - mon) + "ドル", 303, yy + 4, 9, p <= mon ? GREEN : RED, "right", 58, true);
    });
    if (sh.length < 2) { var s2 = D.shops[sh[0]][1], n = s2 === 1 ? "店では パワー（体力の回復）も 5ドルで 買える" : s2 >= 2 && sh[0] !== 2 ? "店では ハイパワー（体力の回復）も 15ドルで 買える" : ""; if (n) fit(n, 62, y + 42, 8.5, SOFT, "left", 244); }
  }

  // ---- 店 ----
  function drawShop(g, V) {
    var id = V.shopId, S = C.SHOP[id], P = D.shops[id], mon = C.money(V), have; if (!S || !P) return drawItems(g, V); have = C.has(V, S[2]) && S[2] !== 8;
    back(); page(4, 4, 312, 206); DK.put("awn", 10, 10, 300, 26, function (q, w, h) { for (var i = 0; i < 20; i++) { q.fillStyle = i & 1 ? "#fff4dc" : "#c03444"; q.beginPath(); q.moveTo(i * 15, 0); q.lineTo(i * 15 + 15, 0); q.lineTo(i * 15 + 15, h - 8); q.arc(i * 15 + 7.5, h - 8, 7.5, 0, 3.15); q.closePath(); q.fill(); } q.fillStyle = "rgba(0,0,0,.18)"; q.fillRect(0, 0, w, 3); });
    DK.tag("魔法使いの 店", 104, 15, { w: 112, z: 12, bg: "#5a1424" });
    DK.artc("it" + S[2], 60, 88, 4); g.strokeStyle = GOLD; g.lineWidth = 2; DK.rr(g, 25, 53, 70, 70, 6); g.stroke(); if ((DS.tick % 30) < 7) DK.glint(88, 60, 9, "#fff");
    DK.bold(C.ITEM[S[2]][0], 108, 50, 16, RED); wrap(C.ITEM[S[2]][1], 108, 72, 196, 11, INK); txt("ねだん", 108, 101, 10, SOFT); DK.bold(P[0] ? P[0] + "ドル" : "ただ！", 146, 97, 15, INK); 
    var ok = P[0] <= mon; DK.tag(have ? "売り切れ" : ok ? "いま 買える！" : "あと " + (P[0] - mon) + "ドル", 212, 97, { w: 92, z: 12, bg: have ? "#887860" : ok ? "#3c7a34" : "#b02430", r: 8 });
    txt("左の箱", 14, 135, 9, SOFT); txt("まん中の箱", 114, 135, 9, SOFT); txt("右の箱", 214, 135, 9, SOFT);
    [["話が 聞ける", "ただ"], P[1] === 1 ? ["体力を すこし回復", "5ドル"] : P[1] === 2 ? ["体力を ぜんぶ回復", "15ドル"] : ["話が 聞ける", "ただ"], [C.ITEM[S[2]][0], P[0] ? P[0] + "ドル" : "ただ"]].forEach(function (b, i) {
      var st = V["streak"], sold = [V.streak, V.b1, V.b2][i] === 8; DK.card(12 + i * 100, 147, 95, 30, { c: "#fff8e4", c2: "#f0dcb0", line: LINE, r: 4, key: "box", flat: 1 }); fit(b[0], 59 + i * 100, 151, 10, sold ? SOFT : INK, "center", 88, true); txt(sold ? "売り切れ" : b[1], 59 + i * 100, 164, 9, sold ? SOFT : RED, "center"); 
    });
    txt("箱の下で とんで 頭で つくと 買える．右の端から 外へ", 160, 187, 9.5, INK, "center");
  }

  // ---- 番人 ----
  function drawBoss(g, V) {
    var b = V.boss, mx = C.bossMax(V, b), h = C.bossHit(V, 0x0A), hit = h ? h.n : C.crystal(V, b) ? mx : 0, left = Math.max(0, mx - hit), absent = b === 1 && !((V.i0 || V.i4) && V.i3), won = C.crystal(V, b), i;
    back(); DK.put("stage", 6, 6, 308, 202, function (q, w, hh) { q.fillStyle = DK.rad(q, w / 2, 90, 10, 190, ["#8c5074", "#2c1430"]); DK.rr(q, 0, 0, w, hh, 5); q.fill(); q.clip(); for (var i = 0; i < 2; i++) for (var j = 0; j < 4; j++) { var x = i ? w - 8 - j * 8 : j * 8; q.fillStyle = DK.grad(q, x, 0, x + 8, 0, ["#8c1830", "#d03850", "#8c1830"]); q.fillRect(x, 0, 8.4, hh - 22 - j * 7); } q.fillStyle = DK.grad(q, 0, 0, 0, 20, ["#d03850", "#7c1428"]); for (i = 0; i < 14; i++) { q.beginPath(); q.ellipse(i * 24, 0, 14, 17, 0, 0, 6.3); q.fill(); } q.fillStyle = DK.grad(q, 0, hh - 28, 0, hh, ["#b87840", "#6c3c1c"]); q.fillRect(0, hh - 28, w, 28); q.fillStyle = "#ffffff28"; q.fillRect(0, hh - 28, w, 1); });
    DK.txt("第" + b + "の番人", 160, 22, 16, "#fff4d0", "center", "#4c1020", 3); txt(C.BOSS[b][1], 160, 41, 9, "#f0d0c0", "center");
    if (absent) { DK.txt("番人は まだ いない", 160, 86, 16, "#ffe890", "center", "#4c1020", 3); [0, 3].forEach(function (it, i) { DK.sticker("it" + it, 130 + i * 60, 128, 1.67, { a: C.has(V, it) ? 1 : 0.5 }); if (C.has(V, it)) tick(g, 142 + i * 60, 138); }); txt("この2つを そろえると 現れる", 160, 152, 11, "#fff", "center"); return; }
    if (!h && !won && C.bossHit(V, 3)) { DK.sticker("crystal", 160, 100, 3.67, { edge: 2 }); for (i = 0; i < 6; i++) DK.glint(160 + Math.cos(DS.tick / 10 + i) * 44, 100 + Math.sin(DS.tick / 10 + i) * 34, 6, "#fff"); DK.txt("番人を たおした！", 160, 140, 15, "#ffe890", "center", "#4c1020", 3); txt("右はしの 水晶玉を 取ろう", 160, 160, 11, "#fff", "center"); return; }
    if (won) { DK.artc("crystal", 160, 98, 5); for (i = 0; i < 6; i++) DK.glint(160 + Math.cos(DS.tick / 14 + i) * 44, 100 + Math.sin(DS.tick / 14 + i) * 34, 6, "#fff"); DK.txt("水晶玉を 手に入れた！", 160, 140, 15, "#ffe890", "center", "#4c1020", 3); if (C.POWER[b]) txt(C.POWER[b], 160, 160, 11, "#fff", "center"); return; }
    var sl = C.hits(V, left); if (hit !== (prev || {}).bh) { if (prev) { if (hit > prev.bh) DK.kick("hit"); prev.bh = hit; } } var u = DK.t("hit", 6), jx = u >= 0 ? Math.sin(u * 20) * 3 : 0; g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.ellipse(112, 176, 34, 6, 0, 0, 6.3); g.fill(); DK.artb("boss" + b, 112 + jx, 176, 2.33); if (u >= 0) DK.glint(112, 110, 20 * (1 - u), "#fff");
    DK.txt("あと", 186, 66, 11, "#ffe0c0", "left", "#4c1020", 2.4); DK.num(sl, 210, 62, 4, "#fff", { sh: "#4c1020" }); DK.txt("発", 218 + String(sl).length * 32, 81, 13, "#ffe0c0", "left", "#4c1020", 2.4);
    var n = 16; for (i = 0; i < n; i++) { var on = i < Math.ceil(left / mx * n); note(186 + (i % 8) * 14, 118 + (i >> 3) * 17, 1.25, on ? "#ffd850" : "rgba(255,255,255,.2)", 0.1); } txt("音符が ぜんぶ消えると 勝ち", 184, 145, 8.5, "#f0d0c0");
    g.save(); DK.rr(g, 180, 158, 126, 17, 8); g.fillStyle = CREAM; g.fill(); g.restore(); for (i = 0; i < Math.ceil(V.lmax / 8); i++) { heart(g, 190 + i * 11, 166, "#dcc090"); if (V.life > i * 8) heart(g, 190 + i * 11, 166, "#d02c3c", Math.min(1, V.life / 8 - i)); } txt("ミロンの体力", 184, 184, 9, "#fff");
  }

  // ---- 演奏 ----
  function staff(g, x, y, w, gap, c) { for (var i = 0; i < 5; i++) DS.rect(x, y + i * gap, w, 0.8, c); }
  function drawSong(g, V) {
    back(); page(4, 4, 312, 206); title("演奏会", "音符を 集めよう", 90, 9, 140); var X = 14, Y = 42, w = 292, h = 104, i, t = V.typ || [], o = V.obj || [], n = 0;
    DK.put("sky", X, Y, w, h, function (q, w, h) { q.fillStyle = DK.grad(q, 0, 0, 0, h, ["#26345c", "#7c5078"]); DK.rr(q, 0, 0, w, h, 4); q.fill(); }); staff(g, X, Y + 22, w, 14, "rgba(255,232,170,.6)"); clef(X + 15, Y + 64, 1.6, "#ffe8a8");
    for (i = 1; i < 16; i++) if (t[i] === 0x25) { var a = o[i * 12 + 1], x = X + 30 + (o[i * 12 + 2] || 0) * 1.0, y = Y + (((o[i * 12 + 4] || 0)) / 232) * h, k = a === 0x11 ? "sharp" : a === 0x58 ? "flat" : "note"; if (y > Y + h - 6) continue; if (k !== "flat") { g.fillStyle = DK.rad(g, x, y, 0, 14, [k === "sharp" ? "rgba(255,240,120,.9)" : "rgba(160,220,255,.6)", "rgba(255,255,255,0)"]); g.fillRect(x - 14, y - 14, 28, 28); } DK.artc(k, x, y, 1.2); n++; }
    DK.artb("me", X + 30 + V.sx + 8, Y + h - 1, 1); 
    var y2 = 153; [["note", "＋1", INK], ["sharp", "＋2", GREEN], ["flat", "−1", RED]].forEach(function (q, i) { DK.card(14 + i * 62, y2, 58, 25, { c: "#3c3058", c2: "#2c2040", line: LINE, r: 4, flat: 1, key: "sg" }); DK.artc(q[0], 28 + i * 62, y2 + 12.5, 1.1); fit(q[1], 69 + i * 62, y2 + 7, 10, ["#fff", "#ffe860", "#ff9898"][i], "right", 32, true); });
    var c = C.instruments(V), nn = V.n0 * 100 + V.n1 * 10 + V.n2, big = nn >= 50, usd = Math.floor(nn / (big ? 2 : 4)); txt("集めた音符", 204, 151, 9, SOFT); DK.num(nn, 306, 158, 2.33, nn ? RED : INK, { al: "right" }); fit(usd + "ドルに なる", 204, 165, 10, GREEN, "left", 60, true);
    var lf = Math.max(0, 5 - (V.streak || 0)); fit(lf ? "あと " + lf + "つ 取ると ♯の 番" : "つぎに ♯が 出る！", 14, 183, 10.5, lf ? INK : RED, "left", 150, true); fit(big ? "50を こえた！ 音符 2つで 1ドル" : "音符 4つで 1ドル（50を こえると 2つで）", 14, 196, 8.5, SOFT, "left", 176);
    for (i = 0; i < 7; i++) DK.artc("in" + i, 200 + i * 16.5, 195, 0.9, i < c ? {} : { sil: "#c8a870" });
  }

  // ---- 楽譜（集めた物） ----
  function drawScore(g, V) {
    back(); page(4, 4, 312, 206); var c = C.instruments(V), i, x; DK.bold("ガーランド城の 組曲", 12, 11, 12, RED); txt("楽器 " + c + "/7　水晶玉 " + (V.cry || 0) + "/7", 308, 13, 9.5, INK, "right");
    // 楽器の五線
    staff(g, 14, 40, 292, 9, "#b88c54"); DS.rect(14, 40, 0.8, 36.8, "#b88c54"); DS.rect(305.4, 40, 0.8, 36.8, "#b88c54"); clef(27, 67, 1.05, "#7c4a24");
    for (i = 0; i < 7; i++) { x = 58 + i * 38; var y = 60 + [4, -4, 6, -8, 2, -6, 0][i]; if (i < c) { DK.sticker("in" + i, x, y + Math.sin(DS.tick / 5 + i) * 1.5, 1.8, { edge: 1.6 }); } else DK.artc("in" + i, x, y, 1.67, { sil: "#d8bc88" }); if (i) DS.rect(x - 19, 40, 0.6, 36.8, "#cda56c"); }
    // 楽章ごと
    var by = 92; DS.rect(12, by - 3, 296, 0.6, LINE); txt("音符の箱", 12, by + 1, 9, SOFT); C.MOVE.forEach(function (k, i) { var x = 72 + i * 36, d = C.musicDone(V, k); DK.bold(String(i + 1), x - 12, by, 10, d ? GREEN : INK, "center"); DK.artc("music", x + 1, by + 5, 0.75, { a: d ? 1 : 0.32 }); if (d) tick(g, x + 7, by + 9); DS.hit("look:" + k, x - 18, by - 3, 36, 18); });
    // 水晶玉の番人
    by = 112; DS.rect(12, by - 3, 296, 0.6, LINE); txt("番人と 水晶玉", 12, by, 9, SOFT); txt("さわると 居場所", 308, by + 0.5, 8, SOFT, "right"); var sel = pick && pick.t === "b" ? pick.b : 0;
    for (i = 1; i <= 7; i++) { x = 33 + (i - 1) * 42; var w = C.crystal(V, i), se = save.hint === 0 || w; DK.well(x - 19, by + 12, 38, 46, sel === i ? "#c87838" : "#6c4030", 4); if (w) { DK.artb("boss" + i, x, by + 56, 0.85, { a: 0.35 }); DK.sticker("crystal", x, by + 36, 1.8, { edge: 1.4 }); if ((DS.tick + i * 9) % 50 < 7) DK.glint(x + 7, by + 27, 6, "#fff"); } else DK.artb("boss" + i, x, by + 56, 0.85, se ? {} : { sil: "#40241c" }); DS.hit("boss:" + i, x - 19, by + 10, 38, 50); }
    by = 171; if (!sel) for (i = 1; i <= 7 && !sel; i++) if (!C.crystal(V, i)) sel = i; if (sel) { var s2 = save.hint === 0 || C.crystal(V, sel); fit("第" + sel + "の番人", 14, by, 10.5, RED, "left", 60, true); fit(s2 ? C.BOSS[sel][1] : "場所は ひみつ", 78, by, 10.5, INK, "left", 128); txt("シャボン玉 " + C.hits(V, C.bossMax(V, sel)) + "発", 308, by + 0.5, 9.5, INK, "right"); if (s2 && C.POWER[sel]) txt("たおすと " + C.POWER[sel], 14, by + 12.5, 9, SOFT); }
    var go = V.cry >= 6; txt(go ? "上の まん中の扉から 魔人の間へ 行ける！" : "水晶玉が あと " + (6 - V.cry) + "つで 魔人の間の扉が 開く", 14, by + (sel && C.POWER[sel] ? 24 : 15), 9.5, go ? GREEN : INK);
    icon("crown", 282, by + 22, 1, { flat: 1, a: V.relic & 1 ? 1 : 0.35 }); icon("wand", 301, by + 22, 1, { flat: 1, a: V.relic & 2 ? 1 : 0.35 });
  }
  // ---- 魔人の間 ----
  function drawDemon(g, V, k) {
    drawRoom(g, V, k, true); if (save.hint !== 0 || k < 21) return; var tr = V.truth, R = 224, h = C.bossHit(V, 0x23), mx = (tr === k ? 32 : 16) + V.loop * 8; DK.card(R - 2, 139, 89, 36, { c: tr === k ? "#a82838" : "#4a3868", c2: tr === k ? "#7c1828" : "#2c2044", line: GOLD, r: 5, key: "dm", flat: 1 }); fit(tr === k ? "ここに 本物がいる！" : "本物は " + (C.NAME[tr] || ["", "?"])[1], R + 42, 143, 9.5, "#fff4d0", "center", 82, true); if (h && !C.power(V)) fit("剣か 第2の水晶玉が いる", R + 42, 159, 9, "#ffd0c0", "center", 82); else if (h) { txt("魔人 あと", R + 4, 159, 9, "#fff"); DK.num(Math.ceil(Math.max(0, mx - h.n) / C.power(V)), R + 50, 157, 1.33, "#ffe070"); txt("発", R + 82, 159, 9, "#fff", "right"); }
  }

  // ---- 始まる前 ----
  function drawTitle(g, V) {
    back(); page(4, 4, 312, 206, "t"); var im = DS.img.out; if (im && im.width) { g.save(); g.globalAlpha = 0.92; DK.rr(g, 62, 56, 196, 116, 6); g.clip(); g.imageSmoothingEnabled = true; g.drawImage(im, 0, 0, 512, 303, 62, 56, 196, 116); g.restore(); g.strokeStyle = GOLD; g.lineWidth = 2; DK.rr(g, 62, 56, 196, 116, 6); g.stroke(); }
    staff(g, 14, 20, 292, 6, "#d8b478"); DK.txt("ガーランド城の 絵本", 160, 22, 20, RED, "center", CREAM, 5); for (var i = 0; i < 7; i++) DK.sticker("in" + i, (i < 4 ? 34 : 286), (i < 4 ? 66 : 80) + (i % 4) * 32, 1.67, { rot: Math.sin(DS.tick / 9 + i) * 0.15, edge: 1.5 });
    txt("隠し扉も 楽器も 鍵も，この絵本が 教えます", 160, 186, 11, INK, "center"); DK.artb("me", 160 + Math.sin(DS.tick / 30) * 60, 172, 1.33);
  }

  function draw(g, V) {
    var P = ["いま", "城", "道具", "楽譜"], IC = ["me", "door", "it0", "music"];
    if (tab === 1) { if (look && C.D.rooms[look]) drawRoom(g, V, look, false); else drawCastle(g, V); }
    else if (tab === 2) drawItems(g, V); else if (tab === 3) drawScore(g, V);
    else if (sc === "room") { if (V.room >= 21) drawDemon(g, V, V.room); else drawRoom(g, V, V.room, true); }
    else if (sc === "out") drawOut(g, V); else if (sc === "shop") drawShop(g, V); else if (sc === "boss") drawBoss(g, V); else if (sc === "song") drawSong(g, V); else drawTitle(g, V);
    var u = DK.t("pop", 40); if (u >= 0 && got) { var yy = 26 + Math.sin(Math.min(1, u * 5) * 1.57) * 14, a = u > 0.8 ? (1 - u) * 5 : 1; g.save(); g.globalAlpha = a; DK.card(28, yy, 172, 34, { c: "#fff8e0", c2: "#ffe49c", line: GOLD, lw: 2, r: 8, key: "pop" }); DK.sticker(got.ic, 48, yy + 17, got.ic === "door" ? 0.9 : 1.5, { edge: 1.4 }); g.globalAlpha = a; fit(got.s, 124, yy + 10, 13, RED, "center", 124, true); for (var i = 0; i < 6; i++) { g.globalAlpha = a * (1 - u); note(40 + i * 30, yy - u * 30 - (i & 1) * 6, 1.3, "#ffe070", 0.2); } g.restore(); }
    DK.tabs(P, tab, { on: CREAM, on2: "#f0dcae", off: "#9c3444", off2: "#701c2c", inkOn: RED, inkOff: "#f8dca0", bg: "#3c0c18", line: "#d8a440", icons: IC, z: 13 });
  }
  function tap(id) {
    if (!id) { if (pick) pick = null; return; } var a = id.split(":");
    if (a[0] === "tab") { var n = +a[1]; if (n === tab && n === 1) look = 0; tab = n; pick = null; if (n !== 1) look = 0; }
    else if (a[0] === "hint") { save.hint = +a[1]; pick = null; persist(); } else if (id === "zoom") near = !near; else if (id === "back") { look = 0; pick = null; }
    else if (a[0] === "look") { look = +a[1]; tab = 1; pick = null; } else if (a[0] === "item") selItem = +a[1];
    else if (a[0] === "sec") pick = pick && pick.x === +a[2] && pick.y === +a[3] ? null : { t: a[1], x: +a[2], y: +a[3] }; else if (a[0] === "door") pick = { t: "d", x: +a[1], y: +a[2] }; else if (a[0] === "boss") pick = { t: "b", b: +a[1] };
  }
  if (look) tab = 1;
  DS.dbg = function () { return { sc: sc, tab: tab, look: look, hint: save.hint, seen: save.seen, pop: got && got.s }; };
  DS.start({ assets: { font: "assets/font.png", art: "assets/art.png", tiles: "assets/tiles.png", out: "assets/out.png", foe: "assets/foe.png" }, font: { rows: ["0123456789$"], daku: "none" }, update: update, draw: draw, tap: tap });
})();
