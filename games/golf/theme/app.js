/* ゴルフ 2画面目
 *  コース … ホールの全体図（本物の絵）に球・ピン・打った跡・ねらいの線，残り距離，風，クラブと飛距離の目安
 *  スコア … 18 ホールのスコアカード（ホールが変わるたびに打数を自動で書きこむ）
 *  きろく … 記録帳（ベストスコア，ホールごとの最少打数，バーディなどの数，最近のラウンド）
 * 読むだけ（書き込みなし）．番地は games/golf/NOTES.md
 */
(function () {
  "use strict";
  var W = 320, H = 240, TABS = ["コース", "スコア", "きろく"], tab = +(DS.q.get("tab") || 0);
  var MPP = 2.15;                              // 全体図の 1 点あたりの m（まっすぐなホールの「長さ÷ティーからピンまでの点の数」の実測）
  var MAP_TOP = 22, MX = 4, MY = 2;            // 全体図は画面の y=22〜231 を切り出してある
  // ホールの長さ（m）とパー：画面の表示を 18 ホールぶん見て書き写したもの
  var LEN = [357, 361, 197, 355, 449, 364, 373, 452, 226, 361, 200, 375, 496, 159, 314, 366, 426, 469];
  var PAR = [4, 4, 3, 4, 5, 4, 4, 5, 3, 4, 3, 4, 5, 3, 4, 4, 4, 5];
  var US = DS.tag === "us", UNIT = US ? "Y" : "M";      // 米国版はヤードと MPH．長さは米国版の画面と同じ値（ROM の表）
  if (US) LEN = [390, 395, 215, 388, 491, 398, 408, 494, 247, 395, 220, 410, 542, 174, 343, 400, 466, 513];
  var CLUB = ["1W", "3W", "4W", "1I", "3I", "4I", "5I", "6I", "7I", "8I", "9I", "PW", "SW", "PT", "PT"];
  // クラブごとの飛距離の目安（m）：風 0m でいちばん強く打ったときの実測（games/golf/clubs.py）
  var FAR = [227, 207, 198, 190, 170, 159, 148, 140, 125, 112, 103, 82, 64, 0, 0];

  if (US) { MPP *= 1.0936; FAR = FAR.map(function (m) { return Math.round(m * 1.0936); }); }

  var save = DS.load("golf_ds", null) || {};
  (function () { var d = { rounds: 0, best: 0, holeBest: [], cnt: {}, hist: [], cur: null, shots: 0 }; for (var k in d) if (!(k in save)) save[k] = d[k]; })();
  var cur = save.cur;                          // いまのラウンド {s:[18], base, hole}
  var trail = [], lastShot = -1, wind = null, dirty = false, msg = "", msgT = 0;

  function title(V) { return V.o0t === 0xBA && V.o0x === 0x28; }
  function on(V) { return !title(V) && V.nh === 18 && V.par >= 3 && V.par <= 5 && V.hole < 18; }
  function ended() { return !!(cur && cur.done); }
  function green(V) { return V.club === 14; }
  function flush() { save.cur = cur; DS.save("golf_ds", save); dirty = false; }
  function newCard(V) { cur = { s: [], base: V.total, hole: V.hole }; for (var i = 0; i < 18; i++) cur.s.push(null); trail = []; lastShot = -1; dirty = true; }
  function nameOf(d) { return d <= -3 ? "アルバトロス" : d === -2 ? "イーグル" : d === -1 ? "バーディ" : d === 0 ? "パー" : d === 1 ? "ボギー" : d === 2 ? "ダブルボギー" : "+" + d; }
  function record(h, n) {                      // h 番めのホール（0 始まり）を n 打で終えた
    if (!(n > 0) || n > 99) return;
    cur.s[h] = n; dirty = true; save.shots += n;
    var d = n - PAR[h], k = n === 1 ? "ace" : d <= -2 ? "eagle" : d === -1 ? "birdie" : d === 0 ? "par" : d === 1 ? "bogey" : "other";
    save.cnt[k] = (save.cnt[k] || 0) + 1;
    if (!save.holeBest[h] || n < save.holeBest[h]) save.holeBest[h] = n;
    msg = "HOLE " + (h + 1) + "：" + n + " 打（" + (n === 1 ? "ホールインワン！" : nameOf(d)) + "）"; msgT = 60;
  }
  function sum(a, b) { var t = 0, n = 0; for (var i = a; i < b; i++) if (cur && cur.s[i] != null) { t += cur.s[i]; n++; } return { t: t, n: n }; }
  function finishRound() {
    var all = sum(0, 18);
    if (all.n === 18) {
      save.rounds++; if (!save.best || all.t < save.best) save.best = all.t;
      save.hist.unshift({ t: all.t, o: sum(0, 9).t, i: sum(9, 18).t }); save.hist = save.hist.slice(0, 6);
    }
    cur.done = true; flush();
  }
  function update(V) {
    var o = on(V);
    // 18 番を終えると，ホール番号が 0 に戻り，合計が増えた「HOLE OUT」の画面で止まる（そのあとタイトルへ）
    if (cur && !cur.done && cur.hole === 17 && V.hole === 0 && V.nh === 18 && V.total > cur.base) { record(17, V.total - cur.base); finishRound(); }
    if (!o) { if (dirty) flush(); return; }
    if (cur && cur.done) { if (V.total === 0 && V.hole === 0) newCard(V); else return; }      // 終わったカードは，次のラウンドが始まるまで残す
    if (!cur || (V.hole === 0 && V.total === 0 && (cur.hole !== 0 || cur.base !== 0)) || V.total < cur.base || V.hole < cur.hole) newCard(V);
    if (V.hole !== cur.hole) {
      if (V.hole === cur.hole + 1) record(cur.hole, V.total - cur.base);
      cur.base = V.total; cur.hole = V.hole; trail = []; lastShot = -1; wind = null; flush();
    }
    // 風：止まっているときの表示（数字は $1B/$1C，矢印はスプライト）を覚える．グリーン上では表示されない
    if (V.rest === 1 && !green(V)) {
      var sp = V.w1 * 10 + V.w0, dx = 0, dy = 0, ok = V.wy === 40 && V.wx === 72;
      if (ok && V.wt === 0xA7) dy = -1; else if (ok && V.wt === 0xA8) dx = 1; else if (ok && V.wt === 0xA9) { dx = 1; dy = -1; }
      if (V.wa & 0x40) dx = -dx; if (V.wa & 0x80) dy = -dy;
      if (sp <= 30 && (sp === 0 || dx || dy)) wind = { sp: sp, dx: dx, dy: dy };
    }
    // 打った跡：止まっているときの球の位置を，打数ごとに覚える
    if (V.rest === 1 && !green(V) && V.bx >= 128) {
      if (V.shot !== lastShot || !trail.length) { trail.push([V.bx, V.by]); lastShot = V.shot; if (trail.length > 12) trail.shift(); }
      else trail[trail.length - 1] = [V.bx, V.by];
    }
  }

  function vsPar(d) { return d === 0 ? "±0" : d > 0 ? "+" + d : String(d); }
  function arrow(g, cx, cy, dx, dy, len, c) {
    var a = Math.atan2(dy, dx), ex = cx + Math.cos(a) * len, ey = cy + Math.sin(a) * len, sx = cx - Math.cos(a) * len, sy = cy - Math.sin(a) * len;
    g.strokeStyle = DS.COLORS[c] || c; g.fillStyle = g.strokeStyle; g.lineWidth = 2;
    g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.stroke();
    g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex - Math.cos(a - 0.5) * 7, ey - Math.sin(a - 0.5) * 7); g.lineTo(ex - Math.cos(a + 0.5) * 7, ey - Math.sin(a + 0.5) * 7); g.fill();
  }
  function drawCourse(g, V) {
    var o = on(V), h = o ? V.hole : (cur && !cur.done ? cur.hole : 0), gr = o && green(V), i;
    var mx = function (x) { return MX + x - 128; }, my = function (y) { return MY + y - MAP_TOP; };
    DS.rect(MX - 2, MY - 2, 132, 214, "#444"); DS.rect(MX, MY, 128, 210, "#000");
    if (DS.img.holes && DS.img.holes.width) g.drawImage(DS.img.holes, h * 128, 0, 128, 210, MX, MY, 128, 210);
    if (o) {
      g.save(); g.beginPath(); g.rect(MX, MY, 128, 210); g.clip();
      // 打った跡
      g.strokeStyle = "#fff"; g.lineWidth = 1; g.setLineDash([2, 2]); g.beginPath();
      for (i = 0; i < trail.length; i++) { if (i) g.lineTo(mx(trail[i][0]) + .5, my(trail[i][1]) + .5); else g.moveTo(mx(trail[i][0]) + .5, my(trail[i][1]) + .5); }
      g.stroke(); g.setLineDash([]);
      for (i = 0; i < trail.length - 1; i++) DS.rect(mx(trail[i][0]) - 1, my(trail[i][1]) - 1, 3, 3, "#fff");
      // ピン
      var px = mx(V.pinx), py = my(V.piny);
      DS.rect(px, py - 9, 1, 10, "#fff"); DS.rect(px + 1, py - 9, 5, 4, "r"); DS.rect(px - 1, py, 3, 1, "#000");
      // ねらいの線：いまのクラブでいちばん強く打ったときの届く目安
      if (!gr && V.rest === 1 && FAR[V.club] && trail.length) {
        var b = trail[trail.length - 1], a = V.dir * Math.PI / 8, L = FAR[V.club] / MPP, ex = mx(b[0]) + Math.sin(a) * L, ey = my(b[1]) - Math.cos(a) * L;
        g.strokeStyle = "#f8d878"; g.lineWidth = 1; g.beginPath(); g.moveTo(mx(b[0]) + .5, my(b[1]) + .5); g.lineTo(ex, ey); g.stroke();
        g.beginPath(); g.arc(ex, ey, 4, 0, 6.3); g.stroke();
      }
      // 球
      if (!gr && V.bx >= 128) { var bl = (DS.tick >> 2) & 1; DS.rect(mx(V.bx) - 2, my(V.by) - 2, 5, 5, bl ? "r" : "#000"); DS.rect(mx(V.bx) - 1, my(V.by) - 1, 3, 3, "#fff"); }
      else if (gr) { DS.rect(px - 6, py + 4, 13, 1, (DS.tick >> 2) & 1 ? "y" : "w"); }
      g.restore();
    } else { DS.rect(MX, MY, 128, 210, "rgba(0,0,0,.55)"); DS.sys("ゲームをはじめてね", MX + 64, 96, 10, "w", "center"); }

    var X = 138, RW = 178;
    DS.frame(X, 2, RW, 44, "w");
    DS.text("HOLE", X + 8, 9, "y"); REC_big(String(h + 1), X + 44, 7, 2, "w");
    DS.text("PAR " + PAR[h], X + 84, 9, "c"); DS.rtext(LEN[h] + UNIT, X + RW - 8, 9, "w");
    DS.sys(h < 9 ? "OUT（前半）" : "IN（後半）", X + 84, 22, 9, "g");
    var bestH = save.holeBest[h]; DS.sys("このホールの最少 " + (bestH ? bestH + " 打" : "-"), X + 8, 31, 9, "g");

    DS.frame(X, 48, RW, 52, "w");
    if (ended()) {
      var fin = sum(0, 18);
      DS.sys("ラウンド終了", X + 8, 53, 10, "y"); DS.sys("合計", X + 8, 76, 10, "w"); REC_big(String(fin.t), X + 40, 68, 2, "w");
      if (fin.n === 18) DS.rtext(vsPar(fin.t - 72), X + RW - 8, 76, fin.t < 72 ? "n" : fin.t > 72 ? "r" : "w"); else DS.sys("（" + fin.n + " ホールぶん）", X + RW - 8, 76, 9, "g", "right");
      o = false;
    } else {
      DS.sys("いま", X + 8, 53, 10, "y"); REC_big(o ? String(V.shot + (V.rest === 1 ? 1 : 0)) : "-", X + 34, 54, 2, "w"); DS.sys("打め", X + 54 + (o && V.shot + 1 > 9 ? 14 : 0), 60, 10, "w");
      var tot = o ? V.total : 0, pt = o ? V.partot : 0;
      DS.sys("ここまで", X + 96, 53, 9, "g"); DS.rtext(o ? String(tot) : "-", X + RW - 40, 64, "w"); DS.rtext(o ? vsPar(tot - pt) : "", X + RW - 8, 64, tot - pt < 0 ? "n" : tot - pt > 0 ? "r" : "w");
      if (o) {
        if (gr) DS.sys("グリーンの上．カップをねらおう", X + 8, 82, 10, "n");
        else { var rem = Math.round(Math.hypot(V.bx - V.pinx, V.by - V.piny) * MPP); DS.sys("ピンまで およそ", X + 8, 82, 10, "w"); DS.rtext(rem + UNIT, X + RW - 8, 84, "y"); }
      }
    }
    DS.frame(X, 102, RW, 42, "w");
    DS.sys("風", X + 8, 107, 10, "y");
    if (o && wind && !gr) {
      if (wind.sp === 0) DS.sys("無風", X + 40, 116, 12, "w");
      else { arrow(g, X + 44, 124, wind.dx, wind.dy, 11, "c"); REC_big(String(wind.sp), X + 70, 114, 2, "w"); DS.text(US ? "MPH" : "M", X + 72 + String(wind.sp).length * 16, 122, "w"); DS.sys("矢印の向きへ", X + (US ? 129 : 116), 112, 8, "g"); DS.sys("流されます", X + (US ? 129 : 116), 124, 8, "g"); }
    } else DS.sys(gr ? "グリーンでは風なし" : "-", X + 40, 118, 10, "g");

    DS.frame(X, 146, RW, 66, "w");
    DS.sys(US ? "クラブと飛距離の目安（ヤード）" : "クラブと飛距離の目安（m）", X + 8, 150, 9, "y");
    var rem2 = o && !gr ? Math.hypot(V.bx - V.pinx, V.by - V.piny) * MPP : -1, rec = -1;
    if (rem2 >= 0) { for (i = 12; i >= 0; i--) if (FAR[i] >= rem2) { rec = i; break; } if (rec < 0) rec = 0; }
    for (i = 0; i < 13; i++) {
      var cx = X + 8 + (i % 4) * 42, cy = 164 + Math.floor(i / 4) * 12, sel = o && V.club === i;
      if (sel) DS.rect(cx - 2, cy - 2, 40, 12, "#303060");
      if (i === rec) DS.rect(cx - 2, cy + 9, 40, 1, "n");
      DS.text(CLUB[i], cx, cy, sel ? "y" : "c"); DS.sys(String(FAR[i]), cx + 37, cy - 1, 9, sel ? "y" : "w", "right");
    }
    if (o && V.club >= 13) DS.sys("パター", X + 60, 199, 9, "y");
    if (rec >= 0) DS.sys("緑の線＝届くクラブ", X + RW - 8, 200, 8, "n", "right");
    if (msgT > 0) { DS.rect(MX, 196, 128, 14, "#000"); DS.sys(msg, MX + 64, 198, 9, (DS.tick >> 2) & 1 ? "y" : "w", "center"); }
  }
  function REC_big(str, x, y, k, c) { var g = DS.g; g.save(); g.translate(x, y); g.scale(k, k); DS.text(str, 0, 0, c); g.restore(); }

  function drawCard(g, V) {
    var o = on(V), half, i;
    DS.frame(4, 2, 312, 210, "w"); DS.sys("スコアカード", 12, 7, 10, "y");
    var all = sum(0, 18), pp = 0; for (i = 0; i < 18; i++) if (cur && cur.s[i] != null) pp += PAR[i];
    DS.sys(cur && cur.done ? "ラウンド終了" : o ? "プレイ中" : "", 100, 8, 9, "g");
    for (half = 0; half < 2; half++) {
      var y = 24 + half * 78, x0 = 46, cw = 25;
      DS.text(half ? "IN" : "OUT", 12, y + 2, "c"); DS.sys("パー", 12, y + 15, 10, "w"); DS.sys("打数", 12, y + 31, 10, "w"); DS.sys("差", 12, y + 47, 10, "g");
      DS.rect(8, y + 12, 304, 1, "g"); DS.rect(8, y + 28, 304, 1, "d"); DS.rect(8, y + 44, 304, 1, "d"); DS.rect(8, y + 60, 304, 1, "g");
      var sp = 0;
      for (i = 0; i < 9; i++) {
        var hh = half * 9 + i, x = x0 + i * cw, s = cur ? cur.s[hh] : null, now = o && V.hole === hh && cur && !cur.done;
        if (now) DS.rect(x - 2, y, cw - 1, 60, "#202050");
        DS.rtext(String(hh + 1), x + 18, y + 2, now ? "y" : "c"); DS.rtext(String(PAR[hh]), x + 18, y + 17, "w"); sp += PAR[hh];
        if (s != null) { var d = s - PAR[hh], c = d < 0 ? "n" : d === 0 ? "w" : d === 1 ? "o" : "r"; DS.rtext(String(s), x + 18, y + 33, c); DS.sys(vsPar(d), x + 18, y + 47, 9, c, "right"); }
        else if (now) DS.rtext(String(V.shot), x + 18, y + 33, (DS.tick >> 2) & 1 ? "y" : "g");
      }
      var hs = sum(half * 9, half * 9 + 9), xs = x0 + 9 * cw + 4;
      DS.sys("計", xs + 8, y, 10, "y"); DS.rtext(String(sp), xs + 30, y + 17, "w");
      if (hs.n) DS.rtext(String(hs.t), xs + 30, y + 33, "y");
    }
    DS.sys("合計", 12, 184, 11, "y"); REC_big(all.n ? String(all.t) : "-", 50, 182, 2, "w");
    DS.sys("パー 72", 110, 180, 9, "g"); if (all.n) { DS.sys("ここまでの差", 110, 192, 9, "g"); DS.rtext(vsPar(all.t - pp), 200, 192, all.t - pp < 0 ? "n" : all.t - pp > 0 ? "r" : "w"); }
    DS.sys("終えたホール " + all.n + "/18", 308, 180, 9, "w", "right");
    DS.sys("ベスト " + (save.best || "-"), 308, 192, 9, "c", "right");
  }
  function drawRec() {
    var i, c = save.cnt;
    DS.frame(4, 2, 312, 62, "w"); DS.sys("記録帳", 12, 7, 10, "y");
    var rows = [["ベストスコア", save.best || "-", "y"], ["回りきった回数", save.rounds, "w"], ["打った数の合計", save.shots, "w"],
                ["ホールインワン", c.ace || 0, "p"], ["イーグル以上", c.eagle || 0, "n"], ["バーディ", c.birdie || 0, "n"], ["パー", c.par || 0, "w"], ["ボギー", c.bogey || 0, "o"], ["それ以上", c.other || 0, "r"]];
    for (i = 0; i < rows.length; i++) { var x = 12 + Math.floor(i / 3) * 102, y = 21 + (i % 3) * 13; DS.sys(rows[i][0], x, y, 9, "w"); DS.rtext(String(rows[i][1]), x + 94, y + 1, rows[i][2]); }
    DS.frame(4, 66, 312, 74, "w"); DS.sys("ホールごとの最少打数", 12, 71, 10, "y");
    for (i = 0; i < 18; i++) {
      var hx = 40 + (i % 9) * 30, hy = 86 + Math.floor(i / 9) * 26, b = save.holeBest[i];
      DS.rtext(String(i + 1), hx + 16, hy, "c"); DS.sys("P" + PAR[i], hx + 18, hy, 7, "g");
      DS.rtext(b ? String(b) : "-", hx + 16, hy + 11, !b ? "g" : b < PAR[i] ? "n" : b === PAR[i] ? "w" : "o");
    }
    DS.sys("ホール", 10, 85, 8, "g"); DS.sys("最少", 10, 96, 8, "g"); DS.sys("ホール", 10, 111, 8, "g"); DS.sys("最少", 10, 122, 8, "g");
    DS.frame(4, 142, 312, 70, "w"); DS.sys("最近のラウンド", 12, 147, 10, "y");
    DS.sys("合計", 110, 148, 9, "g", "right"); DS.sys("パーとの差", 180, 148, 9, "g", "right"); DS.sys("OUT", 230, 148, 9, "g", "right"); DS.sys("IN", 280, 148, 9, "g", "right");
    if (!save.hist.length) DS.sys("18 ホールを回りきると，ここに残ります", 160, 174, 10, "g", "center");
    for (i = 0; i < save.hist.length && i < 4; i++) {
      var e = save.hist[i], yy = 161 + i * 12;
      DS.text(String(i + 1), 14, yy, "g"); DS.rtext(String(e.t), 110, yy, e.t === save.best ? "y" : "w"); DS.rtext(vsPar(e.t - 72), 180, yy, e.t < 72 ? "n" : e.t > 72 ? "r" : "w");
      DS.rtext(String(e.o), 230, yy, "w"); DS.rtext(String(e.i), 280, yy, "w");
    }
  }

  DS.start({
    assets: { font: "assets/font.png", holes: "assets/holes.png" },
    font: { rows: ["0123456789ABCDE\u0000", "GHI\u0000KLMNOP\u0000RSTU\u0000", "W\u0000YZ"], daku: "none" },
    init: function (V) {
      var d = { par: 0, hole: 0, shot: 0, total: 0, partot: 0, best: 0, nh: 0, club: 0, dir: 0, bx: 0, by: 0, pinx: 0, piny: 0, w0: 0, w1: 0, rest: 0, o0t: 0xBA, o0x: 0x28, wy: 255, wt: 0, wa: 0, wx: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      DS.rect(0, 0, W, H, "#000");
      if (tab === 0) drawCourse(g, V); else if (tab === 1) drawCard(g, V); else drawRec();
      DS.tabs(TABS, tab);
    },
    tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); }
  });
})();
