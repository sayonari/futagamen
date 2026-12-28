/* 七星セッション・鍵盤と円盤．GPL-3.0-or-later
 * 上は夜空いっぱいのレコード，下は七つの星の鍵盤．音は円盤のふちから降ってくる．
 * ゲームへ書くのは $0104〜$011D だけ．「いま触っている鍵」と「触った回数」という状態だけを書くので，短い触り方も取りこぼさない．
 * 音の位置は，届いた曲フレームと手元の時計から1描画ごとに計算する（届くのを待たない）． */
(function () {
  "use strict";
  var NAVY = "#070a1c", CREAM = "#fbf2dc", GOLD = "#eab04a", CY = "#57d3e6", AM = "#f4a53a", MG = "#f583ef", DIM = "#7c88b8";
  var LC = [MG, CY, AM, CY, AM, CY, AM, CY], LD = ["#7a2a80", "#14607a", "#7d4a10", "#14607a", "#7d4a10", "#14607a", "#7d4a10", "#14607a"];
  var JN = ["", "SHINE", "GOOD", "OK", "MISS"], JC = ["", "#ffe27a", "#8df0b0", "#9cc4ff", "#ff6f7d"], DN = ["やさしい", "ふつう", "むずかしい"], SP = ["ゆっくり", "ふつう", "はやい"], RK = ["S", "A", "B", "C", "D"], RC = ["#ffe27a", "#ff9ad2", "#8df0b0", "#9cc4ff", "#9aa3c7"];
  var DX = 160, DY = -150, DR = 216, LINE = 152, KW = 320 / 7, KTOP = 160, APP = [92, 68, 52];      // 円盤の中心と半径，判定の線，鍵の幅，見えはじめてから届くまで（コマ）
  var g, T = 0, bg = null, bgS = 0, real = false, scene = -1, notes = [], nk = "", nx = 0, base = 0, baseT = 0, rate = 60.0988 / 1000, ang = 0, angV = 0;
  var held = 0, dir = 0, cnt = [0, 0, 0, 0, 0, 0, 0, 0], ptr = {}, lit = [-1e9, -1e9, -1e9, -1e9, -1e9, -1e9, -1e9, -1e9], touched = lit.slice(), fx = [], say = [], lastSeq = -1, combo = 0, comboT = -1e9, gauge = 0;
  var tofs = 2, autoOfs = true, hist = [], recent = [], pick = { s: 0, d: 0, v: 0, m: 0 }, quitT = -1e9, best = {}, saved = "", secT = 0;
  var now = function () { return performance.now(); }, sec = function () { return performance.now() / 1000; };
  function V(k) { var v = DS.V[k]; return v === undefined ? 0 : v; }
  function ok() { var s = DS.V.sig; return !!s && s[0] === 78 && s[1] === 66 && s[2] === 83; }
  function sgn(v) { return v > 127 ? v - 256 : v; }
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }
  function n3(o) { var a = DS.V.num; return a ? a[o] * 100 + a[o + 1] * 10 + a[o + 2] : 0; }
  function score() { var a = DS.V.num, s = 0; if (a) for (var i = 0; i < 6; i++) s = s * 10 + a[i]; return s; }
  function rng(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function lx(l) { return (l - 0.5) * KW; }

  // ---------- 触った鍵をゲームへ ----------
  function send(list) { DS.writes(list); }
  function press(l, d) {
    cnt[l] = (cnt[l] + 1) & 255; lit[l] = now(); touched[l] = now(); if (l) held |= 1 << l; else dir = d;
    var w = [[AT.tk_held, held], [AT.tk_dir, dir], [AT.tk_ofs, tofs & 255]]; if (!l) { w.push([AT.tk_tdir, d]); angV = d === 8 ? 0.5 : -0.5; } w.push([AT.tk_cnt + l, cnt[l]]); send(w);
    if (V("jam") && l) fx.push({ k: "ring", x: lx(l), y: KTOP + 26, t: now(), c: LC[l] }); if (fx.length > 60) fx.splice(0, 20);
  }
  function release(l) { if (l) { for (var i in ptr) if (ptr[i].l === l) return; held &= ~(1 << l); } else dir = 0; send([[AT.tk_held, held], [AT.tk_dir, dir]]); }
  function playing() { return scene === 2 && !V("auto"); }
  function where(x, y) { return y < 82 ? 0 : cl(Math.floor(x / KW) + 1, 1, 7); }      // 鍵は線の上まで効く（下を見ないで弾いても外れにくい）
  function nextDisc() { var f = pos(); for (var i = nx; i < notes.length; i++) { var n = notes[i]; if (n.l === 0 && n.k < 6 && !n.done && n.f > f - 9) return n.f < f + 26 ? (n.k === 3 ? 4 : 8) : 0; if (n.f > f + 60) break; } return 0; }
  function down(e) {
    var p = xy(e); if (!playing() || p.x > 296 && p.y < 22) return; var l = where(p.x, p.y), q = { l: l, x: p.x, y: p.y, ax: p.x, d: 0 }; ptr[e.pointerId] = q;
    if (l) press(l, 0); else { var d = nextDisc(); if (d) { q.d = d; press(0, d); } }
    e.preventDefault();
  }
  function move(e) {
    var q = ptr[e.pointerId]; if (!q) return; var es = e.getCoalescedEvents ? e.getCoalescedEvents() : null; (es && es.length ? es : [e]).forEach(function (v) {
      var p = xy(v); if (q.l) { var l = where(p.x, Math.max(p.y, 90)), old = q.l; if (l !== old) { q.l = l; release(old); press(l, 0); } }      // 鍵盤の上をすべらせる
      else { var dx = p.x - q.ax; if (q.d === 8 && dx > 0 || q.d === 4 && dx < 0) q.ax = p.x; else if (Math.abs(dx) > 7) { q.d = dx > 0 ? 8 : 4; q.ax = p.x; press(0, q.d); } ang += (p.x - q.x) / DR; }
      q.x = p.x;
    }); e.preventDefault();
  }
  function up(e) { var q = ptr[e.pointerId]; if (!q) return; delete ptr[e.pointerId]; release(q.l); }
  function xy(e) { var r = document.getElementById("c").getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 320, y: (e.clientY - r.top) / r.height * 240 }; }
  function letGo() { ptr = {}; if (held || dir) { held = 0; dir = 0; send([[AT.tk_held, 0], [AT.tk_dir, 0]]); } }

  // ---------- 描く道具 ----------
  function C(x, y, r) { g.beginPath(); g.arc(x, y, r, 0, 7); }
  function RR(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function fs(f, s, w) { if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = w || 1; g.lineJoin = "round"; g.stroke(); } }
  function txt(s, x, y, z, c, al, o, mx) {
    s = DS.tr(s); g.font = "800 " + z + "px 'Hiragino Maru Gothic ProN','Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif"; g.textBaseline = "middle"; g.textAlign = al || "center";
    var lim = mx || (al === "left" ? 316 - x : al === "right" ? x - 4 : 2 * Math.min(x, 320 - x) - 4); if (o) { g.lineJoin = "round"; g.lineWidth = z / 4; g.strokeStyle = o; g.strokeText(s, x, y, lim); } g.fillStyle = c; g.fillText(s, x, y, lim); g.textAlign = "left";
  }
  function star(x, y, r, f, s, w) { g.beginPath(); for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4 - Math.PI / 2, q = i & 1 ? r * 0.46 : r; g[i ? "lineTo" : "moveTo"](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); fs(f, s, w); }
  function rim(t, r) { return [DX + Math.sin(t) * r, DY + Math.cos(t) * r]; }      // 円盤のふち：t=0 が真下（針の所）
  function layer() {        // 動かないもの：夜空，円盤，鍵盤の台．端末の画素の大きさで1枚にしておく
    var S = g.getTransform().a; if (bg && bgS === S) return; bgS = S; var keep = g; bg = document.createElement("canvas"); bg.width = 320 * S; bg.height = 240 * S; g = bg.getContext("2d"); g.setTransform(S, 0, 0, S, 0, 0);
    var q = g.createLinearGradient(0, 40, 0, 240); q.addColorStop(0, "#0a1030"); q.addColorStop(0.5, "#1a1a4c"); q.addColorStop(1, "#0a0d26"); g.fillStyle = q; g.fillRect(0, 0, 320, 240);
    var r = rng(77), i; for (i = 0; i < 90; i++) { g.fillStyle = "rgba(220,230,255," + (0.12 + r() * 0.5) + ")"; var z = r() < 0.12 ? 0.9 : 0.45; g.fillRect(r() * 320, 60 + r() * 100, z, z); }
    for (i = 0; i <= 7; i++) { q = g.createLinearGradient(0, 62, 0, LINE); q.addColorStop(0, "rgba(130,150,230,0)"); q.addColorStop(1, "rgba(130,150,230,.42)"); g.fillStyle = q; g.fillRect(i * KW - 0.35, 62, 0.7, LINE - 62); }
    // 円盤（溝は同心円なので，回っても描き直さなくてよい）
    C(DX, DY + 2.5, DR + 2); fs("rgba(0,0,0,.45)"); C(DX, DY, DR); fs("#0d0f1f", "#3a3f63", 1.2); for (i = 0; i < 26; i++) { C(DX, DY, 163 + i * 1.75); fs(null, i % 5 === 4 ? "rgba(150,165,225,.2)" : "rgba(120,135,190,.09)", i % 5 === 4 ? 0.7 : 0.5); }
    [-0.62, 0.5].forEach(function (a) { q = g.createLinearGradient(DX + Math.sin(a - 0.2) * 200, 0, DX + Math.sin(a + 0.2) * 200, 0); q.addColorStop(0, "rgba(170,190,255,0)"); q.addColorStop(0.5, "rgba(170,190,255,.13)"); q.addColorStop(1, "rgba(170,190,255,0)"); g.beginPath(); g.moveTo(DX, DY); g.arc(DX, DY, DR - 1, Math.PI / 2 - a - 0.2, Math.PI / 2 - a + 0.2); g.closePath(); fs(q); });
    C(DX, DY, 160); q = g.createLinearGradient(0, 0, 0, 12); q.addColorStop(0, "#c98a2c"); q.addColorStop(1, "#f0c468"); fs(q, "#6b4310", 1);
    g.fillStyle = "#05071a"; g.fillRect(0, LINE + 3, 320, 90);
    for (i = 1; i <= 7; i++) key(i, 0);
    g = keep;
  }
  function key(l, on, warm) {      // on=0〜1 の光
    var x = (l - 1) * KW + 1.6, w = KW - 3.2, y = KTOP + Math.abs(l - 4) * 1.6 + (on > 0.5 ? 1.5 : 0), h = 240 - y - 3, q = g.createLinearGradient(0, y, 0, y + h);
    if (on) { q.addColorStop(0, "#ffffff"); q.addColorStop(0.18, LC[l]); q.addColorStop(1, LD[l]); g.globalAlpha = cl(on, 0, 1); }
    else { q.addColorStop(0, "#f8f1df"); q.addColorStop(0.7, "#dcd2bb"); q.addColorStop(0.72, "#a89d86"); q.addColorStop(1, "#8b8170"); }
    RR(x, y, w, h, 7); fs(q, on ? "#ffffff" : "#2a2440", 1.3);
    if (!on) { g.save(); RR(x, y, w, h, 7); g.clip(); g.fillStyle = LC[l]; g.fillRect(x, y, w, 5); g.fillStyle = "rgba(255,255,255,.65)"; g.fillRect(x, y + 1, w, 1.2); g.restore(); star(x + w / 2, y + 28, 7.5, LD[l]); star(x + w / 2, y + 27.3, 7.5, LC[l], "#2a2440", 0.7); txt(String(l), x + w / 2, y + h - 11, 9, "#4b4437"); }
    g.globalAlpha = 1;
  }

  // ---------- 曲と音 ----------
  function pos() { return scene === 2 && real ? base + (now() - baseT) * rate : V("f"); }
  function load() {
    var k = V("song") + ":" + V("diff"); if (k === nk && notes.length) { notes.forEach(function (n) { n.done = 0; }); nx = 0; return; } nk = k; notes = []; nx = 0; var s = SONGS[V("song")]; if (!s) return; var c = s.ch[V("diff")] || [], f = 0, jam = [];
    for (var i = 0; i < c.length; i += 3) { f += c[i]; var k2 = c[i + 1] >> 3, l = c[i + 1] & 7; notes.push({ f: f, k: k2, l: l, n: c[i + 2], done: 0, j: 0 }); }
    for (i = 1; i < notes.length; i++) if (notes[i].k < 6 && notes[i - 1].k < 6 && notes[i].f === notes[i - 1].f) notes[i].pair = notes[i - 1];
  }
  function judge(kind, l, dt) {
    var t = now(), f = pos(); say[l] = [kind, t, dt]; comboT = t; var y = l ? KTOP + 2 : 66, x = l ? lx(l) : 160;
    fx.push({ k: kind === 4 ? "miss" : "hit", x: x, y: y, t: t, c: kind === 1 ? "#fff3b8" : JC[kind], l: l, b: kind }); if (V("auto")) lit[l] = t; if (kind === 1 && l === 0) angV = 0.35;
    for (var i = nx; i < notes.length && notes[i].f < f + 40; i++) { var n = notes[i]; if (n.l === l && n.k < 6 && !n.done) { n.done = kind; break; } }
    if (kind < 4 && !V("auto") && t - touched[l] < 400) { hist.push(dt); recent.push(dt); if (hist.length > 300) hist.shift(); if (recent.length > 14) recent.shift(); if (autoOfs && recent.length >= 12) tune(1.4); }
  }
  function tune(min) {      // 触る遅れ：ずれの平均が偏っていたら，その分だけ補正を動かす
    if (recent.length < 6) return; var m = recent.reduce(function (a, b) { return a + b; }, 0) / recent.length; if (Math.abs(m) < min) return; tofs = cl(tofs + Math.round(m), -4, 10); recent = []; DS.save("nb_ofs", tofs); send([[AT.tk_ofs, tofs & 255]]);
  }
  function rank() { var u = V("notes") >> 2, p = V("pts"); return p >= u * 15 ? 0 : p >= u * 13 ? 1 : p >= u * 11 ? 2 : p >= u * 8 ? 3 : 4; }
  function update(v, first) {
    if (!ok()) return; var s = V("scene"), f = V("f"), t = now(); if (first && v.cnt && !held && !dir) cnt = v.cnt.slice();      // 状態を読みこんだ直後は，回数をゲームに合わせる
    if (s === 2) { var e = base + (t - baseT) * rate, d = f - e; if (scene !== 2 || Math.abs(d) > 6) { base = f; baseT = t; } else { base = e + d * 0.12; baseT = t; } }
    if (s !== scene || first) {
      if (s === 2) { load(); fx = []; say = []; hist = []; recent = []; combo = 0; saved = ""; send([[AT.tk_ofs, tofs & 255]]); }
      if (s === 1 && !first || s === 1 && scene < 0) { pick = { s: V("song"), d: V("diff"), v: V("speed"), m: V("mode") }; }
      if (s !== 2) letGo(); scene = s; secT = t; lastSeq = V("seq");
    }
    if (s === 1 && V("song") < SONGS.length) { pick.s = V("song"); pick.d = V("diff"); pick.v = V("speed"); pick.m = V("mode"); }
    var q = V("seq"), n = (q - lastSeq) & 255; if (n && s === 2) { var r = v.ring || []; for (var i = Math.min(n, 8); i > 0; i--) { var o = ((q - i) & 7) * 2; judge(r[o] >> 4, r[o] & 15, sgn(r[o + 1])); } } lastSeq = q;
    combo = n3(6); gauge = V("gauge"); if (s === 2 && nk !== V("song") + ":" + V("diff")) load();
    if (s === 3 && !saved && !V("auto")) { saved = V("song") + ":" + V("diff"); var b = best[saved]; if (!b || score() > b[0]) { best[saved] = [score(), rank()]; DS.save("nb_best", best); } }
  }

  // ---------- 画面 ----------
  function night(dim) { g.drawImage(bg, 0, 0, 320, 240); if (dim) { g.fillStyle = "rgba(7,10,28," + dim + ")"; g.fillRect(0, 0, 320, 240); } }
  function button(id, x, y, w, h, s, on, c, z) { RR(x, y, w, h, Math.min(8, h / 2)); var q = g.createLinearGradient(0, y, 0, y + h); if (on) { q.addColorStop(0, c || GOLD); q.addColorStop(1, "#a86f1c"); } else { q.addColorStop(0, "#2b3268"); q.addColorStop(1, "#1a2048"); } fs(q, on ? "#fff3c9" : "#5a66a8", 1); if (s) txt(s, x + w / 2, y + h / 2 + 0.6, z || 9, on ? "#2a1704" : "#dfe6ff", "center", 0, w - 6); DS.hit(id, x, y - 1, w, h + 2); }
  function drawPlay() {
    var f = pos(), t = now(), s = SONGS[V("song")] || SONGS[0], A = APP[V("speed")] || 68, i, n, l; night(0);
    ang += angV * 0.1; angV *= 0.9; ang += 0.004;
    // 円盤の上の星（回っているのが見える）
    for (i = 0; i < 14; i++) { var a = ((i * 0.449 + ang) % 6.283 + 6.283) % 6.283; if (a > 3.1416) a -= 6.283; if (Math.abs(a) < 0.95) { var p = rim(a, 176 + (i * 37) % 34); star(p[0], p[1], 1.6 + i % 3 * 0.5, i % 4 ? "rgba(200,212,255,.55)" : "rgba(244,196,110,.8)"); } }
    // 進み具合（内側の金の輪）とノリの明かり（ふち）
    var pr = cl(f / Math.max(1, V("end")), 0, 1), a0 = 0.86; g.lineCap = "round"; g.beginPath(); g.arc(DX, DY, 166, Math.PI / 2 - a0, Math.PI / 2 + a0); fs(null, "rgba(240,196,104,.22)", 2); g.beginPath(); g.arc(DX, DY, 166, Math.PI / 2 + a0 - pr * 2 * a0, Math.PI / 2 + a0); fs(null, GOLD, 2); var h = rim(-a0 + pr * 2 * a0, 166); star(h[0], h[1], 4.5, "#fff6d2", GOLD, 0.8);
    for (i = 0; i < 16; i++) { h = rim(-0.7 + i * 1.4 / 15, 210.5); var onG = i < Math.ceil(gauge / 4); C(h[0], h[1], 1.5); fs(onG ? i < 8 ? "#ff9d5c" : "#8df0b0" : "rgba(110,120,170,.35)"); }
    // 降ってくる音
    while (nx < notes.length && notes[nx].f + notes[nx].n < f - 24) nx++;
    var dn = [], jam = !!V("jam");
    for (i = nx; i < notes.length; i++) {
      n = notes[i]; var u = (n.f - f) / A; if (u > 1) break; if (n.k > 5) continue; if (n.l === 0) { dn.push(n); continue; } if (n.done && !n.n) continue; if (n.done === 4) continue;
      var y = LINE - u * (LINE - 62), al = cl((1 - u) * 5, 0, 1), x = lx(n.l); if (!n.done && u < -0.16) al *= 0.35;
      if (n.n) { var y2 = Math.max(62, LINE - (n.f + n.n - f) / A * (LINE - 62)), y1 = n.done ? LINE : Math.min(y, 236); if (y2 < y1) { g.globalAlpha = 0.72 * al; g.fillStyle = LC[n.l]; g.fillRect(x - 6, y2, 12, y1 - y2); g.fillStyle = "rgba(255,255,255,.75)"; g.fillRect(x - 1.2, y2, 2.4, y1 - y2); g.globalAlpha = 1; } if (n.done) continue; }
      if (n.pair && n.pair.l && !n.pair.done) { g.globalAlpha = al * 0.5; g.fillStyle = "#fff"; g.fillRect(Math.min(x, lx(n.pair.l)), y - 0.6, Math.abs(x - lx(n.pair.l)), 1.2); g.globalAlpha = 1; }
      g.globalAlpha = al; var z = 6.5 + 4.5 * (1 - cl(u, 0, 1)); RR(x - 17 * (1 - u * 0.25), y - 3.6, 34 * (1 - u * 0.25), 7.2, 3.6); fs(LD[n.l], LC[n.l], 1.1); star(x, y, n.k === 5 ? z * 0.8 : z, n.k === 5 ? "#ffffff" : LC[n.l], "#fff", 0.9); g.globalAlpha = 1;
    }
    // 判定の線
    g.fillStyle = "rgba(255,240,200,.9)"; g.fillRect(0, LINE - 0.7, 320, 1.4);
    // 円盤の音：ふちをすべって，真ん中の針へ
    dn.reverse().forEach(function (n) {
      if (n.done && (!n.n || n.done === 4)) return; var u = (n.f - f) / A, side = n.k === 3 ? 1 : -1, p, a = side * cl(u, -0.1, 1) * 0.6;
      if (n.n) { var a2 = side * cl((n.f + n.n - f) / A, 0, 1) * 0.6, a1 = n.done ? 0 : a, lo = Math.min(a1, a2), hi = Math.max(a1, a2); g.beginPath(); g.arc(DX, DY, 203, Math.PI / 2 - hi, Math.PI / 2 - lo); g.globalAlpha = 0.75; fs(null, MG, 9); g.globalAlpha = 1; if (n.done) return; }
      p = rim(a, 203); C(p[0], p[1], 9.5); fs("#5d1a63", "#fff", 1.2); C(p[0], p[1], 7.2); fs(MG); g.beginPath(); var d = n.k === 2 ? 1 : n.k === 3 ? -1 : 0; if (d) { [-3, 1.5].forEach(function (o) { g.moveTo(p[0] + d * (o - 1.5), p[1] - 4); g.lineTo(p[0] + d * (o + 2.5), p[1]); g.lineTo(p[0] + d * (o - 1.5), p[1] + 4); }); fs(null, "#fff", 1.8); } else star(p[0], p[1], 5, "#fff");
    });
    g.beginPath(); g.moveTo(154, 74); g.lineTo(166, 74); g.lineTo(160, 60); g.closePath(); fs(dir ? "#fff" : GOLD, "#50300a", 1); if (dir) { g.globalAlpha = 0.5; C(160, 62, 14); fs(MG); g.globalAlpha = 1; }
    // 鍵の光
    for (l = 1; l < 8; l++) { var on = held >> l & 1 || V("auto") && V("hold")[l] ? 1 : cl(1 - (t - lit[l]) / 170, 0, 1); if (jam && !on) on = 0.16 + 0.12 * Math.sin(t / 130 + l); if (on) { key(l, on); g.globalAlpha = on * 0.5; var q = g.createLinearGradient(0, LINE - 44, 0, LINE + 4); q.addColorStop(0, "rgba(255,255,255,0)"); q.addColorStop(1, LC[l]); g.fillStyle = q; g.fillRect((l - 1) * KW + 1.5, LINE - 44, KW - 3, 48); g.globalAlpha = 1; if (on > 0.4) star(lx(l), KTOP + 27, 8 + on * 4, "#fff", LC[l], 1); } }
    // はじける光と判定
    fx = fx.filter(function (e) { return t - e.t < 420; }); fx.forEach(function (e) { var k = (t - e.t) / 420; g.globalAlpha = 1 - k; if (e.k === "miss") { g.lineWidth = 2; g.strokeStyle = JC[4]; g.beginPath(); g.moveTo(e.x - 6, e.y - 6); g.lineTo(e.x + 6, e.y + 6); g.moveTo(e.x + 6, e.y - 6); g.lineTo(e.x - 6, e.y + 6); g.stroke(); } else { C(e.x, e.y, 8 + k * 22); fs(null, e.c, 3 * (1 - k)); if (e.b === 1) for (var j = 0; j < 6; j++) star(e.x + Math.cos(j * 1.047 + 0.4) * (10 + k * 26), e.y + Math.sin(j * 1.047 + 0.4) * (8 + k * 20), 3.2 * (1 - k), e.c); } g.globalAlpha = 1; });
    // 判定は弾いた鍵の上に出す（降ってくる音を隠さない）
    for (l = 0; l < 8; l++) { var w = say[l], wt = w ? t - w[1] : 999; if (wt > 520) continue; var pz = (l ? 10.5 : 17) * (1 + 0.35 * Math.max(0, 1 - wt / 80)), wx = l ? lx(l) : 160, wy = l ? 206 : 84; g.globalAlpha = cl((520 - wt) / 160, 0, 1); txt(JN[w[0]], wx, wy, pz, JC[w[0]], "center", "#141233", l ? KW + 4 : 90); if (w[0] < 4 && Math.abs(w[2]) > 2) txt(w[2] < 0 ? "はやい" : "おそい", wx, wy + 11, 7, w[2] < 0 ? "#c5dbff" : "#ffcfa6", "center", "#141233"); g.globalAlpha = 1; }
    if (jam) txt("じゆうに弾いて！ どの鍵も曲に合う", 160, 134, 11, "#ffe27a", "center", "#0a0d26");
    // 円盤の上の字
    if (combo > 1) { var cz = 25 + 5 * Math.max(0, 1 - (t - comboT) / 110); txt(String(combo), 160, 31, cz, combo >= 100 ? "#ffe27a" : CREAM, "center", "#0d0f1f"); txt("コンボ", 160, 49, 7, DIM); } else txt(DS.lang === "ja" ? s.j : s.e, 160, 32, 14, CREAM, "center", "#0d0f1f", 180);
    txt(DS.pad(score(), 6, "0"), 5, 9, 11, CREAM, "left", NAVY); 
    var qz = t - quitT < 2500; RR(qz ? 262 : 298, 4, qz ? 54 : 18, 15, 5); fs(qz ? "#8c2430" : "rgba(43,50,104,.9)", "#5a66a8", 0.8); txt(qz ? "やめる？" : "×", qz ? 289 : 307, 12, qz ? 8.5 : 9, "#fff"); DS.hit("quit", qz ? 262 : 294, 0, 58, 24);
    if (V("auto")) txt("おてほん", 262, 12, 8.5, "#8df0b0", "center", NAVY, 44);
    if (f < 130) { g.globalAlpha = cl((130 - f) / 30, 0, 1); RR(38, 88, 244, 56, 8); fs("rgba(9,12,36,.88)", "#5a66a8", 1); if (V("auto")) { txt("おてほんの演奏です", 160, 108, 12, CREAM); txt("星が線に重なる所を見よう", 160, 126, 9, DIM); } else { txt("星が線に重なったら，鍵にさわる", 160, 104, 11, CREAM); txt("上の円盤は，矢印のほうへこする", 160, 120, 9.5, MG); txt("上の画面のボタンでも弾けます", 160, 134, 7.5, DIM); } g.globalAlpha = 1; }
  }
  function drawSelect() {
    var t = now(); g.fillStyle = "#0b1030"; g.fillRect(0, 0, 320, 240); g.globalAlpha = 0.55; g.drawImage(bg, 0, 0, 320, 240); g.globalAlpha = 1; g.fillStyle = "rgba(9,12,36,.72)"; g.fillRect(0, 0, 320, 154); g.fillStyle = "#0a0e2a"; g.fillRect(0, 154, 320, 86); txt("曲をえらぶ", 8, 11, 11, GOLD, "left"); txt("さわる場所のとおりに音が出ます", 312, 11, 7.5, DIM, "right");
    for (var i = 0; i < SONGS.length; i++) {
      var s = SONGS[i], c = i % 2, r = i >> 1, x = 5 + c * 156, y = 21 + r * 22, on = i === pick.s, b = best[i + ":" + pick.d]; RR(x, y, 153, 20, 5); fs(on ? "#f3dfae" : "rgba(35,42,92,.95)", on ? "#fff" : "#48539a", on ? 1.4 : 0.7);
      star(x + 11, y + 10, on ? 7 + Math.sin(t / 160) * 0.8 : 5.5, on ? "#c0471f" : LC[1 + i % 2]); txt(DS.lang === "ja" ? s.j : s.e, x + 21, y + 10.5, 9.5, on ? "#241608" : CREAM, "left", 0, 100); if (b) txt(RK[b[1]], x + 130, y + 10.5, 10, on ? "#8c2430" : RC[b[1]]); txt(String(s.lv[pick.d]), x + 144, y + 10.5, 11, on ? "#241608" : GOLD); DS.hit("song:" + i, x, y, 153, 21);
    }
    var y0 = 158; txt("難しさ", 8, y0 + 8, 8.5, DIM, "left", 0, 40); for (i = 0; i < 3; i++) button("diff:" + i, 50 + i * 54, y0, 51, 16, DN[i], pick.d === i, [CY, GOLD, "#ff8f6b"][i], 8.5);
    txt("速さ", 8, y0 + 28, 8.5, DIM, "left", 0, 40); for (i = 0; i < 3; i++) button("spd:" + i, 50 + i * 54, y0 + 20, 51, 16, SP[i], pick.v === i, GOLD, 8.5);
    txt("遅れ", 8, y0 + 48, 8.5, DIM, "left", 0, 40); button("ofs:-", 50, y0 + 40, 22, 16, "−", 0, 0, 10); txt((tofs > 0 ? "+" : "") + tofs, 85, y0 + 48.5, 10, CREAM); button("ofs:+", 97, y0 + 40, 22, 16, "＋", 0, 0, 10); button("ofs:a", 124, y0 + 40, 85, 16, autoOfs ? "自動で合わせる" : "自分で決める", autoOfs, "#8df0b0", 8);
    button("auto", 218, y0, 97, 22, pick.m === 2 ? "おてほんを見る" : "自分で弾く", pick.m === 2, "#8df0b0", 9.5); button("go", 218, y0 + 27, 97, 47, "はじめる", 1, "#ffd873", 15);
    var s2 = SONGS[pick.s]; txt((s2.by ? s2.by + "の曲の編曲　" : "") + "テンポ " + s2.bpm + (s2.by === "グリーグ" ? "〜" : ""), 8, y0 + 68, 8, DIM, "left", 0, 205);
  }
  function drawTitle() {
    var t = now(); g.drawImage(bg, 0, 0, 320, 240); g.fillStyle = "rgba(7,10,28,.25)"; g.fillRect(0, 0, 320, 155); var P = [[34, 126], [66, 108], [98, 112], [132, 98], [150, 124], [206, 122], [216, 92]], o = [0, 1, 2, 3, 6, 5, 4, 3]; g.beginPath(); o.forEach(function (k, i) { var p = P[k]; g[i ? "lineTo" : "moveTo"](p[0] + 30, p[1]); }); fs(null, "rgba(244,196,110,.55)", 1);
    P.forEach(function (p, i) { star(p[0] + 30, p[1], 6 + 1.6 * Math.sin(t / 300 + i), i % 2 ? AM : CY, "#fff", 0.8); }); txt("七つの鍵盤と，円盤", 160, 28, 15, CREAM, "center", "#0d0f1f"); var i = Math.floor(t / 260) % 9; if (i < 7) { key(i + 1, 0.9); star(lx(i + 1), KTOP + 27, 11, "#fff", LC[i + 1], 1); }
    RR(92, 128, 136, 22, 11); fs("rgba(9,12,36,.8)", GOLD, 1); txt("さわって はじめる", 160, 139.6, 11, "#fff3c9"); DS.hit("start", 0, 0, 320, 240);
  }
  function drawResult() {
    var t = now(), k = rank(), s = SONGS[V("song")] || SONGS[0], c = [n3(12), n3(15), n3(18), n3(21)], mx = Math.max(1, c[0] + c[1] + c[2] + c[3]), i; g.drawImage(bg, 0, 0, 320, 240); g.fillStyle = "rgba(9,12,36,.8)"; g.fillRect(0, 0, 320, 154); g.fillStyle = "#0a0e2a"; g.fillRect(0, 154, 320, 86);
    txt(DS.lang === "ja" ? s.j : s.e, 160, 13, 13, CREAM); txt(DN[V("diff")] || "", 160, 27, 8, DIM); C(58, 82, 42); fs("#0d0f1f", "#3a3f63", 1.5); for (i = 0; i < 6; i++) { C(58, 82, 24 + i * 3); fs(null, "rgba(150,165,225,.18)", 0.6); } star(58, 82, 36 + Math.sin(t / 300) * 1.5, "rgba(244,196,110,.25)"); txt(V("auto") ? "－" : RK[k], 58, 84, 42, RC[k], "center", "#0d0f1f"); txt(V("auto") ? "おてほん" : V("gauge") >= 32 ? "できた！" : "もうすこし", 58, 133, 10.5, V("gauge") >= 32 ? "#8df0b0" : "#ffb37a");
    for (i = 0; i < 4; i++) { var y = 46 + i * 16; txt(JN[i + 1], 112, y, 9, JC[i + 1], "left"); RR(150, y - 4, 118, 8, 4); fs("rgba(43,50,104,.9)"); if (c[i]) { RR(150, y - 4, Math.max(8, 118 * c[i] / mx), 8, 4); fs(JC[i + 1]); } txt(String(c[i]), 312, y, 10, CREAM, "right"); }
    txt("いちばん長いコンボ", 112, 113, 8.5, DIM, "left"); txt(String(n3(9)), 312, 113, 12, CREAM, "right"); txt("得点", 112, 130, 8.5, DIM, "left"); txt(String(score()), 312, 130, 13, GOLD, "right");
    // 触ったずれの山
    RR(8, 145, 304, 48, 6); fs("rgba(20,25,60,.95)", "#48539a", 0.8); txt("さわった時のずれ", 14, 153, 7.5, DIM, "left"); txt("はやい", 30, 185, 7, "#9cc4ff"); txt("おそい", 290, 185, 7, "#ffb37a");
    if (hist.length > 5) { var h = {}, m = 1, sum = 0; hist.forEach(function (d) { h[d] = (h[d] || 0) + 1; m = Math.max(m, h[d]); sum += d; }); for (i = -7; i <= 7; i++) { var H = 26 * (h[i] || 0) / m; g.fillStyle = Math.abs(i) < 3 ? JC[1] : Math.abs(i) < 5 ? JC[2] : JC[3]; g.fillRect(160 + i * 15 - 5.5, 188 - H, 11, H); } g.fillStyle = "#fff"; g.fillRect(159.6, 158, 0.8, 32); sum /= hist.length; txt("平均 " + (sum > 0 ? "+" : "") + sum.toFixed(1) + " コマ　補正 " + tofs, 306, 153, 7.5, CREAM, "right"); }
    else txt("鍵盤にさわって弾くと，ここに出ます", 160, 172, 9, DIM);
    button("again", 8, 200, 148, 32, "もう一度", 0, 0, 13); button("back", 164, 200, 148, 32, "曲をえらぶ", 1, "#ffd873", 13);
  }
  function draw(q) {
    g = q; T++; layer(); if (!ok()) { night(0.6); txt("ゲームにつないでいます", 160, 120, 12, CREAM); return; }
    if (scene === 2) drawPlay(); else if (scene === 1) drawSelect(); else if (scene === 3) drawResult(); else drawTitle();
    if (now() - secT < 260) { g.globalAlpha = 1 - (now() - secT) / 260; g.fillStyle = NAVY; g.fillRect(0, 0, 320, 240); g.globalAlpha = 1; }
  }
  function order(a) { send([[AT.tk_song, pick.s], [AT.tk_diff, pick.d], [AT.tk_speed, pick.v], [AT.tk_adj, V("adj")], [AT.tk_mode, pick.m], [AT.tk_ofs, tofs & 255], [AT.tk_act, a]]); }
  function tap(id) {
    if (!id || !ok()) return; var a = id.split(":"), n = +a[1];
    if (id === "start") { pick = { s: V("song"), d: V("diff"), v: V("speed"), m: V("mode") }; order(1); }
    else if (a[0] === "song") { if (pick.s === n && V("song") === n) order(2); else { pick.s = n; DS.V.song = n; order(1); } }
    else if (a[0] === "diff") { pick.d = n; DS.V.diff = n; order(1); } else if (a[0] === "spd") { pick.v = n; DS.V.speed = n; order(1); }
    else if (id === "auto") { pick.m = pick.m === 2 ? 0 : 2; DS.V.mode = pick.m; order(1); } else if (id === "go") order(2);
    else if (id === "ofs:a") { autoOfs = !autoOfs; DS.save("nb_auto", autoOfs); } else if (a[0] === "ofs") { tofs = cl(tofs + (a[1] === "+" ? 1 : -1), -4, 10); autoOfs = false; DS.save("nb_auto", false); DS.save("nb_ofs", tofs); }
    else if (id === "quit" && scene === 2) { if (now() - quitT < 2500) { quitT = -1e9; send([[AT.tk_act, 3]]); } else quitT = now(); }
    else if (id === "again") { pick = { s: V("song"), d: V("diff"), v: V("speed"), m: V("mode") }; order(2); } else if (id === "back") { pick = { s: V("song"), d: V("diff"), v: V("speed"), m: V("mode") }; order(1); }
  }
  DS.start({ w: 320, h: 240, init: function () {
      real = !DS.q.get("mock") && !DS.q.get("script") && !DS.q.get("data"); tofs = DS.load("nb_ofs", 2); autoOfs = DS.load("nb_auto", true); best = DS.load("nb_best", {}); var c = document.getElementById("c"); if (!c.addEventListener) return;
      c.addEventListener("pointerdown", down); c.addEventListener("pointermove", move); c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up); c.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") up(e); });
      if (real && window.requestAnimationFrame) (function loop() { if (scene === 2) DS.redraw(); requestAnimationFrame(loop); })();
    }, update: update, draw: draw, tap: tap });
  DS.dbg = function () { return { scene: scene, held: held, dir: dir, cnt: cnt.slice(), ofs: tofs, pos: pos(), notes: notes.length, hist: hist.length, recent: recent.slice(), pick: pick, lang: DS.lang }; };
})();
