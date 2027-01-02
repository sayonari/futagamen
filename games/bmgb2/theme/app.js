/* ビートマニアGB 3作で共通の下画面．作品ごとの曲名・色・切り抜く所は cfg.js（window.BM）
 *  スコア … 演奏中：いま・自己ベスト・目標の3本の動くグラフ，差，コンボ，判定の数ほか．終わったあと：まとめの1枚．画面の進行は playui.js，計算は score.js，見た目は board.js．ゲームには何も書かない
 *  れんしゅう … 1曲ぶんの譜面を1枚に．間違えやすい小節に色が付く．さわると大きく見られる．中の「さきよみ」は，上の画面にまだ出ていない 4 小節ぶんの音符
 *  きろく … 曲ごとの いちばん良い正確さ
 *  おたすけ … キーごとの おまかせ（$D1E9〜．ゲームに入っている「お手本」の印を，キーごとに立てる），ゲージ
 * 音符の並びは assets/songs.js（build.py が ROM から作る）．1 バイト＝1 歩（ふつう 16 分音符），上の 6 ビット＝6 つのキー */
(function () {
  "use strict";
  var K = window.DK, B = window.BM, C = B.col, TABS = ["スコア", "れんしゅう", "きろく", "おたすけ"], tab = +(DS.q.get("tab") || 0), KEY = B.id + "_ds";
  var SONGS = [], save = Object.assign({ s: {}, card: {} }, DS.load(KEY, {}));      // s[曲]＝{n 回数, b 正確さ×10, g [4], m つながり, pace 小節ごとの点, miss 小節ごとの間違い, t その小節を通った回数, line 自己ベストの判定の並び（途中経過）, last {p 点, l 判定の並び} 前回}．goal＝えらんだ目標
  function persist() { DS.save(KEY, save); }
  var cur = null, G = null, pos = 0, posT = 0, disp = 0, hist = [], msTo = 96, msg = "", msgT = 0, view = null, zoom = -1, page = 0, wish = [0, 0, 0, 0, 0, 0], flash = [0, 0, 0, 0, 0, 0], judge = null, now = function () { return Date.now(); };
  function say(s, t) { msg = s; msgT = t || 40; }

  // ---- 曲の表 ----
  Object.keys(window.BM_SONGS || {}).forEach(function (k) {
    var q = BM_SONGS[k], s = atob(q.s), a = new Uint8Array(s.length), i; for (i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    var key = (q.b.toString(16) + q.a.toString(16)).toUpperCase(), o = { key: key, bank: q.b, at: q.a, n: q.n, bar: q.bar, a: a, bars: Math.ceil(q.n / q.bar), total: 0, lane: [0, 0, 0, 0, 0, 0], notes: [], dens: [], name: B.names[key] || "" };
    for (i = 0; i < q.n; i++) for (var l = 0; l < 6; l++) if (a[i] >> 7 - l & 1) { o.total++; o.lane[l]++; o.notes.push([i, l]); o.dens[i / q.bar | 0] = (o.dens[i / q.bar | 0] || 0) + 1; }
    o.last = q.n - 1; while (o.last > 0 && !a[o.last]) o.last--; o.bars = Math.floor(o.last / q.bar) + 1; for (i = 0; i < o.bars; i++) o.dens[i] = o.dens[i] || 0; o.max = Math.max.apply(null, o.dens); o.hot = o.max * 0.75; o.first = 0; while (o.first < q.n && !a[o.first]) o.first++; SONGS.push(o);
  });
  SONGS.sort(function (a, b) { var x = B.order.indexOf(a.key), y = B.order.indexOf(b.key); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y); });
  var hid = 0; SONGS.forEach(function (s) { if (!s.name) { s.hid = true; s.name = "かくれた曲 " + ++hid; } });
  function find(bank, p) { for (var i = 0; i < SONGS.length; i++) { var s = SONGS[i]; if (s.bank === bank && p >= s.at && p <= s.at + s.n) return s; } return null; }
  function rec(s) { return save.s[s.key] || { n: 0, b: 0, g: [0, 0, 0, 0], m: 0, pace: [], miss: [], t: [] }; }
  function shown() { return SONGS.filter(function (s) { return !s.hid || save.s[s.key]; }); }

  // ---- 値 ----
  function cnt(V, i) { return V["c" + i * 2] | V["c" + (i * 2 + 1)] << 8; }
  function lead(V) { var v = V.v0 / 256 + V.v1; return v > 0.4 ? 230 / v * 16.74 / msTo : 16; }      // 音符が出てから線に着くまでの歩数（高さ 6 → 121．$D17D の速さは 2 コマぶん）
  function lane(V, b) { if (!B.shuffle) return b; var r = V["r" + b]; return r < 6 ? r : b; }          // ランダムの時の行き先
  function demoOn(V) { return V.run > 0 && (V.kind === 3 || autos(V) > wish.reduce(function (a, b) { return a + b; }, 0)); }      // デモと お手本：$C574 が 3．終わりぎわは 0 に戻るが，6 つの自動の印は残る
  function autos(V) { var n = 0; for (var i = 0; i < 6; i++) if (V["au" + i]) n++; return n; }
  function acc(g, tot) { return tot ? (g[0] * 2 + g[1]) / (tot * 2) * 100 : 0; }
  function rank(p) { return SCORE.ofPct(p); }      // 満点の 1/9 きざみ（score.js）

  function finish(V) { if (!G || G.done) return; G.done = true; record(); if (!G.demo) U.ending(G, V.g1 >= 0x19); }
  function record() {
    var s = G.s, tot = G.g[0] + G.g[1] + G.g[2] + G.g[3]; if (G.help || G.start > 60 || tot < s.total * 0.9) return;
    var r = rec(s), p = Math.round(acc(G.g, s.total) * 10); r.n++; r.m = Math.max(r.m, G.maxc); for (var i = 0; i < s.bars; i++) { r.miss[i] = (r.miss[i] || 0) + (G.miss[i] || 0); r.t[i] = (r.t[i] || 0) + 1; }
    G.isBest = p > r.b; U.keep(G, r, p >= r.b); if (p >= r.b) { r.b = p; r.g = G.g.slice(); r.pace = G.pace.slice(); } save.s[s.key] = r; persist(); if (G.isBest) { if (tab) say("この曲の いちばんを ぬりかえた！　" + (p / 10).toFixed(1) + "%", 90); DS.buzz(60); }
  }
  // ---- スコア：本物の値 → playui.js（画面）と score.js（計算）----
  var SYS = { names: ["GREAT", "GOOD", "BAD", "POOR"], pt: [2, 1, 0, 0], keys: 6, mid: 120.5, late: 2, press: true }, U = PLAYUI({
    sys: SYS, c: B.board, labels: function () { return [0, 1, 2, 3, 4, 5].map(function (i) { return label(DS.V, i); }); }, goalLine: 0x1900 / 0x24FF, save: save, persist: persist, shown: shown, rec: rec, rank: rank,      // ゲージ $1900 以上で合格（3 作とも実測）
    st: function () { return { cur: cur, G: G, tab: tab, note: demoOn(DS.V) ? (DS.V.kind === 3 && !cur ? "あそびかたの せつめい中" : "デモ演奏中") : "" }; }, advance: advance, at: function (s) { return (disp - lead(DS.V)) / (s.bars * s.bar); }, flag: function () { return G.demo ? "デモ演奏中（記録なし）" : G.help ? "おまかせ中（記録なし）" : ""; }, stall: function () { return false; }, tabs: tabs
  });
  function notesOf(V) { var a = []; for (var i = 0; i < 20; i++) { var k = V["n" + i + "k"]; a.push({ key: k >= 1 && k <= 6 ? k - 1 : -1, h: V["n" + i + "h"], press: V["n" + i + "p"] === 1 }); } return a; }
  function feed(V, s, g) { var n = 0; while (!G.fresh && n < s.notes.length && s.notes[n][0] <= pos) n++; U.feed(G, { j: g, combo: V.k0 * 100 + V.k1 * 10 + V.k2, gauge: Math.min(1, (V.g0 | V.g1 << 8) / 0x24FF), notes: notesOf(V), fast: (V.v0 / 256 + V.v1) / 2, slot: pos > lead(V) ? Math.min(s.bars * 2 - 1, (pos - lead(V)) / s.bar * 2 | 0) : -1 }, n); }
  function update(V, first) { value(V, first); if (!V.run) U.old(); }
  var runT = 0;
  function value(V, first) {
    var p = V.p0 | V.p1 << 8, run = V.run > 0 || V.bank > 0 && now() - runT < 700, on = run && V.bank > 0; if (V.run > 0) runT = now();      // $D17C は，曲の途中でも一瞬 0 になる．バンクが残っている間は，続いているとみなす
    var s = on ? find(V.bank, p) : null, t = now(); card(V, s);
    if (V.kind === 3 && run && (!s || s.hid)) { cur = null; G = null; return; }      // あそびかたの説明（曲の一覧に無い譜面）
    if (!s) { if (G && !G.done && !run) { G = null; } if (!run) cur = null; if (!cur) hist = []; return; }
    var q = p - s.at;
    if (first || !G || G.s !== s || q < pos - 2) { if (G && G.s === s && first && q >= pos) { } else { G = { s: s, start: q, g: [0, 1, 2, 3].map(function (i) { return cnt(V, i); }), miss: [], pace: [], maxc: 0, help: false, done: false, base: q > 40 }; if (q <= 40) G.g = [0, 0, 0, 0]; U.begun(G, q > 40, [0, 1, 2, 3].map(function (i) { return cnt(V, i); })); } hist = []; disp = q; pos = q; view = null; zoom = -1; }
    cur = s; if (q !== pos || !hist.length) { hist.push([t, q]); while (hist.length > 2 && t - hist[0][0] > 4000) hist.shift(); if (hist.length > 3) { var h = hist[0], d = (t - h[0]) / (q - h[1]); if (d > 40 && d < 300) msTo = d; } } pos = q; posT = t;
    // 判定
    var g = [0, 1, 2, 3].map(function (i) { return cnt(V, i); }), bar = Math.max(0, Math.min(s.bars - 1, (pos - lead(V)) / s.bar | 0)), sum = g[0] + g[1] + g[2] + g[3], old = G.g[0] + G.g[1] + G.g[2] + G.g[3];
    if (sum > old && sum - old < 12) { var bad = g[2] - G.g[2] + g[3] - G.g[3]; if (bad > 0) { G.miss[bar] = (G.miss[bar] || 0) + bad; judge = [3, t]; } else judge = [g[0] > G.g[0] ? 0 : 1, t]; } G.g = g; G.pace[bar] = g[0] * 2 + g[1];
    if (!G.done) feed(V, s, g); G.combo = V.k0 * 100 + V.k1 * 10 + V.k2; G.maxc = Math.max(G.maxc, G.combo, G.R.max);
    // おまかせ
    var a = autos(V), mine = 0, w = []; for (var i = 0; i < 6; i++) { if (wish[i]) { mine++; if (!V["au" + i]) w.push([0xD1E9 + i, 1]); } } if (a > mine || V.kind === 3) G.demo = G.help = true; if (a || mine) G.help = true; if (w.length && pos < s.n) DS.writes(w);
    if (pos >= Math.min(s.n - 1, s.last + lead(V) + 5)) finish(V);
  }
  // ---- 曲名の札：曲が始まる前の画面から写しておく ----
  var last = null, lastSum = 0, cardT = 0, shot = null;
  function card(V, s) {
    if (s) { if (last && !save.card[s.key] && s !== cur) { save.card[s.key] = last.toDataURL(); persist(); shots = {}; } last = null; lastSum = 0; return; }
    if (V.run || !window.VR || DS.tick - cardT < 5) return; cardT = DS.tick;
    VR.gbBg(function (c, q) { if (!c || cur) return; var r = B.crop, o = K.mk(r[2], r[3]), g = o.getContext("2d"); g.drawImage(c, (r[0] + q.x) & 255, (r[1] + q.y) & 255, r[2], r[3], 0, 0, r[2], r[3]); var d = g.getImageData(0, 0, r[2], r[3]).data, sum = 0, ink = {}, n = 0, i; for (i = 0; i < d.length; i += 4) { var v = d[i] << 16 | d[i + 1] << 8 | d[i + 2]; sum = (sum * 31 + v) | 0; if (!ink[v]) { ink[v] = 1; n++; } } if (sum === lastSum && B.isCard(d, r[2], r[3], n)) last = o; lastSum = sum; });
  }
  var shots = {}; function cardIm(s) { var u = save.card[s.key]; if (!u) return null; if (!shots[s.key]) { shots[s.key] = new Image(); shots[s.key].src = u; } return shots[s.key].width ? shots[s.key] : null; }

  // ---- 部品 ----
  function txt(s, x, y, z, c, a, max) { K.fitx(s, x, y, z, c || C.ink, a || "left", max || 300, true); }
  function num(s, x, y, k, c, a) { K.num(String(s), x, y, k, c || C.ink, { al: a || "left" }); }
  function pane(x, y, w, h, c) { var g = DS.g; K.rr(g, x, y, w, h, B.round); g.fillStyle = c || C.pane; g.fill(); g.strokeStyle = C.line; g.lineWidth = 1; g.stroke(); }
  function tabs() {      // 下の見出し：暗い帯に，選んだ所だけ光る線
    var g = DS.g, w = 320 / TABS.length, q = B.tabs; g.fillStyle = q.bar || "rgba(6,2,8,.86)"; g.fillRect(0, 214, 320, 26); g.fillStyle = C.line; g.fillRect(0, 214, 320, 0.7);
    TABS.forEach(function (s, i) { var on = i === tab, x = i * w; if (on) { g.fillStyle = q.on; g.globalAlpha = 0.24; g.fillRect(x + 4, 215, w - 8, 25); g.globalAlpha = 1; K.rr(g, x + 10, 236, w - 20, 2.4, 1.2); g.fill(); } txt(s, x + w / 2, 219, 12, on ? "#fff" : q.inkOff, "center", w - 8); DS.hit("tab:" + i, x, 214, w, 26); });
  }
  var BT = { 1: "→", 2: "←", 4: "↑", 8: "↓", 16: "A", 32: "B", 64: "SEL", 128: "ST" };
  function label(V, l) { var m = V["m" + l] || B.mask[l], o = ""; for (var b in BT) if (m & b) o += BT[b]; return m === 12 ? "↑↓" : o; }
  function key(l, x, y, w, h, lit, V, z) {       // キーの札：1・3・5 は白鍵，2・4 は黒鍵，6 は皿
    var g = DS.g, c = lit ? C.hit : l === 5 ? C.scr : l & 1 ? C.blk : C.wht; K.rr(g, x, y, w, h, l === 5 ? h / 2 : 2); g.fillStyle = c; g.fill(); g.strokeStyle = "#0008"; g.lineWidth = 0.8; g.stroke(); txt(label(V, l), x + w / 2, y + (h - z) / 2 - 0.5, z, lit ? "#201000" : l === 5 || l & 1 ? "#fff" : "#101018", "center", w - 2);
  }
  var NC = function (l) { return l === 5 ? C.nScr : l & 1 ? C.nBlk : C.nWht; };
  function back() { K.put("bk", 0, 0, 320, 240, B.back || function (g, w, h) { g.fillStyle = K.grad(g, 0, 0, 0, h, ["#1c0814", "#07030a"]); g.fillRect(0, 0, w, h); g.fillStyle = "#ffffff07"; for (var i = 0; i < 320; i += 10) { g.fillRect(i, 0, 0.35, h); if (i < 240) g.fillRect(0, i, w, 0.35); } }); }
  function head(V) {
    var g = DS.g, s = cur; g.fillStyle = C.head; g.fillRect(0, 0, 320, 21); g.fillStyle = C.line; g.fillRect(0, 21, 320, 1);
    if (msgT > 0) return txt(msg, 182, 5, 11.5, C.hot, "center", 264);
    if (!s) return txt(V.kind === 3 && V.run ? "あそびかたの せつめい中" : "曲が はじまると，先の 音符が ここに 出ます", 182, 5, 11, C.headInk, "center", 264);
    txt(s.name, 50, 4.5, 12, C.headInk, "left", 130); if (G && G.demo) { txt("デモ演奏中", 312, 5, 10.5, C.hot, "right"); return; } var gv = Math.min(1, (V.g0 | V.g1 << 8) / 0x24FF); txt("ゲージ", 186, 6, 9, C.headInk); K.rr(g, 217, 6, 66, 9, 3); g.fillStyle = "#0009"; g.fill(); if (gv > 0.03) { K.rr(g, 218, 7, 64 * gv, 7, 2); g.fillStyle = gv > 0.8 ? C.hot : C.gauge; g.fill(); } num(Math.round(gv * 100), 313, 6.5, 1, C.headInk, "right");
  }
  function strip(s, x, y, w, h, at, V) {        // 曲の全体：小節ごとの音の数
    var g = DS.g, r = rec(s), bw = w / s.bars, i; for (i = 0; i < s.bars; i++) { var d = s.dens[i] / s.max, bh = Math.max(1, d * h), hot = s.dens[i] >= s.hot; g.globalAlpha = at >= 0 && i < Math.floor(at / s.bar) ? 0.35 : 1; g.fillStyle = hot ? C.hot : C.bar; g.fillRect(x + i * bw, y + h - bh, Math.max(1, bw - 0.7), bh); g.globalAlpha = 1; var m = G && G.s === s && G.miss[i]; if (m) { g.fillStyle = C.bad; g.fillRect(x + i * bw, y + h + 1.5, Math.max(1, bw - 0.7), 3); } }
    if (at >= 0) { var X = x + Math.min(1, at / (s.bars * s.bar)) * w; g.fillStyle = C.ink; g.fillRect(X - 0.7, y - 3, 1.4, h + 8); }
  }

  // ---- 1．スコア（playui.js）----
  var drawT = 0;
  function advance() {      // 曲の位置をなめらかに進める
    var t = now(), dt = Math.min(300, t - drawT); drawT = t; if (cur) { if (pos >= cur.n - 1) disp = Math.min(disp + dt / msTo, cur.n + 12); else { disp += dt / msTo; var tgt = pos + (t - posT) / msTo, e = tgt - disp; if (Math.abs(e) > 8) disp = tgt; else disp += e * (1 - Math.pow(0.82, dt / 66)); } }
  }
  // ---- れんしゅうの中の「さきよみ」（見たい人だけが出す）----
  var ahead = DS.q.get("ahead") === "1";
  function drawAhead(V) {
    back(); head(V); K.btn("sheet", 4, 2, 40, 17, "◀ 譜面", false, B.btn); var g = DS.g, s = cur, i, l, X0 = 42, PX = 4.25, Y0 = 27, LH = 17.6;
    pane(4, 25, 312, 109, C.field);
    for (l = 0; l < 6; l++) { g.fillStyle = l === 5 ? C.laneS : l & 1 ? C.laneB : C.laneW; g.fillRect(X0, Y0 + l * LH, 272, LH - 1); }
    if (s) {
      var ld = lead(V), hit = disp - ld, k; g.save(); g.beginPath(); g.rect(X0, 25, 273, 109); g.clip();
      g.fillStyle = C.top; g.fillRect(X0, Y0 - 1, ld * PX, 6 * LH + 1);
      var beat = s.bar / 4; for (k = Math.floor(hit / beat) * beat; k < hit + 68; k += beat) { var x = X0 + (k - hit) * PX, b = k % s.bar === 0; g.fillStyle = b ? C.barline : C.beat; g.fillRect(x, Y0 - 1, b ? 1.3 : 0.6, 6 * LH + 1); }
      for (k = Math.max(0, Math.floor(hit)); k < Math.min(s.n, hit + 67); k++) { var v = s.a[k]; if (!v) continue; x = X0 + (k - hit) * PX; var lo = 9, hi = -1; for (var q = 0; q < 6; q++) if (v >> 7 - q & 1) { l = lane(V, q); lo = Math.min(lo, l); hi = Math.max(hi, l); } if (hi > lo) { g.fillStyle = C.chord; g.fillRect(x + 1.2, Y0 + lo * LH + 8, 1.4, (hi - lo) * LH); }
        for (q = 0; q < 6; q++) if (v >> 7 - q & 1) { l = lane(V, q); var y = Y0 + l * LH + 1.6; g.globalAlpha = wish[l] ? 0.35 : 1; g.fillStyle = NC(l); K.rr(g, x - 0.4, y, 4.8, LH - 4.2, 1.4); g.fill(); g.fillStyle = "#fff9"; g.fillRect(x + 0.6, y + 1, 1.2, LH - 6.5); g.globalAlpha = 1; if (k - hit < 0.9 && k - hit > -0.4) flash[l] = 3; } }
      g.restore(); g.fillStyle = C.hit; g.fillRect(X0 - 1, Y0 - 2, 2, 6 * LH + 2);
    } else { txt("4小節 先まで 見えます", 178, 62, 15, C.ink, "center", 250); txt("左の 線に 来たとき，その ボタンを おします", 178, 86, 10.5, C.sub, "center", 260); }
    for (l = 0; l < 6; l++) { key(l, 7, Y0 + l * LH + 0.5, 31, LH - 2, flash[l] > 0, V, 10); if (flash[l] > 0) flash[l]--; }
    if (s) { g.fillStyle = C.topTag; g.globalAlpha = 0.85; txt("上の画面に 出ている ところ", X0 + 3, 124.2, 8, C.topTag, "left", Math.max(30, lead(V) * PX - 4)); g.globalAlpha = 1; }
    // 曲の全体
    pane(4, 137, 312, 37); if (s) { var at = Math.max(0, disp - lead(V)); strip(s, 10, 143, 212, 22, at, V); var nb = at / s.bar | 0, h = -1; for (i = nb; i < s.bars; i++) if (s.dens[i] >= s.hot) { h = i - nb; break; } txt(h < 0 ? "山場は もう ない" : h === 0 ? "いま 山場！" : "山場まで " + h + "小節", 270, 141, 10.5, h === 0 ? C.hot : C.ink, "center", 84); txt(Math.min(s.bars, nb + 1) + " / " + s.bars + "小節", 270, 156, 10, C.sub, "center", 84); } else txt("曲の 全体の 山が 見えます", 160, 149, 11, C.sub, "center");
    // 成績
    pane(4, 177, 200, 35); var J = ["GREAT", "GOOD", "BAD", "POOR"], gg = G && s ? G.g : [0, 0, 0, 0]; for (i = 0; i < 4; i++) { var cx = 29 + i * 50; txt(J[i], cx, 180, 8.5, C.j[i], "center", 46); num(s ? gg[i] : "-", cx, 193, 2, C.ink, "center"); }
    pane(207, 177, 109, 35); if (!s) txt("いちばんとの 差が 出ます", 261, 188, 9.5, C.sub, "center", 100); else if (G.done && !G.help) { txt("正確さ", 261, 180, 8.5, C.sub, "center", 100); num(acc(G.g, s.total).toFixed(1) + "%", 261, 193, 2, C.hot, "center"); } else if (G.demo) txt("デモ演奏中", 261, 188, 10, C.sub, "center", 100); else if (G.help) txt("おまかせ中（記録なし）", 261, 188, 9.5, C.hot, "center", 102); else { var r = rec(s), bar = Math.max(0, (pos - lead(V)) / s.bar | 0) - 1, d = r.pace.length && bar >= 0 && r.pace[bar] != null ? pts(G.pace, bar) - pts(r.pace, bar) : null; txt("つながり", 233, 180, 8.5, C.sub, "center", 46); num(G.combo || 0, 233, 193, 2, G.combo >= 30 ? C.hot : C.ink, "center"); txt("いちばんと", 288, 180, 8.5, C.sub, "center", 50); if (d === null) txt(r.n ? "―" : "はじめて", 288, 194, 10, C.ink, "center", 50); else num((d > 0 ? "+" : "") + d, 288, 193, 2, d >= 0 ? C.good : C.bad, "center"); }
  }
  function pts(p, i) { while (i >= 0 && p[i] == null) i--; return i < 0 ? 0 : p[i]; }

  // ---- 2．れんしゅう：1曲ぶんの譜面 ----
  function drawSheet(V) {
    if (ahead) return drawAhead(V); back(); var s = view || cur || shown()[0], g = DS.g, r = rec(s), i, l, k; if (!s) return; var im = cardIm(s);
    pane(4, 4, 312, 32); K.btn("prev", 8, 8, 26, 24, "◀", false, B.btn); K.btn("next", 286, 8, 26, 24, "▶", false, B.btn); if (im) { var q = Math.min(130 / im.width, 26 / im.height); K.rr(g, 40, 7, im.width * q, im.height * q, 3); g.save(); g.clip(); g.imageSmoothingEnabled = true; g.drawImage(im, 40, 7, im.width * q, im.height * q); g.restore(); } else txt(s.name, 105, 13, 13, C.ink, "center", 126);
    txt("音符 " + s.total + "こ", 176, 8, 9.5, C.sub, "left", 50); txt(s.bars + "小節", 176, 21, 9.5, C.sub, "left", 50); txt(r.n ? (r.b / 10).toFixed(1) + "%" : "記録なし", 254, 7.5, r.n ? 12 : 10, r.n ? C.hot : C.sub, "center", 56); txt(r.n ? r.n + "回 演奏" : "", 254, 21.5, 9, C.sub, "center", 56);
    if (zoom >= 0) return drawZoom(V, s, r);
    var col = 9, rows = Math.ceil(s.bars / col), w = 312 / col, h = Math.min(29, 146 / rows), at = cur === s ? (disp - lead(V)) / s.bar : -1;
    for (i = 0; i < s.bars; i++) { var x = 4 + i % col * w, y = 40 + (i / col | 0) * h, m = r.t[i] ? r.miss[i] / r.t[i] : 0, now1 = at >= i && at < i + 1; if (G && G.s === s && !G.done && G.miss[i]) m = Math.max(m, G.miss[i]);
      g.fillStyle = s.dens[i] ? C.cell : C.cell0; g.fillRect(x + 0.8, y + 0.8, w - 1.6, h - 1.6); if (m > 0) { g.fillStyle = K0(m); g.fillRect(x + 0.8, y + 0.8, w - 1.6, h - 1.6); } var sx = (w - 3) / s.bar, sy = (h - 3) / 6;
      for (k = 0; k < s.bar; k++) { var v = s.a[i * s.bar + k]; if (v) for (l = 0; l < 6; l++) if (v >> 7 - l & 1) { g.fillStyle = NC(lane(V, l)); g.fillRect(x + 1.5 + k * sx, y + 1.5 + (cur === s ? lane(V, l) : l) * sy, Math.max(1.4, sx * 0.9), Math.max(1.3, sy * 0.85)); } }
      if (now1) { g.strokeStyle = C.hit; g.lineWidth = 1.8; g.strokeRect(x + 0.8, y + 0.8, w - 1.6, h - 1.6); } DS.hit("bar:" + i, x, y, w, h); }
    pane(4, 189, 204, 21); txt(r.n ? "赤いほど よく 間違えた 小節．さわると 大きく 見えます" : "小節を さわると 大きく 見えます", 106, 194.5, 9, C.sub, "center", 196); K.btn("ahead", 213, 188, 103, 23, "さきよみ ▶", false, B.btn);
  }
  function K0(m) { var a = Math.min(1, 0.3 + m * 0.25); return "rgba(" + C.missRGB + "," + a + ")"; }
  function drawZoom(V, s, r) {
    var g = DS.g, b0 = Math.min(zoom, Math.max(0, s.bars - 2)), X0 = 42, w = 270, sx = w / (s.bar * 2), Y0 = 57, LH = 20, l, k; pane(4, 39, 312, 172, C.field);
    for (k = 0; k < 2; k++) { txt(b0 + k + 1 + "小節め", X0 + k * w / 2 + 4, 43, 10.5, C.ink); var m = r.t[b0 + k] ? r.miss[b0 + k] / r.t[b0 + k] : 0; if (m > 0) txt("1回に " + m.toFixed(1) + "こ", X0 + (k + 1) * w / 2 - 4, 43.5, 9, C.bad, "right"); }
    for (l = 0; l < 6; l++) { g.fillStyle = l === 5 ? C.laneS : l & 1 ? C.laneB : C.laneW; g.fillRect(X0, Y0 + l * LH, w, LH - 1); key(l, 7, Y0 + l * LH + 1, 31, LH - 3, false, V, 11); }
    for (k = 0; k <= 8; k++) { g.fillStyle = k % 4 ? C.beat : C.barline; g.fillRect(X0 + k * w / 8, Y0, k % 4 ? 0.7 : 1.4, 6 * LH); }
    for (k = 0; k < s.bar * 2; k++) { var v = s.a[b0 * s.bar + k]; if (v) for (l = 0; l < 6; l++) if (v >> 7 - l & 1) { g.fillStyle = NC(l); K.rr(g, X0 + k * sx + 0.8, Y0 + l * LH + 2, Math.max(4, sx - 1.6), LH - 5, 2); g.fill(); } }
    K.btn("zp", 42, 184, 60, 23, "◀ まえ", false, B.btn); K.btn("zc", 128, 184, 100, 23, "ぜんたいへ", false, B.btn); K.btn("zn", 252, 184, 60, 23, "つぎ ▶", false, B.btn);
  }

  // ---- 3．きろく ----
  function drawRec(V) {
    back(); var g = DS.g, L = shown(), per = 10, pages = Math.max(1, Math.ceil(L.length / per)); page = Math.min(page, pages - 1); pane(4, 4, 312, 207); txt("曲", 40, 8, 10, C.sub); txt("いちばん", 212, 8, 10, C.sub, "center"); txt("つながり", 262, 8, 10, C.sub, "center", 40); txt("回", 300, 8, 10, C.sub, "center");
    L.slice(page * per, page * per + per).forEach(function (s, i) { var y = 22 + i * 16.6, r = rec(s), p = r.b / 10; if (i % 2 === 0) { g.fillStyle = C.stripe; g.fillRect(7, y - 1, 306, 16.6); } if (s === cur) { g.fillStyle = C.hit; g.fillRect(7, y - 1, 2.5, 16.6); } if (r.n) { K.rr(g, 13, y + 0.5, 25, 13, 3); g.fillStyle = p >= 88 ? C.hot : p >= 65 ? C.gauge : C.bar; g.fill(); txt(rank(p), 25.5, y + 2, 9, "#181008", "center", 23); } txt(s.name, 43, y + 1, 11, r.n ? C.ink : C.sub, "left", 142); if (r.n) { K.rr(g, 190, y + 11.5, 44, 2.5, 1); g.fillStyle = "#0006"; g.fill(); g.fillStyle = C.hot; g.fillRect(190, y + 11.5, 44 * p / 100, 2.5); } txt(r.n ? p.toFixed(1) + "%" : "―", 212, y + 0, 10, r.n ? C.ink : C.sub, "center"); txt(r.n ? String(r.m) : "", 262, y + 1.5, 10.5, C.ink, "center"); txt(r.n ? String(r.n) : "", 300, y + 1.5, 10.5, C.ink, "center"); DS.hit("song:" + SONGS.indexOf(s), 6, y - 1, 308, 16.6); });
    if (pages > 1) { K.btn("pg-", 90, 190, 40, 18, "◀", false, B.btn); txt(page + 1 + " / " + pages, 160, 193, 11, C.ink, "center"); K.btn("pg+", 190, 190, 40, 18, "▶", false, B.btn); } else txt("正確さ＝GREAT を 2点，GOOD を 1点として 何％ 取れたか", 160, 194, 9, C.sub, "center", 300);
  }
  // ---- 4．おたすけ ----
  function drawHelp(V) {
    back(); var g = DS.g, i; pane(4, 4, 312, 132); txt("キーごとの おまかせ", 160, 9, 14, C.ink, "center"); txt("さわった キーは ゲームが ひとりでに おします．むずかしい キーだけ まかせて れんしゅう！", 160, 29, 9.5, C.sub, "center", 300);
    for (i = 0; i < 6; i++) { var x = 11 + i * 50.4, on = wish[i]; K.card(x, 46, 46, 70, { c: on ? C.hot : i === 5 ? C.scr : i & 1 ? C.blk : C.wht, c2: on ? C.hot2 : i === 5 ? C.scr2 : i & 1 ? C.blk2 : C.wht2, line: on ? "#fff" : "#000", lw: 1.5, r: i === 5 ? 22 : 4, key: "au" + i + on }); txt(label(V, i), x + 23, 58, 17, on ? "#281400" : i === 5 || i & 1 ? "#fff" : "#101018", "center", 42); txt(on ? "おまかせ" : "じぶん", x + 23, 92, 10, on ? "#281400" : i === 5 || i & 1 ? "#fff" : "#303040", "center", 42); DS.hit("au:" + i, x, 46, 46, 70); }
    txt("おまかせを 使った 曲は，きろくに 入れません", 160, 121, 9.5, C.sub, "center", 300);
    pane(4, 140, 312, 71); K.btn("gauge", 14, 150, 128, 34, "ゲージを ふやす", false, B.btn); txt("曲の とちゅうで，下がった ゲージを", 230, 150, 10, C.ink, "center", 160); txt("半分 もどします", 230, 165, 10, C.ink, "center", 160); K.btn("alloff", 14, 189, 128, 18, "ぜんぶ じぶんで", false, B.btn); txt("はじめは「皿」だけ まかせるのが おすすめ", 230, 192, 9, C.sub, "center", 160);
  }
  function tap(id, x, y) {
    var V = DS.V, L = shown(), i; if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); U.turn(); return; } if (U.tap(id)) return;
    if (id === "ahead" || id === "sheet") { ahead = id === "ahead"; zoom = -1; return; }
    if (id === "prev" || id === "next") { i = L.indexOf(view || cur || L[0]); view = L[(i + (id === "next" ? 1 : L.length - 1)) % L.length]; zoom = -1; } else if (id.indexOf("bar:") === 0) zoom = +id.slice(4); else if (id === "zc") zoom = -1; else if (id === "zp") zoom = Math.max(0, zoom - 1); else if (id === "zn") zoom = Math.max(0, Math.min((view || cur || L[0]).bars - 2, zoom + 1));
    else if (id === "pg-") page = Math.max(0, page - 1); else if (id === "pg+") page++; else if (id.indexOf("song:") === 0) { view = SONGS[+id.slice(5)]; zoom = -1; ahead = false; tab = 1; }
    else if (id.indexOf("au:") === 0) { i = +id.slice(3); if (G && G.demo) return say("デモの あいだは 変えられません"); wish[i] = wish[i] ? 0 : 1; DS.buzz(15); if (cur && DS.ext) DS.write(0xD1E9 + i, wish[i]); say(wish[i] ? "まかせました" : "自分で おします", 24); }
    else if (id === "alloff") { var w = []; for (i = 0; i < 6; i++) { if (wish[i] && cur) w.push([0xD1E9 + i, 0]); wish[i] = 0; } if (w.length) DS.writes(w); }
    else if (id === "gauge") { if (!cur || !G || G.demo || pos >= cur.n - 1) return say("曲の とちゅうで さわってね"); var v = V.g0 | V.g1 << 8, n = Math.min(0x24FF, v + 0x1280); if (v >= 0x2400) return say("もう いっぱいです"); G.help = true; DS.writes([[0xD1D0, n & 255], [0xD1D1, n >> 8]]); DS.buzz(20); say("ゲージを ふやしました"); }
  }
  DS.dbg = function () { var V = DS.V; return Object.assign(U.dbg(), { cur: cur && cur.name, pos: pos, disp: disp, ms: msTo, lead: lead(V), G: G && { g: G.g, start: G.start, done: G.done, help: G.help, demo: G.demo, maxc: G.maxc, miss: G.miss }, wish: wish, rec: cur && save.s[cur.key], cards: Object.keys(save.card), songs: SONGS.length }); };
  var IDS = "run bank p0 p1 v0 v1 song kind g0 g1 k0 k1 k2 c0 c1 c2 c3 c4 c5 c6 c7 au0 au1 au2 au3 au4 au5 m0 m1 m2 m3 m4 m5 r0 r1 r2 r3 r4 r5".split(" ");
  DS.start({
    assets: {}, font: { rows: [], daku: "none" }, init: function (V) { IDS.forEach(function (k) { if (!(k in V)) V[k] = 0; }); U.begin(); }, update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--; if (!tab) return U.draw(); advance();
      [drawAhead, drawSheet, drawRec, drawHelp][tab](V); if (tab && msgT > 0 && !(tab === 1 && ahead)) { var w = Math.min(300, K.fitw(msg, 11.5) + 24); var my = tab === 3 ? 113 : 40; pane(160 - w / 2, my, w, 24, C.head); txt(msg, 160, my + 6, 11.5, C.hot, "center", 290); } tabs();
    }, tap: tap
  });
})();
