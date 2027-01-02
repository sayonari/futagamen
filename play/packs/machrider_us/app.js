/* マッハライダー 2画面目
 *  METER … 速度（ゲーム画面には出ない）・ギア・エネルギー（FIGHTING）／残り時間（ENDURANCE・SOLO）・残り距離／走った距離・スコア
 *          工夫：ゴール予想（今のペースで残り距離を走り切るのにかかる時間と，エネルギーが尽きるまでの時間を比べる）
 *  RECORD… モード別の記録（ハイスコア，走った距離，最高速度，区間クリアの回数）
 * 読むだけで，ゲームのメモリには書かない．
 */
(function () {
  "use strict";
  var W = 320, H = 240, VH = H - DS.TAB_H, E_MAX = 640, SPD_MAX = 192;
  var TABS = ["METER", "RECORD"], tab = +(DS.q.get("tab") || 0), MODES = ["FIGHTING", "ENDURANCE", "SOLO"];
  var save = DS.load("machrider_ds", null) || {};
  ["hi", "far", "top", "clear", "plays"].forEach(function (k) { if (!save[k]) save[k] = [0, 0, 0]; });
  var prev = null, hist = [], crashes = 0, run = { km: 0, top: 0 }, dirty = 0;

  function persist() { DS.save("machrider_ds", save); }
  var clk = 0, DT = +(DS.q.get("dt") || 0);      // ?dt=100 を付けると，値が届くたびに 100 ミリ秒進む時計になる（撮影用）
  function now() { return DT ? clk * DT : Date.now(); }
  function energy(V) { return V.e_lo + 256 * V.e_hi; }
  function togo(V) { return (V.go_lo + 256 * V.go_hi) / 32; }
  function time(V) { return V.t100 * 100 + (V.tbcd >> 4) * 10 + (V.tbcd & 15); }
  function score(V) { return (V.sc0 * 10000 + V.sc1 * 1000 + V.sc2 * 100 + V.sc3 * 10 + V.sc4) * 10; }
  function mode(V) { return Math.min(2, V.mode); }
  function playing(V) { return V.mode === 0 ? energy(V) > 0 && V.go_lo + V.go_hi > 0 : time(V) > 0; }

  function update(V, first) {
    clk++;
    var m = mode(V), on = playing(V), e = energy(V), g = togo(V);
    if (on) {
      if (V.spd > run.top) run.top = V.spd;
      if (V.spd > save.top[m]) { save.top[m] = V.spd; dirty = 1; }
      var sc = score(V); if (sc > save.hi[m]) { save.hi[m] = sc; dirty = 1; }
      if (m > 0 && V.dist > save.far[m]) { save.far[m] = V.dist; dirty = 1; }
    }
    if (prev && !first) {
      if (!prev.on && on) { save.plays[m]++; crashes = 0; run = { km: 0, top: 0 }; hist = []; dirty = 1; }
      if (m === 0 && on && prev.on) {
        if (prev.e - e > 60) crashes++;                                  // エネルギーが一度に大きく減った＝クラッシュ
        if (g < prev.g && prev.g - g < 2) run.km += prev.g - g;
        if (g > prev.g + 3 && prev.g < 1.5) { save.clear[0]++; dirty = 1; hist = []; }      // 残り距離が増えた＝次の区間へ
        if (run.km > save.far[0]) { save.far[0] = Math.round(run.km * 10) / 10; dirty = 1; }
      }
      if (prev.on && !on && dirty) { persist(); dirty = 0; }
    }
    if (dirty && DS.tick % 60 === 0) { persist(); dirty = 0; }
    // ペースの計算用に，ここ 6 秒ぶんの（時刻，残り距離，エネルギー）を覚えておく
    if (on && m === 0) { var t = now(); hist.push([t, g, e]); while (hist.length > 2 && t - hist[0][0] > 6000) hist.shift(); }
    prev = { on: on, e: e, g: g };
  }

  function big(str, x, y, s, c) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); DS.text(str, 0, 0, c); g.restore(); }
  function forecast() {      // [ゴールまでの秒, エネルギーが尽きるまでの秒]．まだ計れないときは null
    if (hist.length < 10) return null;
    var a = hist[0], b = hist[hist.length - 1], dt = (b[0] - a[0]) / 1000;
    if (dt < 2) return null;
    var v = (a[1] - b[1]) / dt, d = (a[2] - b[2]) / dt;
    return [v > 0.001 ? b[1] / v : Infinity, d > 0.001 ? b[2] / d : Infinity];
  }

  function drawMeter(V) {
    var g = DS.g, m = mode(V), on = playing(V), e = energy(V);
    DS.frame(1, 1, 318, 20, "w");
    DS.text(MODES[m] + " COURSE", 10, 7, "y"); DS.text("SCORE " + DS.pad(score(V), 6, "0"), 200, 7, "w");
    // 速度とギア
    DS.frame(1, 22, 214, 76, "w");
    DS.text("SPEED", 10, 28, "w"); big(DS.pad(V.spd, 3), 60, 30, 5, V.spd >= 150 ? "r" : V.spd >= 100 ? "y" : "w");
    DS.sys("ゲーム画面には出ない値", 10, 84, 9, "g");
    for (var i = 0; i < 24; i++) { g.fillStyle = V.spd >= (i + 1) * SPD_MAX / 24 ? (i < 12 ? "#3cbcfc" : i < 19 ? "#f8d878" : "#f83800") : "#282828"; g.fillRect(10 + i * 8.2, 74, 7, 8); }
    DS.frame(216, 22, 103, 76, "w");
    DS.text("GEAR", 224, 28, "w");
    for (var k = 0; k < 4; k++) { var cur = V.gear === k; DS.frame(222 + k * 23, 40, 22, 26, cur ? "r" : "d", cur ? "#400000" : "#000"); big(String(k + 1), 226 + k * 23, 45, 2, cur ? "w" : "d"); }
    DS.sys("十字キー上下で切り替え", 268, 72, 8, "g", "center"); DS.sys("最高速度 " + run.top, 268, 84, 9, "g", "center");
    if (m === 0) {
      // エネルギーと残り距離
      DS.frame(1, 99, 318, 50, e < 128 && on && (DS.tick >> 2) & 1 ? "r" : "w");
      DS.text("ENERGY", 10, 105, "w"); big(DS.pad(e, 3), 64, 103, 1.5, e < 128 ? "r" : "n");
      for (var j = 0; j < 20; j++) { g.fillStyle = e >= (j + 1) * 32 ? (j < 4 ? "#f83800" : "#58d854") : "#282828"; g.fillRect(10 + j * 15, 120, 13, 14); }
      DS.sys("クラッシュ " + crashes + " 回（1 回でおよそ 100 減る）", 312, 104, 9, "g", "right");
      DS.sys("あと " + Math.floor(e / 104) + " 回で尽きる", 312, 137, 9, e < 208 ? "r" : "g", "right");
      DS.frame(1, 150, 150, 63, "w");
      DS.text("TO GO", 10, 156, "w"); big(togo(V).toFixed(1), 14, 170, 4, "c"); DS.text("KM", 118, 190, "c");
      // ゴール予想
      DS.frame(152, 150, 167, 63, "w");
      DS.sys("ゴール予想（今のペース）", 160, 154, 10, "y");
      var f = on ? forecast() : null;
      if (!f) DS.sys("走り出すと計算します", 160, 176, 10, "g");
      else {
        var ok = f[0] < f[1];
        DS.sys("ゴールまで " + (isFinite(f[0]) ? Math.round(f[0]) + " 秒" : "止まっている"), 160, 169, 10, "w");
        DS.sys("エネルギー " + (isFinite(f[1]) ? Math.round(f[1]) + " 秒ぶん" : "減っていない"), 160, 182, 10, "w");
        DS.sys(ok ? "○ このまま行けば届く" : "× 足りない．急げ！", 160, 196, 11, ok ? "n" : "r");
      }
    } else {
      var t = time(V);
      DS.frame(1, 99, 158, 114, t <= 30 && on && (DS.tick >> 2) & 1 ? "r" : "w");
      DS.text("TIME", 10, 105, "w"); big(DS.pad(t, 3), 14, 124, 6, t <= 30 ? "r" : "y");
      DS.frame(160, 99, 159, 114, "w");
      DS.text("DIST", 168, 105, "w"); big(DS.pad(V.dist, 2), 180, 124, 6, "c"); DS.text("KM", 284, 160, "c");
      DS.sys("これまでの最長 " + save.far[m] + " km", 168, 190, 10, "y");
    }
  }

  function drawRecord(V) {
    DS.frame(1, 1, 318, 212, "w");
    DS.sys("モード別の記録", 10, 6, 11, "y");
    MODES.forEach(function (n, m) {
      var y = 30 + m * 60, cur = mode(V) === m;
      DS.frame(6, y - 6, 308, 56, cur ? "y" : "d");
      DS.text(n, 14, y, cur ? "y" : "w");
      DS.text("HI " + DS.pad(save.hi[m], 6, "0"), 110, y, "w"); DS.sys("あそんだ回数 " + save.plays[m], 220, y - 2, 10, "g");
      DS.sys((m === 0 ? "走った距離の最長 " : "DIST の最長 ") + save.far[m] + " km", 14, y + 16, 10, "w");
      DS.sys("最高速度 " + save.top[m], 180, y + 16, 10, "w");
      if (m === 0) DS.sys("区間クリア " + save.clear[0] + " 回", 14, y + 31, 10, "n");
    });
  }

  DS.start({
    assets: { font: "assets/font.png" },
    font: { rows: ["0123456789", "\u0000ABCDEFGHIJKLMNO", "PQRSTUVWXYZ"], daku: "none" },
    init: function (V) {
      var d = { mode: 0, gear: 0, spd: 0, e_lo: 0, e_hi: 0, go_lo: 0, go_hi: 0, dist: 0, tbcd: 0, t100: 0, sc0: 0, sc1: 0, sc2: 0, sc3: 0, sc4: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
    },
    update: update,
    draw: function (g, V) {
      DS.rect(0, 0, W, VH, "#000");
      [drawMeter, drawRecord][tab](V);
      DS.tabs(TABS, tab);
    },
    tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); }
  });
  DS.dbg = function () { return { save: save, crashes: crashes, run: run }; };
})();
