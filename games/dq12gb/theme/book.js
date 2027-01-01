/* 冒険の書の部品：革の表紙・紙のページ・仲間の札・地図の名前・戦いの場面・まもの図鑑．deco.js（DK）の上に載せる．
 * games/dq2 の book.js の写し（GB 版だけ，敵が2組の時に名前を段ちがいに書く）
 *   仲間は {spr 絵の名前, name(x, y, 倍率, 色), lv, cls 職業, hp, mhp, mp, mmp, alive, bad 状態の名前} の形で渡す
 *   敵の組は {n 名前, spr 絵の名前, list: [{hp, max, hits あと何回}]} の形で渡す */
window.BK = (function () {
  "use strict";
  var K = window.DK, B = {}, W = 320, TOP = 214;
  // key は紙や表紙の作り置きの名前．色を変えたら key も変える
  var C = B.C = { key: "day", cover: "#5c1c14", cover2: "#2a0a06", grain: "#3c0e0a", glow: "rgba(150,50,30,.5)", gold: "#d8a048", ink: "#3a2210", sub: "#86602f", red: "#b02a14", blue: "#1c5c9c", green: "#2f7a22", line: "rgba(110,70,30,.38)",
    paper: "#ead9ae", paper2: "#dcc690", stain: "#a87c3c", btn: "#a03820", btn2: "#6c1c10", btnInk: "#fff0c8", btnLine: "#3c0c06", tabOn: "#ffeebc", tabOn2: "#e8c884", tabOff: "#8c2c1c", tabOff2: "#5c140c", tabInk: "#7a1408", tabInk2: "#ffe6b8", bar: "#2c0a06", well: "#d2e4c0", label: "#4a1408", halo: "rgba(255,244,206,.95)" };
  B.skin = function (o) { for (var k in o) C[k] = o[k]; if (o.face) MIN = "px " + o.face; };      // face＝見出しの字体
  var MIN = "px 'Hiragino Mincho ProN','Noto Serif CJK JP','Noto Serif JP','Hiragino Kaku Gothic ProN','Noto Sans CJK JP',serif";
  // ゲームの字は「り・へ」がひらがなとカタカナで同じ形なので，本体フォントで書くときは，カタカナの名前なら直す
  B.kn = function (s) { s = String(s || ""); return DS.lang === "ja" && /[ァ-ヶ]/.test(s) ? s.replace(/り/g, "リ").replace(/へ/g, "ヘ").replace(/べ/g, "ベ").replace(/ぺ/g, "ペ") : s; };
  var serif = B.serif = function (s, x, y, z, c, al, mx, edge, ew) {
    var g = DS.g, t = DS.tr(s); g.font = "900 " + z + MIN; mx = mx || 300; var w = g.measureText(t).width; if (w > mx && mx > 0) { var q = Math.max(z * 0.68, z * mx / w); y += (z - q) / 2; z = q; g.font = "900 " + z + MIN; }
    g.textBaseline = "top"; g.textAlign = al || "left"; if (edge) { g.lineJoin = "round"; g.lineWidth = ew || z / 4; g.strokeStyle = edge; g.strokeText(t, x, y, mx); } g.fillStyle = c; g.fillText(t, x, y, mx); g.textAlign = "left";
  };
  B.serifW = function (s, z) { var g = DS.g; g.font = "900 " + z + MIN; return g.measureText(DS.tr(s)).width; };
  B.cover = function (more) {
    K.bg("wood", { key: "cv" + C.key, n: 1, c: [C.cover], line: C.grain, more: function (g, w, h) { g.fillStyle = K.rad(g, 160, 100, 40, 240, [C.glow, "rgba(0,0,0,.72)"]); g.fillRect(0, 0, w, h); g.strokeStyle = C.gold; g.lineWidth = 1; K.rr(g, 2, 2, w - 4, 209.5, 5); g.stroke(); if (more) more(g, w, h); } });
  };
  B.page = function (x, y, w, h, key, seed) { K.card(x, y, w, h, { kind: "paper", key: (key || "") + C.key, seed: seed || 7, r: 3, c: C.paper, c2: C.paper2, stain: C.stain }); };
  B.rule = function (x, y, w) { DS.g.fillStyle = C.line; DS.g.fillRect(x, y, w, 0.7); };
  var gauge = B.gauge = function (x, y, w, h, v, m, c, c2) {
    var g = DS.g, r = m > 0 ? Math.max(0, Math.min(1, v / m)) : 0; K.rr(g, x, y, w, h, h / 2); g.fillStyle = "#20140c"; g.fill(); K.rr(g, x + 1, y + 1, w - 2, h - 2, h / 2); g.fillStyle = "#6a5644"; g.fill();
    if (r > 0) { K.rr(g, x + 1, y + 1, Math.max(h - 2, (w - 2) * r), h - 2, h / 2); g.fillStyle = K.grad(g, 0, y, 0, y + h, [c2, c]); g.fill(); g.fillStyle = "rgba(255,255,255,.4)"; g.fillRect(x + h / 2, y + 1.8, Math.max(0, (w - 2) * r - h), h * 0.16); }
  };
  B.hpGauge = function (x, y, w, h, v, m) { var r = m > 0 ? v / m : 0; gauge(x, y, w, h, v, m, r > 0.5 ? "#2f8f1c" : r > 0.25 ? "#c88400" : "#b01c0c", r > 0.5 ? "#90e050" : r > 0.25 ? "#ffd84a" : "#ff6a4a"); };
  B.mpGauge = function (x, y, w, h, v, m) { gauge(x, y, w, h, v, m, "#1c5cb0", "#70c0ff"); };
  B.hpInk = function (v, m) { var r = m > 0 ? v / m : 0; return r > 0.5 ? C.green : r > 0.25 ? "#b86c00" : C.red; };
  B.plate = function (id, x, y, w, h, s, on, z) { K.btn(id, x, y, w, h, s, on, { c: C.btn, c2: C.btn2, on: "#ffe08a", on2: "#d89a28", line: C.btnLine, ink: C.btnInk, z: z || 11 }); };
  // 地図の窓のふち（紙の地図帳に貼った地図）
  B.frame = function (x, y, w, h) { var g = DS.g; g.save(); g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 8; g.shadowOffsetY = 3; g.fillStyle = C.paper; g.fillRect(x - 3, y - 3, w + 6, h + 6); g.restore(); g.strokeStyle = C.gold; g.lineWidth = 1; g.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1); };
  B.box = function (x, y, w, h, fn) { var g = DS.g; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); fn(g); g.restore(); };

  // ---- 地図の上の印と名前 ----
  function overlap(a, b) { return a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3]; }
  // list: [{x, y, s 名前, r 印の半径, must 必ず書く, z 大きさ, at [dx, dy] 置き場所を決め打ち}] → 重ならない所を選んで書く（入らない名前は省く）
  B.labels = function (list, x0, y0, w0, h0) {
    var used = list.map(function (p) { return [p.x - p.r, p.y - p.r, p.r * 2, p.r * 2]; }), said = {};
    list.slice().sort(function (a, b) { return (b.must ? 1 : 0) - (a.must ? 1 : 0); }).forEach(function (p) {
      if (!p.s || said[p.s] && !p.dup) return; var z = p.z || 9, w = Math.min(p.mx || 74, B.serifW(p.s, z)) + 3, h = z + 1.5, r = p.r, best = null;
      (p.at ? [p.at] : [[-w / 2, r + 0.5], [-w / 2, -r - h], [r + 1, -h / 2], [-w - r - 1, -h / 2], [-w * 0.2, r + 0.5], [-w * 0.8, r + 0.5], [-w * 0.2, -r - h], [-w * 0.8, -r - h], [r + 1, 1], [-w - r - 1, 1], [r + 1, -h - 1], [-w - r - 1, -h - 1], [-w / 2, r + 7], [-w / 2, -r - h - 7]]).forEach(function (d) {
        var q = [Math.max(x0 + 1, Math.min(x0 + w0 - w - 1, p.x + d[0])), p.y + d[1], w, h], n = 0; if (q[1] < y0 || q[1] + h > y0 + h0) return; used.forEach(function (u) { if (overlap(q, u)) n += u[4] || 1; }); if (!best || n < best[4]) best = q.concat(n);
      });
      if (!best || best[4] > (p.must ? 99 : 0)) return; said[p.s] = 1; used.push(best.slice(0, 4).concat(6)); serif(p.s, best[0] + w / 2, best[1], z, C.label, "center", w - 1, C.halo, 2.4);
    });
  };
  // 一度だけ描いて使い回す（中では DS.g が作り置きの絵になる）
  B.layer = function (key, x, y, w, h, fn) { DS.g.drawImage(K.tex(key, w, h, function (g) { var o = DS.g; DS.g = g; try { fn(g); } finally { DS.g = o; } }), x, y, w, h); };
  // 立っている一行と光の輪
  B.hero = function (x, y, s, spr) {
    var g = DS.g, t = (DS.tick % 24) / 24; g.strokeStyle = "rgba(255,255,255," + (1 - t) + ")"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 5 + t * 16, 0, 7); g.stroke();
    g.fillStyle = K.rad(g, x, y, 1, 16, ["rgba(255,250,180,.95)", "rgba(255,225,90,0)"]); g.fillRect(x - 16, y - 16, 32, 32); g.fillStyle = "rgba(40,16,0,.5)"; g.beginPath(); g.ellipse(x, y + 1.2, 5 * s, 1.8 * s, 0, 0, 7); g.fill();
    if (!K.sticker(spr, x, y - 7 * s - Math.abs(Math.sin(DS.tick * 0.28)) * 1.8, s, { edge: 1.4, color: "#fffbe0", flat: true })) { g.fillStyle = "#e02818"; g.strokeStyle = "#fff"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - 7, y - 9, x - 5, y - 13); g.arc(x, y - 13, 5, Math.PI, 0); g.quadraticCurveTo(x + 7, y - 9, x, y); g.fill(); g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y - 13, 2, 0, 7); g.fill(); }
  };
  B.sign = function (s, cx, y, z) { z = z || 9; var w = Math.min(110, DS.lang === "ja" ? DS.sysW(s, z) : K.fitw(s, z)) + 10, x = Math.max(2, Math.min(W - w - 2, cx - w / 2)); K.card(x, y, w, z + 5, { c: "#fff0c4", c2: "#ecca88", line: "#5a3010", r: 3, key: "sign" }); serif(s, x + w / 2, y + 2, z, "#3a2210", "center", w - 6); };

  // 人の姿．絵が無い人（一緒に歩く人など）は，丸い札に名前の1字目
  B.face = function (m, x, y, s, sil) { if (K.artc(m.spr, x, y, s, sil ? { sil: sil } : null)) return; var g = DS.g; g.fillStyle = sil || C.btn; g.beginPath(); g.arc(x, y, 7 * s, 0, 7); g.fill(); g.strokeStyle = C.gold; g.lineWidth = 0.9; g.stroke(); serif(m.initial || "★", x, y - 5 * s, 9 * s, C.btnInk, "center", 13 * s); };

  // ---- 仲間の札 ----
  function plaque(m, x, y, w, h, o) {
    o = o || {}; var g = DS.g, dead = !m.alive, low = m.alive && m.mhp && m.hp <= m.mhp / 4; K.card(x, y, w, h, { kind: "paper", key: "pq" + C.key + (dead ? "x" : ""), seed: 31, r: 4, c: dead ? "#b8a8a0" : C.paper, c2: dead ? "#94847c" : C.paper2, stain: C.stain });
    if (o.on || low && DS.tick & 8) { g.strokeStyle = o.on ? "#ffd84a" : "#ff4028"; g.lineWidth = 2; K.rr(g, x + 0.8, y + 0.8, w - 1.6, h - 1.6, 4); g.stroke(); } if (o.id) DS.hit(o.id, x, y, w, h);
  }
  // いつも見える帯（高さ 40）．sel を渡すと，押して人を選べる
  B.STRIP = 42;
  B.strip = function (ms, sel) {
    var g = DS.g, n = Math.max(1, ms.length), w = Math.min(105.4, (W - 4) / n), x0 = (W - w * n) / 2; g.fillStyle = K.grad(g, 0, 0, 0, 42, [C.cover, C.cover2]); g.fillRect(0, 0, W, 42); g.fillStyle = C.gold; g.fillRect(0, 41, W, 0.9);
    ms.forEach(function (m, i) {
      var x = x0 + i * w + 1, q = w - 2; plaque(m, x, 2, q, 37, { id: sel === undefined ? null : "who:" + m.k, on: sel === m.k }); var fs = K.size(m.spr), tall = B.tallFace && fs[1] > 18; if (tall) { g.save(); g.beginPath(); g.rect(x, 2, 19, 16.6); g.clip(); } B.face(m, x + 9, tall ? 2.6 + fs[1] / 2 : 10, 1, m.alive ? null : "#6a5a54"); if (tall) g.restore();      /* 縦長の絵のゲーム（DQ3 SFC）は，頭から肩までを出す．余白つきの絵のゲームでは使わない */ m.name(x + 18.5, 5, 1, C.ink);
      var bad = !m.alive ? "しに" : m.bad, lw = DS.textW(String(m.lv)); if (bad) K.fitx(bad, x + q - 3, 4.6, 9, C.red, "right", q - 53, true); else if (m.lv !== "" && q > 70) { K.num(m.lv, x + q - 2, 5, 1, C.ink, { al: "right" }); K.fitx("Lv", x + q - 2.6 - lw, 6, 6.8, C.sub, "right", 8); }
      K.num(m.hp, x + 27, 19.4, 1, B.hpInk(m.hp, m.mhp), { al: "right" }); B.hpGauge(x + 30, 19.6, q - 33, 7, m.hp, m.mhp); K.num(m.mp, x + 27, 28.8, 1, C.blue, { al: "right" }); B.mpGauge(x + 30, 29, q - 33, 7, m.mp, m.mmp);
    });
    if (!ms.length) K.fitx("冒険の書を ひらくと ここに 仲間が ならびます", 160, 15, 11, C.btnInk, "center", 300);
  };
  // 右のページに縦に並べる（1 人ぶんの高さ h）
  B.column = function (ms, x, y, w, h) {
    ms.forEach(function (m, i) {
      var yy = y + i * h; if (i) B.rule(x, yy - 1.4, w); B.face(m, x + 9, yy + 10, 1.333, m.alive ? null : "#8a7a70"); m.name(x + 21, yy + 1, 1, C.ink); if (m.lv !== "") K.fitx("Lv", x + w - 2 - DS.textW(String(m.lv)), yy + 1, 8, C.sub, "right", 10); K.num(m.lv, x + w, yy + 1, 1, C.ink, { al: "right" });
      var bad = !m.alive ? "しに" : m.bad; if (bad) K.fitx(bad, x + 9, yy + 20, 8, C.red, "center", 20, true);
      K.num(m.hp, x + 46, yy + 11, 1, B.hpInk(m.hp, m.mhp), { al: "right" }); B.hpGauge(x + 49, yy + 11.6, w - 49, 7, m.hp, m.mhp); K.num(m.mp, x + 46, yy + 20.4, 1, C.blue, { al: "right" }); B.mpGauge(x + 49, yy + 21, w - 49, 7, m.mp, m.mmp);
    });
  };

  // ---- 戦いの場面 ----
  function clouds(g, c) { [[46, 22, 1], [150, 14, 0.7], [226, 30, 1.2], [300, 12, 0.8]].forEach(function (q) { g.fillStyle = c; [[0, 0, 12], [12, -5, 13], [25, 0, 11], [12, 3, 15]].forEach(function (p) { g.beginPath(); g.ellipse(q[0] + (p[0] - 12) * q[2], q[1] + p[1] * q[2], p[2] * q[2], p[2] * 0.55 * q[2], 0, 0, 7); g.fill(); }); }); }
  var SKY = { day: ["#2c7cd8", "#74bcf4", "#d8f0fc"], dusk: ["#5c3c8c", "#e87850", "#ffd888"], night: ["#080c2c", "#1c2c64", "#4c5c98"], dawn: ["#2c3c7c", "#a878a8", "#ffd0a0"] };
  var LAND = { day: [["#8aa4c8", "#6c88b0"], ["#5c9a5a", "#48824a"], ["#a4dc54", "#6cb830", "#3c8420"]], dusk: [["#8c6890", "#705078"], ["#745c48", "#5c4838"], ["#d0a848", "#94803c", "#54501c"]], night: [["#30407c", "#243064"], ["#1c3854", "#142c44"], ["#30685c", "#1c4a4c", "#0c2834"]], dawn: [["#7078a8", "#586090"], ["#4c6c68", "#3c5854"], ["#a4b468", "#64904c", "#345c34"]] };
  B.scene = function (kind, t, h0) {
    var hh = h0 || 140, dy = hh - 140; t = SKY[t] ? t : "day";
    K.put("scene:" + kind + t + hh, 0, 0, 320, hh, function (g, w, h) {
      var R = K.rnd(12), i, x, y, L = LAND[t];
      if (kind === "field" || kind === "sea") {
        g.fillStyle = K.grad(g, 0, 0, 0, 90 + dy, SKY[t]); g.fillRect(0, 0, w, h);
        if (t === "night") { for (i = 0; i < 90; i++) { g.globalAlpha = 0.3 + R() * 0.7; g.fillStyle = "#fff"; var z0 = R() < 0.12 ? 1.4 : 0.7; g.fillRect(R() * w, R() * 76, z0, z0); } g.globalAlpha = 1; g.fillStyle = K.rad(g, 46, 40, 6, 46, ["rgba(255,250,210,.6)", "rgba(255,250,210,0)"]); g.fillRect(0, 0, 100, 90); g.fillStyle = "#fff6cc"; g.beginPath(); g.arc(46, 40, 13, 0, 7); g.fill(); g.fillStyle = "rgba(200,190,150,.5)"; [[42, 36, 3], [51, 44, 2.4], [49, 34, 1.6]].forEach(function (c) { g.beginPath(); g.arc(c[0], c[1], c[2], 0, 7); g.fill(); }); }
        else clouds(g, t === "day" ? "rgba(255,255,255,.92)" : "rgba(255,226,200,.75)");
        if (kind === "sea") {
          g.fillStyle = K.grad(g, 0, 84 + dy, 0, h, t === "night" ? ["#24407c", "#142c60", "#0a1840"] : t === "day" ? ["#4ca8e8", "#2070c8", "#104890"] : ["#b06878", "#5c4c88", "#2c2c64"]); g.fillRect(0, 84 + dy, w, h); for (i = 0; i < 150; i++) { x = R() * w; y = 88 + dy + Math.pow(R(), 0.8) * (h - 88 - dy); var q = (y - 80 - dy) / 26; g.strokeStyle = "rgba(255,255,255," + (0.18 + R() * 0.35) + ")"; g.lineWidth = 0.6 + q * 0.4; g.beginPath(); g.moveTo(x - 4 * q, y); g.quadraticCurveTo(x, y - 2 * q, x + 4 * q, y); g.stroke(); } return;
        }
        var ridge = function (base, amp, col, snow, seed) { var r = K.rnd(seed); for (var x = -20; x < w + 20; x += 26 + r() * 22) { var ph = amp * (0.6 + r() * 0.6), pw = ph * 1.15; g.fillStyle = col[0]; g.beginPath(); g.moveTo(x - pw, base); g.lineTo(x, base - ph); g.lineTo(x + pw, base); g.fill(); g.fillStyle = col[1]; g.beginPath(); g.moveTo(x, base - ph); g.lineTo(x + pw, base); g.lineTo(x + pw * 0.1, base); g.lineTo(x - ph * 0.08, base - ph * 0.5); g.fill(); if (snow) { g.fillStyle = t === "night" ? "#a8b8e0" : "#fff"; g.beginPath(); g.moveTo(x, base - ph); g.lineTo(x + pw * 0.26, base - ph * 0.74); g.lineTo(x + pw * 0.08, base - ph * 0.8); g.lineTo(x - pw * 0.08, base - ph * 0.7); g.lineTo(x - pw * 0.24, base - ph * 0.76); g.fill(); } } };
        ridge(88 + dy, 44, L[0], true, 5); ridge(92 + dy, 26, L[1], false, 9);
        g.fillStyle = K.grad(g, 0, 84 + dy, 0, h, L[2]); g.beginPath(); g.moveTo(0, 90 + dy); g.quadraticCurveTo(80, 80 + dy, 170, 88 + dy); g.quadraticCurveTo(260, 95 + dy, 320, 85 + dy); g.lineTo(320, h); g.lineTo(0, h); g.fill();
        for (i = 0; i < 230; i++) { x = R() * w; y = 92 + dy + Math.pow(R(), 0.8) * (h - 92 - dy); var z = (y - 80 - dy) / 30; g.strokeStyle = R() < 0.5 ? "rgba(10,50,20,.45)" : t === "night" ? "rgba(140,200,220,.35)" : "rgba(220,255,140,.55)"; g.lineWidth = 0.5 + z * 0.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 3, y - 2 - z * 2); g.stroke(); }
      } else {
        var cas = kind === "castle"; K.paint.stone(g, w, h, { c: cas ? "#5a3450" : "#4c4a58", gap: "#120e18", bh: 20, bw: 40, seed: 6 }); g.fillStyle = K.grad(g, 0, 90 + dy, 0, h, cas ? ["#3a1c34", "#7a4060"] : ["#2a2832", "#6a6674"]); g.fillRect(0, 104 + dy, 320, h);
        g.strokeStyle = "rgba(0,0,0,.4)"; g.lineWidth = 1; for (i = -8; i < 9; i++) { g.beginPath(); g.moveTo(110 + i * 26, 104 + dy); g.lineTo(110 + i * 56, h); g.stroke(); } for (y = 110 + dy; y < h; y += 9) { g.beginPath(); g.moveTo(0, y); g.lineTo(320, y); g.stroke(); }
        [22, 208].forEach(function (x) { g.fillStyle = K.rad(g, x, 46, 2, 62, ["rgba(255,190,80,.75)", "rgba(255,120,20,0)"]); g.fillRect(x - 62, 0, 124, 120); g.fillStyle = "#4a2a14"; g.fillRect(x - 2, 52, 4, 22); g.fillStyle = "#ff9020"; g.beginPath(); g.moveTo(x - 6, 52); g.quadraticCurveTo(x - 7, 40, x, 32); g.quadraticCurveTo(x + 7, 40, x + 6, 52); g.fill(); g.fillStyle = "#ffe880"; g.beginPath(); g.moveTo(x - 3, 52); g.quadraticCurveTo(x - 3, 44, x, 40); g.quadraticCurveTo(x + 3, 44, x + 3, 52); g.fill(); });
      }
    });
  };
  // 組ごとの敵を並べる．x0〜x0+w の幅，足もと by．体の下に HP の帯と数，あと何回
  var last = {}, hitT = {};
  B.foes = function (gs, x0, w, by, top) {
    var g = DS.g, n = 0, tw = 0, mh = 1; gs.forEach(function (q) { var z = K.size(q.spr); if (!z[0]) z = [24, 24]; q.z = z; n += q.list.length; tw += Math.max(z[0], 20) * q.list.length; mh = Math.max(mh, z[1]); }); if (!n) return;
    var gap = 4, s = Math.min((w - n * gap) / tw, (by - top) / mh, 4), min = 25, fr = s >= 1 ? Math.floor(s * 3) / 3 : s, wid = [], sum = 0; gs.forEach(function (q) { var c = Math.max(min, Math.max(q.z[0], 20) * fr) + gap; wid.push(c); sum += c * q.list.length; }); var k = sum > w ? w / sum : 1, x = x0 + (w - sum * k) / 2, id = 0;
    gs.forEach(function (q, gi) {
      var cw = wid[gi] * k, gx = x;
      q.list.forEach(function (e) {
        var cx = x + cw / 2, key = id++, dead = e.hp <= 0, sc = Math.min(fr, (cw + 4) / Math.max(1, q.z[0])); if (sc > 1) sc = Math.floor(sc * 3) / 3; if (last[key] !== undefined && e.hp < last[key]) hitT[key] = 10; last[key] = e.hp; if (hitT[key] > 0) hitT[key]--;
        g.fillStyle = "rgba(0,0,0,.32)"; if (!dead) { g.beginPath(); g.ellipse(cx, by - 1, q.z[0] * sc * 0.5, 3.4, 0, 0, 7); g.fill(); }
        var sx = hitT[key] ? Math.sin(hitT[key] * 2.4) * 3 : 0, h = q.z[1] * sc, bob = Math.sin(DS.tick * 0.16 + key) * 0.8;
        if (dead) K.artb(q.spr, cx, by, sc, { sil: "#ffffff", a: 0.25 }); else if (hitT[key] > 4 && hitT[key] & 1) K.artb(q.spr, cx + sx, by + bob, sc, { sil: "#fff" });
        else if (!K.sticker(q.spr, cx + sx, by - h / 2 + bob, sc, { edge: 1, color: "#140a10", flat: true })) { K.card(cx - 11, by - 26, 22, 24, { c: "#3a2030", c2: "#1a0c18", r: 11, key: "nofoe" }); serif("？", cx, by - 23, 16, "#ffe8a0", "center", 20); }
        var bw = cw - 3; if (dead) K.fitx("たおした", cx, by + 6, 8, "#fff", "center", bw + 2, true); else { B.hpGauge(cx - bw / 2, by + 3, bw, 7, e.hp, e.max); K.num(e.hp, cx, by + 11.6, cw >= 34 ? 1.333 : 1, "#fff", { al: "center", edge: "#180c08" }); if (e.hits) { var ht = e.hits > 99 ? "99＋" : e.hits + "回", hz = Math.min(9.5, (cw - 1) / Math.max(1, K.fitw(ht, 10)) * 10); K.txt(ht, cx, by + (cw >= 34 ? 24.4 : 21) + (9.5 - hz) / 2, hz, "#ffe890", "center", "#180c08", 2); } }
        x += cw;
      });
      q.x = gx + cw * q.list.length / 2; q.w = cw * q.list.length;
    });
  };
  B.battle = function (o) {
    var g = DS.g, gs = o.groups, left = 0, i; B.scene(o.kind || "field", o.time, 150); gs.forEach(function (q) { q.left = q.list.filter(function (e) { return e.hp > 0; }).length; left += q.left; });
    if (gs.length) {
      B.foes(gs, 5, 222, 113, gs.length > 1 ? 30 : 32);
      if (gs.length === 1) { serif(B.kn(gs[0].n), 9, 6, 21, "#fff", "left", 178, "#1c0c04", 5); if (gs[0].list.length > 1) K.num("×" + gs[0].left, 224, 9, 1.667, "#ffe890", { al: "right", edge: "#1c0c04" }); }
      else gs.forEach(function (q, i) { var odd = i & 1, t = B.kn(q.n), nx = q.list.length > 1 ? 18 : 0, w = Math.min(B.serifW(t, 12), gs.length > 2 ? 104 : 88), cx = Math.max(6 + (w + nx) / 2, Math.min(226 - (w + nx) / 2, q.x)), y = odd ? 18 : 4; serif(t, cx - nx / 2, y, 12, q.left ? "#fff" : "#a0a0a0", "center", w, "#1c0c04", 3.6); if (nx) K.num("×" + q.left, cx + w / 2 + nx / 2 + 1, y + 2.4, 1, "#ffe890", { al: "right", edge: "#1c0c04" }); });
    } else serif("‥‥", 10, 7, 22, "#fff", "left", 90, "#1c0c04", 5);
    B.page(232, 5, 84, 118, "cnt", 23);
    if (gs.length && !left) { serif("たおした！", 274, 40, 15, C.red, "center", 76); K.star(274, 80, 16, "#f0a818", DS.tick * 0.05); }
    else if (o.big) {
      K.fitx("こうげき あと", 274, 10, 10, C.ink, "center", 78, true); serif(o.big > 99 ? "99＋" : String(o.big), 274, o.big > 99 ? 32 : o.big > 9 ? 25 : 18, o.big > 99 ? 36 : o.big > 9 ? 46 : 58, C.red, "center", 80, "#fff2c8", 5); K.fitx("回くらいで", 274, 76, 11, C.ink, "center", 78, true); K.fitx(left > 1 ? "ぜんぶ たおせる" : "たおせる", 274, 89, 10, C.ink, "center", 78, true); B.rule(240, 102, 68); K.fitx(o.note || "（めやす）", 274, 106, 8.5, C.sub, "center", 78);
    } else { K.fitx("てきの HP は", 274, 40, 10, C.ink, "center", 76); K.fitx("左の帯で", 274, 54, 10, C.ink, "center", 76); }
    // 仲間
    g.fillStyle = K.grad(g, 0, 150, 0, TOP, [C.cover, C.cover2]); g.fillRect(0, 150, W, 64); g.fillStyle = C.gold; g.fillRect(0, 149.4, W, 1.1);
    var ms = o.members, n = Math.max(1, ms.length), w = Math.min(104, 316 / n), x0 = (W - w * n) / 2;
    ms.forEach(function (m, i) {
      var x = x0 + i * w + 1, q = w - 2; plaque(m, x, 153, q, 58); B.face(m, x + 13, 166, 1.333, m.alive ? null : "#6a5a54"); m.name(x + 27, 157, q > 90 ? 1.333 : 1, C.ink); if (!m.alive || m.bad) K.fitx(m.alive ? m.bad : "しに", x + 28, 167, 9.5, C.red, "left", q - 32, true); else if (m.note) K.fitx(m.note, x + 28, 167.5, 8.5, C.sub, "left", q - 31);
      K.fitx("HP", x + 4, 180, 8.5, C.sub, "left", 14, true); K.num(m.hp, x + q - 4, 178.6, 1.333, B.hpInk(m.hp, m.mhp), { al: "right" }); B.hpGauge(x + 19, 181, q - 24 - DS.textW(String(m.hp)) * 1.333, 7, m.hp, m.mhp);
      K.fitx(C.mp || "MP", x + 4, 195, 8.5, C.sub, "left", 14, true); K.num(m.mp, x + q - 4, 193.6, 1.333, C.blue, { al: "right" }); B.mpGauge(x + 19, 196, q - 24 - DS.textW(String(m.mp)) * 1.333, 7, m.mp, m.mmp);
    });
  };
  B.battleEnd = function () { last = {}; hitT = {}; };

  // ---- まもの図鑑（仲間の帯の下，y 44〜212）．o: {n 数, name(i), spr(i), seen(i), kills(i), rows(i) [[見出し, 値]…], page, sel} ----
  B.PER = 10;
  B.bestiary = function (o) {
    var g = DS.g, per = B.PER, pages = Math.max(1, Math.ceil(o.n / per)), pg = o.page, i, seen = 0, kills = 0; for (i = 0; i < o.n; i++) { if (o.seen(i)) seen++; kills += o.kills(i) || 0; }
    B.page(3, 44, 314, 168, "bk", 19); serif(o.title || "まもの図鑑", 10, 47.5, 12, C.red, "left", 76); K.fitx("であった", 88, 49.5, 9.5, C.sub, "left", 32); K.num(seen + "/" + o.n, 178, 49, 1, C.ink, { al: "right" }); K.fitx("たおした", 186, 49.5, 9.5, C.sub, "left", 40); K.num(kills, 252, 49, 1, C.red, { al: "right" });
    B.plate("pgprev", 258, 46, 18, 16, "◀"); K.num((pg + 1), 285, 50, 1, C.ink, { al: "center" }); B.plate("pgnext", 295, 46, 18, 16, "▶");
    for (i = 0; i < per; i++) {
      var id = pg * per + i; if (id >= o.n) break; var x = 8 + (i % 5) * 61, y = 64 + (i / 5 | 0) * 52, s = o.seen(id), on = id === o.sel, sp = o.spr(id); K.well(x, y, 58.5, 50, on ? "#ffe9a0" : s ? C.well : "rgba(90,60,30,.28)", 4); if (on) { g.strokeStyle = C.red; g.lineWidth = 1.5; K.rr(g, x, y, 58.5, 50, 4); g.stroke(); }
      if (!K.has(sp)) serif("？", x + 29, y + 9, 22, C.sub, "center", 40); else { var z = K.size(sp), q = Math.min(50 / z[0], 34 / z[1], 1.667); if (q >= 1) q = Math.floor(q * 3) / 3; K.artb(sp, x + 29, y + 37, q, s ? null : { sil: "rgba(90,64,40,.62)" }); } K.fitx(s ? B.kn(o.name(id)) : "？？？", x + 29, y + 38.6, 9, s ? C.ink : C.sub, "center", 55, on); if (o.kills(id)) K.num(o.kills(id), x + 56, y + 2.4, 1, C.red, { al: "right" }); DS.hit("mon:" + id, x, y, 61, 52);
    }
    var y1 = 170; B.rule(9, y1 - 1.6, 302);
    if (o.seen(o.sel)) {
      var rows = o.rows(o.sel), cw = 300 / Math.max(1, rows.length); serif(B.kn(o.name(o.sel)), 11, y1 + 2, 14, C.ink, "left", 128); K.fitx("であった", 148, y1 + 5, 10, C.sub, "left", 42); K.num(o.seen(o.sel), 220, y1 + 5, 1.333, C.ink, { al: "right" }); K.fitx("たおした", 230, y1 + 5, 10, C.sub, "left", 42); K.num(o.kills(o.sel) || 0, 308, y1 + 5, 1.333, C.red, { al: "right" });
      rows.forEach(function (r, i) { var x = 10 + (i + 0.5) * cw; K.fitx(r[0], x, y1 + 18.6, 8.5, C.sub, "center", cw - 4); K.num(r[1], x, y1 + 28.6, 1.333, C.ink, { al: "center" }); });
    } else K.fitx("出会った敵をタッチすると 強さを表示します", 160, y1 + 14, 11, C.sub, "center", 290);
  };
  B.tabs = function (names, cur) { K.tabs(names, cur, { on: C.tabOn, on2: C.tabOn2, off: C.tabOff, off2: C.tabOff2, inkOn: C.tabInk, inkOff: C.tabInk2, bg: C.bar, line: C.bar, z: 12 }); };
  // ---- お知らせ ----
  var msg = "", msgT = 0; B.say = function (s) { msg = s; msgT = 75; };
  B.toast = function () { if (msgT <= 0) return; msgT--; var w = Math.min(290, K.fitw(msg, 12) + 28); K.card(160 - w / 2, 184, w, 24, { c: "#fff4cc", c2: "#f0d488", line: "#8a5a1c", r: 12, key: "toast" }); K.fitx(msg, 160, 189.5, 12, "#3a2210", "center", w - 12, true); };
  return B;
})();
