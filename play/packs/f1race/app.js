/* F1レース 2画面目
 *  METER … 速度（大きな数字とタコメーター風の帯）・ギア・残り時間・スコア・サーキットと周回・コース図と現在地
 *          工夫：ギアの替えどきの合図（LOW で速度が頭打ちになったら「HI へ」，HI で遅すぎたら「LOW へ」）
 *  RECORD… スキルレベル×サーキットごとの記録（ゴールした回数，ゴール時の残り時間，1 周のタイム），ハイスコア
 * 1 周のタイムは下画面の時計で計る（ゲーム内にタイムの表示が無いため．およその値）．読むだけで，ゲームのメモリには書かない．
 */
(function () {
  "use strict";
  var W = 320, H = 240, VH = H - DS.TAB_H, LOW_MAX = 223;
  var TABS = ["METER", "RECORD"], tab = +(DS.q.get("tab") || 0);
  var C = window.F1_CIRCUITS || { box: [76, 40], skill: 0, circuits: [] }, imgs = {};
  var save = DS.load("f1race_ds", null) || {};
  ["goal", "bestLeft", "bestLap", "reach"].forEach(function (k) { if (!save[k]) save[k] = {}; });
  if (!save.hi) save.hi = [0, 0, 0];
  var prev = null, lap = 1, lapStart = 0, lastLap = null, raceOn = 0, topSpeed = 0, msg = "", msgT = 0, lenSeen = {};

  function persist() { DS.save("f1race_ds", save); }
  var clk = 0, DT = +(DS.q.get("dt") || 0);      // ?dt=100 を付けると，値が届くたびに 100 ミリ秒進む時計になる（撮影用）
  function now() { return DT ? clk * DT : Date.now(); }
  function speed(V) { return V.s100 * 100 + V.s10 * 10 + V.s1; }
  function time(V) { return V.t10 * 10 + V.t1; }
  function score(V) { return V.sc0 + V.sc1 * 10 + V.sc2 * 100 + V.sc3 * 1000 + V.sc4 * 10000 + V.sc5 * 100000; }
  function key(V) { return (V.skill + 1) + "-" + (V.circuit + 1); }
  function circ(V) { if (V.skill !== (C.skill || 0)) return null;      // コースはスキルレベルごとに違う．図は撮ったレベルのものだけ出す
    for (var i = 0; i < C.circuits.length; i++) if (C.circuits[i].circuit === V.circuit) return C.circuits[i]; return null; }
  function img(c) {
    if (!c) return null;
    var e = imgs[c.file]; if (!e) { e = imgs[c.file] = new Image(); e.src = "assets/" + c.file; }
    return e.complete && e.naturalWidth ? e : null;
  }
  function playing(V) { return raceOn >= 3; }
  function sec(ms) { return ms == null ? "--.-" : (ms / 1000).toFixed(1); }

  function update(V, first) {
    clk++;
    // レース中かどうか：$79 は 7 と 0 を行き来することがあるので，残り時間があり 7 が続いたらレース中とする
    raceOn = (V.racing === 7 && time(V) > 0) ? Math.min(5, raceOn + 1) : Math.max(0, raceOn - 1);
    var sp = speed(V), k = key(V);
    if (playing(V)) {
      topSpeed = Math.max(topSpeed, sp);
      if (!save.reach[k]) { save.reach[k] = 1; persist(); }
      var sc = score(V); if (sc > save.hi[V.skill]) { save.hi[V.skill] = sc; }
    }
    if (prev && !first) {
      // サーキットが変わった＝ゴールした
      if (V.circuit === prev.circuit + 1 && V.skill === prev.skill) {
        var pk = (prev.skill + 1) + "-" + (prev.circuit + 1);
        save.goal[pk] = (save.goal[pk] || 0) + 1;
        if (!(pk in save.bestLeft) || prev.left > save.bestLeft[pk]) save.bestLeft[pk] = prev.left;
        persist(); msg = "GOAL!"; msgT = 60; lap = 1; lapStart = now(); lastLap = null;
      } else if (V.circuit !== prev.circuit || V.skill !== prev.skill) { lap = 1; lapStart = now(); lastLap = null; }
      // 1 周：位置（$66）が大きく戻った
      else if (playing(V) && V.pos + 40 < prev.pos) {
        var t = now() - lapStart;
        if (lapStart && t > 5000) { lastLap = t; if (!(k in save.bestLap) || t < save.bestLap[k]) { save.bestLap[k] = t; msg = "BEST LAP"; msgT = 50; } persist(); }
        lap++; lapStart = now();
      }
      // レースの始まり
      if (!prev.on && playing(V)) { if (V.pos < 6) { lap = 1; lapStart = now(); lastLap = null; topSpeed = 0; } }
      if (prev.on && !playing(V) && time(V) === 0) persist();
    }
    if (playing(V)) lenSeen[V.circuit] = Math.max(lenSeen[V.circuit] || 0, V.pos + 2);
    prev = { circuit: V.circuit, skill: V.skill, pos: V.pos, left: time(V), on: playing(V) };
  }

  function big(str, x, y, s, c) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); DS.text(str, 0, 0, c); g.restore(); }
  function course(V, x, y, s) {      // コース図（本物の絵）と現在地
    var c = circ(V), im = img(c), g = DS.g, bw = C.box[0], bh = C.box[1] - 6;
    DS.frame(x - 3, y - 3, bw * s + 6, bh * s + 6, "w");
    if (c && im) {
      g.drawImage(im, 0, 0, bw, bh, x, y, bw * s, bh * s);
      var d = null, best = 999;
      c.dots.forEach(function (e) { var dd = Math.abs(e[0] - V.pos); if (dd < best) { best = dd; d = e; } });
      if (d && playing(V)) { var b = (DS.tick >> 2) & 1; g.fillStyle = b ? "#fff" : "#f8d878"; g.fillRect(x + d[1] * s - 4, y + d[2] * s - 4, 9, 9); g.fillStyle = "#f83800"; g.fillRect(x + d[1] * s - 2, y + d[2] * s - 2, 5, 5); }
    } else {
      DS.sys("このサーキットの図は未取得", x + bw * s / 2, y + 8, 10, "g", "center");
      var len = lenSeen[V.circuit] || 144; DS.bar(x + 6, y + bh * s / 2, bw * s - 12, 12, V.pos, len, "c");
    }
  }

  function drawMeter(V) {
    var g = DS.g, sp = speed(V), t = time(V), on = playing(V), c = circ(V), len = c ? c.len : (lenSeen[V.circuit] || 144);
    // 速度
    DS.frame(1, 1, 204, 74, "w");
    big(DS.pad(sp, 3), 10, 10, 6, sp >= 300 ? "r" : sp >= 200 ? "y" : "w");
    DS.text("KM", 160, 40, "c"); DS.sys("/h", 178, 38, 10, "c");
    for (var i = 0; i < 20; i++) { g.fillStyle = sp >= (i + 1) * 20 ? (i < 10 ? "#3cbcfc" : i < 15 ? "#f8d878" : "#f83800") : "#282828"; g.fillRect(10 + i * 9.4, 62, 8, 8); }
    // ギア
    var hi = V.gear === 1;
    DS.frame(206, 1, 113, 74, "w");
    DS.text("GEAR", 214, 7, "g");
    DS.frame(212, 18, 48, 26, hi ? "d" : "r", hi ? "#000" : "#400000"); big("LOW", 216, 25, 1.7, hi ? "d" : "w");
    DS.frame(264, 18, 48, 26, hi ? "r" : "d", hi ? "#400000" : "#000"); big("HI", 276, 25, 1.7, hi ? "w" : "d");
    // 替えどきの合図
    var hint = "", hc = "g";
    if (on && !hi && sp >= LOW_MAX - 25) { hint = "十字キー下で HI へ！"; hc = (DS.tick >> 2) & 1 ? "y" : "w"; }
    else if (on && hi && sp < 100) { hint = "十字キー上で LOW へ"; hc = "o"; }
    else hint = hi ? "HI：最高速がのびる" : "LOW：加速がよい";
    DS.sys(hint, 262, 50, 10, hc, "center");
    DS.sys("最高 " + topSpeed + " km/h", 262, 62, 9, "g", "center");
    // 残り時間・スコア
    DS.frame(1, 76, 100, 62, t <= 10 && on && (DS.tick >> 2) & 1 ? "r" : "w");
    DS.text("TIME", 10, 82, "w"); big(DS.pad(t, 2), 26, 94, 5, t <= 10 ? "r" : "y");
    DS.frame(102, 76, 217, 62, "w");
    DS.text("SCORE", 110, 82, "w"); big(DS.pad(score(V), 6), 160, 80, 1.5, "y");
    DS.text("CIRCUIT", 110, 98, "w"); big(String(V.circuit + 1), 174, 95, 1.7, "c");
    DS.text("LEVEL " + (V.skill + 1), 200, 98, "g");
    DS.text("LAP", 110, 114, "w"); big(Math.min(lap, 2) + "/2", 142, 111, 1.7, "c");
    DS.sys("前の周 " + sec(lastLap) + " 秒", 200, 110, 10, "w"); DS.sys("ベスト " + sec(save.bestLap[key(V)]) + " 秒", 200, 123, 10, "y");
    // コース図
    course(V, 12, 144, 2);
    DS.frame(180, 140, 139, 73, "w");
    var prog = Math.max(0, Math.min(1, ((Math.min(lap, 2) - 1) * len + V.pos) / (2 * len)));
    DS.sys("ゴールまで", 188, 145, 10, "g"); DS.bar(188, 160, 123, 12, prog, 1, "n");
    DS.sys("このサーキット", 188, 178, 9, "g");
    var k = key(V);
    DS.sys("ゴール " + (save.goal[k] || 0) + " 回", 188, 189, 10, "w"); DS.sys("残り最高 " + (k in save.bestLeft ? save.bestLeft[k] : "--"), 250, 189, 10, "y");
    if (msgT > 0) { DS.frame(80, 90, 160, 34, "y"); big(msg, 160 - msg.length * 8, 99, 2, "y"); }
  }

  function drawRecord(V) {
    DS.frame(1, 1, 318, 212, "w");
    DS.sys("サーキット別の記録（○＝ゴールした回数／残り＝ゴール時の残り時間の最高／周＝1 周の最速・秒）", 8, 5, 8, "g");
    for (var s = 0; s < 3; s++) {
      var x = 6 + s * 105;
      DS.text("LEVEL " + (s + 1), x + 4, 18, V.skill === s ? "y" : "w");
      DS.sys("○", x + 22, 28, 8, "g"); DS.sys("残り", x + 42, 28, 8, "g"); DS.sys("周", x + 76, 28, 8, "g");
      for (var c = 0; c < 10; c++) {
        var k = (s + 1) + "-" + (c + 1), y = 40 + c * 15, cur = V.skill === s && V.circuit === c, seen = save.reach[k];
        DS.text(DS.pad(c + 1, 2), x + 2, y, cur ? "y" : seen ? "w" : "d");
        DS.text(String(save.goal[k] || 0), x + 24, y, save.goal[k] ? "n" : "d");
        DS.text(k in save.bestLeft ? DS.pad(save.bestLeft[k], 2) : "--", x + 44, y, k in save.bestLeft ? "w" : "d");
        DS.sys(k in save.bestLap ? sec(save.bestLap[k]) : "--.-", x + 70, y - 2, 10, k in save.bestLap ? "w" : "d");
      }
      DS.text("HI " + DS.pad(save.hi[s], 6), x + 2, 196, "y");
    }
  }

  DS.start({
    assets: { font: "assets/font.png" },
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ"], daku: "none" },
    init: function (V) {
      var d = { racing: 0, gear: 0, skill: 0, circuit: 0, pos: 0, s100: 0, s10: 0, s1: 0, t10: 0, t1: 0, sc0: 0, sc1: 0, sc2: 0, sc3: 0, sc4: 0, sc5: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
      lapStart = now();
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      DS.rect(0, 0, W, VH, "#000");
      [drawMeter, drawRecord][tab](V);
      DS.tabs(TABS, tab);
    },
    tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); }
  });
  DS.dbg = function () { return { save: save, lap: lap, raceOn: raceOn }; };
})();
