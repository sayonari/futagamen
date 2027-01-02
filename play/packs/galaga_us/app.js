/* ギャラガ 2画面目 ―― 宇宙基地のレーダー
 *  編隊       … 戦場の図：残っている敵（ボスは あと何発か），いま飛んでくる敵を撃つと何点か，弾の落ちる所，次の隊列の道，トラクタービームの範囲．捕まった仲間の取り返し方
 *  チャレンジ … 次（いま）のチャレンジングステージで，5つの波がどこから来てどう飛ぶか，命中数
 *  ねらい方   … 敵の得点の早見表と，デュアルファイターの作り方
 *  きろく     … 命中率・ステージごと・チャレンジの記録
 * 読むだけ．書き込みはしない．番地の意味は NOTES.md
 */
(function () {
  "use strict";
  var KEY = "galaga_ds", TABS = [["編隊", "2_0"], ["チャレンジ", "7_0"], ["ねらい方", "1_0"], ["きろく", "5_0"]], tab = +(DS.q.get("tab") || 0), pick = +(DS.q.get("wave") || 0) - 1;
  function blank() { return { best: 0, bestStage: 0, bestRatio: 0, games: [], total: 0, ch: {}, perfects: 0, duals: 0, four: 0 }; }
  var save = DS.load(KEY, blank()), prev = null, sess = null, chNow = null, resetArm = 0, bursts = [], flash = 0;
  function persist() { DS.save(KEY, save); }
  function digits(V, p, n) { var s = 0; for (var i = 0; i < n; i++) s = s * 10 + (V[p + i] < 10 ? V[p + i] : 0); return s; }
  function stage(V) { return digits(V, "st", 3); }
  function shots(V) { return digits(V, "sh", 4); }
  function hits(V) { return digits(V, "ht", 4); }
  function score(V) { return digits(V, V.who === 2 ? "q" : "d", 7); }
  function ratio(h, s) { return s > 0 ? Math.min(100, h * 100 / s) : 0; }
  function playing(V) { return V.play === 1; }
  function isCh(st) { return st > 0 && st % 4 === 3; }
  function dual(V) { return V.pstate === 1; }                 // $79：1＝デュアル
  function captive(V) { return V.cap === 1; }                 // $7C：1＝ボスが仲間を捕まえている
  function nextCh(st) { return st + ((3 - st % 4) + 4) % 4; }

  function update(V) {
    var play = playing(V), st = stage(V), sh = shots(V), ht = hits(V), sc = score(V);
    if (prev) {
      if (play && !prev.play) sess = { score: 0, stage: 0, shots: 0, hits: 0, deaths: 0, per: [], s0: 0, h0: 0, cur: 0, ch: [], duals: 0 };
      if (play && prev.play && sess && prev.who === V.who) {
        if (V.lives === prev.lives - 1) { sess.deaths++; save.total++; persist(); }
        if (dual(V) && !prev.dual) { sess.duals++; save.duals++; flash = 60; persist(); }
        if (st !== sess.cur && chNow) {   // チャレンジングステージが終わった：命中数を記録
          var c = save.ch[chNow.st] = save.ch[chNow.st] || { best: 0, n: 0, perfect: 0 };
          c.n++; c.best = Math.max(c.best, chNow.hits); if (chNow.hits === 40) { c.perfect++; save.perfects++; }
          sess.ch.push({ st: chNow.st, hits: chNow.hits }); chNow = null; persist();
        }
        if (st !== sess.cur) {
          if (sess.cur > 0) sess.per.push({ st: sess.cur, s: sh - sess.s0, h: ht - sess.h0 });
          if (sess.per.length > 12) sess.per.shift();
          sess.cur = st; sess.s0 = sh; sess.h0 = ht;
        }
      }
      if (prev.play && !play && sess) {
        var r = Math.round(ratio(sess.hits, sess.shots) * 10) / 10;
        save.games.unshift({ score: sess.score, stage: sess.stage, shots: sess.shots, hits: sess.hits, deaths: sess.deaths, ch: sess.ch, duals: sess.duals }); chNow = null; save.games.length = Math.min(save.games.length, 6);
        if (sess.shots >= 50 && r > save.bestRatio) save.bestRatio = r;
        sess = null; persist();
      }
    }
    if (play) {
      if (!sess) sess = { score: 0, stage: 0, shots: 0, hits: 0, deaths: 0, per: [], s0: sh, h0: ht, cur: st, ch: [], duals: 0 };
      if (prev && prev.who !== V.who) { sess.cur = st; sess.s0 = sh; sess.h0 = ht; chNow = null; }      // 2人用の交代
      sess.score = sc; sess.stage = st; sess.shots = sh; sess.hits = ht;
      if (isCh(st)) {                     // $C4 は結果表示のあと別の用途に使われるので，減り始めたら締める
        if (!chNow || chNow.st !== st) chNow = { st: st, hits: 0, done: false, on: false };
        if (V.phase === 3) chNow.on = true;
        if (chNow.on && !chNow.done) { if (V.chits < chNow.hits) chNow.done = true; else if (V.chits <= 40) chNow.hits = V.chits; }
      } else chNow = null;
      if (sc > save.best || st > save.bestStage) { save.best = Math.max(save.best, sc); save.bestStage = Math.max(save.bestStage, st); if (DS.tick % 20 === 0 || !prev || prev.st !== st) persist(); }
    }
    prev = { play: play, lives: V.lives, dual: dual(V), who: V.who, st: st };
  }
  DS.dbg = function () { var V = DS.V; return { sess: sess, games: save.games, best: save.best, bestStage: save.bestStage, bestRatio: save.bestRatio, total: save.total, ch: save.ch, chNow: chNow, perfects: save.perfects, duals: save.duals, phase: V.phase, pat: pattern(V), div: V.ob ? divers(V) : null, form: V.fm ? form(V) : null }; };

  // ---- 戦場の図 ----
  var FX = 5, FY = 3, Z = 0.905;       // 画面の 0〜192 × 8〜239 を，174×209 に
  function sx(x) { return FX + (x + 1) * Z; } function sy(y) { return FY + (y - 8) * Z; }
  function form(V) {                   // 編隊の敵：[列の種類, x, y, 値]．位置の計算は $D7E5 と同じ
    var f = V.fm, out = []; if (!f) return out;
    for (var r = 0; r < 5; r++) for (var c = r ? 0 : 3; c < (r ? 10 : 7); c++) { var v = f[r * 16 + c]; if (!v) continue; var p = f[r * 16 + 15] % 28, x = r || p >= 12 ? GAL.fx[GAL.ph[p] + c] - (r ? 0 : 1) : GAL.bx[c]; out.push([r ? (r < 3 ? 4 : 5) : (v > 1 ? 2 : 3), x, r * 16 + 0x17, r * 16 + c]); } return out;
  }
  function divers(V) { var o = V.ob, out = []; if (!o) return out; for (var i = 2; i < 14; i++) { var a = i * 16; if (o[a] < 0x20 && o[a + 2] < 0xF0) out.push({ t: o[a] & 31, d: o[a + 1] % 32 % 24, y: o[a + 2], x: o[a + 3], slot: o[a + 11], esc: o[a + 13], mode: o[a + 7] & 127 }); } return out; }
  function worth(t, esc) { return t === 2 || t === 3 ? [400, 800, 1600][Math.min(2, esc)] : t === 4 ? 160 : t === 5 ? 100 : 0; }
  function pattern(V) { var st = stage(V); if (!isCh(st) || V.phase !== 3 && !(chNow && chNow.done)) return 3 + (V.chpat & 7); return 3 + ((V.chpat - 1) & 7); }
  function space(g, w, h) {
    var b = g.createLinearGradient(0, 0, w * 0.4, h); b.addColorStop(0, "#1b1464"); b.addColorStop(0.55, "#3a1c8c"); b.addColorStop(1, "#0f3f9c"); g.fillStyle = b; g.fillRect(0, 0, w, h);
    var r = g.createRadialGradient(w * 0.85, h * 0.1, 4, w * 0.85, h * 0.1, w * 0.5); r.addColorStop(0, "rgba(255,120,200,.55)"); r.addColorStop(1, "rgba(255,120,200,0)"); g.fillStyle = r; g.fillRect(0, 0, w, h);
    for (var i = 0, q = 7; i < 90; i++) { q = (q * 1103 + 377) % 65521; var x = q % w, y = (q >> 3) % h; g.fillStyle = ["#fff", "#9fe8ff", "#ffd86a", "#ff9ac8"][i & 3]; g.globalAlpha = i % 3 ? 0.45 : 0.9; g.fillRect(x, y, i % 5 ? 0.8 : 1.5, i % 5 ? 0.8 : 1.5); } g.globalAlpha = 1;
  }
  function page() { K.draw(K.cache("page", 320, 240, function (g) { space(g, 320, 240); }), 0, 0); }
  function field() { K.draw(K.cache("field", 180, 212, function (g) { K.box(0, 0, 180, 212, 9, "#05071c", "#59e0ff", 2, g); g.save(); K.path(g, 2, 2, 176, 208, 7); g.clip(); g.strokeStyle = "rgba(80,170,255,.16)"; g.lineWidth = 0.7; g.beginPath(); for (var i = 1; i < 9; i++) { g.moveTo(i * 20, 0); g.lineTo(i * 20, 212); } for (i = 1; i < 11; i++) { g.moveTo(0, i * 20); g.lineTo(180, i * 20); } g.stroke(); g.restore(); }), 2, 1); }
  function sprite(t, d, x, y, s, o) { o = o || {}; o.c = 1; K.spr((t < 2 ? 1 : t > 11 ? 5 : t) + "_" + d, x, y, s || Z, o); }
  function road(key, col, prog) {      // 1本の道．プログラムの表から計算した線
    var p = GAL.paths[key]; if (!p) return; p = p[1]; var g = DS.g, t = DS.tick, i; g.save(); K.path(g, 4, 3, 176, 208, 7); g.clip();
    function line() { g.beginPath(); for (var i = 0; i < p.length; i += 2) { var X = sx(p[i] + 8), Y = sy(p[i + 1] + 8); if (!i) g.moveTo(X, Y); else g.lineTo(X, Y); } }
    g.lineJoin = g.lineCap = "round"; g.strokeStyle = col; g.globalAlpha = 0.28; g.lineWidth = 5; line(); g.stroke(); g.globalAlpha = 1; g.lineWidth = 1.8; g.setLineDash([5, 4]); g.lineDashOffset = -t * 1.3; line(); g.stroke(); g.setLineDash([]);
    var n = p.length / 2, step = Math.max(6, n / 4 | 0); for (i = step; i < n - 1; i += step) K.arrow(g, sx(p[i * 2] + 8), sy(p[i * 2 + 1] + 8), Math.atan2(p[i * 2 + 1] - p[i * 2 - 1], p[i * 2] - p[i * 2 - 2]), 5, col);
    var ex = Math.max(12, Math.min(172, sx(p[0] + 8))), ey = Math.max(12, Math.min(202, sy(p[1] + 8))); g.fillStyle = col; g.beginPath(); g.arc(ex, ey, 6 + (t >> 1 & 3), 0, 7); g.globalAlpha = 0.4; g.fill(); g.globalAlpha = 1; g.restore();
  }
  function wavePaths(k, w) { var a = GAL.wave[k][w * 2], b = GAL.wave[k][w * 2 + 1]; return a === b ? [a] : [a, b]; }
  function sideOf(k, w) { var s = {}; wavePaths(k, w).forEach(function (v) { var p = GAL.paths[v][1], x = p[0]; s[p[1] < 20 || p[1] > 240 ? "上" : x < 96 ? "左" : "右"] = 1; }); return Object.keys(s).join("・"); }
  var ORANGE = "#ffb030", CYAN = "#5df0ff";
  function drawRoads(k, w) { wavePaths(k, w).forEach(function (v, i) { road(v, i ? CYAN : ORANGE); }); }

  function radar(V) {
    var g = DS.g, t = DS.tick, play = playing(V), st = stage(V), entering = V.phase >= 2; field(); g.save(); K.path(g, 4, 3, 176, 208, 7); g.clip();
    if (V.beam && V.pstate !== 4 && captiveBeam(V)) { var bx = sx(V.bx + 8), c = g.createLinearGradient(0, 60, 0, 205); c.addColorStop(0, "rgba(90,230,255,.75)"); c.addColorStop(1, "rgba(120,90,255,.15)"); g.fillStyle = c; g.beginPath(); g.moveTo(bx - 7, sy(150)); g.lineTo(bx + 7, sy(150)); g.lineTo(bx + 30, sy(214)); g.lineTo(bx - 30, sy(214)); g.fill(); }
    g.restore();
    var w = Math.min(4, V.wv >> 1), k = V.phase === 3 ? pattern(V) : V.entry; if (entering && V.left && V.wv < 10 && k < 11) drawRoads(k, w);
    form(V).forEach(function (e) { sprite(e[0], 0, sx(e[1] + 8), sy(e[2] + 8), Z, null); if (captive(V) && e[3] === V.capslot) { sprite(1, 0, sx(e[1] + 8), sy(e[2] - 7), Z * 0.9, { tint: t >> 2 & 1 ? "#ff5a5a" : "#ffb0b0" }); g.strokeStyle = "#ffe23c"; g.lineWidth = 2; K.path(g, sx(e[1]) - 3, sy(e[2] - 15) - 3, 22, 36, 6); g.stroke(); } });
    var pts = V.phase < 2; divers(V).forEach(function (e) {
      sprite(e.t, e.d, sx(e.x + 8), sy(e.y + 8), Z); if (!pts || e.mode > 1 && e.mode !== 4 && 0) return; var n = worth(e.t, e.esc); if (!n) return;
      var X = Math.max(18, Math.min(166, sx(e.x + 8))), Y = sy(e.y + 8) + (e.y < 180 ? 9 : -20); K.t("" + n, X, Y, n >= 800 ? 14 : n >= 400 ? 12 : 9, n >= 1600 ? "#ff7ad0" : n >= 400 ? "#ffe23c" : "#bfe9ff", { a: "c", o: "#0a0a30", ow: 3 });
      if (captive(V) && e.slot === V.capslot) { g.strokeStyle = t >> 1 & 1 ? "#ffe23c" : "#fff"; g.lineWidth = 2; g.beginPath(); g.arc(sx(e.x + 8), sy(e.y + 8), 14, 0, 7); g.stroke(); }
    });
    if (V.bl) for (var i = 0; i < 8; i++) { var d = V.bl[i * 4], by = V.bl[i * 4 + 1], bxx = V.bl[i * 4 + 2]; if (d > 23) continue; var land = bxx + GAL.sh[d] / 16 * (0xC7 - by) / 2.5; g.strokeStyle = "rgba(255,80,60,.55)"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(sx(bxx + 4), sy(by + 4)); if (by < 0xC4) g.lineTo(sx(land + 4), sy(0xCB)); g.stroke(); g.fillStyle = "#ff5040"; g.beginPath(); g.arc(sx(bxx + 4), sy(by + 4), 2.8, 0, 7); g.fill(); if (by < 0xC4 && land > -4 && land < 190) { g.beginPath(); g.moveTo(sx(land + 4), sy(0xD9)); g.lineTo(sx(land + 4) - 5, sy(0xE3)); g.lineTo(sx(land + 4) + 5, sy(0xE3)); g.fill(); } }
    if (V.ob && V.ob[0] < 128) sprite(1, V.ob[1] % 24, sx(V.ob[3] + 8), sy(V.ob[2] + 8), Z * 1.05); if (V.ob && V.ob[16] < 128 && V.pstate) sprite(1, V.ob[17] % 24, sx(V.ob[19] + 8), sy(V.ob[18] + 8), Z * 1.05, V.pstate === 1 ? null : { tint: "#ff8a8a" });
  }
  function captiveBeam(V) { return V.beam && V.beam < 5; }

  function card(x, y, w, h, fill, line) { K.box(x, y + 1.5, w, h, 8, "rgba(0,0,30,.4)"); K.box(x, y, w, h, 8, fill || "#fffef6", line || "#7fd8ff", 1.6); }
  function drawMain(V) {
    radar(V); var X = 186, W = 131, st = stage(V), c = score(V), ch = isCh(st), i;
    card(X, 2, W, 30, "#0b1040", "#59e0ff"); K.t("STAGE", X + 7, 5, 8, "#7fd8ff", { w: 40 }); K.t("" + st, X + 7, 12, 16, "#ffe23c"); if (V.twop === 2) K.t(V.who + "P", X + 38, 5, 9, "#ffb0d8"); for (i = 0; i < Math.min(4, V.lives); i++) K.spr("1_0", X + 36 + i * 12, 16, 0.75);
    K.t("" + c, X + W - 6, 4, 12, "#fff", { a: "r", w: 60 }); if (V.lives > 4) K.t("×" + V.lives, X + W - 6, 17, 10, "#fff", { a: "r" });
    situation(V, X, 36, W, 72);
    var sh = shots(V), ht = hits(V), r = ratio(ht, sh), col = r >= 80 ? "#12a84e" : r >= 50 ? "#e08a00" : "#e03a2a"; card(X, 112, W, 52); K.t("命中率", X + 8, 116, 10, "#4a4a78", { w: 44 }); K.t(sh ? r.toFixed(1) + "%" : "--", X + W - 7, 114, 20, sh ? col : "#b8b8c8", { a: "r", w: 78 }); K.bar(X + 8, 137, W - 16, 8, r / 100, col, "#d8dcf0");
    K.t(ht + " / " + sh + " 発", X + 8, 149, 10, "#4a4a78", { w: 66 }); if (sess) { var s1 = sh - sess.s0, h1 = ht - sess.h0; K.t("この面 " + (s1 ? ratio(h1, s1).toFixed(0) + "%" : "--"), X + W - 7, 149, 10, "#22205a", { a: "r", w: 50 }); }
    var n = nextCh(st), ex = extend(V, c); card(X, 168, W, 43); K.spr(GAL.kind[(V.chpat) & 7] + "_0", X + 6, 171, 1); K.t(ch ? "チャレンジ中" : "チャレンジまで", X + 26, 173, 10, "#4a4a78", { w: 64 }); K.t(ch ? "" : n - st + " 面", X + W - 7, 171, 13, "#7a2ac0", { a: "r", w: 34 }); K.spr("1_0", X + 6, 191, 1); K.t("1機ふえるまで", X + 26, 193, 10, "#4a4a78", { w: 52 }); K.t("" + ex, X + W - 7, 191, 13, "#0a62c8", { a: "r", w: 44 });
  }
  function extend(V, c) { if (!V.exn) return Math.max(0, 30000 - c); return 70000 - c % 70000; }
  function big(x, y, w, a, b, fill, line, art, col) { card(x, y, w, 72, fill, line); K.p(a, x + 8, y + 6, w - 16, 20, 14, col || "#fff", { a: "c", lh: 1.15, v: "m" }); if (b) K.p(b, x + 34, y + 29, w - 41, 40, 11, col || "#fff", { lh: 1.25, v: "m" }); if (art) art(x + 18, y + 48); }
  function situation(V, x, y, w) {
    var st = stage(V), t = DS.tick, p = V.pstate;
    if (flash > 0) flash--;
    if (V.phase === 3) { big(x, y, w, "", "", "#7a2ac0", "#ffb0f0"); K.t("命中", x + 9, y + 7, 12, "#ffd8ff", { w: 40 }); K.t("" + (chNow ? chNow.hits : V.chits), x + 78, y + 5, 28, "#ffe23c", { a: "r" }); K.t("/40", x + 81, y + 18, 13, "#fff"); K.bar(x + 8, y + 38, w - 16, 8, (chNow ? chNow.hits : 0) / 40, "#ffe23c"); var q = Math.max(0, Math.min(8, V.grp)); K.t(V.wv < 10 ? "第" + ((V.wv >> 1) + 1) + "波" : "", x + 8, y + 51, 12, "#fff", { w: 40 }); if (V.wv > 0 && q) K.t("この波 あと " + q, x + w - 8, y + 51, 12, "#ffd8ff", { a: "r", w: 74 }); return; }
    if (p === 2 || p === 3) { big(x, y, w, "つかまった！", "ボスを うたずに 見送る", "#d0225a", "#ffb0c8", function (X, Y) { sprite(1, t % 24, X, Y, 1.2, { tint: "#ffc0c0" }); }); return; }
    if (V.beam && V.beam < 5 && !captive(V) && V.beam !== 4) { big(x, y, w, "トラクタービーム！", V.lives ? "入って 取り返せば デュアル" : "さいごの1機．よけよう", V.lives ? "#0a7ad8" : "#d0225a", "#9ff0ff", function (X, Y) { sprite(2, 12, X, Y - 3 + (t >> 1 & 1), 1.3); }); return; }
    if (p === 5 || p === 6) { big(x, y, w, "取り返した！", "合体するまで 待とう", "#12a84e", "#c8ffb0", function (X, Y) { sprite(1, t % 24, X, Y, 1.2); }); return; }
    if (captive(V)) { var inF = V.fm && V.fm[V.capslot & 15] > 0; big(x, y, w, inF ? "まだ 撃たない！" : "いま 撃て！", inF ? "編隊にいる時に 倒すと 仲間は 敵になる" : "赤い仲間に 当てないように", inF ? "#e08a00" : (t >> 1 & 1 ? "#ff3a6a" : "#d0225a"), "#fff2a0", function (X, Y) { sprite(1, 0, X, Y - 13, 1, { tint: "#ff6a6a" }); sprite(2, 0, X, Y + 3, 1.2); }); return; }
    if (p === 7 || V.cap === 2) { big(x, y, w, "敵になった仲間", "撃つと 1000点", "#7a2a50", "#ffb0c8", function (X, Y) { sprite(1, 12, X, Y, 1.2, { tint: "#ff6a6a" }); }); return; }
    if (V.phase === 2 && V.wv < 10 && V.left) { var wv = V.wv >> 1; big(x, y, w, "第" + (wv + 1) + "波　" + sideOf(V.entry, wv) + "から", "とちゅうで 撃つほど 楽になる", "#0a5ac8", "#9fd8ff", function (X, Y) { var a = GAL.norm[wv * 2], b = GAL.norm[wv * 2 + 1]; sprite(a, 6, X - (a === b ? 0 : 5), Y - (a === b ? 0 : 7), 1.05); if (a !== b) sprite(b, 6, X + 4, Y + 8, 1.05); }); return; }
    if (V.res && V.pstate !== 1) { big(x, y, w, "やられた…", "すぐに 立て直そう", "#4a4a78", "#c8c8f0", function (X, Y) { sprite(1, 0, X, Y, 1.2, { al: 0.5 }); }); return; }
    if (!V.left) { big(x, y, w, st ? "ステージ " + st + " クリア！" : "よーい…", st ? "つぎの面へ" : "ビームを出すボスに 注目", "#0a5ac8", "#9fd8ff", function (X, Y) { sprite(st ? 1 : 2, 0, X, Y, 1.3); }); return; }
    var f = form(V).concat(divers(V).map(function (e) { return [e.t]; })), n = [0, 0, 0]; f.forEach(function (e) { if (e[0] === 2 || e[0] === 3) n[0]++; else if (e[0] === 4) n[1]++; else if (e[0] === 5) n[2]++; });
    card(x, y, w, 72, dual(V) ? "#ffe9a0" : "#fffef6", dual(V) ? "#ff9a1a" : "#7fd8ff"); if (dual(V)) K.t("デュアルファイター！", x + w / 2, y + 5, 12, "#c04a00", { a: "c", w: w - 12 }); else { K.t("のこり", x + 9, y + 7, 12, "#4a4a78", { w: 46 }); K.t("" + V.left, x + w - 9, y + 3, 20, V.left < 10 ? "#e03a2a" : "#22205a", { a: "r" }); }
    [[2, 0], [4, 1], [5, 2]].forEach(function (q, i) { var X = x + 22 + i * 42; sprite(q[0], 0, X, y + 38, 1.35, n[q[1]] ? null : { al: 0.25 }); K.t("" + n[q[1]], X, y + 50, 15, n[q[1]] ? "#22205a" : "#b8b8c8", { a: "c" }); });
  }

  // ---- はじまる前 ----
  function drawTitle(V) {
    field(); var g = DS.g, t = DS.tick, k = 3 + (t / 90 | 0) % 8, w = (t / 18 | 0) % 5; drawRoads(k, w); var type = GAL.kind[k - 3];
    wavePaths(k, w).forEach(function (v) { var p = GAL.paths[v][1], n = p.length / 2; for (var j = 0; j < 4; j++) { var i = Math.floor((t % 18) / 18 * n * 1.2 - j * 2); if (i > 0 && i < n) { var a = Math.atan2(p[i * 2 + 1] - p[i * 2 - 1], p[i * 2] - p[i * 2 - 2]), d = ((Math.round(a / Math.PI * 12) + 6) % 24 + 24) % 24; sprite(type, d, sx(p[i * 2] + 8), sy(p[i * 2 + 1] + 8), 1); } } });
    K.box(8, 6, 168, 20, 6, "rgba(20,30,110,.92)"); K.t("チャレンジングステージの 道", 92, 9, 12, "#fff", { a: "c", w: 160 });
    var X = 186, W = 131; card(X, 2, W, 74, "#0b1040", "#59e0ff"); K.t("じぶんの最高", X + 9, 8, 11, "#7fd8ff", { w: 100 }); K.t("" + save.best, X + W - 9, 21, 22, "#ffe23c", { a: "r", w: W - 20 }); K.t("ステージ " + (save.bestStage || "-"), X + 9, 53, 12, "#fff", { w: 64 }); K.t(save.bestRatio ? save.bestRatio + "%" : "", X + W - 9, 53, 12, "#9ff0b0", { a: "r", w: 48 });
    card(X, 81, W, 82); var G = save.games[0]; K.t(G ? "さっきのゲーム" : "はじめよう", X + 9, 86, 12, "#7a2ac0", { w: 112 }); if (G) { K.t("" + G.score, X + W - 9, 101, 19, "#22205a", { a: "r", w: W - 20 }); K.t("ステージ " + G.stage, X + 9, 126, 11, "#4a4a78", { w: 60 }); K.t("命中率", X + 9, 143, 11, "#4a4a78", { w: 40 }); K.t(G.shots ? ratio(G.hits, G.shots).toFixed(1) + "%" : "-", X + W - 9, 140, 15, "#e08a00", { a: "r", w: 70 }); } else K.p("上の画面で START を押すと，ここが戦場のレーダーになる", X + 9, 104, W - 18, 54, 12, "#22205a");
    card(X, 168, W, 43, "#ffe9a0", "#ff9a1a"); sprite(1, 0, X + 14, 190, 1.2); sprite(1, 0, X + 28, 190, 1.2); K.p("デュアルの作り方は「ねらい方」へ", X + 42, 172, W - 48, 36, 11, "#7a3a00", { v: "m" });
  }

  // ---- チャレンジ ----
  function drawCh(V) {
    var play = playing(V), st = play ? stage(V) : 0, live = play && V.phase === 3, k = play ? pattern(V) : 3, w = pick >= 0 ? pick : live ? Math.min(4, V.wv >> 1) : (DS.tick / 30 | 0) % 5, n = play ? nextCh(st) : 3, type = GAL.kind[k - 3], X = 186, W = 131, i;
    field(); drawRoads(k, w); if (live) divers(V).forEach(function (e) { sprite(e.t, e.d, sx(e.x + 8), sy(e.y + 8), Z); }); if (live && V.ob) [0, 16].forEach(function (o) { if (V.ob[o] < 128 && (!o || dual(V))) sprite(1, 0, sx(V.ob[o + 3] + 8), sy(V.ob[o + 2] + 8), Z); }); K.box(8, 190, 62, 17, 5, "#7a2ac0"); K.t("第" + (w + 1) + "波", 39, 192, 12, "#fff", { a: "c", w: 56 });
    card(X, 2, W, 60, "#7a2ac0", "#ffb0f0"); if (chNow && (live || chNow.on)) { K.t("命中", X + 9, 8, 12, "#ffd8ff", { w: 40 }); K.t("" + chNow.hits, X + 80, 5, 30, "#ffe23c", { a: "r" }); K.t("/40", X + 83, 20, 13, "#fff"); K.bar(X + 8, 44, W - 16, 9, chNow.hits / 40, "#ffe23c"); }
    else { K.t(play ? "つぎは ステージ " + n : "ステージ 3・7・11…", X + W / 2, 9, 13, "#fff", { a: "c", w: W - 14 }); sprite(type, DS.tick % 24, X + 24, 42, 1.6); K.t(play ? "あと " + (n - st) + " 面" : "4面ごと", X + W - 10, 34, 16, "#ffe23c", { a: "r", w: 76 }); }
    K.t("波をえらぶ", X + 4, 66, 10, "#cfe8ff", { w: 80 }); for (i = 0; i < 5; i++) { K.btn("wave:" + i, X + i * 26.6, 79, 24, 27, "" + (i + 1), i === w ? "#ff9a1a" : "#2a3aa8", "#fff", 15); }
    card(X, 112, W, 48); sprite(type, 0, X + 18, 136, 1.6); K.t(sideOf(k, w) + "から", X + 36, 117, 13, "#22205a", { w: 88 }); var bo = [1000, 1000, 1500, 1500, 2000, 2000][Math.min(5, (V.chpat - (live ? 1 : 0)) & 255)]; if ((V.chpat - (live ? 1 : 0)) >= 6) bo = 3000; if (!play) bo = 1000; K.t("8機 倒すと " + bo + " 点", X + 36, 137, 11, "#7a2ac0", { w: 90 });
    card(X, 164, W, 47); K.t("40機 ぜんぶで 10000 点", X + 8, 168, 11, "#c04a00", { w: W - 16 }); var c = save.ch[n]; K.t("ステージ " + n + " の最高", X + 8, 189, 10, "#4a4a78", { w: 70 }); K.t(c ? c.best + "/40" : "まだ", X + W - 8, 186, 15, c && c.best === 40 ? "#12a84e" : "#22205a", { a: "r", w: 50 });
  }

  // ---- ねらい方 ----
  function drawHow() {
    card(3, 3, 153, 209); K.t("とんでいる時は 高い", 12, 8, 12, "#7a2ac0", { w: 136 }); K.t("編隊", 82, 25, 9, "#4a4a78", { a: "r", w: 34 }); K.t("飛行中", 146, 25, 9, "#4a4a78", { a: "r", w: 44 });
    [[5, "ハチ", 50, 100], [4, "チョウ", 80, 160], [2, "ボス", 150, 400]].forEach(function (q, i) { var y = 37 + i * 30; K.box(8, y, 143, 27, 5, i & 1 ? "#eef2ff" : "#e2ecff"); sprite(q[0], DS.tick / 3 % 24 | 0, 24, y + 14, 1.35); K.t("" + q[2], 84, y + 6, 14, "#4a4a78", { a: "r" }); K.t("" + q[3], 146, y + 3, 19, "#e08a00", { a: "r" }); });
    K.box(8, 129, 143, 78, 6, "#0b1040"); K.t("ボスは 護衛つきで 飛ぶ時が ねらい目", 14, 133, 9.5, "#cfe8ff", { w: 132 }); [[1, 800], [2, 1600]].forEach(function (q, i) { var x = 44 + i * 72; sprite(2, 12, x, 160, 1.3); sprite(4, 12, x - 17, 172, 1); if (q[0] > 1) sprite(4, 12, x + 17, 172, 1); K.t("" + q[1], x, 184, i ? 19 : 15, i ? "#ff7ad0" : "#ffe23c", { a: "c" }); });
    card(160, 3, 157, 209, "#ffe9a0", "#ff9a1a"); K.t("デュアルファイターの作り方", 238, 8, 12, "#c04a00", { a: "c", w: 146 });
    [["ビームに わざと 入る．残機が 1つ以上 ある時に", function (x, y) { var g = DS.g; g.fillStyle = "rgba(90,200,255,.55)"; g.beginPath(); g.moveTo(x - 4, y - 8); g.lineTo(x + 4, y - 8); g.lineTo(x + 13, y + 20); g.lineTo(x - 13, y + 20); g.fill(); sprite(2, 12, x, y - 13, 1.1); sprite(1, 0, x, y + 9 - (DS.tick & 7), 0.9); }], ["捕虜をつれたボスは，飛んできた時だけ 撃つ．2発で 倒せる", function (x, y) { sprite(1, 0, x, y - 14, 0.9, { tint: "#e83a3a" }); sprite(2, 12, x, y + 2, 1.2); DS.g.fillStyle = "#e03a2a"; DS.g.fillRect(x - 1, y + 14 - (DS.tick & 3), 2, 7); }], ["合体して 弾が2列に．体も 2機ぶんに なるので 弾に注意", function (x, y) { sprite(1, 0, x - 7, y + 4, 1); sprite(1, 0, x + 7, y + 4, 1); DS.g.fillStyle = "#e03a2a"; var s = DS.tick * 2 % 14; DS.g.fillRect(x - 8, y - 12 - s / 2, 2, 7); DS.g.fillRect(x + 6, y - 12 - s / 2, 2, 7); }]].forEach(function (q, i) { var y = 25 + i * 49; K.box(165, y, 147, 46, 6, "#fffdf2"); K.box(167, y + 2, 40, 42, 5, "#0b1040"); q[1](187, y + 23); K.t("" + (i + 1), 212, y + 3, 12, "#c04a00"); K.p(q[0], 222, y + 5, 86, 38, 9.5, "#3a2a10", { lh: 1.2 }); });
    K.box(165, 173, 147, 34, 6, "#ff9a1a"); K.p("編隊で 止まっている時に ボスを倒すと，仲間は 敵になって 飛んでくる", 171, 175, 136, 30, 10, "#fff", { v: "m", lh: 1.2 });
  }

  // ---- きろく ----
  function drawRecord() {
    card(3, 3, 150, 60, "#0b1040", "#59e0ff"); K.t("じぶんの最高", 12, 8, 11, "#7fd8ff", { w: 80 }); K.t("" + save.best, 144, 20, 24, "#ffe23c", { a: "r", w: 132 }); K.t("ステージ " + (save.bestStage || "-"), 12, 47, 10, "#fff", { w: 70 }); K.t("やられた " + save.total, 144, 47, 10, "#ffb0b0", { a: "r", w: 60 });
    [["命中率", save.bestRatio ? save.bestRatio + "%" : "--", "5_0"], ["デュアル", save.duals, "1_0"], ["パーフェクト", save.perfects, "7_0"]].forEach(function (q, i) { var x = 157 + i * 54; card(x, 3, 52, 60); K.spr(q[2], x + 26, 17, 1.2, { c: 1 }); K.t(q[0], x + 26, 28, 9, "#4a4a78", { a: "c", w: 47 }); K.t("" + q[1], x + 26, 41, 15, "#22205a", { a: "c", w: 46 }); });
    card(3, 68, 314, 40, "#7a2ac0", "#ffb0f0"); K.t("チャレンジ", 11, 72, 10, "#ffd8ff", { w: 60 }); var ks = Object.keys(save.ch).map(Number).sort(function (a, b) { return a - b; }).slice(0, 8); if (!ks.length) K.t("ステージ 3 が さいしょ", 160, 82, 13, "#fff", { a: "c", w: 200 }); ks.forEach(function (n, i) { var x = 80 + i * 30, b = save.ch[n].best; K.t("" + n, x, 72, 9, "#ffd8ff", { a: "c" }); K.t(b === 40 ? "★" : "" + b, x, 84, 16, b === 40 ? "#ffe23c" : "#fff", { a: "c" }); });
    card(3, 112, 314, 100); [["得点", 76], ["ステージ", 128], ["当／撃", 196], ["命中率", 256], ["ミス", 304]].forEach(function (q) { K.t(q[0], q[1], 116, 9, "#7a7aa0", { a: "r", w: 50 }); });
    save.games.slice(0, 4).forEach(function (m, i) { var y = 129 + i * 15; if (i % 2 === 0) K.box(8, y - 1, 304, 14, 4, "#e8f0ff"); K.t("" + m.score, 76, y, 11, "#22205a", { a: "r", w: 64 }); K.t("" + m.stage, 128, y, 11, "#22205a", { a: "r" }); K.t(m.hits + "/" + m.shots, 196, y, 11, "#4a4a78", { a: "r", w: 60 }); K.t(m.shots ? ratio(m.hits, m.shots).toFixed(1) + "%" : "-", 256, y, 11, "#e08a00", { a: "r" }); K.t("" + m.deaths, 304, y, 11, "#e03a2a", { a: "r" }); });
    if (!save.games.length) K.t("遊んだゲームが ここに ならびます", 160, 150, 12, "#7a7aa0", { a: "c", w: 280 }); K.btn("reset", 218, 189, 92, 19, resetArm ? "もう一度で 消す" : "記録を消す", resetArm ? "#e03a2a" : "#6a6a98", "#fff", 11);
  }

  DS.start({
    assets: { art: "assets/art.png" },
    init: function (V) {
      var d = { play: 0, lives: 0, pstate: 0, chits: 0, phase: 0, beam: 0, bx: 0, capslot: 0, cap: 0, left: 0, fly: 0, wv: 0, grp: 0, chpat: 0, entry: 0, ex: 0, exn: 0, who: 1, twop: 0, res: 0 }, i; for (i = 0; i < 3; i++) d["st" + i] = 0; for (i = 0; i < 4; i++) { d["sh" + i] = 0; d["ht" + i] = 0; } for (i = 0; i < 7; i++) d["d" + i] = d["q" + i] = 0;
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("fresh")) save = blank(); var b = blank(); for (var n in b) if (save[n] === undefined) save[n] = b[n];
    },
    update: update,
    draw: function (g, V) {
      if (resetArm > 0) resetArm--; K.begin(); page(); if (tab === 0) { if (playing(V)) drawMain(V); else drawTitle(V); } else [0, drawCh, drawHow, drawRecord][tab](V);
      K.tabs(TABS, tab, { bg: "#0b1040", on: "#59e0ff", onT: "#0b1040", off: "#2a2a88", offT: "#cfe8ff", line: "#8ff0ff" });
    },
    tap: function (id) {
      if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); pick = -1; } else if (id.indexOf("wave:") === 0) pick = pick === +id.slice(5) ? -1 : +id.slice(5);
      else if (id === "reset") { if (resetArm > 0) { save = blank(); resetArm = 0; persist(); } else resetArm = 45; }
    }
  });
})();
