/* エキサイトバイク 2画面目 ―― ピットのコース図
 *  レース … この先のコースの大きな図と，次の障害の越え方・どのレーンが安全か，エンジンの温度（ターボであと何秒），自己ベストの走り（ゴースト）や 3位のタイムとの差
 *  コース … 1周の全体図．よく転ぶ所，冷える矢印
 *  コツ … ターボ・ウィリー・着地・冷える矢印
 *  きろく … コース別のベストタイム・ベストラップ・転倒
 * 現在地は，コースのデータの読み出し位置（$ED）が変わった瞬間を目印にし，その間は横スクロール（$12）の増分で進める．障害の表は build.py が全体図から拾う．
 * 読むだけで，ゲームのメモリには書かない．
 */
(function () {
  "use strict";
  var TEMP_MAX = 32, BIKE_X = 64, CELL = 48;
  var TABS = [["レース", "bike"], ["コース", "ghost"], ["コツ", "bike"], ["きろく", "ghost"]], tab = +(DS.q.get("tab") || 0);
  var TR = window.EB_TRACKS || [], imgs = {};
  var save = DS.load("excitebike_ds", null) || {};
  ["best", "bestLap", "crashN", "races", "spots", "gh"].forEach(function (k) { if (!save[k]) save[k] = {}; });
  var third = 0, pos = 0, prevScroll = null, prevEd = -1, prevLaps = -1, prevStatus = 0, race = fresh(), msg = "", msgT = 0, heatT = 0;

  function fresh() { return { laps: [], crashes: 0, heats: 0, done: false, total: 0, spots: [], sp: [], di: null }; }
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
  // 走った所ごとの時刻（48 ドットきざみ）．自己ベストの走りを「ゴースト」として残し，いまの差を出す
  function prog(V, t) { return (V.laps >= 2 || V.laps === 0 ? 0 : t.lap) + Math.max(0, Math.min(t.lap, pos)); }
  function split(V, t, cs) {
    var i = Math.floor(prog(V, t) / CELL); if (race.sp.length < i && race.sp.length > 0 || race.sp.length === 0 && i < 4) while (race.sp.length < i) race.sp.push(cs);
    if (race.sp[i] === undefined) { race.sp[i] = cs; var G = save.gh[key(V)]; if (G && G[i] !== undefined && i > 2) race.di = cs - G[i]; else if (third && i > 6) race.di = cs - Math.round(third * i * CELL / (2 * t.lap)); }
  }
  function ghostAt(V, cs) { var G = save.gh[key(V)]; if (!G || !G.length) return null; for (var i = 0; i < G.length && G[i] <= cs; i++); if (i >= G.length) return G.length * CELL; var a = i ? G[i - 1] : 0, b = G[i]; return (i - 1 + (b > a ? (cs - a) / (b - a) : 0)) * CELL; }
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

  function finish(V) {
    var k = key(V), cs = race.total, old = save.best[k]; race.done = true; save.races[k] = (save.races[k] || 0) + 1; race.di = old != null ? cs - old : third ? cs - third : null; race.vs = old != null;
    if (old == null || cs < old || !save.gh[k]) { if (old == null || cs < old) { save.best[k] = cs; msg = "新記録！"; msgT = 70; } if (!(old < cs)) save.gh[k] = race.sp.slice(); } persist();
  }
  function readThird() { DS.read(0x12000 + 26 * 32 + 3, 7, function (a) { if (!a || a[1] !== 0xFB || a[4] !== 0xFB || a[0] > 9) return; third = a[0] * 6000 + (a[2] * 10 + a[3]) * 100 + a[5] * 10 + a[6]; }); }      // 画面の下の「3位のタイム」（予選を通る目安）
  function update(V, first) {
    var t = track(V), cs = timeCs(V);
    // レースの始まり：時計が 0 に戻った
    if (V.phase === 2 && cs === 0 && (race.laps.length || race.crashes || race.done || race.total > 0)) { race = fresh(); pos = 0; prevEd = -1; }
    if (V.phase === 2 && DS.ext && DS.tick % 30 === 0 && cs < 500) readThird();
    if (V.phase === 2 && !race.done) race.total = cs;
    // 現在地
    if (prevScroll !== null && V.phase === 2) { var d = (V.scroll - prevScroll) & 255; if (d < 128) pos += d; }
    prevScroll = V.scroll;
    if (t && V.ed !== prevEd) { if (V.phase === 2) pos = edX(t, V.ed); prevEd = V.ed; }
    if (t && pos > t.lap + 200) pos = t.lap + 200;
    if (t && racing(V)) split(V, t, cs);
    // ラップ：残り周回数が減った
    if (!first && prevLaps > 0 && V.laps === prevLaps - 1 && V.phase === 2 && !race.done) {
      var sum = 0; race.laps.forEach(function (x) { sum += x; });
      var lap = cs - sum; race.laps.push(lap);
      var k = key(V);
      if (!(k in save.bestLap) || lap < save.bestLap[k]) save.bestLap[k] = lap;
      if (V.laps === 0) { race.goal = 1; race.same = 0; race.lastCs = -1; }
      persist();
    }
    prevLaps = V.laps;
    // 残り 0 周になってから FINISH の線まで，時計はもう少し進む．止まったところがタイム（結果画面の YOUR TIME と同じ）
    if (race.goal === 1) { if (cs === race.lastCs) race.same++; else race.same = 0; race.lastCs = cs; if (race.same >= 3 || V.phase !== 2) { race.goal = 2; finish(V); } }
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
  var KIND = [["小さなコブ", "前輪を 上げて のりこえよう"], ["山", "てっぺんで とんだら 前へ かたむけて 着地"], ["高い山", "とびすぎに 注意．かたむきを 地面に 合わせよう"], ["大ジャンプ台", "ターボで のぼり，空中で 姿勢を 直そう"], ["奥だけの 台", "手前の レーンなら 通らずに すむ"], ["みぞ", "ターボで いきおいを つけて とぼう"], ["冷える矢印", "上を 通ると エンジンが 冷える"], ["泥", "泥の無い レーンへ よけよう"]];
  function page() { K.draw(K.cache("page", 320, 240, function (g) { g.fillStyle = "#6ac83a"; g.fillRect(0, 0, 320, 240); for (var y = 0; y < 12; y++) { g.fillStyle = y & 1 ? "#62bc34" : "#72d040"; g.fillRect(0, y * 20, 320, 20); } for (var i = 0; i < 27; i++) for (var j = 0; j < 2; j++) { g.fillStyle = (i + j) & 1 ? "#1a1a24" : "#fff"; g.fillRect(i * 12, 206 + j * 6, 12, 6); } }), 0, 0); }
  function card(x, y, w, h, fill, line, lw) { K.box(x, y + 1.5, w, h, 7, "rgba(0,40,0,.35)"); K.box(x, y, w, h, 7, fill || "#fffdf4", line || "#1a1a24", lw || 1.6); }
  function secs(cs) { return (cs < 0 ? "-" : "+") + (Math.abs(cs) / 100).toFixed(2); }
  function lap(V) { return V.phase === 2 && V.laps > 0 ? 3 - V.laps : race.done ? 2 : 0; }
  function nextFe(V, t) { var x = pos + BIKE_X + 10, best = null; if (!t) return []; return t.fe.filter(function (q) { return q[0] + q[1] > x && q[0] < x + 760; }).concat(pos > t.lap - 700 && V.laps > 1 ? t.fe.filter(function (q) { return q[0] < 760 - (t.lap - pos); }).map(function (q) { return [q[0] + t.lap].concat(q.slice(1)); }) : []); }
  function ahead(V, x, y, w, h) {            // この先のコース
    var g = DS.g, t = track(V), im = img(t), sc = 0.62; K.box(x, y, w, h, 7, "#1a1a24", "#fff", 2); g.save(); K.path(g, x + 2, y + 2, w - 4, h - 4, 5); g.clip();
    if (!t || !im) { K.t("コースを えらぶと ここに 図が出る", x + w / 2, y + h / 2 - 7, 13, "#fff", { a: "c", w: w - 20 }); g.restore(); return; }
    var sw = w / sc, ox = pos + BIKE_X - 34 / sc, crop = 26; g.imageSmoothingEnabled = true; [0, t.lap].forEach(function (o) { var s0 = Math.max(0, ox - o), s1 = Math.min(o ? t.width : V.laps > 1 ? t.lap + 64 : t.width, ox + sw - o); if (s1 > s0 && (o === 0 || V.laps > 1)) g.drawImage(im, s0, crop, s1 - s0, 126, x + (s0 + o - ox) * sc, y + 2, (s1 - s0) * sc, 126 * sc); }); g.imageSmoothingEnabled = false;
    nextFe(V, t).slice(0, 9).forEach(function (q, i) { var X = x + (q[0] + q[1] / 2 - ox) * sc; if (X < x + 40 || X > x + w - 8) return; if (q[2] === 6) { for (var l = 0; l < 4; l++) if (q[4] >> l & 1) { g.strokeStyle = DS.tick >> 1 & 1 ? "#7af0ff" : "#fff"; g.lineWidth = 2; g.beginPath(); g.ellipse(X, y + 2 + (87 + 12 * l + 7 - crop) * sc, 11, 6, 0, 0, 7); g.stroke(); } } if (i === 0) K.arrow(g, X, y + 11 + Math.abs(Math.sin(DS.tick * 0.4)) * 4, 1.57, 6, "#ffe23c"); });
    var by = y + 2 + (134 - crop) * sc - (Math.max(1, Math.min(4, V.lane)) - 1) * 12 * sc, G = ghostAt(V, race.total); if (G !== null && racing(V)) { var d = G - prog(V, t); if (Math.abs(d) < 460) K.spr("ghost", x + 34 + d * sc, by - 10, 0.85, { c: 1, al: 0.75 }); } K.spr("bike", x + 34, by - 10, 0.95, { c: 1 });
    g.restore();
  }
  function course(V, x, y, w) {              // 1周の帯：山の形と，いま・ゴースト・次の矢印
    var g = DS.g, t = track(V); card(x, y, w, 25, "#1a1a24", "#fff"); if (!t) return; var X = function (p) { return x + 8 + p / t.lap * (w - 16); }; g.fillStyle = "#ea9e22"; g.fillRect(x + 8, y + 17, w - 16, 4);
    t.fe.forEach(function (q) { if (q[0] > t.lap) return; var a = X(q[0]), b = Math.max(1.6, q[1] / t.lap * (w - 16)); if (q[2] <= 4) { var h = [3, 5, 7, 9, 4][q[2]]; g.fillStyle = "#ea9e22"; g.beginPath(); g.moveTo(a, y + 17); g.lineTo(a + b / 2, y + 17 - h); g.lineTo(a + b, y + 17); g.fill(); } else if (q[2] === 5) { g.fillStyle = "#1a1a24"; g.fillRect(a, y + 16, b, 6); } else if (q[2] === 6) { g.fillStyle = "#7af0ff"; g.fillRect(a - 1, y + 12, 3, 4); } });
    var G = ghostAt(V, race.total); if (G !== null && racing(V)) K.spr("ghost", X(G % t.lap), y + 9, 0.55, { c: 1 }); K.spr("bike", X(Math.min(pos, t.lap)), y + 10, 0.62, { c: 1 });
  }
  function drawRace(V) {
    var g = DS.g, t = track(V), k = key(V), run = V.phase === 2, L = lap(V), i; if (!run && !race.done || V.phase === 1) { drawTitle(V); return; }
    ahead(V, 3, 3, 314, 82); course(V, 3, 89, 314);
    var f = nextFe(V, t)[0]; card(3, 118, 156, 44, "#fffbe0", "#ff8a2a", 1.8); if (race.done || !racing(V)) { K.t(race.done ? "ゴール！" : race.goal ? "ゴールは すぐ そこ！" : "よーい…", 12, 123, 15, "#c04a00", { w: 138 }); K.p(race.done ? (race.total < third ? "3位より 速い！ 予選を 通った" : "おつかれさま") : race.goal ? "さいごまで アクセル 全開" : "スタートは ターボで 一気に", 12, 141, 140, 18, 11, "#4a3a20"); }
    else if (V.heat) { K.t("オーバーヒート！", 12, 123, 14, "#e02a2a", { w: 138 }); K.t("およそ 4秒 動けない", 12, 142, 11.5, "#4a3a20", { w: 138 }); }
    else if (V.status === 1 || V.status === 2) { K.t("転んだ！", 12, 123, 14, "#e02a2a", { w: 90 }); K.t("もどるまで 1〜6秒 かかる", 12, 142, 11.5, "#4a3a20", { w: 140 }); }
    else if (f) { var d = Math.max(0, f[0] - pos - BIKE_X - 20); K.t(KIND[f[2]][0], 12, 122.5, 14, "#c04a00", { w: f[4] === 15 ? 92 : 88 }); K.t(d < 60 || V.speed < 12 ? "すぐ！" : "あと " + (d / V.speed * 16 / 60).toFixed(1) + "秒", 152, 124, 12, d < 160 ? "#e02a2a" : "#7a6a50", { a: "r", w: 48 }); K.p(KIND[f[2]][1], 12, 139, 140, 21, 10.5, "#4a3a20", { lh: 1.12, v: "m" }); lanes(V, f); } else K.t("この先は まっすぐ", 12, 132, 14, "#4a3a20", { w: 138 });
    var temp = Math.min(TEMP_MAX, V.temp), left = (TEMP_MAX - temp) * 17 / 60, hot = temp >= 25; card(163, 118, 154, 44, V.heat ? (DS.tick & 2 ? "#ffb0a0" : "#ff5a4a") : hot ? "#ffe2d0" : "#fffdf4", hot ? "#e02a2a" : "#1a1a24", 1.8); K.t(V.heat ? "冷えるまで 待とう" : "ターボ あと", 171, 123, 11.5, "#4a3a20", { w: 74 }); if (!V.heat) K.t(left.toFixed(1) + " 秒", 310, 120.5, 17, hot ? "#e02a2a" : "#1a1a24", { a: "r", w: 66 });
    for (i = 0; i < 32; i++) { g.fillStyle = i < temp ? (i < 16 ? "#3ac04a" : i < 25 ? "#ffb82a" : "#f0402a") : "#e4dcc8"; g.fillRect(171 + i * 4.35, 143, 3.6, 13); }
    var G = race.done ? race.vs : save.gh[k], di = race.di; card(3, 167, 156, 38, di === null ? "#fffdf4" : di <= 0 ? "#d8ffd0" : "#ffe0dc", di === null ? "#1a1a24" : di <= 0 ? "#1a9a38" : "#e02a2a", 1.8); K.t(G ? "ベストとの差" : "3位との差", 11, 172, 11, "#5a5040", { w: 66 }); K.t(di === null ? "-" : secs(di), 152, 171, 22, di === null ? "#b8b0a0" : di <= 0 ? "#128a30" : "#d82020", { a: "r", w: 78 }); K.t(G ? "水色＝ベストの走り" : third ? "3位 " + fmt(third) : "", 11, 189, 10, "#5a5040", { w: 72 });
    card(163, 167, 154, 38); K.t(fmt(race.total), 171, 171, 17, "#1a1a24", { w: 88 }); K.t((L ? Math.min(2, L) : "-") + "/2周", 310, 172, 14, "#2a5ad0", { a: "r", w: 44 }); K.t("コース" + (V.track + 1) + (V.mode ? "B" : "A"), 171, 190, 10, "#5a5040", { w: 50 }); K.t("転倒 " + race.crashes, 262, 190, 10, race.crashes ? "#d82020" : "#5a5040", { a: "r", w: 40 }); K.t("過熱 " + race.heats, 310, 190, 10, race.heats ? "#d82020" : "#5a5040", { a: "r", w: 40 });
    if (msgT > 0) { K.box(60, 74, 200, 40, 10, msgT & 2 ? "#ffe23c" : "#ff8a2a", "#fff", 3); K.t(msg, 160, 82, 22, "#a01800", { a: "c", w: 184 }); }
  }
  function lanes(V, f) { if (f[4] === 15) return; var g = DS.g, bad = f[2] !== 6; for (var l = 0; l < 4; l++) { var on = f[4] >> l & 1; g.fillStyle = on ? (bad ? "#e02a2a" : "#2ac0e8") : "#e4dcc8"; g.fillRect(104, 125 + l * 3.2, 14, 2.4); } }
  function drawTitle(V) {
    var g = DS.g, t = DS.tick; K.box(3, 3, 314, 92, 8, "#9290ff", "#fff", 2); g.save(); K.path(g, 5, 5, 310, 88, 6); g.clip(); g.fillStyle = "#6ac83a"; g.fillRect(5, 34, 310, 60); g.fillStyle = "#ea9e22"; g.fillRect(5, 54, 310, 34); g.fillStyle = "#6b6d00"; for (var i = 0; i < 40; i++) g.fillRect((i * 12 - t * 5 % 12), 71, 7, 1.2);
    var hx = 340 - t * 5 % 460; g.beginPath(); g.fillStyle = "#6b6d00"; g.moveTo(hx, 88); g.lineTo(hx + 26, 54); g.lineTo(hx + 36, 54); g.lineTo(hx + 30, 88); g.fill(); g.beginPath(); g.fillStyle = "#feccc5"; g.moveTo(hx + 30, 88); g.lineTo(hx + 36, 54); g.lineTo(hx + 62, 88); g.fill(); var d = 90 - hx, jy = d > 10 && d < 120 ? Math.sin((d - 10) / 110 * Math.PI) * 34 : 0; K.spr("bike", 90, 70 - jy, 1.5, { c: 1 }); g.restore(); K.t("EXCITEBIKE", 306, 10, 20, "#fff", { a: "r", o: "#c01818", ow: 4 });
    var mine = key(V), T = track(V); card(3, 100, 314, 44, "#1a1a24", "#fff"); K.t("5つのコースの ベスト", 12, 104, 10.5, "#ffe23c", { w: 140 }); for (i = 1; i <= 5; i++) { var a = save.best["A" + i], b = save.best["B" + i], m = a == null ? b : b == null ? a : Math.min(a, b); K.t("" + i, 36 + (i - 1) * 62, 117, 10, "#a8c8ff", { a: "c" }); K.t(fmt(m), 36 + (i - 1) * 62, 128, 11.5, m == null ? "#6a6a80" : "#fff", { a: "c", w: 58 }); }
    [["A＝ひとりで 走る．予選の タイムに いどむ", "ghost"], ["B＝ライバルと 走る．前輪を ぶつけると 転ぶ", "bike"]].forEach(function (q, i) { card(3, 149 + i * 28, 314, 25); K.spr(q[1], 20, 161.5 + i * 28, 0.95, { c: 1 }); K.t(q[0], 38, 154.5 + i * 28, 13, "#1a1a24", { w: 270 }); });
  }

  function drawMap(V) {
    var t = track(V), im = img(t), g = DS.g, spots = save.spots[V.track] || [], r; if (!t || !im) { drawTitle(V); return; }
    var rows = 4, per = Math.ceil(t.width / rows), sc = 306 / per, rh = Math.floor(112 * sc);
    for (r = 0; r < rows; r++) { var cw = Math.min(per, t.width - r * per), y = 22 + r * 43; K.box(4, y - 1, 312, 39, 5, "#1a1a24", "#fff", 1.5); g.imageSmoothingEnabled = true; g.save(); K.path(g, 6, y + 1, 308, 35, 3); g.clip(); g.drawImage(im, r * per, 32, cw, 112, 7, y + 1, cw * sc, 35); g.restore(); g.imageSmoothingEnabled = false; }
    function at(px) { var r = Math.max(0, Math.min(rows - 1, Math.floor(px / per))); return [7 + (px - r * per) * sc, 23 + r * 43]; }
    t.fe.forEach(function (q) { if (q[2] !== 6) return; var a = at(q[0] + 7); K.t("❄", a[0], a[1] + 1, 10, "#fff", { a: "c", o: "#1880d0", ow: 3 }); });
    var bins = {}; spots.forEach(function (x) { var b = Math.round((x + BIKE_X) / 40); bins[b] = (bins[b] || 0) + 1; }); for (var b in bins) { var a = at(b * 40), n = bins[b]; K.t("×", a[0], a[1] + 16, Math.min(20, 10 + n * 2), "#ff2a2a", { a: "c", o: "#fff", ow: 3 }); if (n > 1) K.t("" + n, a[0] + 8, a[1] + 26, 8, "#fff", { a: "c", o: "#c01010", ow: 2.5 }); }
    var G = ghostAt(V, race.total); if (G !== null && racing(V)) { a = at(G % t.lap + BIKE_X); K.spr("ghost", a[0], a[1] + 17, 0.8, { c: 1 }); } a = at(Math.max(0, pos) + BIKE_X); K.spr("bike", a[0], a[1] + 17, 0.95, { c: 1 });
    K.t("コース " + (V.track + 1), 8, 4, 14, "#fff", { o: "#1a1a24", ow: 3, w: 70 }); K.t("❄ エンジンが 冷える　× 転んだ所 " + spots.length, 312, 6, 11, "#fff", { a: "r", o: "#1a1a24", ow: 3, w: 210 }); K.t(Math.round(100 * Math.max(0, Math.min(1, pos / t.lap))) + "%", 160, 195, 11, "#fff", { a: "c", o: "#1a1a24", ow: 3 });
  }
  function drawTips() {
    var g = DS.g; [["ターボ（B）は 6〜7秒まで", "冷えた 状態から 押しつづけると，それで オーバーヒート．A に 切りかえると 下がっていく", "#e02a2a"], ["矢印は 冷えの まほう", "エンジンの 温度が 一気に 下がる．矢印の 手前は ターボで いこう", "#18a0d8"], ["空中では 左右で かたむける", "上り坂に 前輪から ぶつかると 転ぶ．着地する 坂と 同じ 向きに", "#1a9a38"], ["転ぶと 1〜6秒の 損", "よく 転ぶ所は「コース」の × で 分かる．そこだけ A で ゆっくり 走るのも 手", "#8a4ad0"]].forEach(function (q, i) { var y = 3 + i * 50.5; card(3, y, 314, 47, "#fffdf4", q[2], 2); K.box(9, y + 6, 36, 35, 6, "#1a1a24"); g.save(); g.translate(27, y + 23.5); if (i === 2) g.rotate(Math.sin(DS.tick * 0.15) * 0.6); if (i === 3) g.rotate(DS.tick * 0.3); K.spr(i === 1 ? "ghost" : "bike", 0, 0, 1.25, { c: 1 }); g.restore(); if (i === 0) { g.fillStyle = "#ff8a2a"; g.beginPath(); g.moveTo(16, y + 34); g.lineTo(8 + (DS.tick & 3), y + 31); g.lineTo(16, y + 28); g.fill(); } K.t(q[0], 52, y + 5, 14, q[2], { w: 258 }); K.p(q[1], 52, y + 22, 258, 23, 11, "#3a3428", { lh: 1.12 }); });
  }
  function drawRecord(V) {
    var cur = key(V); ["A", "B"].forEach(function (m, c) { var x = 3 + c * 159; K.t(m === "A" ? "A　ひとりで" : "B　ライバルと", x + 77, 4, 12.5, "#fff", { a: "c", o: "#1a1a24", ow: 3, w: 140 }); for (var i = 1; i <= 5; i++) { var k = m + i, y = 21 + (i - 1) * 37, on = cur === k; card(x, y, 155, 34, on ? "#fff3b0" : "#fffdf4", on ? "#e02a2a" : "#1a1a24", on ? 2.4 : 1.4); K.t("" + i, x + 9, y + 8, 18, "#e07a00"); K.t(fmt(save.best[k]), x + 28, y + 5, 14, k in save.best ? "#1a1a24" : "#b8b0a0", { w: 74 }); K.t("ラップ " + fmt(save.bestLap[k]), x + 28, y + 21, 9.5, "#5a5040", { w: 78 }); K.t((save.races[k] || 0) + "回", x + 149, y + 5, 10.5, "#5a5040", { a: "r", w: 34 }); K.t("転倒" + (save.crashN[k] || 0), x + 149, y + 20, 10.5, save.crashN[k] ? "#d82020" : "#5a5040", { a: "r", w: 40 }); } });
  }

  DS.start({
    assets: { art: "assets/art.png" },
    init: function (V) {
      var d = { phase: 0, track: 0, mode: 0, laps: 0, status: 0, speed: 0, temp: 8, ed: 0, scroll: 0, tm: 0, ts10: 0, ts1: 0, tc10: 0, tc1: 0, lane: 1, heat: 0, hold: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k]; if (DS.q.get("pos")) pos = +DS.q.get("pos");
    },
    update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; K.begin(); page(); [drawRace, drawMap, drawTips, drawRecord][tab](V); K.tabs(TABS, tab, { bg: "#1a1a24", on: "#ffe23c", onT: "#a01800", off: "#c02020", offT: "#fff", line: "#fff" }); },
    tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); }
  });
  DS.dbg = function () { var V = DS.V, t = track(V); return { pos: pos, race: race, save: save, third: third, next: nextFe(V, t).slice(0, 3), ghost: ghostAt(V, race.total) }; };
})();
