/* スーパーマリオランド2 6つの金貨：コースの全体図・アイテムのリュック・コースのアルバム．
 * ゲームは，コース全体（256×48 マス．1 マス 16×16）を $B000〜$DFFF に広げている．下画面はそれと VRAM の絵から，その場で全体図を組み立てる．
 * マスの絵の組み合わせ表だけは ROM から（assets/data.js） */
(function () {
  "use strict";
  var TBL = window.SML2 ? b64(window.SML2) : null, XC = window.SML2X ? { a: b64(window.SML2X.a), p: b64(window.SML2X.p) } : null,      // XC：色つきの改造版（games/sml2dx）だけ
    KEY = XC ? "sml2dx_ds" : "sml2_ds", TABS = ["コース", "リュック", "アルバム"], MAX = 8, CART = 0x4000000 - 0xA000;
  // 面の番号 → 組み合わせ表の番号（32 面すべてで，画面の並びと照合した）
  var SET = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 14, 17, 17, 18, 19, 19, 21, 22, 0, 0, 1, 17, 1, 5, 23];
  // 0 はじまり 1 ツリー 2 パンプキン 3 マリオ 4 タートル 5 スペース 6 マクロ 7 そら 8 城 9 そのほか
  var ZONE = [0, 1, 1, 1, 1, 7, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 6, 6, 6, 6, 8, 9, 9, 1, 5, 1, 7, 9];
  var ZN = ["はじまりの コース", "ツリーゾーン", "パンプキンゾーン", "マリオゾーン", "タートルゾーン", "スペースゾーン", "マクロゾーン", "そらの コース", "さいごの おしろ", "とくべつな コース"];
  var TONE = [["#fffbe0", "#b8dc78", "#508838", "#182810"], ["#f8fbe0", "#b0d088", "#7c6030", "#241c10"], ["#fff0d0", "#f0a848", "#904060", "#201030"], ["#fff4e8", "#f0b0a0", "#b83830", "#301018"], ["#e8fcff", "#80c8e8", "#3070a8", "#102040"], ["#f0f0ff", "#b0b0e0", "#5858a8", "#101030"], ["#fff8e8", "#d8b888", "#806848", "#281c18"], ["#f4fcff", "#a8d8f0", "#5888b0", "#182838"], ["#f0ecf4", "#b0a0b8", "#685078", "#181020"], ["#fffbe8", "#d8d088", "#788040", "#202410"]], GREY = ["#ffffff", "#b0b0b0", "#606060", "#101010"];
  var SKIN = [["#58a040", "#2c6020"], ["#8a6a38", "#4c3818"], ["#d87028", "#6c2c50"], ["#d83830", "#80181c"], ["#2888c0", "#144870"], ["#4848a8", "#1c1c50"], ["#a07840", "#5c4020"], ["#4090c8", "#205078"], ["#685078", "#302040"], ["#78803c", "#40461c"]];
  var ITEM = { m: ["キノコ", 1], f: ["ファイアフラワー", 2], c: ["ニンジン", 3], s: ["スター", 4], h: ["ハート", 5] };
  // 自分で描いた 8×8 の絵（. 透明 k ふち ほかは色）
  var ART = { m: ["..kkkk..", ".krrwrk.", "krwwrrrk", "krwwrrwk", "krrrrwwk", ".kyyyyk.", ".kykykk.", "..kkkk.."], f: ["..kkkk..", ".koyyok.", "koykykok", ".koyyok.", "..kkkk..", "kk.gg.kk", "kggggggk", ".kkkkkk."], c: ["...kk.k.", "..kggkgk", "...kggk.", "..kook..", ".koook..", ".kook...", "kook....", "kkk....."], s: ["...kk...", "..kyyk..", "kkkyykkk", "kyykkyyk", ".kykkyk.", ".kyyyyk.", "kyykkyyk", "kkk..kkk"], h: [".kk..kk.", "kppkkppk", "kpwppppk", "kppppppk", ".kppppk.", "..kppk..", "...kk...", "........"] }, COL = { k: "#281820", r: "#e83030", w: "#ffffff", y: "#ffd840", o: "#f88828", g: "#40a848", p: "#f05888" };
  var tab = +(DS.q.get("tab") || 0), near = DS.q.get("near") === "1", msg = "", msgT = 0, age = 0, cur = null, busy = false, who = null, wb = false, cam = null, stay = 0, open = -1, fly = [], last = null;
  var save = Object.assign({ bag: ["c"], mono: false, album: {}, miss: 0 }, DS.load(KEY, {}));
  function persist() { DS.save(KEY, save); }
  function say(s) { msg = s; msgT = 50; }
  function b64(s) { var q = atob(s), a = new Uint8Array(q.length); for (var i = 0; i < q.length; i++) a[i] = q.charCodeAt(i); return a; }
  function rgb(h) { return (0xFF000000 | parseInt(h.substr(5, 2), 16) << 16 | parseInt(h.substr(3, 2), 16) << 8 | parseInt(h.substr(1, 2), 16)) >>> 0; }
  function bcd(v) { return (v >> 4) * 10 + (v & 15); }
  function live(V) { return (V.sc === 4 || V.sc === 8) && V.lv < 32 && !!TBL; }      // 8＝ポーズ中
  function zone(V) { return V.lv < 32 ? ZONE[V.lv] : 0; }
  function camX(V) { return (V.cx0 | V.cx1 << 8) - 80; } function camY(V) { return (V.cy0 | V.cy1 << 8) - 72; }
  function mx(V) { return (V.x0 | V.x1 << 8) + 8; } function my(V) { return (V.y0 | V.y1 << 8) + 18; }
  function tone(z) { return (save.mono ? GREY : TONE[z]).map(rgb); }

  function grey(l) { return save.mono ? l.map(function (v) { var y = ((v & 255) * 0.3 + (v >> 8 & 255) * 0.59 + (v >> 16 & 255) * 0.11) | 0; return (0xFF000000 | y * 0x10101) >>> 0; }) : l; }

  // ---- 全体図 ----
  function read(V) {
    if (busy) return; busy = true; var lv = V.lv, first = !cur || cur.lv !== lv || cur.mono !== save.mono;
    VR.many([[CART + 0xB000, 0x1000], [0xC000, 0x2000]].concat(first ? [[VR.VRAM, XC ? 0x3800 : 0x1800], [0xFF40, 1], [0xFF47, 1]] : []), function (a) {
      busy = false; if (!a || !live(DS.V) || DS.V.lv !== lv) return; var m = new Uint8Array(0x3000), i; m.set(a[0], 0); m.set(a[1], 0x1000);
      if (first) {
        if (a[4][0] === 0 || a[4][0] === 0xFF) return; var t = SET[lv] * 0x200, n = 0, w = 0; for (i = 0; i < 0x3000; i += 7) if (m[i] < 0x80) n++; if (n < 1500) return;      // まだ読みこみの途中
        cur = { lv: lv, mono: save.mono, m: m, t: TBL.subarray(t, t + 0x200), v: a[2], hi: a[3][0] & 16, pal: VR.shade(a[4][0], tone(ZONE[lv])), c: DK.mk(4096, 768) }; if (XC) { cur.at = XC.a.subarray(lv * 256, lv * 256 + 256); cur.rgb = grey(VR.rgb(XC.p.subarray(lv * 64, lv * 64 + 64))); } bounds(cur); var p = VR.pic(4096, 768); for (i = 0; i < 0x3000; i++) block(p, cur, m[i], (i & 255) * 16, (i >> 8) * 16); cur.c = p.done(); mark(cur); keepPic(cur);
      } else { var g = null, ch = 0; for (i = 0; i < 0x3000; i++) if (m[i] !== cur.m[i]) { if (++ch > 400) { cur = null; return; } var q = VR.pic(16, 16); block(q, cur, m[i], 0, 0); g = g || cur.c.getContext("2d"); g.drawImage(q.done(), (i & 255) * 16, (i >> 8) * 16); } if (ch) { cur.m = m; mark(cur); } }
    });
  }
  function block(p, o, k, x, y) { k &= 127; for (var j = 0; j < 4; j++) { var t = o.t[k * 4 + j], q = (o.hi || t > 127 ? t : t + 256) * 16, e = o.at ? o.at[t] : 0; VR.gb(p, o.v, q + (e & 8 ? 0x2000 : 0), o.at ? o.rgb.subarray((e & 7) * 4, (e & 7) * 4 + 4) : o.pal, x + (j & 1) * 8, y + (j >> 1) * 8, e & 32, e & 64); } }
  // 使っている範囲：中身のあるマス（絵が1色でないマス）を囲む
  function bounds(o) { var x0 = 256, x1 = 0, y0 = 48, y1 = 0, k, f = []; for (k = 0; k < 128; k++) { var a = o.t[k * 4]; f[k] = !(a === 0xFF && o.t[k * 4 + 1] === 0xFF && o.t[k * 4 + 2] === 0xFF && o.t[k * 4 + 3] === 0xFF); } for (var y = 0; y < 48; y++) for (var x = 0; x < 256; x++) if (f[o.m[y * 256 + x] & 127]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); } if (x1 <= x0) { x0 = 0; x1 = 256; y0 = 0; y1 = 48; } x0 = x0 >> 4 << 4; x1 = Math.min(256, Math.ceil(x1 / 16) * 16); y0 = y0 >> 4 << 4; y1 = Math.min(48, Math.ceil(y1 / 16) * 16); o.b = [x0 * 16, y0 * 16, (x1 - x0) * 16, (y1 - y0) * 16]; }
  function mark(o) { o.hid = []; o.coin = 0; o.box = 0; for (var i = 0; i < 0x3000; i++) { var k = o.m[i]; if (k === 2 || k === 0x7E) o.hid.push([(i & 255) * 16 + 8, (i >> 8) * 16 + 8]); else if (k === 0x48 || k === 0x49) o.coin++; else if (k === 1) o.box++; } }
  // 折り返して枠に収める形
  function fit(b, W, H) { var best = null; for (var r = 1; r <= 6; r++) { var per = Math.ceil(b[2] / r / 16) * 16, s = Math.min(1, W / per, (H - 4 * (r - 1)) / r / b[3]); if (!best || s > best.s * 1.02) best = { r: r, per: per, s: s }; } return best; }
  function sheet(c, b, X, Y, W, H) { var f = fit(b, W, H), s = f.s, rh = b[3] * s, gap = f.r > 1 ? Math.min(7, (H - f.r * rh) / (f.r - 1)) : 0, y0 = Y + (H - f.r * rh - gap * (f.r - 1)) / 2, x0 = X + (W - f.per * s) / 2, g = DS.g; g.imageSmoothingEnabled = true; for (var i = 0; i < f.r; i++) { var w = Math.min(f.per, b[2] - i * f.per); if (w <= 0) break; DS.rect(x0 - 1.5, y0 + i * (rh + gap) - 1.5, w * s + 3, rh + 3, "#201810"); g.drawImage(c, b[0] + i * f.per, b[1], w, b[3], x0, y0 + i * (rh + gap), w * s, rh); } return { s: s, put: function (x, y) { x -= b[0]; y -= b[1]; if (x < 0 || y < 0 || x >= b[2] || y >= b[3]) return null; var k = x / f.per | 0; return [x0 + (x - k * f.per) * s, y0 + k * (rh + gap) + y * s]; } }; }
  function keepPic(o) { try { var b = o.b, c = DK.mk(b[2] / 8, b[3] / 8), h = DK.mk(b[2] / 2, b[3] / 2), g = h.getContext("2d"); g.imageSmoothingEnabled = true; g.drawImage(o.c, b[0], b[1], b[2], b[3], 0, 0, h.width, h.height); var q = DK.mk(b[2] / 4, b[3] / 4); g = q.getContext("2d"); g.imageSmoothingEnabled = true; g.drawImage(h, 0, 0, q.width, q.height); save.album[o.lv] = { u: q.toDataURL ? q.toDataURL("image/png") : "", h: o.hid.length, c: o.coin }; thumbs[o.lv] = null; persist(); } catch (e) {} }
  var thumbs = {}; function thumb(l) { if (thumbs[l]) return thumbs[l]; var a = save.album[l]; if (!a || !a.u) return null; var i = new Image(); i.src = a.u; return (thumbs[l] = i); }

  function people(V) {
    if (wb) return; wb = true; var lv = V.lv;
    VR.many([[0xFE00, 160], [VR.VRAM, 0x1000], [0xFF48, 2], [0xFFC8, 4], [0xFF40, 1]].concat(XC ? [[VR.VRAM + 0x2000, 0x1000], [VR.PAL, 128]] : []), function (a) {
      wb = false; if (!a || !live(DS.V) || DS.V.lv !== lv) return; var p = VR.pic(160, 136), o = a[0], tn = tone(ZONE[lv]), pal = [VR.shade(a[2][0], tn), VR.shade(a[2][1], tn)], tall = a[4][0] & 4, cp = XC && grey(VR.rgb(a[6])); for (var i = 39; i >= 0; i--) { var y = o[i * 4] - 16, x = o[i * 4 + 1] - 8, n = o[i * 4 + 2], f = o[i * 4 + 3]; if (y <= -8 || y >= 136 || x <= -8 || x >= 160) continue; var vv = XC && f & 8 ? a[5] : a[1], pp = XC ? cp.subarray(32 + (f & 7) * 4, 36 + (f & 7) * 4) : pal[f >> 4 & 1]; if (tall) { n &= 254; VR.gb(p, vv, (n + (f & 64 ? 1 : 0)) * 16, pp, x, y, f & 32, f & 64, true); VR.gb(p, vv, (n + (f & 64 ? 0 : 1)) * 16, pp, x, y + 8, f & 32, f & 64, true); } else VR.gb(p, vv, n * 16, pp, x, y, f & 32, f & 64, true); } who = { c: p.done(), x: (a[3][2] | a[3][3] << 8) - 80, y: (a[3][0] | a[3][1] << 8) - 72, lv: lv };
    });
  }
  function update(V, first) {
    age++; var on = live(V); stay = on && last && last.lv === V.lv && last.on ? stay + 1 : 0; if (!on) who = null; if (on && cur && cur.lv !== V.lv) cur = null;
    if (V.sc === 4 && on && stay > 3 && (!cur || age % 5 === 0 || cur.mono !== save.mono)) read(V); if (V.sc === 4 && on && tab === 0 && cur && age % 2 === 0) people(V);
    if (last && !first && last.on && !on && bcd(V.lives) < last.lives) { save.miss++; persist(); } last = { on: on, lv: V.lv, lives: on ? bcd(V.lives) : last ? last.lives : 0 };
  }

  // ---- 部品 ----
  function icon(k, x, y, s, a) { var c = DK.tex("ic" + k, 8, 8, function (g) { ART[k].forEach(function (r, j) { Array.from(r).forEach(function (q, i) { if (q !== ".") { g.fillStyle = COL[q]; g.fillRect(i, j, 1.02, 1.02); } }); }); }), g = DS.g; g.save(); if (a !== undefined) g.globalAlpha = a; g.imageSmoothingEnabled = false; g.drawImage(c, x - 4 * s, y - 4 * s, 8 * s, 8 * s); g.restore(); }
  function backdrop(z) { DK.put("bg" + z, 0, 0, 320, 240, function (g, W, H) { var t = TONE[z], R = DK.rnd(z + 3), i; g.fillStyle = DK.grad(g, 0, 0, 0, 214, [t[0], t[1]]); g.fillRect(0, 0, W, H); g.fillStyle = "rgba(255,255,255,.4)"; for (i = 0; i < 40; i++) { var r = z === 5 ? 1 + R() * 1.5 : 3 + R() * 9; g.beginPath(); g.arc(R() * 320, 26 + R() * 180, r, 0, 6.3); g.fill(); } g.fillStyle = "rgba(0,0,0,.07)"; for (i = 0; i < 7; i++) { g.beginPath(); g.arc(i * 55, 226, 34 + R() * 20, 0, 6.3); g.fill(); } }); }
  function head(V, z) { var g = DS.g, on = live(V); DK.card(4, 3, 312, 21, { c: SKIN[z][0], c2: SKIN[z][1], line: "#fff", r: 7, key: "h" }); DK.fitx(on ? ZN[z] : "スーパーマリオランド2", 13, 7.5, 12.5, "#fff", "left", 134, true); if (!on) { DK.fitx("6つの金貨", 306, 8, 11.5, "#ffe890", "right", 120, true); return; } icon("h", 160, 13.5, 1.4); DK.fitx("×" + bcd(V.lives), 168, 8, 11.5, "#fff", "left", 24, true); coin(208, 13.5, 4.6); DK.fitx("×" + (bcd(V.co0) + bcd(V.co1) * 100), 216, 8, 11.5, "#fff", "left", 36, true); DK.fitx({ 0: "ちいさい", 1: "おおきい", 2: "うさぎ", 3: "ファイア" }[V.pow] || "", 306, 8, 11, "#ffe890", "right", 48, true); }
  function coin(x, y, r) { var g = DS.g; g.fillStyle = "#805010"; g.beginPath(); g.arc(x, y, r + 0.8, 0, 6.3); g.fill(); g.fillStyle = "#ffd040"; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); g.fillStyle = "#b07818"; g.fillRect(x - r * 0.18, y - r * 0.6, r * 0.36, r * 1.2); }
  function btn(id, x, y, w, h, s, on, z) { DK.btn(id, x, y, w, h, s, on, { c: SKIN[z][0], c2: SKIN[z][1], on: "#fffbe0", on2: "#ffd860", ink: "#fff", inkOn: "#302010", line: "#fff8", z: 9.5 }); }
  function me(x, y, r) { var g = DS.g, q = r + DK.pulse(14) * 2; g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.arc(x, y, q, 0, 6.3); g.stroke(); g.strokeStyle = "#e81830"; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, q, 0, 6.3); g.stroke(); }
  function hidden(x, y, s) { var g = DS.g; g.strokeStyle = "#fff"; g.lineWidth = 2.4; g.strokeRect(x - 4.5 * s, y - 4.5 * s, 9 * s, 9 * s); g.strokeStyle = "#d02070"; g.lineWidth = 1.1; g.strokeRect(x - 4.5 * s, y - 4.5 * s, 9 * s, 9 * s); DK.star(x, y, 4.4 * s, "#ffd020", DS.tick / 20); }

  // ---- 1．コース ----
  function drawMap(V) {
    var z = live(V) ? zone(V) : 0, g = DS.g, X = 7, Y = 45, W = 306, H = 146; backdrop(z); head(V, z); btn("near:0", 7, 27, 52, 14, "ぜんたい", !near, z); btn("near:1", 62, 27, 52, 14, "ちかく", near, z); btn("mono", 261, 27, 52, 14, save.mono ? "しろくろ" : "カラー", false, z);
    if (!live(V) || !cur) { DK.card(X, Y, W, 164, { c: "#fffcf0", c2: "#fff0c8", line: SKIN[z][0], r: 9, key: "w" }); DK.fitx(!TBL ? "絵の表を 用意しています…" : live(V) ? "コースを うつしています…" : "コースに 入ると 全体図が 出ます", 160, 100, 14, "#302010", "center", 280, true); DK.fitx("見えない ブロックの 場所も 分かります", 160, 126, 10.5, "#806040", "center", 280); [45, 91, 137, 183, 229, 275].forEach(function (x, i) { coin(x, 164 + Math.sin(DS.tick / 8 + i) * 4, 9); }); return; }
    var x = mx(V), y = my(V), vx = camX(V), vy = camY(V);
    if (near) {
      var s = 1, vw = W / s, vh = H / s, b = cur.b, ox = Math.max(b[0], Math.min(b[0] + b[2] - vw, x - vw / 2)), oy = Math.max(b[1], Math.min(b[1] + b[3] - vh, y - vh / 2)); if (b[3] < vh) oy = b[1] - (vh - b[3]) / 2; if (!cam || Math.abs(cam[0] - ox) + Math.abs(cam[1] - oy) > 300) cam = [ox, oy]; else { cam[0] += (ox - cam[0]) * 0.4; cam[1] += (oy - cam[1]) * 0.4; } ox = cam[0]; oy = cam[1];
      DS.rect(X - 2, Y - 2, W + 4, H + 4, "#201810"); g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip(); DS.rect(X, Y, W, H, TONE[z][0]); g.imageSmoothingEnabled = false; g.drawImage(cur.c, X - ox, Y - oy); if (who && who.lv === V.lv) g.drawImage(who.c, X + who.x - ox, Y + who.y - oy); cur.hid.forEach(function (q) { hidden(X + q[0] - ox, Y + q[1] - oy, 1.3); }); g.strokeStyle = "rgba(232,24,48,.6)"; g.lineWidth = 1.2; g.setLineDash([5, 4]); g.strokeRect(X + vx - ox, Y + vy - oy, 160, 136); g.setLineDash([]); g.restore();
    } else {
      var S = sheet(cur.c, cur.b, X, Y, W, H); cur.hid.forEach(function (q) { var a = S.put(q[0], q[1]); if (a) hidden(a[0], a[1], 0.8); }); var p = S.put(x, y); if (p) me(p[0], p[1], 5);
    }
    DS.hit("near", X, Y, W, H); DK.rr(g, 7, 195, 306, 16, 5); g.fillStyle = "rgba(255,255,255,.92)"; g.fill(); if (msgT > 0) { DK.fitx(msg, 160, 197.5, 11, "#c02030", "center", 290, true); return; } hidden(18, 203, 0.9); DK.fitx("見えない ブロック " + cur.hid.length, 27, 198, 10, "#302010", "left", 100, true); coin(142, 203, 4.6); DK.fitx("のこりの コイン " + cur.coin, 151, 198, 10, "#302010", "left", 92, true); DS.rect(254, 198, 10, 10, "#302010"); DS.rect(255, 199, 8, 8, "#fff"); DK.fitx("？", 259, 198.4, 8.5, "#302010", "center", 9, true); DK.fitx("× " + cur.box, 269, 198, 10, "#302010", "left", 40, true);
  }

  // ---- 2．リュック ----
  function can(V, k) {
    if (!live(V)) return "コースの 中で つかえます"; if (V.sc === 8 || V.trans || V.hurt || V.got) return "いまは できません";
    if (k[0] === "+") { if (save.bag.length >= MAX) return "リュックが いっぱい"; return k === "+f" ? V.pow === 3 ? "" : "ファイアマリオの 時だけ" : k === "+c" ? V.pow === 2 ? "" : "うさぎマリオの 時だけ" : k === "+m" ? V.pow === 1 ? "" : V.pow ? "さきに フラワーか ニンジンを しまってね" : "大きく なっていません" : bcd(V.lives) > 1 ? "" : "マリオの 数が たりません"; }
    return k === "m" && V.pow ? "もう 大きいよ" : k === "f" && V.pow === 3 || k === "c" && V.pow === 2 ? "もう 持っているよ" : k === "s" && (V.st0 || V.st1) ? "もう ひかっているよ" : k === "h" && bcd(V.lives) > 98 ? "もう いっぱい" : "";
  }
  function slot(i) { return [43 + i % 4 * 44, 72 + (i / 4 | 0) * 50]; }
  function drawBag(V) {
    var z = live(V) ? zone(V) : 0, g = DS.g, i; backdrop(z); head(V, z);
    DK.put("sack", 6, 28, 206, 132, function (g, w, h) { g.fillStyle = "#7a4a20"; DK.rr(g, 60, 0, 86, 26, 12); g.fill(); g.fillStyle = "#e0b070"; DK.rr(g, 70, 7, 66, 16, 8); g.fill(); g.fillStyle = DK.grad(g, 0, 10, 0, h, ["#d88838", "#a05818"]); DK.rr(g, 2, 12, w - 4, h - 14, 22); g.fill(); g.strokeStyle = "#4c280c"; g.lineWidth = 2; g.stroke(); g.strokeStyle = "rgba(255,240,200,.6)"; g.lineWidth = 1; g.setLineDash([4, 3]); DK.rr(g, 8, 18, w - 16, h - 26, 17); g.stroke(); g.setLineDash([]); });
    for (i = 0; i < MAX; i++) { var p = slot(i), k = save.bag[i], ok = k && !can(V, k); DK.well(p[0] - 20, p[1] - 21, 40, 42, "rgba(70,30,0,.35)", 8); if (!k) continue; if (ok) { g.fillStyle = "rgba(255,240,150," + (0.2 + 0.25 * DK.pulse(24)) + ")"; DK.rr(g, p[0] - 20, p[1] - 21, 40, 42, 8); g.fill(); } icon(k, p[0], p[1] - 4 + (ok ? Math.sin(DS.tick / 7 + i) * 1.4 : 0), 3, ok || !live(V) ? 1 : 0.5); DK.fitx(ITEM[k][0], p[0], p[1] + 11, 7.5, "#fff4d8", "center", 38, true); DS.hit("use:" + i, p[0] - 22, p[1] - 23, 44, 48); }
    DK.fitx("しまう", 265, 29, 12, "#302010", "center", 90, true); ["f", "c", "m", "h"].forEach(function (k, j) { var y = 45 + j * 29, ok = !can(V, "+" + k); DK.card(218, y, 95, 26, { c: ok ? "#fffbe0" : "#d0c8b8", c2: ok ? "#ffd860" : "#b0a898", line: "#fff", r: 8, key: "k" + ok }); icon(k, 232, y + 13, 2.2, ok ? 1 : 0.5); DK.fitx(k === "h" ? "マリオ 1人ぶん" : ITEM[k][0], 246, y + 7.5, 10, ok ? "#302010" : "#706858", "left", 63, true); DS.hit("keep:" + k, 218, y, 95, 27); });
    DK.rr(g, 7, 168, 306, 42, 7); g.fillStyle = "rgba(255,255,255,.92)"; g.fill(); if (msgT > 0) DK.fitx(msg, 160, 181, 14, "#c02030", "center", 290, true); else { DK.fitx("アイテムを さわると，その場で 使えます", 160, 174, 11.5, "#302010", "center", 292, true); DK.fitx("コースを 出ても，電源を 切っても のこります", 160, 192, 10, "#806040", "center", 292); }
    fly = fly.filter(function (f) { f.k++; var t = f.k / 12; icon(f.i, f.x + (f.u - f.x) * t, f.y + (f.v - f.y) * t - Math.sin(t * 3.14) * 24, 2.8); return f.k < 12; });
  }
  function use(V, i) { var k = save.bag[i], no = can(V, k); if (no) { say(no); return; } save.bag.splice(i, 1); persist(); DS.buzz(20); var p = slot(i); fly.push({ i: k, x: p[0], y: p[1], u: 290, v: 14, k: 0 }); DS.write(CART + 0xA26C, ITEM[k][1]); say({ m: "おおきくなった！", f: "ファイアマリオだ！", c: "うさぎマリオだ！ ふわふわ とべる！", s: "むてきだ！ はしれ！", h: "マリオが 1人 ふえた！" }[k]); }
  function keep(V, k) { var no = can(V, "+" + k); if (no) { say(no); return; } save.bag.push(k); persist(); DS.buzz(20); var p = slot(save.bag.length - 1), n = bcd(V.lives) - 1; fly.push({ i: k, x: 290, y: 14, u: p[0], v: p[1], k: 0 }); DS.writes(k === "h" ? [[CART + 0xA22C, (n / 10 | 0) << 4 | n % 10]] : XC && k !== "m" ? [[CART + 0xA216, 0], [CART + 0xA26C, 1]]: [[CART + 0xA470, 0x14], [CART + 0xA217, 0x40], [CART + 0xA216, k === "m" ? 0 : 1]]); say(ITEM[k][0] + "を しまった"); }

  // ---- 3．アルバム ----
  function drawAlbum(V) {
    var z = live(V) ? zone(V) : 0, g = DS.g, i, n = Object.keys(save.album).length; backdrop(z); head(V, z);
    if (open >= 0 && save.album[open]) { var im = thumb(open), a = save.album[open], zz = ZONE[open]; DK.card(7, 28, 306, 180, { c: "#fffcf0", c2: "#f4e8c8", line: SKIN[zz][0], r: 8, key: "op" + zz }); DK.fitx("コース " + (open + 1) + "　" + ZN[zz], 16, 33, 12, "#302010", "left", 180, true); DK.fitx("見えない ブロック " + a.h, 304, 34, 10, "#c02070", "right", 100, true); if (im && im.width) sheet(im, [0, 0, im.width, im.height], 14, 52, 292, 128); btn("close", 124, 186, 72, 18, "とじる", false, zz); return; }
    DK.fitx("歩いた コース " + n + " / 32　　ミス " + save.miss + " 回", 160, 28, 11.5, "#302010", "center", 300, true); for (i = 0; i < 32; i++) { var x = 8 + i % 8 * 38.4, y = 44 + (i / 8 | 0) * 41, q = save.album[i], on = live(V) && V.lv === i; DK.card(x, y, 36, 38, { c: q ? SKIN[ZONE[i]][0] : "#a8a498", c2: q ? SKIN[ZONE[i]][1] : "#88847c", line: on ? "#e81830" : "#fff", lw: on ? 2.2 : 1, r: 6, key: "al" + ZONE[i] + !!q + on }); if (q) { var t = thumb(i); if (t && t.width) { g.save(); g.beginPath(); g.rect(x + 3, y + 3, 30, 22); g.clip(); g.imageSmoothingEnabled = true; var s = 22 / t.height, wd = t.width * s; g.drawImage(t, x + 3 - (Math.sin(DS.tick / 50 + i) * 0.5 + 0.5) * Math.max(0, wd - 30), y + 3, wd, 22); g.restore(); } DK.fitx(String(i + 1), x + 18, y + 26, 9.5, "#fff", "center", 30, true); DS.hit("open:" + i, x, y, 37, 40); } else DK.fitx("？", x + 18, y + 10, 16, "#d8d4c8", "center", 30, true); }
  }

  DS.dbg = function () { return { lv: DS.V.lv, sc: DS.V.sc, cur: cur ? { b: cur.b, hid: cur.hid.length, coin: cur.coin, box: cur.box } : null, bag: save.bag, album: Object.keys(save.album), pow: DS.V.pow, lives: DS.V.lives, who: !!who }; };
  DS.start({
    assets: {}, font: { rows: [], daku: "none" }, init: function (V) { ["sc", "lv", "pow", "lives", "co0", "co1", "x0", "x1", "y0", "y1", "cx0", "cx1", "cy0", "cy1", "got", "trans", "hurt", "st0", "st1"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); }, update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; [drawMap, drawBag, drawAlbum][tab](V); var z = live(V) ? zone(V) : 0; DK.tabs(TABS, tab, { bg: SKIN[z][1], on: "#fffcf0", on2: TONE[z][0], off: SKIN[z][0], off2: SKIN[z][1], inkOn: "#302010", inkOff: "#fff", line: "#fff", z: 12.5 }); },
    tap: function (id) { var V = DS.V; if (!id) return; var k = id.split(":"); if (k[0] === "tab") { tab = +k[1]; open = -1; } else if (id === "near") { near = !near; cam = null; } else if (k[0] === "near") { near = k[1] === "1"; cam = null; } else if (id === "mono") { save.mono = !save.mono; persist(); } else if (k[0] === "use") use(V, +k[1]); else if (k[0] === "keep") keep(V, k[1]); else if (k[0] === "open") open = +k[1]; else if (id === "close") open = -1; }
  });
})();
