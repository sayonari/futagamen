/* バルーンファイト 2画面目
 *  プレイ  … フェーズ（大きく），じぶんの風船，敵のようす（空気入れ中／飛行中），倒した敵の数．
 *            バルーントリップ中は，得点（＝進んだ距離），自己ベスト，ランク，最近のトリップに替わる
 *  きろく  … 記録帳（バルーンファイト）とバルーントリップの記録      めんべつ … フェーズごとの記録
 * 読むだけ（書き込みなし）．番地は games/balloonfight/NOTES.md
 */
(function () {
  "use strict";
  var W = 320, H = 240, TABS = ["プレイ", "きろく", "めんべつ"], tab = +(DS.q.get("tab") || 0);
  var save = REC.init({ key: "balloonfight_ds" });
  if (!save.x.th) save.x.th = [];
  var alivePrev = -1, phasePrev = -1, trip = null, popT = 0;

  function score(V) { return V.d5 * 100000 + V.d4 * 10000 + V.d3 * 1000 + V.d2 * 100 + V.d1 * 10; }
  function bfOn(V) { return V.trip === 0 && V.demo === 0 && V.phase >= 1; }
  function tripOn(V) { return V.trip === 1 && V.demo === 0; }
  function slives(V) { return V.lives > 127 ? V.lives - 256 : V.lives; }
  function alive(V) { var n = 0; for (var i = 0; i < 6; i++) if (V["e" + i] !== 0xFF) n++; return n; }
  function update(V) {
    var o = bfOn(V), sc = score(V);
    REC.feed({ on: o, score: sc, order: V.phase, stage: V.phase, name: "フェーズ " + V.phase, lives: slives(V) });
    var s = REC.sess;
    if (o && s) {
      var a = alive(V);
      if (V.phase === phasePrev && alivePrev >= 0 && a < alivePrev) { var k = alivePrev - a; s.x.kill = (s.x.kill || 0) + k; REC.add("kill", k); REC.max("kill1", s.x.kill); popT = 12; }
      alivePrev = a; phasePrev = V.phase;
    } else { alivePrev = -1; phasePrev = -1; }
    // バルーントリップ：得点が距離．ランクは落ちたあとの画面で $43 に入る（そのとき $16 はもう 0 に戻っていることがある）ので，終わってから約 10 秒は待つ
    if (tripOn(V)) {
      if (trip && trip.over && sc < trip.s && V.bal !== 0xFF) trip = null;            // 得点が戻って風船がある＝次のトリップが始まった
      if (!trip && V.bal !== 0xFF) trip = { s: 0, rank: 0, over: false, wait: 0 };
      if (trip && !trip.over) { trip.s = sc; if (V.bal === 0xFF && trip.s > 0) endTrip(); }
    } else if (trip && !trip.over && trip.s > 0) endTrip();
    if (trip && trip.over && !trip.rank && trip.wait < 100) {
      trip.wait++;
      if (V.demo === 0 && V.phase === 0 && V.rank > 0 && V.rank <= 50) {
        trip.rank = V.rank; if (save.x.th[0]) save.x.th[0].r = V.rank;
        if (!save.x.tripRank || V.rank < save.x.tripRank) save.x.tripRank = V.rank;
        REC.flush();
      }
    }
  }
  function endTrip() {
    trip.over = true; trip.wait = 0;
    REC.add("trips"); REC.max("tripBest", trip.s);
    save.x.th.unshift({ s: trip.s, r: 0 }); save.x.th = save.x.th.slice(0, 5); REC.flush();
  }
  function balloon(x, y, c, k) {
    var g = DS.g; g.fillStyle = c; g.fillRect(x + 2 * k, y, 8 * k, 12 * k); g.fillRect(x, y + 2 * k, 12 * k, 8 * k);
    g.fillStyle = "#fff"; g.fillRect(x + 3 * k, y + 2 * k, 2 * k, 2 * k); g.fillStyle = c; g.fillRect(x + 5 * k, y + 12 * k, 2 * k, 2 * k);
  }
  function drawTrip(V) {
    var sc = trip && trip.over ? trip.s : score(V), best = save.x.tripBest || 0, i;
    REC.box(4, 4, 312, 84, "バルーントリップ　進んだ距離（得点）");
    REC.rbig(DS.pad(sc, 6, "0"), 250, 26, 5, sc >= best && sc > 0 ? "y" : "c");
    DS.sys(sc >= best && sc > 0 ? "自己ベスト更新中！" : "自己ベストまで あと " + (best - sc), 12, 72, 10, sc >= best && sc > 0 ? "y" : "g");
    REC.box(4, 90, 152, 122, "ランク");
    var done = trip && trip.rank > 0;
    if (done) { REC.cbig(String(trip.rank), 80, 116, 5, "y"); DS.sys("位", 124, 142, 12, "y"); }
    else { DS.sys("落ちたときに", 80, 124, 10, "g", "center"); DS.sys("わかります", 80, 138, 10, "g", "center"); }
    DS.sys("これまでの最高", 12, 176, 10, "w"); DS.rtext(save.x.tripRank ? String(save.x.tripRank) : "-", 136, 178, "y"); DS.sys("位", 138, 176, 10, "y");
    DS.sys("じぶんの風船", 12, 192, 10, "w"); for (i = 0; i < 2; i++) balloon(104 + i * 18, 190, V.bal !== 0xFF && i < V.bal ? "#f83800" : "#303030", 1);
    REC.box(160, 90, 156, 122, "最近のトリップ");
    DS.sys("自己ベスト", 168, 108, 10, "w"); DS.rtext(String(best), 308, 110, "y");
    DS.sys("とんだ回数", 168, 122, 10, "w"); DS.rtext(String(save.x.trips || 0), 308, 124, "w");
    for (i = 0; i < save.x.th.length; i++) { var e = save.x.th[i]; DS.text(String(i + 1), 168, 142 + i * 13, "g"); DS.rtext(String(e.s), 250, 142 + i * 13, e.s === best ? "y" : "w"); DS.sys(e.r ? e.r + " 位" : "", 306, 140 + i * 13, 10, "c", "right"); }
  }
  function drawPlay(V) {
    if (V.trip === 1 && V.demo === 0) return drawTrip(V);
    var o = bfOn(V), s = REC.sess, live = V.phase >= 1, i, g = DS.g;
    REC.box(4, 4, 152, 64, "フェーズ");
    REC.rbig(live ? String(V.phase) : "-", 146, 22, 4, "c");
    DS.sys(V.demo ? "デモ中" : o ? "" : "ゲームをはじめてね", 12, 52, 9, "g");
    REC.box(4, 70, 152, 66, "じぶんの風船");
    for (i = 0; i < 2; i++) balloon(24 + i * 44, 90, live && V.bal !== 0xFF && i < V.bal ? "#f83800" : "#303030", 2.5);
    DS.sys(live && V.bal === 1 ? "あと1つ！" : live && V.bal === 0xFF ? "…" : "", 112, 100, 10, (DS.tick >> 2) & 1 ? "r" : "y");
    REC.box(4, 138, 152, 74, "このゲーム");
    REC.row("倒した敵", s && s.x.kill || 0, 12, 154, 136, "n");
    REC.row("やられた", s ? s.deaths : 0, 12, 167, 136, s && s.deaths ? "r" : "w");
    REC.row("このフェーズのタイム", o ? REC.time(REC.stageTime()) : "-", 12, 180, 136, "w");
    REC.row("最速クリア", REC.time(REC.stageRec(V.phase).t), 12, 193, 136, "y");
    DS.frame(160, 4, 156, 34, "w");
    DS.sys("のこり", 168, 8, 9, "w"); DS.text(String(Math.max(0, slives(V))), 204, 10, "w");
    DS.text("SCORE", 168, 23, "g"); DS.rtext(DS.pad(score(V), 6, "0"), 308, 23, "w");
    REC.box(160, 40, 156, 172, "敵のようす");
    var n = 0, fly = 0, pump = 0;
    for (i = 0; i < 6; i++) {
      var st = V["e" + i], x = 172 + (i % 3) * 46, y = 62 + Math.floor(i / 3) * 52;
      DS.frame(x, y, 42, 48, st === 0xFF || !live ? "d" : st === 2 ? "p" : "o");
      if (st !== 0xFF && live) {
        n++;
        if (st === 2) { fly++; balloon(x + 15, y + 6, "#f878f8", 1); DS.sys("飛行中", x + 21, y + 32, 9, "p", "center"); }
        else if (st === 1) { pump++; balloon(x + 17, y + 12, "#fca044", 0.7); DS.sys("空気入れ", x + 21, y + 32, 9, "o", "center"); }
        else DS.sys("落下中", x + 21, y + 32, 9, "c", "center");
      }
    }
    DS.sys("のこり", 172, 172, 10, "w"); REC.rbig(String(live ? n : 0), 250, 168, 2, n ? "w" : "n"); DS.sys("ひき", 254, 176, 9, "w");
    if (pump && live) DS.sys("空気入れ中の敵はけとばすチャンス！", 172, 194, 8, (DS.tick >> 2) & 1 ? "y" : "o");
    if (popT > 0) DS.sys("やっつけた！", 262, 44, 10, "y");
  }
  DS.start({
    assets: { font: "assets/font.png" },
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ"], daku: "none" },
    init: function (V) {
      var d = { d1: 0, d2: 0, d3: 0, d4: 0, d5: 0, trip: 0, demo: 0, phase: 0, lives: 0, rank: 0, bal: 0xFF, e0: 255, e1: 255, e2: 255, e3: 255, e4: 255, e5: 255 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
    },
    update: update,
    draw: function (g, V) {
      if (popT > 0) popT--;
      DS.rect(0, 0, W, H, "#000");
      if (tab === 0) drawPlay(V);
      else if (tab === 1) REC.drawSummary([["倒した敵の合計", save.x.kill || 0, "n"], ["1ゲームで倒した敵", save.x.kill1 || 0, "n"], ["トリップ自己ベスト", save.x.tripBest || 0, "y"], ["トリップ最高ランク", save.x.tripRank ? save.x.tripRank + "位" : "-", "y"], ["トリップの回数", save.x.trips || 0]]);
      else REC.drawStages("フェーズべつの記録", bfOn(V) ? V.phase : undefined);
      DS.tabs(TABS, tab);
    },
    tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); else REC.tap(id); }
  });
})();
