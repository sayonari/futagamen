/* ポップンミュージックGB 2作で共通の下画面．作品ごとの曲名・色・切り抜く所は cfg.js（window.BM）
 *  さきよみ … 上の画面にまだ出ていない音符，曲の全体の山，いまの正確さ，自分のいちばんとの差
 *  れんしゅう … 1曲ぶんの譜面を1枚に．間違えやすい所に色が付く．さわると大きく見られる
 *  きろく … 曲ごとの いちばん良い正確さ
 *  おたすけ … ボタンごとの おやすみ（その列の音符を出さない．音符の読み出し位置 $C94B〜 を，列の終わりの印へ向ける）
 * 音符の並びは assets/songs.js（build.py が ROM から作る）．ビートマニアGB の app.js をもとに，音符の持ち方の違いに合わせた物 */
(function () {
  "use strict";
  var K = window.DK, B = window.BM, C = B.col, TABS = ["さきよみ", "れんしゅう", "きろく", "おたすけ"], L5 = 5, mode = "", tab = +(DS.q.get("tab") || 0), KEY = B.id + "_ds";
  var SONGS = [], save = Object.assign({ s: {}, card: {} }, DS.load(KEY, {}));      // s[曲]＝{n 回数, b 正確さ×10, g [4], m つながり, pace 小節ごとの点, miss 小節ごとの間違い, t その小節を通った回数}
  function persist() { DS.save(KEY, save); }
  var cur = null, G = null, pos = 0, posT = 0, disp = 0, hist = [], msTo = B.ms, msg = "", msgT = 0, view = null, zoom = -1, page = 0, wish = [0, 0, 0, 0, 0], flash = [0, 0, 0, 0, 0], judge = null, now = function () { return Date.now(); };
  function say(s, t) { msg = s; msgT = t || 40; }

  // ---- 曲の表 ----
  // 種類：4 5 6 7 8 のうち，B.show が真の物だけが出る（おたすけモードでは減る）．lev は，その時の腕前で出たり出なかったりする音符
  function fill(o, easy, lev) {
    var k = easy + ":" + lev; if (o.made === k) return; o.made = k; o.a = new Uint8Array(o.n + 1); o.total = 0; o.dens = []; o.last = 0;
    o.lanes.forEach(function (q, l) { q.n.forEach(function (n) { if (!B.show(n[0], easy) || n[2] > lev) return; o.a[n[1]] |= 128 >> l; o.total++; if (n[1] > o.last) o.last = n[1]; var b = n[1] / o.bar | 0; o.dens[b] = (o.dens[b] || 0) + 1; }); });
    o.bars = Math.floor(o.last / o.bar) + 1; for (var i = 0; i < o.bars; i++) o.dens[i] = o.dens[i] || 0; o.max = Math.max.apply(null, o.dens); o.hot = o.max * 0.75;
  }
  Object.keys(window.BM_SONGS || {}).forEach(function (k) { var q = BM_SONGS[k], o = { key: k, no: +k, n: q.n, bar: q.bar, ph: q.ph, lanes: q.l, name: B.names[k] || "" }; fill(o, false, 9); SONGS.push(o); });
  SONGS.sort(function (a, b) { var x = B.order.indexOf(a.no), y = B.order.indexOf(b.no); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y); });
  SONGS.forEach(function (s) { if (!s.name) { s.hid = true; s.name = "れんしゅう曲"; } });
  function find(no) { for (var i = 0; i < SONGS.length; i++) if (SONGS[i].no === no) return SONGS[i]; return null; }
  function rec(s) { return save.s[s.key + mode] || { n: 0, b: 0, g: [0, 0, 0], m: 0, pace: [], miss: [], t: [] }; }
  function shown() { return SONGS.filter(function (s) { return !s.hid; }); }

  // ---- 値 ----
  function cnt(V, i) { return V["c" + i * 2] | V["c" + (i * 2 + 1)] << 8; }
  function lead(V) { var v = V.v0 / 256 + V.v1; return v > 0.2 ? B.fall / v * 16.74 / msTo : 22; }      // 音符が出てから線に着くまでの歩数
  function lane(V, b) { var r = V["r" + b]; return r < 5 ? r : b; }          // 左右の入れかえなどの時の行き先
  function acc(g, tot) { return tot ? (g[0] * 2 + g[1]) / (tot * 2) * 100 : 0; }
  function rank(p) { return p >= 95 ? "AAA" : p >= 88 ? "AA" : p >= 78 ? "A" : p >= 65 ? "B" : p >= 50 ? "C" : "D"; }

  function finish() {
    if (!G || G.done) return; G.done = true; var s = G.s, tot = G.g[0] + G.g[1] + G.g[2]; if (G.help || G.start > 60 || tot < s.total * 0.9) return;
    var r = rec(s), p = Math.round(acc(G.g, s.total) * 10); r.n++; r.m = Math.max(r.m, G.maxc); for (var i = 0; i < s.bars; i++) { r.miss[i] = (r.miss[i] || 0) + (G.miss[i] || 0); r.t[i] = (r.t[i] || 0) + 1; }
    G.isBest = p > r.b; if (p >= r.b) { r.b = p; r.g = G.g.slice(); r.pace = G.pace.slice(); } save.s[s.key + mode] = r; persist(); if (G.isBest) { say("この曲の いちばんを ぬりかえた！　" + (p / 10).toFixed(1) + "%", 90); DS.buzz(60); }
  }
  function update(V, first) {
    var on = V.p1 > 63 && V.p3 > 63, s = on ? find(V.song) : null, t = now(), q = V.t0 | V.t1 << 8; card(V, s);
    if (!s) { if (G && !G.done) G = null; cur = null; hist = []; return; }
    if (first || !G || G.s !== s || q < pos - 2) { mode = V.easy && B.easy ? "e" : ""; fill(s, !!V.easy, V.lev); if (!(G && G.s === s && first && q >= pos)) { G = { s: s, start: q, g: [0, 1, 2].map(function (i) { return cnt(V, i); }), miss: [], pace: [], maxc: 0, combo: 0, help: false, done: false }; if (q <= 40) G.g = [0, 0, 0]; } hist = []; disp = q; pos = q; view = null; zoom = -1; }
    if (V.lev !== old9) { old9 = V.lev; fill(s, !!V.easy, V.lev); }
    cur = s; if (q > 2 && (q !== pos || !hist.length)) { hist.push([t, q]); while (hist.length > 2 && t - hist[0][0] > 4000) hist.shift(); if (hist.length > 3) { var h = hist[0], d = (t - h[0]) / (q - h[1]); if (d > 50 && d < 130) msTo = d; } } pos = q; posT = t;
    // 判定
    var g = [0, 1, 2].map(function (i) { return cnt(V, i); }), bar = Math.max(0, Math.min(s.bars - 1, (pos - lead(V)) / s.bar | 0)), sum = g[0] + g[1] + g[2], old = G.g[0] + G.g[1] + G.g[2];
    if (sum > old && sum - old < 12) { var bad = g[2] - G.g[2]; if (bad > 0) { G.miss[bar] = (G.miss[bar] || 0) + bad; G.combo = 0; } else G.combo += sum - old; } G.g = g; G.pace[bar] = g[0] * 2 + g[1]; G.maxc = Math.max(G.maxc, G.combo);
    // おやすみ：始まりで読み出し位置が元に戻るので，外れていたら向け直す
    var w = []; if (pos < s.last) for (var i = 0; i < 5; i++) if (wish[i]) { G.help = true; if (ptr(V, i) !== end(s, i)) w = w.concat(point(i, end(s, i))); } if (w.length) DS.writes(w);
    if (pos >= Math.min(s.n - 2, s.last + lead(V) + 5)) finish();
  }
  function ptr(V, i) { return V["p" + i * 2] | V["p" + (i * 2 + 1)] << 8; }
  function point(i, a) { return [[0xC94B + i * 2, a & 255], [0xC94C + i * 2, a >> 8]]; }
  function end(s, i) { var q = s.lanes[i], a = q.s; q.n.forEach(function (n) { a += n[0] === 8 ? 10 : 6; }); return a; }
  function next(s, i, t) { var q = s.lanes[i], a = q.s; for (var k = 0; k < q.n.length && q.n[k][1] <= t; k++) a += q.n[k][0] === 8 ? 10 : 6; return a; }
  // ---- 曲名の札：曲が始まる前の画面から写しておく ----
  var old9 = -1, last = null, lastSum = 0, cardT = 0, shot = null;
  function card(V, s) {
    if (s) { if (last && !save.card[s.key]) { save.card[s.key] = last.toDataURL(); persist(); shots = {}; } last = null; lastSum = 0; return; }
    if (!B.crop || !window.VR || DS.tick - cardT < 5) return; cardT = DS.tick;
    // 場面の途中で横にずらして描いているので，背景の並びそのもの（256×256）から切り抜く
    VR.gbBg(function (c) { if (!c || cur) return; var im = c.getContext("2d").getImageData(0, 0, 256, 256).data; if (!B.isCard(function (x, y) { var i = (y * 256 + x) * 4; return [im[i], im[i + 1], im[i + 2]]; })) return; var r = B.crop, n = K.mk(r[2], r[3]), g = n.getContext("2d"), sum = 0; g.drawImage(c, -r[0], -r[1]); var d = g.getImageData(0, 0, r[2], r[3]).data; var e = g.getImageData(0, 0, r[2], r[3]), z = (60 * 256 + 200) * 4; for (i = 0; i < d.length; i += 4) if (d[i] === im[z] && d[i + 1] === im[z + 1] && d[i + 2] === im[z + 2]) e.data[i] = e.data[i + 1] = e.data[i + 2] = 0; g.putImageData(e, 0, 0); for (var i = 0; i < d.length; i += 4) sum = (sum * 31 + (d[i] << 16 | d[i + 1] << 8 | d[i + 2])) | 0; if (sum === lastSum) last = n; lastSum = sum; });
  }
  var shots = {}; function cardIm(s) { var u = save.card[s.key]; if (!u) return null; if (!shots[s.key]) { shots[s.key] = new Image(); shots[s.key].src = u; } return shots[s.key].width ? shots[s.key] : null; }

  // ---- 部品 ----
  function txt(s, x, y, z, c, a, max) { K.fitx(s, x, y, z, c || C.ink, a || "left", max || 300, true); }
  function num(s, x, y, k, c, a) { K.num(String(s), x, y, k, c || C.ink, { al: a || "left" }); }
  function pane(x, y, w, h, c) { var g = DS.g; K.rr(g, x, y, w, h, B.round); g.fillStyle = c || C.pane; g.fill(); g.strokeStyle = C.line; g.lineWidth = 1; g.stroke(); }
  var BT = ["←", "↑", "→", "B", "A"];
  function label(V, l) { return BT[l]; }
  function key(l, x, y, w, h, lit, V, z) { var g = DS.g; K.rr(g, x, y, w, h, h / 2); g.fillStyle = lit ? C.hit : C.k[l]; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.4; g.stroke(); txt(BT[l], x + w / 2, y + (h - z) / 2 - 0.5, z, lit ? "#301000" : "#fff", "center", w - 2); }
  function NC(l) { return C.n[l]; }
  function pop(x, y, w, h, l) { var g = DS.g; g.fillStyle = "#fff"; K.rr(g, x - 1, y - 1, w + 2, h + 2, Math.min(w, h) / 2 + 1); g.fill(); g.fillStyle = C.n[l]; K.rr(g, x, y, w, h, Math.min(w, h) / 2); g.fill(); g.fillStyle = "#fff"; g.fillRect(x, y + h * 0.46, w, h * 0.16); }
  function back() { K.put("bk", 0, 0, 320, 240, B.back); }
  function head(V) {
    var g = DS.g, s = cur; g.fillStyle = C.head; g.fillRect(0, 0, 320, 21); g.fillStyle = C.line; g.fillRect(0, 21, 320, 1);
    if (msgT > 0) return txt(msg, 160, 5, 11.5, C.headInk, "center", 308);
    if (!s) return txt("曲が はじまると，先の 音符が ここに 出ます", 160, 5, 11, C.headInk, "center", 308);
    txt(s.name, 8, 4.5, 12, C.headInk, "left", 168); txt((mode ? "マジカル　" : "") + "音符 " + s.total + "こ", 312, 5.5, 10, C.headInk, "right", 130);
  }
  function strip(s, x, y, w, h, at, V) {        // 曲の全体：小節ごとの音の数
    var g = DS.g, r = rec(s), bw = w / s.bars, i; for (i = 0; i < s.bars; i++) { var d = s.dens[i] / s.max, bh = Math.max(1, d * h), hot = s.dens[i] >= s.hot; g.globalAlpha = at >= 0 && i < Math.floor(at / s.bar) ? 0.35 : 1; g.fillStyle = hot ? C.hot : C.bar; g.fillRect(x + i * bw, y + h - bh, Math.max(1, bw - 0.7), bh); g.globalAlpha = 1; var m = G && G.s === s && G.miss[i]; if (m) { g.fillStyle = C.bad; g.fillRect(x + i * bw, y + h + 1.5, Math.max(1, bw - 0.7), 3); } }
    if (at >= 0) { var X = x + Math.min(1, at / (s.bars * s.bar)) * w; g.fillStyle = C.ink; g.fillRect(X - 0.7, y - 3, 1.4, h + 8); }
  }

  // ---- 1．さきよみ ----
  function drawAhead(V) {
    back(); head(V); var g = DS.g, s = cur, i, l, X0 = 42, PX = 4.25, Y0 = 28, LH = 20.6;
    pane(4, 25, 312, 109, C.field);
    for (l = 0; l < 5; l++) { g.fillStyle = C.lane[l]; g.fillRect(X0, Y0 + l * LH, 272, LH - 1); }
    if (s) {
      var ld = lead(V), hit = disp - ld, k; g.save(); g.beginPath(); g.rect(X0, 25, 273, 109); g.clip();
      g.fillStyle = C.top; g.fillRect(X0, Y0 - 1, ld * PX, 5 * LH + 1);
      var beat = s.bar / 4, ph = s.ph; for (k = Math.floor((hit - ph) / beat) * beat + ph; k < hit + 68; k += beat) { var x = X0 + (k - hit) * PX, b = (k - ph) % s.bar === 0; g.fillStyle = b ? C.barline : C.beat; g.fillRect(x, Y0 - 1, b ? 1.3 : 0.6, 5 * LH + 1); }
      for (k = Math.max(0, Math.floor(hit)); k < Math.min(s.n, hit + 67); k++) { var v = s.a[k]; if (!v) continue; x = X0 + (k - hit) * PX; var lo = 9, hi = -1; for (var q = 0; q < 5; q++) if (v >> 7 - q & 1) { l = lane(V, q); lo = Math.min(lo, l); hi = Math.max(hi, l); } if (hi > lo) { g.fillStyle = C.chord; g.fillRect(x + 1.2, Y0 + lo * LH + 8, 1.4, (hi - lo) * LH); }
        for (q = 0; q < 5; q++) if (v >> 7 - q & 1) { l = lane(V, q); var y = Y0 + l * LH + 1.6; g.globalAlpha = wish[l] ? 0.35 : 1; pop(x - 3, y + 2, 7.6, LH - 8, l); g.globalAlpha = 1; if (k - hit < 0.9 && k - hit > -0.4) flash[l] = 3; } }
      g.restore(); g.fillStyle = C.hit; g.fillRect(X0 - 1, Y0 - 2, 2, 5 * LH + 2);
    } else { txt("5秒 先まで 見えます", 178, 62, 15, "#fff", "center", 250); txt("左の 線に 来たとき，その ボタンを おします", 178, 86, 10.5, "#f0e0ff", "center", 260); }
    for (l = 0; l < 5; l++) { key(l, 7, Y0 + l * LH + 0.5, 31, LH - 2, flash[l] > 0, V, 10); if (flash[l] > 0) flash[l]--; }
    if (s) { g.fillStyle = C.topTag; g.globalAlpha = 0.85; txt("上の画面に 出ている ところ", X0 + 3, 124.2, 8, C.topTag, "left", Math.max(30, lead(V) * PX - 4)); g.globalAlpha = 1; }
    // 曲の全体
    pane(4, 137, 312, 37); if (s) { var at = Math.max(0, disp - lead(V)); strip(s, 10, 143, 212, 22, at, V); var nb = at / s.bar | 0, h = -1; for (i = nb; i < s.bars; i++) if (s.dens[i] >= s.hot) { h = i - nb; break; } txt(h < 0 ? "山場は もう ない" : h === 0 ? "いま 山場！" : "山場まで " + Math.max(1, Math.round((h + nb) * s.bar - at) * msTo / 1000 | 0) + "びょう", 270, 141, 10.5, h === 0 ? C.hot : C.ink, "center", 84); txt(clock(Math.min(at, s.last)) + " / " + clock(s.last), 270, 156, 10, C.sub, "center", 84); } else txt("曲の 全体の 山が 見えます", 160, 149, 11, C.sub, "center");
    // 成績
    pane(4, 177, 200, 35); var J = ["GREAT", "GOOD", "BAD"], gg = G && s ? G.g : [0, 0, 0]; for (i = 0; i < 3; i++) { var cx = 36 + i * 67; txt(J[i], cx, 180, 8.5, C.j[i], "center", 46); num(s ? gg[i] : "-", cx, 193, 2, C.ink, "center"); }
    pane(207, 177, 109, 35); if (!s) txt("いちばんとの 差が 出ます", 261, 188, 9.5, C.sub, "center", 100); else if (G.done && !G.help) { txt("正確さ", 261, 180, 8.5, C.sub, "center", 100); num(acc(G.g, s.total).toFixed(1) + "%", 261, 193, 2, C.hot, "center"); } else if (G.help) txt("おやすみ中（記録なし）", 261, 188, 9.5, C.hot, "center", 102); else { var r = rec(s), bar = Math.max(0, (pos - lead(V)) / s.bar | 0) - 1, d = r.pace.length && bar >= 0 && r.pace[bar] != null ? pts(G.pace, bar) - pts(r.pace, bar) : null; txt("つながり", 233, 180, 8.5, C.sub, "center", 46); num(G.combo || 0, 233, 193, 2, G.combo >= 30 ? C.hot : C.ink, "center"); txt("いちばんと", 288, 180, 8.5, C.sub, "center", 50); if (d === null) txt(r.n ? "―" : "はじめて", 288, 194, 10, C.ink, "center", 50); else num((d > 0 ? "+" : "") + d, 288, 193, 2, d >= 0 ? C.good : C.bad, "center"); }
  }
  function clock(t) { var q = Math.max(0, Math.round(t * msTo / 1000)); return (q / 60 | 0) + ":" + DS.pad(q % 60, 2, "0"); }
  function pts(p, i) { while (i >= 0 && p[i] == null) i--; return i < 0 ? 0 : p[i]; }

  // ---- 2．れんしゅう：1曲ぶんの譜面 ----
  function drawSheet(V) {
    back(); var s = view || cur || shown()[0]; if (s && s !== cur) fill(s, mode === "e", 9); var g = DS.g, r = rec(s), i, l, k; if (!s) return; var im = cardIm(s);
    pane(4, 4, 312, 32); K.btn("prev", 8, 8, 26, 24, "◀", false, B.btn); K.btn("next", 286, 8, 26, 24, "▶", false, B.btn); if (im) { K.rr(g, 38, 7, 44, 26, 3); g.save(); g.clip(); g.imageSmoothingEnabled = true; g.drawImage(im, 38, 7, 44, 26); g.restore(); txt(s.name, 129, 13.5, 12, C.ink, "center", 88); } else txt(s.name, 105, 13, 13, C.ink, "center", 126);
    txt("音符 " + s.total + "こ", 176, 8, 9.5, C.sub, "left", 50); txt("長さ " + clock(s.last), 176, 21, 9.5, C.sub, "left", 50); txt(r.n ? (r.b / 10).toFixed(1) + "%" : "記録なし", 254, 7.5, r.n ? 12 : 10, r.n ? C.hot : C.sub, "center", 56); txt(r.n ? r.n + "回 演奏" : "", 254, 21.5, 9, C.sub, "center", 56);
    if (zoom >= 0) return drawZoom(V, s, r);
    var col = 9, rows = Math.ceil(s.bars / col), w = 312 / col, h = Math.min(20, 152 / rows), at = cur === s ? (disp - lead(V)) / s.bar : -1;
    for (i = 0; i < s.bars; i++) { var x = 4 + i % col * w, y = 40 + (i / col | 0) * h, m = r.t[i] ? r.miss[i] / r.t[i] : 0, now1 = at >= i && at < i + 1; if (G && G.s === s && !G.done && G.miss[i]) m = Math.max(m, G.miss[i]);
      g.fillStyle = s.dens[i] ? C.cell : C.cell0; g.fillRect(x + 0.8, y + 0.8, w - 1.6, h - 1.6); if (m > 0) { g.fillStyle = K0(m); g.fillRect(x + 0.8, y + 0.8, w - 1.6, h - 1.6); } var sx = (w - 3) / s.bar, sy = (h - 3) / 5;
      for (k = 0; k < s.bar; k++) { var v = s.a[i * s.bar + k]; if (v) for (l = 0; l < 5; l++) if (v >> 7 - l & 1) { g.fillStyle = NC(lane(V, l)); g.fillRect(x + 1.5 + k * sx, y + 1.5 + (cur === s ? lane(V, l) : l) * sy, Math.max(1.4, sx * 0.9), Math.max(1.3, sy * 0.85)); } }
      if (now1) { g.strokeStyle = C.hit; g.lineWidth = 1.8; g.strokeRect(x + 0.8, y + 0.8, w - 1.6, h - 1.6); } DS.hit("bar:" + i, x, y, w, h); }
    var yy = 40 + rows * h; if (yy < 199) { yy = Math.min(196, yy + 3); pane(4, yy, 312, 15); txt(r.n ? "赤い ところほど よく 間違えています．さわると 大きく 見えます" : "ますを さわると 大きく 見えます", 160, yy + 2.5, 9.5, C.sub, "center", 304); }
  }
  function K0(m) { var a = Math.min(1, 0.3 + m * 0.25); return "rgba(" + C.missRGB + "," + a + ")"; }
  function drawZoom(V, s, r) {
    var g = DS.g, b0 = Math.min(zoom, Math.max(0, s.bars - 2)), X0 = 42, w = 270, sx = w / (s.bar * 2), Y0 = 58, LH = 24, l, k; pane(4, 39, 312, 172, C.field);
    for (k = 0; k < 2; k++) { txt(clock((b0 + k) * s.bar) + " から", X0 + k * w / 2 + 4, 43, 10.5, "#ffe8a0"); var m = r.t[b0 + k] ? r.miss[b0 + k] / r.t[b0 + k] : 0; if (m > 0) txt("1回に " + m.toFixed(1) + "こ", X0 + (k + 1) * w / 2 - 4, 43.5, 9, C.bad, "right"); }
    for (l = 0; l < 5; l++) { g.fillStyle = C.lane[l]; g.fillRect(X0, Y0 + l * LH, w, LH - 1); key(l, 7, Y0 + l * LH + 1, 31, LH - 3, false, V, 11); }
    for (k = 0; k < 8; k++) { g.fillStyle = k % 4 ? C.beat : C.barline; g.fillRect(X0 + k * w / 8 + s.ph * sx, Y0, k % 4 ? 0.7 : 1.4, 5 * LH); }
    for (k = 0; k < s.bar * 2; k++) { var v = s.a[b0 * s.bar + k]; if (v) for (l = 0; l < 5; l++) if (v >> 7 - l & 1) { pop(X0 + k * sx + 0.8, Y0 + l * LH + 5, 10, LH - 11, l); } }
    K.btn("zp", 42, 184, 60, 23, "◀ まえ", false, B.btn); K.btn("zc", 128, 184, 100, 23, "ぜんたいへ", false, B.btn); K.btn("zn", 252, 184, 60, 23, "つぎ ▶", false, B.btn);
  }

  // ---- 3．きろく ----
  function drawRec(V) {
    back(); var g = DS.g, L = shown(), per = 10, pages = Math.max(1, Math.ceil(L.length / per)); page = Math.min(page, pages - 1); pane(4, 4, 312, 207); txt(mode ? "マジカルモードの 曲" : "曲", 40, 8, 10, C.sub); txt("いちばん", 212, 8, 10, C.sub, "center"); txt("つながり", 262, 8, 10, C.sub, "center", 40); txt("回", 300, 8, 10, C.sub, "center");
    L.slice(page * per, page * per + per).forEach(function (s, i) { var y = 22 + i * 16.6, r = rec(s), p = r.b / 10; if (i % 2 === 0) { g.fillStyle = C.stripe; g.fillRect(7, y - 1, 306, 16.6); } if (s === cur) { g.fillStyle = C.hit; g.fillRect(7, y - 1, 2.5, 16.6); } if (r.n) { K.rr(g, 13, y + 0.5, 25, 13, 3); g.fillStyle = p >= 88 ? C.hot : p >= 65 ? C.gauge : C.bar; g.fill(); txt(rank(p), 25.5, y + 2, 9, "#181008", "center", 23); } txt(s.name, 43, y + 1, 11, r.n ? C.ink : C.sub, "left", 142); if (r.n) { K.rr(g, 190, y + 11.5, 44, 2.5, 1); g.fillStyle = "#0006"; g.fill(); g.fillStyle = C.hot; g.fillRect(190, y + 11.5, 44 * p / 100, 2.5); } txt(r.n ? p.toFixed(1) + "%" : "―", 212, y + 0, 10, r.n ? C.ink : C.sub, "center"); txt(r.n ? String(r.m) : "", 262, y + 1.5, 10.5, C.ink, "center"); txt(r.n ? String(r.n) : "", 300, y + 1.5, 10.5, C.ink, "center"); DS.hit("song:" + SONGS.indexOf(s), 6, y - 1, 308, 16.6); });
    if (pages > 1) { K.btn("pg-", 90, 190, 40, 18, "◀", false, B.btn); txt(page + 1 + " / " + pages, 160, 193, 11, C.ink, "center"); K.btn("pg+", 190, 190, 40, 18, "▶", false, B.btn); } else txt("正確さ＝GREAT を 2点，GOOD を 1点として 何％ 取れたか", 160, 194, 9, C.sub, "center", 300);
  }
  // ---- 4．おたすけ ----
  function drawHelp(V) {
    back(); var g = DS.g, i; pane(4, 4, 312, 143); txt("ボタンごとの おやすみ", 160, 9, 14, C.ink, "center"); txt("さわった ボタンの 音符は 出てきません．少ない ボタンから れんしゅう！", 160, 29, 9.5, C.sub, "center", 300);
    for (i = 0; i < 5; i++) { var x = 14 + i * 59.5, on = wish[i]; K.rr(g, x, 47, 54, 54, 27); g.fillStyle = on ? "#8a8a92" : C.k[i]; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 3; g.stroke(); txt(BT[i], x + 27, 61, 24, on ? "#c8c8d0" : "#fff", "center", 46); txt(on ? "おやすみ" : "でる", x + 27, 107, 11, on ? C.sub : C.ink, "center", 56); DS.hit("au:" + i, x - 2, 44, 58, 78); }
    txt("おやすみを 使った 曲は，きろくに 入れません", 160, 129, 9.5, C.sub, "center", 300);
    pane(4, 151, 312, 60); [["左手だけ", "l"], ["右手だけ", "r"], ["ぜんぶ 出す", "all"]].forEach(function (q, i) { K.btn("set:" + q[1], 13 + i * 100, 160, 94, 28, q[0], false, B.btn); }); txt("左手＝← ↑ →　右手＝B A．曲の とちゅうでも 変えられます", 160, 194, 9.5, C.sub, "center", 300);
  }
  function rest(i, on) { var V = DS.V; if (!!wish[i] === !!on) return []; wish[i] = on ? 1 : 0; if (!cur || !G || pos >= cur.last) return []; G.help = true; return point(i, on ? end(cur, i) : next(cur, i, V.t0 | V.t1 << 8)); }
  function tap(id) {
    var L = shown(), i, w = []; if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); return; }
    if (id === "prev" || id === "next") { i = L.indexOf(view || cur || L[0]); view = L[(i + (id === "next" ? 1 : L.length - 1)) % L.length]; zoom = -1; } else if (id.indexOf("bar:") === 0) zoom = +id.slice(4); else if (id === "zc") zoom = -1; else if (id === "zp") zoom = Math.max(0, zoom - 1); else if (id === "zn") zoom = Math.max(0, Math.min((view || cur || L[0]).bars - 2, zoom + 1));
    else if (id === "pg-") page = Math.max(0, page - 1); else if (id === "pg+") page++; else if (id.indexOf("song:") === 0) { view = SONGS[+id.slice(5)]; zoom = -1; tab = 1; }
    else if (id.indexOf("au:") === 0) { i = +id.slice(3); if (!wish[i] && wish[0] + wish[1] + wish[2] + wish[3] + wish[4] >= 4) return say("ひとつは のこしてね"); w = rest(i, !wish[i]); DS.buzz(15); if (w.length) DS.writes(w); }
    else if (id.indexOf("set:") === 0) { var k = id.slice(4); for (i = 0; i < 5; i++) w = w.concat(rest(i, k === "l" ? i > 2 : k === "r" ? i < 3 : false)); if (w.length) DS.writes(w); DS.buzz(15); say(k === "all" ? "ぜんぶの 音符が 出ます" : k === "l" ? "左手だけ れんしゅう" : "右手だけ れんしゅう"); }
  }
  DS.dbg = function () { var V = DS.V; return { cur: cur && cur.name, pos: pos, disp: disp, ms: msTo, lead: lead(V), G: G && { g: G.g, start: G.start, done: G.done, help: G.help, maxc: G.maxc, miss: G.miss }, wish: wish, rec: cur && save.s[cur.key], cards: Object.keys(save.card), songs: SONGS.length }; };
  var IDS = "t0 t1 p0 p1 p2 p3 p4 p5 p6 p7 p8 p9 song easy lev v0 v1 c0 c1 c2 c3 c4 c5 r0 r1 r2 r3 r4".split(" "), drawT = 0;
  DS.start({
    assets: {}, font: { rows: [], daku: "none" }, init: function (V) { IDS.forEach(function (k) { if (!(k in V)) V[k] = 0; }); }, update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--; var t = now(), dt = Math.min(300, t - drawT); drawT = t; if (cur) { if (pos >= cur.n) disp = Math.min(disp + dt / msTo, cur.n + 12); else { disp += dt / msTo; var tgt = pos + (t - posT) / msTo, e = tgt - disp; if (Math.abs(e) > 8) disp = tgt; else disp += e * 0.18; } }
      [drawAhead, drawSheet, drawRec, drawHelp][tab](V); if (tab && msgT > 0) { var w = Math.min(300, K.fitw(msg, 11.5) + 24); var my = tab === 3 ? 22 : 40; pane(160 - w / 2, my, w, 24, C.head); txt(msg, 160, my + 6, 11.5, C.headInk, "center", 290); } K.tabs(TABS, tab, B.tabs);
    }, tap: tap
  });
})();
