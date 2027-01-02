/* がんばれゴエモン ゆき姫救出絵巻：えず（町の絵図・道中・ひみつの迷路）／しながき（この町の店）／もちもの（装備と千両箱）／たびにっき（つづきの言葉の控え） */
(function () {
  "use strict";
  var TABS = ["えず", "しながき", "もちもの", "たびにっき"], tab = +(DS.q.get("tab") || 0), msg = "", msgT = 0, zoom = +(DS.q.get("zoom") || 0), sel = -1, camX = null, camY = 0, hide = 0, seenMaze = false, seenEntry = false, fill = null, page = 0;
  var save = DS.load("goemon1", { box: 0, diary: [] }), pick = 0;
  var STAGE = ["謎の女ゆうれい", "こばん猫を探せ", "からくり遊園地", "打倒おたふく隊", "侵入！忍者屋敷", "恐怖天狗山の怪", "伝説の白鏡", "ゆき姫を救え！", "ゆき姫救出絵巻"], KAN = "一二三四五六七八九";
  var TYPE = { 0: ["家", "じぶんの いえ", "#6a5a48"], 1: ["万", "よろずや", "#b02838"], 2: ["飯", "めしや", "#6a3c98"], 3: ["旅", "おおえどツーリスト", "#d05880", "おかねを はらって 旅に 出る 店"], 4: ["職", "しごとの あっせん", "#2f7a58", "はたらき口を しょうかいして くれる"], 5: ["迷", "ひみつの めいろ", "#d86018", "宝が いっぱいの 迷路．中に 入ると，ここに 迷路の 絵図が 出ます"], 6: ["占", "うらないの やかた", "#a02020", "おかねを はらって 運だめし"], 7: ["賽", "とばく", "#4a3a88", "さいころ 3つの 合計を あてる"], 8: ["話", "みんか", "#7a7468", "うわさばなしが きける"], 11: ["記", "たびにっき", "#c03060", "旅の日記を つける 店．日記の ことばは，下の画面が ひかえます"], 12: ["遊", "ゲームセンター", "#2858a8", "1かいごとに おかねを はらって あそぶ"], 14: ["馬", "けいば", "#3a7a30", "うまに かける"], 15: ["絵", "えあわせ", "#c06818", "ふだを めくって 絵を あわせる"], 16: ["問", "くいず", "#2878a0", "くいずに こたえる"], 18: ["見", "みせものごや", "#98386a", "みせものを 見る"], 19: ["は", "バーガーや", "#c83018", "たべると げんきが 出る"], 20: ["宿", "はたご", "#285890", "まつ・たけ・うめの へやに とまる"], 21: ["術", "どうじょう", "#403c38", "しゅぎょうして 術を さずかる．つかえるのは このステージだけ"], 22: ["湯", "おふろ", "#2888a0", "あせを ながして さっぱり"], 24: ["富", "たからくじ", "#b88810", "くじを かう"], 28: ["旅", "おおえどツーリスト", "#d05880", "しこくの 旅の 店"], 30: ["牢", "ろうや", "#4a4a4a", "だれかが つかまって いる"] };
  [9, 10, 26, 27, 29].forEach(function (k) { TYPE[k] = TYPE[8]; });
  var ITEM = { 0x10: ["きんのかぶと", "k1"], 0x11: ["てつかぶと", "k2"], 0x12: ["かさ", "k3"], 0x20: ["きんのよろい", "y1"], 0x21: ["かたびら", "y2"], 0x22: ["みの", "y3"], 0x30: ["わらじ", "wara"], 0x40: ["うめおにぎり", "ume"], 0x41: ["おにぎり", "oni"], 0x50: ["てがた", "teg"], 0x51: ["じしょ", "jis"], 0x60: ["すなどけい", "", "時"], 0x63: ["ばくだん5こ", "", "爆"], 0x64: ["ばくだん3こ", "", "爆"], 0x66: ["1あっぷ", "face"], 0x67: ["1あっぷ", "face"], 0x80: ["そば"], 0x81: ["かばやき"], 0x82: ["えどまえずし"], 0x83: ["そうめん"], 0x84: ["さぬきうどん"], 0x85: ["たいめし"], 0x86: ["おこのみやき"], 0x87: ["きつねうどん"], 0x8A: ["かきのはずし"], 0x88: ["はなみだんご"], 0x89: ["さくらもち"], 0x8B: ["なまやつはし"], 0x8C: ["たけのこめし"], 0x8D: ["かばやき"], 0x8E: ["ひやむぎ"], 0x8F: ["いずもそば"], 0x90: ["かまめし"], 0x91: ["ぼてぼてちゃ"], 0x92: ["らふてー"], 0x93: ["おきなわそば"], 0x94: ["じゅーしー"] };
  var KANA = Array.from("あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよわらりるれろがぎぐげござじずぜぞだぢづでどぱぴぷぺぽ");
  var C = { ink: "#3a2418", red: "#a82c44", red2: "#7c1c34", gold: "#f0b040", paper: "#fbf1d8", paper2: "#f0dfb8", navy: "#22386c", sub: "#8a6a48" };
  function persist() { DS.save("goemon1", save); }
  function say(s, t) { msg = s; msgT = t || 45; }
  function bcd(v) { var n = 0, k = 1; while (v) { n += (v & 15) * k; v >>= 4; k *= 10; } return n; }
  function gold(V) { return (V.gold2 & 15) * 10000 + bcd(V.gold); }
  function play(V) { return V.st === 10; }
  // ---- 地：麻の葉の千代紙 ----
  function bg() {
    DK.put("saya", 0, 0, 320, 240, function (g) {
      g.fillStyle = "#edc07c"; g.fillRect(0, 0, 320, 240); g.strokeStyle = "#dca45c"; g.lineWidth = 2.2; g.lineCap = "square";
      // 麻の葉
      var a = 26, h = a * 0.866, x, y, L = function (x0, y0, x1, y1) { g.moveTo(x0, y0); g.lineTo(x1, y1); }, tri = function (p) { var cx = (p[0] + p[2] + p[4]) / 3, cy = (p[1] + p[3] + p[5]) / 3; for (var k = 0; k < 6; k += 2) { L(p[k], p[k + 1], p[(k + 2) % 6], p[(k + 3) % 6]); L(cx, cy, p[k], p[k + 1]); } };
      g.lineWidth = 1.1; g.beginPath(); for (y = -1; y < 12; y++) for (x = -1; x < 14; x++) { var X = x * a + (y & 1 ? a / 2 : 0), Y = y * h; tri([X, Y, X + a, Y, X + a / 2, Y + h]); tri([X + a / 2, Y + h, X + a * 1.5, Y + h, X + a, Y]); } g.stroke(); g.save();
      g.restore(); g.fillStyle = DK.grad(g, 0, 0, 0, 240, ["#fff3", "#0000", "#7a3c1018"]); g.fillRect(0, 0, 320, 240);
    });
  }
  // 巻物：右に軸
  function scroll(x, y, w, h) {
    DK.put("scroll" + [w, h], x - 6, y - 8, w + 24, h + 18, function (g) {
      g.translate(6, 8); g.save(); g.shadowColor = "rgba(60,20,0,.5)"; g.shadowBlur = 9; g.shadowOffsetY = 5; g.fillStyle = C.red; g.fillRect(0, 0, w, h); g.restore();
      g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#b83850", "#982840", "#7c1c34"]); g.fillRect(0, 0, w, h); g.strokeStyle = C.gold; g.lineWidth = 1.2; g.strokeRect(0.6, 2.6, w - 1.2, h - 5.2); g.strokeStyle = "#5c0f24"; g.lineWidth = 0.8; g.strokeRect(2.6, 4.6, w - 5.2, h - 9.2);
      g.fillStyle = DK.grad(g, w - 3, 0, w + 11, 0, ["#c85870", "#ffd0dc", "#fff4f6", "#f090a8", "#b04060"]); g.fillRect(w - 3, -3, 14, h + 6); g.fillStyle = DK.grad(g, w - 3, 0, w + 11, 0, ["#a86810", "#ffe890", "#f0b030", "#8a5008"]); g.fillRect(w - 4, -4, 16, 5); g.fillRect(w - 4, h - 1, 16, 5); g.fillRect(w + 0, -8, 8, 4); g.fillRect(w + 0, h + 4, 8, 4);
    });
  }
  function title(V, s) {
    var g = DS.g, st = V.stage < 9 ? V.stage : 0; DK.put("tanz", 4, 3, 312, 21, function (g) { g.shadowColor = "rgba(60,20,0,.45)"; g.shadowBlur = 5; g.shadowOffsetY = 2; g.fillStyle = C.paper; DK.rr(g, 1, 1, 310, 18, 2); g.fill(); g.shadowColor = "transparent"; g.strokeStyle = C.ink; g.lineWidth = 0.9; DK.rr(g, 2.6, 2.6, 306.8, 14.8, 1); g.stroke(); });
    if (s) { DK.fitx(s, 160, 7, 11, C.ink, "center", 290, true); return; }
    var w = DK.fitw("すてえじ " + KAN[st], 9.5) + 10; g.fillStyle = C.red; g.fillRect(8, 6.6, w, 13); DK.fitx("すてえじ " + KAN[st], 8 + w / 2, 8.6, 9.5, "#fff4dc", "center", w - 4, true); DK.fitx(STAGE[st], 14 + w, 7.4, 11.5, C.ink, "left", 128, true);
    // 右：いのち・体力・おかね
    var x = 306, m = gold(V) + "両"; DK.bold(m, x, 7.4, 11.5, "#8a5008", "right"); x -= DS.sysW(m, 11.5) + 8; var n = Math.min(16, V.hpm || 8), k, bw = Math.min(5, 44 / n); x -= n * bw; for (k = 0; k < n; k++) { g.fillStyle = "#3a2418"; g.fillRect(x + k * bw, 8.4, bw - 0.4, 9); g.fillStyle = k < V.hp ? "#e02828" : "#e8c070"; g.fillRect(x + k * bw + 0.5, 9, bw - 1.4, 7.8); }
    if (GO.icon.face) { g.drawImage(GO.icon.face, x - 26, 6.4, 13, 13); DK.bold(String(V.lives), x - 11, 7.6, 11, C.ink); }
  }
  function tabs() {
    DK.tex; var g = DS.g, i, w = 80; for (i = 0; i < 4; i++) { var on = i === tab, x = i * w; DK.put("noren" + on + i, x, 212, w, 28, function (g) { g.fillStyle = "#5a3818"; g.fillRect(0, 0, w, 4); g.fillStyle = "#8a5a28"; g.fillRect(0, 0, w, 1.6); g.fillStyle = on ? DK.grad(g, 0, 3, 0, 28, ["#fff8e4", "#f4dca8"]) : DK.grad(g, 0, 3, 0, 28, ["#c83848", "#981c30"]); g.beginPath(); g.moveTo(1, 3); g.lineTo(w - 1, 3); g.lineTo(w - 1.6, 28); g.lineTo(1.6, 28); g.closePath(); g.fill(); g.fillStyle = on ? "#c83848" : "#ffffff30"; g.fillRect(1, 3, w - 2, on ? 2.2 : 0.8); if (!on) { g.fillStyle = "#0002"; g.fillRect(w / 2 - 0.4, 14, 0.8, 14); } }); DK.fitx(TABS[i], x + w / 2, 219.5, 12.5, on ? C.red2 : "#fff4dc", "center", 74, true); DS.hit("tab:" + i, x, 210, w, 30); }
  }
  function pill(id, x, y, w, s, on) { DK.card(x, y, w, 15, { c: on ? "#fff4cc" : "#6a2436", c2: on ? "#f4c860" : "#48141f", line: on ? "#7a4408" : "#e0a060", r: 7, flat: 1, key: "pl" }); DK.fitx(s, x + w / 2, y + 3, 9, on ? C.ink : "#ffe8c8", "center", w - 6, true); if (id) DS.hit(id, x - 2, y - 3, w + 4, 21); }
  function toast() { if (!msg || msgT <= 0) return; var g = DS.g, w = Math.min(300, DK.fitw(msg, 11) + 28); DK.card(160 - w / 2, 180, w, 22, { c: "#fffbe8", c2: "#f8e4a8", line: C.red, r: 11, lw: 1.4 }); DK.fitx(msg, 160, 185.5, 11, C.red2, "center", w - 16, true); }
  function kan(t, x, y, r) { var g = DS.g, q = TYPE[t] || TYPE[8]; g.fillStyle = "#fff8e8"; g.beginPath(); g.arc(x, y, r + 1.3, 0, 6.3); g.fill(); g.fillStyle = q[2]; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); DK.bold(DS.lang === "ja" ? q[0] : q[0], x, y - r * 0.66, r * 1.3, "#fff", "center"); }
  function icon(it, x, y, z) {
    var g = DS.g, q = ITEM[it]; if (!q) return; if (q[1] && GO.icon[q[1]]) { g.drawImage(GO.icon[q[1]], x, y, z, z); return; }
    g.fillStyle = q[2] ? "#484050" : "#8a4a20"; g.beginPath(); g.arc(x + z / 2, y + z / 2, z * 0.44, 0, 6.3); g.fill(); DK.bold(q[2] || "飯", x + z / 2, y + z * 0.2, z * 0.6, "#fff", "center");
  }
  function price(q, k, V) { return [V.b1, V.b2, V.b3][k] >= 2 ? q.p2 : q.p1; }
  function shut(t, V) { return V.da && (t === 3 || t === 4 || t === 5 || t === 7); }
  // ---- えず ----
  var FX = 6, FY = 28, FW = 296, FH = 180;
  function me(V, x, y) { var g = DS.g, b = Math.sin(DS.tick / 5) * 1.5; g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.ellipse(x, y, 5, 2, 0, 0, 6.3); g.fill(); g.fillStyle = "#fff"; g.strokeStyle = C.red; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y - 1 + b); g.lineTo(x - 4, y - 7 + b); g.lineTo(x + 4, y - 7 + b); g.closePath(); g.fill(); g.stroke(); DK.rr(g, x - 9, y - 24 + b, 18, 18, 3); g.fill(); g.stroke(); if (GO.icon.face) g.drawImage(GO.icon.face, x - 8, y - 23 + b, 16, 16); }
  function drawMap(V) {
    if (GO.inMaze(V)) return drawMaze(V); var g = DS.g, m = GO.map; title(V, play(V) || V.st > 3 && V.st < 10 ? "" : "がんばれゴエモン ゆき姫救出絵巻"); scroll(FX, FY, FW, FH);
    var x0 = FX + 6, y0 = FY + 8, w = FW - 14, h = FH - 16, has = m && play(V) && m.key === V.stage + "," + V.room; if (has) { y0 += 13; h -= 13; } g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip(); g.fillStyle = m && !m.town ? DK.grad(g, 0, y0, 0, y0 + h, ["#a8c0d8", "#e4dcc8"]) : "#f7e6bc"; g.fillRect(x0, y0, w, h);
    if (!m || !play(V) || (m.key !== V.stage + "," + V.room)) { g.restore(); wait(V, x0, y0, w, h); return; }
    var fit = Math.min(w / m.w, h / m.h), k = zoom === 2 ? 1 : zoom === 1 ? fit : Math.max(fit, m.town ? 0.5 : 0.5), P = V.typ === 2 ? null : GO.toMap(V.cx + V.ox, V.cy + V.oy); if (P) GO.at = P; else P = GO.at || [m.w / 2, m.h / 2];
    var vw = w / k, vh = h / k, tx = Math.max(0, Math.min(m.w - vw, P[0] - vw / 2)), ty = Math.max(0, Math.min(m.h - vh, P[1] - vh * 0.6)); if (vw > m.w) tx = (m.w - vw) / 2; if (vh > m.h) ty = (m.h - vh) / 2;
    if (camX === null) { camX = tx; camY = ty; } camX += (tx - camX) * 0.35; camY += (ty - camY) * 0.35; if (Math.abs(tx - camX) < 1) camX = tx; if (Math.abs(ty - camY) < 1) camY = ty;
    var X = function (x) { return x0 + (x - camX) * k; }, Y = function (y) { return y0 + (y - camY) * k; };
    g.imageSmoothingEnabled = k < 1; g.imageSmoothingQuality = "high"; g.drawImage(m.c, X(0), Y(0), m.w * k, m.h * k); g.imageSmoothingEnabled = false; if (m.none) DK.fitx("ここは 絵図に のっていません", x0 + w / 2, y0 + 40, 13, C.ink, "center", w - 20, true);      // 絵が全部うしろの背景にある部屋
    if (m.rowH < 256) for (var r = 1; r < m.h / m.rowH; r++) { g.fillStyle = "#b88850"; for (var q = 0; q < w; q += 7) g.fillRect(x0 + q, Y(r * m.rowH) - 0.4, 4, 0.8); }
    var small = k < 0.3, R0 = small ? 5.2 : 8;
    // 道のつながり
    m.gates.forEach(function (a) { var p = GO.toMap(a.x, a.y), x = X(p[0]), y = Y(p[1]); g.fillStyle = C.navy; g.strokeStyle = "#fff"; g.lineWidth = 1; DK.rr(g, x - (small ? 4 : 6), y - (small ? 4 : 6), small ? 8 : 12, small ? 8 : 12, 2); g.fill(); g.stroke(); DK.bold(String(a.n), x, y - (small ? 3.6 : 5), small ? 7 : 9.5, "#ffe890", "center"); });
    // 先へ すすむ 所
    m.outs.forEach(function (a) { if (V.stage === 0 && m.town && V.ev && 0) return; var y = a.y < 0 ? P[1] : GO.toMap(a.x, a.y)[1], x = X(a.x), yy = Math.max(y0 + 12, Math.min(y0 + h - 4, Y(y))); x = Math.max(x0 + 8, Math.min(x0 + w - 8, x)); if (X(a.x) < x0 - 40 || X(a.x) > x0 + w + 40) return; var b = Math.abs(Math.sin(DS.tick / 6)) * 2; g.fillStyle = "#e83820"; g.strokeStyle = "#fff"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, yy - 14 - b); g.lineTo(x + 9, yy - 9 - b); g.lineTo(x, yy - 4 - b); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#4a2810"; g.fillRect(x - 1, yy - 15 - b, 1.6, 15); });
    m.shops.forEach(function (s) { var p = GO.toMap(s.x, s.y), x = X(p[0]), y = Y(p[1]) - (small ? 5 : 26 * k + 4), min = s.t === 8 || s.t === 9 || s.t === 10 || s.t === 26 || s.t === 27 || s.t === 29, rr = min ? R0 * 0.72 : R0; if (x < x0 - 10 || x > x0 + w + 10 || y < y0 - 10 || y > y0 + h + 10) return; if (sel === s.n) { g.strokeStyle = "#fff"; g.lineWidth = 3.5; g.beginPath(); g.arc(x, y, rr + 3, 0, 6.3); g.stroke(); g.strokeStyle = "#e83820"; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, rr + 3 + DK.pulse(16), 0, 6.3); g.stroke(); } g.globalAlpha = shut(s.t, V) ? 0.55 : 1; kan(s.t, x, y, rr); g.globalAlpha = 1; DS.hit("shop:" + s.n, x - 11, y - 11, 22, 22); });
    if (V.typ === 2 && !inShop) { inShop = true; var bd = 1e9; m.shops.forEach(function (s) { var p = GO.toMap(s.x, s.y), d = Math.abs(p[0] - P[0]) + Math.abs(p[1] - P[1]); if (d < bd && d < 120) { bd = d; sel = s.n; } }); } else if (V.typ !== 2 && inShop) { inShop = false; sel = -1; }
    me(V, X(P[0]), Y(P[1])); g.restore();
    ["ちかく", "ぜんたい", "おおきく"].forEach(function (s, i) { pill("zoom:" + i, x0 + 1 + i * 52, y0 - 15.6, 49, s, zoom === i); }); if (m.town && zoom !== 1 || m.gates.length) DK.fitx("同じ 数字は 道つづき", x0 + w - 2, y0 - 12, 8.6, "#ffe0b0", "right", 110);
    if (sel >= 0 && m.shops[sel]) popup(V, m.shops[sel], x0 + 4, y0 + h - 46, w - 8);
    else if (m.town && zoom !== 1) { DK.card(x0 + 3, y0 + h - 16, 176, 14, { c: "#fffaeaee", r: 3, flat: 1, dull: 1, key: "hint" }); DK.fitx("札に さわると お店の ことが わかります", x0 + 8, y0 + h - 13.6, 8.8, C.ink, "left", 166); }
  }
  function popup(V, s, x, y, w) {
    var g = DS.g, q = TYPE[s.t] || TYPE[8]; DK.card(x, y, w, 43, { c: "#fffaec", c2: "#f8e8c0", line: q[2], lw: 1.6, r: 4, key: "pop" }); kan(s.t, x + 13, y + 13, 8); DK.fitx(q[1], x + 25, y + 6, 11.5, C.ink, "left", 100, true); DS.hit("close", x, y, w, 43); DK.bold("×", x + w - 9, y + 3, 11, C.sub, "center");
    if (shut(s.t, V)) DK.fitx("（いまは おやすみ）", x + 128, y + 7, 9.5, "#c03020", "left", 90);
    if (s.row >= 0) goods(V, s, x + 6, y + 20, w - 12); else if (q[3]) DS.sysWrap(q[3], x + 25, y + 21, w - 38, 9, C.sub, 10.5); else if (s.t === 0) DS.sysWrap("ゴエモンの いえ", x + 25, y + 21, w - 38, 9, C.sub);
  }
  function goods(V, s, x, y, w) { var a = GO.goods[s.row], cw = w / 3; if (!a) return; a.forEach(function (q, i) { var p = price(q, i, V), ok = gold(V) >= p, X = x + i * cw; DK.well(X, y, cw - 3, 20, ok ? "#ffe9a8" : "#d8ccb4", 3); icon(q.id, X + 2, y + 2, 16); DK.fitx((ITEM[q.id] || ["？"])[0], X + 20, y + 2, 8.4, C.ink, "left", cw - 25, true); DK.fitx(p + "両", X + cw - 7, y + 10.5, 8.6, ok ? "#a03008" : "#6e5c48", "right", cw - 26, true); }); }
  function wait(V, x, y, w, h) {
    var g = DS.g, cx = x + w / 2; if (play(V) || V.st > 3 && V.st < 10) { DK.fitx(V.typ === 2 && play(V) ? "おみせの 中" : "絵図を 書きうつしています…", cx, y + h / 2 - 8, 13, C.ink, "center", w - 20, true); return; }
    DK.txt("道中絵図帳", cx, y + 14, 34, C.red, "center", "#fff", 4); DK.fitx("町に 入ると 絵図が ひらきます", cx, y + 56, 11.5, C.ink, "center", w - 40, true);
    [["図", "町と 道中の 絵図・ひみつの 迷路"], ["品", "この町の 店の 品書きと ねだん"], ["両", "もちものと，おかねを あずける 千両箱"], ["記", "つづきの ことばを 自動で 書きとめる"]].forEach(function (q, i) { var Y = y + 76 + i * 20; g.fillStyle = [C.red, "#6a3c98", "#b07010", C.navy][i]; DK.rr(g, x + 34, Y, 17, 17, 3); g.fill(); DK.bold(q[0], x + 42.5, Y + 2.4, 11.5, "#fff4dc", "center"); DK.fitx(q[1], x + 58, Y + 3, 10.6, C.ink, "left", w - 80); });
  }
  // ---- 迷路 ----
  var MZ = { 4: ["ばくだん", "#303848"], 5: ["まきもの", "#c02848"], 6: ["ほん", "#288048"], 7: ["ろうそく", "#c03018"], 8: ["たからばこ", "#b86810"] };
  function drawMaze(V) {
    var g = DS.g, z = GO.maze; title(V, "ひみつの めいろ"); scroll(FX, FY, FW, FH); if (!z) { wait(V, FX + 6, FY + 8, FW - 14, FH - 16); return; }
    var s = Math.floor(Math.min(208 / z.w, 160 / z.h) * 3) / 3, x0 = FX + 8 + (208 - s * z.w) / 2, y0 = FY + 10 + (160 - s * z.h) / 2, x, y;
    for (y = 0; y < z.h; y++) for (x = 0; x < z.w; x++) { var v = z.c[y * z.w + x], X = x0 + x * s, Y = y0 + y * s; if (v === 15) { g.fillStyle = "#6f9c80"; g.fillRect(X, Y, s, s); g.fillStyle = "#a8ccb0"; g.fillRect(X, Y, s, 1.4); g.fillStyle = "#3f6450"; g.fillRect(X, Y + s - 1.6, s, 1.6); } else { g.fillStyle = "#e8c888"; g.fillRect(X, Y, s, s); g.fillStyle = "#d8b470"; g.fillRect(X, Y + s - 0.7, s, 0.7); g.fillRect(X + s - 0.7, Y, 0.7, s); } }
    var left = [0, 0, 0, 0, 0]; for (y = 0; y < z.h; y++) for (x = 0; x < z.w; x++) { v = z.c[y * z.w + x]; X = x0 + x * s + s / 2; Y = y0 + y * s + s / 2; if (v >= 4 && v <= 8) { left[v - 4]++; if (hide) continue; if (GO.mazeIcon) g.drawImage(GO.mazeIcon[v - 4], X - s * 0.55, Y - s * 0.55, s * 1.1, s * 1.1); else { g.fillStyle = MZ[v][1]; g.beginPath(); g.arc(X, Y, s * 0.36, 0, 6.3); g.fill(); } } else if (v === 10) { g.fillStyle = "#d82020"; g.fillRect(X - s * 0.4, Y - s * 0.5, s * 0.8, s); DK.bold("出", X, Y - s * 0.38, s * 0.72, "#fff", "center"); } else if (v === 9) { g.fillStyle = C.navy; g.fillRect(X - s * 0.4, Y - s * 0.5, s * 0.8, s); DK.bold("入", X, Y - s * 0.38, s * 0.72, "#fff", "center"); } }
    X = x0 + V.mx * s + s / 2; Y = y0 + V.my * s + s / 2; g.save(); g.translate(X, Y); g.rotate([0, 1, 2, 3][V.md & 3] * Math.PI / 2); g.fillStyle = "#e02818"; g.strokeStyle = "#fff"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, -s * 0.62); g.lineTo(s * 0.46, s * 0.5); g.lineTo(0, s * 0.26); g.lineTo(-s * 0.46, s * 0.5); g.closePath(); g.stroke(); g.fill(); g.restore();
    x = FX + 220; y = FY + 10; DK.card(x, y, 68, 132, { c: C.paper, c2: C.paper2, line: C.ink, r: 3, flat: 1, key: "mz" }); DK.fitx("のこり", x + 34, y + 5, 8, C.red2, "center", 24, true); DK.fitx("とった", x + 55, y + 5, 8, C.sub, "center", 22);
    for (var k = 0; k < 5; k++) { Y = y + 19 + k * 22; if (GO.mazeIcon) g.drawImage(GO.mazeIcon[k], x + 6, Y, 18, 18); DK.bold(String(left[k]), x + 34, Y + 2, 13, left[k] ? "#b03010" : "#b8a888", "center"); DK.bold("" + [V.q1, V.q2, V.q3, V.q4, V.q5][k], x + 55, Y + 3, 11, C.sub, "center"); }
    pill("hide", x + 2, y + 140, 64, hide ? "品を 見る" : "品を かくす", !hide);
  }
  // ---- しながき ----
  function drawShops(V) {
    var g = DS.g, m = GO.map, a = []; title(V, "この町の しながき"); if (m) m.shops.forEach(function (s) { if (s.row >= 0) a.push(s); });
    if (!a.length) { DK.card(20, 70, 280, 70, { c: C.paper, c2: C.paper2, line: C.ink }); DK.fitx("町に 入ると よろずやと めしやの しなものが ならびます", 160, 98, 11, C.ink, "center", 260, true); return; }
    var n = a.length, pages = Math.ceil(n / 4); if (page >= pages) page = 0; a.slice(page * 4, page * 4 + 4).forEach(function (s, i) {
      var y = 28 + i * 45, q = TYPE[s.t]; DK.card(6, y, 308, 42, { c: C.paper, c2: C.paper2, line: q[2], lw: 1.4, r: 3, key: "shop" }); g.fillStyle = q[2]; g.fillRect(6, y, 26, 42); DK.bold(q[0], 19, y + 6, 16, "#fff4dc", "center"); DK.fitx(DS.lang === "ja" ? ["一", "二", "三", "四", "五", "六", "七"][page * 4 + i] + "の店" : "No." + (page * 4 + i + 1), 19, y + 27, 8, "#ffe8c0", "center", 24);
      GO.goods[s.row].forEach(function (t, k) { var p = price(t, k, V), ok = gold(V) >= p, X = 36 + k * 78; DK.well(X, y + 4, 75, 34, ok ? "#ffe9a8" : "#ddd0b8", 3); icon(t.id, X + 3, y + 7, 18); DK.fitx((ITEM[t.id] || ["？"])[0], X + 72, y + 6, 9.4, C.ink, "right", 49, true); DK.fitx(p + "両", X + 72, y + 17, 10.4, ok ? "#a83008" : "#6e5c48", "right", 48, true); if (t.p2 !== t.p1) DK.fitx([V.b1, V.b2, V.b3][k] >= 2 ? "ねあがり中" : "3つめから " + t.p2, X + 72, y + 28.5, 7.4, [V.b1, V.b2, V.b3][k] >= 2 ? "#c02020" : C.sub, "right", 68); });
      DK.well(272, y + 4, 38, 34, "#fff6", 3); DK.fitx("地図", 291, y + 9, 10, C.red2, "center", 34, true); DK.fitx("で 見る", 291, y + 22, 8, C.sub, "center", 34); DS.hit("goto:" + s.n, 268, y, 46, 42);
    });
    if (pages > 1) pill("page", 276, 5.4, 36, (page + 1) + "/" + pages, true);
  }
  // ---- もちもの ----
  function dots(x, y, n, max, c) { var g = DS.g; for (var i = 0; i < max; i++) { g.fillStyle = i < n ? c : "#cbb894"; g.fillRect(x + i * 6, y, 4.6, 6); } }
  function drawBag(V) {
    var g = DS.g; title(V); if (GO.front) { g.imageSmoothingEnabled = false;  }
    DK.card(6, 27, 184, 180, { c: C.paper, c2: C.paper2, line: "#7a4a20", lw: 1.4, r: 3, key: "bag" });
    if (GO.front) { g.save(); g.beginPath(); g.rect(6, 27, 184, 24); g.clip(); [6, 86, 166].forEach(function (x) { g.drawImage(GO.front, 0, 0, 80, 24, x, 27, 80, 24); }); g.drawImage(GO.front, 88, 0, 80, 24, 58, 27, 80, 24); g.restore(); } else DK.fitx("もちもの", 98, 32, 13, C.red2, "center", 120, true);
    var L = [["あたま", V.k1 ? ["きんのかぶと", "k1", V.k1, 8] : V.k2 ? ["てつかぶと", "k2", V.k2, 6] : V.k3 ? ["かさ", "k3", V.k3, 4] : null], ["からだ", V.y1 ? ["きんのよろい", "y1", V.y1, 8] : V.y2 ? ["かたびら", "y2", V.y2, 6] : V.y3 ? ["みの", "y3", V.y3, 4] : null], ["あし", V.wara ? ["わらじ", "wara", V.wara, 0] : null], ["たべもの", V.ume ? ["うめおにぎり", "ume", V.ume, 0] : V.oni ? ["おにぎり", "oni", V.oni, 0] : null]];
    L.forEach(function (r, i) { var y = 54 + i * 28, q = r[1]; DK.well(11, y, 174, 25, q ? "#fff9" : "#0001", 3); DK.fitx(r[0], 15, y + 7.5, 9, C.sub, "left", 34); if (!q) { DK.fitx("なし", 74, y + 7, 10, "#b8a480", "left", 60); return; } if (GO.icon[q[1]]) g.drawImage(GO.icon[q[1]], 50, y + 2.5, 20, 20); DK.fitx(q[0], 74, y + 3, 10.4, C.ink, "left", 72, true); if (q[3]) { dots(74, y + 16, q[2], q[3], "#d04020"); DK.fitx("あと " + q[2] + "かい", 182, y + 14, 8.6, C.red2, "right", 52); } else DK.bold("×" + q[2], 180, y + 5, 13, C.red2, "right"); });
    var y = 168; [["bomb", "ばくだん", bcd(V.bomb)], ["teg", "てがた", V.teg], ["jis", "じしょ", V.jis]].forEach(function (q, i) { var x = 11 + i * 59; DK.well(x, y, 56, 34, q[2] ? "#ffe9a8" : "#0001", 3); g.globalAlpha = q[2] ? 1 : 0.35; if (q[0] === "bomb") icon(0x64, x + 3, y + 3, 16); else if (GO.icon[q[0]]) g.drawImage(GO.icon[q[0]], x + 3, y + 3, 16, 16); g.globalAlpha = 1; DK.bold(q[2] ? "×" + q[2] : "−", x + 52, y + 5, 11.5, q[2] ? C.red2 : "#b8a480", "right"); DK.fitx(q[1], x + 28, y + 21.5, 9, C.ink, "center", 52); });
    // 千両箱
    DK.card(196, 27, 118, 180, { c: "#8a5628", c2: "#5a3414", line: "#2c1808", r: 4, key: "box", more: function (g, w, h) { g.strokeStyle = "#0003"; g.lineWidth = 0.8; for (var i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, i * 30); g.lineTo(w, i * 30 + 2); g.stroke(); } g.fillStyle = "#38302c"; g.fillRect(10, 0, 9, h); g.fillRect(w - 19, 0, 9, h); g.fillStyle = "#6a6058"; [8, 40, 100, 172].forEach(function (y) { g.beginPath(); g.arc(14.5, y, 2, 0, 7); g.arc(w - 14.5, y, 2, 0, 7); g.fill(); }); } });
    DK.txt("千両箱", 255, 33, 17, "#ffe08a", "center", "#2c1404", 3); DK.card(210, 57, 90, 34, { c: "#fff8e0", c2: "#f0dca8", line: "#2c1808", r: 3, flat: 1, key: "amt" }); DK.fitx("あずけた おかね", 255, 60, 8.4, C.sub, "center", 84); DK.fitx(save.box + "両", 255, 71, 15, "#a05808", "center", 84, true);
    btn("in:100", 203, 97, 51, "100両\nあずける", play(V) && gold(V) >= 100); btn("out:100", 256, 97, 51, "100両\nだす", play(V) && save.box >= 100); btn("in:1000", 203, 130, 51, "1000両\nあずける", play(V) && gold(V) >= 1000); btn("out:1000", 256, 130, 51, "1000両\nだす", play(V) && save.box >= 1000);
    DS.sysWrap("やられても 箱の おかねは なくなりません", 206, 169, 98, 9, "#ffe8c0", 11.5);
  }
  function btn(id, x, y, w, s, on) { var p = s.split("\n"); DK.card(x, y, w, 29, { c: on ? "#ffe08a" : "#a08c70", c2: on ? "#e8a830" : "#86735a", line: "#2c1808", r: 4, flat: 1, key: "b" }); DK.fitx(p[0], x + w / 2, y + 4, 10, on ? "#5a2404" : "#5a4a38", "center", w - 5, true); if (p[1]) DK.fitx(p[1], x + w / 2, y + 16, 9, on ? "#5a2404" : "#5a4a38", "center", w - 5); DS.hit(id, x, y, w, 29); }
  function bank(V, d) {
    if (!play(V) || V.typ === 2) { say("お店を 出てから さわってね"); return; } var m = gold(V); if (d > 0 && m < d) { say("おかねが たりないよ"); return; } if (d < 0 && save.box < -d) { say("箱に そんなに ないよ"); return; } if (d < 0 && m - d > 99999) { say("もちきれないよ"); return; }
    m -= d; save.box += d; persist(); var s = DS.pad(m, 5, "0"), h = function (i) { return +s[i] << 4 | +s[i + 1]; }; var o = DS.tag === "v12" ? 16 : 0; DS.writes([[0x7E1A9C + o, h(3)], [0x7E1A9D + o, h(1)], [0x7E1A9E + o, +s[0]], [0x7E1A8A + o, 1]]); V.gold = h(1) << 8 | h(3); V.gold2 = +s[0]; say(d > 0 ? d + "両 あずけた" : -d + "両 だした");
  }
  // ---- たびにっき ----
  function words(c) { return c.map(function (v) { return KANA[v] || "？"; }); }
  function drawDiary(V) {
    var g = DS.g, L = save.diary, e = L[pick]; title(V, "たびにっきの ひかえ"); scroll(FX, FY, FW, 104); var x0 = FX + 6, y0 = FY + 8; g.fillStyle = "#fbf1dc"; g.fillRect(x0, y0, FW - 14, 88);
    if (!e) { DK.fitx("まだ ひかえは ありません", 154, y0 + 16, 13, C.ink, "center", 260, true); DS.sysWrap("ゲームの 中で「たびにっき」を つけたり，「たびの おわりのことば」が 出たりすると，その ことばを ここに 自動で 書きとめます．", x0 + 16, y0 + 40, FW - 46, 10.5, C.sub, 14); }
    else { var w = words(e.c), n = w.length; DK.fitx((e.k ? "たびにっき" : "おわりのことば") + "　すてえじ " + KAN[e.s] + "「" + STAGE[e.s] + "」", x0 + 8, y0 + 4, 9.6, C.red2, "left", FW - 34, true); var z = n > 45 ? 14.6 : 17, lh = n > 45 ? 17 : 21, oy = n > 45 ? 18 : n > 15 ? 20 : 36; w.forEach(function (c, i) { var col = i % 15, r = Math.floor(i / 15); DK.bold(c, x0 + 12 + col * 16.4 + (n > 7 ? Math.floor(col / 5) * 9 : 60) + 8, y0 + oy + r * lh, z, C.ink, "center"); }); }
    for (var i = 0; i < 4; i++) { var x = 6 + i * 77.5, q = L[i], on = i === pick && q; DK.card(x, 139, 75, 34, { c: q ? on ? "#fff4cc" : C.paper : "#e4c898", c2: q ? on ? "#f8d070" : C.paper2 : "#d8b880", line: on ? C.red : "#a88050", lw: on ? 1.8 : 1, r: 3, flat: 1, key: "e" }); if (q) { DK.fitx("すてえじ " + KAN[q.s], x + 37.5, 142.5, 10.4, C.ink, "center", 68, true); var d = new Date(q.t); DK.fitx((q.k ? "日記 " : "おわり ") + (d.getMonth() + 1) + "/" + d.getDate() + " " + d.getHours() + ":" + DS.pad(d.getMinutes(), 2, "0"), x + 37.5, 158, 8.2, C.sub, "center", 70); DS.hit("pick:" + i, x, 137, 75, 38); } else DK.fitx("あき", x + 37.5, 150, 10, "#a88050", "center", 60); }
    var ok = e && V.st === 0x1A && V.sub === 6; DK.card(6, 177, 196, 31, { c: ok ? "#e84838" : "#b09878", c2: ok ? "#b01c20" : "#98805f", line: "#4a1008", r: 5, key: "w" }); DK.fitx("ゲームに 書きいれる", 104, 185, 14, ok ? "#fff8e0" : "#efe0c4", "center", 180, true); if (ok) { g.strokeStyle = "rgba(255,240,150," + DK.pulse(24) + ")"; g.lineWidth = 2; DK.rr(g, 8, 179, 192, 27, 4); g.stroke(); } DS.hit("write", 6, 177, 196, 31);
    DS.sysWrap(fill ? "書いています…" : ok ? "おすと 字が うまります" : "題名の画面で「つづきからあそぶ」を えらび，字の 表が 出たら おせます", 207, 178, 108, 8.6, C.ink, 10.6);
  }
  function record(kind, stage, off, V) { VR.many([[off + 2, 62]], function (a) { if (!a) return; var two = V.pl === 3, n = kind ? a[0].slice(31, 55).some(function (v) { return v; }) && two ? 55 : 31 : two ? 7 : 6, c = Array.from(a[0].slice(0, n)), s = c.join(","); if (c.some(function (v) { return v > 63; }) || save.diary.some(function (d) { return d.c.join(",") === s; })) return; save.diary.unshift({ k: kind, s: Math.min(8, stage), c: c, t: Date.now() }); save.diary.length = Math.min(4, save.diary.length); pick = 0; persist(); if (!kind) tab = 3; say(kind ? "たびにっきを ひかえました" : "おわりのことばを ひかえました", 75); }); }
  function write(V) {
    var e = save.diary[pick]; if (!e) { say("まだ ひかえが ありません"); return; } if (V.st !== 0x1A || V.sub !== 6) { say("字の 表が 出ている ときに おしてね"); return; } if (fill) return;
    DS.read(DS.tag === "v12" ? 0x82EFBA : 0x82EFB3, 128, function (T) { if (!T) return; var w = [], i; for (i = 0; i < 60; i++) { var v = i < e.c.length ? T[e.c[i] * 2] | T[e.c[i] * 2 + 1] << 8 : 0x3F; w.push([0x7E1680 + i * 2, v & 255], [0x7E1681 + i * 2, v >> 8]); } w.push([0x7E1626, e.c.length], [0x7E1627, 0]); DS.writes(w); DS.press("a", 4); fill = { t: DS.tick, n: e.c.length, w: w.slice(0, 120) }; });
  }
  function fillStep(V) { if (!fill || DS.tick - fill.t < 12) return; if (V.st === 0x1A && V.sub === 6) { DS.writes(fill.w.concat([[0x7E1626, fill.n - 1], [0x7E1627, 0], [0x7E0568, 0x80], [0x7E056C, 0x60]])); say("書けました！ B を おすと はじまります", 90); } fill = null; }
  // ---- 進める ----
  var back = false, inShop = false, eSig = "", dSig = "", eT = 0;
  function update(V, first) {
    var d = V.dok === 0x1234 ? [V.d0, V.d2, V.d4].join() : "", e = V.eok === 0x1234 ? [V.e0, V.e2].join() : "";
    if (first) { dSig = d; eSig = e; if (d) record(1, V.stage, 0x7ED9C0, V); if (e && V.st === 0xD) record(0, V.stage, 0x7ED960, V); return; }
    if (d && d !== dSig) { record(1, V.stage, 0x7ED9C0, V); } dSig = d; if (e && e !== eSig) { record(0, V.stage, 0x7ED960, V); } eSig = e;
    var entry = V.st === 0x1A && V.sub === 6; if (entry && !seenEntry) { tab = 3; back = true; } seenEntry = entry; if (back && V.st === 10) { back = false; if (tab === 3) tab = 0; } var mz = GO.inMaze(V); if (mz && !seenMaze) tab = 0; seenMaze = mz;
  }
  DS.dbg = function () { return { map: GO.map && [GO.map.key, GO.map.w, GO.map.h, GO.map.shops.length], maze: !!GO.maze, save: save, tab: tab, st: DS.V.st, rom: GO.rom }; };
  var lastKey = "";
  DS.start({
    font: { rows: [], daku: "none" }, assets: {},
    init: function (V) { ["st", "sub", "stage", "room", "typ", "da", "cx", "cy", "ox", "oy", "gold", "gold2", "lives", "hp", "hpm", "bomb", "b1", "b2", "b3", "wara", "k1", "k2", "k3", "y1", "y2", "y3", "ume", "oni", "teg", "jis", "mx", "my", "md", "q1", "q2", "q3", "q4", "q5", "mh", "mw", "bright", "ev", "pl", "eok", "dok"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); GO.loadIcons(); GO.init(); },
    update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; GO.step(V); fillStep(V); var k = GO.map ? GO.map.key : ""; if (k !== lastKey) { lastKey = k; camX = null; sel = -1; } bg(); [drawMap, drawShops, drawBag, drawDiary][tab](V); tabs(); toast(); },
    tap: function (id) {
      if (!id) { sel = -1; return; } var V = DS.V, n = +id.slice(id.indexOf(":") + 1); if (id.indexOf("tab:") === 0) { tab = n; camX = null; } else if (id.indexOf("zoom:") === 0) { zoom = n; camX = null; } else if (id.indexOf("shop:") === 0) sel = sel === n ? -1 : n; else if (id === "close") sel = -1; else if (id === "hide") hide = hide ? 0 : 1; else if (id === "page") page++; else if (id.indexOf("goto:") === 0) { tab = 0; sel = n; zoom = 1; camX = null; } else if (id.indexOf("in:") === 0) bank(V, n); else if (id.indexOf("out:") === 0) bank(V, -n); else if (id.indexOf("pick:") === 0) pick = n; else if (id === "write") write(V);
    }
  });
})();
