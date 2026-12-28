/* ダックハント 2画面目（光線銃のゲーム．読めた範囲だけの小さな版）
 *  プレイ … ラウンド，何羽めか（10 羽の列），残りの弾，当てた数（得点が増えた回数），得点
 *  きろく … 記録帳（ハイスコア，最高ラウンド，プレイ回数，当てた数の合計，最近のゲーム）
 * 読むだけ（書き込みなし）．番地は games/duckhunt/NOTES.md
 */
(function () {
  "use strict";
  var W = 320, H = 240, TABS = ["プレイ", "きろく"], tab = +(DS.q.get("tab") || 0);
  var save = REC.init({ key: "duckhunt_ds", stages: null, offWait: 40 });
  var prevScore = -1, hitRound = 0, hitRoundOf = -1;
  function bcd(b) { return (b >> 4) * 10 + (b & 15); }
  function score(V) { return bcd(V.s0) * 10000 + bcd(V.s1) * 100 + bcd(V.s2); }
  function on(V) { return V.scene === 0 && V.duck >= 1 && V.duck <= 10 && V.round >= 1 && V.shots <= 3; }
  function update(V) {
    var o = on(V), sc = score(V);
    REC.feed({ on: o, score: sc, order: V.round, stage: V.round, name: "R=" + V.round });
    var s = REC.sess;
    if (o && s) {
      if (hitRoundOf !== V.round) { hitRoundOf = V.round; hitRound = 0; }
      if (prevScore >= 0 && sc > prevScore) { s.x.hit = (s.x.hit || 0) + 1; hitRound++; REC.add("hit"); }
    }
    prevScore = o ? sc : -1;
  }
  function drawPlay(g, V) {
    var o = on(V), s = REC.sess, i;
    REC.box(4, 4, 100, 66, "ラウンド"); REC.rbig(o ? String(V.round) : "-", 92, 24, 4, "y");
    REC.box(108, 4, 208, 66, "のこりの弾");
    for (i = 0; i < 3; i++) { var x = 124 + i * 34, has = o && i < V.shots; DS.rect(x, 28, 16, 30, has ? "#f8d878" : "#303030"); DS.rect(x + 3, 22, 10, 8, has ? "#f83800" : "#303030"); }
    REC.rbig(o ? String(V.shots) : "-", 300, 26, 4, o && V.shots <= 1 ? "r" : "w");
    REC.box(4, 72, 312, 60, "このラウンド（10 羽）");
    for (i = 1; i <= 10; i++) {
      var dx = 14 + (i - 1) * 30, cur = o && V.duck === i, past = o && i < V.duck;
      DS.rect(dx, 92, 24, 22, cur ? "#f8d878" : past ? "#506050" : "#202020"); DS.ctext(String(i % 10), dx + 12, 99, cur ? "k" : past ? "w" : "g");
    }
    DS.sys(o ? "いま " + V.duck + " 羽め　このラウンドで当てた数 " + hitRound : "ゲームをはじめてね", 14, 117, 9, o ? "w" : "g");
    REC.box(4, 134, 312, 78, "このゲーム");
    DS.sys("とくてん", 12, 152, 10, "w"); REC.rbig(DS.pad(score(V), 6, "0"), 150, 164, 2, "w");
    REC.row("当てた数", s ? s.x.hit || 0 : 0, 168, 150, 140, "n");
    REC.row("ハイスコア", save.hi, 168, 166, 140, "c");
    REC.row("最高ラウンド", save.bestName || "-", 168, 182, 140, "y");
    DS.sys("当てた数＝得点が増えた回数", 308, 197, 8, "g", "right");
  }
  DS.start({
    assets: { font: "assets/font.png" },
    font: { rows: ["0123456789ABCDEF"], daku: "none" },
    init: function (V) { var d = { scene: 1, shots: 0, duck: 0, round: 0, s0: 0, s1: 0, s2: 0 }; for (var k in d) if (!(k in V)) V[k] = d[k]; },
    update: update,
    draw: function (g, V) {
      DS.rect(0, 0, W, H, "#000");
      if (tab === 0) drawPlay(g, V); else REC.drawSummary([["当てた数の合計", save.x.hit || 0, "n"]]);
      DS.tabs(TABS, tab);
    },
    tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); else REC.tap(id); }
  });
})();
