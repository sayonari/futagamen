/* アトランチスの謎（ファミコン） 2画面目 ―― 迷宮の 案内板
 *  ここ   … いまのゾーンの本物の景色（画面 3つぶん）．扉と行き先の番号，隠し扉，宝箱，アイテムの場所．めざすゾーンまでの道順と，次に入る扉
 *  ぜんぶ … 100 のゾーンの景色の一覧と，いまの道順．さわると，そのゾーンの全部の景色と出口．「ここへ 行く」で めざすゾーンを変える
 *  アイテム … 8種の効き目と，どのゾーンにあるか（さわると，そこを めざせる）
 *  きろく … 行ったゾーンの数，入った扉の記録，ミスの多いゾーン
 * メモリへの書き込みはしない（読むだけ）．番地の意味は NOTES.md
 */
(function () {
  "use strict";
  var D = window.ATLANTIS_DATA || { doors: [], chests: {}, items: [], special: [] }, T = window.ATLANTIS_TEXT, URA = 100, NODES = 101, HOLE = 41;
  var TABS = [["ここ", "win"], ["ぜんぶ", "balloon"], ["アイテム", "i0"], ["きろく", "chest"]], tab = +(DS.q.get("tab") || 0), look = DS.q.get("look") ? +DS.q.get("look") : -1, scroll = 0, isel = 0;
  var save = DS.load("atlantis_ds", null) || {}; ["seen", "edges", "deaths", "from"].forEach(function (k) { save[k] = save[k] || {}; }); save.total = save.total || 0; save.top = save.top || 0; if (save.goal === undefined) save.goal = 99;
  var prev = null, arm = 0, dirty = false, cur = -1, way = null, imgs = {}, msg = "", msgT = 0;
  var C = { bg: "#0e4a5a", bg2: "#136a78", paper: "#fff6dc", line: "#c89030", ink: "#3a2a10", sub: "#8a7040", red: "#d8301c", gold: "#ffd23c", green: "#1c9a50", blue: "#1c6cc0", pink: "#e0308a", navy: "#123048" };

  function persist() { DS.save("atlantis_ds", save); dirty = false; }
  // ゾーン（0 始まり）と入口番号 → 図の中の番号．FINAL は 99，合言葉で行く裏 FINAL（入口 $E8）は 100
  function nodeOf(zone, entry) { return zone === 99 && entry === 0xE8 ? URA : zone; }
  function label(n) { return n === URA ? "裏" : n === 99 ? "FINAL" : "" + (n + 1); }
  function longName(n) { return n === URA ? "裏 FINAL" : n === 99 ? "FINAL" : n === HOLE ? "42面 ブラックホール" : (n + 1) + "面"; }
  function isTitle(V) { return V.p5 === 0x07 && V.p9 === 0x18 && V.pa === 0x28 && V.pb === 0x38; }      // タイトル画面の色
  function inGame(V) { return !V.demo && !isTitle(V) && V.lives <= 99 && V.zone <= 99; }
  function timeOf(V) { return V.t0 * 100 + V.t1 * 10 + V.t2; }
  function img(z) { var e = imgs[z]; if (!e) { var n = 0, k; for (k in imgs) n++; if (n > 6) imgs = {}; e = imgs[z] = new Image(); e.src = "assets/z/" + z + ".png"; } return e.complete && e.naturalWidth ? e : null; }

  // ---- 出口 ----  [種類, X（16 ドット）, 足もとの高さ（ドット）, 行き先の番号, 入口番号]
  var KIND = { 0x82: ["扉", C.green, 1], 0x81: ["閉じた 扉", "#e07a00", 1.3], 0x84: ["かくし 扉", C.pink, 1.5], 0x88: ["とびこむ 穴", C.blue, 1.1], s: ["かくし 場所", C.pink, 3], n: ["合言葉", C.pink, 9], d: ["ダイヤの 扉", C.green, 9] }, outs = null;
  function exits(n) {
    if (!outs) {
      outs = []; for (var i = 0; i < NODES; i++) outs.push([]);
      D.doors.forEach(function (d, i) { var to = D.doors[d[3]]; if (!to || d[3] === i || i === 0xE8) return; var k = d[3] === 0xE8 ? "n" : d[4]; outs[d[0]].push({ k: k, x: d[1], y: (d[2] & 63) * 4, to: nodeOf(to[0], d[3]), i: i }); });
      var e8 = D.doors[0xE8]; if (e8 && D.doors[e8[3]]) outs[URA].push({ k: e8[4], x: e8[1], y: (e8[2] & 63) * 4, to: nodeOf(D.doors[e8[3]][0], e8[3]), i: 0xE8 });
      D.special.forEach(function (s) { var to = D.doors[s[1]]; if (to) outs[s[0]].push({ k: s[2], x: s[3], y: s[4] * 4, to: nodeOf(to[0], s[1]), i: 300 + s[0] }); });
    } return outs[n] || [];
  }
  // めざすゾーンまでの道順：扉の数が少ない順（ボンで開ける扉は少し重く見る）．ブラックホールは通らない
  function route(from, to) {
    if (from < 0 || to < 0 || from === to) return null; var dist = {}, back = {}, done = {}, k; dist[from] = 0;
    for (;;) { var b = -1; for (k in dist) if (!done[k] && (b < 0 || dist[k] < dist[b])) b = +k; if (b < 0 || b === to) break; done[b] = 1; exits(b).forEach(function (e) { if (e.to === HOLE && to !== HOLE) return; var c = dist[b] + KIND[e.k][2]; if (!(e.to in dist) || c < dist[e.to]) { dist[e.to] = c; back[e.to] = [b, e]; } }); }
    if (!back[to]) return null; var L = [], a = to; while (a !== from) { L.unshift(back[a][1]); a = back[a][0]; } return L;
  }
  function update(V, first) {
    var g = inGame(V), n = g ? nodeOf(V.zone, V.entry) : -1, now = { n: n, lives: V.lives };
    if (g) {
      if (!save.seen[n]) { save.seen[n] = 1; dirty = true; } var num = n === URA ? 101 : n + 1; if (num > save.top) { save.top = num; dirty = true; }
      if (prev && prev.n >= 0 && !first) {
        if (n !== prev.n && V.lives === prev.lives) { var k = prev.n + ">" + n; save.edges[k] = (save.edges[k] || 0) + 1; save.from[n] = prev.n; dirty = true; if (n === save.goal) { msg = longName(n) + "に 着いた！"; msgT = 90; if (n !== 99) save.goal = 99; } }
        if (V.lives === prev.lives - 1 || (prev.lives === 0 && V.lives === 255)) { save.deaths[prev.n] = (save.deaths[prev.n] || 0) + 1; save.total++; dirty = true; }
      }
      if (n !== cur || first || !way) { way = { goal: save.goal, L: route(n, save.goal) }; }
    } else if (prev && prev.n >= 0 && prev.lives === 0 && V.lives === 255) { save.deaths[prev.n] = (save.deaths[prev.n] || 0) + 1; save.total++; dirty = true; }
    cur = n; prev = now; if (dirty) persist();
  }
  function aim(n) { save.goal = n; way = { goal: n, L: route(cur, n) }; persist(); }
  function me(V) { return { x: V.px * 16 + (V.pf >> 4), y: (V.py & 63) * 4 }; }      // $0210 横（16 ドット），$0211 その端数，$0212 足もと（4 ドット．＋$40）
  function shown(e) { return !save.hide || !!save.edges[cur + ">" + e.to]; }

  // ---- 絵 ----
  function bg() { K.draw(K.cache("bg", 320, 240, function (g) { var x, y; g.fillStyle = C.bg; g.fillRect(0, 0, 320, 240); for (y = 0; y < 240; y += 20) for (x = y / 20 & 1 ? -20 : 0; x < 320; x += 40) { g.fillStyle = (x * 7 + y * 3) % 5 ? C.bg2 : "#17788a"; g.fillRect(x + 1, y + 1, 38, 18); g.fillStyle = "rgba(255,255,255,.10)"; g.fillRect(x + 1, y + 1, 38, 2); g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(x + 1, y + 17, 38, 2); } g.strokeStyle = "rgba(255,210,60,.18)"; g.lineWidth = 2; for (x = 24; x < 320; x += 92) { g.beginPath(); g.arc(x, 222, 12, 0, 5); g.stroke(); g.beginPath(); g.arc(x, 222, 6, 2, 7); g.stroke(); } }), 0, 0); }
  function card(x, y, w, h, fill, line, lw) { K.box(x, y + 1.6, w, h, 7, "rgba(0,20,30,.5)"); K.box(x, y, w, h, 7, fill || C.paper, line || C.line, lw || 1.8); }
  function doorPic(k, x, y, s, hot) {      // x＝まんなか，y＝足もと
    var g = DS.g, c = KIND[k][1]; if (k === 0x88 || k === "s") { g.fillStyle = "rgba(10,20,60,.8)"; g.beginPath(); g.ellipse(x, y - 2 * s, 6.5 * s, 3 * s, 0, 0, 7); g.fill(); g.strokeStyle = c; g.lineWidth = 1.5; g.stroke(); K.arrow(g, x, y - 9 * s - (DS.tick >> 2 & 1), 1.57, 4.5 * s, c); return; }
    g.fillStyle = c; g.strokeStyle = hot ? C.gold : "#fff"; g.lineWidth = hot ? 2.2 : 1.3; if (k === 0x84) g.setLineDash([2.5, 2]); g.beginPath(); g.moveTo(x - 5 * s, y); g.lineTo(x - 5 * s, y - 10 * s); g.arc(x, y - 10 * s, 5 * s, Math.PI, 0); g.lineTo(x + 5 * s, y); g.closePath(); g.fill(); g.stroke(); g.setLineDash([]);
    if (k === 0x82 || k === "d") { g.fillStyle = "#0a2a1a"; g.fillRect(x - 2.6 * s, y - 10 * s, 5.2 * s, 10 * s); } else if (k === 0x81) { g.fillStyle = "#fff"; g.beginPath(); g.arc(x + 2 * s, y - 6 * s, 1.1 * s, 0, 7); g.fill(); } else K.t("？", x, y - 12.5 * s, 10 * s, "#fff", { a: "c" });
  }
  function tag(x, y, s, col, hot) { var z = hot ? 12 : 10.5, w = K.tw(s, z) + 7; x = Math.max(w / 2 + 4, Math.min(316 - w / 2, x)); K.box(x - w / 2, y, w, z + 3, 5, hot ? C.gold : "#fff", col, 1.6); K.t(s, x, y + 1.5, z, hot ? C.red : col, { a: "c" }); }
  // ゾーン z の景色を，横 x0（ドット）から倍率 s で
  function view(z, x0, s, R, V, o) {
    var im = img(z), g = DS.g, t = DS.tick, n = o.node, X = function (v) { return R.x + (v - x0) * s; }, Y = function (v) { return R.y + v * s; }, next = o.next; K.box(R.x - 1.5, R.y - 1.5, R.w + 3, R.h + 3, 5, "#000", "#fff", 2); g.save(); K.path(g, R.x, R.y, R.w, R.h, 4); g.clip();
    if (im) { var a = Math.max(0, x0), b = Math.min(4096, x0 + R.w / s); g.imageSmoothingEnabled = true; if (b > a) g.drawImage(im, a, 0, b - a, 240, X(a), R.y, (b - a) * s, 240 * s); g.imageSmoothingEnabled = false; }
    if (!save.hide) { (z === n ? D.chests[z] || [] : []).forEach(function (c) { var x = X(c[0] * 16 + 8); if (x > -10 && x < 330) K.spr("chest", x, Y((c[1] & 63) * 4) - 6, Math.max(0.55, s), { c: 1 }); }); D.items.forEach(function (i) { if (i[0] !== z || z !== n) return; var x = X(i[2] * 16 + 8), y = Y((i[3] & 63) * 4) - 8; if (x < -10 || x > 330) return; g.fillStyle = "#fff"; g.strokeStyle = C.gold; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 9 + (t >> 2 & 1), 0, 7); g.fill(); g.stroke(); K.spr("i" + i[1], x, y, 0.95, { c: 1 }); }); }
    var tags = []; exits(n).forEach(function (e) { if (save.hide && !save.edges[n + ">" + e.to]) return; var hot = next && next.i === e.i, x = X(e.x * 16 + 8), y = Y(e.y); if (x < -14 || x > R.x + R.w + 14) return; if (hot) { g.fillStyle = "rgba(255,226,60," + (0.35 + 0.2 * Math.sin(t * 0.5)) + ")"; g.beginPath(); g.arc(x, y - 9 * s * 1.6, 15, 0, 7); g.fill(); } doorPic(e.k, x, y, Math.max(0.8, s * 1.7), hot); var ty = y - 30 < R.y + 2 ? y + 3 : y - 32; while (tags.some(function (q) { return Math.abs(q[0] - x) < 26 && Math.abs(q[1] - ty) < 13; })) ty += 14; tags.push([x, ty]); tag(x, ty, (e.to === HOLE ? "× " : "→ ") + label(e.to), e.to === HOLE ? "#4a1a5a" : KIND[e.k][1], hot); });
    if (o.me) { var q = me(V); g.fillStyle = "rgba(255,255,255,.5)"; g.beginPath(); g.arc(X(q.x), Y(q.y) - 14 * s, 11, 0, 7); g.fill(); K.spr("win", X(q.x) - 8 * s * 1.1, Y(q.y) - 31 * s * 1.1, s * 1.1); K.arrow(g, X(q.x), Y(q.y) - 42 * s - (t >> 2 & 1), 1.57, 5, C.red); }
    g.restore();
  }
  function band(z, n, x0, w, R, V, next) {      // 全部の幅（256 列）の細い帯
    var im = img(z), g = DS.g, s = R.w / 4096; K.box(R.x - 1, R.y - 1, R.w + 2, R.h + 2, 3, "#000", "#fff", 1); if (im) { g.imageSmoothingEnabled = true; g.drawImage(im, 0, 0, 4096, 240, R.x, R.y, R.w, R.h); g.imageSmoothingEnabled = false; }
    exits(n).forEach(function (e) { if (save.hide && !save.edges[n + ">" + e.to]) return; var x = R.x + (e.x * 16 + 8) * s, hot = next && next.i === e.i; g.fillStyle = hot ? C.gold : KIND[e.k][1]; g.strokeStyle = "#fff"; g.lineWidth = 1; g.beginPath(); g.arc(x, R.y + R.h / 2, hot ? 4.5 : 3.2, 0, 7); g.fill(); g.stroke(); }); g.strokeStyle = C.red; g.lineWidth = 1.6; g.strokeRect(R.x + Math.max(0, x0) * s, R.y, w * s, R.h); if (V) { K.arrow(g, R.x + me(V).x * s, R.y - 1, 1.57, 4.5, C.red); }
  }
  function strip(y, a, b, col, art) { K.box(2, y + 1.5, 316, 31, 8, "rgba(0,20,30,.5)"); K.box(2, y, 316, 31, 8, col, "#fff", 2); if (typeof art === "string" && K.has(art)) K.spr(art, 20, y + 15.5, Math.min(1.5, 25 / ART[art][3]), { c: 1 }); else if (art) doorPic(art.k, 20, y + 27, 1.55); var w = Math.min(b ? 176 : 272, K.tw(a, 18.5)); K.t(a, 38, y + 6, 18.5, "#fff", { w: w + 1, o: "rgba(0,20,30,.45)", ow: 2.6 }); if (b) K.p(b, 46 + w, y + 2.5, 267 - w, 26, 12.5, "#fff", { v: "m", lh: 1.12 }); }
  function coach(V, y) {
    var t = timeOf(V), e = way && way.L && way.L[0], q = me(V), red = DS.tick >> 1 & 1 ? "#ff4a1a" : "#c8200a"; if (msgT > 0) return strip(y, msg, "", C.green, "balloon"); if (V.dead) return strip(y, "やられた…", "のこり " + V.lives + "人", "#5a4a5a", "win"); if (V.intro) return strip(y, longName(cur), exits(cur).length ? "出口は " + exits(cur).length + "つ" : "出口が ない！", C.navy, "win");
    if (cur === HOLE) return strip(y, "ブラックホール！", "入ったら 出られない", "#4a1a5a", "win"); if (t <= 100) return strip(y, "あと " + t, "時間が ない．いそげ！", red, "i5"); if (cur === save.goal) return strip(y, longName(cur) + "に いる", "ぜんぶ から つぎを えらぶ", C.green, "balloon"); if (!e) return strip(y, "道が 見つからない", "ほかの ゾーンを えらぶ", "#6a5a4a", "win"); if (!shown(e)) return strip(y, "出口を さがそう", "入った 扉は ここに 残る", C.navy, "win");
    var dx = e.x - (q.x >> 4), K1 = e.k, near = Math.abs(dx) <= 2, dy = Math.abs(e.y - q.y) < 10, s = dx < 0 ? "左へ " + -dx : dx > 0 ? "右へ " + dx : "", to = longName(e.to) + "へ";
    if (near && dy) { if (K1 === 0x82 || K1 === "d") return strip(y, "上を おす", to, DS.tick >> 2 & 1 ? "#1cb060" : C.green, e); if (K1 === 0x81) return strip(y, "ボンで 扉を あける", "光る 所で 爆発させる", DS.tick >> 2 & 1 ? "#ff8a1a" : "#e07000", e); if (K1 === 0x84) return strip(y, "ここで ボン！", "かくし扉が 出る．もう1発で 開く", DS.tick >> 2 & 1 ? "#ff4aa0" : C.pink, e); if (K1 === "s") return strip(y, "下を 50回 おす", to, C.pink, e); }
    if (near && K1 === 0x88) return strip(y, "とびこめ！", to, C.blue, e); if (K1 === "n") return strip(y, "合言葉の ボン", "ピラミッドの 左で 7回，上で 5回，右で 8回 爆発", C.pink, e); return strip(y, (s || (e.y < q.y ? "上の 段" : "下の 段")) + (s ? "マス" : ""), to + "．" + KIND[K1][0] + (s && !dy ? e.y < q.y ? "（上の ほう）" : "（下の ほう）" : ""), K1 === 0x84 ? "#a82068" : K1 === 0x81 ? "#b86000" : K1 === 0x88 ? C.blue : "#147a44", e);
  }
  function chain(x, y, w) {      // 道順：番号の札
    var L = way && way.L, g = DS.g, k, n = L ? L.length : 0, fit = Math.min(n, 5); card(2, y, 316, 45); K.t("めざす", 9, y + 4, 10, C.sub); K.t(longName(save.goal), 46, y + 2.5, 14, C.red, { w: 100 }); K.t(n ? "扉を あと " + n + "回" : "", 236, y + 4, 11, C.ink, { a: "r", w: 86 }); K.btn("tab:1", 242, y + 3, 72, 17, "えらぶ", C.blue, "#fff", 11); x = 8;
    function pill(t, hot, k2) { var ww = Math.max(26, K.tw(t, 13) + 12); K.box(x, y + 22, ww, 18, 7, hot ? C.gold : "#fff", k2 ? KIND[k2][1] : C.line, 1.8); K.t(t, x + ww / 2, y + 24.5, 13, hot ? C.red : C.ink, { a: "c" }); x += ww + 12; } pill(label(cur), true); for (k = 0; k < fit; k++) { K.arrow(g, x - 6.5, y + 31, 0, 4, C.sub); if (k === fit - 1 && n > fit) { K.t("…", x, y + 24, 13, C.sub); x += 18; } var e = L[k === fit - 1 ? n - 1 : k]; pill(label(e.to), false, e.k); } if (!n) K.t(cur === save.goal ? "着いている" : "道が 見つからない", x, y + 25, 12, C.sub, { w: 150 });
  }
  function drawHere(V) {
    if (cur < 0) return drawTitle(V); var z = V.zone, q = me(V), s = 0.445, R = { x: 4, y: 4, w: 312, h: 106.8 }, e = way && way.L && way.L[0], w = R.w / s, x0 = Math.max(0, Math.min(4096 - w, q.x - w / 2)); view(z, x0, s, R, V, { node: cur, next: e, me: !V.intro });
    if (e && shown(e)) { var ex = e.x * 16 + 8; if (ex < x0 - 8 || ex > x0 + w + 8) { var left = ex < x0, ax = left ? 16 : 304; DS.g.fillStyle = C.gold; DS.g.strokeStyle = C.red; DS.g.lineWidth = 2; DS.g.beginPath(); DS.g.arc(ax, 58, 11 + (DS.tick >> 2 & 1), 0, 7); DS.g.fill(); DS.g.stroke(); K.arrow(DS.g, ax, 58, left ? 3.14 : 0, 7, C.red); } }
    K.box(8, 7, K.tw(longName(cur), 14) + 12, 19, 6, "rgba(18,48,72,.9)", C.gold, 1.3); K.t(longName(cur), 14, 9, 14, C.gold); for (var i = 0, n = 0; i < 8; i++) if (V["i" + i]) { K.box(298 - n * 17, 7, 16, 16, 5, "#fff", C.gold, 1); K.spr("i" + i, 306 - n * 17, 15, 0.72, { c: 1 }); n++; }
    band(z, cur, x0, w, { x: 4, y: 116, w: 312, h: 13 }, V, e); coach(V, 133); chain(0, 168);
  }
  function drawTitle(V) { var t = DS.tick; K.box(3, 3, 314, 150, 7, "#000", "#fff", 2); var im = img(0), g = DS.g; g.save(); K.path(g, 4, 4, 312, 148, 6); g.clip(); if (im) { g.imageSmoothingEnabled = false; g.drawImage(im, 700 + t * 0.6 % 1500, 0, 505, 240, 4, 4, 312, 148.3); } g.restore(); K.spr("balloon", 250, 62 + Math.sin(t * 0.05) * 8, 1.2, { c: 1 }); K.spr("run", 60, 92, 1); K.t("アトランチスの謎", 160, 18, 30, "#fff", { a: "c", o: "#c02010", ow: 7, w: 290 }); K.box(20, 160, 280, 48, 8, C.navy, C.gold, 1.8); K.p(V.demo ? "デモ中．START で はじまる" : "FINAL までの 扉の 道順を 案内する．100の ゾーンの 景色も 見られる", 30, 163, 260, 42, 14.5, "#fff", { v: "m", a: "c" }); }

  // ---- ぜんぶ ----
  function cell(n) { return n === URA ? [286, 196] : [4 + (n % 10) * 31.2, 4 + (n / 10 | 0) * 19]; }
  function drawAll(V) {
    if (look >= 0) return drawLook(V); var g = DS.g, n, p, im = DS.img.mini, L = way && way.L; for (n = 0; n < 100; n++) { p = cell(n); if (im) { g.imageSmoothingEnabled = true; g.drawImage(im, (n % 10) * 64, (n / 10 | 0) * 30, 64, 30, p[0], p[1], 30.4, 18.2); g.imageSmoothingEnabled = false; } g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 0.8; g.strokeRect(p[0], p[1], 30.4, 18.2); K.t(n === 99 ? "F" : "" + (n + 1), p[0] + 2, p[1] + 7.5, 10.5, "#fff", { o: "#10202a", ow: 2.6 }); DS.hit("look:" + n, p[0] - 0.4, p[1] - 0.4, 31.2, 19); }
    if (L && cur >= 0) { var P = [cur]; L.forEach(function (e) { P.push(e.to); }); [["#10202a", 4.6], [C.gold, 2.4]].forEach(function (c) { g.strokeStyle = c[0]; g.lineWidth = c[1]; g.lineJoin = "round"; g.beginPath(); P.forEach(function (n, i) { var p = cell(n); g[i ? "lineTo" : "moveTo"](p[0] + 20, p[1] + 9); }); g.stroke(); }); P.forEach(function (n, i) { var p = cell(n); g.fillStyle = i === P.length - 1 ? C.red : C.gold; g.strokeStyle = "#10202a"; g.lineWidth = 1.2; g.beginPath(); g.arc(p[0] + 20, p[1] + 9, 4.4, 0, 7); g.fill(); g.stroke(); }); }
    if (cur >= 0) { p = cell(cur); g.strokeStyle = DS.tick >> 2 & 1 ? C.gold : C.red; g.lineWidth = 2.6; g.strokeRect(p[0] - 0.5, p[1] - 0.5, 31.4, 19.2); } p = cell(save.goal); K.arrow(g, p[0] + 20, p[1] - 1 + (DS.tick >> 2 & 1), 1.57, 5.5, C.red);
    K.t("さわると 景色と 出口", 6, 197, 12.5, "#fff", { w: 142 }); K.t("めざす " + longName(save.goal) + (L ? "（あと " + L.length + "回）" : ""), 276, 197.5, 11.5, C.gold, { a: "r", w: 118 }); K.btn("look:" + URA, 283, 196, 33, 15, "裏", C.pink, "#fff", 10.5);
  }
  function drawLook(V) {
    var n = look, z = n === URA ? 99 : n, s = 0.3, E = exits(n), R = { x: 4, y: 28, w: 312, h: 72 }, w = R.w / s, L = cur >= 0 ? route(cur, n) : null, k; K.btn("back", 3, 3, 56, 20, "もどる", C.navy, "#fff", 12); K.t(longName(n), 68, 4, 18, C.gold, { o: "#10202a", ow: 4, w: 130 }); if (cur >= 0 && n !== cur && L) K.btn("aim", 204, 3, 112, 20, save.goal === n ? "めざしている" : "ここへ 行く", save.goal === n ? C.green : C.red, "#fff", 12.5); else K.t(n === cur ? "いま ここ" : cur >= 0 ? "道が 見つからない" : "", 314, 7, 12, "#fff", { a: "r", w: 110 });
    scroll = Math.max(0, Math.min(4096 - w, scroll)); view(z, scroll, s, R, V, { node: n, me: n === cur && !V.intro }); band(z, n, scroll, w, { x: 4, y: 106, w: 312, h: 14 }, n === cur ? V : null); DS.hit("band", 2, 102, 316, 22); K.btn("sl", 5, 52, 20, 26, "◀", "rgba(18,48,72,.8)", "#fff", 11); K.btn("sr", 295, 52, 20, 26, "▶", "rgba(18,48,72,.8)", "#fff", 11);
    card(2, 126, 200, 86); K.t("出口", 9, 129, 11, C.sub); if (!E.length) K.t("無い", 50, 128, 13, C.red); (save.hide ? E.filter(function (e) { return save.edges[n + ">" + e.to]; }) : E).slice(0, 4).forEach(function (e, i) { var y = 143 + i * 17; doorPic(e.k, 17, y + 14, 0.85); K.t("→ " + label(e.to), 28, y, 14, e.to === HOLE ? "#4a1a5a" : C.ink, { w: 66 }); K.t(KIND[e.k][0], 98, y + 1.5, 11.5, KIND[e.k][1], { w: 78 }); DS.hit("look:" + e.to, 4, y - 2, 196, 17); K.arrow(DS.g, 191, y + 8, 0, 4, C.sub); });
    card(206, 126, 112, 86); K.t("ここから", 213, 129, 10.5, C.sub, { w: 40 }); K.t(L ? "扉 " + L.length + "回" : "-", 311, 127.5, 13, C.red, { a: "r", w: 48 }); var c = n === URA ? 0 : (D.chests[n] || []).length, it = D.items.filter(function (i) { return i[0] === n; }); K.spr("chest", 222, 155, 1.05, { c: 1, al: c && !save.hide ? 1 : 0.3 }); K.t(save.hide ? "？" : "×" + c, 234, 148, 14, C.ink); it.forEach(function (i, j) { if (!save.hide) K.spr("i" + i[1], 268 + j * 18, 155, 1.1, { c: 1 }); }); K.t("ミス " + (save.deaths[n] || 0), 213, 172, 12, save.deaths[n] ? C.red : C.sub, { w: 46 }); var back = []; for (k = 0; k < NODES; k++) exits(k).forEach(function (e) { if (e.to === n && back.indexOf(k) < 0) back.push(k); }); K.t("来る所", 213, 192, 10.5, C.sub, { w: 32 }); K.t(save.hide ? "？" : back.slice(0, 5).map(function (b) { return DS.tr(label(b)); }).join(" ") || "無い", 312, 190.5, 12.5, C.ink, { a: "r", w: 62 });
  }
  // ---- アイテム ----
  function drawItems(V) {
    T.items.forEach(function (t, i) { var x = 3 + (i % 4) * 79, y = 3 + (i / 4 | 0) * 52, on = cur >= 0 && V["i" + i]; card(x, y, 76, 49, on ? "#ffe98a" : C.paper, isel === i ? C.red : on ? "#e08a00" : C.line, isel === i ? 2.6 : 1.5); K.spr("i" + i, x + 38, y + 18, 1.7, { c: 1, al: on ? 1 : 0.55 }); K.t(t.n, x + 38, y + 33.5, 12, C.ink, { a: "c", w: 70 }); if (on) { K.box(x + 50, y + 3, 23, 12, 4, C.green); K.t("OK", x + 61.5, y + 3.8, 9.5, "#fff", { a: "c" }); } DS.hit("it:" + i, x, y, 76, 50); });
    var I = T.items[isel], Z = []; D.items.forEach(function (d) { if (d[1] === isel && d[0] < 100 && Z.indexOf(d[0]) < 0) Z.push(d[0]); }); Z = Z.map(function (z) { var L = cur >= 0 && z !== cur ? route(cur, z) : null; return [z, L ? L.length : z === cur ? 0 : 99]; }).sort(function (a, b) { return a[1] - b[1] || a[0] - b[0]; }); card(3, 108, 314, 104); K.spr("i" + isel, 24, 128, 1.9, { c: 1 }); K.t(I.n, 46, 112, 16, C.red, { w: 120 }); K.t(I.e, 46, 131, 12.5, C.ink, { w: 264 }); K.t(save.hide ? "場所は「ひみつ」を 見せると 出る" : "ある ゾーン（近い 順．さわると 見る）", 11, 150, 10.5, C.sub, { w: 290 }); if (!save.hide) Z.slice(0, 7).forEach(function (q, i) { var x = 9 + i * 43.5; K.box(x, 165, 40, 40, 6, save.goal === q[0] ? C.gold : "#fff", C.blue, 1.6); K.t(label(q[0]), x + 20, 168, 16, C.blue, { a: "c", w: 36 }); K.t(q[1] === 0 ? "ここ" : q[1] > 90 ? "-" : q[1] + "回", x + 20, 188, 11, C.sub, { a: "c", w: 36 }); DS.hit("look:" + q[0], x - 1, 163, 42, 44); });
  }
  // ---- きろく ----
  function count(o) { var n = 0; for (var k in o) n++; return n; }
  function drawRecord(V) {
    var L = [], k; function num(x, y, w, a, b, c) { card(x, y, w, 44); K.t(a, x + 8, y + 4, 11, C.sub, { w: w - 16 }); K.t(b, x + w - 9, y + 15, 24, c, { a: "r", w: w - 16 }); } num(2, 3, 103, "行った ゾーン", count(save.seen) + "", C.green); num(108, 3, 103, "入った 扉", count(save.edges) + "", C.blue); num(214, 3, 104, "ミス", save.total + "", C.red); num(2, 51, 103, "いちばん 先", save.top ? save.top > 99 ? save.top === 101 ? "裏" : "FINAL" : save.top + "面" : "-", C.ink); num(108, 51, 103, "いまの 点", cur >= 0 ? score(V) : "-", C.ink); num(214, 51, 104, "宝箱", cur >= 0 ? V.chests + "" : "-", "#b07800");
    card(2, 99, 316, 84); K.t("ミスの 多い ゾーン（さわると 見る）", 10, 103, 11, C.sub, { w: 220 }); for (k in save.deaths) L.push([+k, save.deaths[k]]); L.sort(function (a, b) { return b[1] - a[1] || a[0] - b[0]; }); if (!L.length) K.t("まだ ありません", 160, 138, 14, "#b8a070", { a: "c" }); L.slice(0, 8).forEach(function (e, i) { var x = 9 + (i % 4) * 77, y = 120 + (i / 4 | 0) * 31; K.box(x, y, 73, 28, 6, "#fff", C.line, 1.4); K.t(label(e[0]), x + 8, y + 6, 15, C.ink, { w: 34 }); K.t("×" + e[1], x + 66, y + 7, 13.5, C.red, { a: "r" }); DS.hit("look:" + e[0], x, y - 1, 73, 30); });
    K.btn("hide", 3, 187, 154, 24, save.hide ? "ひみつ：かくす" : "ひみつ：見せる", save.hide ? "#6a5a5a" : C.green, "#fff", 13); K.btn("reset", 163, 187, 154, 24, arm > 0 ? "もう一度で 消す" : "記録を 消す", arm > 0 ? C.red : C.navy, "#fff", 13);
  }
  function score(V) { var s = ""; for (var i = 0; i < 7; i++) { var d = V["s" + i]; if (s || d) s += d; } return s || "0"; }

  var DEF = { zone: 0, entry: 0, lives: 0, t0: 9, t1: 9, t2: 9, chests: 0, intro: 0, dead: 0, demo: 0, dia: 0, p5: 0x07, p9: 0x18, pa: 0x28, pb: 0x38, px: 48, pf: 0, py: 112 };
  DS.dbg = function () { var V = DS.V; return { cur: cur, goal: save.goal, way: way && way.L && way.L.map(function (e) { return [e.to, e.k, e.x, e.y, e.i]; }), me: me(V), save: save, exits: cur >= 0 ? exits(cur) : null }; };
  DS.start({
    assets: { font: "assets/font.png", art: "assets/art.png", mini: "assets/mini.png" }, font: { rows: ["0123456789"], daku: "none" },
    init: function (V) { var k, i; for (k in DEF) if (!(k in V)) V[k] = DEF[k]; for (i = 0; i < 7; i++) if (!(("s" + i) in V)) V["s" + i] = 0; for (i = 0; i < 8; i++) if (!(("i" + i) in V)) V["i" + i] = 0; if (save.v2 === undefined) { save.hide = false; save.v2 = 1; } },
    update: update,
    draw: function (g, V) { if (arm > 0) arm--; if (msgT > 0) msgT--; K.begin(); bg(); [drawHere, drawAll, drawItems, drawRecord][tab](V); K.tabs(TABS, tab, { bg: "#072a36", on: C.gold, onT: "#8a2a00", off: "#1c7c8c", offT: "#fff", line: "#ffe8b0" }); },
    tap: function (id, x) {
      if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); if (tab === 1) look = -1; } else if (id === "back") look = -1; else if (id.indexOf("look:") === 0) { look = +id.slice(5); tab = 1; var E = exits(look)[0]; scroll = (look === cur ? me(DS.V).x : E ? E.x * 16 : 300) - 520; }
      else if (id === "aim") { aim(look); tab = 0; } else if (id === "sl") scroll -= 700; else if (id === "sr") scroll += 700; else if (id === "band") scroll = (x - 4) / 312 * 4096 - 520; else if (id.indexOf("it:") === 0) isel = +id.slice(3); else if (id === "hide") { save.hide = !save.hide; persist(); }
      else if (id === "reset") { if (arm > 0) { save.seen = {}; save.edges = {}; save.deaths = {}; save.from = {}; save.total = 0; save.top = 0; arm = 0; persist(); } else arm = 60; }
    }
  });
})();
