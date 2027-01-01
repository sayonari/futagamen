/* パロディウスだ！ 2画面目 ―― おいらの この先よほう
 *  そうび … この先 2画面ぶんの本物の景色と，出てくる敵・カプセルとベルを落とす隊．パワーアップゲージ（光っている所をさわると装備），カプセルのストック，
 *           画面のベルの「いまの色」と「あと何発で何色」，かくし面の入り口
 *  ちず   … 7つの面と 2つのかくし面の全体図．さわると大きく（ボスの写真，出る敵，落とし物）
 *  ベル   … 5色の効き目（どれも実際に取って確かめた）と，うつと変わる順番
 *  きろく … 自己ベスト，最近のゲーム，やられる直前の装備
 * 書き込みの中身はゲーム自身のパワーアップ処理と同じ（NOTES.md）．「!?」（ルーレット）だけは，ゲームのボタンで付ける
 */
(function () {
  "use strict";
  var CHARS = ["ビックバイパー", "タコ", "ツインビー", "ペン太郎"];
  var LABELS = [["SPEED", "MISSILE", "DOUBLE", "LASER", "OPTION", "!?", "SHIELD"], ["SPEED", "2-WAY", "TAILGUN", "RIPPLE", "OPTION", "!?", "O-TRAP"],
                ["SPEED", "ROCKET", "TAILGUN", "3-WAY", "OPTION", "!?", "F-FIELD"], ["SPEED", "POTON", "DOUBLE", "SPREAD", "OPTION", "!?", "BUBBLE"]];
  var seenPlay = false;
  function bitpos(g) { for (var i = 0; i < 7; i++) if (g >> i & 1) return i + 1; return 0; }
  function optMax(V) { return V.char < 2 ? 4 : 3; }
  var GAME = {
    key: "parodius_ds", stockMax: 3, gaugeAddr: 0x78,
    cells: LABELS[0],
    label: function (V, i) { return (LABELS[V.char] || LABELS[0])[i - 1]; },
    gauge: function (V) { return bitpos(V.gauge); },                 // $78 は「光っているマスのビット」
    gaugeVal: function (p) { return p ? 1 << (p - 1) : 0; },
    playing: function (V) { return V.mode === 4 && (V.sub === 4 || seenPlay); },      // $21：4・0＝プレイ中，1〜3＝やられ〜復活（キャラ選びも 2 なので，一度 4 を見てから数える）
    alive: function (V) { return V.mode === 4 && (V.sub === 4 || (V.sub === 0 && seenPlay)); },
    dying: function (V) { return V.mode === 4 && V.sub === 1 && seenPlay; },
    have: function (V, i) { return (V.mask >> (i - 1) & 1) === 1; },
    status: function (V, i) {
      var e = V.eqp, n = e & 7;
      if (i === 1) return ["X" + V.speed, V.speed ? "w" : "d"];
      if (i === 2) return [e & 8 ? "ON" : "--", e & 8 ? "w" : "d"];
      if (i === 3) return [e & 0x40 ? "ON" : "--", e & 0x40 ? "w" : "d"];
      if (i === 4) return [e & 0x80 ? "ON" : "--", e & 0x80 ? "w" : "d"];
      if (i === 5) return [n + "/" + optMax(V), n ? "w" : "d"];
      if (i === 6) return ["?", "g"];
      return [e & 0x20 ? "ON" : "--", e & 0x20 ? "c" : "d"];
    },
    equip: function (V, p) {
      var e = V.eqp, m = V.mask, w = [[0x78, 0]];
      if (p === 1) { w.push([0x7A, V.speed + 1]); if (V.speed + 1 === 4) w.push([0x79, (m | 1) & 0xDF]); }
      else if (p === 2) w.push([0x76, e | 8], [0x79, (m | 2) & 0xDF]);
      else if (p === 3) w.push([0x76, (e & 0x3F) | 0x40], [0x79, ((m & 0xF3) | 4) & 0xDF]);
      else if (p === 4) w.push([0x76, (e & 0x3F) | 0x80], [0x79, ((m & 0xF3) | 8) & 0xDF]);
      else if (p === 5) { w.push([0x76, e + 1]); if (V.char < 2 ? ((e + 1) & 4) : (((e + 1) & 3) === 3)) w.push([0x79, (m | 0x10) & 0xDF]); }
      else if (p === 6) return "ルーレットは ゲームの Aで";
      else w.push([0x76, (e & 0xDF) | 0x20], [0x79, (m | 0x40) & 0xDF]);
      return w;
    },
    done: function (V, p, before) {
      var e = V.eqp;
      return p === 1 ? V.speed > before.sp : p === 2 ? (e & 8) > 0 : p === 3 ? (e & 0x40) > 0 : p === 4 ? (e & 0x80) > 0 : p === 5 ? (e & 7) > (before.e & 7) : (e & 0x20) > 0;
    },
    eq: function (V) { return { sp: V.speed, e: V.eqp, g: bitpos(V.gauge), ch: V.char }; }
  };

  var W = 320, H = 240, NC = GAME.cells.length;
  var tab = +(DS.q.get("tab") || 0);
  function blank() { return { deaths: {}, stageDeaths: {}, far: {}, total: 0, best: 0, bestStage: 0, games: [], hist: [], stock: 0, touch: 0, stocked: 0 }; }
  var save = DS.load(GAME.key, blank());
  // 旧版の deaths[0] は面不明の全履歴なので，面1の記録へ流用しない．
  if (!save.stageDeaths) save.stageDeaths = {};
  var prev = null, eqPrev = null, eqPrev2 = null, sess = null, expect = null, msg = "", msgT = 0, flash = 0, capsules = 0;

  function persist() { DS.save(GAME.key, save); }
  function say(s, t) { msg = s; msgT = t || 32; }
  function bcd(b) { return (b >> 4) * 10 + (b & 15); }
  function score(V, p) { return (bcd(V[p + "0"]) * 10000 + bcd(V[p + "1"]) * 100 + bcd(V[p + "2"])) * 100; }
  function G(V) { return GAME.gauge(V); }
  function need(p, i) { return i > p ? i - p : i + NC - p; }

  function equip(V) {
    var p = G(V), w;
    if (!GAME.alive(V)) return say("自機が 動ける ときだけ");
    if (p < 1 || p > NC) return say("カプセルを 取ると 光る");
    if (GAME.have(V, p)) return say(NM(V, p) + "は もう 付いている");
    if (expect) return;
    w = GAME.equip(V, p); if (typeof w === "string") return say(w);
    DS.writes(w);
    expect = { kind: "equip", p: p, before: GAME.eq(V), n: 0 }; flash = 10; save.touch++; persist();
    say(NM(V, p) + "が 付いた！");
  }
  function stockIn(V) {
    if (!GAME.alive(V)) return say("自機が 動ける ときだけ");
    if (G(V) < 1) return say("ためる カプセルが ない");
    if (save.stock >= GAME.stockMax) return say("ストックは " + GAME.stockMax + "個まで");
    if (expect) return;
    DS.write(GAME.gaugeAddr, GAME.gaugeVal(G(V) - 1));
    expect = { kind: "in", g: G(V) - 1, n: 0 };
    save.stock++; save.stocked++; persist(); say("カプセルを 1個 ためた");
  }
  function advance(V, i) {
    var n = i - G(V);
    if (!GAME.alive(V)) return say("自機が 動ける ときだけ");
    if (n <= 0) return say("光より 右の マスだけ");
    if (save.stock < n) return say("ストックが あと " + (n - save.stock) + "個 たりない");
    if (expect) return;
    DS.write(GAME.gaugeAddr, GAME.gaugeVal(i));
    expect = { kind: "out", g: i, used: n, n: 0 };
    save.stock -= n; persist(); say(NM(V, i) + "まで 進めた！");
  }
  function tapCell(V, i) {
    if (i === G(V)) equip(V);
    else if (i > G(V) && save.stock > 0) advance(V, i);
    else if (!GAME.alive(V)) say("自機が 動ける ときだけ");
    else say(NM(V, i) + "まで あと " + need(G(V), i) + "個");
  }
  function undo() {
    if (expect.kind === "in") save.stock = Math.max(0, save.stock - 1);
    if (expect.kind === "out") save.stock = Math.min(GAME.stockMax, save.stock + expect.used);
    persist();
  }

  function update(V, first) {
    if (V.mode !== 4) seenPlay = false; else if (V.sub === 4) seenPlay = true;
    var play = GAME.playing(V), sc = score(V, "sc");
    if (expect) {
      var ok = expect.kind === "equip" ? G(V) === 0 && GAME.done(V, expect.p, expect.before) : G(V) === expect.g;
      if (ok) expect = null;
      else if (!GAME.alive(V) || ++expect.n > 8) { undo(); expect = null; say("間に あわなかった"); }
    }
    if (prev) {
      if (play && !prev.play) { sess = { score: 0, stage: 0, deaths: 0 }; save.stock = 0; capsules = 0; persist(); }
      if (play && prev.play && !expect && GAME.alive(V) && prev.alive && (G(V) === prev.gauge + 1 || (prev.gauge === NC && G(V) === 1))) capsules++;
      if (play && GAME.dying(V) && prev.alive) {
        var k = DS.ext ? String(V.stage) : "0", e = eqPrev2 || eqPrev || GAME.eq(V);
        if (DS.ext) save.stageDeaths[k] = (save.stageDeaths[k] || 0) + 1;
        else { (save.deaths[k] = save.deaths[k] || []).push(V.pos); if (save.deaths[k].length > 40) save.deaths[k].shift(); }
        save.total++;
        save.hist.unshift({ st: DS.ext ? V.stage : 0, pos: V.pos, x: pos(V), e: e }); save.hist.length = Math.min(save.hist.length, 8);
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
      sess.score = sc; sess.stage = DS.ext ? V.stage : 0;
      if(DS.ext && V.stage<=9){var sk=String(V.stage), old=save.far[sk]||0;if(!(sk in save.far)||V.pos>old){save.far[sk]=V.pos;persist();}}
      var ch = false;
      if (sc > save.best) { save.best = sc; ch = true; }
      if (ch) persist();
    }
    if (GAME.alive(V)) { eqPrev2 = eqPrev; eqPrev = GAME.eq(V); }
    prev = { play: play, alive: GAME.alive(V), gauge: G(V) };
  }
  DS.dbg = function () { return { stock: save.stock, expect: expect, msg: msg, total: save.total, hist: save.hist, deaths: DS.ext ? save.stageDeaths : save.deaths, far: save.far, capsules: capsules, games: save.games }; };

  // ---- この先の予報 ----  台本 [出る時のスクロール, 横, 縦, 種類, 数]，落とし物 [隊の出る位置, 4＝カプセル・6＝ベル]
  var S = window.PAR || { len: [], wave: [[], [], [], [], [], [], [], [], []], drop: [[], [], [], [], [], [], [], [], []] };
  var STAGE = ["ペンギンの 海", "サーカス", "ゆうえんち", "おかしの 城", "モアイ戦艦", "氷の 洞くつ", "からくり工場", "戦艦の 中", "ふじ山"], SHORT = ["1", "2", "3", "4", "5", "6", "7", "？", "？"];
  var BOSS = ["海ぞく ペンギン", "おどる 大女", "工事の クレーン", "くちびるの 部屋", "ハートの モアイ", "大きな ふぐ", "水の 柱の 部屋", "ハートの モアイ", "ふじ山を ぬけて 氷へ"];
  var TIP = ["ねこの 船のあとに 海ぞくペンギンが 出る．まわりの 子を うちながら 正面から", "おわりの 大女は 足の あいだと 両わきに すき間が ある", "とちゅうで 右下へ すすむ．ボスは 上から くさりを おろす", "おかしの かべは うって ほる．まんなかの 道を まっすぐ", "戦艦の 顔の 口が 開いたら とびこむと 中に 入れる（かくし面）", "水の 中は ビックバイパーと ツインビーが おそくなる．おわりの 岩の 穴が かくし面の 入り口", "上下の ハッチから どんどん 出る．早めに こわす", "かくし面．おわると ハートの モアイ．そのあと 氷の 洞くつへ", "かくし面．噴火する 山の あいだを ぬけると 氷の 洞くつの 先へ もどる"];
  // かくし面の入り口 [面, スクロールの位置, 横, 縦, 行き先]（実際に入って確かめた）
  var GATE = [[4, 0x331, 250, 128, 7], [5, 0xF29, 255, 117, 8]];
  var BELL = { 6: ["黄", "#e8c800", "500点"], 7: ["青", "#3a8aff", "ボム"], 8: ["にじ", "#20a8a0", "きょだい化で 無敵"], 9: ["赤", "#e0307a", "たての 剣 3回"], 10: ["白", "#8ab8ff", "1UP"] };
  function bsp(c) { return c === 8 ? ["b6", "b7", "b9"][(DS.tick >> 2) % 3] : "b" + c; }      // 巨大化のベルは，黄・青・赤に点滅する
  var imgs = {}, vel = 16, lastP = -1, big = -1, kind = {};
  function strip0(s) { var e = imgs[s]; if (!e) { e = imgs[s] = new Image(); e.src = "assets/s" + s + ".png"; } return e.complete && e.naturalWidth ? e : null; }
  function photo(s) { if (s === 4) s = 7; var k = "b" + s, e = imgs[k]; if (!e) { e = imgs[k] = new Image(); e.src = "assets/b" + s + ".png"; } return e.complete && e.naturalWidth ? e : null; }
  function pos(V) { var p = (V.sx || 0) * 256 + (V.sl || 0); return p > 0x8000 ? 0 : p; }
  function playing(V) { return GAME.playing(V) && !(DS.ext && (V.ph < 2 || V.ph > 4)); }      // $44：2＝面の中，3＝やられた．ほかは キャラ選びや 面の切りかわり
  function track(V) { var p = pos(V); if (playing(V) && p >= lastP && p - lastP < 12 && lastP >= 0) vel = vel * 0.97 + (p - lastP) * 10 * 0.03; lastP = p; }
  function secs(V, x) { return Math.max(1, Math.round((x - pos(V)) / Math.max(6, vel))); }
  // 画面のベルとカプセル：$6200＋番号 が 4＝カプセル，6〜10＝ベルの色，$6680＋番号＝色が変わるまでの弾の数
  function items(V) { var L = [], i; if (!V.ot) return L; for (i = 0; i < 20; i++) { var c = V.oc[i], t = V.ot[i] & 127; if (!t || c < 4 || c > 10 || t > 2) { kind[i] = 0; continue; } L.push({ i: i, c: c, x: V.ox[i], y: V.oy[i], n: V.on[i], turn: V.ob[i] >> 1 & 3 }); } return L; }
  function gate(V) { var p = pos(V); return GATE.filter(function (q) { return q[0] === V.stage && p > q[1] - 260 && p < q[1] + 130; })[0]; }

  // ---- 絵 ----
  function foe(s, t, x, y, z) { var n = ART[s + "_" + t] ? s + "_" + t : null; if (n) K.spr(n, x, y, z, { c: 1 }); }
  function bg() { K.draw(K.cache("bg", 320, 240, function (g) { var q = g.createLinearGradient(0, 0, 0, 240), i; q.addColorStop(0, "#5ac8f0"); q.addColorStop(0.55, "#a8e8f8"); q.addColorStop(1, "#ffd0e0"); g.fillStyle = q; g.fillRect(0, 0, 320, 240); g.fillStyle = "rgba(255,255,255,.35)"; for (i = 0; i < 12; i++) { g.save(); g.translate(160, 260); g.rotate(i * Math.PI / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(-38, -420); g.lineTo(38, -420); g.fill(); g.restore(); } for (i = 0; i < 26; i++) { g.fillStyle = ["#ff7ab0", "#ffd23c", "#7ad85a", "#fff"][i & 3]; g.globalAlpha = 0.5; g.beginPath(); g.arc(i * 83 % 320, i * 47 % 240, 2 + i % 3, 0, 7); g.fill(); } g.globalAlpha = 1; }), 0, 0); }
  function card(x, y, w, h, fill, line) { K.box(x, y + 1.5, w, h, 7, "rgba(40,40,90,.35)"); K.box(x, y, w, h, 7, fill || "#fff", line || "#ff5a9a", 1.8); }
  S.drop.forEach(function (L, s) { L.forEach(function (d) { var b = null, m = 60; S.wave[s].forEach(function (w) { var k = Math.abs(d[0] - w[0]) + Math.abs(d[2] - w[2]) * 0.6; if (k < m && !w[5]) { m = k; b = w; } }); if (b) b[5] = d; }); });      // 落とし物を，いちばん近い隊に付ける
  function dropAt(s, w) { return w[5]; }
  function scene(s, x0, z, R) { var im = strip0(s); DS.g.fillStyle = "#000"; DS.g.fillRect(R.x, R.y, R.w, R.h); if (!im) return; var sx = Math.max(0, x0), w = Math.min(im.width - sx, R.w / z - (sx - x0)); if (w <= 0) return; DS.g.imageSmoothingEnabled = true; DS.g.drawImage(im, sx, 0, w, 204, R.x + (sx - x0) * z, R.y, w * z, 204 * z); DS.g.imageSmoothingEnabled = false; }
  function mark(k, x, y, r) { var g = DS.g, t = DS.tick; g.fillStyle = k === 6 ? "rgba(255,120,190,.5)" : "rgba(255,220,40,.5)"; g.strokeStyle = k === 6 ? "#ff4a9a" : "#ffd23c"; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, r + Math.sin(t * 0.35), 0, 7); g.fill(); g.stroke(); }
  function radar(V) {
    var g = DS.g, t = DS.tick, z = 0.402, s = V.stage, p = pos(V), x0 = p - 14, R = { x: 2, y: 2, w: 316, h: 83 }, X = function (v) { return 2 + (v - x0) * z; }, Y = function (v) { return 2 + v * z; }, im = strip0(s), end = S.len[s] || 9999; K.box(0.5, 0.5, 319, 87, 6, "#000", "#ff5a9a", 2); g.save(); K.path(g, 2, 2, 316, 84, 5); g.clip(); scene(s, x0, z, R);
    (S.wave[s] || []).forEach(function (w) { if (w[0] < p) return; var x = X(w[0] + w[1]), y = Y(w[2]); if (x > 340 || w[1] < 30) return; y = Math.max(6, Math.min(80, y)); var d = dropAt(s, w); if (d) mark(d[1], x, y, 9); foe(s, w[3], x, y, 0.62); if (w[4] > 1) K.t("×" + w[4], x + 7, y + 1, 9.5, "#fff", { o: "#101030", ow: 2.4 }); if (d) K.spr(d[1] === 6 ? "b6" : "cap", x - 9, y - 8, 0.55, { c: 1 }); });
    GATE.forEach(function (q) { if (q[0] !== s) return; var x = X(q[1] + q[2] + 8), y = Y(q[3]); if (x < 0 || x > 330) return; var r = 9 + (t >> 1 & 3); g.strokeStyle = "#fff"; g.lineWidth = 3.4; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.strokeStyle = "#ff2a8a"; g.lineWidth = 2; g.stroke(); K.t("？", x, y - 8, 15, "#ffe23c", { a: "c", o: "#c01060", ow: 3 }); });
    if (X(end + 256) < 316) { var bx = X(end + 256), ph = photo(s); g.fillStyle = "#c81a50"; g.fillRect(bx, 2, 330 - bx, 84); if (ph) g.drawImage(ph, 60, 0, 196, 204, bx + 3, 4, 80, 80); K.t("ボス", bx + 5, 68, 12, "#fff", { o: "#700030", ow: 3 }); if (bx < 150) { K.t(BOSS[s], bx + 88, 8, 13, "#ffe23c", { w: 226 - bx }); K.p(TIP[s], bx + 88, 26, 224 - bx, 56, 12, "#fff", { lh: 1.2 }); } }
    g.fillStyle = "rgba(255,255,255,.14)"; g.fillRect(X(p), 2, 256 * z, 84); g.strokeStyle = "#fff"; g.lineWidth = 1.3; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X(p + 256), 2); g.lineTo(X(p + 256), 87); g.stroke(); g.setLineDash([]);
    if (V.ot) { for (var i = 0; i < 20; i++) { var q = V.ot[i] & 127; if (q > 7 && V.ox[i] < 250) foe(s, q, X(p + V.ox[i]), Y(V.oy[i]), 0.5); } items(V).forEach(function (b) { var x = X(p + b.x), y = Y(b.y); mark(b.c >= 6 ? 6 : 4, x, y, 8); K.spr(b.c === 4 || b.c === 5 ? "cap" : bsp(b.c), x, y, 0.8, { c: 1 }); }); K.spr("p" + (V.char & 3), X(p + V.px), Y(V.py), 0.72, { c: 1 }); }
    g.restore(); K.t("いま", X(p) + 2, 73, 9.5, "#fff", { o: "#101030", ow: 2.6 }); if (X(end + 256) > X(p + 256) + 40) K.t("この先", X(p + 256) + 4, 73, 9.5, "#ffe23c", { o: "#101030", ow: 2.6 });
  }
  function strip(a, b, col, art, z) { K.box(2, 92, 316, 30, 8, "rgba(40,40,90,.4)"); K.box(2, 90.5, 316, 30, 8, col, "#fff", 2); if (art) K.spr(art, 20, 105.5, z || Math.min(1.5, 25 / ART[art][3], 28 / ART[art][2]), { c: 1 }); var w = Math.min(b ? 178 : 272, K.tw(a, 18)); K.t(a, 39, 96.5, 18, "#fff", { w: w + 1, o: "rgba(40,0,40,.45)", ow: 2.6 }); if (b) K.p(b, 47 + w, 92.5, 266 - w, 26, 12.5, "#fff", { v: "m", lh: 1.12 }); }
  var NEXT = { 0: 7, 1: 9, 2: 8, 3: 10 };
  function coach(V) {
    var red = DS.tick >> 1 & 1 ? "#ff5a2a" : "#e0301a", me = "p" + (V.char & 3), q, L; if (msgT > 0) return strip(msg, "", "#1a8ab8", "cap"); if (V.mode === 4 && V.ph > 4) return strip(V.ph === 7 ? "クリア おめでとう！" : "つぎの 面へ", "", "#20a850", me); if (V.mode === 4 && V.ph === 1 && V.sub !== 2 && V.stage < 9) return strip("面" + SHORT[V.stage] + " " + STAGE[V.stage], "", "#3a78d8", me); if (!playing(V)) return strip(V.mode === 4 ? "キャラを えらぼう" : "START で はじまる", V.mode === 4 ? CHARS[V.char & 3] : "", "#3a78d8", me); if (GAME.dying(V)) return strip("やられた…", "装備を とりもどそう", "#6a5a8a", me);
    if (!V.ot) return strip("面" + (V.stage === undefined ? "" : V.stage + 1), "", "#3a78d8", me); q = gate(V); if (q) return strip(V.stage === 4 ? "口の 中へ とびこめ！" : "岩の 穴へ 入れ！", "かくし面の 入り口．" + (V.stage === 4 ? "顔の 口が 開いた とき" : "左から まっすぐ"), DS.tick >> 1 & 1 ? "#e0207a" : "#b81060", me);
    var I = items(V), b = I.filter(function (e) { return e.c >= 6; })[0]; if (b) { var B = BELL[b.c], n = b.turn; if (b.c > 6) return strip("いま 取れ！ " + B[0], B[2], B[1] === "#8ab8ff" ? "#4a7ad0" : B[1], bsp(b.c)); return strip("あと " + Math.max(1, b.n) + "発で " + (n in NEXT ? BELL[NEXT[n]][0] : "色が かわる"), n in NEXT ? BELL[NEXT[n]][2] + "．黄は 500点" : "黄は 500点", "#d09000", "b6"); }
    if (I.length) return strip("カプセルを とれ！", "", "#e08a00", "cap"); var bp = V.bell; if (bp & 2) return strip("きょだい化！", "いまは 無敵", "#30b030", me); if (bp & 1) return strip("ボムを 持っている", "B で 画面の 敵ぜんぶ", "#3a78e8", "b7"); if (bp & 4) return strip("たての 剣を 持っている", "B で 前に 出る", "#d0286a", "b9");
    var g1 = GAME.gauge(V); if (!V.auto && g1 && g1 !== 6 && !GAME.have(V, g1)) return strip(NM(V, g1) + "が 付く", "光る マスに タッチ", "#e07000", "cap"); if (!V.auto && g1 === 6) return strip("!? が 光っている", "ルーレット．ゲームの Aで", "#8a4ad0", "cap");
    var p = pos(V); if (V.boss) return strip("ボスだ！", BOSS[V.stage] || "", red, me); var h = save.hist[0], W = (S.wave[V.stage] || []).filter(function (w) { return w[0] >= p + 3; }), d = W.filter(function (w) { return dropAt(V.stage, w); })[0]; if (d && secs(V, d[0]) < 14) { var k = dropAt(V.stage, d)[1]; return strip((k === 6 ? "ベル" : "カプセル") + " あと " + secs(V, d[0]) + "秒", "この 隊を ぜんぶ たおす", k === 6 ? "#e0408a" : "#c08000", ART[V.stage + "_" + d[3]] ? V.stage + "_" + d[3] : "cap"); }
    if (h && sess && sess.deaths && (L = lack(V, h.e)).n) return strip("もとの 装備まで あと " + L.n + "個", L.t, "#1a9a5a", "cap"); var w = W[0]; if (w && secs(V, w[0]) < 20) return strip("つぎの 敵 " + secs(V, w[0]) + "秒", (w[4] > 1 ? w[4] + "ひき " : "") + (w[1] < 30 ? "うしろから" : w[2] < 75 ? "上の ほう" : w[2] > 135 ? "下の ほう" : "まんなか"), "#3a78d8", ART[V.stage + "_" + w[3]] ? V.stage + "_" + w[3] : me);
    return strip("面" + SHORT[V.stage] + " " + (STAGE[V.stage] || ""), "", "#3a78d8", me);
  }
  function lack(V, e) { var n = 0, T = [], c = V.eqp; if (V.speed < e.sp) { T.push("スピード×" + (e.sp - V.speed)); n += e.sp - V.speed; } if (e.e & 8 && !(c & 8)) { T.push(NAMES[e.ch][1]); n += 2; } if (e.e & 64 && !(c & 64)) { T.push(NAMES[e.ch][2]); n += 3; } if (e.e & 128 && !(c & 128)) { T.push(NAMES[e.ch][3]); n += 4; } if ((e.e & 7) > (c & 7)) { T.push("オプション×" + ((e.e & 7) - (c & 7))); n += 5 * ((e.e & 7) - (c & 7)); } return { n: n, t: T.join("・") }; }
  // ---- ゲージ ----
  var NAMES = [["スピード", "ミサイル", "ダブル", "レーザー", "オプション", "!?", "シールド"], ["スピード", "2ウェイ", "うしろ弾", "リップル", "オプション", "!?", "オトリ"], ["スピード", "ロケット", "うしろ弾", "3ウェイ", "ぶんしん", "!?", "フィールド"], ["スピード", "ポトン", "ダブル", "スプレッド", "オプション", "!?", "バブル"]];
  function NM(V, i) { return (NAMES[V.char] || NAMES[0])[i - 1]; }
  function icon(V, i, x, y) {
    var g = DS.g, k, c = V.char & 3; g.lineCap = "round"; if (i === 1) { for (k = 0; k < 3; k++) K.arrow(g, x - 8 + k * 8, y, 0, 5.4, ["#ffd23c", "#ff9a2a", "#ff5a2a"][k]); }
    else if (i === 2) { var two = c === 1; (two ? [-4, 5] : [0]).forEach(function (d) { g.fillStyle = "#f0f4ff"; K.path(g, x - 9, y + d - 3, 13, 6, 3); g.fill(); g.fillStyle = "#ff5a2a"; g.beginPath(); g.moveTo(x + 4, y + d - 3); g.lineTo(x + 10, y + d); g.lineTo(x + 4, y + d + 3); g.fill(); }); }
    else if (i === 3) { g.strokeStyle = "#ffe14a"; g.lineWidth = 3; g.beginPath(); if (c === 1 || c === 2) { g.moveTo(x + 2, y); g.lineTo(x + 11, y); g.moveTo(x - 3, y); g.lineTo(x - 11, y); } else { g.moveTo(x - 10, y + 5); g.lineTo(x + 10, y + 5); g.moveTo(x - 8, y + 1); g.lineTo(x + 6, y - 7); } g.stroke(); }
    else if (i === 4) { g.strokeStyle = "#5ae0ff"; if (c === 0) { g.lineWidth = 5; g.beginPath(); g.moveTo(x - 11, y); g.lineTo(x + 11, y); g.stroke(); g.strokeStyle = "#fff"; g.lineWidth = 2; g.stroke(); } else if (c === 1) { g.lineWidth = 2; [4, 7, 10].forEach(function (r, j) { g.beginPath(); g.ellipse(x - 7 + j * 7, y, 2.5 + j, r - 1, 0, 0, 7); g.stroke(); }); } else if (c === 2) { g.lineWidth = 2.6; [-7, 0, 7].forEach(function (d) { g.beginPath(); g.moveTo(x - 8, y); g.lineTo(x + 9, y + d); g.stroke(); }); } else { g.fillStyle = "#5ae0ff"; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 9, 0, 7); g.stroke(); } }
    else if (i === 5) { [[-6, 3], [6, -3]].forEach(function (q) { var r = g.createRadialGradient(x + q[0] - 1, y + q[1] - 2, 1, x + q[0], y + q[1], 7); r.addColorStop(0, "#fff"); r.addColorStop(0.5, "#ffb04a"); r.addColorStop(1, "#e0401a"); g.fillStyle = r; g.beginPath(); g.arc(x + q[0], y + q[1], 6, 0, 7); g.fill(); }); }
    else if (i === 6) K.t("!?", x, y - 9.5, 18, "#ffe23c", { a: "c", o: "#c02080", ow: 3 });
    else { g.strokeStyle = "#5ab0ff"; g.lineWidth = 2.6; g.beginPath(); g.arc(x, y, 10, 0, 7); g.stroke(); K.spr("p" + c, x, y, 0.55, { c: 1 }); }
  }
  function gauge(V) {
    var g = DS.g, ok = GAME.alive(V), play = playing(V), p = play ? G(V) : 0, i, bl = DS.tick >> 1 & 1, w = 45.3;
    for (i = 1; i <= 7; i++) {
      var x = 1.5 + (i - 1) * w, lit = p === i, got = GAME.have(V, i), reach = !lit && i > p && save.stock >= i - p && ok, e = V.eqp, on = i === 1 ? V.speed > 0 : i === 2 ? e & 8 : i === 3 ? e & 64 : i === 4 ? e & 128 : i === 5 ? e & 7 : i === 7 ? e & 32 : 0;
      K.box(x, 126, w - 2, 56, 7, "rgba(40,40,90,.4)"); K.box(x, 124.5, w - 2, 56, 7, lit ? got ? "#c8b890" : bl ? "#ffe45a" : "#ffb42a" : on ? "#3a8af0" : "#fff", lit ? "#ff2a5a" : reach ? "#20c050" : on ? "#1a4ab0" : "#8ab0d8", lit || reach ? 2.8 : 1.5); K.box(x + 4, 128.5, w - 10, 22, 5, "#1c2450"); icon(V, i, x + (w - 2) / 2, 139.5);
      K.t(NM(V, i), x + (w - 2) / 2, 152.5, 10.5, lit ? "#8a1a00" : on ? "#fff" : "#2a3a70", { a: "c", w: w - 5 }); if (on) K.t(i === 1 ? "×" + V.speed : i === 5 ? "×" + (e & 7) : "ON", x + w - 8, 140, 10, "#ffe14a", { a: "r", o: "#1c2450", ow: 3 }); var mx = x + (w - 2) / 2; if (lit) K.t(got ? "ずみ" : i === 6 ? "Aで" : "タッチ", mx, 166, 12.5, "#8a1a00", { a: "c", w: w - 6 }); else if (play) K.t("あと" + need(p, i), mx, 166, 12, reach ? "#0a9a3a" : on ? "#fff" : "#5a6aa0", { a: "c", w: w - 6 }); DS.hit("cell:" + i, x - 1, 122, w, 60);
    }
    if (flash > 0) { flash--; g.fillStyle = "rgba(255,255,255," + flash / 12 + ")"; g.fillRect(0, 122, 320, 62); }
    var can = ok && p >= 1 && save.stock < GAME.stockMax; card(2, 185.5, 148, 26, "#fff", save.stock ? "#ffb400" : "#8ab0d8"); K.t("ストック", 10, 193, 11.5, "#2a3a70", { w: 46 }); for (i = 0; i < GAME.stockMax; i++) { K.box(59 + i * 29, 188.5, 26, 20, 5, "#dfe8f8", i < save.stock ? "#ffb400" : "#a8bcd8", 1.2); if (i < save.stock) K.spr("cap", 72 + i * 29, 198.5, 1, { c: 1 }); }
    K.btn("stock", 154, 187, 72, 23, "ためる", can ? "#20a850" : "#a0aac8", "#fff", 13.5); card(230, 185.5, 88, 26); K.spr("p" + (V.char & 3), 245, 198.5, 0.9, { c: 1 }); K.t(DS.ext ? "×" + (play ? Math.max(0, V.lives - 1) : 0) : "ミス" + save.total, 257, 191, 14, "#2a3a70", { w: 26 }); K.t(V.auto && V.mode === 4 ? "オート" : DS.ext && play ? V.stage > 6 ? "かくし面" : "面" + (V.stage + 1) : "", 313, 192, 12.5, "#e02a7a", { a: "r", w: 32 });
  }
  function drawTitle(V) {
    var g = DS.g, t = DS.tick, x = 1100 + t * 1.1 % 2400; K.box(0.5, 0.5, 319, 87, 6, "#000", "#ff5a9a", 2); g.save(); K.path(g, 2, 2, 316, 84, 5); g.clip(); scene(0, x, 0.402, { x: 2, y: 2, w: 316, h: 83 }); [0, 1, 2, 3].forEach(function (c) { K.spr("p" + c, 60 + c * 66, 60 + Math.sin(t * 0.12 + c) * 5, 1.5, { c: 1 }); }); g.restore(); K.t("パロディウスだ！", 160, 9, 29, "#ffe23c", { a: "c", o: "#e02070", ow: 7, w: 290, f: "round", b: 900 }); K.t("自己ベスト " + save.best, 310, 74, 11, "#fff", { a: "r", o: "#101030", ow: 3 });
  }
  function drawGauge(V) { if (playing(V) && V.ot) radar(V); else drawTitle(V); coach(V); gauge(V); }
  // ---- ちず ----
  function far(s) { return (save.far[s] || 0) * 256; }
  function drawMap(V) {
    var g = DS.g, i, play = playing(V); if (big >= 0) return drawBig(V, big); var H = [0, 1, 2, 3, 4, 7, 5, 8, 6];
    H.forEach(function (s, k) { var y = 1.5 + k * 23.5, hid = s > 6, x0 = hid ? 46 : 24, here = play && V.stage === s, len = (S.len[s] || 4000) + 256; if (s === 8) len = 1100; var z = (316 - x0) / 5120; K.box(2, y, 316, 22, 5, here ? "#ffe23c" : hid ? "#ffd0e4" : "#fff", here ? "#e02070" : "#ff8ab8", here ? 2.4 : 1.2); K.t(hid ? "？" : "" + (s + 1), hid ? 33 : 13, y + 2, 16, "#e02070", { a: "c" }); if (hid) K.arrow(g, 13, y + 8, 0.9, 6, "#e02070"); g.save(); g.beginPath(); g.rect(x0, y + 2, len * z, 18); g.clip(); var im = strip0(s); if (im) { g.imageSmoothingEnabled = true; g.drawImage(im, 0, 0, Math.min(im.width, len), 204, x0, y + 2, Math.min(im.width, len) * z, 18); g.imageSmoothingEnabled = false; } g.restore(); K.t(STAGE[s], x0 + Math.min(len * z, 246) - 3, y + 7, 10.5, "#fff", { a: "r", o: "#101030", ow: 2.8 }); K.t("ミス " + (save.stageDeaths[s] || 0), 314, y + 6, 9.5, save.stageDeaths[s] ? "#e0301a" : "#a8b0c8", { a: "r", w: 40, o: "#fff", ow: 2 }); GATE.forEach(function (q) { if (q[0] === s) K.t("？", x0 + (q[1] + 250) * z, y + 2, 15, "#ffe23c", { a: "c", o: "#c01060", ow: 3 }); }); if (here) { var px = x0 + Math.min(len, pos(V) + 60) * z; K.spr("p" + (V.char & 3), px, y + 12, 0.75, { c: 1 }); K.arrow(g, px, y + 2 + (DS.tick >> 2 & 1), 1.57, 4.5, "#ff2a5a"); } DS.hit("st:" + s, 2, y, 316, 23); });
  }
  function drawBig(V, s) {
    var g = DS.g, k, len = (s === 8 ? 1100 : (S.len[s] || 4000) + 256), half = Math.max(1100, len / 2), z = 314 / half, hh = 204 * Math.min(z, 0.21), here = playing(V) && V.stage === s, p = pos(V); K.btn("st:back", 2, 3, 58, 23, "もどる", "#3a78d8", "#fff", 12); K.t((s > 6 ? "かくし面 " : "面" + (s + 1) + " ") + STAGE[s], 68, 5, 18, "#e02070", { o: "#fff", ow: 4, w: 246 });
    var rows = len > 1200 ? 2 : 1; for (k = 0; k < rows; k++) { var y = 30 + k * 46, X = function (v) { return 3 + (v - k * half) * z; }; K.box(2, y, 316, 44, 4, "#000", "#ff5a9a", 1.5); g.save(); g.beginPath(); g.rect(3, y + 1, 314, 42); g.clip(); var im = strip0(s), sx = k * half; if (im) { g.imageSmoothingEnabled = true; g.drawImage(im, sx, 0, Math.min(half, im.width - sx), 204, 3, y + 1, Math.min(half, im.width - sx) * z, 42); g.imageSmoothingEnabled = false; } (S.wave[s] || []).forEach(function (w) { var x = X(w[0] + w[1]), yy = y + 1 + w[2] / 204 * 42, d = dropAt(s, w); if (x < -6 || x > 324 || !d) return; mark(d[1], x, yy, 5.5); K.spr(d[1] === 6 ? "b6" : "cap", x, yy, 0.55, { c: 1 }); }); GATE.forEach(function (q) { if (q[0] === s && X(q[1] + 250) > 0 && X(q[1] + 250) < 320) K.t("？", X(q[1] + 250), y + 12, 20, "#ffe23c", { a: "c", o: "#c01060", ow: 4 }); }); save.hist.forEach(function (h) { if (h.st === s && h.x !== undefined) { var x = X(h.x + 60); if (x > 0 && x < 320) K.t("×", x, y + 28, 12, "#ff5a3a", { a: "c", o: "#fff", ow: 2 }); } }); if (here && X(p + 60) > 0 && X(p + 60) < 320) { K.spr("p" + (V.char & 3), X(p + 60), y + 24, 0.9, { c: 1 }); K.arrow(g, X(p + 60), y + 9 + (DS.tick >> 2 & 1), 1.57, 5, "#ffe23c"); } g.restore(); }
    var yy = rows > 1 ? 124 : 80, E = {}, n = 0; card(2, yy, 92, 88, "#1c2450"); var ph = photo(s); if (ph && s !== 8) { g.imageSmoothingEnabled = true; g.drawImage(ph, 50, 0, 206, 204, 4, yy + 2, 88, 84); g.imageSmoothingEnabled = false; K.t("ボス", 8, yy + 4, 11, "#ffe23c", { o: "#101030", ow: 3 }); } else K.t("？", 48, yy + 24, 36, "#ffe23c", { a: "c" });
    (S.wave[s] || []).forEach(function (w) { E[w[3]] = 1; }); card(98, yy, 220, 34); Object.keys(E).slice(0, 8).forEach(function (t) { var a = ART[s + "_" + t]; if (a) foe(s, t, 114 + 26.5 * n++, yy + 17, Math.min(1.15, 27 / a[3], 24 / a[2])); }); card(98, yy + 38, 220, 50, "#fff8e0", "#ffb400"); K.t(BOSS[s], 105, yy + 41, 11.5, "#e02070", { w: 206 }); K.p(TIP[s], 105, yy + 55, 207, 31, 11.5, "#2a3a70", { lh: 1.16 });
  }
  // ---- ベル ----
  function drawBell(V) {
    var g = DS.g, O = [7, 9, 8, 10], i, I = items(V).filter(function (e) { return e.c >= 6; })[0]; K.t("ベルは うつと 色が かわる", 160, 4, 16, "#e02070", { a: "c", o: "#fff", ow: 4, w: 300 }); card(2, 26, 316, 42, "#fff8d0", "#ffb400"); for (i = 0; i < 4; i++) { var x = 20 + i * 76; K.spr("b6", x, 47, 1.2, { c: 1 }); K.arrow(g, x + 18, 47, 0, 5, "#e08a00"); K.spr(bsp(O[i]), x + 38, 47, 1.45, { c: 1 }); if (i < 3) K.arrow(g, x + 57, 47, 0, 5, "#e08a00"); }
    var T = [[6, "500点", "色つきの あと 1発で 黄に もどる"], [7, "ボム", "Bで 画面の 敵ぜんぶに ダメージ"], [9, "たての 剣", "Bで 前に 出す．3回 使える"], [8, "きょだい化", "ちかちか 光る ベル．大きくなって 無敵"], [10, "1UP", "残りが 1つ ふえる"]];
    T.forEach(function (q, k) { var y = 72 + k * 28, on = I && I.c === q[0]; card(2, y, 316, 25.5, on ? "#ffe23c" : "#fff", on ? "#e02070" : BELL[q[0]][1]); K.spr(bsp(q[0]), 18, y + 13, 1.25, { c: 1 }); K.t(BELL[q[0]][0], 36, y + 5, 15, BELL[q[0]][1] === "#e8c800" ? "#b08000" : BELL[q[0]][1], { w: 42 }); K.t(q[1], 82, y + 5, 15, "#2a3a70", { w: 78 }); K.t(q[2], 164, y + 7, 12, "#4a5a90", { w: 148 }); });
  }
  // ---- きろく ----
  function drawRecord(V) {
    var g = DS.g, i; card(2, 2, 188, 58, "#e02070", "#ffe23c"); K.t("自己ベスト", 12, 7, 11.5, "#ffe0ec", { w: 100 }); K.t("" + save.best, 182, 21, 29, "#fff", { a: "r", w: 170 }); card(194, 2, 124, 58); K.t("ミスの 合計", 203, 7, 11, "#6a7aa8", { w: 80 }); K.t("" + save.total, 309, 19, 22, "#e0301a", { a: "r", w: 60 }); K.t("タッチ装備 " + save.touch, 309, 45, 10, "#6a7aa8", { a: "r", w: 106 });
    card(2, 65, 316, 62); K.t("さいきんの ゲーム", 11, 69, 11, "#6a7aa8", { w: 140 }); if (!save.games.length) K.t("まだ ありません", 160, 92, 13, "#a8b0c8", { a: "c" }); save.games.slice(0, 3).forEach(function (q, k) { var y = 82 + k * 14; K.t("" + q.score, 108, y, 13, "#2a3a70", { a: "r" }); K.t(DS.ext ? q.stage > 6 ? "かくし面" : "面" + (q.stage + 1) : "", 130, y, 12.5, "#e02070", { w: 80 }); K.t("ミス " + q.deaths, 308, y, 12.5, "#e0301a", { a: "r", w: 80 }); });
    card(2, 132, 316, 80); K.t("やられる 直前の 装備", 11, 136, 11, "#6a7aa8", { w: 160 }); if (!save.hist.length) K.t("まだ ありません", 160, 166, 13, "#a8b0c8", { a: "c" }); save.hist.slice(0, 2).forEach(function (h, k) { var y = 152 + k * 29, e = h.e, F = { char: e.ch }; K.spr("p" + (e.ch & 3), 20, y + 13, 1.1, { c: 1 }); K.t(DS.ext ? h.st > 6 ? "かくし" : "面" + (h.st + 1) : "", 36, y + 6, 12.5, "#e02070", { w: 36 }); for (i = 1; i <= 7; i++) { if (i === 6) continue; var v = [e.sp, e.e & 8, e.e & 64, e.e & 128, e.e & 7, 0, e.e & 32][i - 1], x = 76 + (i > 6 ? i - 2 : i - 1) * 40; K.box(x, y, 38, 26, 5, v ? "#1c2450" : "#e8ecf4", v ? "#3a8af0" : "#c8d0e0", 1.2); g.save(); g.globalAlpha = v ? 1 : 0.25; g.translate(x + 15, y + 13); g.scale(0.82, 0.82); icon(F, i, 0, 0); g.restore(); if ((i === 1 || i === 5) && v) K.t("" + v, x + 35, y + 11, 12, "#fff", { a: "r", o: "#101030", ow: 2 }); } });
    K.btn("reset", 216, 134, 96, 16, resetArm && DS.tick - resetArm < 45 ? "もう一度で 消える" : "記録を 消す", resetArm && DS.tick - resetArm < 45 ? "#e0301a" : "#8a9ac0", "#fff", 10);
  }

  var resetArm = 0, TABV = [["そうび", "p0"], ["ちず", "b6"], ["ベル", "b7"], ["きろく", "cap"]];
  DS.start({
    assets: { art: "assets/art.png" },
    init: function (V) { var d = { mode: 0, sub: 0, auto: 0, char: 0, pos: 0, gauge: 0, mask: 0, eqp: 0, speed: 0, bell: 0, sc0: 0, sc1: 0, sc2: 0, hi0: 0, hi1: 0, hi2: 0, stage: 0, lives: 0, sx: 0, sl: 0, boss: 0, px: 32, py: 112, ph: 2 }; for (var k in d) if (!(k in V)) V[k] = d[k]; if (DS.q.get("fresh")) save = blank(); var b = blank(); for (var n in b) if (save[n] === undefined) save[n] = b[n]; },
    update: function (V, first) { track(V); update(V, first); },
    draw: function (g, V) { if (msgT > 0) msgT--; K.begin(); bg(); TABV[0][1] = "p" + (V.char & 3); [drawGauge, drawMap, drawBell, drawRecord][tab](V); K.tabs(TABV, tab, { bg: "#e02070", on: "#ffe23c", onT: "#a01050", off: "#ff7ab0", offT: "#fff", line: "#fff" }); },
    tap: function (id) {
      if (!id) return; if (id.indexOf("tab:") === 0) { var n = +id.slice(4); if (n === 1) big = -1; tab = n; } else if (id.indexOf("cell:") === 0) tapCell(DS.V, +id.slice(5)); else if (id === "stock") stockIn(DS.V); else if (id === "st:back") big = -1; else if (id.indexOf("st:") === 0) big = +id.slice(3);
      else if (id === "reset") { if (resetArm && DS.tick - resetArm < 45) { save = blank(); persist(); resetArm = 0; } else resetArm = DS.tick; }
    }
  });
})();
