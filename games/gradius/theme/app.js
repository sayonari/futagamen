/* グラディウス（アルキメンデス編） 2画面目 ―― この先の見える操縦席
 *  そうび … この先 2画面半の本物の地形と，そこで出てくる敵・カプセルを持つ敵・かくし 1UP と 5000 点．パワーアップゲージ（光っている所をさわると装備），カプセルのストック，元の装備への復活ナビ
 *  ちず   … 7 面の全体図：今の位置，復活地点，やられた場所，かくし物，カプセルを持つ敵．面をさわると大きく
 *  きろく … 自己ベスト，最近のゲーム，やられる直前の装備
 * 書き込みの中身はゲーム自身のパワーアップ処理（$899A〜）と同じ（くわしくは NOTES.md）
 */
(function () {
  "use strict";
  var ROM = window.GR_ROM || { len: [14, 14, 14, 14, 14, 14, 14], page: [[], [], [], [], [], [], []], tile: [], wave: [[], [], [], [], [], [], []] };
  var A = { gauge: 0x42, speed: 0x40, missile: 0x41, weapon: 0x44, option: 0x45, shield: 0x46 };
  var CELLJ = ["スピードアップ", "ミサイル", "ダブル", "レーザー", "オプション", "バリア"];
  var STAGES = ["火山", "ストーンヘンジ", "モアイ", "逆火山", "触手", "細胞", "要塞"];
  var STOCK_MAX = 3, KEY = "gradius_ds";
  var TABS = [["そうび", "ship"], ["ちず", "8f"], ["きろく", "04"]], tab = +(DS.q.get("tab") || 0);
  function blank() { return { deaths: {}, total: 0, best: 0, bestStage: 0, games: [], hist: [], stock: 0, touch: 0, stocked: 0 }; }
  var save = DS.load(KEY, blank());
  var prev = null, eqPrev = null, eqPrev2 = null, sess = null, expect = null, msg = "", msgT = 0, flash = 0, capsules = 0;

  function persist() { DS.save(KEY, save); }
  function say(s, t) { msg = s; msgT = t || 32; }
  function bcd(b) { return (b >> 4) * 10 + (b & 15); }
  function score(V, p) { return (bcd(V[p + "2"]) * 10000 + bcd(V[p + "1"]) * 100 + bcd(V[p + "0"])) * 10; }
  function playing(V) { return V.mode === 5 && V.lives < 0x80; }
  function alive(V) { return playing(V) && V.pstate === 1; }
  function eq(V) { return { sp: V.speed, ms: V.missile, wp: V.weapon, op: V.option, sh: V.shield, g: V.gauge }; }
  function pos(V) { return V.posh * 256 + V.posl; }
  function stageLen(s) { return (ROM.len[s] || 14) * 256; }
  function boss(V) { return V.phase > 0x80 && V.phase < 0xA0; }
  // 光が p のとき，マス i（1〜6）まであと何個か
  function need(p, i) { return i > p ? i - p : i + 6 - p; }
  // ゲームが「もう付いている」として受け付けない装備か
  function have(V, i) {
    return (i === 2 && V.missile) || (i === 3 && V.weapon === 2) || (i === 4 && V.weapon === 1) || (i === 5 && V.option >= 2) || (i === 6 && V.shield) ? true : false;
  }

  // ---- 書き込み ----
  // 光っている所の装備を付ける：ゲージを消す → 装備の値（今の値から計算した絶対値）の順
  function equip(V) {
    var p = V.gauge, w;
    if (!alive(V)) return say("自機が 動ける ときだけ");
    if (p < 1 || p > 6) return say("カプセルを とると 光る");
    if (have(V, p)) return say(CELLJ[p - 1] + "は もう 付いている");
    if (expect) return;
    w = p === 1 ? [A.speed, V.speed + 1] : p === 2 ? [A.missile, 1] : p === 3 ? [A.weapon, 2] : p === 4 ? [A.weapon, 1] : p === 5 ? [A.option, V.option + 1] : [A.shield, 5];
    DS.writes([[A.gauge, 0], w]);
    expect = { kind: "equip", g: 0, a: w, n: 0 }; flash = 10; save.touch++; persist();
    say(CELLJ[p - 1] + "を 付けた！");
  }
  function stockIn(V) {
    if (!alive(V)) return say("自機が 動ける ときだけ");
    if (V.gauge < 1) return say("ためる カプセルが ない");
    if (save.stock >= STOCK_MAX) return say("ストックは " + STOCK_MAX + "個まで");
    if (expect) return;
    DS.write(A.gauge, V.gauge - 1);
    expect = { kind: "in", g: V.gauge - 1, from: V.gauge, n: 0 };
    save.stock++; save.stocked++; persist(); say("カプセルを 1個 ためた");
  }
  function advance(V, i) {
    var p = V.gauge, n = i - p;
    if (!alive(V)) return say("自機が 動ける ときだけ");
    if (n <= 0) return say("光より 右の マスだけ");
    if (save.stock < n) return say("ストックが あと " + (n - save.stock) + "個 たりない");
    if (expect) return;
    DS.write(A.gauge, i);
    expect = { kind: "out", g: i, from: p, used: n, n: 0 };
    save.stock -= n; persist(); say(CELLJ[i - 1] + "まで 進めた！");
  }
  function tapCell(V, i) {
    if (i === V.gauge) equip(V);
    else if (i > V.gauge && save.stock > 0) advance(V, i);
    else if (!alive(V)) say("自機が 動ける ときだけ");
    else say(CELLJ[i - 1] + "まで あと " + need(V.gauge, i) + "個");
  }

  function update(V, first) {
    var play = playing(V), sc = score(V, "sc");
    // 書き込みの確認（届かなかったら 1 回だけやり直し，だめならストックの勘定を戻す）
    if (expect) {
      var ok = V.gauge === expect.g && (!expect.a || V[expect.a[0] === A.speed ? "speed" : expect.a[0] === A.missile ? "missile" : expect.a[0] === A.weapon ? "weapon" : expect.a[0] === A.option ? "option" : "shield"] >= expect.a[1] || (expect.a && expect.a[0] === A.weapon && V.weapon === expect.a[1]));
      if (expect.a && expect.a[0] === A.weapon) ok = V.gauge === expect.g && V.weapon === expect.a[1];
      if (ok || !alive(V)) {
        if (!ok && expect.kind === "in") save.stock = Math.max(0, save.stock - 1);
        if (!ok && expect.kind === "out") save.stock = Math.min(STOCK_MAX, save.stock + expect.used);
        if (!ok) { persist(); say("間に あわなかった"); }
        expect = null;
      } else if (++expect.n > 8) {
        if (expect.kind === "in") save.stock = Math.max(0, save.stock - 1);
        if (expect.kind === "out") save.stock = Math.min(STOCK_MAX, save.stock + expect.used);
        persist(); expect = null; say("間に あわなかった");
      }
    }
    if (prev) {
      // ゲーム開始
      if (play && !prev.play) { sess = { score: 0, stage: 0, loop: 0, deaths: 0 }; save.stock = 0; capsules = 0; persist(); }
      // カプセルを取った（光が 1 つ進んだ）
      if (play && prev.play && !expect && V.pstate === 1 && prev.pstate === 1 && (V.gauge === prev.gauge + 1 || (prev.gauge === 6 && V.gauge === 1))) capsules++;
      // やられた：自機の状態が 1→2．直前の装備は 2 回前の値（やられた瞬間の値はまだ残っているが念のため）
      if (play && V.pstate === 2 && prev.pstate === 1) {
        var k = String(V.stage), e = eqPrev2 || eqPrev || eq(V);
        (save.deaths[k] = save.deaths[k] || []).push(pos(V)); if (save.deaths[k].length > 40) save.deaths[k].shift();
        save.total++;
        save.hist.unshift({ st: V.stage, lp: V.loop, pos: pos(V), e: e }); save.hist.length = Math.min(save.hist.length, 8);
        if (sess) sess.deaths++;
        capsules = 0; persist();
      }
      // ゲームオーバー（残機が $FF）またはプレイ終了
      if (prev.play && !play && sess) {
        save.games.unshift({ score: sess.score, stage: sess.stage, loop: sess.loop, deaths: sess.deaths }); save.games.length = Math.min(save.games.length, 6);
        sess = null; save.stock = 0; persist();
      }
    }
    if (play) {
      if (!sess) sess = { score: 0, stage: 0, loop: 0, deaths: 0 };
      sess.score = sc; sess.stage = V.stage; sess.loop = V.loop;
      var reach = V.loop * 7 + V.stage + 1;
      if (sc > save.best || reach > save.bestStage) { save.best = Math.max(save.best, sc); save.bestStage = Math.max(save.bestStage, reach); persist(); }
    }
    if (V.pstate === 1) { eqPrev2 = eqPrev; eqPrev = eq(V); }
    prev = { play: play, pstate: V.pstate, gauge: V.gauge };
  }
  DS.dbg = function () { return { stock: save.stock, expect: expect, msg: msg, total: save.total, hist: save.hist, deaths: save.deaths, capsules: capsules, games: save.games }; };

  // ---- この先の予報 ----  台本 [出る位置, 絵, 数, 高さ, カプセル, 左から]
  function ahead(V, from, to) { var p = pos(V); return (ROM.wave[V.stage] || []).filter(function (w) { return w[0] >= p + from && w[0] <= p + to; }); }
  function secs(V, w) { return Math.max(0, Math.round((w[0] - pos(V)) / 30)); }      // 面は 2 コマに 1 ドット進む
  function lack(V) { var h = save.hist[0]; if (!h || !sess || !sess.deaths) return null; var e = h.e, L = [], n = 0; if (V.speed < e.sp) { L.push(["スピード", e.sp - V.speed]); n += e.sp - V.speed; } if (e.ms && !V.missile) { L.push(["ミサイル", 1]); n += 2; } if (e.wp && V.weapon !== e.wp) { L.push([e.wp === 1 ? "レーザー" : "ダブル", 1]); n += e.wp === 1 ? 4 : 3; } if (e.op > V.option) { L.push(["オプション", e.op - V.option]); n += (e.op - V.option) * 5; } return L.length ? { L: L, n: n } : null; }

  // ---- 地形 ----
  function page(s, p, z) {
    var id = ROM.page[s] && ROM.page[s][p]; if (id === undefined) return null; return K.cache("p" + id + "," + z, 256 * z, 224 * z, function (g) { g.scale(z, z); g.imageSmoothingEnabled = true; var q = ROM.tile[id]; for (var i = 0; i < 56; i++) { var t = q.charCodeAt(i) - 256; g.drawImage(DS.img.tiles, t % 16 * 32, (t >> 4) * 32, 32, 32, (i & 7) * 32, (i >> 3) * 32, 32.4, 32.4); } }, z < 0.12 ? 4 : 2.6);
  }
  function land(s, x, w, dx, dy, z) { for (var p = Math.floor(x / 256); p * 256 < x + w; p++) { var c = p < 0 ? null : page(s, p, z); if (c) K.draw(c, dx + (p * 256 - x) * z, dy); } }
  function foe(n, x, y, z, red) { if (n === "ring") { var g = DS.g; g.strokeStyle = "#48cdde"; g.lineWidth = 2.4 * z; g.beginPath(); g.arc(x, y, 7 * z, 0, 7); g.stroke(); return; } n = { "8e": "8d", "90": "8f", "8b": "88" }[n] || n; var a = red && ART[n + "r"] ? n + "r" : n; if (ART[a]) K.spr(a, x, y, z, { c: 1 }); }
  function secret(k, x, y, z) { var up = k === "1up", t = up ? "1UP" : "5000", w = (up ? 24 : 30) * z; K.box(x - w / 2, y - 7 * z, w, 14 * z, 6 * z, up ? "#30d060" : "#ff4aa0", "#fff", 1.3); K.t(t, x, y - 5.2 * z, 10 * z, "#fff", { a: "c" }); }
  function stars(g, w, h) { g.fillStyle = "#fff"; for (var i = 0; i < 60; i++) { g.globalAlpha = 0.25 + (i % 5) * 0.12; g.fillRect((i * 97 % 320) / 320 * w, (i * 53 % 211) / 211 * h, 1.1, 1.1); } g.globalAlpha = 1; }
  function bg() { K.draw(K.cache("bg", 320, 240, function (g) { var q = g.createLinearGradient(0, 0, 0, 240); q.addColorStop(0, "#1a2a78"); q.addColorStop(0.6, "#3a3a9a"); q.addColorStop(1, "#6a3a8a"); g.fillStyle = q; g.fillRect(0, 0, 320, 240); stars(g, 320, 240); }), 0, 0); }
  function hy(w, j) { var y = w[3].length ? w[3][j] : w[3]; return Math.max(22, Math.min(206, y + 8)); }
  function radar(V) {
    var g = DS.g, t = DS.tick, z = 0.352, s = V.stage, p = pos(V), x0 = p - 26, W = 316 / z, X = function (v) { return 2 + (v - x0) * z; }, Y = function (v) { return 4 + (v - 8) * z; }, i;
    K.box(1, 1, 318, 86, 6, "#05060f", "#8ad0ff", 1.8); g.save(); K.path(g, 2.5, 2.5, 315, 83, 5); g.clip(); K.draw(K.cache("st2", 316, 84, function (h) { stars(h, 316, 84); }), 2, 2); land(s, x0, W, 2, 3, z);
    g.fillStyle = "rgba(120,190,255,.13)"; g.fillRect(X(p), 2, 256 * z, 84); g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 1.2; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X(p + 256), 2); g.lineTo(X(p + 256), 87); g.stroke(); g.setLineDash([]);
    (ROM.wave[s] || []).forEach(function (w) { var many = w[3].length, x = X(w[0] + 246), y = Y(hy(w, 0)); if (x > 336 || x < -20) return; if (w[1] === "1up" || w[1] === "5000") return secret(w[1], x, y, 0.95 + 0.08 * Math.sin(t * 0.4)); if (w[0] < p) return; if (w[4]) { g.fillStyle = "rgba(255,210,40," + (0.45 + 0.25 * Math.sin(t * 0.35)) + ")"; g.beginPath(); g.arc(x, y, 10.5, 0, 7); g.fill(); g.strokeStyle = "#ffe14a"; g.lineWidth = 1.5; g.stroke(); } for (var j = (many || 1) - 1; j >= 0; j--) foe(w[1], x + (many > 1 && w[3][0] === w[3][1] ? j * 5 : 0), Y(hy(w, j)), 0.78, w[4] === 1); if (w[2] > 1 && w[4]) K.t("×" + w[2], x + 12, y + 1, 10, "#fff", { o: "#05060f", ow: 2.6 }); if (w[5]) K.arrow(g, x - 13, y, 0, 4, "#ff5a3a"); });
    if (V.ot) for (i = 0; i < 10; i++) { var q = V.ot[i]; if (!q || V.ox[i] > 245) continue; if (q === 4) { var u = X(p + V.ox[i] + 4), v = Y(V.oy[i] + 8); g.strokeStyle = "#ffe14a"; g.lineWidth = 2; g.beginPath(); g.arc(u, v, 8 + (t & 3), 0, 7); g.stroke(); foe("04", u, v, 0.8); } else if (q & 0x80) foe(q.toString(16), X(p + V.ox[i] + 6), Y(V.oy[i] + 8), 0.62); }
    if (alive(V)) K.spr("ship", X(p + V.shx), Y(V.shy + 8), 0.8, { c: 1 }); g.restore(); K.t("いま", X(p) + 3, 74, 9.5, "#cfe8ff", { o: "#05060f", ow: 2.4 }); K.t("この先", X(p + 256) + 4, 74, 9.5, "#ffe14a", { o: "#05060f", ow: 2.4 });
  }
  function strip(a, b, col, art, red) { K.box(2, 91, 316, 31, 7, "rgba(0,0,0,.4)"); K.box(2, 90, 316, 30, 7, col, "#fff", 1.8); if (art) { if (art === "1up" || art === "5000") secret(art, 21, 105, 1.05); else foe(art, 20, 105, 1.35, red); } var w = Math.min(b ? 176 : 272, K.tw(a, 18)); K.t(a, 40, 96, 18, "#fff", { w: w + 1, o: "rgba(0,0,0,.45)", ow: 2.4 }); if (b) K.p(b, 48 + w, 92, 265 - w, 26, 12.5, "#fff", { v: "m", lh: 1.12 }); }
  function coach(V) {
    var red = DS.tick >> 1 & 1 ? "#ff5a2a" : "#d83a10", q, L = playing(V) && lack(V), w; if (msgT > 0) return strip(msg, "", "#1a7aa8", "04"); if (!playing(V)) return strip(V.mode === 3 ? "START で 出撃" : "デモ中", V.mode === 3 ? "" : "START で はじまる", "#4a4ab0", "ship"); if (V.pstate === 2) return strip("やられた…", "カプセルから もう一度", "#5a4a7a", "ship");
    q = ahead(V, -215, 60).filter(function (w) { return w[1] === "1up" || w[1] === "5000"; })[0]; if (q) return strip(q[1] === "1up" ? "かくし 1UP！" : "かくし 5000点！", "しるしの 所を とおる", "#c02a80", q[1]); if (boss(V)) return strip("ボスだ！", "まんなかを 正面から うちぬく", red, "ship");
    if (V.ot && V.ot.indexOf(4) >= 0) return strip("カプセルを とれ！", "", "#d08a00", "04"); if (V.gauge >= 1 && V.gauge <= 6 && !have(V, V.gauge) && (V.gauge !== 1 || V.speed < 2)) return strip(NM[V.gauge - 1] + "が 付く", "光る マスに タッチ", "#c86a00", "04");
    if (L) return strip("元の 装備まで あと " + L.n + "個", L.L.map(function (e) { return e[0] + (e[1] > 1 ? "×" + e[1] : ""); }).join("・"), "#1a7a4a", "04"); q = ahead(V, 0, 330).filter(function (w) { return w[4]; })[0];
    if (q) return strip("カプセル あと " + secs(V, q) + "秒", q[4] === 2 ? "編隊を ぜんぶ うつ" : "赤い 敵を うつ", "#9a6a00", q[1], q[4] === 1); q = ahead(V, 0, 300)[0]; if (q && q[1] !== "1up" && q[1] !== "5000") return strip("つぎの 敵 " + secs(V, q) + "秒", (q[2] > 1 ? q[2] + "機 " : "") + (q[5] ? "うしろから" : q[3].length > 1 && q[3][0] !== q[3][1] ? "たてに ならんで" : hy(q, 0) < 78 ? "上の ほう" : hy(q, 0) > 148 ? "下の ほう" : "まんなか"), "#3a4ab0", q[1]);
    return strip("面" + (V.stage + 1) + " " + STAGES[V.stage], Math.min(99, Math.round(pos(V) * 100 / stageLen(V.stage))) + "%", "#3a4ab0", "ship");
  }
  // ---- ゲージ ----
  function icon(i, x, y) {
    var g = DS.g, k; g.lineCap = "round"; if (i === 1) { for (k = 0; k < 3; k++) K.arrow(g, x - 9 + k * 9, y, 0, 6, ["#ffd23c", "#ff9a2a", "#ff5a2a"][k]); }
    else if (i === 2) { g.fillStyle = "#e8eef8"; K.path(g, x - 10, y - 3.5, 15, 7, 3); g.fill(); g.fillStyle = "#ff5a2a"; g.beginPath(); g.moveTo(x + 5, y - 3.5); g.lineTo(x + 12, y); g.lineTo(x + 5, y + 3.5); g.fill(); g.beginPath(); g.moveTo(x - 10, y - 7); g.lineTo(x - 4, y - 3); g.lineTo(x - 4, y + 3); g.lineTo(x - 10, y + 7); g.fill(); }
    else if (i === 3) { g.strokeStyle = "#ffe14a"; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 10, y + 5); g.lineTo(x + 11, y + 5); g.moveTo(x - 8, y + 1); g.lineTo(x + 7, y - 8); g.stroke(); }
    else if (i === 4) { g.strokeStyle = "#5ae0ff"; g.lineWidth = 5; g.beginPath(); g.moveTo(x - 12, y); g.lineTo(x + 12, y); g.stroke(); g.strokeStyle = "#fff"; g.lineWidth = 2; g.stroke(); }
    else if (i === 5) { [[-6, 3], [6, -3]].forEach(function (q) { var r = g.createRadialGradient(x + q[0] - 1, y + q[1] - 2, 1, x + q[0], y + q[1], 7); r.addColorStop(0, "#fff"); r.addColorStop(0.5, "#ffb04a"); r.addColorStop(1, "#e0401a"); g.fillStyle = r; g.beginPath(); g.arc(x + q[0], y + q[1], 6.4, 0, 7); g.fill(); }); }
    else { g.strokeStyle = "#5ab0ff"; g.lineWidth = 3; g.beginPath(); g.arc(x - 6, y, 11, -1.1, 1.1); g.stroke(); g.strokeStyle = "#fff"; g.lineWidth = 1; g.stroke(); K.spr("ship", x - 4, y, 0.62, { c: 1 }); }
  }
  var NM = ["スピード", "ミサイル", "ダブル", "レーザー", "オプション", "バリア"];
  function gauge(V) {
    var ok = alive(V), p = playing(V) ? V.gauge : 0, i, g = DS.g, bl = DS.tick >> 1 & 1;
    for (i = 1; i <= 6; i++) {
      var x = 2 + (i - 1) * 53, lit = p === i, got = have(V, i), reach = !lit && i > p && save.stock >= i - p && ok, on = i === 1 ? V.speed > 0 : i === 5 ? V.option > 0 : got; K.box(x, 126, 51, 57, 7, "rgba(0,0,0,.45)");
      K.box(x, 124.5, 51, 57, 7, lit ? got ? "#8a7a5a" : bl ? "#ffe45a" : "#ffb42a" : on ? "#2a5ad0" : "#22306a", lit ? "#fff" : reach ? "#5aff8a" : on ? "#a8d0ff" : "#5a6ab0", lit || reach ? 2.8 : 1.4); K.box(x + 5, 129, 41, 22, 5, "rgba(4,6,24,.72)"); icon(i, x + 25.5, 140);
      K.t(NM[i - 1], x + 25.5, 153, 11, lit ? "#7a1a00" : "#fff", { a: "c", w: 46 }); K.t(i === 1 ? "×" + V.speed : i === 5 ? V.option + "/2" : i === 6 ? V.shield ? "×" + V.shield : "-" : on ? "ON" : "-", x + 5, 167, 11.5, lit ? "#7a1a00" : on ? "#ffe14a" : "#8a9ad0", { w: 24 }); if (lit) K.t(got ? "ずみ" : "タッチ", x + 47, 167.5, 11, "#7a1a00", { a: "r", w: 28 }); else if (playing(V)) K.t("あと" + need(p, i), x + 47, 168, 10, reach ? "#5aff8a" : "#a8b8e8", { a: "r", w: i === 5 ? 22 : 28 }); DS.hit("cell:" + i, x - 1, 122, 53, 61);
    }
    if (flash > 0) { flash--; g.fillStyle = "rgba(255,255,255," + flash / 14 + ")"; g.fillRect(0, 88, 320, 100); }
    var can = ok && V.gauge >= 1 && save.stock < STOCK_MAX; K.box(2, 186, 150, 26, 7, "#141a48", save.stock ? "#ffe14a" : "#5a6ab0", 1.6); K.t("ストック", 10, 193, 11.5, "#cfe0ff", { w: 48 }); for (i = 0; i < STOCK_MAX; i++) { K.box(62 + i * 29, 189, 26, 20, 5, "rgba(4,6,24,.8)", i < save.stock ? "#ffe14a" : "#3a4a90", 1.2); if (i < save.stock) K.spr("04", 75 + i * 29, 199, 1, { c: 1 }); }
    K.btn("stock", 156, 187, 74, 23, "ためる", can ? "#1a9a4a" : "#3a426a", can ? "#fff" : "#8a92c0", 13.5); K.box(234, 186, 84, 26, 7, "#141a48", "#5a6ab0", 1.4); K.spr("ship", 249, 199, 0.75, { c: 1 }); K.t("×" + (playing(V) ? V.lives : 0), 263, 191, 14, "#fff", { w: 24 }); K.t(V.loop ? V.loop + 1 + "周" : "面" + (V.stage + 1), 313, 192, 12.5, "#ffe14a", { a: "r", w: 28 });
  }
  function drawTitle() {
    var g = DS.g, x = DS.tick * 1.2 % 3000; K.box(1, 1, 318, 86, 6, "#05060f", "#8ad0ff", 1.8); g.save(); K.path(g, 2.5, 2.5, 315, 83, 5); g.clip(); K.draw(K.cache("st2", 316, 84, function (h) { stars(h, 316, 84); }), 2, 2); land(0, x, 900, 2, 3, 0.352); K.spr("ship", 60, 52 + Math.sin(DS.tick * 0.1) * 6, 1.5, { c: 1 }); foe("85", 250, 40, 1.2); foe("85", 272, 40, 1.2); foe("88", 230, 62, 1.2); g.restore(); K.t(DS.tag === "us" ? "GRADIUS" : "グラディウス", 160, 12, 28, "#fff", { a: "c", o: "#c02a10", ow: 6, w: 280 }); K.t("自己ベスト " + save.best, 160, 66, 13, "#ffe14a", { a: "c", o: "#05060f", ow: 3 });
  }
  function drawPower(V) { if (playing(V)) radar(V); else drawTitle(); coach(V); gauge(V); }

  // ---- ちず ----
  var pick = -1;
  function drawStage(V) {
    var g = DS.g, i, play = playing(V); if (pick >= 0) return bigStage(V, pick);
    for (i = 0; i < 7; i++) {
      var y = 2 + i * 30.2, here = play && V.stage === i, len = stageLen(i), z = 288 / 3584, x0 = 30; K.box(2, y, 316, 28.4, 5, "#05060f", here ? "#ffe14a" : "#5a6ab0", here ? 2.6 : 1.2); K.t("" + (i + 1), 15, y + 4, 19, here ? "#ffe14a" : "#fff", { a: "c" }); g.save(); g.beginPath(); g.rect(x0, y + 1.5, len * z, 25); g.clip(); land(i, 0, len, x0, y + 5.4, z); g.restore();
      K.t(STAGES[i], 34, y + 1.5, 9.5, "#cfe0ff", { o: "#05060f", ow: 2.4 }); (ROM.wave[i] || []).forEach(function (w) { if (w[1] === "1up" || w[1] === "5000") secret(w[1], x0 + (w[0] + 246) * z, y + 9, 0.72); }); (save.deaths[i] || []).forEach(function (d) { K.t("×", x0 + Math.min(len, d + 80) * z, y + 14, 9, "#ff6a4a", { a: "c", o: "#300", ow: 1.6 }); }); if (here) { var px = x0 + Math.min(len, pos(V) + 60) * z; K.spr("ship", px, y + 16, 0.72, { c: 1 }); K.arrow(g, px, y + 5 + (DS.tick >> 2 & 1), 1.57, 4.5, "#ffe14a"); } DS.hit("st:" + i, 2, y, 316, 30);
    }
  }
  function bigStage(V, s) {
    var g = DS.g, len = stageLen(s), z = 316 / 1792, k, here = playing(V) && V.stage === s, p = pos(V); K.btn("st:back", 2, 3, 60, 25, "◀ もどる", "#3a4ab0", "#fff", 11.5); K.t("面" + (s + 1) + " " + STAGES[s], 72, 5, 18, "#ffe14a", { w: 240 });
    for (k = 0; k < 2; k++) {
      var y = 32 + k * 47, X = function (v) { return 2 + (v - k * 1792) * z; }; K.box(2, y, 316, 44, 4, "#05060f", "#8ad0ff", 1.3); g.save(); K.path(g, 2, y, 316, 44, 4); g.clip(); land(s, k * 1792, Math.min(1792, len - k * 1792), 2, y + 2, z);
      if (k) { var bx = Math.min(X(len), 290); g.fillStyle = "rgba(200,40,30,.6)"; g.fillRect(bx, y, 320, 44); K.t("ボス", bx + 4, y + 14, 12, "#fff", { w: 24 }); } for (var c = 0; c <= 8; c += 2) if (c * 256 >= k * 1792 && c * 256 < k * 1792 + 1792) { g.fillStyle = "#2ad05a"; g.fillRect(X(c * 256) + 1, y + 1, 1.4, 12); g.beginPath(); g.moveTo(X(c * 256) + 2, y + 1); g.lineTo(X(c * 256) + 10, y + 4.5); g.lineTo(X(c * 256) + 2, y + 8); g.fill(); }
      (ROM.wave[s] || []).forEach(function (w) { var x = X(w[0] + 246); if (x < -4 || x > 324) return; var yy = y + 2 + hy(w, 0) * z; if (w[1] === "1up" || w[1] === "5000") secret(w[1], x, yy + 2, 0.8); else if (w[4]) foe(w[1], x, yy + 1, 0.55, true); }); (save.deaths[s] || []).forEach(function (d) { var x = X(d + 80); if (x > 0 && x < 320) K.t("×", x, y + 30, 11, "#ff6a4a", { a: "c", o: "#300", ow: 2 }); }); if (here && X(p + 60) > 0 && X(p + 60) < 320) { K.spr("ship", X(p + 60), y + 24, 0.8, { c: 1 }); K.arrow(g, X(p + 60), y + 10 + (DS.tick >> 2 & 1), 1.57, 5, "#ffe14a"); } g.restore();
    }
    var S = {}, n = 0, caps = 0; ROM.wave[s].forEach(function (w) { if (w[4]) caps++; if (w[1] !== "1up" && w[1] !== "5000") S[{ "8e": "8d", "90": "8f", "8b": "88" }[w[1]] || w[1]] = 1; }); K.box(2, 128, 316, 40, 6, "rgba(6,8,30,.8)", "#5a6ab0", 1.2); K.t("出る 敵", 10, 132, 11, "#a8c0ff"); Object.keys(S).filter(function (e) { return e === "ring" || ART[e]; }).slice(0, 11).forEach(function (e, i) { foe(e, 24 + i * 27, 156, 1.05, false); });
    K.box(2, 172, 316, 40, 6, "rgba(6,8,30,.8)", "#ffe14a", 1.4); K.spr("04", 18, 192, 1.3, { c: 1 }); K.t("カプセル " + caps + "回", 34, 176, 13, "#ffe14a", { w: 120 }); K.t("赤い 敵と 編隊", 34, 194, 11, "#fff", { w: 120 }); K.p(TIP[s], 160, 174, 152, 36, 12.5, "#fff", { v: "m", lh: 1.15 });
  }
  var TIP = ["おわりに 火山の 岩が ふる", "柱の あいだは ゆっくり", "口が 開いた モアイを うつ", "火山が 天井からも ふる", "触手は 根もとを うつ", "あみは うてば 道に なる", "ハッチは 早めに こわす"];

  // ---- きろく ----
  function drawRecord(V) {
    var g = DS.g, b = save.bestStage, i; K.box(2, 2, 190, 60, 8, "#141a48", "#ffe14a", 2); K.t("自己ベスト", 12, 7, 11.5, "#a8c0ff", { w: 100 }); K.t("" + save.best, 184, 22, 30, "#fff", { a: "r", w: 172 }); K.box(196, 2, 122, 60, 8, "#141a48", "#5a6ab0", 1.4); K.t("いちばん先", 205, 7, 11, "#a8c0ff", { w: 80 }); K.t(b ? (b > 7 ? Math.ceil(b / 7) + "周 " : "") + "面" + ((b - 1) % 7 + 1) : "-", 310, 24, 22, "#ffe14a", { a: "r", w: 104 }); K.t("ミス " + save.total, 310, 47, 11, "#ff9a8a", { a: "r", w: 100 });
    K.box(2, 66, 316, 68, 8, "rgba(6,8,30,.82)", "#5a6ab0", 1.4); K.t("さいきんの ゲーム", 11, 70, 11, "#a8c0ff", { w: 140 }); if (!save.games.length) K.t("まだ ありません", 160, 95, 13, "#8a9ad0", { a: "c" }); save.games.slice(0, 3).forEach(function (q, i) { var y = 85 + i * 16; K.t("" + q.score, 108, y, 13.5, "#fff", { a: "r" }); K.t((q.loop ? q.loop + 1 + "周 " : "") + "面" + (q.stage + 1), 130, y, 13, "#ffe14a", { w: 80 }); K.t("ミス " + q.deaths, 308, y, 13, "#ff9a8a", { a: "r", w: 80 }); });
    K.box(2, 138, 316, 74, 8, "rgba(6,8,30,.82)", "#5a6ab0", 1.4); K.t("やられる 直前の 装備", 11, 142, 11, "#a8c0ff", { w: 180 }); if (!save.hist.length) K.t("まだ ありません", 160, 168, 13, "#8a9ad0", { a: "c" }); save.hist.slice(0, 2).forEach(function (h, k) { var y = 158 + k * 27, e = h.e; K.t("面" + (h.st + 1) + " " + Math.min(99, Math.round(h.pos * 100 / stageLen(h.st))) + "%", 12, y + 5, 12.5, "#ffe14a", { w: 62 }); for (i = 1; i <= 6; i++) { var v = [e.sp, e.ms, e.wp === 2, e.wp === 1, e.op, e.sh][i - 1], x = 82 + (i - 1) * 39; K.box(x, y, 37, 24, 5, v ? "#2a5ad0" : "#1a2048", v ? "#a8d0ff" : "#3a4478", 1); g.save(); g.globalAlpha = v ? 1 : 0.2; g.translate(x + 14, y + 12); g.scale(0.8, 0.8); icon(i, 0, 0); g.restore(); if (typeof v === "number" && v > 1) K.t("" + v, x + 34, y + 9, 12, "#fff", { a: "r", o: "#0a1030", ow: 2 }); } });
    K.btn("reset", 214, 140, 98, 17, resetArm && DS.tick - resetArm < 45 ? "もう一度で 消える" : "記録を 消す", resetArm && DS.tick - resetArm < 45 ? "#d0301a" : "#3a426a", "#fff", 10);
  }

  var resetArm = 0;
  DS.start({
    assets: { font: "assets/font.png", art: "assets/art.png", tiles: "assets/tiles.png" },
    font: { rows: ["0123456789GAMEOV", DS.tag === "us" ? "RLYSCTDKNHIUF" : "RLYSCTDKNHIUWX"], daku: "none" },
    init: function (V) {
      var d = { mode: 0, pstate: 0, player: 0, lives: 0, stage: 0, loop: 0, phase: 0, posh: 0, posl: 0, gauge: 0, speed: 0, missile: 0, weapon: 0, option: 0, shield: 0, sc0: 0, sc1: 0, sc2: 0, hi0: 0, hi1: 0, hi2: 0, shx: 60, shy: 96 };
      for (var k in d) if (!(k in V)) V[k] = d[k]; if (DS.q.get("fresh")) save = blank(); ["deaths", "games", "hist"].forEach(function (k) { if (!save[k]) save[k] = blank()[k]; });
    },
    update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; K.begin(); bg(); [drawPower, drawStage, drawRecord][tab](V); K.tabs(TABS, tab, { bg: "#0a0e30", on: "#ffe14a", onT: "#8a1a00", off: "#3a4ab0", offT: "#fff", line: "#a8d0ff" }); },
    tap: function (id) {
      if (!id) return; if (id !== "reset") resetArm = 0;
      if (id.indexOf("tab:") === 0) { tab = +id.slice(4); pick = -1; } else if (id === "st:back") pick = -1; else if (id.indexOf("st:") === 0) pick = +id.slice(3); else if (id.indexOf("cell:") === 0) tapCell(DS.V, +id.slice(5)); else if (id === "stock") stockIn(DS.V);
      else if (id === "reset") { if (resetArm && DS.tick - resetArm < 45) { save = blank(); persist(); resetArm = 0; } else resetArm = DS.tick; }
    }
  });
})();
