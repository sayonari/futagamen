/* ホリダシ 第2版 下画面「道具かばん」  GPL-3.0-or-later
 * 読むのは状態ブロック $0700〜$07FF だけ．書くのは注文箱 $0718〜$071C だけ．
 *   注文：1 音波 2 鑑定おわり 3 水門 4 もぐらの道 5 鑑定台の開け閉め 6 ことば 7 保存 8 もぐらを呼び戻す */
(function () {
  "use strict";
  var W = 320, H = 240, MW = 64, MH = 48, g;
  var PAGE = { SONAR: 0, MAP: 1, TABLE: 2, SHELF: 3, GEAR: 4 };
  var page = +(DS.q.get("page") || 0), slide = 0, t = 0;
  var S = null, prev = null, layer = -1, cells = new Uint8Array(MW * MH), known = new Uint8Array(12), evSeen = -1;
  var CL = { AIR: 0, SOFT: 1, HARD: 2, ROCK: 3, BOULDER: 4, SAND: 5, TREAS: 6, LADDER: 7, ITEM: 8, LAVA: 9, HURT: 10, LIGHT: 11, DOOR: 12, GEAR: 13, GOAL: 14, PLAT: 15 };
  // 使う色（上画面と同じ NES の色）
  var C = { k: "#000000", ink: "#561d00", ink2: "#994e00", paper: "#f7d8a5", gold: "#ea9e22", white: "#fffeff", red: "#b53120", red2: "#fe8170", blue: "#155fd9", blue2: "#64b0ff", ph: "#45e082", ph2: "#008f32", ph3: "#004f08", cy: "#48cdde", gray: "#adadad", gray2: "#666666" };
  function en() { return S ? !!S.lang : DS.lang !== "ja"; }      // 言葉は上のゲームに従う（つながる前だけ端末の設定）
  function J(a, b) { return en() ? b : a; }
  function T(s, x, y, c) { return DS.text(s, x, y, c); }
  function TC(s, x, y, c) { return DS.ctext(s, x, y, c); }

  // ---------------------------------------------------------------- 状態ブロックを読む
  function read(a) {
    if (!a || a.length < 256 || a[0] !== 72 || a[1] !== 68 || a[2] !== 83 || a[3] !== 50) return null;
    var o = { scene: a[4], layer: a[5], x: a[6] | a[7] << 8, y: a[8] | a[9] << 8, hp: a[10], hpmax: a[11], bat: a[12], anim: a[13], liq: a[14], liqt: a[15], lava: a[16],
      got: a[17], relic: a[18], total: a[19], last: a[20], fst: a[21], val: a[22] | a[23] << 8, ack: a[29], res: a[30], valve: a[31], dark: a[32], heat: a[33], air: a[34],
      mx: a[35], my: a[36], ms: a[37], mq: a[38], ping: a[39], pcx: a[40], pcy: a[41], sid: a[42] | a[43] << 8, lang: a[44], flags: a[46], goal: a[0x62], cat: a.slice(48, 84), evh: a[84] };
    o.cx = (o.x + 8) >> 4; o.cy = (o.y + 16) >> 4;
    return o;
  }
  var playing = function () { return S && (S.scene === 2 || S.scene === 4 || S.scene === 8 || S.scene === 3); };

  // ---------------------------------------------------------------- 注文箱：返事が来るまで次を送らない
  var box = [], wait = null, seq = -1;
  function order(cmd, a0, a1, a2, cb) { box.push([cmd, a0 | 0, a1 | 0, a2 | 0, cb]); pump(); }
  function pump() {
    if (!S || wait || !box.length) return;
    var o = box.shift(); seq = (S.ack + 1) & 255; wait = { seq: seq, o: o, t: 0 }; send();
  }
  function send() { var o = wait.o; DS.writes([[0x718, o[0]], [0x719, o[1]], [0x71A, o[2]], [0x71B, o[3]], [0x71C, wait.seq]]); }
  function mail() {
    if (wait) {
      if (S.ack === wait.seq) { var w = wait; wait = null; if (w.o[4]) w.o[4](S.res); }
      else if (++wait.t > 30) { if (wait.t > 90) wait = null; else if (wait.t % 30 === 0) send(); }
    }
    pump();
  }

  // ---------------------------------------------------------------- 保存（層ごとの見た所・線・はんこ）
  var book = null, bookKey = "";
  function openBook() {
    var k = "horidashi2_" + S.sid;
    if (k !== bookKey) { bookKey = k; book = DS.load(k, null) || { seen: {}, lines: {}, marks: {} }; }
  }
  var saveT = 0; function dirty() { saveT = 40; }
  var seen = new Uint8Array(MW * MH), seenAge = new Float32Array(MW * MH);
  function loadSeen() {
    seen.fill(0); seenAge.fill(99); var s = book.seen[layer] || "";
    for (var i = 0; i < s.length; i++) { var v = parseInt(s[i], 16); for (var b = 0; b < 4; b++) if (v >> b & 1) seen[i * 4 + b] = 1; }
    lines = book.lines[layer] || (book.lines[layer] = []); marks = book.marks[layer] || (book.marks[layer] = []);
  }
  function packSeen() { var s = ""; for (var i = 0; i < MW * MH; i += 4) s += (seen[i] | seen[i + 1] << 1 | seen[i + 2] << 2 | seen[i + 3] << 3).toString(16); book.seen[layer] = s; }
  var lines = [], marks = [];

  // ---------------------------------------------------------------- 音波計
  var pings = [], glow = new Float32Array(MW * MH), needle = 0, needV = 0, press = 0, CELL = 10, SX = 104, SY = 102, SR = 83;
  function solid(k) { return k === 1 || k === 2 || k === 3 || k === 5 || k === 6 || k === 8 || k === 12; }
  function near() {            // いちばん近い宝まで（マス）
    var b = 99; if (!S) return b;
    for (var i = 0; i < cells.length; i++) if (cells[i] === CL.TREAS) { var dx = i % MW - S.cx, dy = (i / MW | 0) - S.cy, d = Math.sqrt(dx * dx + dy * dy); if (d < b) b = d; }
    return b;
  }
  function ping(cx, cy) {
    if (!playing() || S.scene !== 2) return;
    if (S.bat < 8) { needV = -.3; note = J("でんちが ない.", "NO POWER"); noteT = 60; return; }
    press = 10; DS.buzz(18);
    order(1, Math.max(1, Math.min(62, cx)), Math.max(1, Math.min(46, cy)), 0, function (r) { if (r === 0) pings.push({ x: cx, y: cy, r: 0 }); });
  }
  function stepSonar() {
    for (var i = pings.length - 1; i >= 0; i--) {
      var p = pings[i], r0 = p.r; p.r += .22;
      // 行って返る分だけ遅れて映る
      for (var y = Math.max(0, p.y - 11); y <= Math.min(MH - 1, p.y + 11); y++) for (var x = Math.max(0, p.x - 11); x <= Math.min(MW - 1, p.x + 11); x++) {
        var d = Math.hypot(x - p.x, y - p.y) * 1.25;
        if (d >= r0 && d < p.r && d < 13) { var k = cells[y * MW + x], v = 1.15 - d / 17; if (k === CL.TREAS) { v = 2.2; needV += .35; } glow[y * MW + x] = Math.max(glow[y * MW + x], v); }
      }
      if (p.r > 15) pings.splice(i, 1);
    }
    for (i = 0; i < glow.length; i++) if (glow[i] > 0) glow[i] = Math.max(0, glow[i] - (S && S.dark ? .0022 : .0042));
    var d0 = near(), want = d0 > 14 ? 0 : (1 - d0 / 15);
    if (!playing()) want = 0;
    needV += (want * .92 - needle) * .05 + (Math.random() - .5) * .03 * (want + .08); needV *= .8; needle += needV; if (needle < 0) { needle = 0; needV *= -.3; } if (needle > 1.02) { needle = 1.02; needV *= -.4; }
    if (press) press--;
  }
  function px(x, y, w, h, c) { g.fillStyle = c; g.fillRect(x | 0, y | 0, w, h); }
  function drawSonar() {
    g.drawImage(DS.img.p_sonar, 0, 0);
    g.save(); g.beginPath(); g.arc(SX, SY, SR, 0, 7); g.clip();
    // 目盛りの輪と十字
    g.strokeStyle = C.ph3; g.lineWidth = 1;
    for (var r = 27; r < SR; r += 27) { g.beginPath(); g.arc(SX, SY, r, 0, 7); g.stroke(); }
    for (var q = -80; q <= 80; q += 4) { px(SX + q, SY, 2, 1, C.ph3); px(SX, SY + q, 1, 2, C.ph3); }
    if (S && playing()) {
      var ox = SX - (S.x + 8) / 16 * CELL, oy = SY - (S.y + 14) / 16 * CELL, x0 = Math.max(0, S.cx - 9), x1 = Math.min(MW - 1, S.cx + 9), y0 = Math.max(0, S.cy - 9), y1 = Math.min(MH - 1, S.cy + 9);
      for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
        var i = y * MW + x, v = glow[i]; if (v <= .03) continue;
        var k = cells[i], X = ox + x * CELL | 0, Y = oy + y * CELL | 0, hi = v > .62 ? C.ph : v > .28 ? C.ph2 : C.ph3, lo = v > .62 ? C.ph2 : C.ph3;
        if (solid(k)) {
          var u = !solid(cells[i - MW]), d = !solid(cells[i + MW]), l = !solid(cells[i - 1]), e = !solid(cells[i + 1]);
          if (k === CL.ROCK) { for (var n = 0; n < 4; n++) px(X + 1 + (n * 3 + y) % 9, Y + 1 + (n * 5 + x) % 9, 2, 1, lo); } else if (v > .2) px(X + 3 + (x * 5 + y * 3) % 5, Y + 2 + (x * 3 + y) % 6, 1, 1, lo);
          if (u) px(X, Y, CELL, 2, hi); if (d) px(X, Y + CELL - 1, CELL, 1, hi); if (l) px(X, Y, 1, CELL, hi); if (e) px(X + CELL - 1, Y, 1, CELL, hi);
        } else if (y * 2 >= S.liq && !S.lava) { if ((x + (t >> 3)) % 2) px(X + 2, Y + 4, 5, 1, v > .4 ? C.cy : C.ph3); }
        if (k === CL.LAVA || S.lava && y * 2 >= S.liq && !solid(k)) px(X + 1, Y + 3 + ((x + (t >> 3)) & 1), 7, 2, v > .4 ? C.red2 : C.red);
        if (k === CL.HURT) { px(X + 2, Y + 4, 1, 5, C.red2); px(X + 6, Y + 4, 1, 5, C.red2); }
        if (k === CL.BOULDER) { px(X + 3, Y + 2, 5, 7, hi); px(X + 2, Y + 3, 7, 5, hi); }
        if (k === CL.LADDER) { px(X + 2, Y, 1, CELL, hi); px(X + 7, Y, 1, CELL, hi); px(X + 2, Y + 4, 6, 1, hi); }
        if (k === CL.DOOR || k === CL.GEAR) { px(X + 2, Y + 2, 6, 6, C.gold); px(X + 4, Y + 4, 2, 2, C.k); }
        if (k === CL.GOAL) { px(X + 3, Y + 1, 4, 8, C.white); }
        if (k === CL.LIGHT) px(X + 3, Y + 3, 4, 4, C.cy);
        if (k === CL.TREAS) {
          var s = 2 + ((t >> 3) & 1) * 2 + (v > 1 ? 1 : 0); px(X + 5 - s, Y + 4, s * 2 + 1, 2, C.gold); px(X + 4, Y + 5 - s, 2, s * 2 + 1, C.gold); px(X + 3, Y + 3, 4, 4, C.white);
        }
      }
      // 波紋
      pings.forEach(function (p) {
        for (var n = 0; n < 2; n++) { var R = (p.r - n * 1.1) * CELL; if (R <= 0) continue; g.strokeStyle = n ? C.ph2 : p.r < 9 ? C.ph : C.ph2; g.lineWidth = n ? 1 : 2; g.beginPath(); g.arc(ox + (p.x + .5) * CELL, oy + (p.y + .5) * CELL, R, 0, 7); g.stroke(); }
      });
      if (S.ms) { px(ox + S.mx * CELL + 3, oy + S.my * CELL + 3, 5, 5, C.blue2); }
      // 自分
      px(SX - 2, SY - 5, 5, 3, C.gold); px(SX - 2, SY - 2, 5, 3, C.paper); px(SX - 2, SY + 1, 5, 4, C.red2);
    } else { var a = t * .03; g.strokeStyle = C.ph2; g.beginPath(); g.moveTo(SX, SY); g.lineTo(SX + SR * Math.cos(a), SY + SR * Math.sin(a)); g.stroke(); TC(J("ホリダシ", "HORIDASHI"), SX, SY - 20, C.ph); TC(J("おんぱけい", "SONAR"), SX, SY + 8, C.ph2); }
    // ガラスの照り返し
    g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 2; g.beginPath(); g.arc(SX, SY, SR - 6, 3.5, 4.35); g.stroke(); g.beginPath(); g.arc(SX, SY, SR - 6, 4.5, 4.62); g.stroke();
    g.restore();
    // 針
    var an = Math.PI * (1.06 + .88 * Math.min(1, needle)); line(259, 63, 259 + 35 * Math.cos(an), 63 + 33 * Math.sin(an), C.red, 2); px(256, 60, 6, 6, C.ink); px(257, 61, 3, 3, C.gold);
    TC(J("たから", "NEAR"), 259, 45, C.ink);
    // 電池：ガラス管
    var b = S ? S.bat : 0, h = Math.round(80 * b / 100);
    for (var y2 = 0; y2 < h; y2++) { var col = b < 25 ? C.red : C.gold; px(221, 170 - y2, 15, 1, (y2 + (t >> 2)) % 10 === 0 ? C.paper : col); }
    if (h) px(221, 170 - h, 15, 2, C.white); px(223, 90, 2, 78, "rgba(255,255,255,.5)"); for (y2 = 1; y2 < 10; y2++) px(219, 171 - y2 * 8, 4, 1, C.gray);
    g.drawImage(DS.img.parts, press ? 42 : 0, 128, 42, 42, 253, 106 + (press ? 1 : 0), 42, 42); TC(J("ポン", "PING"), 274, 123 + (press ? 1 : 0), C.white);
    DS.hit("ping", 248, 100, 52, 54); DS.hit("dial", SX - SR, SY - SR, SR * 2, SR * 2);
    TC(noteT > 0 ? note : S && S.dark ? J("おとで みる", "LISTEN") : J("さわって さぐる", "TAP: SCAN"), 262, 184, noteT > 0 ? C.white : C.paper);
  }
  var note = "", noteT = 0;
  function line(x0, y0, x1, y1, c, w) { var n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0; g.fillStyle = c; for (var i = 0; i <= n; i++) g.fillRect(Math.round(x0 + (x1 - x0) * i / (n || 1)), Math.round(y0 + (y1 - y0) * i / (n || 1)), w || 1, w || 1); }

  // ---------------------------------------------------------------- 地図帳
  var MX = 14, MY = 7, MS = 4, tool = 0, drag = null, TOOLS = ["pen", "star", "bang", "cross", "erase", "mole"], TICO = [9, 4, 5, 7, 8, 10], path = [];
  function stepMap() {
    if (!playing()) return;
    var ch = false;
    for (var y = S.cy - 6; y <= S.cy + 6; y++) for (var x = S.cx - 8; x <= S.cx + 8; x++) {
      if (x < 0 || y < 0 || x >= MW || y >= MH) continue; var i = y * MW + x, far = Math.hypot((x - S.cx) / 8.6, (y - S.cy) / 6.4);
      if (S.dark && glow[i] <= .1 && far > .34) continue; if (far > 1 || seen[i]) continue; seen[i] = 1; seenAge[i] = -far * 8; ch = true;
    }
    for (i = 0; i < glow.length; i++) if (glow[i] > .5 && !seen[i]) { seen[i] = 1; seenAge[i] = 0; ch = true; }
    if (ch) { packSeen(); dirty(); }
  }
  function rnd(i) { i = Math.imul(i ^ 0x5bd1, 0x9e37); return ((i ^ i >>> 13) >>> 0) % 97; }
  function drawMap() {
    g.drawImage(DS.img.p_map, 0, 0);
    if (S && layer >= 0) {
      for (var y = 0; y < MH; y++) for (var x = 0; x < MW; x++) {
        var i = y * MW + x; if (!seen[i]) continue; if (seenAge[i] < 12) { seenAge[i] += .5; if (seenAge[i] < rnd(i) % 9) continue; }
        var k = cells[i], X = MX + x * MS, Y = MY + y * MS;
        if (solid(k)) {
          var so = function (j) { return seen[j] && !solid(cells[j]); };
          if (k === CL.ROCK) { px(X, Y, 4, 4, C.ink2); px(X + rnd(i) % 3, Y + rnd(i + 7) % 3, 2, 1, C.ink); px(X + 2, Y + 3, 1, 1, C.ink); }
          else if (k === CL.SAND) { px(X + (y & 1), Y + 1, 1, 1, C.gold); px(X + 2 + (y & 1), Y + 3, 1, 1, C.gold); }
          else if (k === CL.DOOR) { px(X, Y, 4, 4, C.red); px(X + 1, Y + 1, 2, 2, C.gold); }
          else { if ((x + y) % 2 === 0) { px(X + 1, Y + 2, 1, 1, C.gold); px(X + 2, Y + 1, 1, 1, C.gold); } if (k === CL.HARD) { px(X + 1, Y + 1, 2, 2, C.gold); } }
          if (so(i - MW)) px(X, Y, 4, 1 + (rnd(i) % 4 === 0 ? 1 : 0), C.ink); if (so(i + MW)) px(X, Y + 3, 4, 1, C.ink); if (so(i - 1)) px(X, Y, 1, 4, C.ink); if (so(i + 1)) px(X + 3, Y, 1, 4, C.ink);
        } else {
          if (y * 2 >= S.liq) { px(X, Y, 4, 4, S.lava ? C.red2 : C.blue2); if ((x + (t >> 4)) % 3 === 0) px(X, Y + 1, 2, 1, C.white); }
          if (k === CL.LADDER) { px(X, Y, 1, 4, C.ink); px(X + 3, Y, 1, 4, C.ink); px(X, Y + 1, 4, 1, C.ink); }
          if (k === CL.LAVA) px(X, Y, 4, 4, C.red2); if (k === CL.HURT) { px(X + 1, Y + 1, 1, 3, C.red); px(X + 3, Y + 2, 1, 2, C.red); }
          if (k === CL.LIGHT) { px(X + 1, Y, 2, 2, C.gold); px(X + 1, Y + 2, 1, 2, C.ink); }
        }
        if (k === CL.BOULDER) { px(X, Y, 4, 4, C.gray2); px(X + 1, Y + 1, 1, 1, C.gray); }
        if (k === CL.GEAR) { px(X, Y, 4, 4, C.red); px(X + 1, Y + 1, 2, 2, C.white); }
        if (k === CL.GOAL) { px(X, Y, 4, 4, C.ink); px(X + 1, Y + 1, 2, 2, (t >> 3) & 1 ? C.gold : C.white); }
      }
      // 自分で描いた線とはんこ
      lines.forEach(function (l) { for (var i = 2; i < l.length; i += 2) line(l[i - 2], l[i - 1], l[i], l[i + 1], C.red, 2); });
      if (path.length) for (i = 1; i < path.length; i++) if ((i + (t >> 2)) % 3) line(MX + path[i - 1][0] * MS + 2, MY + path[i - 1][1] * MS + 2, MX + path[i][0] * MS + 2, MY + path[i][1] * MS + 2, C.blue, 2);
      marks.forEach(function (m) { g.drawImage(DS.img.parts, m[2] * 16, 112, 16, 16, m[0] - 8, m[1] - 8, 16, 16); });
      if (S.ms) g.drawImage(DS.img.parts, 48, 112, 16, 16, MX + S.mx * MS - 6, MY + S.my * MS - 6 + ((t >> 3) & 1), 16, 16);
      g.drawImage(DS.img.parts, 0, 112, 16, 16, MX + (S.x + 8) / 4 - 8 | 0, MY + (S.y + 14) / 4 - 9 + ((t >> 3) & 1) | 0, 16, 16);
      var nm = HD.layers[layer][en() ? 1 : 0]; px(18, 178, DS.textW(nm) + 10, 16, C.paper); T(nm, 22, 184, C.ink);
    }
    TOOLS.forEach(function (n, i) {
      var y = 14 + i * 30, on = tool === i; if (n === "mole" && (!S || S.layer < 2)) return;
      px(283, y - 2, 24, 26, on ? C.gold : C.ink); px(284, y - 1, 22, 24, on ? C.paper : C.ink2); g.drawImage(DS.img.parts, TICO[i] * 16, 112, 16, 16, 287, y + 2, 16, 16); DS.hit("tool:" + i, 279, y - 3, 34, 30);
    });
    DS.hit("paper", 10, 6, 266, 192);
  }
  function mapTap(x, y) {
    if (!S || layer < 0) return;
    x = Math.max(12, Math.min(272, x)); y = Math.max(8, Math.min(194, y)); var n = TOOLS[tool];
    if (n === "pen") { var l = drag && drag.l; if (!l) { l = [x | 0, y | 0]; lines.push(l); if (lines.length > 60) lines.shift(); drag = { l: l }; } else { var d = Math.hypot(x - l[l.length - 2], y - l[l.length - 1]); if (d > 3) l.push(x | 0, y | 0); } dirty(); }
    else if (n === "erase") {
      lines = book.lines[layer] = lines.filter(function (l) { for (var i = 0; i < l.length; i += 2) if (Math.hypot(l[i] - x, l[i + 1] - y) < 9) return false; return true; });
      marks = book.marks[layer] = marks.filter(function (m) { return Math.hypot(m[0] - x, m[1] - y) > 10; }); dirty();
    } else if (n === "mole") moleTo((x - MX) / MS | 0, (y - MY) / MS | 0);
    else if (!drag) { marks.push([x | 0, y | 0, TICO[tool]]); if (marks.length > 40) marks.shift(); drag = {}; dirty(); DS.buzz(12); }
  }
  // 描いた線のとおりに相棒が進む
  var sent = 0, idleT = 0;
  // 指の通った所へ，岩をよけて つなぐ（モグが通れるマスだけを広がり探索．届かなければ まっすぐ）
  function trail(x, y) {
    var p = path[path.length - 1], s = p[1] * MW + p[0], e = y * MW + x, from = {}, q = [s], n = 0; from[s] = -1; if (s === e) return [];
    var pass = function (i) { var k = cells[i]; return k !== CL.ROCK && k !== CL.DOOR && k !== CL.BOULDER || i === e && k === CL.GEAR; };
    while (q.length && n++ < 900 && !(e in from)) {
      var c = q.shift(), cx = c % MW, ds = [1, -1, MW, -MW]; if (Math.abs(x - cx) < Math.abs(y - (c / MW | 0))) ds = [MW, -MW, 1, -1];
      for (var k = 0; k < 4; k++) { var j = c + ds[k]; if (j < 0 || j >= MW * MH || j in from || !pass(j)) continue; from[j] = c; q.push(j); }
    }
    var out = [];
    if (e in from) { for (var i = e; i !== s; i = from[i]) out.unshift([i % MW, i / MW | 0]); if (out.length < 60) return out; }
    return [];
  }
  var want = [], calling = 0;      // モグが顔を出すまで待つ行き先（主人公が動いても，道の始まりがずれない）
  function moleTo(x, y) {
    if (!playing()) return; x = Math.max(1, Math.min(62, x)); y = Math.max(1, Math.min(46, y));
    if (!S.ms) { want.push([x, y]); drag = { mole: 1 }; path = []; if (!calling) { calling = 90; order(8, 1, 0, 0, function (r) { if (r) { calling = 0; want = []; note = J("いまは よべない", "NOT NOW"); noteT = 40; } }); } return; }
    if (!drag || !drag.mole || !path.length) { drag = { mole: 1 }; path = [[S.mx, S.my]]; sent = 0; }
    idleT = 0; trail(x, y).forEach(function (c) { path.push(c); });
    flushMole(false);
  }
  function moleWait() {
    if (!S || !want.length) { calling = 0; return; }
    if (!S.ms) { if (--calling <= 0) want = []; return; }
    var w = want, d = drag; want = []; calling = 0; drag = { mole: 1 }; path = [[S.mx, S.my]]; sent = 0;
    w.forEach(function (c) { idleT = 0; trail(c[0], c[1]).forEach(function (p) { path.push(p); }); }); flushMole(false); drag = d;
  }
  function flushMole(end) {
    while (path.length - 1 - sent >= (end ? 1 : 4)) {
      var n = Math.min(4, path.length - 1 - sent), v = 0;
      for (var i = 0; i < n; i++) { var a = path[sent + i], b = path[sent + i + 1], d = b[0] > a[0] ? 0 : b[1] > a[1] ? 1 : b[0] < a[0] ? 2 : 3; v |= d << i * 2; }
      order(4, v, n, sent === 0 ? 1 : 0); sent += n;
    }
  }

  // ---------------------------------------------------------------- 鑑定台
  var G = 24, item = -1, dirt = null, hurt = null, total0 = 1, state = 0, dropT = 0, card = 0, stars = 0, brush = { x: 178, y: 60, t: 0 }, bits = [], mask = null, opened = false, IX = 95, IY = 48;
  function itemMask(i) {
    try {
      var cv = document.createElement("canvas"); cv.width = cv.height = 48; var q = cv.getContext("2d"); q.drawImage(DS.img.items, i % 8 * 48, (i / 8 | 0) * 48, 48, 48, 0, 0, 48, 48);
      var d = q.getImageData(0, 0, 48, 48).data, m = []; if (!d || !d.length) return null;
      for (var y = 0; y < G; y++) for (var x = 0; x < G; x++) { var n = 0; for (var k = 0; k < 4; k++) if (d[((y * 2 + (k >> 1)) * 48 + x * 2 + (k & 1)) * 4 + 3] > 0) n++; m.push(n > 1 ? 1 : 0); }
      return m;
    } catch (e) { return null; }
  }
  function putItem(i) {
    item = i; mask = itemMask(i); if (!mask || !mask.some(function (v) { return v; })) { mask = []; for (var y = 0; y < G; y++) for (var x = 0; x < G; x++) mask.push(Math.hypot(x - 11.5, y - 11.5) < 10 ? 1 : 0); }
    dirt = []; hurt = new Uint8Array(G * G); total0 = 0;
    for (var j = 0; j < G * G; j++) {
      var a = j % G, b = j / G | 0, nb = mask[j] || a > 0 && mask[j - 1] || a < G - 1 && mask[j + 1] || b > 0 && mask[j - G] || b < G - 1 && mask[j + G];
      var v = !nb ? 0 : 2 + (rnd(j * 3 + i * 101) % 3 ? 1 : 0) + (Math.sin(a * .7 + i) + Math.cos(b * .8 + i * 2) > .9 ? 1 : 0); dirt.push(v); total0 += v;
    }
    state = 1; dropT = 14; card = 0; opened = false; DS.buzz(30);
  }
  function clean() { var s = 0; for (var i = 0; i < dirt.length; i++) s += dirt[i]; return 1 - s / total0; }
  function scratch() { var s = 0, n = 0; for (var i = 0; i < mask.length; i++) { n += mask[i]; if (hurt[i] > 7 && mask[i]) s++; } return s / n; }
  function rub(x, y) {
    if (state !== 1 || dropT > 4) return;
    if (!opened) { opened = true; order(5, 1); }
    brush.x = x; brush.y = y; brush.t = 6;
    var cx = (x - IX) / 4, cy = (y - IY) / 4, did = 0, bad = 0;
    for (var j = 0; j < G * G; j++) {
      var d = Math.hypot(j % G + .5 - cx, (j / G | 0) + .5 - cy); if (d > 2.4) continue;
      if (dirt[j] > 0) { dirt[j]--; did++; if (rnd(j + t) % 4 === 0 && bits.length < 50) bits.push({ x: IX + (j % G) * 4, y: IY + (j / G | 0) * 4, vx: (Math.random() - .5) * 3, vy: -1 - Math.random() * 2, c: rnd(j) % 2 ? C.ink : C.ink2, t: 22 }); }
      else if (mask[j] && d < 1.3) { if (hurt[j] < 250) hurt[j]++; if (hurt[j] === 8) bad++; }
    }
    if (did) DS.buzz(6); if (bad) { DS.buzz(35); note = J("こすりすぎ!", "TOO ROUGH!"); noteT = 40; }
    if (clean() > .965) finish();
  }
  function finish() {
    if (state !== 1) return; var c = clean(), s = scratch(); if (c < .5) { note = J("まだ どろだらけ", "STILL MUDDY"); noteT = 40; return; }
    stars = c > .96 && s < .05 ? 3 : c > .85 && s < .16 ? 2 : 1; state = 2; card = 0; for (var j = 0; j < dirt.length; j++) dirt[j] = 0; DS.buzz(60);
    order(2, item, stars);
  }
  function pending() { if (!S) return -1; if (S.fst && S.last < 36 && S.cat[S.last] === 1) return S.last; for (var i = 0; i < 36; i++) if (S.cat[i] === 1) return i; return -1; }
  function drawItem(i, x, y, z, dim) { if (dim) { g.globalAlpha = .28; } g.drawImage(DS.img.items, i % 8 * 48, (i / 8 | 0) * 48, 48, 48, x, y, 48 * z, 48 * z); g.globalAlpha = 1; }
  function star(x, y, on) { g.globalAlpha = on ? 1 : .25; g.drawImage(DS.img.parts, 64, 112, 16, 16, x, y, 16, 16); g.globalAlpha = 1; }
  function drawTable() {
    g.drawImage(DS.img.p_table, 0, 0);
    var fl = (t >> 2) % 3; px(23, 4 - fl, 3, 8 + fl, C.gold); px(24, 2 - fl, 1, 4, C.paper); px(23, 9, 3, 3, C.white);
    if (item < 0 && state !== 2) { var p = pending(); if (p >= 0) putItem(p); }
    if (item >= 0) {
      var dy = dropT > 4 ? -(dropT - 4) * (dropT - 4) * 1.6 : dropT % 2 ? 1 : 0; if (dropT) dropT--;
      // 影
      g.globalAlpha = .5; if (state !== 2) { px(IX + 14, IY + 90, 72, 5, C.k); px(IX + 6, IY + 92, 88, 3, C.k); } g.globalAlpha = 1;
      drawItem(item, IX, IY + dy - (state === 2 ? card * 2 : 0), 2);
      if (state === 1) for (var j = 0; j < G * G; j++) {
        var X = IX + j % G * 4, Y = IY + (j / G | 0) * 4 + dy, d = dirt[j];
        if (d) { var e = rnd(j * 7); px(X, Y, 4, 4, d > 3 ? C.gray2 : d > 1 ? C.ink : C.ink2); if (d > 3) { px(X, Y, 4, 1, C.gray); px(X + 3, Y + 1, 1, 3, C.k); } else { px(X + e % 3, Y + e % 4, 1, 1, d > 1 ? C.ink2 : C.gold); if (e % 5 === 0) px(X + 1, Y + 2, 2, 1, C.k); } }
      }
      for (j = 0; j < G * G; j++) if (hurt[j] > 7 && mask[j]) { var hx = IX + j % G * 4, hy = IY + (j / G | 0) * 4 + dy; px(hx, hy + 3, 1, 1, C.white); px(hx + 1, hy + 2, 1, 1, C.white); px(hx + 2, hy + 1, 1, 1, C.gray); px(hx + 3, hy, 1, 1, C.gray); }
    }
    bits = bits.filter(function (b) { b.x += b.vx; b.y += b.vy; b.vy += .35; px(b.x, b.y, 2, 2, b.c); return --b.t > 0; });
    if (state === 1) {
      var c = clean(); TC(J("みがく", "CLEAN"), 277, 24, C.ink);
      for (var k = 0; k < 10; k++) { px(262, 128 - k * 9, 30, 7, k < Math.floor(c * 10.4) ? C.gold : C.ink2); if (k < Math.floor(c * 10.4)) px(263, 128 - k * 9, 28, 2, C.paper); }
      px(248, 146, 58, 34, C.ink); px(249, 147, 56, 32, c > .5 ? C.red : C.ink2); px(249, 147, 56, 2, c > .5 ? C.red2 : C.gold); TC(J("できた", "DONE"), 277, 160, C.white); DS.hit("done", 244, 142, 68, 44);
      if (!brush.t) { brush.x += (188 - brush.x) * .2; brush.y += (46 - brush.y) * .2; } else brush.t--;
      var wob = brush.t ? ((t & 1) ? 2 : -2) : 0; g.drawImage(DS.img.parts, 0, 44, 24, 42, brush.x - 12 + wob, brush.y - 38, 24, 42);
      if (noteT > 0) label(note, 143, 170);
      else if (!opened) label(J("ゆびで どろを おとす", "RUB OFF THE MUD"), 143, 170);
      DS.hit("rub", 56, 10, 176, 172);
    } else if (state === 2) {
      card = Math.min(20, card + 1); var cy = 200 - card * 4.5 | 0; sheet(26, cy, 268, 92);
      TC(J(HD.items[item][0], HD.items[item][1]), 160, cy + 16, C.red);
      for (k = 0; k < 3; k++) if (card > 8 + k * 4) star(130 + k * 20, cy + 26, k < stars);
      HD.desc[item][en() ? 1 : 0].split("\n").forEach(function (l, i) { T(l, 40, cy + 56 + i * 16, C.ink); }); px(247, cy + 37, 5, 1, C.ink); px(249, cy + 35, 1, 5, C.ink); T([30, 80, 200][stars - 1], 256, cy + 34, C.ink);
      DS.hit("card", 0, 0, 320, 204); noteT = 0;
    } else { label(J("ほりだしものを まっている", "WAITING FOR A FIND"), 143, 98); for (k = 0; k < 6; k++) star(94 + k * 17, 112, S && S.got >> k & 1); }
  }
  function sheet(x, y, w, h) { px(x + 3, y + 3, w, h, C.k); px(x, y, w, h, C.ink2); px(x + 1, y + 1, w - 2, h - 2, C.paper); px(x + 4, y + 4, w - 8, 1, C.gold); px(x + 4, y + h - 5, w - 8, 1, C.gold); px(x + 4, y + 4, 1, h - 8, C.gold); px(x + w - 5, y + 4, 1, h - 8, C.gold); }
  function label(s, x, y) { var w = DS.textW(s); px(x - w / 2 - 5, y - 10, w + 10, 20, C.k); px(x - w / 2 - 4, y - 9, w + 8, 18, C.ink); TC(s, x, y, C.paper); }

  // ---------------------------------------------------------------- たな（図鑑）
  var shelf = 0, zoom = -1;
  function drawShelf() {
    g.drawImage(DS.img.p_shelf, 0, 0); var nm = HD.layers[shelf][en() ? 1 : 0]; TC(nm, 160, 10, C.paper);
    var n = 0; for (var i = 0; i < 6; i++) {
      var id = shelf * 6 + i, st = S ? S.cat[id] : 0, x = 34 + (i % 3) * 100, y = 39 + (i / 3 | 0) * 76;
      if (st) { n++; g.globalAlpha = .5; px(x + 4, y + 47, 42, 2, C.k); g.globalAlpha = 1; drawItem(id, x, y, 1); if (st === 1) { for (var j = 0; j < 40; j++) px(x + 6 + rnd(j * 3 + id) % 36, y + 6 + rnd(j * 5 + id) % 38, 3, 3, rnd(j) % 2 ? C.ink : C.ink2); } else for (j = 0; j < st - 1; j++) g.drawImage(DS.img.parts, 64, 112, 16, 16, x + 44, y - 4 + j * 13, 16, 16); }
      else { px(x + 8, y + 46, 32, 2, C.k); T("?", x + 20, y + 24, C.cy); }
      DS.hit("item:" + id, x - 12, y - 10, 76, 66);
    }
    [["<", 0, 20], [">", 1, 300]].forEach(function (a) { px(a[2] - 13, 176, 26, 26, C.ink); px(a[2] - 12, 177, 24, 24, C.gold); px(a[2] - 12, 177, 24, 2, C.paper); for (var k = 0; k < 8; k++) px(a[2] + (a[1] ? 4 - k : k - 4), 189 - k, 2, k * 2 + 1, C.ink); });
    DS.hit("sl", 0, 168, 50, 38); DS.hit("sr", 270, 168, 50, 38);
    for (var r = 0; r < 6; r++) { var on = S && S.relic >> r & 1; if (r === shelf) px(63 + r * 34, 178, 26, 25, C.gold); px(64 + r * 34, 179, 24, 23, C.k); g.globalAlpha = on ? 1 : .25; g.drawImage(DS.img.items, (36 + r) % 8 * 48, ((36 + r) / 8 | 0) * 48, 48, 48, 64 + r * 34, 178, 24, 24); g.globalAlpha = 1; DS.hit("page:" + r, 60 + r * 34, 174, 32, 32); }
    if (zoom >= 0) {
      px(0, 0, W, 206, "rgba(0,0,0,.55)"); sheet(26, 18, 268, 166); drawItem(zoom, 112, 24, 2); TC(HD.items[zoom][en() ? 1 : 0], 160, 132, C.red); if (S.cat[zoom] > 1) for (i = 0; i < 3; i++) star(216 + i * 18, 40, i < S.cat[zoom] - 1);
      HD.desc[zoom][en() ? 1 : 0].split("\n").forEach(function (l, i) { T(l, 40, 152 + i * 16, C.ink); }); DS.hit("unzoom", 0, 0, 320, 206);
    }
  }

  // ---------------------------------------------------------------- からくり
  var rot = [0, 0, 0], grab = null;
  function lamp(x, y, on, c) { px(x - 5, y - 5, 10, 10, C.k); px(x - 4, y - 4, 8, 8, on ? c : C.ink); if (on) px(x - 3, y - 3, 3, 3, C.white); }
  function drawGear() {
    g.drawImage(DS.img.p_gear, 0, 0); var L = S ? S.layer : -1, i;
    var plate = function (s, y) { px(60, y - 10, 200, 20, C.k); px(61, y - 9, 198, 18, C.ink); TC(s, 160, y, C.paper); };
    if (S && playing() && L === 1) {
      plate(J("すいもん", "WATER GATES"), 26);
      for (i = 0; i < 3; i++) {
        var on = S.valve >> i & 1, want = on ? 1 : 0; rot[i] += (want * 4 - rot[i]) * .12; var ph = Math.floor(rot[i] * 3) & 3;
        g.drawImage(DS.img.parts, 32 + ph * 64, 44, 64, 64, 22 + i * 72, 60, 64, 64); lamp(54 + i * 72, 142, on, C.gold); TC(String(i + 1), 54 + i * 72, 156, C.white); DS.hit("valve:" + i, 18 + i * 72, 52, 70, 118);
      }
      gauge(262, 48, (96 - S.liq) / 96, (96 - S.liqt) / 96, C.blue, C.blue2, (S.y + 20) / 768);
    } else if (S && playing() && L === 4) {
      plate(J("ねつの けい", "HEAT"), 26); gauge(60, 48, S.heat / 100, S.heat / 100, C.red, C.gold, -1); gauge(250, 48, (96 - S.liq) / 96, (96 - S.liqt) / 96, C.red, C.gold, (S.y + 20) / 768);
      TC(J("からだの あつさ", "BODY HEAT"), 72, 182, C.white); TC(J("ようがん", "LAVA"), 262, 182, C.white);
      sheet(98, 70, 130, 70); (S.liqt < S.liq ? J("ようがんが\nあがってくる!\nうえへ!", "LAVA RISING!\nCLIMB!") : S.heat > 60 ? J("あつい!\nみずぶくろを\nわろう", "TOO HOT!\nBREAK A\nWATER SAC") : J("みずぶくろで\nからだが\nひえる", "WATER SACS\nCOOL YOU")).split("\n").forEach(function (l, i) { TC(l, 163, 90 + i * 16, S.heat > 60 || S.liqt < S.liq ? C.red : C.ink); });
    } else if (S && playing() && L >= 2) {
      plate(J("とびらと モグ", "DOORS AND MOG"), 26); var nd = L === 2 ? 2 : L === 5 ? 3 : 0;
      for (i = 0; i < nd; i++) { var op = S.goal >> i & 1; px(40 + i * 52, 52, 38, 52, C.k); px(42 + i * 52, 54, 34, 48, op ? "#200c00" : C.ink2); if (!op) { px(46 + i * 52, 58, 26, 40, C.gold); px(50 + i * 52, 62, 18, 32, C.ink2); px(56 + i * 52, 74, 6, 6, C.red); } lamp(59 + i * 52, 114, op, C.ph); }
      g.drawImage(DS.img.parts, 160, 112, 16, 16, 214, 56, 48, 48); DS.hit("whistle", 200, 46, 80, 70); TC(S.ms ? J("ふえで よぶ", "CALL BACK") : J("モグは かばんの なか", "MOG IS IN THE BAG"), 226, 122, C.white);
      if (!nd) TC(J("この そうに とびらは ない", "NO DOORS HERE"), 118, 80, C.white);
      sheet(24, 134, 272, 30); T(J("ちずの ふえを えらんで せんを かくと すすむ", "PICK THE WHISTLE, DRAW A PATH"), 32, en() ? 146 : 152, C.ink);
    } else { plate(J("からくり", "GADGETS"), 26); TC(J("この そうに しかけは ない.", "NOTHING TO TURN HERE."), 160, 80, C.white); TC(J("したの そうで つかえる.", "WAIT FOR DEEPER LAYERS."), 160, 104, C.white); g.drawImage(DS.img.parts, 32 + (t >> 4 & 3) * 64, 44, 64, 64, 128, 112, 64, 64); }
    btn("save", 20, 172, 76, J("ほぞん", "SAVE")); btn("lang", 226, 172, 76, J("ENGLISH", "にほんご"));
    if (noteT > 0) label(note, 160, 186);
  }
  function btn(id, x, y, w, s) { if (S && playing() && (S.layer === 4)) { if (id === "save") return; if (id === "lang") return; } px(x, y, w, 20, C.k); px(x + 1, y + 1, w - 2, 18, C.ink2); px(x + 1, y + 1, w - 2, 2, C.gold); TC(s, x + w / 2, y + 9, C.white); DS.hit(id, x, y - 4, w, 28); }
  function gauge(x, y, v, want, c, c2, me) {
    px(x - 2, y - 2, 28, 128, C.k); px(x - 1, y - 1, 26, 126, C.gold); px(x + 2, y + 2, 20, 120, "#00100c"); var h = Math.round(120 * Math.max(0, Math.min(1, v)));
    px(x + 2, y + 122 - h, 20, h, c); if (h) px(x + 2, y + 122 - h, 20, 2, c2); for (var k = 0; k < 4; k++) if (h > 10) px(x + 5 + k * 4, y + 121 - ((t + k * 23) % h), 2, 2, c2);
    px(x + 4, y + 4, 2, 116, "rgba(255,255,255,.45)"); var wy = y + 122 - Math.round(120 * want); px(x + 22, wy - 1, 8, 3, C.white); if (me >= 0) { var my = y + 2 + 120 * me | 0; px(x - 10, my - 2, 8, 5, C.gold); px(x - 8, my + 3, 4, 3, C.red); }
  }

  // ---------------------------------------------------------------- 全体
  var tabUp = [0, 0, 0, 0, 0];
  function drawTabs() {
    // 道具の頭がポケットからのぞく
    g.save(); g.beginPath(); g.rect(0, 190, W, 50); g.clip();
    for (var i = 0; i < 5; i++) {
      tabUp[i] += ((i === page ? 7 : 0) - tabUp[i]) * .35; var al = i === 2 && S && S.fst === 1 || i === 2 && pending() >= 0 && page !== 2 || i === 0 && S && S.dark && page !== 0 && !glowAny();
      var y = 209 - tabUp[i] - (al && (t >> 3) & 1 ? 3 : 0); g.drawImage(DS.img.parts, i * 64, 0, 64, 42, i * 64, y, 64, 42);
    }
    g.restore();
    g.drawImage(DS.img.p_gear, 0, 226, W, 14, 0, 228, W, 12);
    var N = [J("おんぱ", "SONAR"), J("ちず", "MAP"), J("かんてい", "CLEAN"), J("たな", "SHELF"), J("からくり", "GEAR")];
    for (i = 0; i < 5; i++) { TC(N[i], i * 64 + 32, 231, i === page ? C.white : C.gold); DS.hit("tab:" + i, i * 64, 204, 64, 36); }
  }
  function glowAny() { for (var i = 0; i < glow.length; i += 3) if (glow[i] > .2) return true; return false; }
  function go(p) { if (page === 2 && p !== 2 && opened && state === 1) { order(5, 0); opened = false; } page = p; zoom = -1; path = []; drag = null; DS.buzz(10); }

  function update(V, first) {
    var n = read(V.state); if (!n) { S = null; return; }
    var a = V.state; prev = S; S = n; openBook();
    if (S.layer !== layer || prev && prev.scene !== 2 && prev.scene !== 4 && prev.scene !== 3 && prev.scene !== 8 && S.scene === 2 && prev.scene !== 6 || prev && prev.sid !== S.sid) { layer = S.layer; cells.fill(0); known.fill(0); glow.fill(0); pings = []; path = []; loadSeen(); evSeen = S.evh; shelf = layer; }
    var ix = a[0x7F];
    if (ix < 12) { for (var i = 0; i < 128; i++) { var b = a[0x80 + i], o = ix * 256 + i * 2; cells[o] = b >> 4; cells[o + 1] = b & 15; } known[ix] = 1; }
    if (evSeen >= 0) { var d = S.evh - evSeen & 255; if (d > 4) d = 4; for (i = d; i > 0; i--) { var j = S.evh - i & 3; cells[a[0x59 + j] * MW + a[0x55 + j]] = a[0x5D + j]; } }
    evSeen = S.evh;
    if (S.scene === 4 && S.fst === 1 && (!prev || prev.fst !== 1)) { page = 2; state = 0; item = -1; if (S.last < 36 && S.cat[S.last] === 1) putItem(S.last); }
    if (state === 1 && item >= 0 && S.cat[item] > 1) { stars = S.cat[item] - 1; state = 2; card = 0; }   // 上のボタンで みがいた
    if (S.scene === 0 || S.scene === 1) { item = -1; state = 0; }
    // 初めての起動（本人が言葉を選んでいない）：端末の設定を上のゲームに伝える
    if (!(S.flags & 3) && !wait && !box.length && t - askLang > 20) { askLang = t; order(6, DS.lang === "ja" ? 0 : 1, 1); }
    mail(); moleWait();
  }
  function step() {
    t++; if (noteT > 0) noteT--; stepSonar(); if (S && layer >= 0) stepMap();
    if (path.length - 1 > sent && ++idleT > 12) flushMole(true);
    if (saveT > 0 && --saveT === 0 && book) DS.save(bookKey, book);
  }
  var last = 0, askLang = -99;
  function draw(gg) {
    g = gg; var now = (window.performance && performance.now) ? performance.now() : 0, n = last && now ? Math.max(1, Math.min(4, Math.round((now - last) / 33))) : 2; last = now; while (n--) step();
    [drawSonar, drawMap, drawTable, drawShelf, drawGear][page](); drawTabs();
    if (!S && !DS.connected) label(J("ゲームを まっている...", "WAITING FOR THE GAME..."), 160, 96);
  }
  function tap(id, x, y) {
    if (!id) return; var a = id.split(":"), n = +a[1];
    if (a[0] === "tab") return go(n);
    if (id === "ping" && S) return ping(S.cx, S.cy);
    if (id === "dial" && S) { var dx = (x - SX) / CELL, dy = (y - SY) / CELL; if (Math.hypot(dx, dy) < 8.6) ping(Math.floor((S.x + 8) / 16 + dx), Math.floor((S.y + 14) / 16 + dy)); return; }
    if (a[0] === "tool") { tool = n; path = []; drag = null; return; }
    if (id === "paper") { mapTap(x, y); down = "paper"; return; }
    if (id === "rub") { rub(x, y); down = "rub"; return; }
    if (id === "done") return finish();
    if (id === "card") { if (card > 14) { state = 0; item = -1; var p = pending(); if (p < 0 && S && S.scene === 8) order(5, 0); opened = false; } return; }
    if (id === "sl") { shelf = (shelf + 5) % 6; return; } if (id === "sr") { shelf = (shelf + 1) % 6; return; } if (a[0] === "page") { shelf = n; return; }
    if (a[0] === "item") { if (S && S.cat[n] === 1) { go(2); putItem(n); } else if (S && S.cat[n]) zoom = n; return; }
    if (id === "unzoom") { zoom = -1; return; }
    if (a[0] === "valve") { DS.buzz(30); return order(3, n); }
    if (id === "whistle") { path = []; return order(8); }
    if (id === "save") return order(7, 0, 0, 0, function (r) { note = r ? J("いまは できない", "NOT NOW") : J("ほぞんした", "SAVED"); noteT = 50; });
    if (id === "lang") return order(6, S && S.lang ? 0 : 1);
  }
  // 指をすべらせる操作（鑑定・線・水門）は自分で受ける
  var down = null, lp = null;
  function init() {
    var cv = document.getElementById("c");
    function pos(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; }
    cv.addEventListener("pointermove", function (e) {
      if (!down) return; var p = pos(e), q = lp || p, n = Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 7));
      for (var i = 1; i <= n; i++) { var x = q[0] + (p[0] - q[0]) * i / n, y = q[1] + (p[1] - q[1]) * i / n; if (down === "rub") rub(x, y); else if (down === "paper") mapTap(x, y); }
      lp = p; e.preventDefault();
    });
    cv.addEventListener("pointerdown", function (e) { lp = pos(e); try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
    var up = function () { if (drag && drag.mole) flushMole(true); down = null; drag = null; lp = null; };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    if (window.requestAnimationFrame && !DS.q.get("script") && !DS.q.get("mock") && !DS.q.get("data")) { var k = 0; (function f() { if (++k & 1) DS.redraw(); requestAnimationFrame(f); })(); }
  }
  // 試験台（tools/harness.js）は pointerdown しか流せないので，指を離す合図を出せるようにしておく
  DS.dbg = function () { return { page: page, S: S, box: box.length, wait: !!wait, item: item, state: state, clean: item >= 0 && state === 1 ? clean() : 1, stars: stars, glow: glow.filter(function (v) { return v > .1; }).length, seen: seen.reduce(function (a, b) { return a + b; }, 0), cells: Array.from(cells), lines: lines.length, marks: marks.length, path: path.length, needle: needle, tool: tool }; };
  DS.lift = function () { if (drag && drag.mole) flushMole(true); down = null; drag = null; };
  DS.start({ w: W, h: H, font: { rows: HD.rows, daku: "above", dakuIdx: HD.daku, handakuIdx: HD.han, alias: { "　": " " } },
    assets: { font: "assets/font.png", items: "assets/items.png", parts: "assets/parts.png", p_sonar: "assets/p_sonar.png", p_map: "assets/p_map.png", p_table: "assets/p_table.png", p_shelf: "assets/p_shelf.png", p_gear: "assets/p_gear.png" },
    init: init, update: update, draw: draw, tap: tap });
})();
