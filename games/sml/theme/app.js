/* スーパーマリオランド：コースの全体図・アイテムの棚・ワールドえらび．
 * コースの並びと絵は build.py が ROM から作る（assets/data.js）．いま画面に見えている分は，ゲームの画面の並び（VRAM）を写すので，こわしたブロックや取ったコインも消える */
(function () {
  "use strict";
  var P = window.SML || { lv: [], art: [] }, OK = P.lv.length > 0, TABS = ["コース", "アイテムだな", "ワールド"], MAX = 6;
  var LAND = ["ビラブト おうこく", "ミューダ おうこく", "イーストン おうこく", "チャイ おうこく"];
  // 世界ごとの色（下画面だけ）：砂の国，海の国，巨石の国，竹の国
  var TONE = [[0xFFDCF6FF, 0xFF70C8F0, 0xFF3078B8, 0xFF102040], [0xFFFFF8E0, 0xFFF0C878, 0xFFB87828, 0xFF482010], [0xFFE8F8F0, 0xFFA8C8B0, 0xFF688070, 0xFF282820], [0xFFE8F4FF, 0xFF90C0FF, 0xFF3848C8, 0xFF181040]], GREY = [0xFFFFFFFF, 0xFFB0B0B0, 0xFF606060, 0xFF101010];
  var SKY = [["#fff0c8", "#f8c878"], ["#c8f0ff", "#60b8e8"], ["#e0f0e0", "#90b8a0"], ["#ffe8d8", "#f09880"]], SKIN = [["#e09030", "#9c5410"], ["#2888d0", "#104c90"], ["#588468", "#2c4c3c"], ["#d84838", "#8c1c20"]];
  var tab = +(DS.q.get("tab") || 0), near = DS.q.get("near") === "1", msg = "", msgT = 0, age = 0, pick = -1, kept = 0, last = null, seen = null, key = "", who = null, wb = false, cam = null, fly = [];
  var ITEM = { m: ["キノコ", 0x83], f: ["フラワー", 0x93], h: ["ハート", 0x84], s: ["スター", 0x86] };
  var save = Object.assign({ shelf: ["m"], far: 0, best: 0, mono: false, miss: 0, clear: {} }, DS.load(P.key || "sml_ds", {}));
  function persist() { DS.save(P.key || "sml_ds", save); }
  function say(s, t) { msg = s; msgT = t || 50; }
  function bcd(v) { return (v >> 4) * 10 + (v & 15); }
  function live(V) { return OK && V.lv < 12 && V.lives > 0 && V.st !== 0x0E && V.st !== 0x0F && V.st < 0x10; }
  function play(V) { return live(V) && (V.st === 0 || V.st === 0x0D); }
  function title(V) { return V.st === 0x0F; }
  function score(V) { return bcd(V.sc2) * 10000 + bcd(V.sc1) * 100 + bcd(V.sc0); }
  function name(l) { return (l / 3 | 0) + 1 + "-" + (l % 3 + 1); }
  // 画面の左端の列：次に読む列から，画面の並びの中での離れ具合を引く（列は少し先まで読まれている）
  function left(V) { return V.scr * 20 + V.col - ((V.vx & 31) - (V.scx >> 3) + 32) % 32; }

  // ---- 絵 ----
  function b64(s) { var q = atob(s), a = new Uint8Array(q.length); for (var i = 0; i < q.length; i++) a[i] = q.charCodeAt(i); return a; }
  function art(w) { var a = P.art[w]; return typeof a === "string" ? (P.art[w] = b64(a)) : a; }
  function blocks(l) { var e = P.lv[l]; return e.u || (e.u = b64(e.b)); }
  function tone(w) { return save.mono ? GREY : TONE[w]; }
  // 色つきの改造版（games/smldx）：絵ごとの色の組と，コースごとの色
  function paint(l) { var c = P.col && P.col[l]; if (!c) return null; if (!c.at) { c.at = b64(c.a); c.rgb = VR.rgb(b64(c.p)); c.grey = c.rgb.map(function (v) { var y = ((v & 255) * 0.3 + (v >> 8 & 255) * 0.59 + (v >> 16 & 255) * 0.11) | 0; return (0xFF000000 | y * 0x10101) >>> 0; }); } return { a: seen && seen.rp && l === DS.V.lv ? seen.ra : c.at, p: save.mono ? c.grey : seen && seen.rp && l === DS.V.lv ? seen.rp : c.rgb }; }
  function tiles(p, w, get, c0, c1, x0, l) { var q = paint(l); if (q) { var A = art(w); for (var i = c0; i < c1; i++) for (var j = 0; j < 16; j++) { var n = get(i, j), at = q.a[n]; VR.gb(p, A, ((n < 128 ? n + 256 : n) + (at & 8 ? 384 : 0)) * 16, q.p.subarray((at & 7) * 4, (at & 7) * 4 + 4), (i - x0) * 8, j * 8, at & 32, at & 64); } return; }
    var a = art(w), pal = VR.shade(0xE4, tone(w)); for (var c = c0; c < c1; c++) for (var y = 0; y < 16; y++) { var t = get(c, y); VR.gb(p, a, (t < 128 ? t + 256 : t) * 16, pal, (c - x0) * 8, y * 8); } }
  var pics = {};
  function whole(l) { var k = l + ":" + save.mono + (seen && seen.rp && l === DS.V.lv ? seen.rp[4] + "/" + seen.rp[9] + "/" + seen.rp[13] : ""); if (pics[k]) return pics[k]; var n = P.lv[l].n * 20, u = blocks(l), p = VR.pic(n * 8, 128); tiles(p, l / 3 | 0, function (c, y) { return u[c * 16 + y]; }, 0, n, 0, l); return (pics[k] = p.done()); }
  // いま遊んでいるコースの図：見えた所は，その時のままに描き直す
  function now(V) { var k = V.lv + ":" + save.mono; if (!seen) return whole(V.lv); if (seen.c && seen.k === k && !seen.dirty.length) return seen.c; if (!seen.c || seen.k !== k) { seen.c = DK.mk(P.lv[V.lv].n * 160, 128); seen.c.getContext("2d").drawImage(whole(V.lv), 0, 0); seen.k = k; seen.dirty = Object.keys(seen.m).map(Number); } var g = seen.c.getContext("2d"); seen.dirty.forEach(function (c) { var p = VR.pic(8, 128); tiles(p, V.lv / 3 | 0, function (q, y) { return seen.m[c][y]; }, c, c + 1, c, V.lv); g.drawImage(p.done(), c * 8, 0); }); seen.dirty = []; return seen.c; }
  function icon(t, x, y, s, w) { var k = "ic" + t + (w || 0), c = pics[k]; if (!c) { var p = VR.pic(8, 8); VR.gb(p, art(0), t * 16, [0, { 131: 0xFF5890F8, 132: 0xFFA878F8, 134: 0xFF30C8F8, 147: 0xFF50B0F8 }[t] || 0xFFC0C0C0, 0xFF3860C0, 0xFF201838], 0, 0, false, false, true); c = pics[k] = p.done(); } var g = DS.g; g.save(); g.imageSmoothingEnabled = false; g.drawImage(c, x - 4 * s, y - 4 * s, 8 * s, 8 * s); g.restore(); }

  // いま見えている 20 列を写す．人物も重ねる
  function look(V) {
    if (wb) return; wb = true; var lv = V.lv, L = left(V), sc = V.scx;
    VR.many([[VR.VRAM + 0x1800, 0x400], [0xFE00, 160], [VR.VRAM, 0x1000], [0xFF48, 2], [0xFFE5, 2], [0xFFE9, 1], [0xFFA4, 1]].concat(P.col ? [[VR.VRAM + 0x2000, 0x1000], [VR.PAL, 128], [VR.VRAM + 0x3800, 0x400]] : []), function (a) {
      wb = false; if (!a || !play(DS.V) || DS.V.lv !== lv || !seen) return; var scx = a[6][0], n = P.lv[lv].n * 20, l0 = a[4][0] * 20 + a[4][1] - ((a[5][0] & 31) - (scx >> 3) + 32) % 32, u = blocks(lv); if (l0 < 0 || l0 + 21 > n) return; if (Math.abs(((scx - DS.V.scx + 128) & 255) - 128) > 60) return;
      var c, y, col, same = 0; for (c = 0; c < 20; c++) for (y = 0; y < 16; y++) if (a[0][(y + 2) * 32 + ((scx >> 3) + c & 31)] === u[(l0 + c) * 16 + y]) same++; if (same < 190) return;      // 場面の切り替えの途中は写さない
      for (c = 0; c < 20; c++) { col = []; for (y = 0; y < 16; y++) { var t = a[0][(y + 2) * 32 + ((scx >> 3) + c & 31)]; col.push(t); } if (!seen.m[l0 + c] || seen.m[l0 + c].join() !== col.join()) { if (!seen.m[l0 + c] && col.every(function (t, i) { return t === u[(l0 + c) * 16 + i]; })) continue; seen.m[l0 + c] = col; seen.dirty.push(l0 + c); } }
      if (P.col) { var i, rp = l0 >= 16 && l0 < 56 ? VR.rgb(a[8]).subarray(0, 32) : null; if (String(rp) !== String(seen.rp || null)) { seen.rp = rp; seen.c = null; seen.ra = P.col[lv].at.slice(); if (rp) for (i = 64; i < 640; i++) if ((i & 31) < 20) seen.ra[a[0][i]] = a[9][i]; pics = {}; } }      // 土管の中は，その時の色で
      var p = VR.pic(160, 128), cp = P.col && VR.rgb(a[8]), o = a[1], pal = [VR.shade(a[3][0], tone(lv / 3 | 0)), VR.shade(a[3][1], tone(lv / 3 | 0))]; for (var i = 39; i >= 0; i--) { var yy = o[i * 4] - 16, x = o[i * 4 + 1] - 8, f = o[i * 4 + 3]; if (yy < 16 || yy >= 144 || x <= -8 || x >= 160) continue; VR.gb(p, P.col && f & 8 ? a[7] : a[2], o[i * 4 + 2] * 16, P.col ? cp.subarray(32 + (f & 7) * 4, 36 + (f & 7) * 4) : pal[f >> 4 & 1], x, yy - 16, f & 32, f & 64, true); }
      who = { c: p.done(), x: l0 * 8 + (scx & 7) };
    });
  }

  function update(V, first) {
    age++; if (!OK) return; var on = live(V), k = V.lv + ":" + V.lives; if (on && k !== key) { key = k; seen = { m: {}, dirty: [], c: null }; who = null; cam = null; }
    if (play(V) && age % 2 === 0) look(V); if (!on) who = null;
    if (title(V)) { if (pick >= 0) { if (V.lv !== pick || V.wins !== 2) DS.writes([[0xFFB4, ((pick / 3 | 0) + 1) << 4 | pick % 3 + 1], [0xFFE4, pick], [0xFF9A, 2]]); } else if (V.wins < 2) kept = V.wins; }
    else if (pick >= 0 && V.st !== 0x0E) { if (V.wins !== kept) DS.write(0xFF9A, kept); if (V.wins === kept) { say(name(pick) + " から スタート！"); pick = -1; } }
    if (on && V.lv > save.far && pick < 0) { save.far = V.lv; persist(); }
    if (on) { var s = score(V); if (s > save.best) { save.best = s; if (age % 40 === 0) persist(); } if (last && !first && last.st !== 1 && V.st === 1) { save.miss++; persist(); } }
    last = { st: V.st };
  }

  // ---- 部品 ----
  function backdrop(w) {
    DK.put("bg" + w, 0, 0, 320, 240, function (g, W, H) {
      g.fillStyle = DK.grad(g, 0, 0, 0, 214, SKY[w]); g.fillRect(0, 0, W, H); var R = DK.rnd(w + 5), i, x; g.fillStyle = "rgba(255,255,255,.35)"; for (i = 0; i < 5; i++) { x = R() * 300; var y = 28 + R() * 50; [[0, 0, 12], [12, -5, 14], [26, 0, 11]].forEach(function (c) { g.beginPath(); g.arc(x + c[0], y + c[1], c[2] * 0.8, 0, 6.3); g.fill(); }); }
      g.fillStyle = "rgba(0,0,0,.10)"; if (w === 0) [[40, 90], [150, 130], [270, 80]].forEach(function (p) { g.beginPath(); g.moveTo(p[0], 214 - p[1]); g.lineTo(p[0] + p[1], 214); g.lineTo(p[0] - p[1], 214); g.fill(); }); else if (w === 1) for (i = 0; i < 5; i++) { g.beginPath(); for (x = 0; x <= 320; x += 10) g.lineTo(x, 130 + i * 18 + Math.sin(x / 14 + i) * 4); g.lineTo(320, 214); g.lineTo(0, 214); g.fill(); } else if (w === 2) [30, 110, 200, 285].forEach(function (p, j) { DK.rr(g, p - 18, 120 + j % 2 * 20, 36, 110, 12); g.fill(); g.fillRect(p - 24, 140 + j % 2 * 20, 48, 8); }); else [20, 60, 250, 290].forEach(function (p) { for (i = 0; i < 9; i++) { DK.rr(g, p, 24 + i * 22, 10, 20, 3); g.fill(); } });
    });
  }
  function head(V) {
    var g = DS.g, w = live(V) ? V.lv / 3 | 0 : 0; DK.card(4, 3, 312, 21, { c: SKIN[w][0], c2: SKIN[w][1], line: "#fff", r: 6, key: "h" }); if (!live(V)) { DK.fitx("スーパーマリオランド", 14, 7, 13, "#fff", "left", 200, true); DK.fitx("さいこう " + save.best, 308, 8, 11, "#fff", "right", 90, true); return; }
    DK.fitx(name(V.lv) + "　" + LAND[w], 12, 7.5, 12, "#fff", "left", 128, true); icon(0x84, 158, 13.5, 1.4); DK.fitx("×" + bcd(V.lives), 166, 8, 11.5, "#fff", "left", 24, true); DK.fitx("コイン " + bcd(V.coin), 196, 8, 11, "#fff", "left", 44, true); DK.fitx(score(V) + " 点", 308, 8, 11.5, "#fff", "right", 62, true);
  }
  function btn(id, x, y, w, h, s, on, k) { DK.btn(id, x, y, w, h, s, on, { c: SKIN[k][0], c2: SKIN[k][1], on: "#fff8d0", on2: "#f8d060", ink: "#fff", inkOn: "#402010", line: "#fff8", z: 9.5 }); }
  function me(x, y, r) { var g = DS.g, q = r + DK.pulse(14) * 2; g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.arc(x, y, q, 0, 6.3); g.stroke(); g.strokeStyle = "#e81830"; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, q, 0, 6.3); g.stroke(); }
  // ブロックの中身と，入れる土管の印
  function marks(V, l, put, s) {
    var g = DS.g, u = blocks(l), e = P.lv[l]; e.i.forEach(function (q) { for (var y = 0; y < 16; y++) { var t = u[q[0] * 16 + y]; if (t !== 0x81 && t !== 0x80 && t !== 0x5F) continue; if (l === V.lv && seen && seen.m[q[0]] && seen.m[q[0]][y] !== t) return; var a = put(q[0] * 8 + 4, y * 8 - 5); if (!a) return; bubble(q[1], a[0], a[1] - 4, Math.max(1, s * 1.15)); return; } });
    e.p.forEach(function (q) { var y, a; for (y = 0; y < 16; y++) if (u[q[0] * 16 + y] === 0x70) { a = put(q[0] * 8 + 8, y * 8 - 6); if (a) { var b = Math.sin(DS.tick / 5) * 1.5; g.fillStyle = "#fff"; g.strokeStyle = "#204820"; g.lineWidth = 1; g.beginPath(); g.moveTo(a[0] - 5, a[1] - 6 + b); g.lineTo(a[0] + 5, a[1] - 6 + b); g.lineTo(a[0], a[1] + 1 + b); g.closePath(); g.fillStyle = "#40d860"; g.fill(); g.stroke(); } return; } });
  }
  function bubble(k, x, y, s) { var g = DS.g, t = { 0x28: 0x83, 0x2A: 0x84, 0x2C: 0x86 }[k]; if (!t && k !== 0xC0 && k !== 0xF0) return; g.fillStyle = "rgba(255,255,255,.92)"; g.strokeStyle = k === 0x2A ? "#e84080" : k === 0x2C ? "#e0a010" : "#705040"; g.lineWidth = 0.9; g.beginPath(); g.arc(x, y, 5.6 * s, 0, 6.3); g.fill(); g.stroke(); if (t) icon(t, x, y, s); else if (k === 0xC0) { g.fillStyle = "#f0b820"; g.beginPath(); g.ellipse(x, y, 2.6 * s, 3.6 * s, 0, 0, 6.3); g.fill(); g.strokeStyle = "#805010"; g.stroke(); } else { g.fillStyle = "#3868c0"; [[-1], [1]].forEach(function (d) { g.beginPath(); g.moveTo(x - 2.6 * s, y + d[0] * 0.6 * s); g.lineTo(x + 2.6 * s, y + d[0] * 0.6 * s); g.lineTo(x, y + d[0] * 3.8 * s); g.fill(); }); } }

  // ---- 1．コース ----
  function drawMap(V) {
    var w = live(V) ? V.lv / 3 | 0 : 0, g = DS.g, X = 6, Y = 44, W = 308, H = 148, i; backdrop(w); head(V); btn("near:0", 6, 27, 52, 14, "ぜんたい", !near, w); btn("near:1", 61, 27, 52, 14, "ちかく", near, w); btn("mono", 262, 27, 52, 14, save.mono ? "しろくろ" : "カラー", false, w);
    if (!live(V)) { DK.card(X, Y, W, 166, { c: "#fffaf0", c2: "#ffe8c0", line: "#c07020", r: 8, key: "w" }); DK.fitx(!OK ? "絵と 表を 用意しています…" : V.st === 0x0F ? "START を おすと コースの 全体図が 出ます" : "・・・", 160, 108, 13.5, "#502810", "center", 280, true); if (OK && V.st === 0x0F) DK.fitx("「ワールド」で はじめる所を えらべます", 160, 134, 11, "#a05018", "center", 280); return; }
    var l = V.lv, L = left(V), room = L >= 16 && L < 56, mx = L * 8 + (V.scx & 7) + V.x - 8, my = V.y - 26, pic = now(V), n = P.lv[l].n;
    if (room) {      // 土管の中の部屋
      var r = Math.max(1, Math.min(2, Math.round(L / 20))), s0 = Math.min(1.12, H / 128); var x0 = 160 - 80 * s0; DS.rect(x0 - 2, Y - 2, 160 * s0 + 4, 128 * s0 + 4, "#302018"); g.imageSmoothingEnabled = false; g.drawImage(pic, r * 160, 0, 160, 128, x0, Y, 160 * s0, 128 * s0); if (who) { g.save(); g.beginPath(); g.rect(x0, Y, 160 * s0, 128 * s0); g.clip(); g.drawImage(who.c, x0 + (who.x - r * 160) * s0, Y, 160 * s0, 128 * s0); g.restore(); } foot(V, w, "土管の中の 部屋．出口も 土管"); return;
    }
    if (near) {
      var vw = W, ox = Math.max(480, Math.min(n * 160 - vw, mx - vw * 0.4)); cam = cam === null || Math.abs(cam - ox) > 300 ? ox : cam + (ox - cam) * 0.4; ox = cam; var y1 = Y + 10; DS.rect(X - 2, y1 - 2, W + 4, 132, "#302018"); g.save(); g.beginPath(); g.rect(X, y1, W, 128); g.clip(); g.imageSmoothingEnabled = false; g.drawImage(pic, X - ox, y1); if (who) g.drawImage(who.c, X + who.x - ox, y1); g.strokeStyle = "rgba(232,24,48,.7)"; g.lineWidth = 1.2; g.setLineDash([5, 4]); g.strokeRect(X + L * 8 + (V.scx & 7) - ox, y1 + 1, 160, 126); g.setLineDash([]); flags(l, function (x) { return [X + x - ox, y1]; }, 128, 1); marks(V, l, function (x, y) { return x > ox - 10 && x < ox + vw + 10 ? [X + x - ox, y1 + y] : null; }, 1); g.restore();
    } else {
      var cols = (n - 3) * 160, best = null; for (i = 1; i <= 5; i++) { var per = Math.ceil((n - 3) / i) * 160, sc = Math.min(W / per, (H - 4 * (i - 1)) / i / 128); if (!best || sc > best.s) best = { r: i, per: per, s: sc }; } var s = best.s, rh = 128 * s, gap = Math.min(8, best.r > 1 ? (H - best.r * rh) / (best.r - 1) : 0), yy = Y + (H - best.r * rh - gap * (best.r - 1)) / 2, xx = X + (W - best.per * s) / 2;
      var put = function (x, y) { x -= 480; var k = x / best.per | 0; return x < 0 ? null : [xx + (x - k * best.per) * s, yy + k * (rh + gap) + y * s]; };
      for (i = 0; i < best.r; i++) { var x2 = 480 + i * best.per, w2 = Math.min(best.per, n * 160 - x2), yk = yy + i * (rh + gap); DS.rect(xx - 1.5, yk - 1.5, w2 * s + 3, rh + 3, "#302018"); g.imageSmoothingEnabled = true; g.drawImage(pic, x2, 0, w2, 128, xx, yk, w2 * s, rh); if (who) { g.save(); g.beginPath(); g.rect(xx, yk, w2 * s, rh); g.clip(); g.drawImage(who.c, xx + (who.x - x2) * s, yk, 160 * s, rh); g.restore(); } }
      flags(l, function (x) { return put(x, 0); }, rh, 0.8); marks(V, l, put, Math.max(0.75, s * 1.3)); var p = put(mx, my); if (p) me(p[0], p[1], 5);
    }
    DS.hit("near", X, Y, W, H); var li = P.lv[l].i, c = function (k) { return li.filter(function (q) { return q[1] === k; }).length; }; foot(V, w, null, [[0x28, c(0x28)], [0x2C, c(0x2C)], [0x2A, c(0x2A)], [0xC0, c(0xC0)], [0xF0, c(0xF0)]]);
  }
  function flags(l, put, h, s) { var n = P.lv[l].n, g = DS.g; [7, 11, 15, 19, 23].forEach(function (k) { if (k >= n - 1) return; var a = put(k * 160 + 1); if (!a) return; g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 1; g.setLineDash([2, 2]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(a[0], a[1] + h); g.stroke(); g.setLineDash([]); g.fillStyle = "#28a048"; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(a[0] + 9 * s, a[1] + 3.5 * s); g.lineTo(a[0], a[1] + 7 * s); g.fill(); }); }
  function foot(V, w, s, l) { var g = DS.g, x = 12; DK.rr(g, 6, 195, 308, 16, 5); g.fillStyle = "rgba(255,255,255,.9)"; g.fill(); if (msgT > 0 || s) { DK.fitx(msgT > 0 ? msg : s, 160, 197.5, 10.5, "#602010", "center", 290, true); return; } l.forEach(function (q) { if (!q[1]) return; bubble(q[0], x + 6, 203, 1.05); DK.fitx("×" + q[1], x + 14, 198, 10, "#402010", "left", 22, true); x += 38; }); g.fillStyle = "#28a048"; g.beginPath(); g.moveTo(x + 2, 198); g.lineTo(x + 11, 201.5); g.lineTo(x + 2, 205); g.fill(); g.fillRect(x + 1, 198, 1.2, 10); DK.fitx("ミスしても ここから", x + 14, 198, 9, "#402010", "left", 300 - x - 14, true); }

  // ---- 2．アイテムだな ----
  function form(V) { return V.pow === 2 ? V.ball ? "f" : "m" : V.pow ? "?" : ""; }
  function mario(V, x, y, s) { var g = DS.g, k = form(V), big = k === "m" || k === "f", c = DK.tex("mario" + big, 16, 16, function (q) { var p = VR.pic(16, 16), b = big ? 0x20 : 0, pal = [0, 0xFFA8D0F8, 0xFFC07030, 0xFF2828C8]; [b, b + 1, b + 16, b + 17].forEach(function (t, i) { VR.gb(p, art(0), t * 16, pal, (i & 1) * 8, (i >> 1) * 8, false, false, true); }); q.imageSmoothingEnabled = false; q.drawImage(p.done(), 0, 0); }); g.imageSmoothingEnabled = false; g.drawImage(c, x - 8 * s, y - 16 * s, 16 * s, 16 * s); }
  function can(V, k) {      // しまえるか・だせるか（だめなら理由）
    if (!live(V)) return "ゲームの とちゅうで"; if (V.st === 0x0D) return "のりものの 間は できません"; if (V.st !== 0 || V.grow || V.pow === 1 || V.pow > 2) return "いまは できません"; if (k[0] === "+") { if (save.shelf.length >= MAX) return "たなが いっぱい"; return k === "+f" ? form(V) === "f" ? "" : "フラワーを 持っていません" : k === "+m" ? form(V) === "m" ? "" : form(V) === "f" ? "さきに フラワーを しまってね" : "大きく なっていません" : bcd(V.lives) >= 2 ? "" : "マリオの 数が たりません"; }
    return k === "m" ? form(V) ? "もう 大きいよ" : "" : k === "f" ? form(V) === "f" ? "もう 持っているよ" : form(V) ? "" : "大きく なってから" : k === "h" ? bcd(V.lives) >= 99 ? "もう いっぱい" : "" : V.star ? "もう ひかっているよ" : "";
  }
  function drawShelf(V) {
    var w = live(V) ? V.lv / 3 | 0 : 0, g = DS.g, i; backdrop(w); head(V); DK.card(8, 30, 200, 134, { c: "#8a5828", c2: "#5c3410", line: "#e8c080", r: 8, key: "sh" }); for (i = 0; i < 2; i++) { DS.rect(14, 88 + i * 62, 188, 7, "#c89050"); DS.rect(14, 93 + i * 62, 188, 2, "#3c2008"); }
    for (i = 0; i < MAX; i++) { var x = 45 + i % 3 * 63, y = 62 + (i / 3 | 0) * 62, k = save.shelf[i], ok = k && !can(V, k); DK.well(x - 24, y - 24, 48, 48, "rgba(255,240,200,.16)", 6); if (!k) continue; if (ok) { g.fillStyle = DK.rad(g, x, y, 2, 28, ["rgba(255,240,150," + (0.5 + 0.3 * DK.pulse(24)) + ")", "rgba(255,240,150,0)"]); g.beginPath(); g.arc(x, y, 28, 0, 6.3); g.fill(); } g.globalAlpha = ok || !live(V) ? 1 : 0.55; icon(ITEM[k][1], x, y - 3 + (ok ? Math.sin(DS.tick / 7 + i) * 1.5 : 0), 3.6); g.globalAlpha = 1; DK.fitx(ITEM[k][0], x, y + 14, 9, "#fff4d8", "center", 46, true); DS.hit("use:" + i, x - 26, y - 26, 52, 56); }
    DK.card(214, 30, 98, 62, { c: "#fffaf0", c2: "#ffe8c0", line: "#c07020", r: 8, key: "me" }); if (live(V)) { mario(V, 238, 84, 2.6); DK.fitx({ "": "ちいさい", m: "おおきい", f: "スーパー", "?": "…" }[form(V)], 286, 42, 11, "#502810", "center", 44, true); DK.fitx(form(V) === "f" ? "ボール" : "マリオ", 286, 56, 11, "#502810", "center", 44, true); if (V.star) DK.fitx("むてき！", 286, 72, 10, "#e07010", "center", 44, true); } else DK.fitx("ゲーム中に つかえます", 263, 56, 9.5, "#805030", "center", 88);
    DK.fitx("しまう", 263, 96, 11, "#402010", "center", 80, true); ["f", "m", "h"].forEach(function (k, j) { var y = 109 + j * 19, ok = !can(V, "+" + k); DK.card(214, y, 98, 17, { c: ok ? "#fff0b0" : "#c8bca8", c2: ok ? "#f8c850" : "#a89c88", line: "#fff", r: 6, key: "k" + ok }); icon(ITEM[k][1], 226, y + 8.5, 1.5); DK.fitx(k === "h" ? "マリオ 1人ぶん" : ITEM[k][0], 238, y + 3.5, 10, ok ? "#502000" : "#605848", "left", 70, true); DS.hit("keep:" + k, 214, y, 98, 18); });
    DK.rr(g, 8, 170, 304, 40, 6); g.fillStyle = "rgba(255,255,255,.88)"; g.fill(); if (msgT > 0) DK.fitx(msg, 160, 183, 14, "#c02810", "center", 290, true); else { DK.fitx("たなの アイテムを さわると，その場で 使えます", 160, 176, 11, "#502810", "center", 292, true); DK.fitx("電源を 切っても のこるので，つぎに 遊ぶ時にも 使えます", 160, 193, 9.5, "#906040", "center", 292); }
    fly = fly.filter(function (f) { f.k++; var t = f.k / 12; icon(f.t, f.x + (f.u - f.x) * t, f.y + (f.v - f.y) * t - Math.sin(t * 3.14) * 24, 3); return f.k < 12; });
  }
  function use(V, i) {
    var k = save.shelf[i], no = can(V, k); if (no) { say(no); return; } save.shelf.splice(i, 1); persist(); DS.buzz(20); fly.push({ t: ITEM[k][1], x: 45 + i % 3 * 63, y: 60 + (i / 3 | 0) * 62, u: 238, v: 66, k: 0 });
    DS.writes(k === "m" ? [[0xFFA6, 0x50], [0xFF99, 1], [0xDFE0, 4]] : k === "f" ? [[0xDFE0, 4], [0xFFB5, 2]] : k === "h" ? [[0xC0A3, 1], [0xDFE0, 8]] : [[0xDFE8, 0x0C], [0xC0D3, 0xF8]]); say({ m: "おおきくなった！", f: "スーパーボールが うてる！", h: "マリオが 1人 ふえた！", s: "むてきだ！ はしれ！" }[k]);
  }
  function keep(V, k) { var no = can(V, "+" + k); if (no) { say(no); return; } save.shelf.push(k); persist(); DS.buzz(20); var i = save.shelf.length - 1; fly.push({ t: ITEM[k][1], x: 238, y: 66, u: 45 + i % 3 * 63, v: 60 + (i / 3 | 0) * 62, k: 0 }); DS.writes(k === "f" ? [[0xFFB5, 0]] : k === "m" ? [[0xFFA6, 0x50], [0xFF99, 3]] : [[0xC0A3, 0xFF]]); say(ITEM[k][0] + "を たなに しまった"); }

  // ---- 3．ワールド ----
  function drawWorld(V) {
    var g = DS.g, t = title(V), i; backdrop(live(V) ? V.lv / 3 | 0 : 0); head(V); DK.fitx(t ? pick >= 0 ? "START を おすと " + name(pick) + " から！" : "行ったことの ある コースから はじめられます" : "コースは タイトル画面で えらべます", 160, 28, 11.5, "#402010", "center", 306, true);
    for (i = 0; i < 12; i++) { var c = i % 3, r = i / 3 | 0, x = 36 + c * 93, y = 44 + r * 38, ok = OK && i <= save.far, on = t ? pick === i : live(V) && V.lv === i; if (!c) { DK.card(4, y, 29, 35, { c: SKIN[r][0], c2: SKIN[r][1], line: "#fff", r: 6, key: "w" + r }); DK.fitx(String(r + 1), 18.5, y + 8, 18, "#fff", "center", 24, true); }
      DS.rect(x - 1, y - 1, 90, 37, on ? "#e81830" : "#fff"); g.save(); g.beginPath(); g.rect(x, y, 88, 35); g.clip(); if (ok) { var p = whole(i), n = P.lv[i].n, s = 35 / 128, off = (Math.sin(DS.tick / 60 + i) * 0.5 + 0.5) * Math.max(0, (n - 3) * 160 - 88 / s); g.imageSmoothingEnabled = true; g.drawImage(p, 480 + off, 0, 88 / s, 128, x, y, 88, 35); } else { g.fillStyle = "#98a0a8"; g.fillRect(x, y, 88, 35); DK.fitx("？", x + 44, y + 8, 18, "#d8dce0", "center", 30, true); } g.restore(); DK.tag(name(i), x + 2, y + 2, { z: 8.5, w: 22, bg: ok ? on ? "#e81830" : "#302018" : "#707880" }); if (on) DK.star(x + 80, y + 8, 6, "#ffd020", DS.tick / 20); if (ok) DS.hit("go:" + i, x, y, 90, 37); }
    DK.rr(g, 6, 197, 308, 15, 5); g.fillStyle = "rgba(255,255,255,.88)"; g.fill(); DK.fitx("さいこう " + save.best + " 点　　ミス " + save.miss + " 回　　いちばん 先 " + name(save.far), 160, 199, 10, "#502810", "center", 296, true);
  }

  DS.dbg = function () { return { far: save.far, shelf: save.shelf, pick: pick, L: OK ? left(DS.V) : 0, who: !!who, st: DS.V.st, wins: DS.V.wins, seen: seen ? Object.keys(seen.m).length : 0 }; };
  DS.start({
    assets: {}, font: { rows: [], daku: "none" }, init: function (V) { ["st", "lv", "world", "scr", "col", "vx", "scx", "x", "y", "pow", "ball", "grow", "star", "lives", "coin", "sc0", "sc1", "sc2", "wins"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); }, update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; [drawMap, drawShelf, drawWorld][tab](V); var w = live(V) ? V.lv / 3 | 0 : 0; DK.tabs(TABS, tab, { bg: SKIN[w][1], on: "#fffaf0", on2: SKY[w][0], off: SKIN[w][0], off2: SKIN[w][1], inkOn: "#402010", inkOff: "#fff", line: "#fff", z: 12.5 }); },
    tap: function (id) {
      var V = DS.V; if (!id) return; var k = id.split(":"); if (k[0] === "tab") tab = +k[1]; else if (id === "near") { near = !near; cam = null; } else if (k[0] === "near") { near = k[1] === "1"; cam = null; } else if (id === "mono") { save.mono = !save.mono; persist(); if (seen) seen.c = null; }
      else if (k[0] === "use") use(V, +k[1]); else if (k[0] === "keep") keep(V, k[1]); else if (k[0] === "go") { if (!title(V)) return; var i = +k[1]; pick = pick === i ? -1 : i; DS.buzz(15); if (pick < 0) DS.writes([[0xFF9A, kept], [0xFFB4, 0x11], [0xFFE4, 0]]); }
    }
  });
})();
