/* アイスクライマー 2画面目
 *  プレイ   … 山の番号（大きく），いま何階か（1〜8階とボーナスステージ），この山で壊したブロック・野菜・鳥・氷
 *  やま     … 32 山の一覧（クリアした山に★）．タイトル画面でタッチすると，その山から始められる
 *  きろく   … 記録帳      やまべつ … 山ごとの最高得点・最速クリア・ミス
 * 書き込みは1つだけ：タイトル画面（$55=0）のときに $59（山の番号−1）へ1バイト．番地は games/iceclimber/NOTES.md
 */
(function () {
  "use strict";
  var W = 320, H = 240, TABS = ["プレイ", "やま", "きろく", "やまべつ"], tab = +(DS.q.get("tab") || 0);
  var A_MT = 0x59, stages = [];
  for (var n = 0; n < 32; n++) stages.push({ k: n, name: "やま " + DS.pad(n + 1, 2, "0") });
  var save = REC.init({ key: "iceclimber_ds", stages: stages });
  var cnt = { ice: 0, veg: 0, bird: 0, brick: 0 }, wasPlay = false, msg = "", msgT = 0, livesKeep = 0, topFloor = 1;

  function score(V) { return (REC.bcd(V.sc0) * 10000 + REC.bcd(V.sc1) * 100 + REC.bcd(V.sc2)) * 10; }
  function on(V) { return V.demo === 0 && V.mode !== 0; }
  function atTitle(V) { return V.demo === 0 && V.mode === 0; }
  function floor(V) { return Math.max(1, (V.scroll - 3) + Math.round((0xC0 - Math.min(V.py, 0xC0)) / 48)); }
  function lives(V) { if (V.lives !== 0x80) livesKeep = V.lives > 127 ? V.lives - 256 : V.lives; return livesKeep; }   // 0 の次は $FF…，$80 はゲームオーバーの印
  function say(s) { msg = s; msgT = 40; }
  function update(V) {
    var o = on(V), s0 = REC.sess, ord0 = s0 ? s0.order : -1;
    REC.feed({ on: o, score: score(V), order: V.mt, stage: V.mt, name: "やま " + DS.pad(V.mt + 1, 2, "0"), lives: lives(V), keep: true });
    var s = REC.sess;
    if (o && s && V.mode === 1) {
      if (s.order !== ord0 || !wasPlay) topFloor = 1;
      cnt = { ice: V.ice, veg: V.veg, bird: V.bird, brick: V.brick };
      var f = floor(V); if (f > topFloor && f <= 12) topFloor = f;
      wasPlay = true;
    } else if (wasPlay) {                       // 山が終わった（集計画面へ）．数は集計中に減っていくので，直前の値を記録に足す
      wasPlay = false;
      REC.add("brick", cnt.brick); REC.add("veg", cnt.veg); REC.add("bird", cnt.bird); REC.add("ice", cnt.ice);
      REC.max("brick1", cnt.brick); REC.max("veg1", cnt.veg);
      if (topFloor > 8) REC.add("bonus");
    }
  }
  function drawPlay(V) {
    var o = on(V), s = REC.sess, live = V.mode === 1, i, g = DS.g;
    REC.box(4, 4, 152, 66, "やま");
    REC.rbig(DS.pad(V.mt + 1, 2, "0"), 110, 22, 4, live ? "c" : "w"); DS.sys("/ 32", 116, 42, 11, "g");
    DS.sys(V.demo ? "デモ中" : V.mode === 0 ? "タイトル（「やま」でえらべます）" : V.mode === 4 ? "集計中" : V.mode === 5 ? "山へむかっています" : "", 12, 56, 9, "g");
    REC.box(4, 72, 152, 86, "この山で");
    var rows = [["こわしたブロック", cnt.brick, "o"], ["とった野菜", cnt.veg, "n"], ["たたいた鳥", cnt.bird, "p"], ["こわした氷", cnt.ice, "c"]];
    for (i = 0; i < 4; i++) REC.row(rows[i][0], rows[i][1], 12, 88 + i * 16, 136, rows[i][2]);
    REC.box(4, 160, 152, 52, "");
    REC.row("のこり", Math.max(0, lives(V)), 12, 166, 136, "w");
    REC.row("やられた", s ? s.deaths : 0, 12, 180, 136, s && s.deaths ? "r" : "w");
    REC.row("この山のタイム", o ? REC.time(REC.stageTime()) : "-", 12, 194, 136, "w");
    // 高さ
    REC.box(160, 4, 156, 208, "いま何階？");
    var f = live ? floor(V) : 0, tx = 172, ty = 24, fh = 18;
    DS.rect(tx, ty, 60, 20, "#102848"); DS.sys("ボーナス", tx + 30, ty + 4, 10, f > 8 ? "y" : "g", "center");
    for (i = 8; i >= 1; i--) {
      var y = ty + 22 + (8 - i) * fh, cur = f === i, col = i >= 6 ? "#3cbcfc" : i >= 3 ? "#c84c0c" : "#58d854";
      g.fillStyle = cur ? col : "#181818"; g.fillRect(tx, y, 60, fh - 2);
      g.fillStyle = col; g.fillRect(tx, y + fh - 4, 60, 2);
      DS.ctext(String(i), tx + 30, y + 4, cur ? "k" : i < f ? "w" : "g");
      if (cur) DS.sys("◀", tx + 66, y + 2, 10, (DS.tick >> 2) & 1 ? "y" : "w");
    }
    if (f > 8) DS.sys("◀", tx + 66, ty + 4, 10, (DS.tick >> 2) & 1 ? "y" : "w");
    if (live) { REC.rbig(String(Math.min(f, 8)), 300, 150, 3, "y"); DS.sys("かい", 292, 178, 10, "y", "right"); }
    var rec = REC.stageRec(V.mt);
    DS.sys("この山 クリア " + rec.c + " 回", 172, 192, 9, rec.c ? "n" : "g");
  }
  function drawMountains(V) {
    REC.box(4, 4, 312, 208, "やまをえらぶ");
    var t = atTitle(V);
    DS.sys(t ? "タッチした山から始まります" : "タイトル画面でタッチしてね", 308, 6, 9, t ? "n" : "g", "right");
    for (var i = 0; i < 32; i++) {
      var x = 10 + (i % 8) * 38, y = 22 + Math.floor(i / 8) * 46, r = REC.stageRec(i), cur = V.mt === i, done = r.c > 0;
      DS.frame(x, y, 36, 44, cur ? "y" : done ? "n" : r.n ? "w" : "g", cur ? "#303000" : "#000");
      REC.cbig(DS.pad(i + 1, 2, "0"), x + 18, y + 6, 1.5, cur ? "y" : done ? "n" : r.n ? "w" : "g");
      if (done) DS.sys("★", x + 18, y + 20, 10, "y", "center");
      if (r.t) DS.sys(REC.time(r.t), x + 18, y + 31, 8, "g", "center"); else if (r.n) DS.sys("挑戦 " + r.n, x + 18, y + 31, 8, "g", "center");
      DS.hit("mt:" + i, x, y, 36, 44);
    }
    if (msgT > 0) { DS.rect(40, 92, 240, 28, "#000"); DS.frame(40, 92, 240, 28, "y"); DS.sys(msg, 160, 100, 11, "y", "center"); }
  }

  DS.start({
    assets: { font: "assets/font.png" },
    font: { rows: ["0123456789"], daku: "none" },
    init: function (V) {
      var d = { lives: 0, demo: 0, mode: 0, mt: 0, py: 0xC0, scroll: 4, ice: 0, veg: 0, bird: 0, brick: 0, sc0: 0, sc1: 0, sc2: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      DS.rect(0, 0, W, H, "#000");
      if (tab === 0) drawPlay(V);
      else if (tab === 1) drawMountains(V);
      else if (tab === 2) REC.drawSummary([["こわしたブロック", save.x.brick || 0, "o"], ["1山のブロック最高", save.x.brick1 || 0, "o"], ["とった野菜", save.x.veg || 0, "n"], ["たたいた鳥", save.x.bird || 0, "p"], ["ボーナスステージ到達", save.x.bonus || 0, "y"]]);
      else REC.drawStages("やまべつの記録", V.mt);
      DS.tabs(TABS, tab);
    },
    tap: function (id) {
      if (id && id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id && id.indexOf("mt:") === 0) {
        var n = +id.slice(3), V = DS.V;
        if (!atTitle(V)) return say("タイトル画面でつかえます");
        DS.write(A_MT, n); say("やま " + DS.pad(n + 1, 2, "0") + " をえらびました．スタート！");
      } else REC.tap(id);
    }
  });
})();
