/* 沙羅曼蛇 2画面目 ―― この先の よほう
 *  そうび … この先の本物の景色と，出てくる敵・カプセルを落とす敵（横の面は横長，縦の面は縦長の窓）．パワーアップゲージ（光っている所をさわると装備），
 *           カプセルのストック．ボスは，きく場所の印と残りの体力
 *  ちず   … 6つの面の全体図．さわると大きく（ボスの写真，カプセルの場所，コツ）
 *  きろく … 自己ベスト，最近のゲーム，やられる直前の装備
 * 書き込みの中身はゲーム自身のパワーアップ処理と同じ（NOTES.md）
 */
(function () {
  "use strict";
  var GAME = {
    key: "salamander_ds", stockMax: 3, gaugeAddr: 0x68,
    cells: [["SPEED", "スピード"], ["MISSILE", "ミサイル"], ["RIPPLE", "リップル"], ["LASER", "レーザー"], ["OPTION", "オプション"], ["FORCE", "フォース"]],
    playing: function (V) { return V.mode === 5 && V.pstate >= 1 && V.pstate <= 5; },
    alive: function (V) { return V.mode === 5 && V.pstate === 3; },
    dying: function (V) { return V.pstate === 4 || V.pstate === 5; },
    // ゲームが受け付けない（マスが空白になっている）装備：$78 のビット
    have: function (V, i) { return (V.mask >> (i - 1) & 1) === 1 || (i === 5 && V.os0 && V.os1 && V.os2 ? true : false); },
    // 光っている所 p の装備を付ける書き込み（ゲージを消すのが先）
    equip: function (V, p) {
      var m = V.mask, w = [[0x68, 0]], y;
      if (p === 1) { w.push([0x70, V.speed + 1]); if (V.speed + 1 >= 10) w.push([0x78, m | 1]); }
      else if (p === 2) { w.push([0x76, V.missile + 1]); if (V.missile + 1 >= 2) w.push([0x78, m | 2]); }
      else if (p === 3) w.push([0x66, 1], [0x78, (m | 4) & ~8]);
      else if (p === 4) { if (V.weapon === 2) w.push([0x66, 3], [0x78, (m | 8) & ~4]); else w.push([0x66, 2], [0x78, m & ~4]); }
      else if (p === 5) {
        y = !V.os2 ? 2 : !V.os1 ? 1 : !V.os0 ? 0 : -1; if (y < 0) return null;
        w.push([0x83 + y, V.option], [0x7A, V.option + 1], [0x80 + y, 1]);
      } else w.push([0x72, 5], [0x78, m | 0x20]);
      return w;
    },
    // 書き込みが届いたかの判定
    done: function (V, p, before) {
      return p === 1 ? V.speed > before.sp : p === 2 ? V.missile > before.ms : p === 3 ? V.weapon === 1 : p === 4 ? V.weapon >= 2 && V.weapon !== before.wp : p === 5 ? V.option > before.op : V.shield > 0;
    },
    eq: function (V) { return { sp: V.speed, ms: V.missile, wp: V.weapon, op: V.option, sh: V.shield, g: V.gauge }; }
  };

  var W = 320, H = 240, NC = GAME.cells.length, NS = 6, tab = Math.min(2, +(DS.q.get("tab") || 0));
  function blank() { return { deaths: {}, far: {}, total: 0, best: 0, bestStage: 0, games: [], hist: [], stock: 0, touch: 0, stocked: 0 }; }
  var save = DS.load(GAME.key, blank());
  var prev = null, eqPrev = null, eqPrev2 = null, sess = null, expect = null, msg = "", msgT = 0, flash = 0, capsules = 0;

  function persist() { DS.save(GAME.key, save); }
  function say(s, t) { msg = s; msgT = t || 32; }
  function bcd(b) { return (b >> 4) * 10 + (b & 15); }
  function score(V, p) { return (bcd(V[p + "2"]) * 10000 + bcd(V[p + "1"]) * 100 + bcd(V[p + "0"])) * 10; }
  function need(p, i) { return i > p ? i - p : i + NC - p; }
  function jp(i) { return GAME.cells[i - 1][1]; }

  function equip(V) {
    var p = V.gauge, w;
    if (!GAME.alive(V)) return say("自機が 動ける ときだけ");
    if (p < 1 || p > NC) return say("カプセルを 取ると 光る");
    if (GAME.have(V, p)) return say(jp(p) + "は もう いっぱい");
    if (expect) return;
    w = GAME.equip(V, p); if (!w) return say(jp(p) + "は もう いっぱい");
    DS.writes(w);
    expect = { kind: "equip", p: p, before: GAME.eq(V), n: 0 }; flash = 10; save.touch++; persist();
    say(jp(p) + "が 付いた！");
  }
  function stockIn(V) {
    if (!GAME.alive(V)) return say("自機が 動ける ときだけ");
    if (V.gauge < 1) return say("ためる カプセルが ない");
    if (save.stock >= GAME.stockMax) return say("ストックは " + GAME.stockMax + "個まで");
    if (expect) return;
    DS.write(GAME.gaugeAddr, V.gauge - 1);
    expect = { kind: "in", g: V.gauge - 1, n: 0 };
    save.stock++; save.stocked++; persist(); say("カプセルを 1個 ためた");
  }
  function advance(V, i) {
    var n = i - V.gauge;
    if (!GAME.alive(V)) return say("自機が 動ける ときだけ");
    if (n <= 0) return say("光より 右の マスだけ");
    if (save.stock < n) return say("ストックが あと " + (n - save.stock) + "個 たりない");
    if (expect) return;
    DS.write(GAME.gaugeAddr, i);
    expect = { kind: "out", g: i, used: n, n: 0 };
    save.stock -= n; persist(); say(jp(i) + "まで 進めた！");
  }
  function tapCell(V, i) {
    if (i === V.gauge) equip(V);
    else if (i > V.gauge && save.stock > 0) advance(V, i);
    else if (!GAME.alive(V)) say("自機が 動ける ときだけ");
    else say(jp(i) + "まで あと " + need(V.gauge, i) + "個");
  }
  function undo() {
    if (expect.kind === "in") save.stock = Math.max(0, save.stock - 1);
    if (expect.kind === "out") save.stock = Math.min(GAME.stockMax, save.stock + expect.used);
    persist();
  }

  function update(V, first) {
    var play = GAME.playing(V), sc = score(V, "sc");
    if (expect) {
      var ok = expect.kind === "equip" ? V.gauge === 0 && GAME.done(V, expect.p, expect.before) : V.gauge === expect.g;
      if (ok) expect = null;
      else if (!GAME.alive(V) || ++expect.n > 8) { undo(); expect = null; say("間に あわなかった"); }
    }
    if (prev) {
      if (play && !prev.play) { sess = { score: 0, stage: 0, deaths: 0 }; save.stock = 0; capsules = 0; persist(); }
      if (play && prev.play && !expect && GAME.alive(V) && prev.alive && (V.gauge === prev.gauge + 1 || (prev.gauge === NC && V.gauge === 1))) capsules++;
      if (play && GAME.dying(V) && prev.alive) {
        var k = String(V.stage), e = eqPrev2 || eqPrev || GAME.eq(V);
        (save.deaths[k] = save.deaths[k] || []).push(V.pos); if (save.deaths[k].length > 40) save.deaths[k].shift();
        save.total++;
        save.hist.unshift({ st: V.stage, pos: V.pos, x: pos(V), e: e }); save.hist.length = Math.min(save.hist.length, 8);
        if (sess) sess.deaths++;
        capsules = 0; persist();
      }
      if (prev.play && !play && sess) {
        save.games.unshift({ score: sess.score, stage: sess.stage, deaths: sess.deaths }); save.games.length = Math.min(save.games.length, 6);
        sess = null; save.stock = 0; persist();
      }
    }
    if (play) {
      if (!sess) sess = { score: 0, stage: 0, deaths: 0 };
      sess.score = sc; sess.stage = V.stage;
      var ch = false;
      if (sc > save.best) { save.best = sc; ch = true; }
      if (V.stage + 1 > save.bestStage && V.stage < NS) { save.bestStage = V.stage + 1; ch = true; }
      if (V.stage < NS && V.pos < 0x80 && V.pos > (save.far[V.stage] || 0)) { save.far[V.stage] = V.pos; ch = true; }
      if (ch) persist();
    }
    if (GAME.alive(V)) { eqPrev2 = eqPrev; eqPrev = GAME.eq(V); }
    prev = { play: play, alive: GAME.alive(V), gauge: V.gauge };
  }
  DS.dbg = function () { return { stock: save.stock, expect: expect, msg: msg, total: save.total, hist: save.hist, deaths: save.deaths, boss: bossMax, far: save.far, capsules: capsules, games: save.games }; };

  // ---- この先の予報 ----  台本 [出る時の位置, 横, 縦, 絵, 数, かたさ]，落とし物 [位置, 横, 縦, 1＝はじめから浮かんでいる]
  var S = window.SAL || { len: [], gate: [], wave: [[], [], [], [], [], []], drop: [[], [], [], [], [], []] };
  var STAGE = ["細胞", "火山", "炎の 星", "体の 中", "神殿", "要塞"];
  var BOSS = ["ひとつ目の 脳", "4本うでの 機械", "炎の 竜", "がいこつ", "黄金の 王", "ゼロスフォース"];
  var TIP = ["肉の かべは うつと 道が あく．ボスは はじめ きかない．動きだしたら 目を ねらう", "おわりの 岩の かべは うって ほる．ボスは まわる うでを よけて まんなかへ", "上と 下から 炎の 柱が のびる．ボスの 首は かたい．頭を うつ", "せまい 道に カプセルが うかぶ．とび出す 目玉も こわせる", "3つの 船を こわすと 神殿へ．ボスの まわりの 玉は こわせない．顔を うつ", "へびを 2ひき たおすと 星の 目に きく．たおしたら 脱出．シャッターの すきまへ"];
  var BTIP = ["動きだすまで きかない．目を ねらう", "まわる うでを よけて まんなかへ", "首は かたい．頭を うつ", "とび出す 目玉も こわせる", "まわりの 玉は こわせない．顔を うつ", "へびを たおすと 下の 目に きく"];
  var imgs = {}, vel = 30, lastP = -1, big = -1, bossMax = 0;
  function up(s) { return (s & 1) === 1; }
  function img(n) { var e = imgs[n]; if (!e) { e = imgs[n] = new Image(); e.src = "assets/" + n + ".png"; } return e.complete && e.naturalWidth ? e : null; }
  function pos(V) { return (V.pos || 0) * (up(V.stage) ? 240 : 256) + (V.sl || 0); }
  function playing(V) { return GAME.playing(V) && V.stage < 6; }
  function track(V) { var p = pos(V); if (playing(V) && p >= lastP && p - lastP < 40 && lastP >= 0) vel = vel * 0.96 + (p - lastP) * 10 * 0.04; lastP = p; if (!boss(V)) bossMax = 0; else if (V.oh[18] < 200) bossMax = Math.max(bossMax, V.oh[18], 30); }
  function secs(V, x) { return Math.max(1, Math.round((x - pos(V)) / Math.max(15, vel))); }
  // ボスの きく場所は，いつも物の表の 18 番（絵の番号 1，かたさ＝残りの体力，240 以上は きかない）
  function boss(V) { var q = S.len[V.stage], p = pos(V); return !!(V.ot && playing(V) && q && (V.stage === 5 ? p > 5300 && p < 5800 : p > q - 30) && V.ot[18] === 1 && V.oh[18]); }
  S.drop.forEach(function (L, s) { L.forEach(function (d) { if (d[3]) return; var b = null, m = 70; S.wave[s].forEach(function (w) { var k = Math.abs(d[0] - w[0]) + Math.abs(up(s) ? d[1] - w[1] : d[2] - w[2]) * 0.6; if (k < m && !w[6]) { m = k; b = w; } }); if (b) b[6] = 1; }); });
  function free(s) { return S.drop[s].filter(function (d) { return d[3]; }); }
  function at(s, w) { return up(s) ? w[0] + 200 - w[2] : w[0] + w[1]; }            // 面のはじめからの道のり

  // ---- 絵 ----
  function foe(s, t, x, y, z) { if (ART[t]) K.spr(t, x, y, z, { c: 1 }); }
  function bg() { K.draw(K.cache("bg", 320, 240, function (g) { var q = g.createLinearGradient(0, 0, 320, 240), i, a; q.addColorStop(0, "#ffb23a"); q.addColorStop(0.5, "#ff6a4a"); q.addColorStop(1, "#d8327a"); g.fillStyle = q; g.fillRect(0, 0, 320, 240); g.lineWidth = 3; for (i = 0; i < 9; i++) { g.strokeStyle = i & 1 ? "rgba(255,240,160,.28)" : "rgba(255,255,255,.16)"; g.beginPath(); for (a = 0; a <= 320; a += 8) g.lineTo(a, 14 + i * 27 + Math.sin(a * 0.035 + i * 1.3) * 11 + Math.sin(a * 0.09 + i) * 4); g.stroke(); } for (i = 0; i < 20; i++) { g.fillStyle = "rgba(255,245,180,.35)"; g.beginPath(); g.arc(i * 97 % 320, i * 53 % 212, 1.5 + i % 4, 0, 7); g.fill(); } }), 0, 0); }
  function card(x, y, w, h, fill, line) { K.box(x, y + 1.5, w, h, 7, "rgba(80,10,40,.4)"); K.box(x, y, w, h, 7, fill || "#fffaf0", line || "#ff5a2a", 1.8); }
  function ring(x, y, r, c) { var g = DS.g; g.strokeStyle = c; g.fillStyle = "rgba(255,226,60,.35)"; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, r + Math.sin(DS.tick * 0.35), 0, 7); g.fill(); g.stroke(); }
  function target(x, y) { var g = DS.g, r = 9 + (DS.tick & 3) * 1.5, k; [["#000", 5], ["#ffe23c", 2.4]].forEach(function (c) { g.strokeStyle = c[0]; g.lineWidth = c[1]; g.beginPath(); g.arc(x, y, r, 0, 7); for (k = 0; k < 4; k++) { var a = k * 1.571; g.moveTo(x + Math.cos(a) * (r - 4), y + Math.sin(a) * (r - 4)); g.lineTo(x + Math.cos(a) * (r + 5), y + Math.sin(a) * (r + 5)); } g.stroke(); }); }
  // 本物の景色の窓．R＝場所，横の面は左から右，縦の面は下から上
  function radar(V, R) {
    if (boss(V)) return arena(V, R); var g = DS.g, s = V.stage, v = up(s), p = pos(V), z = v ? R.w / 256 : R.h / 200, x0 = p - (v ? 6 : 14), im = img("s" + s), end = S.len[s] || 9999 , far = (v ? R.h : R.w) / z, i;
    function X(d, c) { return v ? R.x + c * z : R.x + (d - x0) * z; } function Y(d, c) { return v ? R.y + R.h - (d - x0) * z : R.y + c * z; }
    function see(d) { return d > x0 - 20 && d < x0 + far + 20; }
    K.box(R.x - 2, R.y - 2, R.w + 4, R.h + 4, 6, "#000", "#ffe23c", 2); g.save(); K.path(g, R.x, R.y, R.w, R.h, 5); g.clip();
    if (im) { g.imageSmoothingEnabled = true; var a = Math.max(0, x0), b = Math.min(v ? im.height : im.width, x0 + far); if (b > a) { if (v) g.drawImage(im, 0, im.height - b, 256, b - a, R.x, Y(b, 0), R.w, (b - a) * z); else g.drawImage(im, a, 0, b - a, 200, X(a, 0), R.y, (b - a) * z, R.h); } g.imageSmoothingEnabled = false; }
    {
      (S.wave[s] || []).forEach(function (w) { if (w[0] < p) return; var d = at(s, w), c = v ? w[1] : w[2]; if (!see(d)) return; var x = X(d, c), y = Y(d, c); if (w[6]) ring(x, y, 7, "#ffd23c"); foe(s, w[3], x, y, z * 1.5); if (w[4] > 2 && w[4] < 13) K.t("×" + w[4], x + 6, y + 1, 9.5, "#fff", { o: "#301020", ow: 2.4 }); if (w[6]) K.spr("cap", x - 7, y - 8, 0.5, { c: 1 }); });
      free(s).forEach(function (d) { if (d[0] < p) return; var q = at(s, d); if (see(q)) { ring(X(q, v ? d[1] : d[2]), Y(q, v ? d[1] : d[2]), 7, "#ffd23c"); K.spr("cap", X(q, v ? d[1] : d[2]), Y(q, v ? d[1] : d[2]), 0.7, { c: 1 }); } });
      (S.gate[s] || []).concat([end]).forEach(function (q, j, L) { var e = q + (v ? 200 : 256), last = q === end && s !== 5; if (!see(e) || s === 5 && q === end) return; g.fillStyle = last ? "#e0203a" : "#e07000"; if (v) g.fillRect(R.x, Y(e, 0) - 3, R.w, 3); else g.fillRect(X(e, 0), R.y, 3, R.h); });
    }
    if (V.ot) {
      { g.fillStyle = "rgba(255,255,255,.1)"; if (v) g.fillRect(R.x, Y(p + 200, 0), R.w, 200 * z); else g.fillRect(X(p, 0), R.y, 256 * z, R.h); g.strokeStyle = "#fff"; g.lineWidth = 1.3; g.setLineDash([3, 3]); g.beginPath(); if (v) { g.moveTo(R.x, Y(p + 200, 0)); g.lineTo(R.x + R.w, Y(p + 200, 0)); } else { g.moveTo(X(p + 256, 0), R.y); g.lineTo(X(p + 256, 0), R.y + R.h); } g.stroke(); g.setLineDash([]); }
      for (i = 3; i < 19; i++) { var t = V.ot[i], ox = V.ox[i], oy = V.oy[i]; if (!t || ox > 250 || oy > 200) continue; var d = v ? p + 200 - oy : p + ox, c = v ? ox : oy, x = X(d, c), y = Y(d, c); if (t > 7 && t < 11) { ring(x, y, 8, "#ffd23c"); K.spr("cap", x, y, 0.8, { c: 1 }); } else foe(s, s + "_" + t, x, y, z * 1.2); }
      if (V.ot[1]) K.spr("p" + (v ? 1 : 0), X(v ? p + 200 - V.oy[1] : p + V.ox[1], v ? V.ox[1] : V.oy[1]), Y(v ? p + 200 - V.oy[1] : p + V.ox[1], v ? V.ox[1] : V.oy[1]), z * 1.5, { c: 1 });
      if (V.pstate < 4) { var pd = v ? p + 200 - V.oy[0] : p + V.ox[0], pc = v ? V.ox[0] : V.oy[0]; K.spr("p" + (v ? 1 : 0), X(pd, pc), Y(pd, pc), z * 1.5, { c: 1 }); }
    }
    g.restore();
    var near = Y(p + 200, 0); if (v) { K.t("この先", R.x + 4, near - 14, 10, "#ffe23c", { o: "#301020", ow: 2.6 }); K.t("いま", R.x + 4, near + 3, 10, "#fff", { o: "#301020", ow: 2.6 }); K.spr("p1", R.x + R.w - 31, R.y + R.h - 9, 0.5, { c: 1 }); K.t("×" + V.lives, R.x + R.w - 4, R.y + R.h - 15, 11.5, "#fff", { a: "r", o: "#301020", ow: 2.6 }); } else { K.t("いま", X(p, 0) + 3, R.y + R.h - 13, 9.5, "#fff", { o: "#301020", ow: 2.6 }); K.t("この先", X(p + 256, 0) + 4, R.y + R.h - 13, 9.5, "#ffe23c", { o: "#301020", ow: 2.6 }); }
  }
  // ボス戦の窓：いまの画面の全体（ボスの絵は，きく場所に合わせて動かす）と，写真・名前・コツ
  function arena(V, R) {
    var g = DS.g, s = V.stage, z = 0.413, w = 256 * z, h = 200 * z, v = up(s), x0 = R.x, y0 = v ? R.y + R.h - h : R.y, c = (S.core || [])[s] || [128, 100], ph = img("b" + s), i, t, ok = V.oh[18] < 200, cx = x0 + V.ox[18] * z, cy = y0 + V.oy[18] * z;
    K.box(R.x - 2, R.y - 2, R.w + 4, R.h + 4, 6, "#2a0a30", "#ffe23c", 2); g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip(); g.fillStyle = "#000"; g.fillRect(x0, y0, w, h); if (ph) { g.imageSmoothingEnabled = true; g.globalAlpha = 0.85; g.drawImage(ph, x0 + (V.ox[18] - c[0]) * z, y0 + (V.oy[18] - c[1]) * z, w, h); g.globalAlpha = 1; g.imageSmoothingEnabled = false; }
    for (i = 3; i < 18; i++) { t = V.ot[i]; if (!t || V.ox[i] > 250 || V.oy[i] > 200) continue; g.fillStyle = V.oh[i] > 200 ? "#c060ff" : "#ff8a3a"; g.strokeStyle = "#fff"; g.lineWidth = 1; g.beginPath(); g.arc(x0 + V.ox[i] * z, y0 + V.oy[i] * z, 3.6, 0, 7); g.fill(); g.stroke(); }
    if (ok) target(cx, cy); else { g.fillStyle = "#6a4a9a"; g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, 9, 0, 7); g.fill(); g.stroke(); K.t("×", cx, cy - 8.5, 17, "#fff", { a: "c" }); }
    if (V.pstate < 4) K.spr("p" + (v ? 1 : 0), x0 + V.ox[0] * z, y0 + V.oy[0] * z, 0.7, { c: 1 }); g.restore(); g.fillStyle = "#ffe23c"; if (v) g.fillRect(R.x, y0 - 2, R.w, 2); else g.fillRect(x0 + w, R.y, 2, R.h);
    if (v) { K.t(BOSS[s], R.x + R.w / 2, R.y + 5, 14, "#ffe23c", { a: "c", w: R.w - 6 }); K.p(BTIP[s], R.x + 5, R.y + 27, R.w - 9, 90, 13.5, "#fff", { lh: 1.25 }); }
    else { K.t(BOSS[s], x0 + w + 10, R.y + 5, 17, "#ffe23c", { w: R.w - w - 18 }); K.p(BTIP[s], x0 + w + 10, R.y + 30, R.w - w - 18, 48, 14, "#fff", { lh: 1.25 }); }
  }
  // ---- ひとこと ----  [見出し, つづき, 色, 絵, 体力の帯]
  function lack(V, e) { var n = 0, T = []; if (V.speed < e.sp) { T.push("スピード×" + (e.sp - V.speed)); n += e.sp - V.speed; } if (V.missile < e.ms) { T.push("ミサイル"); n += (e.ms - V.missile) * 2; } if (e.wp === 1 && V.weapon !== 1) { T.push("リップル"); n += 3; } if (e.wp >= 2 && V.weapon < e.wp) { T.push("レーザー"); n += 4 * (e.wp - Math.max(1, V.weapon)); } if (e.op > V.option) { T.push("オプション×" + (e.op - V.option)); n += (e.op - V.option) * 5; } return { n: n, t: T.join("・") }; }
  function advice(V) {
    var me = "p" + (up(V.stage) ? 1 : 0), s = V.stage, red = DS.tick >> 1 & 1 ? "#f0401a" : "#c81a2a", p, L, h = save.hist[0];
    if (msgT > 0) return [msg, "", "#1a8a9a", "cap"]; if (V.pstate === 6 && V.mode === 5) return ["ゲームオーバー", "STARTで つづきから", "#6a4a7a", me]; if (!playing(V)) return [V.mode === 2 ? "デモ" : "START で はじまる", "", "#3a5ad0", "p0"]; if (V.ph > 5) return ["クリア おめでとう！", "つぎは " + (V.loop + 1) + "周目", "#20a050", "p0"]; if (GAME.dying(V)) return ["やられた…", "その場から もう一度．装備は なくなる", "#6a4a7a", me];
    if (!V.ot) return ["面" + (s + 1) + " " + STAGE[s], "", "#3a5ad0", me]; p = pos(V);
    if (V.ph !== 3) return ["面" + (s + 1) + " " + STAGE[s], up(s) ? "上へ すすむ 面" : "右へ すすむ 面", "#3a5ad0", me];
    if (boss(V)) return V.oh[18] < 200 ? ["いまだ！ 印を うて", "", red, null, V.oh[18] / bossMax] : [s === 5 ? "へびを たおせ" : "いまは きかない", s === 5 ? "へびが いる あいだ 目に きかない" : "よけて 待つ", "#6a4a9a", null];
    if (s === 5 && p > 5850) return ["脱出だ！", "この先の すきまを 見て 先に よける", red, me];
    var G0 = (S.gate[s] || []).filter(function (q) { return q !== S.len[s] && p >= q - 8 && p < q + 24 && vel < 22; })[0]; if (G0) return ["ここで 止まる", "たおすと 先へ 進む", red, me];
    var end = s === 5 ? 5560 : S.len[s]; if (p > end - 260 && p < end + 40) return ["ボスだ！", BOSS[s], red, me];
    var c1 = false; for (var i = 3; i < 19; i++) if (V.ot[i] > 7 && V.ot[i] < 11 && V.ox[i] < 250 && V.oy[i] < 200) c1 = true; if (c1) return ["カプセルを とれ！", "", "#d07800", "cap"];
    var gg = V.gauge; if (gg && !GAME.have(V, gg)) return [jp(gg) + "が 付く", "光る マスに タッチ", "#d86000", "cap"];
    var W1 = (S.wave[s] || []).filter(function (w) { return w[0] >= p + 2; }), d = W1.filter(function (w) { return w[6]; })[0]; if (d && secs(V, d[0]) < 9) return ["カプセル あと " + secs(V, d[0]) + "秒", "印の 敵を たおす", "#b06a00", d[3]];
    if (h && sess && sess.deaths && (L = lack(V, h.e)).n) return ["もとの 装備まで あと " + L.n + "個", L.t, "#1a8a5a", "cap"];
    var w = W1[0]; if (w && secs(V, w[0]) < 20) return ["つぎの 敵 " + secs(V, w[0]) + "秒", (w[4] > 1 ? w[4] + "体 " : "") + (up(s) ? w[2] > 150 ? "うしろから" : w[1] < 90 ? "左の ほう" : w[1] > 166 ? "右の ほう" : "まんなか" : w[1] < 30 ? "うしろから" : w[2] < 75 ? "上の ほう" : w[2] > 130 ? "下の ほう" : "まんなか"), "#3a5ad0", w[3]];
    return ["面" + (s + 1) + " " + STAGE[s], up(s) ? "上へ すすむ 面" : "右へ すすむ 面", "#3a5ad0", me];
  }
  function strip(q, x, y, w, h) {
    var a = q[3] && ART[q[3]], tall = h > 36; K.box(x, y + 1.5, w, h, 8, "rgba(80,10,40,.45)"); K.box(x, y, w, h, 8, q[2], "#fff", 2); if (a) K.spr(q[3], x + 19, y + h / 2, Math.min(1.5, 25 / a[3], 29 / a[2]), { c: 1 }); var x1 = x + (a ? 38 : 9), ww = w - (a ? 44 : 16);
    if (tall) { K.t(q[0], x1, y + 5, 17, "#fff", { w: ww, o: "rgba(60,0,30,.45)", ow: 2.6 }); if (q[4] !== undefined) K.bar(x1, y + 27, ww, 12, q[4], "#ffe23c", "#4a0a1a", "#fff"); else K.p(q[1], x1, y + 24, ww, 20, 12, "#fff", { v: "m", lh: 1.1 }); return; }
    var m = q[1] || q[4] !== undefined ? 168 : ww, t = Math.min(m, K.tw(q[0], 18)); K.t(q[0], x1, y + 6, 18, "#fff", { w: t + 1, o: "rgba(60,0,30,.45)", ow: 2.6 }); if (q[4] !== undefined) K.bar(x1 + t + 8, y + 8, ww - t - 8, 14, q[4], "#ffe23c", "#4a0a1a", "#fff"); else if (q[1]) K.p(q[1], x1 + t + 8, y + 2, ww - t - 8, h - 4, 12.5, "#fff", { v: "m", lh: 1.12 });
  }
  // ---- ゲージ ----
  function icon(i, x, y) {
    var g = DS.g, k; g.lineCap = "round"; if (i === 1) for (k = 0; k < 3; k++) K.arrow(g, x - 8 + k * 8, y, 0, 5.4, ["#ffd23c", "#ff9a2a", "#ff5a2a"][k]);
    else if (i === 2) { g.fillStyle = "#f0f4ff"; K.path(g, x - 9, y - 3, 13, 6, 3); g.fill(); g.fillStyle = "#ff5a2a"; g.beginPath(); g.moveTo(x + 4, y - 3); g.lineTo(x + 10, y); g.lineTo(x + 4, y + 3); g.fill(); }
    else if (i === 3) { g.strokeStyle = "#5ae0ff"; g.lineWidth = 2; [4, 7, 10].forEach(function (r, j) { g.beginPath(); g.ellipse(x - 7 + j * 7, y, 2.5 + j, r - 1, 0, 0, 7); g.stroke(); }); }
    else if (i === 4) { g.strokeStyle = "#5ab0ff"; g.lineWidth = 5; g.beginPath(); g.moveTo(x - 11, y); g.lineTo(x + 11, y); g.stroke(); g.strokeStyle = "#fff"; g.lineWidth = 2; g.stroke(); }
    else if (i === 5) [[-6, 3], [6, -3]].forEach(function (q) { var r = g.createRadialGradient(x + q[0] - 1, y + q[1] - 2, 1, x + q[0], y + q[1], 7); r.addColorStop(0, "#fff"); r.addColorStop(0.5, "#ffb04a"); r.addColorStop(1, "#e0401a"); g.fillStyle = r; g.beginPath(); g.arc(x + q[0], y + q[1], 6, 0, 7); g.fill(); });
    else { g.strokeStyle = "#ff7a3a"; g.lineWidth = 2.6; g.beginPath(); g.arc(x, y, 10, 0, 7); g.stroke(); K.spr("p0", x, y, 0.55, { c: 1 }); }
  }
  function lv(V, i) { return i === 1 ? V.speed ? "×" + V.speed : "" : i === 2 ? V.missile ? "×" + V.missile : "" : i === 3 ? V.weapon === 1 ? "ON" : "" : i === 4 ? V.weapon >= 2 ? V.weapon > 2 ? "×2" : "ON" : "" : i === 5 ? V.option ? "×" + V.option : "" : V.shield ? "" + V.shield : ""; }
  function cell(V, i, x, y, w, h, play) {
    var p = play ? V.gauge : 0, bl = DS.tick >> 1 & 1, lit = p === i, got = GAME.have(V, i), ok = GAME.alive(V), reach = !lit && i > p && save.stock >= i - p && ok, v = play ? lv(V, i) : "", on = v !== "", mx = x + w / 2;
    K.box(x, y + 1.5, w, h, 7, "rgba(80,10,40,.45)"); K.box(x, y, w, h, 7, lit ? got ? "#d8c8a0" : bl ? "#ffe45a" : "#ffb42a" : on ? "#2a6ae0" : "#fffaf0", lit ? "#e0202a" : reach ? "#20b050" : on ? "#fff" : "#e0a080", lit || reach ? 2.8 : 1.5); K.box(x + 4, y + 4, w - 8, 22, 5, "#2a1030"); icon(i, mx, y + 15);
    if (on) K.t(v, x + w - 6, y + 15, 10.5, "#ffe14a", { a: "r", o: "#2a1030", ow: 3 }); K.t(jp(i), mx, y + 28, 11, lit ? "#8a1a00" : on ? "#fff" : "#5a2030", { a: "c", w: w - 5 }); if (lit) K.t(got ? "ずみ" : "タッチ", mx, y + h - 15, 12.5, "#8a1a00", { a: "c", w: w - 6 }); else if (play) K.t("あと" + need(p, i), mx, y + h - 15, 12, reach ? on ? "#8aff9a" : "#0a8a3a" : on ? "#fff" : "#a06060", { a: "c", w: w - 6 }); DS.hit("cell:" + i, x - 1, y - 2, w + 2, h + 3);
  }
  function stock(V, x, y, w) {
    var i, can = GAME.alive(V) && V.gauge >= 1 && save.stock < GAME.stockMax; card(x, y, w, 26, "#fffaf0", save.stock ? "#ffb400" : "#e0a080"); K.t("ストック", x + 7, y + 7.5, 11, "#5a2030", { w: 42 }); for (i = 0; i < GAME.stockMax; i++) { K.box(x + 51 + i * 24, y + 3, 22, 20, 5, "#f0dcd0", i < save.stock ? "#ffb400" : "#d8b8a8", 1.2); if (i < save.stock) K.spr("cap", x + 62 + i * 24, y + 13, 0.95, { c: 1 }); }
    K.btn("stock", x + w + 4, y + 1.5, 66, 23, "ためる", can ? "#20a050" : "#b89aa0", "#fff", 13.5);
  }
  function lives(V, x, y, play) { K.spr("p0", x, y, 0.75, { c: 1 }); K.t("×" + (play ? V.lives : 0), x + 15, y - 7.5, 14, "#5a2030", { w: 30 }); }
  function drawTitle(V) {
    var g = DS.g, t = DS.tick, im = img("s2"), x = t * 1.2 % 3600; K.box(0.5, 0.5, 319, 87, 6, "#000", "#ffe23c", 2); g.save(); K.path(g, 2, 2, 316, 84, 5); g.clip(); if (im) { g.imageSmoothingEnabled = true; g.drawImage(im, 300 + x, 0, 752, 200, 2, 2, 316, 84); g.imageSmoothingEnabled = false; } K.spr("p0", 60 + Math.sin(t * 0.05) * 14, 58 + Math.sin(t * 0.13) * 6, 1.3, { c: 1 }); g.restore(); K.t("沙羅曼蛇", 160, 12, 34, "#ffe23c", { a: "c", o: "#c01a2a", ow: 7, w: 290, f: "serif", b: 900 }); K.t("自己ベスト " + save.best, 310, 72, 11, "#fff", { a: "r", o: "#301020", ow: 3 });
  }
  function drawGauge(V) {
    var play = playing(V) && V.ph < 6, i, g = DS.g;
    if (play && up(V.stage)) { radar(V, { x: 3, y: 3, w: 106, h: 206 }); strip(advice(V), 114, 1.5, 204, 47); for (i = 0; i < 6; i++) cell(V, i + 1, 114 + i % 3 * 68.5, 52.5 + (i / 3 | 0) * 64, 67, 60, play); stock(V, 114, 182, 128); }
    else { if (play) radar(V, { x: 2, y: 2, w: 316, h: 83 }); else drawTitle(V); strip(advice(V), 2, 90.5, 316, 30); for (i = 0; i < 6; i++) cell(V, i + 1, 1.5 + i * 53, 124.5, 51.5, 56, play); stock(V, 2, 185.5, 128); card(206, 185.5, 112, 26); lives(V, 224, 198.5, play); K.t(play ? "面" + (V.stage + 1) + (V.loop ? "・" + (V.loop + 1) + "周目" : "") : "", 313, 192, 12.5, "#d02040", { a: "r", w: 54 }); }
    if (flash > 0) { flash--; g.fillStyle = "rgba(255,255,255," + flash / 14 + ")"; if (play && up(V.stage)) g.fillRect(112, 50, 208, 130); else g.fillRect(0, 122, 320, 62); }
  }
  // ---- ちず ----  縦の面は 右へ たおして 見せる（右＝先）
  function flat(s) { var im = img("s" + s); if (!im) return null; if (!up(s)) return { c: im, k: 1, w: im.width, h: 200 }; var z = Math.min(0.5, 3600 / im.height), c = K.cache("rot" + s, im.height * z, 256 * z, function (g) { g.imageSmoothingEnabled = true; g.translate(im.height * z, 0); g.rotate(Math.PI / 2); g.drawImage(im, 0, 0, 256 * z, im.height * z); }, 1); return { c: c, k: z, w: im.height, h: 256 }; }
  function draw1(f, a, b, x, y, w, h) { b = Math.min(b, f.w); if (b <= a) return; var g = DS.g; g.imageSmoothingEnabled = true; g.drawImage(f.c, a * f.k, 0, (b - a) * f.k, f.h * f.k, x, y, w, h); g.imageSmoothingEnabled = false; }
  function face(s) { return ({ 0: 92, 1: 50, 2: 128, 3: 50, 4: 110, 5: 62 })[s]; }
  function here(V, s) { return playing(V) && V.stage === s; }
  function drawMap(V) {
    var g = DS.g, s; if (big >= 0) return drawBig(V, big);
    for (s = 0; s < 6; s++) { var y = 1.5 + s * 35.2, me = here(V, s), len = (S.len[s] || 5000) + 256, f = flat(s), x0 = 74, w = 206; card(2, y, 316, 33, me ? "#ffe23c" : "#fffaf0", me ? "#d02040" : "#ff8a5a"); K.t("" + (s + 1), 13, y + 6, 22, "#d02040", { a: "c" }); K.t(STAGE[s], 25, y + 4, 12, "#5a2030", { w: 46 }); K.arrow(g, 31, y + 24.5, up(s) ? -1.57 : 0, 5, "#e06000"); K.t(up(s) ? "上へ" : "右へ", 40, y + 19, 10, "#e06000", { w: 30 }); K.box(x0 - 1, y + 3, w + 2, 27, 3, "#000"); if (f) draw1(f, 0, len, x0, y + 4, w, 25); var bi = img("b" + s); if (bi) { g.imageSmoothingEnabled = true; g.drawImage(bi, face(s), 40, 128, 118, 285, y + 3, 30, 27); g.imageSmoothingEnabled = false; } if (me) { var px = x0 + Math.min(1, (pos(V) + 50) / len) * w; K.spr("p0", px, y + 17, 0.6, { c: 1 }); K.arrow(g, px, y + 5 + (DS.tick >> 2 & 1), 1.57, 5, "#ffe23c"); } DS.hit("st:" + s, 2, y, 316, 35); }
  }
  function drawBig(V, s) {
    var g = DS.g, k, len = (S.len[s] || 5000) + 256, half = len / 2, z = 314 / half, f = flat(s), m = here(V, s), p = pos(V), H1 = f ? f.h : 200; K.btn("st:back", 2, 3, 58, 23, "もどる", "#3a5ad0", "#fff", 12); K.t("面" + (s + 1) + " " + STAGE[s], 68, 4, 18, "#fff", { o: "#a01a30", ow: 4, w: 160 }); K.t(up(s) ? "上へ すすむ 面" : "右へ すすむ 面", 314, 8, 12, "#fff", { a: "r", o: "#a01a30", ow: 3, w: 100 });
    for (k = 0; k < 2; k++) { var y = 30 + k * 46, X = function (v) { return 3 + (v - k * half) * z; }, inn = function (x) { return x > -4 && x < 324; }; K.box(2, y, 316, 44, 4, "#000", "#ffe23c", 1.5); g.save(); g.beginPath(); g.rect(3, y + 1, 314, 42); g.clip(); if (f) { var a = k * half, b = Math.min(a + half, f.w); draw1(f, a, b, 3, y + 1, (b - a) * z, 42); }
      (S.wave[s] || []).forEach(function (w) { if (!w[6]) return; var x = X(at(s, w)); if (inn(x)) K.spr("cap", x, y + 1 + (up(s) ? w[1] / 256 : w[2] / 200) * 42, 0.6, { c: 1 }); }); free(s).forEach(function (d) { var x = X(at(s, d)); if (inn(x)) K.spr("cap", x, y + 1 + d[1] / 256 * 42, 0.6, { c: 1 }); });
      (S.gate[s] || []).forEach(function (q) { var x = X(q + 230); if (inn(x) && q < S.len[s] - 400) { g.fillStyle = "#e07000"; g.fillRect(x, y, 2.5, 44); K.t("止まる", x - 3, y + 2, 10, "#ffe23c", { a: "r", o: "#701000", ow: 3 }); } });
      save.hist.forEach(function (h) { if (h.st === s && h.x !== undefined) { var x = X(h.x + 60); if (inn(x)) K.t("×", x, y + 27, 13, "#ff5a3a", { a: "c", o: "#fff", ow: 2 }); } }); if (m && inn(X(p + 50))) { K.spr("p0", X(p + 50), y + 24, 0.9, { c: 1 }); K.arrow(g, X(p + 50), y + 8 + (DS.tick >> 2 & 1), 1.57, 5, "#ffe23c"); } g.restore(); }
    var ph = img("b" + s), E = {}, n = 0; card(2, 124, 92, 88, "#1c0a20"); if (ph) { g.imageSmoothingEnabled = true; g.drawImage(ph, face(s) - 10 < 0 ? 0 : face(s) - 10, 10, 150, 160, 5, 127, 86, 82); g.imageSmoothingEnabled = false; } K.t("ボス", 8, 128, 11, "#ffe23c", { o: "#301020", ow: 3 });
    (S.wave[s] || []).forEach(function (w) { E[w[3]] = (E[w[3]] || 0) + w[4]; }); card(98, 124, 220, 34, "#3a1a48", "#ffe23c"); var seen = {}; Object.keys(E).sort(function (a, b) { return E[b] - E[a]; }).forEach(function (t) { var a = ART[t], c = a && a[2] + "x" + a[3]; if (!a || n > 7 || seen[c] > 1) return; seen[c] = (seen[c] || 0) + 1; foe(s, t, 114 + 26.5 * n++, 141, Math.min(1.15, 24 / a[3], 24 / a[2])); });
    card(98, 162, 220, 50, "#fff4d0", "#ffb400"); K.t(BOSS[s], 105, 164.5, 12, "#d02040", { w: 130 }); K.t("ミス " + (save.deaths[s] || []).length, 311, 165, 11, "#8a5a60", { a: "r", w: 70 }); K.p(TIP[s], 105, 179, 207, 31, 11.5, "#5a2030", { lh: 1.16 });
  }
  // ---- きろく ----
  function drawRecord(V) {
    var i; card(2, 2, 188, 58, "#d02040", "#ffe23c"); K.t("自己ベスト", 12, 7, 11.5, "#ffe0d0", { w: 100 }); K.t("" + save.best, 182, 21, 29, "#fff", { a: "r", w: 170 }); card(194, 2, 124, 58); K.t("いちばん 先", 203, 7, 11, "#a06060", { w: 60 }); K.t(save.bestStage ? "面" + save.bestStage : "-", 311, 5, 15, "#d02040", { a: "r", w: 50 }); K.t("ミスの 合計", 203, 27, 11, "#a06060", { w: 64 }); K.t("" + save.total, 311, 25, 15, "#d02040", { a: "r", w: 50 }); K.t("タッチ装備 " + save.touch, 311, 46, 10, "#a06060", { a: "r", w: 106 });
    card(2, 65, 316, 62); K.t("さいきんの ゲーム", 11, 69, 11, "#a06060", { w: 140 }); if (!save.games.length) K.t("まだ ありません", 160, 92, 13, "#c0a0a0", { a: "c" }); save.games.slice(0, 3).forEach(function (q, k) { var y = 82 + k * 14; K.t("" + q.score, 108, y, 13, "#5a2030", { a: "r" }); K.t("面" + (q.stage + 1), 130, y, 12.5, "#d02040", { w: 80 }); K.t("ミス " + q.deaths, 308, y, 12.5, "#d02040", { a: "r", w: 80 }); });
    card(2, 132, 316, 80); K.t("やられる 直前の 装備", 11, 136, 11, "#a06060", { w: 160 }); if (!save.hist.length) K.t("まだ ありません", 160, 166, 13, "#c0a0a0", { a: "c" });
    save.hist.slice(0, 2).forEach(function (h, k) { var y = 152 + k * 29, e = h.e, F = { speed: e.sp, missile: e.ms, weapon: e.wp, option: e.op, shield: e.sh }; K.t("面" + (h.st + 1), 12, y + 6, 12.5, "#d02040", { w: 50 }); for (i = 1; i <= 6; i++) { var v = lv(F, i), x = 64 + (i - 1) * 42, g = DS.g; K.box(x, y, 40, 26, 5, v ? "#2a1030" : "#f0e0d8", v ? "#ff8a3a" : "#e0c8c0", 1.2); g.save(); g.globalAlpha = v ? 1 : 0.25; g.translate(x + 15, y + 13); g.scale(0.82, 0.82); icon(i, 0, 0); g.restore(); if (v && v !== "ON") K.t(v.replace("×", ""), x + 37, y + 11, 12, "#fff", { a: "r", o: "#301020", ow: 2 }); } });
    var arm = resetArm && DS.tick - resetArm < 45; K.btn("reset", 216, 134, 96, 16, arm ? "もう一度で 消える" : "記録を 消す", arm ? "#e0301a" : "#b89aa0", "#fff", 10);
  }

  var resetArm = 0, TABV = [["そうび", "p0"], ["ちず", "0_64"], ["きろく", "cap"]];
  DS.start({
    assets: { art: "assets/art.png" },
    init: function (V) {
      var d = { mode: 0, pstate: 0, lives: 0, stage: 0, pos: 0, gauge: 0, speed: 0, missile: 0, weapon: 0, option: 0, shield: 0, mask: 0, os0: 0, os1: 0, os2: 0, sc0: 0, sc1: 0, sc2: 0, hi0: 0, hi1: 0, hi2: 0, sl: 0, ph: 3, loop: 0, core: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("fresh")) save = blank();
      var b = blank(); for (var n in b) if (save[n] === undefined) save[n] = b[n];
    },
    update: function (V, first) { track(V); update(V, first); },
    draw: function (g, V) { if (msgT > 0) msgT--; K.begin(); bg(); [drawGauge, drawMap, drawRecord][tab](V); K.tabs(TABV, tab, { bg: "#a01a30", on: "#ffe23c", onT: "#8a1020", off: "#f07050", offT: "#fff", line: "#fff" }); },
    tap: function (id) {
      if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); if (tab === 1) big = -1; } else if (id.indexOf("cell:") === 0) tapCell(DS.V, +id.slice(5)); else if (id === "stock") stockIn(DS.V); else if (id === "st:back") big = -1; else if (id.indexOf("st:") === 0) big = +id.slice(3);
      else if (id === "reset") { if (resetArm && DS.tick - resetArm < 45) { save = blank(); persist(); resetArm = 0; } else resetArm = DS.tick; }
    }
  });
})();
