/* エキサイトバイク 2画面目
 *  METER … 温度計（オーバーヒートまでの余裕）・速度・タイム・ラップタイム・この先のコース（先読み）
 *  MAP   … コース 1 周の全体図と現在地，転んだ場所の印（工夫：よく転ぶ場所がたまっていく）
 *  RECORD… コース別のベストタイム・ベストラップ・転倒回数
 * 現在地は，コースのデータの読み出し位置（$ED）が変わった瞬間を目印にし，その間は横スクロール（$12）の増分で進める．
 * 読むだけで，ゲームのメモリには書かない．
 */
(function () {
  "use strict";
  var W = 320, H = 240, VH = H - DS.TAB_H, TEMP_MAX = 32, BIKE_X = 64;
  var TABS = ["METER", "MAP", "RECORD"], tab = +(DS.q.get("tab") || 0);
  var TR = window.EB_TRACKS || [], imgs = {};
  var save = DS.load("excitebike_ds", null) || {};
  ["best", "bestLap", "crashN", "races", "spots"].forEach(function (k) { if (!save[k]) save[k] = {}; });
  var pos = 0, prevScroll = null, prevEd = -1, prevLaps = -1, prevStatus = 0, race = fresh(), msg = "", msgT = 0, heatT = 0;

  function fresh() { return { laps: [], crashes: 0, heats: 0, done: false, total: 0, spots: [] }; }
  function persist() { DS.save("excitebike_ds", save); }
  function key(V) { return (V.mode ? "B" : "A") + (V.track + 1); }
  function track(V) { for (var i = 0; i < TR.length; i++) if (TR[i].track === V.track) return TR[i]; return null; }
  function img(t) {
    if (!t) return null;
    var e = imgs[t.file]; if (!e) { e = imgs[t.file] = new Image(); e.src = "assets/" + t.file; }
    return e.complete && e.naturalWidth ? e : null;
  }
  function racing(V) { return V.phase === 2 && V.laps > 0; }
  function timeCs(V) { return V.tm * 6000 + (V.ts10 * 10 + V.ts1) * 100 + V.tc10 * 10 + V.tc1; }
  function fmt(cs) {
    if (cs == null) return "-:--:--";
    var m = Math.floor(cs / 6000), s = Math.floor(cs / 100) % 60, c = cs % 100;
    return m + ":" + DS.pad(s, 2, "0") + ":" + DS.pad(c, 2, "0");
  }
  // $ED の値 → コース図の上の横位置（撮影のときに記録した表．無い値は前後から補う）
  function edX(t, ed) {
    var a = t.ed, lo = null, hi = null;
    for (var i = 0; i < a.length; i++) { if (a[i][0] === ed) return a[i][1]; if (a[i][0] < ed) lo = a[i]; else if (!hi) hi = a[i]; }
    if (lo && hi) return lo[1] + (hi[1] - lo[1]) * (ed - lo[0]) / (hi[0] - lo[0]);
    return lo ? lo[1] : 0;
  }

  function update(V, first) {
    var t = track(V), cs = timeCs(V);
    // レースの始まり：時計が 0 に戻った
    if (V.phase === 2 && cs === 0 && (race.laps.length || race.crashes || race.done || race.total > 0)) { race = fresh(); pos = 0; prevEd = -1; }
    if (V.phase === 2 && !race.done) race.total = cs;
    // 現在地
    if (prevScroll !== null && V.phase === 2) { var d = (V.scroll - prevScroll) & 255; if (d < 128) pos += d; }
    prevScroll = V.scroll;
    if (t && V.ed !== prevEd) { if (V.phase === 2) pos = edX(t, V.ed); prevEd = V.ed; }
    if (t && pos > t.lap + 200) pos = t.lap + 200;
    // ラップ：残り周回数が減った
    if (!first && prevLaps > 0 && V.laps === prevLaps - 1 && V.phase === 2 && !race.done) {
      var sum = 0; race.laps.forEach(function (x) { sum += x; });
      var lap = cs - sum; race.laps.push(lap);
      var k = key(V);
      if (!(k in save.bestLap) || lap < save.bestLap[k]) save.bestLap[k] = lap;
      if (V.laps === 0) {
        race.done = true; save.races[k] = (save.races[k] || 0) + 1;
        if (!(k in save.best) || cs < save.best[k]) { save.best[k] = cs; msg = "NEW RECORD!"; msgT = 60; }
      }
      persist();
    }
    prevLaps = V.laps;
    // 転倒：状態が 1 になった
    if (!first && V.status === 1 && prevStatus !== 1 && racing(V)) {
      race.crashes++; var kk = key(V);
      save.crashN[kk] = (save.crashN[kk] || 0) + 1;
      var sp = save.spots[V.track] || (save.spots[V.track] = []);
      sp.push(Math.round(pos)); if (sp.length > 80) sp.shift();
      race.spots.push(Math.round(pos)); persist();
    }
    prevStatus = V.status;
    if (V.temp >= TEMP_MAX && racing(V)) { if (heatT === 0) race.heats++; heatT = 20; } else if (heatT > 0) heatT--;
  }

  // ---- 描画 ----
  function big(str, x, y, s, c) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); DS.text(str, 0, 0, c); g.restore(); }
  function strip(V, x, y, w, h, ox, sc) {      // コース図の一部．ox＝図の上の左端
    var t = track(V), im = img(t), g = DS.g;
    DS.rect(x, y, w, h, "#101810");
    if (!t || !im) { DS.sys("コース図はレース中に表示されます", x + w / 2, y + h / 2 - 6, 10, "g", "center"); return; }
    var sw = w / sc; ox = Math.max(0, Math.min(t.width - sw, ox));
    g.imageSmoothingEnabled = sc < 1; g.drawImage(im, ox, 0, sw, t.h, x, y, w, t.h * sc); g.imageSmoothingEnabled = false;
    marker(x + (pos + BIKE_X - ox) * sc, y + t.h * sc * 0.62, x, w);
  }
  function marker(mx, my, x, w) {
    if (mx < x - 3 || mx > x + w) return;
    var g = DS.g, b = (DS.tick >> 2) & 1;
    g.fillStyle = b ? "#fff" : "#f83800"; g.fillRect(Math.round(mx) - 3, Math.round(my) - 3, 7, 7);
    g.fillStyle = "#000"; g.fillRect(Math.round(mx) - 2, Math.round(my) - 2, 5, 5);
    g.fillStyle = b ? "#f83800" : "#fff"; g.fillRect(Math.round(mx) - 1, Math.round(my) - 1, 3, 3);
  }
  function header(V) {
    DS.rect(0, 0, W, 18, "#000");
    DS.text("TRACK " + (V.track + 1), 6, 5, "w"); DS.text(V.mode ? "B" : "A", 70, 5, "y");
    var lap = V.phase === 2 && V.laps > 0 ? 3 - V.laps : race.done ? 2 : 0;
    DS.text("LAP " + (lap ? Math.min(2, lap) : "-") + "/2", 96, 5, "w");
    DS.text("TIME " + fmt(race.total), 170, 5, "w");
  }

  function drawMeter(V) {
    var g = DS.g, temp = Math.min(TEMP_MAX, V.temp), left = TEMP_MAX - temp, hot = temp >= 26, over = temp >= TEMP_MAX;
    // 温度計（横向きの大きなゲージ）
    DS.frame(1, 19, 318, 62, over ? "r" : hot && (DS.tick >> 2) & 1 ? "y" : "w");
    DS.text("TEMP", 10, 25, "w");
    DS.sys(over ? "オーバーヒート！ 冷えるまで走れません" : "オーバーヒートまで あと", 52, 23, 10, over ? "r" : "g");
    if (!over) big(String(left), 172, 22, 2, left <= 6 ? "r" : left <= 12 ? "y" : "n");
    var bx = 10, by = 44, bw = 300, bh = 22;
    g.fillStyle = "#fff"; g.fillRect(bx, by, bw, bh); g.fillStyle = "#000"; g.fillRect(bx + 1, by + 1, bw - 2, bh - 2);
    for (var i = 0; i < TEMP_MAX; i++) {
      var on = i < temp, c = i < 16 ? "#58d854" : i < 26 ? "#f8d878" : "#f83800";
      g.fillStyle = on ? c : "#202020"; g.fillRect(bx + 3 + i * 9.2, by + 3, 8, bh - 6);
    }
    DS.sys("A＝ふつう  B＝ターボ（温度が上がる）  矢印の上を通ると冷える", 10, 68, 9, "g");
    // 速度
    DS.frame(1, 82, 104, 44, "w");
    DS.text("SPEED", 10, 88, "w"); big(DS.pad(V.speed, 2), 62, 86, 2, "c");
    DS.bar(8, 106, 90, 12, V.speed, 47, "c");
    // ラップタイム
    DS.frame(106, 82, 213, 44, "w");
    var k = key(V);
    DS.text("LAP1", 114, 88, "g"); DS.text(fmt(race.laps[0]), 150, 88, race.laps.length > 0 ? "w" : "d");
    DS.text("LAP2", 114, 100, "g"); DS.text(fmt(race.laps[1]), 150, 100, race.laps.length > 1 ? "w" : "d");
    DS.text("BEST", 114, 112, "y"); DS.text(fmt(save.best[k]), 150, 112, k in save.best ? "y" : "d");
    DS.sys("転倒", 222, 86, 10, "g"); big(String(race.crashes), 250, 86, 2, race.crashes ? "r" : "w");
    DS.sys("過熱", 222, 106, 10, "g"); big(String(race.heats), 250, 106, 2, race.heats ? "o" : "w");
    // この先のコース（ゲーム画面より先まで見える）
    var t = track(V), sc = 0.5;
    DS.text("NEXT", 4, 130, "y");
    DS.sys("この先のコース（左の印が自分）", 44, 128, 9, "g");
    strip(V, 0, 138, W, 76, pos - 40, sc);
    if (msgT > 0) { DS.frame(60, 160, 200, 30, "y"); big(msg, 72, 167, 2, "y"); }
  }

  function drawMap(V) {
    DS.rect(0, 18, W, VH - 18, "#000");
    var t = track(V), im = img(t), g = DS.g;
    if (!t || !im) { DS.sys("コース図はレース中に表示されます", W / 2, 100, 11, "g", "center"); return; }
    // 1 周を 4 段に折り返す
    var rows = 4, per = Math.ceil(t.width / rows), sc = W / per, rh = Math.floor(t.h * sc), y0 = 22, gap = 46;
    var spots = (save.spots[V.track] || []);
    g.imageSmoothingEnabled = true;
    for (var r = 0; r < rows; r++) {
      var cw = Math.min(per, t.width - r * per), y = y0 + r * gap;
      g.drawImage(im, r * per, 0, cw, t.h, 0, y, cw * sc, rh);
      g.imageSmoothingEnabled = true;
    }
    g.imageSmoothingEnabled = false;
    // 転んだ場所（×）
    spots.forEach(function (x) {
      var px = x + BIKE_X, r = Math.min(rows - 1, Math.floor(px / per)), sx = (px - r * per) * sc, sy = y0 + r * gap + rh - 4;
      DS.sys("×", sx - 4, sy - 2, 9, "r");
    });
    var mx = pos + BIKE_X, mr = Math.min(rows - 1, Math.floor(mx / per));
    marker((mx - mr * per) * sc, y0 + mr * gap + rh * 0.62, 0, W);
    // スタートとゴールの線
    DS.rect(Math.round(BIKE_X * sc), y0, 1, rh, "w");
    var gr = Math.min(rows - 1, Math.floor((t.lap + BIKE_X) / per)); DS.rect(Math.round((t.lap + BIKE_X - gr * per) * sc), y0 + gr * gap, 1, rh, "y");
    DS.sys("× ＝ これまでに転んだ場所（" + spots.length + "）", 6, 201, 9, "r");
    DS.sys(Math.round(100 * Math.max(0, Math.min(1, pos / t.lap))) + "%", 314, 201, 10, "w", "right");
  }

  function drawRecord(V) {
    DS.rect(0, 18, W, VH - 18, "#000");
    DS.frame(1, 19, 318, 194, "w");
    DS.text("TRACK", 10, 26, "y"); DS.text("BEST TIME", 66, 26, "y"); DS.text("BEST LAP", 150, 26, "y"); DS.sys("回数", 232, 24, 10, "y"); DS.sys("転倒", 276, 24, 10, "y");
    var n = 0;
    ["A", "B"].forEach(function (m) {
      for (var i = 1; i <= 5; i++) {
        var k = m + i, y = 40 + n * 15 + (m === "B" ? 5 : 0), cur = key(V) === k;
        DS.text(m + " " + i, 18, y, cur ? "y" : "w");
        DS.text(fmt(save.best[k]), 66, y, k in save.best ? "w" : "d");
        DS.text(fmt(save.bestLap[k]), 150, y, k in save.bestLap ? "w" : "d");
        DS.rtext(String(save.races[k] || 0), 256, y, "g"); DS.rtext(String(save.crashN[k] || 0), 300, y, save.crashN[k] ? "r" : "g");
        n++;
      }
    });
    DS.sys("A＝ひとりで走る  B＝ライバルあり．タイムは完走したレースだけ", 10, 198, 9, "g");
  }

  DS.start({
    assets: { font: "assets/font.png" },
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ"], daku: "none" },
    init: function (V) {
      var d = { phase: 0, track: 0, mode: 0, laps: 0, status: 0, speed: 0, temp: 8, ed: 0, scroll: 0, tm: 0, ts10: 0, ts1: 0, tc10: 0, tc1: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("pos")) pos = +DS.q.get("pos");
      if (DS.q.get("race")) { try { race = JSON.parse(DS.q.get("race")); } catch (e) {} }
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      DS.rect(0, 0, W, VH, "#000");
      [drawMeter, drawMap, drawRecord][tab](V);
      header(V);
      DS.tabs(TABS, tab);
    },
    tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); }
  });
  DS.dbg = function () { return { pos: pos, race: race, save: save }; };
})();
