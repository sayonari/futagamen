/* パネルでポン 2画面目：パネルと ようせいの絵は，遊んでいるゲームの VRAM から写す．ゲームへの書き込みは しない
 *  あそぶ … 盤面の写し，てがかり（3 段階），つぎに せり上がる列，勢い．VS では あいての盤面・れんさ・とどく おじゃま
 *  パズル … いまの盤面から解き方を計算（3 段階），解いた問題の表
 *  けいこ … れんさの見本を動かす帳面．自分でも動かせる
 *  きろく … れんさ・どうじけし・スコア・VS
 *  あいことば … パスワードの控えと，出会った ようせいの絵
 * 盤面 $7E17B0：12 段×8 列×2 バイト（使うのは左 6 列）＋つぎの列．1 赤 2 緑 3 水 4 黄 5 紫 6 青 7 びっくり，$04xx おじゃま，上の桁は動いている印．$7E0DB0：同じ並びの状態（$20＝そろった） */
(function () {
  "use strict";
  var K = window.DK, SV = window.SV, TABS = ["あそぶ", "パズル", "けいこ", "きろく", "あいことば"], tab = +(DS.q.get("tab") || 0);
  var INK = "#4a1858", PINK = "#e83890", BLUE = "#2868d8", CREAM = "#fff8f0", RGB = ["#000", "#f02838", "#18c030", "#20d0e0", "#f8d818", "#b838f0", "#3060f8", "#a0a0a0"];
  var MODES = ["エンドレス", "スコアアタック", "ステージクリア", "パズル", "VS"], LV = ["EASY", "NORMAL", "HARD"];
  var NAMES = ["リップ", "ウインディ", "ティアナ", "エリアス", "フレア", "セレン"], SKY = [["#f8c850", "#f890b8"], ["#70a8f0", "#d8c8f8"], ["#287848", "#103820"], ["#a060c0", "#40c8b8"], ["#f08030", "#601838"], ["#182878", "#6858b8"]];
  function blank() { return { chain: [0, 0, 0, 0, 0, 0, 0], combo: [0, 0, 0, 0, 0], bestC: 0, bestN: 0, act: 0, bestA: 0, panels: 0, pace: 0, score: [[0, 0, 0], [0, 0, 0]], long: 0, stage: 0, win: 0, lose: 0, vs: [0, 0, 0], sol: {}, extra: false, pw: {}, pref: 0 }; }
  var save = Object.assign(blank(), DS.load("panepon_ds", {})), pics = Object.assign({ face: {}, art: null }, DS.load("panepon_pics", {})), dirty = 0;      // 絵は大きいので 記録とは別に残す
  function keepPics() { DS.save("panepon_pics", pics); }
  function persist() { dirty = 0; DS.save("panepon_ds", save); }
  function touch() { if (!dirty) dirty = DS.tick + 30; }
  var age = 0, msg = "", msgT = 0, P = null, me = null, rival = null, lev = 0, pick = null, hint = null, hintKey = "", hintN = 0, chain = { peak: 0, act: false, t: 0, n: 0 }, pace = { list: [], t: -1, hist: [] }, inc = [], garb = 0, prevMe = null, prevHe = null, rpeak = 0, pop = { s: "", t: 0 }, wasMode = -1, lastW = null;
  function say(s) { msg = s; msgT = 40; }
  function w16(b, o) { return b[o] | b[o + 1] << 8; }

  // ---- いまの盤面 ----  c[i] 色（WALL＝おじゃま など），raw，mk 状態，next つぎの列
  function grid(V, o) {
    var b = V.bd, m = V.mk; if (!b || b.length < 464 || !m || m.length < 448) return null; var g = { c: [], show: [], busy: 0, bad: [], hot: [], next: [], n: 0, top: 12 }, y, x;
    for (y = 0; y < 12; y++) for (x = 0; x < 6; x++) {
      var i = o + y * 16 + x * 2, v = w16(b, i), s = m[i] | m[i + 1] << 8, lo = v & 255, hi = v >> 8, gb = (hi & 4) > 0; if (lo === 255) return null;
      var moving = v && !gb && ((hi & 0x7F) > 0 || (s & 255) === 0x20 || (s & 0x40) > 0);
      g.hot.push((s & 255) === 0x20 && !gb); g.bad.push(gb ? lo || 1 : 0); g.show.push(gb ? 0 : lo > 7 ? 0 : lo); g.c.push(!v ? 0 : gb || moving || lo > 7 || lo < 1 ? SV.WALL : lo); if (moving || hi & 0x13) g.busy++; if (v) { g.n++; if (y < g.top && !gb) g.top = y; }
    }
    for (x = 0; x < 6; x++) { v = w16(b, o + 192 + x * 2); lo = v & 255; g.next.push((v & 0x2000) && lo > 0 && lo < 8 ? lo : 0); }
    return g;
  }
  function playing(V) { return V.st === 4 && V.sub === 0 && !V.demo; }

  // ---- てがかり ----
  function choose(V) {
    if (!hint || !hint.done) return null; var L = hint.out, cx = V.cx - 1, cy = V.cy - 3, f = save.pref; if (!L.length) return null;
    function val(h) { var d = Math.abs((h.i / 6 | 0) - cy) + Math.abs(h.i % 6 - cx); return f === 1 ? h.cnt[0] * 1000 + h.n * 50 - d : f === 2 ? (h.hit ? 5000 : 0) + h.n * 200 + h.sum * 5 - d * 60 : h.n * 1000 + h.sum * 10 - d; }
    return L.reduce(function (a, b) { return val(b) > val(a) ? b : a; });
  }
  function think(V) {
    if (!me) { hint = null; pick = null; hintKey = ""; return; } var k = me.c.join(""); if (k !== hintKey) { hintKey = k; hint = SV.Hinter(Uint8Array.from(me.c), me.bad, 1); hintN = age; }
    if (hint && !hint.done) { hint.run(5); if (hint.done) pick = choose(V); } else if (hint && hint.done && !hint.out.length && lev) { if (!hint.two) hint.two = SV.Pair(Uint8Array.from(me.c), 1); if (!hint.two.done) hint.two.run(9); pick = hint.two.done ? hint.two.out : null; }
  }
  function risen() { if (!me || !me.next.every(function (c) { return c; })) return 0; for (var x = 0; x < 6; x++) if (me.c[x]) return 0; var f = new Uint8Array(72), i; for (i = 6; i < 72; i++) f[i - 6] = me.c[i]; for (i = 0; i < 6; i++) f[66 + i] = me.next[i]; return SV.match(f); }
  var upKey = "", upN = 0;
  function upcoming() { if (!me) return 0; var k = hintKey + me.next.join(""); if (k !== upKey) { upKey = k; upN = risen(); } return upN; }

  // ---- パズル ----
  var pz = { id: 0, ask: 0, key: "", sol: null, used: false, left: 0, used1: 0 };
  function puzzle(V) {
    if (V.mode !== 3 || V.men === 2) { pz.id = 0; pz.ask = 0; pz.sol = null; return; }
    if (playing(V) && V.pz > 0 && V.pz <= 120 && me) {
      if (pz.id !== V.pz || V.left > pz.left && me.n) { if (pz.id !== V.pz) pz.used = false; pz.id = V.pz; if (pz.ask < 3) pz.ask = 0; if (V.pz > 60) save.extra = true; } if (V.left !== pz.left && pz.ask && pz.ask < 3) pz.ask = 0; pz.left = V.left;
      var k = me.c.join("") + V.left; if (pz.ask && me.busy === 0 && k !== pz.key) { pz.key = k; pz.sol = SV.Solver(me.c, V.left); } if (pz.sol && !pz.sol.done) pz.sol.run(14);
      pz.run = true;
    } else if (V.st === 5 && V.sub >= 0xB && V.sub <= 0x10 && pz.run && pz.id && me && !me.n) { pz.run = false; var q = pz.used ? 1 : 2; if (!(save.sol[pz.id] >= q)) { save.sol[pz.id] = q; persist(); } pz.ask = 0; pz.sol = null; } else if (V.st !== 5 && V.st !== 4) pz.sol = null;
  }

  // ---- 記録 ----
  var sess = null;
  function record(V) {
    var on = playing(V) && V.men < 2, i, n;
    if (!on) {
      if (sess && V.st === 5 && !V.demo) { finish(V); } if (V.st !== 4) { sess = null; prevMe = null; prevHe = null; inc = []; garb = 0; } chain.peak = 0; chain.act = false; return;
    }
    var key = V.mode + ":" + V.lv, t = V.min * 60 + V.sec; if (!sess || sess.key !== key || t < sess.t - 2) { sess = { key: key, t: t, mode: V.mode, lv: V.lv, w1: V.w1, w2: V.w2, score: 0 }; pace = { list: [], t: t, hist: [] }; prevMe = null; chain.peak = 0; } sess.t = t; sess.score = V.scoreh * 65536 + V.score;
    if (V.mode === 2) { var s = V.rd * 10 + V.sg; if (V.rd > 0 && V.rd < 10 && V.sg > 0 && V.sg < 10 && s > save.stage) { save.stage = s; touch(); } } if (V.mode === 4 && V.men === 1 && V.lv < 3 && V.vsst + 1 > save.vs[V.lv]) { save.vs[V.lv] = V.vsst + 1; touch(); }
    if (!me) return;
    // 新しくそろった枚数
    if (prevMe) { n = 0; for (i = 0; i < 72; i++) if (me.hot[i] && !prevMe.hot[i]) n++; if (n >= 3) { save.panels += n; pace.list.push([t, n]); if (n > 3) { save.combo[Math.min(n, 8) - 4]++; if (n > save.bestN) { save.bestN = n; if (n > 4) bang(n + "こ どうじけし！"); } else if (n > 4) bang(n + "こ どうじけし！"); } touch(); } }
    if (V.ch1 > 0) { if (V.ch1 > chain.peak) { chain.peak = V.ch1; chain.t = DS.tick; } if (prevMe && swapped(V)) chain.act = true; } else { if (chain.peak) chainEnd(); if (me.hot.some(Boolean)) { if (prevMe && swapped(V)) chain.act = true; } else chain.act = false; }
    prevMe = me;
    while (pace.list.length && pace.list[0][0] < t - 30) pace.list.shift(); var sum = pace.list.reduce(function (a, b) { return a + b[1]; }, 0); pace.now = Math.round(sum * 60 / Math.max(15, Math.min(30, t || 1))); if (V.mode !== 3 && t >= 30 && pace.now > save.pace) { save.pace = pace.now; touch(); } if (t >= pace.t + 5) { pace.t = t; pace.hist.push(pace.now); if (pace.hist.length > 24) pace.hist.shift(); }
    if (V.mode === 4) versus(V, t); else { rival = null; }
  }
  function swapped(V) { var b = V.bd; for (var i = 0; i < 72; i++) if (b[(i / 6 | 0) * 16 + i % 6 * 2 + 1] & 1) return true; return false; }
  function chainEnd() { var n = chain.peak + 1; save.chain[Math.min(n, 8) - 2]++; if (chain.act) { save.act++; if (n > save.bestA) save.bestA = n; } bang(n + " れんさ！"); if (n > save.bestC) { save.bestC = n; if (n > 2) say("さいこう きろく！ " + n + " れんさ"); } chain.peak = 0; chain.act = false; persist(); }
  function bang(s) { pop = { s: s, t: 30 }; }
  function finish(V) {
    var s = sess; sess = null; if (s.mode < 2 && s.lv < 3) { if (s.score > save.score[s.mode][s.lv]) { save.score[s.mode][s.lv] = s.score; say("ハイスコア！ " + s.score); } if (s.mode === 0 && s.t > save.long) save.long = s.t; } persist();
  }
  function wins(V) { var on = V.mode === 4 && V.men === 1 && !V.demo && (V.st === 4 || V.st === 5); if (on && lastW) { if (V.w1 === lastW[0] + 1) { save.win++; persist(); } if (V.w2 === lastW[1] + 1) { save.lose++; persist(); } } lastW = on ? [V.w1, V.w2] : null; }
  // VS：あいてが 4 こ以上を同時に消す → 幅（枚数−1）の おじゃま，れんさ → 幅 6 で（れんさ−1）段
  function versus(V, t) {
    rival = grid(V, 256); if (!rival) return; var i, n = 0; if (prevHe) { for (i = 0; i < 72; i++) if (rival.hot[i] && !prevHe.hot[i]) n++; if (n > 3) inc.push({ w: Math.min(6, n - 1), h: 1, t: t }); } prevHe = rival;
    if (V.ch2 > rpeak) rpeak = V.ch2; if (!V.ch2 && rpeak) { inc.push({ w: 6, h: rpeak, t: t }); rpeak = 0; }
    n = me.bad.filter(Boolean).length; var d = n - garb; garb = n; while (d > 0 && inc.length) { var k = 0; for (i = 0; i < inc.length; i++) if (inc[i].w * inc[i].h === d) { k = i; break; } var q = inc.splice(k, 1)[0]; lastGot = q; d -= q.w * q.h; } inc = inc.filter(function (q) { return t - q.t < 25; }).slice(-6);
  }
  var lastGot = null;

  // ---- パスワード ----  ゲームの字の絵の番号 → 文字（人物の絵 $C0〜）．「PASSWORD」の 16 ドット下の 8 文字
  var CODE = "NXTA24HLDRZUIK3P76YB9ES5JGQ8CM1F?OVW", asked = false;
  function readPass() {
    if (asked) return; asked = true; DS.read(VR.OAM, 512, function (o) {
      asked = false; if (!o) return; var V = DS.V, L = [], i, by = {}; for (i = 0; i < 128; i++) { var q = { x: o[i * 4], y: o[i * 4 + 1], n: o[i * 4 + 2], a: o[i * 4 + 3] }; if (q.y > 0 && q.y < 224) (by[q.y] = by[q.y] || []).push(q); }
      for (var y in by) { var h = by[y].filter(function (q) { return q.n >= 0xE7 && q.n <= 0xED; }).sort(function (a, b) { return a.x - b.x; }).map(function (q) { return q.n; }); if (h.join() !== "231,232,233,233,234,235,236,237") continue; L = (by[+y + 16] || []).filter(function (q) { return q.n >= 0xC0 && q.n < 0xE4 && !(q.a & 1); }).sort(function (a, b) { return a.x - b.x; }); }
      if (L.length !== 8 || V.men === 2 || V.mode !== 2 && V.mode !== 3) return; var s = L.map(function (q) { return CODE[q.n - 0xC0]; }).join(""); if (s.indexOf("?") >= 0) return; keepPass(V, s);
    });
  }
  function keepPass(V, s) { var k = V.mode === 2 ? "st" : V.pz > 60 ? "ex" : "pz", at = V.mode === 2 ? V.rd * 10 + V.sg : Math.max(pz.id, V.pz), e = save.pw[k] || (save.pw[k] = {}); if (e.now && e.now[0] === s) return; e.now = [s, at]; if (!e.far || at >= e.far[1]) e.far = [s, at]; persist(); say("パスワードを ひかえました"); }

  // ---- 絵 ----
  var img = {}, busyArt = false, got = false, faceBusy = false;
  function load(u, cb) { if (!u || typeof Image === "undefined") return; var im = new Image(); im.onload = function () { cb(im); }; im.src = u; }
  function readArt() {      // パネル 6 色（背景の絵 $A0〜$B7，赤緑水黄は色 1，紫青は色 2）
    if (busyArt) return; busyArt = true; VR.many([[VR.VRAM + 0x5400, 768], [VR.PAL, 128], [VR.REG, 0x50]], function (a) {
      busyArt = false; if (!a || (a[2][0] & 143) !== 15 || (a[2][5] & 7) !== 2 || (a[2][11] & 15) !== 2 || !playing(DS.V)) return; var p = VR.pic(96, 16), pal = VR.rgb(a[1]), c, i; for (c = 0; c < 6; c++) for (i = 0; i < 4; i++) VR.sfc(p, a[0], 0, c * 4 + i | (c < 4 ? 1 : 2) << 10, 4, pal, c * 16 + (i & 1) * 8, (i >> 1) * 8);
      for (i = 0, c = 0; i < p.px.length; i++) if (p.px[i]) c++; if (c < 1400) return; got = true; var q = p.done(); img.panels = q; if (q.toDataURL) { var u = q.toDataURL(); if (u !== pics.art) { pics.art = u; keepPics(); } }
    });
  }
  function readFace(w) {
    if (faceBusy) return; faceBusy = true; VR.sfcBg(function (b) { if (!b) { faceBusy = false; return; } VR.sfcBg(function (f, info) {
      faceBusy = false; if (!f || !info || info.mode !== 2 || DS.V.world !== w || !playing(DS.V) || DS.V.mode === 4) return; var c = K.mk(76, 150), g = c.getContext("2d"); g.fillStyle = K.grad(g, 0, 0, 0, 150, SKY[w]); g.fillRect(0, 0, 76, 150); g.drawImage(b, 0, 66, 72, 150, 0, 0, 72, 150); g.drawImage(f, 0, 66, 76, 150, 0, 0, 76, 150); if (c.toDataURL) { pics.face[w] = c.toDataURL(); img["face" + w] = c; keepPics(); say(NAMES[w] + "の 絵を アルバムに はりました"); }
    }, 0); }, 1);
  }

  // ---- 値が届くたび ----
  function update(V, first) {
    age++; if (first) { sess = null; prevMe = prevHe = null; inc = []; chain.peak = 0; chain.act = false; rpeak = 0; garb = 0; lastW = null; pz.id = 0; pz.sol = null; pz.key = ""; }
    var show = (V.st === 4 || V.st === 5) && !V.demo; me = show ? grid(V, 0) : null; if (!show || V.mode !== 4) rival = null;
    think(V); record(V); puzzle(V); wins(V);
    if (playing(V)) { if (!got && age % 4 === 0) readArt(); if (V.mode < 4 && V.men < 2 && V.world < 6 && !pics.face[V.world] && V.sec > 1 && age % 10 === 5) readFace(V.world); }
    if ((V.mode === 2 || V.mode === 3) && (V.st === 4 || V.st === 5) && !V.demo && age % 8 === 3) readPass();
    var m = show ? V.mode : -1; if (m !== wasMode) { if (m === 3 && tab === 0) tab = 1; else if (m >= 0 && m !== 3 && tab === 1) tab = 0; wasMode = m; } if (dirty && DS.tick > dirty) persist();
  }

  // ---- 描く部品 ----
  function symbol(g, c, x, y, s) {      // 絵がまだ無いときの しるし
    g.beginPath(); var m = s / 2, r = s * 0.3, i; if (c === 1) { g.moveTo(x + m, y + s * 0.82); g.bezierCurveTo(x - s * 0.05, y + m, x + s * 0.2, y + s * 0.08, x + m, y + s * 0.36); g.bezierCurveTo(x + s * 0.8, y + s * 0.08, x + s * 1.05, y + m, x + m, y + s * 0.82); } else if (c === 2) g.arc(x + m, y + m, r, 0, 6.3); else if (c === 3 || c === 6) { var d = c === 3 ? 1 : -1; g.moveTo(x + m, y + m - r * d); g.lineTo(x + m + r, y + m + r * d); g.lineTo(x + m - r, y + m + r * d); } else if (c === 4) { for (i = 0; i < 10; i++) { var a = i * 0.6283 - 1.5708, q = i & 1 ? r * 0.5 : r * 1.15; g.lineTo(x + m + Math.cos(a) * q, y + m + Math.sin(a) * q); } } else if (c === 5) { g.moveTo(x + m, y + m - r * 1.1); g.lineTo(x + m + r * 1.1, y + m); g.lineTo(x + m, y + m + r * 1.1); g.lineTo(x + m - r * 1.1, y + m); } else { g.rect(x + m - s * 0.07, y + s * 0.2, s * 0.14, s * 0.36); g.rect(x + m - s * 0.07, y + s * 0.66, s * 0.14, s * 0.14); } g.closePath(); g.fill();
  }
  function panel(c, x, y, s, a) {
    var g = DS.g; if (!c) return; if (a !== undefined) g.globalAlpha = a; g.imageSmoothingEnabled = false; if (img.panels && c < 7) g.drawImage(img.panels, (c - 1) * 16, 0, 16, 16, x, y, s, s); else { g.fillStyle = "#181028"; g.fillRect(x, y, s, s); g.fillStyle = RGB[c]; g.globalAlpha *= 0.45; g.fillRect(x + s * 0.07, y + s * 0.07, s * 0.86, s * 0.86); g.globalAlpha = a === undefined ? 1 : a; g.fillStyle = c === 7 ? "#fff" : RGB[c]; symbol(g, c, x, y, s); } g.globalAlpha = 1;
  }
  function back(w) {
    var q = [["#6878e0", "#4858c8"], ["#58a0e8", "#7088e0"], ["#3c9060", "#287050"], ["#38a8b0", "#6880c8"], ["#c85840", "#883050"], ["#5050b0", "#383080"]][w] || ["#6878e0", "#4858c8"];
    K.put("bk" + w, 0, 0, 320, 240, function (g, W, H) { var z = 40, x, y, i, R = K.rnd(8); g.fillStyle = q[0]; g.fillRect(0, 0, W, H); g.fillStyle = q[1]; for (y = -1; y < 8; y++) for (x = -1; x < 10; x++) { g.beginPath(); g.moveTo(x * z + z / 2, y * z); g.lineTo(x * z + z, y * z + z / 2); g.lineTo(x * z + z / 2, y * z + z); g.lineTo(x * z, y * z + z / 2); g.fill(); } for (i = 0; i < 46; i++) { var r = [2, 3, 7, 11][i % 4], X = R() * W, Y = R() * H; g.globalAlpha = 0.13; g.fillStyle = "#fff"; g.save(); g.translate(X, Y); g.rotate(R() * 3); g.beginPath(); for (var k = 0; k < 10; k++) { var a = k * 0.6283, e = k & 1 ? r * 0.5 : r; g.lineTo(Math.cos(a) * e, Math.sin(a) * e); } g.fill(); g.restore(); } g.globalAlpha = 1; });
  }
  function card(x, y, w, h, s, c) {
    K.card(x, y, w, h, { c: CREAM, c2: "#f4e0f4", line: c || PINK, lw: 1.8, r: 7, key: "p" }); if (!s) return; var g = DS.g, z = Math.min(w - 20, K.fitw(s, 9.5) + 14); K.rr(g, x + 7, y - 5, z, 12.5, 6); g.fillStyle = c || PINK; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1; g.stroke(); K.fitx(s, x + 14, y - 3.8, 9.5, "#fff", "left", z - 12, true);
  }
  function btn(id, x, y, w, h, s, on, c) { c = c || [PINK, "#a01868"]; K.btn(id, x, y, w, h, s, on, { c: c[0], c2: c[1], on: "#fff4a0", on2: "#f8c030", ink: "#fff", inkOn: INK, line: on ? INK : "#fff", z: 10.5 }); }
  function well(x, y, s, rows) { var g = DS.g; K.rr(g, x - 4, y - 4, s * 6 + 8, s * rows + 8, 6); g.fillStyle = K.grad(g, x, y, x + s * 6, y + s * rows, ["#ffd0e8", "#e858a0", "#ffb0d8", "#b82878"]); g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke(); DS.rect(x - 1, y - 1, s * 6 + 2, s * rows + 2, "#180c30"); }
  function garbage(b, x, y, s, c) {      // おじゃまの番号：1 段の物は 1＝左はし，3＝右はし，間は 2・4〜6．何段もある物（幅 6）は $11〜 上の段，$15〜 間，$1B〜 下の段
    var g = DS.g, r, i, e; for (r = 0; r < 12; r++) { if (b[r * 6] >= 0x11) { for (e = r; e < 11 && b[e * 6] < 0x1B && b[e * 6 + 6] >= 0x15; e++); slab(g, x, y + r * s, s * 6, (e - r + 1) * s, c); r = e; continue; }
      for (i = 0; i < 6; i++) { if (!b[r * 6 + i]) continue; for (e = i; e < 5 && b[r * 6 + e] !== 3 && b[r * 6 + e + 1] > 1; e++); slab(g, x + i * s, y + r * s, (e - i + 1) * s, s, c); i = e; } }
  }
  function slab(g, x, y, w, h, c) { K.rr(g, x + 0.5, y + 0.5, w - 1, h - 1, Math.min(4, h * 0.25)); g.fillStyle = K.grad(g, 0, y, 0, y + h, c || ["#70b0ff", "#2858d0"]); g.fill(); g.strokeStyle = "#101848"; g.lineWidth = Math.min(1, Math.max(0.5, h * 0.06)); g.stroke(); if (h < 7) return; g.fillStyle = "#fff"; var m = x + w / 2, q = Math.min(16, h), r = q * 0.09; g.beginPath(); g.arc(m - q * 0.2, y + h * 0.45, r, 0, 6.3); g.arc(m + q * 0.2, y + h * 0.45, r, 0, 6.3); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = q * 0.07; g.beginPath(); g.arc(m, y + h * 0.45 + q * 0.1, q * 0.09, 0.2, 2.9); g.stroke(); }
  function board(b, x, y, s, rivalC) { var g = DS.g, i; for (i = 0; i < 72; i++) if (b.show[i]) { var X = x + i % 6 * s, Y = y + (i / 6 | 0) * s; panel(b.show[i], X, Y, s); if (b.hot[i]) { g.fillStyle = "rgba(255,255,255," + (0.25 + 0.5 * K.pulse(5)) + ")"; g.fillRect(X, Y, s, s); } } garbage(b.bad, x, y, s, rivalC); }
  function frame2(i, x, y, s, c) { var g = DS.g, X = x + i % 6 * s, Y = y + (i / 6 | 0) * s, e = K.pulse(10) * 1.6; g.lineJoin = "round"; [[4.4, INK], [2.4, c || "#fff060"]].forEach(function (q) { g.strokeStyle = q[1]; g.lineWidth = q[0]; g.strokeRect(X - e, Y - e, s * 2 + e * 2, s + e * 2); }); g.fillStyle = c || "#fff060"; g.strokeStyle = INK; g.lineWidth = 1; [[-1, X + s * 0.55], [1, X + s * 1.45]].forEach(function (q) { var m = X + s, t = q[1], a = q[0]; g.beginPath(); g.moveTo(t + a * 4, Y + s / 2); g.lineTo(t - a * 2, Y + s / 2 - 3.6); g.lineTo(t - a * 2, Y + s / 2 + 3.6); g.closePath(); g.fill(); g.stroke(); void m; }); }
  function cursor(V, x, y, s) { var cx = V.cx - 1, cy = V.cy - 3; if (cx < 0 || cx > 4 || cy < 0 || cy > 11) return; var g = DS.g, X = x + cx * s, Y = y + cy * s, w = s * 2, k; g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 1.4; for (k = 0; k < 4; k++) { var a = k & 1 ? X + w : X, b = k & 2 ? Y + s : Y, dx = k & 1 ? -5 : 5, dy = k & 2 ? -4 : 4; g.beginPath(); g.moveTo(a + dx, b); g.lineTo(a, b); g.lineTo(a, b + dy); g.stroke(); } }
  function mark(n, x, y, s) { var g = DS.g; g.fillStyle = "rgba(30,6,50,.88)"; g.beginPath(); g.arc(x, y, s * 0.3, 0, 6.3); g.fill(); g.font = "900 " + s * 0.46 + "px 'Arial Black',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = ["#fff", "#ffe040", "#80f0ff", "#ffb0f0", "#b0ff90", "#ffa060"][(n - 1) % 6]; g.fillText(n, x, y + s * 0.03); g.textAlign = "left"; }
  // step は「入れ替えた後」の場所で渡す → 入れ替える前の絵に重ねる
  function marks(h, x, y, s) { for (var k in h.step) { var i = +k; if (i === h.i) i++; else if (i === h.i + 1) i--; mark(h.step[k], x + (i % 6 + 0.24) * s, y + ((i / 6 | 0) + 0.24) * s, s); } }
  function toast(y) { if (msgT <= 0) return; var g = DS.g; y = y || 92; K.rr(g, 46, y, 228, 28, 14); g.fillStyle = "#fffdf4"; g.fill(); g.strokeStyle = PINK; g.lineWidth = 2; g.stroke(); K.fitx(msg, 160, y + 7.5, 12.5, "#a01868", "center", 210, true); }
  function mascot(w, x, y, h) { var im = img["face" + w]; if (!im) return false; var g = DS.g; g.save(); K.rr(g, x, y, h * 76 / 150, h, 6); g.clip(); g.imageSmoothingEnabled = h > 75; g.drawImage(im, x, y, h * 76 / 150, h); g.restore(); g.strokeStyle = "#fff"; g.lineWidth = 1.6; K.rr(g, x, y, h * 76 / 150, h, 6); g.stroke(); return true; }
  function where(i) { return "下から " + (12 - (i / 6 | 0)) + "段め，左から " + (i % 6 + 1) + "・" + (i % 6 + 2) + "列め"; }
  function idle(x, y, a, b) { var w = Object.keys(pics.face); if (w.length && mascot(w[(DS.tick / 90 | 0) % w.length], x + 22, y + 12, 102)) { K.fitx(a, x + 48, y + 124, 10, "#ffe0f0", "center", 90, true); if (b) K.fitx(b, x + 48, y + 139, 10, "#ffe0f0", "center", 90, true); return; } for (var i = 0; i < 6; i++) panel(i + 1, x + 9 + i % 3 * 27, y + 50 + (i / 3 | 0) * 28 + Math.sin(DS.tick / 7 + i) * 3, 22); K.fitx(a, x + 48, y + 122, 10, "#ffe0f0", "center", 90, true); if (b) K.fitx(b, x + 48, y + 137, 10, "#ffe0f0", "center", 90, true); }

  // ---- 1．あそぶ ----
  function drawPlay(V) {
    back(me ? V.world : 0); var g = DS.g, S = 16, X = 9, Y = 5, two = V.men === 2 && V.st >= 3 && V.st <= 5, x0 = 118, w0 = 194; well(X, Y, S, 13); DS.rect(X, Y + 192, 96, 16, "#2c1c48");
    var ok = me && playing(V), h = ok && !two && V.mode !== 3 ? pick : null;
    if (me) {
      if (h && lev >= 2) { var r = h.i / 6 | 0, lo = Math.max(0, r - 1), hi = Math.min(11, r + 1); if (lev === 2) { DS.rect(X, Y + lo * S, 96, (hi - lo + 1) * S, "rgba(255,240,120," + (0.3 + 0.2 * K.pulse(16)) + ")"); } }
      board(me, X, Y, S); for (var i = 0; i < 6; i++) if (me.next[i]) panel(me.next[i], X + i * S, Y + 192, S, 0.62); if (ok) cursor(V, X, Y, S);
      if (h && lev === 2) { g.strokeStyle = "#fff060"; g.lineWidth = 2; g.strokeRect(X + 1, Y + lo * S, 94, (hi - lo + 1) * S); } if (h && lev === 3) { marks(h, X, Y, S); frame2(h.i, X, Y, S); }
    } else idle(X, Y, "あそびはじめると", "ここに うつります");
    // てがかり
    card(x0, 10, w0, 86, "てがかり"); ["だす", "あたり", "ここ！"].forEach(function (s, k) { btn("lev" + (k + 1), x0 + 8 + k * 61, 20, 57, 19, s, lev === k + 1); });
    var t1 = "", t2 = "", col = INK; if (two) t1 = "ふたり用では つかえません"; else if (V.mode === 3 && me) t1 = "パズルは となりの画面で"; else if (!ok) t1 = lev ? "対戦や エンドレスで はたらきます" : "3つの ボタンで すこしずつ 教えます"; else if (!lev) { t1 = "3つの ボタンで すこしずつ 教えます"; t2 = "おすと 出て，もういちどで 消えます"; }
    else if (!hint || !hint.done || !hint.out.length && hint.two && !hint.two.done) t1 = "かんがえ中…"; else if (!h) { t1 = "すぐ 消せる所は ありません"; t2 = "高い列を くずして ならそう"; } else if (h.j !== undefined) { t1 = h.n > 1 ? "2手で " + h.n + " れんさが できます" : "2手で " + h.cnt[0] + "こ 消せます"; col = "#2050b0"; t2 = lev === 1 ? "さがしてみよう" : lev === 2 ? "さいしょは 光っている あたりです" : "さいしょ：" + where(h.i); } else { t1 = h.n > 1 ? h.n + " れんさが できます！" : h.cnt[0] > 3 ? h.cnt[0] + "こ どうじけしが できます" : "3こ 消せます"; col = h.n > 1 ? "#d01870" : h.cnt[0] > 3 ? "#c06000" : "#2050b0"; t2 = lev === 1 ? (h.hit ? "おじゃまも くずせます" : "さがしてみよう") : lev === 2 ? "光っている あたりです" : where(h.i); }
    K.fitx(t1, x0 + w0 / 2, 45, 13.5, col, "center", w0 - 14, true); K.fitx(t2, x0 + w0 / 2, 61, 9.5, "#7a5088", "center", w0 - 14); (V.mode === 4 ? ["れんさ", "どうじ", "おじゃま"] : ["れんさ", "どうじ", "ちかく"]).forEach(function (s, k) { btn("pref" + k, x0 + 42 + k * 50, 75, 46, 16, s, save.pref === k, [BLUE, "#183c98"]); }); K.fitx("ねらい", x0 + 8, 78, 9.5, "#7a5088", "left", 32, true);
    if (V.mode === 4 && me) return drawVs(V, x0, w0);
    // つぎの列
    card(x0, 108, w0, 42, "つぎに せり上がる列", BLUE); var any = me && V.mode !== 3 && me.next.some(Boolean); if (any) { for (i = 0; i < 6; i++) panel(me.next[i], x0 + 9 + i * 18, 122, 18); var u = upcoming(); K.fitx(u ? "せり上がると" : "せり上がっても", x0 + 155, 121, 9, "#7a5088", "center", 68); K.fitx(u ? u + "こ 消える！" : "消えません", x0 + 155, 133, 10.5, u ? "#d01870" : "#6878a0", "center", 68, true); } else K.fitx("—", x0 + w0 / 2, 121, 13, "#a890b8", "center", 100);
    // 勢い
    card(x0, 162, w0, 46, "いきおい", "#18a070"); var n = ok && sess ? pace.now || 0 : 0; K.fitx("1分に", x0 + 10, 173, 9, "#7a5088", "left", 34); K.fitx(String(n), x0 + 62, 169, 21, n && n >= save.pace ? "#d01870" : "#107050", "center", 42, true); K.fitx("こ", x0 + 82, 179, 10, "#107050", "left", 12); K.fitx("さいこう " + save.pace, x0 + 10, 193, 9.5, "#7a5088", "left", 76);
    var mx = Math.max(60, save.pace); for (i = 0; i < 24; i++) { var q = pace.hist[i], bh = q === undefined ? 0 : Math.max(1, q / mx * 30); g.fillStyle = "rgba(24,160,112,.14)"; g.fillRect(x0 + 96 + i * 3.8, 172, 3, 30); g.fillStyle = "#18a070"; g.fillRect(x0 + 96 + i * 3.8, 202 - bh, 3, bh); }
    shout(V, x0, w0, 162);
  }
  function shout(V, x0, w0) { if (chain.peak && playing(V)) { K.txt((chain.peak + 1) + " れんさ中！", 57, 60 + Math.sin(DS.tick / 2) * 2, 15, "#ffe040", "center", INK, 4); } else if (pop.t > 0) { pop.t--; K.txt(pop.s, 57, 60 - (30 - pop.t) * 0.3, 15, "#fff", "center", PINK, 4); } }
  function drawVs(V, x0, w0) {
    card(x0, 108, 76, 101, "あいて", "#c02840"); var g = DS.g, s = 7, X = x0 + 17, Y = 119; DS.rect(X - 2, Y - 2, 46, 88, "#a01838"); DS.rect(X - 1, Y - 1, 44, 86, "#180c30"); if (rival) board(rival, X, Y, s, ["#ff88a8", "#c02858"]);
    card(x0 + 84, 108, w0 - 84, 101, "とどく おじゃま", BLUE); var x = x0 + 92, W = w0 - 100, y = 121, k; if (V.ch2) { K.fitx("あいて " + (V.ch2 + 1) + " れんさ中！", x + W / 2, y, 10.5, "#d01838", "center", W, true); y += 15; }
    if (!inc.length && !V.ch2) { K.fitx("いまは ありません", x + W / 2, 130, 10.5, "#6878a0", "center", W, true); } inc.slice(0, 4).forEach(function (q) { var h = Math.min(4, q.h); if (y + h * 9 > 180) return; for (k = 0; k < h; k++) slab(g, x + 2, y + k * 9, q.w * 11, 9); K.fitx(q.h > 1 ? "×" + q.h + "段" : "", x + 74, y + 1, 9, INK, "left", 26, true); y += h * 9 + 3; });
    K.fitx("4こ消し→3マス 5こ→4マス", x + W / 2, 184, 8.5, "#7a5088", "center", W); K.fitx("れんさ→よこ いっぱい", x + W / 2, 195, 8.5, "#7a5088", "center", W); shout(V, x0, w0);
  }

  // ---- 2．パズル ----
  var extra = false;
  function pname(i) { var e = i > 60, n = e ? i - 60 : i; return (e ? "うら " : "") + (((n - 1) / 10 | 0) + 1) + "-" + DS.pad((n - 1) % 10 + 1, 2, "0"); }
  function drawPuzzle(V) {
    back(me && V.mode === 3 ? V.world : 4); var g = DS.g, S = 16, X = 9, Y = 5, x0 = 118, w0 = 194, on = V.mode === 3 && V.men < 2 && me, ok = on && playing(V) && pz.id, i; well(X, Y, S, 12);
    var sv = pz.sol, ans = ok && pz.ask && sv && sv.done ? sv.ans : null, mv = ans && ans.length ? ans[0] : -1;
    if (on) { if (mv >= 0 && pz.ask >= 2 && !me.busy) { var sm = pz.ask === 3 && SV.swap(Uint8Array.from(me.c), mv), st = sm ? SV.sim(sm) : null; } board(me, X, Y, S); if (ok) cursor(V, X, Y, S); if (st && st.n) marks({ i: mv, step: st.step }, X, Y, S); if (mv >= 0 && pz.ask >= 2 && !me.busy) frame2(mv, X, Y, S); } else idle(X, Y, "パズルを はじめると", "ここに うつります");
    card(x0, 10, w0, 84, ok ? "もんだい " + pname(pz.id) : "とき方"); ["すこし", "つぎの手", "さいごまで"].forEach(function (s, k) { btn("ask" + (k + 1), x0 + 8 + k * 61, 20, 57, 19, s, ok && pz.ask === k + 1); });
    var t1 = "", t2 = "", col = INK; if (!ok) { t1 = on && V.st === 5 ? (me.n ? "もういちど やってみよう" : "クリア！ おめでとう") : "パズルの とちゅうで つかえます"; t2 = "いまの 盤面から 計算して 教えます"; } else if (!pz.ask) { t1 = "のこり " + V.left + "手．かんがえてみよう"; t2 = "こまったら 左の ボタンから じゅんに"; } else if (!sv || !sv.done || me.busy && pz.ask !== 3) t1 = me.busy ? "うごいています…" : "かんがえ中…"; else if (!ans) { t1 = "この形からは とけません"; col = "#c02840"; t2 = "STARTから「さいしょから」で やり直そう"; } else if (!ans.length) t1 = "ぜんぶ 消えます！"; else {
      t1 = "あと " + ans.length + "手で とけます"; col = "#108050"; if (pz.ask === 1) { t2 = "つぎに うごかすのは"; var a = me.c[mv], b = me.c[mv + 1]; [a, b].forEach(function (c, k) { var px = x0 + 122 + k * 20; if (c) panel(c, px, 59, 17); else { g.strokeStyle = "#a080b0"; g.lineWidth = 1; g.setLineDash([3, 2]); g.strokeRect(px + 1, 60, 15, 15); g.setLineDash([]); } }); K.fitx(t2, x0 + 14, 62, 10.5, "#7a5088", "left", 102, true); t2 = ""; } else t2 = where(mv); }
    K.fitx(t1, x0 + w0 / 2, 44, 13, col, "center", w0 - 14, true); if (t2) K.fitx(t2, x0 + w0 / 2, 63, 10, "#7a5088", "center", w0 - 14); K.fitx(pz.ask === 3 && ok ? "1手 うごかすと つぎの手が 出ます" : "べつの とき方でも クリアできます", x0 + w0 / 2, 79, 8.5, "#9878a8", "center", w0 - 14);
    // 解いた問題の表
    var ex = extra && save.extra, base = ex ? 60 : 0, cnt = 0, c = 0; for (i = 1; i <= 60; i++) { if (save.sol[base + i]) cnt++; if (save.sol[base + i] === 2) c++; } card(x0, 106, w0, 103, (ex ? "うらの もんだい " : "といた もんだい ") + cnt + "/60", "#18a070");
    for (i = 0; i < 60; i++) { var gx = x0 + 26 + i % 10 * 16.2, gy = 118 + (i / 10 | 0) * 12.2, q = save.sol[base + i + 1], now = pz.id === base + i + 1; if (i % 10 === 0) K.fitx("LV" + (i / 10 + 1), x0 + 7, gy + 1, 8, "#7a5088", "left", 17, true); K.rr(g, gx, gy, 14.6, 10.4, 2.5); g.fillStyle = q === 2 ? "#ffd048" : q ? "#a8dcf8" : "rgba(90,40,110,.13)"; g.fill(); if (now) { g.strokeStyle = PINK; g.lineWidth = 1.8; g.stroke(); } if (q === 2) K.star(gx + 7.3, gy + 5.4, 4.4, "#d86000"); else if (q) { g.fillStyle = "#2868b0"; g.beginPath(); g.arc(gx + 7.3, gy + 5.2, 2.4, 0, 6.3); g.fill(); } else K.fitx(String(i % 10 + 1), gx + 7.3, gy + 1.4, 7, "#a890b8", "center", 12); }
    K.star(x0 + 12, 199, 4.2, "#d86000"); K.fitx("じぶんで " + c, x0 + 19, 194, 9, "#7a5088", "left", 50); g.fillStyle = "#2868b0"; g.beginPath(); g.arc(x0 + 76, 199, 2.6, 0, 6.3); g.fill(); K.fitx("とき方を見て " + (cnt - c), x0 + 82, 194, 9, "#7a5088", "left", 64); if (save.extra) btn("extra", x0 + 150, 192, 38, 14, ex ? "おもて" : "うら", ex, [BLUE, "#183c98"]);
    if (on && !me.n && V.st === 5) K.txt("クリア！", 57, 80, 20, "#ffe040", "center", INK, 4);
  }

  // ---- 3．けいこ ----  見本はどれも，本物のゲームで同じ入力をして 同じ れんさになることを確かめてある
  var LES = [
    { n: "どうじけし", b: "..R.../..RY../..GR../..RY../..RC..", m: [[40, 56]], t: "まんなかの 1枚だけ よけておき，さいごに 入れると 5こ いっぺんに 消えます" },
    { n: "2れんさ", b: "..G.../GGRRYR", m: [[40, 70]], t: "消える パネルの 上に のせておくと，落ちて つぎの 3こが そろいます" },
    { n: "4れんさ", b: ".R.G../.GRY../.CRR../.GGY../.CCY..", m: [[40, 54]], t: "ちがう色を たがいちがいに つんでおくと，1手で 4れんさまで つづきます" },
    { n: "アクティブ 2れんさ", b: "G.G.../G.RRYR", m: [[40, 70], [75, 60]], t: "消えている あいだも うごけます．落ちてくる 所に，さきに ならべて 待ちます" },
    { n: "アクティブ 3れんさ", b: ".Y.Y../.G.G../GG.YGG", m: [[40, 67], [75, 56]], t: "1つめが 消える あいだに 上を 1つ ずらすと，ぜんぶ 消える 3れんさに なります" }
  ];
  var les = { k: -1, l: null, auto: true, t: 0, own: null, slow: false, sel: 0, end: 0 };
  function parse(s) { var f = new Uint8Array(72), r = s.split("/"); r.forEach(function (q, k) { for (var x = 0; x < 6; x++) f[(12 - r.length + k) * 6 + x] = ".RGCYPB".indexOf(q[x]); }); return f; }
  function start(k, auto) { les.k = k; les.auto = auto; les.t = 0; les.end = 0; les.l = SV.Live(k < 0 ? les.own || new Uint8Array(72) : parse(LES[k].b)); }
  function runLesson() {
    var l = les.l; if (!l) return; for (var z = 0; z < (les.slow ? 2 : 4); z++) { if (les.auto && les.k >= 0) LES[les.k].m.forEach(function (q) { if (q[0] === les.t) l.swap(q[1]); }); l.step(); les.t++; }
    if (les.auto && l.quiet > 170) start(les.k, true);
  }
  function drawLesson() {
    back(1); if (!les.l) start(0, true); runLesson(); var g = DS.g, S = 16, X = 9, Y = 5, l = les.l, i, x0 = 118, w0 = 194; well(X, Y, S, 12); if (!les.auto) { g.strokeStyle = "rgba(255,255,255,.1)"; g.lineWidth = 0.6; for (i = 1; i < 6; i++) { g.beginPath(); g.moveTo(X + i * S, Y); g.lineTo(X + i * S, Y + 192); g.stroke(); } }
    var pops = {}; l.groups.forEach(function (q) { q.c.forEach(function (p, k) { pops[p] = q.t >= SV.POP[0] + k * SV.POP[1] ? 2 : 1; if (pops[p] === 1 && k === 0) pops.n = [p, q.n, q.c.length]; }); });
    for (i = 0; i < 72; i++) { if (!l.f[i]) continue; var dx = l.s[i] === 1 ? l.from[i] * l.t[i] / 4 * S : 0, px = X + i % 6 * S + dx, py = Y + (i / 6 | 0) * S; if (pops[i] === 2) { K.star(px + S / 2, py + S / 2, 5, RGB[l.f[i]], DS.tick / 5); continue; } panel(l.f[i], px, py, S); if (pops[i]) { g.fillStyle = "rgba(255,255,255," + (0.2 + 0.5 * K.pulse(6)) + ")"; g.fillRect(px, py, S, S); } }
    if (pops.n && pops.n[1] > 1) K.txt(pops.n[1] + " れんさ！", 57, Y + Math.max(0, (pops.n[0] / 6 | 0) - 2) * S, 15, "#ffe040", "center", INK, 4); else if (pops.n && pops.n[2] > 3) K.txt(pops.n[2] + "こ！", 57, Y + Math.max(0, (pops.n[0] / 6 | 0) - 2) * S, 15, "#ffe040", "center", INK, 4);
    if (les.auto && les.k >= 0) { var nx = LES[les.k].m.filter(function (q) { return q[0] > les.t - 8; })[0]; if (nx && nx[0] - les.t < 70) frame2(nx[1], X, Y, S, les.t >= nx[0] ? "#fff" : "#fff060"); } else for (i = 0; i < 72; i++) if (i % 6 < 5) DS.hit("sw" + i, X + (i % 6 + (i % 6 ? 0.5 : 0)) * S, Y + (i / 6 | 0) * S, S * (i % 6 && i % 6 < 4 ? 1 : 1.5), S);
    card(x0, 10, w0, 72, les.k < 0 ? "じゆうな 盤面" : LES[les.k].n); K.wrap(les.k < 0 ? "となりあう 2枚の さかいめを さわると 入れかわります．ゲームの 盤面は かわりません" : les.auto ? LES[les.k].t : "2枚の さかいめを さわって，じぶんで やってみよう．いそがなくても だいじょうぶ", x0 + 10, 21, w0 - 20, 11, INK, 15); K.fitx(les.auto ? "みほん" : l.best > 1 ? l.best + " れんさ できた！" : l.combo > 3 ? l.combo + "こ どうじけし！" : "", x0 + w0 - 10, 68, 10, "#d01870", "right", 120, true);
    LES.forEach(function (q, k) { btn("les" + k, x0 + (k < 3 ? k * 66 : (k - 3) * 99), k < 3 ? 90 : 116, k < 3 ? 62 : 95, 22, q.n, les.k === k, [BLUE, "#183c98"]); });
    btn("demo", x0, 148, 62, 26, "みほん", les.auto); btn("self", x0 + 66, 148, 62, 26, "じぶんで", !les.auto && les.k >= 0); btn("slow", x0 + 132, 148, 62, 26, les.slow ? "ゆっくり" : "ふつうの速さ", les.slow, ["#18a070", "#0c6048"]);
    btn("copy", x0, 180, 95, 26, "いまの盤面を 写す", les.k < 0, ["#a050d0", "#602890"]); btn("redo", x0 + 99, 180, 95, 26, "さいしょから", false, ["#a050d0", "#602890"]);
  }

  // ---- 4．きろく ----
  function bars(x, y, w, list, names, c) { var mx = Math.max.apply(null, list.concat([1])), g = DS.g; list.forEach(function (n, i) { var Y = y + i * 12.4; K.fitx(names[i], x + 25, Y, 9.5, INK, "right", 25, true); K.rr(g, x + 29, Y + 1, w - 62, 8.6, 4); g.fillStyle = "rgba(90,40,110,.12)"; g.fill(); if (n) { K.rr(g, x + 29, Y + 1, Math.max(8, (w - 62) * n / mx), 8.6, 4); g.fillStyle = c; g.fill(); } K.fitx(String(n), x + w, Y, 9.5, "#7a5088", "right", 29, true); }); }
  function drawRec() {
    back(5); card(8, 10, 148, 108, "れんさ"); K.fitx("さいこう", 17, 21, 9, "#7a5088", "left", 40); K.fitx(save.bestC ? save.bestC + " れんさ" : "—", 148, 17, 14, "#d01870", "right", 90, true); bars(14, 35, 134, save.chain.slice(0, 6), ["2", "3", "4", "5", "6", "7+"], PINK);
    card(8, 130, 148, 79, "どうじけし", BLUE); K.fitx("さいこう", 17, 141, 9, "#7a5088", "left", 40); K.fitx(save.bestN ? save.bestN + "こ" : "—", 148, 137, 14, "#2050b0", "right", 90, true); bars(14, 155, 134, [save.combo[0], save.combo[1], save.combo[2], save.combo[3] + save.combo[4]], ["4こ", "5こ", "6こ", "7こ～"], BLUE);
    card(166, 10, 146, 76, "ハイスコア", "#18a070"); K.fitx("エンドレス", 224, 20, 8.5, "#7a5088", "center", 50, true); K.fitx("スコアアタック", 281, 20, 8.5, "#7a5088", "center", 54, true); LV.forEach(function (s, k) { K.fitx(s, 173, 35 + k * 16, 9, INK, "left", 34, true); [0, 1].forEach(function (m) { var v = save.score[m][k]; K.fitx(v ? String(v) : "—", m ? 306 : 250, 33 + k * 16, 12, v ? "#107050" : "#b0a0b8", "right", 48, true); }); });
    card(166, 98, 146, 111, "あゆみ", "#a050d0"); var t = save.long; [["アクティブれんさ", save.act ? save.act + "回（" + save.bestA + "）" : "—"], ["いきおい 1分に", save.pace ? save.pace + "こ" : "—"], ["消した パネル", String(save.panels)], ["エンドレス 最長", t ? (t / 60 | 0) + "分" + DS.pad(t % 60, 2, "0") + "秒" : "—"], ["ステージクリア", save.stage ? (save.stage / 10 | 0) + "-" + save.stage % 10 + " まで" : "—"], ["VS かち・まけ", save.win + "・" + save.lose]].forEach(function (q, i) { K.fitx(q[0], 174, 110 + i * 15.8, 9.5, "#7a5088", "left", 76); K.fitx(q[1], 306, 109 + i * 15.8, 11, INK, "right", 56, true); });
  }

  // ---- 5．あいことば ----
  function drawPass() {
    back(3); var g = DS.g; [["st", "ステージクリア", PINK], ["pz", "パズル", "#18a070"]].concat(save.extra ? [["ex", "うらの パズル", BLUE]] : []).forEach(function (q, i, L) {
      var n = L.length, w = (304 - (n - 1) * 8) / n, x = 8 + i * (w + 8), e = save.pw[q[0]]; card(x, 10, w, 84, q[1], q[2]); if (!e || !e.far) { K.fitx("まだ ありません", x + w / 2, 38, 11.5, "#a890b8", "center", w - 14, true); K.fitx("ゲームに 出ると 自動で ひかえます", x + w / 2, 58, 9, "#7a5088", "center", w - 14); return; }
      var s = e.far[0], z = Math.min(17, (w - 16) / 8); for (var k = 0; k < 8; k++) { var X = x + w / 2 + (k - 4) * z; K.rr(g, X + 0.6, 27, z - 1.2, 22, 3); g.fillStyle = "#402060"; g.fill(); g.font = "900 " + z * 0.86 + "px 'Arial Black',Arial,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff080"; g.fillText(s[k], X + z / 2, 38.6); g.textAlign = "left"; }
      var nm = function (v) { return q[0] === "st" ? (v / 10 | 0) + "-" + v % 10 : pname(v); }; K.fitx(nm(e.far[1]) + " の ころ", x + w / 2, 55, 10.5, INK, "center", w - 14, true); if (e.now && e.now[0] !== s) K.fitx("さいご " + e.now[0] + "（" + nm(e.now[1]) + "）", x + w / 2, 74, 9, "#7a5088", "center", w - 10); else K.fitx("さいごに 見た パスワードです", x + w / 2, 74, 9, "#7a5088", "center", w - 10);
    });
    card(8, 106, 304, 103, "ようせいの アルバム", "#a050d0"); var c = 0; for (var i = 0; i < 6; i++) { var x = 17 + i * 48.6; if (mascot(i, x, 117, 76)) { c++; K.fitx(NAMES[i], x + 19, 195, 9, INK, "center", 46, true); } else { K.rr(g, x, 117, 38.5, 76, 6); g.fillStyle = "rgba(90,40,110,.13)"; g.fill(); K.fitx("？", x + 19, 145, 18, "#a890b8", "center", 30, true); } } K.fitx(c + "/6", 304, 110, 9, "#7a5088", "right", 30, true);
  }

  DS.dbg = function () { var V = DS.V; return { tab: tab, on: !!me, pick: pick && [pick.i, pick.n, pick.cnt[0], pick.hit, pick.j], done: !!(hint && hint.done), key: hintKey, lev: lev, up: me ? upcoming() : 0, next: me && me.next, busy: me && me.busy, pz: { id: pz.id, ask: pz.ask, done: !!(pz.sol && pz.sol.done), ans: pz.sol && pz.sol.ans, nodes: pz.sol && pz.sol.nodes }, chain: chain.peak, inc: inc.map(function (q) { return [q.w, q.h]; }), got: lastGot && [lastGot.w, lastGot.h], garb: garb, pace: pace.now, art: !!img.panels, sess: !!sess, save: { chain: save.chain, combo: save.combo, bestC: save.bestC, bestN: save.bestN, act: save.act, score: save.score, sol: save.sol, stage: save.stage, win: save.win, lose: save.lose, pw: save.pw, panels: save.panels, face: Object.keys(pics.face), long: save.long, vs: save.vs }, les: les.l && { best: les.l.best, combo: les.l.combo, k: les.k }, st: [V.st, V.sub, V.mode] }; };
  DS.start({
    assets: {}, font: { rows: [], daku: "none" },
    init: function (V) { "st sub men lv speed world vsst score scoreh w1 w2 min sec rd sg pz cx cy demo ch1 ch2 left mode".split(" ").forEach(function (k) { if (!(k in V)) V[k] = 0; }); load(pics.art, function (im) { if (!img.panels) img.panels = im; }); for (var k in pics.face) (function (k) { load(pics.face[k], function (im) { if (!img["face" + k]) img["face" + k] = im; }); })(k); },
    update: update, closed: persist,
    draw: function (g, V) { if (msgT > 0) msgT--; [drawPlay, drawPuzzle, drawLesson, drawRec, drawPass][tab](V); toast(tab === 4 ? 92 : 182); K.tabs(TABS, tab, { bg: INK, on: CREAM, on2: "#ffc8e4", off: "#c03088", off2: "#801860", inkOn: INK, inkOff: "#ffe8f4", line: INK, z: 12 }); },
    tap: function (id) {
      var V = DS.V, k; if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); return; } k = +id.slice(3);
      if (id.indexOf("lev") === 0) { lev = lev === k ? 0 : k; return; } if (id.indexOf("pref") === 0) { save.pref = +id.slice(4); pick = choose(V); touch(); return; }
      if (id.indexOf("ask") === 0) { if (!(V.mode === 3 && playing(V) && pz.id)) return say("パズルの とちゅうで おしてね"); pz.ask = pz.ask === k ? 0 : k; if (pz.ask) { pz.used = true; pz.key = ""; } return; } if (id === "extra") { extra = !extra; return; }
      if (id.indexOf("les") === 0) return start(k, true); if (id === "demo") return start(Math.max(0, les.k), true); if (id === "self") return start(Math.max(0, les.k), false); if (id === "slow") { les.slow = !les.slow; return; } if (id === "redo") return start(les.k, les.auto);
      if (id === "copy") { if (!me) return say("あそんでいる 時に つかえます"); les.own = Uint8Array.from(me.show); SV.fall(les.own); return start(-1, false); } if (id.indexOf("sw") === 0 && les.l && !les.auto) { les.l.swap(+id.slice(2)); return; }
    }
  });
})();
